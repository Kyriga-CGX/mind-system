/**
 * Model-Fit Enforcement for OpenCode Plugin
 * Checks if a requested model exists in the local ComfyUI loader enum
 */

export interface ModelFitManifest {
  modelFit?: {
    enumLoader: string;
  };
}

export class ModelFitError extends Error {
  public readonly name = "ModelFitError";
  public readonly loader: string;
  public readonly requestedModel: string;
  public readonly availableModels: string[];

  constructor(loader: string, requestedModel: string, availableModels: string[]) {
    const preview = availableModels.slice(0, 5).join(", ") + (availableModels.length > 5 ? "..." : "");
    super(
      `Model "${requestedModel}" not found in ${loader} enum. ` +
      `Available models: ${preview} (${availableModels.length} total)`
    );
    this.loader = loader;
    this.requestedModel = requestedModel;
    this.availableModels = availableModels;
  }
}

interface ComfyUIObjectInfo {
  [loaderName: string]: {
    input: {
      required: {
        [paramName: string]: [string, { enum?: string[] }?];
      };
    };
  };
}

export class ModelFitEnforcer {
  private manifest: ModelFitManifest;
  private comfyUIBaseUrl: string;
  private cache: Map<string, string[]> = new Map();

  constructor(manifest?: ModelFitManifest, comfyUIBaseUrl = "http://127.0.0.1:8188") {
    this.manifest = manifest || {};
    this.comfyUIBaseUrl = comfyUIBaseUrl.replace(/\/$/, "");
  }

  setManifest(manifest: ModelFitManifest): void {
    this.manifest = manifest;
  }

  setComfyUIBaseUrl(url: string): void {
    this.comfyUIBaseUrl = url.replace(/\/$/, "");
  }

  getLoaderName(): string {
    return this.manifest.modelFit?.enumLoader || "UnetLoaderGGUF";
  }

  async fetchEnum(loaderName: string): Promise<string[]> {
    // Check cache first
    if (this.cache.has(loaderName)) {
      return this.cache.get(loaderName)!;
    }

    const url = `${this.comfyUIBaseUrl}/object_info/${loaderName}`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new ModelFitError(loaderName, "", []);
    }

    const data = await response.json() as ComfyUIObjectInfo;
    const loaderInfo = data[loaderName];

    if (!loaderInfo || !loaderInfo.input?.required) {
      throw new ModelFitError(loaderName, "", []);
    }

    // Find the model parameter (usually unet_name, model_name, ckpt_name, etc.)
    const modelParam = Object.entries(loaderInfo.input.required).find(
      ([_, config]) => config[1]?.enum && config[1].enum.length > 0
    );

    if (!modelParam) {
      throw new ModelFitError(loaderName, "", []);
    }

    const enumValues = modelParam[1][1]?.enum || [];
    this.cache.set(loaderName, enumValues);
    return enumValues;
  }

  async check(modelName: string, loaderName?: string): Promise<void> {
    const loader = loaderName || this.getLoaderName();
    const availableModels = await this.fetchEnum(loader);

    if (!availableModels.includes(modelName)) {
      throw new ModelFitError(loader, modelName, availableModels);
    }
  }

  async checkFromToolArgs(args: Record<string, unknown>): Promise<void> {
    // Common model parameter names in ComfyUI
    const modelParamNames = [
      "unet_name",
      "model_name",
      "ckpt_name",
      "checkpoint",
      "model",
      "vae_name",
      "clip_name",
      "lora_name"
    ];

    for (const paramName of modelParamNames) {
      const value = args[paramName];
      if (typeof value === "string" && value.length > 0) {
        await this.check(value);
        return; // Only check the first model parameter found
      }
    }
  }

  clearCache(): void {
    this.cache.clear();
  }
}

export async function checkModelFit(loaderName: string, modelName: string, comfyUIBaseUrl = "http://127.0.0.1:8188"): Promise<void> {
  const enforcer = new ModelFitEnforcer({}, comfyUIBaseUrl);
  await enforcer.check(modelName, loaderName);
}