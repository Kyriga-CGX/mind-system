import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = (process.env.MIND_COMFY_URL || "http://127.0.0.1:8189").replace(/\/$/, "");
const DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(DIR, "03-master");
const PROMPTS = path.join(DIR, "prompts.json");

const WIDTH = 832;
const HEIGHT = 1024;
const STEPS = 32;
const CFG = 2.5;
const SHIFT = 3.1;

const SPEC = {
  unet: "qwen-image-2.1-UC-Q4_K_M.gguf",
  clip: "qwen3vl_8b_heretic-Q4_K_M.gguf",
  vae: "qwen_image_2.1_vae_bf16.safetensors",
};

function graph(prompt, negative, seed) {
  return {
    "1": { class_type: "UnetLoaderGGUF", inputs: { unet_name: SPEC.unet } },
    "2": { class_type: "CLIPLoaderGGUF", inputs: { clip_name: SPEC.clip, type: "qwen_image" } },
    "3": { class_type: "QwenImage21Cache", inputs: { model: ["1", 0], device: "auto", dtype: "default" } },
    "4": { class_type: "VAELoader", inputs: { vae_name: SPEC.vae } },
    "5": { class_type: "ModelSamplingAuraFlow", inputs: { model: ["3", 0], shift: SHIFT } },
    "6": {
      class_type: "TextEncodeQwenImage21",
      inputs: { clip: ["2", 0], prompt, negative_prompt: negative, resolution: 1024, images: [] },
    },
    "7": { class_type: "EmptyLatentImage", inputs: { width: WIDTH, height: HEIGHT, batch_size: 1 } },
    "8": {
      class_type: "KSampler",
      inputs: {
        model: ["5", 0],
        seed,
        steps: STEPS,
        cfg: CFG,
        sampler_name: "euler",
        scheduler: "simple",
        positive: ["6", 0],
        negative: ["6", 1],
        latent_image: ["7", 0],
        denoise: 1.0,
      },
    },
    "9": { class_type: "VAEDecode", inputs: { samples: ["8", 0], vae: ["4", 0] } },
    "10": { class_type: "SaveImage", inputs: { images: ["9", 0], filename_prefix: "mind-donna/qwen21" } },
  };
}

async function post(route, body) {
  const r = await fetch(BASE + route, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error("POST " + route + " -> " + r.status + " " + (await r.text()).slice(0, 400));
  return r.json();
}

async function waitFor(id) {
  for (;;) {
    const r = await fetch(BASE + "/history/" + id);
    const h = await r.json();
    if (h[id] && h[id].status && h[id].status.completed) return h[id];
    if (h[id] && h[id].status && h[id].status.status_str === "error") {
      throw new Error("esecuzione fallita: " + JSON.stringify(h[id].status).slice(0, 600));
    }
    await new Promise((res) => setTimeout(res, 2000));
  }
}

async function main() {
  const items = JSON.parse(fs.readFileSync(PROMPTS, "utf8"));
  fs.mkdirSync(OUT, { recursive: true });
  const log = [];
  for (const item of items) {
    const t0 = Date.now();
    const { prompt_id } = await post("/prompt", { prompt: graph(item.prompt, item.negative, item.seed) });
    const h = await waitFor(prompt_id);
    const imgs = Object.values(h.outputs).flatMap((o) => o.images || []);
    if (!imgs.length) throw new Error(item.id + ": nessuna immagine in output");
    const img = imgs[0];
    const q = new URLSearchParams({ filename: img.filename, subfolder: img.subfolder || "", type: img.type || "output" });
    const buf = Buffer.from(await (await fetch(BASE + "/view?" + q)).arrayBuffer());
    const dest = path.join(OUT, item.id + ".png");
    fs.writeFileSync(dest, buf);
    const secs = Math.round((Date.now() - t0) / 1000);
    log.push({ id: item.id, file: dest, width: WIDTH, height: HEIGHT, steps: STEPS, cfg: CFG, shift: SHIFT, seed: item.seed, bytes: buf.length, seconds: secs });
    console.log(item.id.padEnd(12) + secs + "s  " + (buf.length / 1024).toFixed(0) + " KB  " + dest);
  }
  fs.writeFileSync(path.join(DIR, "gen-log.json"), JSON.stringify(log, null, 2));
}

main().catch((e) => {
  console.error("gen: " + (e && e.message ? e.message : e));
  process.exitCode = 1;
});
