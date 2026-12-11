#!/usr/bin/env node
// model-fit.mjs - CLI for checking ComfyUI model availability and costs

import { fetchModelEnum, checkModelFit, COMFYUI_BASE_URL, ModelInfo } from "./model-fit.js";

const enumLoader = process.argv[2] || "UnetLoaderGGUF";
const baseUrl = process.argv[3] || COMFYUI_BASE_URL;

async function main() {
  console.log(`Fetching model enum from ${baseUrl}/object_info/${enumLoader}...`);
  
  try {
    const models = await fetchModelEnum(enumLoader, baseUrl);
    console.log(`\nFound ${models.length} models:`);
    
    for (const name of models) {
      const sizeGB = parseModelSize(name);
      const vramMB = estimateVRAM(sizeGB);
      const secPerImage = estimateSecPerImage(sizeGB);
      
      console.log(`  ${name}`);
      console.log(`    ~${sizeGB}GB disk, ~${vramMB}MB VRAM, ~${secPerImage}s/image`);
      console.log(`    dir: models/diffusion_models`);
    }
    
    console.log("\n--- Summary ---");
    const totalGB = models.reduce((sum, n) => sum + parseModelSize(n), 0);
    const maxVRAM = Math.max(...models.map(n => estimateVRAM(parseModelSize(n))));
    console.log(`Total models: ${models.length}`);
    console.log(`Total disk (if all): ~${totalGB}GB`);
    console.log(`Max VRAM needed: ~${maxVRAM}MB`);
  } catch (e) {
    console.error("Error:", e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}

function parseModelSize(filename: string): number {
  const q4Match = filename.match(/Q4[_-]?K[_-]?M/i);
  const q5Match = filename.match(/Q5[_-]?K[_-]?M/i);
  const q8Match = filename.match(/Q8[_-]?0/i);
  const fp16Match = filename.match(/fp16/i);
  
  if (q4Match) return 5;
  if (q5Match) return 7;
  if (q8Match) return 12;
  if (fp16Match) return 16;
  return 5;
}

function estimateVRAM(sizeGB: number): number {
  return Math.ceil(sizeGB * 1.2 * 1024);
}

function estimateSecPerImage(sizeGB: number): number {
  return Math.ceil(sizeGB * 3);
}

main();