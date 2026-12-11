#!/usr/bin/env node
// vendor-skill.mjs - CLI for vendoring external skills

import { VendorEngine } from "../.mind/skills/vendor/index.js";

const args = process.argv.slice(2);
const url = args[0];
const skillName = args.find(a => a.startsWith("--skill="))?.split("=")[1];

if (!url || !skillName) {
  console.error("Usage: vendor-skill <url> --skill <name>");
  console.error("Example: vendor-skill https://github.com/user/repo --skill mind-new-skill");
  process.exit(1);
}

const engine = new VendorEngine();

try {
  const result = await engine.vendorSkill(url, skillName);
  console.log(`✅ Vendored ${skillName} from ${url}`);
  console.log(`   License: ${result.license.split("\n")[0]}`);
  console.log(`   Commit: ${result.commitHash}`);
  console.log(`   Date: ${result.date}`);
  console.log(`   Files: ${result.files.size}`);
  console.log(`   Manifest: .mind/skills/${skillName}/manifest.json`);
} catch (e) {
  console.error("❌ Error:", e instanceof Error ? e.message : String(e));
  process.exit(1);
}