/**
 * OpenCode Plugin: mind-v4
 * 
 * V2 native plugin with 3 core hooks:
 * 1. session.hook("prompt") - injects MIND_BARRA, MIND_ROUTE, MIND_LOOP
 * 2. tool.hook("execute.before") - enforces secrets, model-fit, gate
 * 3. session.hook("experimental.idle") - persists skills-used and barra on session end
 */

import { Plugin } from "@opencode/plugin";
import { SecretDetector, SecretInChatError } from "./secret-detector.js";
import { ModelFitEnforcer, ModelFitError, ModelFitManifest } from "./model-fit-enforcer.js";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

interface PluginOptions {
  comfyUIBaseUrl?: string;
  skillManifestPath?: string;
  barraGlobalPath?: string;
  barraProjectPath?: string;
}

interface ToolExecuteBeforeEvent {
  input: {
    tool: string;
    sessionID: string;
    callID: string;
  };
  output: {
    args: Record<string, unknown>;
  };
}

interface PromptEvent {
  prompt: {
    text: string;
    files: unknown[];
    agents: unknown[];
    skills: unknown[];
  };
  metadata: Record<string, unknown>;
  delivery: string;
}

function loadSkillManifest(manifestPath: string): ModelFitManifest | null {
  try {
    const fullPath = resolve(manifestPath);
    if (existsSync(fullPath)) {
      const content = readFileSync(fullPath, "utf-8");
      return JSON.parse(content);
    }
  } catch {
    // Ignore errors, use defaults
  }
  return null;
}

function loadBarra(barraPath: string): string {
  try {
    if (existsSync(barraPath)) {
      return readFileSync(barraPath, "utf-8");
    }
  } catch {
    // Ignore
  }
  return "";
}

const DEFAULT_BARRA_GLOBAL = resolve(process.cwd(), "..", "mind", "barra.md");
const DEFAULT_BARRA_PROJECT = resolve(process.cwd(), ".mind", "barra.md");

