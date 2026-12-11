import { describe, it, expect, vi, beforeEach } from "vitest";
import { 
  fetchModelEnum, 
  checkModelFit, 
  parseModelSize, 
  estimateVRAM, 
  estimateSecPerImage
} from "./model-fit.js";

describe("ModelFit utilities", () => {
  describe("parseModelSize", () => {
    it("parses Q4_K_M as 5GB", () => {
      expect(parseModelSize("model-Q4_K_M.gguf")).toBe(5);
      expect(parseModelSize("q4_k_m.gguf")).toBe(5);
    });
    it("parses Q5_K_M as 7GB", () => {
      expect(parseModelSize("model-Q5_K_M.gguf")).toBe(7);
    });
    it("parses Q8_0 as 12GB", () => {
      expect(parseModelSize("model-Q8_0.gguf")).toBe(12);
    });
    it("parses fp16 as 16GB", () => {
      expect(parseModelSize("model-fp16.gguf")).toBe(16);
    });
    it("defaults to 5GB", () => {
      expect(parseModelSize("unknown-model.gguf")).toBe(5);
    });
  });

  describe("estimateVRAM", () => {
    it("estimates VRAM from size", () => {
      expect(estimateVRAM(5)).toBe(6144);
      expect(estimateVRAM(7)).toBe(8602);
      expect(estimateVRAM(12)).toBe(14746);
    });
  });

  describe("estimateSecPerImage", () => {
    it("estimates seconds per image", () => {
      expect(estimateSecPerImage(5)).toBe(15);
      expect(estimateSecPerImage(7)).toBe(21);
    });
  });
});

// Simple fetch mock without async in object literal
function makeMockFetch(response) {
  return vi.fn().mockResolvedValue(response);
}

describe("fetchModelEnum (mocked)", () => {
  const mockModels = [
    "qwen-image-2.1-Q4_K_M.gguf",
    "qwen-image-2.1-Q5_K_M.gguf",
    "flux1-dev-Q4_K_M.gguf",
  ];

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("fetches and parses enum", async () => {
    const mockResponse = {
      ok: true,
      json: function() {
        return Promise.resolve({
          UnetLoaderGGUF: {
            input: {
              required: {
                model: [mockModels],  // nested array as per ComfyUI API
              },
            },
          },
        });
      },
    };
    
    global.fetch = makeMockFetch(mockResponse);

    const result = await fetchModelEnum("UnetLoaderGGUF", "http://test:8188");
    expect(result).toEqual(mockModels);
    expect(global.fetch).toHaveBeenCalledWith("http://test:8188/object_info/UnetLoaderGGUF");
  });

  it("throws on HTTP error", async () => {
    global.fetch = makeMockFetch({
      ok: false,
      status: 404,
      text: function() { return Promise.resolve("Not found"); },
    });

    await expect(fetchModelEnum("InvalidLoader", "http://test:8188")).rejects.toThrow("ComfyUI 404");
  });

  it("throws on unexpected structure", async () => {
    global.fetch = makeMockFetch({
      ok: true,
      json: function() {
        return Promise.resolve({ InvalidLoader: { input: { required: {} } } });
      },
    });

    await expect(fetchModelEnum("InvalidLoader", "http://test:8188")).rejects.toThrow("Unexpected enum structure");
  });
});

describe("checkModelFit (mocked)", () => {
  const skillModelFit = {
    local: true,
    enumLoader: "UnetLoaderGGUF",
    costs: { diskGB: 5, vramMB: 4096, secPerImage: 30, dir: "models/diffusion_models" },
  };

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns available=true with models", async () => {
    const mockResponse = {
      ok: true,
      json: function() {
        return Promise.resolve({
          UnetLoaderGGUF: {
            input: {
              required: {
                model: [["model-Q4_K_M.gguf", "model-Q5_K_M.gguf"]],  // nested array
              },
            },
          },
        });
      },
    };
    
    global.fetch = makeMockFetch(mockResponse);

    const result = await checkModelFit(skillModelFit, "http://test:8188");
    expect(result.available).toBe(true);
    expect(result.models.length).toBe(2);
    expect(result.models[0].name).toBe("model-Q4_K_M.gguf");
    expect(result.models[0].sizeGB).toBe(5);
    expect(result.models[0].vramMB).toBe(6144);
    expect(result.models[0].secPerImage).toBe(15);
    expect(result.costs).toEqual(skillModelFit.costs);
  });

  it("returns available=false on fetch error", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("Connection refused"));

    const result = await checkModelFit(skillModelFit, "http://test:8188");
    expect(result.available).toBe(false);
    expect(result.error).toContain("Connection refused");
  });

  it("returns available=true for remote models", async () => {
    const remoteFit = { ...skillModelFit, local: false };
    const result = await checkModelFit(remoteFit);
    expect(result.available).toBe(true);
    expect(result.models).toEqual([]);
    expect(result.error).toBe("Remote model - manual verification needed");
  });
});