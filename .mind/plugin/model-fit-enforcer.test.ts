import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ModelFitEnforcer, ModelFitError, checkModelFit } from "./model-fit-enforcer.js";

describe("ModelFitEnforcer", () => {
  let enforcer: ModelFitEnforcer;
  const originalFetch = global.fetch;

  beforeEach(() => {
    enforcer = new ModelFitEnforcer();
    global.fetch = vi.fn(async (input: string | Request | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const loaderName = url.split("/").pop();
      if (loaderName === "UnetLoaderGGUF") {
        return {
          ok: true,
          json: async () => ({
            UnetLoaderGGUF: {
              input: {
                required: {
                  unet_name: ["STRING", { enum: ["model1.gguf", "model2.gguf", "model3.safetensors"] }]
                }
              }
            }
          })
        } as Response;
      }
      return {
        ok: false,
        status: 404,
        json: async () => ({ error: "Not found" })
      } as Response;
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe("checkModelFit", () => {
    it("throws ModelFitError when model not in enum", async () => {
      await expect(checkModelFit("UnetLoaderGGUF", "nonexistent.gguf")).rejects.toThrow(ModelFitError);
    });

    it("does not throw when model is in enum", async () => {
      await expect(checkModelFit("UnetLoaderGGUF", "model1.gguf")).resolves.not.toThrow();
    });

    it("throws ModelFitError with correct properties", async () => {
      try {
        await checkModelFit("UnetLoaderGGUF", "nonexistent.gguf");
      } catch (e) {
        expect(e).toBeInstanceOf(ModelFitError);
        expect((e as ModelFitError).loader).toBe("UnetLoaderGGUF");
        expect((e as ModelFitError).requestedModel).toBe("nonexistent.gguf");
        expect((e as ModelFitError).availableModels).toContain("model1.gguf");
        expect((e as ModelFitError).availableModels).toContain("model2.gguf");
      }
    });

    it("throws ModelFitError when ComfyUI returns error", async () => {
      global.fetch = vi.fn(async (_input: string | Request | URL, _init?: RequestInit) => ({
        ok: false,
        status: 500,
        json: async () => ({ error: "Internal server error" })
      }) as Response);

      await expect(checkModelFit("UnetLoaderGGUF", "model1.gguf")).rejects.toThrow(ModelFitError);
    });

    it("throws ModelFitError when loader not found", async () => {
      global.fetch = vi.fn(async (_input: string | Request | URL, _init?: RequestInit) => ({
        ok: true,
        json: async () => ({})
      }) as Response);

      await expect(checkModelFit("NonExistentLoader", "model1.gguf")).rejects.toThrow(ModelFitError);
    });

    it("uses skill manifest enumLoader value", async () => {
      const manifest = {
        modelFit: {
          enumLoader: "UnetLoaderGGUF"
        }
      };
      const enforcerWithManifest = new ModelFitEnforcer(manifest);
      await expect(enforcerWithManifest.check("model1.gguf")).resolves.not.toThrow();
    });
  });

  describe("ModelFitError", () => {
    it("has correct properties", () => {
      const error = new ModelFitError("UnetLoaderGGUF", "bad.gguf", ["good1.gguf", "good2.gguf"]);
      expect(error.name).toBe("ModelFitError");
      expect(error.loader).toBe("UnetLoaderGGUF");
      expect(error.requestedModel).toBe("bad.gguf");
      expect(error.availableModels).toEqual(["good1.gguf", "good2.gguf"]);
      expect(error.message).toContain("UnetLoaderGGUF");
      expect(error.message).toContain("bad.gguf");
    });
  });
});