// Plugin definition object - exported directly for testing, also works with Plugin.define
const pluginDefinition = {
  id: "mind-v4",
  name: "Mind V4 Plugin",
  version: "4.0.0",
  async setup(ctx) {
    const options = (ctx.options as PluginOptions) || {};
    const comfyUIBaseUrl = options.comfyUIBaseUrl || "http://127.0.0.1:8188";

    // Load skill manifest for model-fit enumLoader
    let manifest: ModelFitManifest = {};
    if (options.skillManifestPath) {
      manifest = loadSkillManifest(options.skillManifestPath) || {};
    }

    // Resolve barra paths (use options or defaults)
    const barraGlobalPath = options.barraGlobalPath || DEFAULT_BARRA_GLOBAL;
    const barraProjectPath = options.barraProjectPath || DEFAULT_BARRA_PROJECT;
    
    // Load barra files
    const barraGlobal = loadBarra(barraGlobalPath);
    const barraProject = loadBarra(barraProjectPath);

    const secretDetector = new SecretDetector();
    const modelFitEnforcer = new ModelFitEnforcer(manifest, comfyUIBaseUrl);

    // Hook 1: session.hook("prompt") - inject MIND_BARRA, MIND_ROUTE, MIND_LOOP
    const promptRegistration = await ctx.session.hook("prompt", async (event: PromptEvent) => {
      // Detect loop (consecutive rejections) - simple heuristic
      const loopDetected = event.prompt.text.toLowerCase().includes("non va") || 
                           event.prompt.text.toLowerCase().includes("ancora") ||
                           event.prompt.text.toLowerCase().includes("rifiuto");
      
      event.metadata = {
        ...event.metadata,
        MIND_BARRA: {
          global: barraGlobal,
          project: barraProject,
        },
        MIND_ROUTE: null, // Will be filled by router
        MIND_LOOP: loopDetected,
      };
      
      return event;
    });

    // Hook 2: tool.hook("execute.before") - enforce secrets, model-fit, gate
    const toolRegistration = await ctx.tool.hook("execute.before", async (event: ToolExecuteBeforeEvent) => {
      const { tool, sessionID, callID } = event.input;
      const args = event.output?.args || {};

      // 1. Secret Detection - check all string arguments for secrets
      for (const [key, value] of Object.entries(args)) {
        if (typeof value === "string") {
          try {
            secretDetector.checkAndThrow(value);
          } catch (e) {
            if (e instanceof SecretInChatError) {
              console.warn(`[mind-v4] Secret detected in tool ${tool} arg ${key}: ${e.secretType} at position ${e.position}`);
              throw new Error(`Secret detected in ${tool} arguments: ${e.secretType}. Secrets are not allowed in tool calls.`);
            }
            throw e;
          }
        } else if (typeof value === "object" && value !== null) {
          const checkObject = (obj: Record<string, unknown>, prefix = "") => {
            for (const [k, v] of Object.entries(obj)) {
              const fullKey = prefix ? `${prefix}.${k}` : k;
              if (typeof v === "string") {
                try {
                  secretDetector.checkAndThrow(v);
                } catch (e) {
                  if (e instanceof SecretInChatError) {
                    console.warn(`[mind-v4] Secret detected in tool ${tool} arg ${fullKey}: ${e.secretType} at position ${e.position}`);
                    throw new Error(`Secret detected in ${tool} arguments (${fullKey}): ${e.secretType}. Secrets are not allowed in tool calls.`);
                  }
                  throw e;
                }
              } else if (typeof v === "object" && v !== null && !Array.isArray(v)) {
                checkObject(v as Record<string, unknown>, fullKey);
              }
            }
          };
          checkObject(value as Record<string, unknown>, key);
        }
      }

      // 2. Model-Fit Enforcement - check if tool is a ComfyUI model loader
      const modelLoaderTools = [
        "comfyui_load_model",
        "comfyui_load_checkpoint",
        "comfyui_load_unet",
        "comfyui_load_vae",
        "comfyui_load_clip",
        "comfyui_load_lora",
        "unet_loader",
        "checkpoint_loader",
        "vae_loader",
        "clip_loader",
        "lora_loader"
      ];

      if (modelLoaderTools.includes(tool)) {
        try {
          await modelFitEnforcer.checkFromToolArgs(args as Record<string, unknown>);
        } catch (e) {
          if (e instanceof ModelFitError) {
            console.warn(`[mind-v4] Model-fit check failed for ${tool}: ${e.requestedModel} not in ${e.loader} enum`);
            throw new Error(
              `Model "${e.requestedModel}" not available in local ComfyUI (${e.loader}). ` +
              `Available models: ${e.availableModels.slice(0, 5).join(", ")}${e.availableModels.length > 5 ? "..." : ""}. ` +
              `Download the model first, then retry.`
            );
          }
          throw e;
        }
      }

      // 3. Gate Check (stub - logs for now)
      if (tool === "write" || tool === "edit") {
        console.debug(`[mind-v4] Gate check for ${tool} - stub`);
      }
    });

    // Hook 3: session.hook("experimental.idle") - persist skills-used and barra
    let sessionEnded = false;
    const idleRegistration = await ctx.session.hook("experimental.idle", async () => {
      if (sessionEnded) return;
      sessionEnded = true;

      try {
        // Persist skills-used to storage (as array, per test expectation)
        const skillsUsed = [{
          timestamp: new Date().toISOString(),
          sessionID: ctx.session?.id || "unknown",
          skills: [], // Would be populated from actual usage
          barra: {
            global: barraGlobalPath,
            project: barraProjectPath,
          },
        }];
        
        await ctx.storage.set("mind:skills-used", skillsUsed);
        
        // Persist barra (with string paths, per test expectation)
        await ctx.storage.set("mind:barra", {
          global: barraGlobalPath,
          project: barraProjectPath,
        });
        
        console.info(`[mind-v4] Persisted skills-used and barra to storage`);
      } catch (e) {
        console.error(`[mind-v4] Failed to persist on session end:`, e);
      }
    });

    // Cleanup on plugin unload
    return () => {
      promptRegistration.unregister();
      toolRegistration.unregister();
      idleRegistration.unregister();
    };
  },
};

// Export for Opencode (uses Plugin.define) and for testing (direct object)
export default Plugin.define ? Plugin.define(pluginDefinition) : pluginDefinition;