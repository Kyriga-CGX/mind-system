/**
 * OpenCode plugin: mind-v4.
 *
 * The previous version wrote MIND_ROUTE into event metadata. The real plugin
 * API says metadata "is not sent to the model", so the route never reached the
 * model. This version uses the `context` hook to inject two SystemParts:
 * a stable cached prefix and a variable route card + distilled barra.
 *
 * Hooks:
 * 1. session "prompt"            — compute the route for every user prompt
 * 2. session "context"           — inject the route model-visibly
 * 3. tool "execute.before"       — secrets, model-fit, completion guard, telemetry
 * 4. tool "execute.after"        — record tool outcome and gate results
 * 5. session "experimental.idle" — persist real skills/tools/gates
 */

import { Plugin } from "@opencode/plugin";
import { SecretDetector, SecretInChatError } from "./secret-detector.js";
import { ModelFitEnforcer, ModelFitError, ModelFitManifest } from "./model-fit-enforcer.js";
import { readFileSync, existsSync, mkdirSync, appendFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve, dirname } from "node:path";
import { decideFromText } from "../router/decision-tree.js";
import type { Route } from "../router/types.js";
import { buildRouterContext, readWorkspaceSignals, type WorkspaceSignals } from "./context-signals.js";
import { BarraCache, buildInjectedContext, distillBarra } from "./route-card.js";
import { assertToolCompletionAllowed, UngatedCompletionError } from "./completion-guard.js";
import { MetricsCollector } from "../metrics/collector.js";
import { normalizeAllowlist, removeSkills } from "./skill-filter.js";

interface PluginOptions {
  comfyUIBaseUrl?: string;
  skillManifestPath?: string;
  barraGlobalPath?: string;
  barraProjectPath?: string;
  contextBudgetChars?: number;
  localModel?: boolean;
  /** Set false to disable metrics persistence for this session. */
  metrics?: boolean;
  /**
   * Opt-in skill registry filter. `true` uses the route system's skills;
   * an array uses an explicit allowlist. Default off: the transform is
   * destructive and must be validated in a live session first.
   */
  skillFilter?: boolean | string[];
  /** Write a JSONL probe of every transform invocation (default true when filtering). */
  skillFilterProbe?: boolean;
}

interface SystemPartLike {
  type: "text";
  text: string;
  cache?: { type: "ephemeral" | "persistent"; ttl?: string };
}

interface PromptEventLike {
  sessionID: string;
  prompt: { text: string; skills?: Array<{ id: string }> };
  metadata?: Record<string, unknown>;
}

interface ContextEventLike {
  sessionID: string;
  system: SystemPartLike[];
}

interface ToolBeforeEventLike {
  tool: string;
  sessionID: string;
  input: unknown;
}

interface ToolAfterEventLike {
  tool: string;
  sessionID: string;
  input: unknown;
  status: "completed" | "error";
  result?: unknown;
  error?: unknown;
}

interface IdleEventLike {
  sessionID: string;
}

interface SessionRecord {
  route: Route;
  promptText: string;
  skillsUsed: Set<string>;
  toolsUsed: Set<string>;
  gatesRun: Array<{ stage: string; gate: string; status: string; at: string }>;
  injectedChars: number;
  startedAt: string;
}

function loadSkillManifest(manifestPath: string): ModelFitManifest | null {
  try {
    const fullPath = resolve(manifestPath);
    if (existsSync(fullPath)) return JSON.parse(readFileSync(fullPath, "utf-8"));
  } catch {
    // optional manifest
  }
  return null;
}

const MODEL_LOADER_TOOLS = new Set([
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
  "lora_loader",
]);

function detectLoop(text: string): boolean {
  const lower = text.toLowerCase();
  return lower.includes("non va") || lower.includes("ancora") || lower.includes("rifiuto");
}

