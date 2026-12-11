export interface ModelInfo {
  name: string;
  sizeGB: number;
  vramMB: number;
  secPerImage: number;
  dir: string;
}

export interface ModelFitResult {
  available: boolean;
  models: ModelInfo[];
  costs?: { diskGB: number; vramMB: number; secPerImage: number; dir: string };
  error?: string;
}

export interface SkillModelFit {
  local: boolean;
  enumLoader: string;
  costs?: { diskGB: number; vramMB: number; secPerImage: number; dir: string };
}

const COMFYUI_BASE_URL = "http://127.0.0.1:8188";

export function parseModelSize(filename: string): number {
  // Estimate size from filename (e.g., "model-Q4_K_M.gguf" ~ 5GB)
  const q4Match = filename.match(/Q4[_-]?K[_-]?M/i);
  const q5Match = filename.match(/Q5[_-]?K[_-]?M/i);
  const q8Match = filename.match(/Q8[_-]?0/i);
  const fp16Match = filename.match(/fp16/i);
  
  if (q4Match) return 5;
  if (q5Match) return 7;
  if (q8Match) return 12;
  if (fp16Match) return 16;
  return 5; // default
}

export function estimateVRAM(sizeGB: number): number {
  // VRAM ~ size * 1.2 for KV cache + overhead
  return Math.ceil(sizeGB * 1.2 * 1024);
}

export function estimateSecPerImage(sizeGB: number): number {
  // Rough estimate: 2-5 sec per GB on RTX 3080
  return Math.ceil(sizeGB * 3);
}

export async function fetchModelEnum(enumLoader: string, baseUrl: string = COMFYUI_BASE_URL): Promise<string[]> {
  const response = await fetch(`${baseUrl}/object_info/${enumLoader}`);
  if (!response.ok) {
    throw new Error(`ComfyUI ${response.status}: ${await response.text()}`);
  }
  const data = await response.json();
  const enumData = data[enumLoader];
  if (!enumData?.input?.required?.model?.[0]) {
    throw new Error("Unexpected enum structure");
  }
  return enumData.input.required.model[0];
}

export async function checkModelFit(
  skillModelFit: SkillModelFit,
  baseUrl: string = COMFYUI_BASE_URL
): Promise<ModelFitResult> {
  if (!skillModelFit.local) {
    return { available: true, models: [], error: "Remote model - manual verification needed" };
  }

  try {
    const modelNames = await fetchModelEnum(skillModelFit.enumLoader, baseUrl);
    
    const models: ModelInfo[] = modelNames.map(name => {
      const sizeGB = parseModelSize(name);
      return {
        name,
        sizeGB,
        vramMB: estimateVRAM(sizeGB),
        secPerImage: estimateSecPerImage(sizeGB),
        dir: skillModelFit.costs?.dir || "models/diffusion_models",
      };
    });

    return {
      available: models.length > 0,
      models,
      costs: skillModelFit.costs,
    };
  } catch (e) {
    return {
      available: false,
      models: [],
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const enumLoader = process.argv[2] || "UnetLoaderGGUF";
  const baseUrl = process.argv[3] || COMFYUI_BASE_URL;
  
  console.log(`Fetching model enum from ${baseUrl}/object_info/${enumLoader}...`);
  
  try {
    const models = await fetchModelEnum(enumLoader, baseUrl);
    console.log(`\nFound ${models.length} models:`);
    
    for (const name of models) {
      const sizeGB = parseModelSize(name);
      console.log(`  ${name}`);
      console.log(`    ~${sizeGB}GB disk, ~${estimateVRAM(sizeGB)}MB VRAM, ~${estimateSecPerImage(sizeGB)}s/image`);
    }
  } catch (e) {
    console.error("Error:", e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}