import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { createSource, VendorSource, VendoredResult } from "./sources.js";

export interface SkillManifest {
  name: string;
  version: string;
  description: string;
  provides: string[];
  requires: string[];
  deps: string[];
  health: { check: string; timeoutMs: number };
  modelFit?: { local: boolean; enumLoader: string; costs?: Record<string, unknown> };
  barra?: { requires: string[]; forbids: string[] };
}

export class VendorEngine {
  private skillsDir: string;

  constructor(skillsDir?: string) {
    this.skillsDir = skillsDir || resolve(process.cwd(), ".mind", "skills");
  }

  async vendorSkill(sourceUrl: string, targetSkillName: string): Promise<VendoredResult> {
    const source = createSource(sourceUrl);
    const { files, license, commitHash, date } = await source.fetch(sourceUrl);
    
    if (!source.validateLicense(license)) {
      throw new Error(`License not SPDX-compliant: ${license}`);
    }

    // Create target skill directory
    const targetDir = join(this.skillsDir, targetSkillName);
    if (!existsSync(targetDir)) {
      mkdirSync(targetDir, { recursive: true });
    }

    // Write vendored files to reference/
    const referenceDir = join(targetDir, "reference");
    if (!existsSync(referenceDir)) {
      mkdirSync(referenceDir, { recursive: true });
    }

    for (const [name, content] of files) {
      const vendoredName = name.replace(/\.md$/, `-vendored.md`);
      const vendoredPath = join(referenceDir, vendoredName);
      
      const header = `---
source: ${sourceUrl}
license: ${license.split("\n")[0].trim()}
commit: ${commitHash}
date: ${date}
---

`;
      writeFileSync(vendoredPath, header + content);
    }

    // Generate minimal manifest
    const manifest: SkillManifest = {
      name: targetSkillName,
      version: "1.0.0-vendored",
      description: `Vendored from ${sourceUrl}`,
      provides: [targetSkillName],
      requires: [],
      deps: [],
      health: { check: "health-check.mjs", timeoutMs: 5000 },
    };

    // Write manifest
    writeFileSync(join(targetDir, "manifest.json"), JSON.stringify(manifest, null, 2));

    return { manifest: { ...manifest } as Record<string, unknown>, files, license, commitHash, date };
  }

  async updateManifestRequires(skillName: string, vendoredFrom: string): Promise<void> {
    const manifestPath = join(this.skillsDir, skillName, "manifest.json");
    if (!existsSync(manifestPath)) return;
    
    const content = readFileSync(manifestPath, "utf-8");
    const manifest = JSON.parse(content) as SkillManifest;
    
    if (!manifest.requires.includes(vendoredFrom)) {
      manifest.requires.push(vendoredFrom);
      writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    }
  }
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const url = args[0];
  const skillName = args.find(a => a.startsWith("--skill="))?.split("=")[1];
  
  if (!url || !skillName) {
    console.error("Usage: vendor-skill <url> --skill <name>");
    process.exit(1);
  }
  
  const engine = new VendorEngine();
  try {
    const result = await engine.vendorSkill(url, skillName);
    console.log(`Vendored ${skillName} from ${url}`);
    console.log(`License: ${result.license.split("\n")[0]}`);
    console.log(`Commit: ${result.commitHash}`);
    console.log(`Date: ${result.date}`);
    console.log(`Files: ${result.files.size}`);
  } catch (e) {
    console.error("Error:", e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}