function summarizeRoute(route: Route): Record<string, unknown> {
  return {
    intent: route.intent,
    stage: route.stages[0]?.name ?? null,
    gate: route.gate,
    skills: Array.from(new Set(route.stages.map((stage) => stage.name))),
    system: route.system
      ? {
          id: route.system.id,
          mode: route.system.mode ?? null,
          skills: route.system.skills,
          gate: route.system.gate,
        }
      : null,
    fallback: route.fallback,
    game: route.game ?? null,
  };
}

function extractText(value: unknown): string {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  const record = value as Record<string, unknown>;
  for (const key of ["output", "text", "content", "stdout"]) {
    if (typeof record[key] === "string") return record[key] as string;
  }
  try {
    return JSON.stringify(value);
  } catch {
    return "";
  }
}

function gateStatusFrom(value: unknown): string | null {
  const text = extractText(value);
  if (!text) return null;
  if (/"status"\s*:\s*"BLOCKED"/.test(text) || /BLOCKED/.test(text)) return "BLOCKED";
  if (/"status"\s*:\s*"PASS"/.test(text)) return "PASS";
  if (/"status"\s*:\s*"FAIL"/.test(text)) return "FAIL";
  return null;
}

const pluginDefinition = {
  id: "mind-v4",
  name: "Mind V4 Plugin",
  version: "4.1.1",
  async setup(ctx: any) {
    const options = (ctx.options as PluginOptions) || {};
    const comfyUIBaseUrl = options.comfyUIBaseUrl || "http://127.0.0.1:8188";
    const localModel = options.localModel ?? process.env.MIND_LOCAL_MODEL === "1";
    const contextBudgetChars = options.contextBudgetChars ?? (localModel ? 1800 : 3000);
    const projectDir: string = ctx.location?.directory || process.cwd();
    const workspaceSignals: WorkspaceSignals = readWorkspaceSignals(projectDir);

    const manifest = options.skillManifestPath
      ? loadSkillManifest(options.skillManifestPath) || {}
      : {};

    const barraGlobalPath =
      options.barraGlobalPath || resolve(homedir(), ".config", "opencode", "mind", "barra.md");
    const barraProjectPath = options.barraProjectPath || resolve(projectDir, ".mind", "barra.md");

    const secretDetector = new SecretDetector();
    const modelFitEnforcer = new ModelFitEnforcer(manifest as ModelFitManifest, comfyUIBaseUrl);
    const barraCache = new BarraCache();
    const metrics =
      options.metrics === false
        ? null
        : new MetricsCollector(resolve(projectDir, ".mind", "metrics.jsonl"));
    const sessions = new Map<string, SessionRecord>();

    const filterOption = options.skillFilter ?? (process.env.MIND_SKILL_FILTER === "1");
    const explicitAllowlist = Array.isArray(filterOption)
      ? normalizeAllowlist(filterOption)
      : null;
    const filterEnabled = filterOption === true || explicitAllowlist !== null;
    const skillProbePath = resolve(projectDir, ".mind", "diag", "skill-transform.jsonl");
    let desiredSkills: Set<string> | null = null;
    const endedSessions = new Set<string>();

    function recordFor(sessionID: string): SessionRecord {
      let record = sessions.get(sessionID);
      if (!record) {
        const initial = buildRouterContext(workspaceSignals);
        const route = decideFromText("", initial.context, initial.triggersSecurity);
        record = {
          route,
          promptText: "",
          skillsUsed: new Set(),
          toolsUsed: new Set(),
          gatesRun: [],
          injectedChars: 0,
          startedAt: new Date().toISOString(),
        };
        sessions.set(sessionID, record);
      }
      return record;
    }

    // 1. Route every prompt.
    const promptRegistration = await ctx.session.hook("prompt", async (event: PromptEventLike) => {
      const text = event.prompt?.text || "";
      const record = recordFor(event.sessionID);
      const signals = buildRouterContext(workspaceSignals, {
        skillsUsed: record.skillsUsed,
        toolsUsed: record.toolsUsed,
        gatesRun: record.gatesRun,
        routeIntent: record.route.intent,
      });
      const route = decideFromText(text, signals.context, signals.triggersSecurity);
      record.route = route;
      record.promptText = text;
      record.startedAt = new Date().toISOString();
      desiredSkills = route.system ? normalizeAllowlist(route.system.skills) : null;

      for (const skill of event.prompt?.skills ?? []) {
        if (skill?.id) record.skillsUsed.add(String(skill.id));
      }

      event.metadata = {
        ...(event.metadata ?? {}),
        MIND_ROUTE: summarizeRoute(route),
        MIND_LOOP: detectLoop(text),
      };
    });

    // 2. Inject the route model-visibly (metadata is not sent to the model).
    const contextRegistration = await ctx.session.hook("context", async (event: ContextEventLike) => {
      const record = recordFor(event.sessionID);
      const globalBarra = barraCache.load(barraGlobalPath);
      const projectBarra = barraCache.load(barraProjectPath);
      const barra = distillBarra(globalBarra, projectBarra, record.promptText, {
        maxChars: Math.max(600, Math.floor(contextBudgetChars / 2)),
        maxGlobal: localModel ? 2 : 4,
        maxProject: 2,
        maxRifiuti: 1,
      });

      const built = buildInjectedContext(record.route, barra, {
        localModel,
        maxChars: localModel ? 700 : 1200,
      });
      record.injectedChars = built.chars;

      const parts: SystemPartLike[] = event.system ?? [];
      const alreadyInjected = parts.some(
        (part) => part.type === "text" && part.text.includes("MIND-ROUTE")
      );
      if (!alreadyInjected) {
        parts.unshift({ type: "text", text: built.stablePrefix, cache: { type: "persistent" } });
        parts.splice(1, 0, { type: "text", text: built.variable });
      }
      event.system = parts;
    });

    // 3. Enforce secrets, model-fit and completion evidence before a tool runs.
    const toolBeforeRegistration = await ctx.tool.hook("execute.before", async (event: ToolBeforeEventLike) => {
      const { tool, sessionID } = event;
      const input = event.input;
      const record = recordFor(sessionID);
      record.toolsUsed.add(tool);

      // Secrets: walk strings, including object values.
      const checkValue = (value: unknown): void => {
        if (typeof value === "string") {
          try {
            secretDetector.checkAndThrow(value);
          } catch (error) {
            if (error instanceof SecretInChatError) {
              throw new Error(
                `Secret detected in ${tool} input: ${error.secretType}. Secrets are not allowed in tool calls.`
              );
            }
            throw error;
          }
        } else if (Array.isArray(value)) {
          for (const entry of value) checkValue(entry);
        } else if (value && typeof value === "object") {
          for (const entry of Object.values(value as Record<string, unknown>)) checkValue(entry);
        }
      };
      checkValue(input);

      // Model-fit for local ComfyUI loaders.
      if (MODEL_LOADER_TOOLS.has(tool)) {
        try {
          await modelFitEnforcer.checkFromToolArgs((input ?? {}) as Record<string, unknown>);
        } catch (error) {
          if (error instanceof ModelFitError) {
            throw new Error(
              `Model "${error.requestedModel}" not available in local ComfyUI (${error.loader}). ` +
                `Available: ${error.availableModels.slice(0, 5).join(", ")}. Download it first.`
            );
          }
          throw error;
        }
      }

      // A stage cannot be written as DONE without gate evidence.
      try {
        assertToolCompletionAllowed(tool, input);
      } catch (error) {
        if (error instanceof UngatedCompletionError) {
          throw new Error(`[mind-v4] ${error.message}: gate evidence required before DONE`);
        }
        throw error;
      }

      if (tool === "skill" && input && typeof input === "object") {
        const args = input as Record<string, unknown>;
        for (const key of ["id", "name"]) {
          if (typeof args[key] === "string") record.skillsUsed.add(args[key] as string);
        }
      }
    });

    // 4. Record tool outcomes and concrete gate results.
    const toolAfterRegistration = await ctx.tool.hook("execute.after", async (event: ToolAfterEventLike) => {
      const record = recordFor(event.sessionID);
      record.toolsUsed.add(event.tool);
      const payload = event.status === "completed" ? event.result : event.error;

      const text = extractText(payload) + " " + extractText(event.input);
      const isGateRun =
        event.tool === "run_playable_gate" || /playable-gate|run-playable-gate/.test(text);

      if (isGateRun) {
        const status = gateStatusFrom(payload) ?? (event.status === "error" ? "FAIL" : "UNKNOWN");
        const gate = /godot/i.test(text) ? "playable-godot" : "playable-three";
        record.gatesRun.push({
          stage: record.route.stages[0]?.name ?? "unknown",
          gate,
          status,
          at: new Date().toISOString(),
        });
      }
    });

    // 5. Persist real data at session end.
    const idleRegistration = await ctx.session.hook("experimental.idle", async (event: IdleEventLike) => {
      if (endedSessions.has(event.sessionID)) return;
      endedSessions.add(event.sessionID);

      const record = recordFor(event.sessionID);
      try {
        const skillsUsed = [
          {
            timestamp: new Date().toISOString(),
            sessionID: event.sessionID,
            intent: record.route.intent,
            stage: record.route.stages[0]?.name ?? null,
            gate: record.route.gate,
            skills: Array.from(record.skillsUsed),
            tools: Array.from(record.toolsUsed),
            gates: record.gatesRun,
            injectedChars: record.injectedChars,
            barra: { global: barraGlobalPath, project: barraProjectPath },
          },
        ];
        await ctx.storage.set("mind:skills-used", skillsUsed);
        await ctx.storage.set("mind:barra", {
          global: barraGlobalPath,
          project: barraProjectPath,
          globalChars: barraCache.load(barraGlobalPath).length,
          projectChars: barraCache.load(barraProjectPath).length,
        });
        await ctx.storage.set("mind:last-route", summarizeRoute(record.route));

        if (metrics) {
          metrics.recordSkillUsage(record.skillsUsed.size > 0);
          for (const gate of record.gatesRun) {
            metrics.recordGateResult(gate.status === "PASS");
          }
          const seconds = Math.max(
            0,
            (Date.now() - Date.parse(record.startedAt)) / 1000
          );
          metrics.recordPipelineDuration(
            record.route.intent,
            record.route.stages[0]?.name ?? "unknown",
            seconds
          );
          await metrics.flush();
        }
      } catch (error) {
        console.error(`[mind-v4] failed to persist session state:`, error);
      }
    });

    // Opt-in skill filter probe. Disabled by default; when enabled, keep only
    // the route system's skills plus using-mind. The probe writes what the
    // transform saw, so the token win can be measured in a live session.
    let skillTransformRegistration: { unregister?: () => void } | null = null;
    if (filterEnabled && typeof ctx.skill?.transform === "function") {
      try {
        skillTransformRegistration = await ctx.skill.transform((editor: any) => {
          const entries = editor.list() as Array<{ id: string; name: string }>;
          const allow = explicitAllowlist ?? desiredSkills;

          if (options.skillFilterProbe !== false) {
            try {
              mkdirSync(dirname(skillProbePath), { recursive: true });
              appendFileSync(
                skillProbePath,
                JSON.stringify({
                  at: new Date().toISOString(),
                  mode: allow ? "filter" : "probe",
                  total: entries.length,
                  keep: allow ? [...allow] : null,
                  names: entries.map((entry) => entry.name),
                }) + "\n"
              );
            } catch {
              // Diagnostics must never break the session.
            }
          }

          if (!allow) return;
          for (const entry of removeSkills(entries, allow)) {
            editor.remove(entry.id);
          }
        });
      } catch (error) {
        console.error(`[mind-v4] skill transform unavailable:`, error);
      }
    }

    return () => {
      promptRegistration?.unregister?.();
      contextRegistration?.unregister?.();
      toolBeforeRegistration?.unregister?.();
      toolAfterRegistration?.unregister?.();
      idleRegistration?.unregister?.();
      skillTransformRegistration?.unregister?.();
    };
  },
};

export default Plugin.define ? Plugin.define(pluginDefinition as any) : pluginDefinition;
