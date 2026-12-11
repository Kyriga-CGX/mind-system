import { readFileSync, existsSync, readdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { SkillManifest, SkillManifestValidator, HealthCheck, ModelFit } from "./manifest-schema.js";

export interface HealthResult {
  ok: boolean;
  latency: number;
  deps: string[];
  error?: string;
}

export interface ModelFitResult {
  available: boolean;
  models: string[];
  costs?: { diskGB: number; vramMB: number; secPerCall: number; dir: string };
  error?: string;
}

export interface SkillEntry {
  manifest: SkillManifest;
  path: string;
  loadedAt: string;
}

export class SkillRegistry {
  private skills: Map<string, SkillEntry> = new Map();
  private skillsDir: string;

  constructor(skillsDir?: string) {
    this.skillsDir = skillsDir || resolve(process.cwd(), ".mind", "skills");
  }

  loadAll(): Map<string, SkillEntry> {
    this.skills.clear();
    
    if (!existsSync(this.skillsDir)) {
      console.warn(`[SkillRegistry] Skills directory not found: ${this.skillsDir}`);
      return this.skills;
    }

    const dirs = readdirSync(this.skillsDir, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name);

    for (const dir of dirs) {
      const manifestPath = join(this.skillsDir, dir, "manifest.json");
      if (existsSync(manifestPath)) {
        try {
          const content = readFileSync(manifestPath, "utf-8");
          const manifest = JSON.parse(content);
          const validated = SkillManifestValidator.validate(manifest);
          
          this.skills.set(validated.name, {
            manifest: validated,
            path: join(this.skillsDir, dir),
            loadedAt: new Date().toISOString(),
          });
        } catch (e) {
          console.error(`[SkillRegistry] Failed to load skill from ${dir}:`, e);
        }
      }
    }

    return this.skills;
  }

  get(name: string): SkillEntry | undefined {
    return this.skills.get(name);
  }

  getAll(): SkillEntry[] {
    return Array.from(this.skills.values());
  }

  async healthCheck(skillName: string): Promise<HealthResult> {
    const entry = this.skills.get(skillName);
    if (!entry) {
      return { ok: false, latency: 0, deps: [], error: "Skill not found" };
    }

    const start = Date.now();
    const healthScript = join(entry.path, entry.manifest.health.check);

    try {
      if (!existsSync(healthScript)) {
        return { 
          ok: false, 
          latency: Date.now() - start, 
          deps: entry.manifest.deps,
          error: `Health script not found: ${healthScript}` 
        };
      }

      // Import and run health check
      const healthModule = await import(healthScript);
      const checkFn = healthModule.default || healthModule.healthCheck || healthModule.check;
      
      if (typeof checkFn !== "function") {
        return { 
          ok: false, 
          latency: Date.now() - start, 
          deps: entry.manifest.deps,
          error: "Health check export not a function" 
        };
      }

      const result = await checkFn();
      return {
        ok: result === true || (result && result.ok === true),
        latency: Date.now() - start,
        deps: entry.manifest.deps,
      };
    } catch (e) {
      return {
        ok: false,
        latency: Date.now() - start,
        deps: entry.manifest.deps,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  }

  async modelFitCheck(skillName: string, comfyUIBaseUrl: string = "http://127.0.0.1:8188"): Promise<ModelFitResult> {
    const entry = this.skills.get(skillName);
    if (!entry) {
      return { available: false, models: [], error: "Skill not found" };
    }

    if (!entry.manifest.modelFit) {
      return { available: true, models: [], costs: entry.manifest.modelFit?.costs };
    }

    try {
      const enumLoader = entry.manifest.modelFit.enumLoader;
      const response = await fetch(`${comfyUIBaseUrl}/object_info/${enumLoader}`);
      
      if (!response.ok) {
        return { 
          available: false, 
          models: [], 
          error: `ComfyUI ${response.status}: ${await response.text()}` 
        };
      }

      const data = await response.json();
      const enumData = data[enumLoader];
      
      if (!enumData?.input?.required?.model?.[0]) {
        return { available: false, models: [], error: "Unexpected enum structure" };
      }

      const models = enumData.input.required.model[0];
      return {
        available: models.length > 0,
        models,
        costs: entry.manifest.modelFit.costs,
      };
    } catch (e) {
      return {
        available: false,
        models: [],
        error: e instanceof Error ? e.message : String(e),
      };
    }
  }
}

export const skillRegistry = new SkillRegistry();