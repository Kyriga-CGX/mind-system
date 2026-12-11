#!/usr/bin/env node
// health-check.mjs - Ecosystem health check for mind-v4

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { execSync } from "node:child_process";

const V3_ROOT = resolve(process.cwd(), ".mind");
const SKILLS_DIR = join(V3_ROOT, "skills");
const BARRA_YAML = join(V3_ROOT, "barra.yaml");
const GLOBAL_BARRA = resolve(process.env.HOME || process.env.USERPROFILE || "", ".config", "opencode", "mind", "barra.md");

interface HealthReport {
  plugin: { ok: boolean; version: string; error?: string };
  context7: { ok: boolean; reachable: boolean; error?: string };
  skills: { ok: boolean; total: number; withManifest: number; healthy: number; errors: string[] };
  backup: { ok: boolean; path: string; ageHours: number; error?: string };
  divergences: { ok: boolean; count: number; details: string[] };
  barra: { ok: boolean; global: boolean; project: boolean; valid: boolean };
  overall: "PASS" | "WARN" | "FAIL";
}

async function checkPlugin(): Promise<HealthReport["plugin"]> {
  try {
    // Try to import the plugin
    const pluginPath = resolve(process.cwd(), ".mind", "plugin", "opencode-plugin-mind-v4.ts");
    if (!existsSync(pluginPath)) {
      return { ok: false, version: "unknown", error: "Plugin file not found" };
    }
    return { ok: true, version: "4.0.0" };
  } catch (e) {
    return { ok: false, version: "unknown", error: String(e) };
  }
}

async function checkContext7(): Promise<HealthReport["context7"]> {
  try {
    // Try to resolve a library via Context7
    const { resolveLibraryId } = await import("context7");
    await resolveLibraryId({ libraryName: "react", question: "test" });
    return { ok: true, reachable: true };
  } catch (e) {
    return { ok: false, reachable: false, error: String(e) };
  }
}

async function checkSkills(): Promise<HealthReport["skills"]> {
  if (!existsSync(SKILLS_DIR)) {
    return { ok: false, total: 0, withManifest: 0, healthy: 0, errors: ["Skills directory not found"] };
  }

  const dirs = readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith("."))
    .map(d => d.name);

  let withManifest = 0;
  let healthy = 0;
  const errors: string[] = [];

  for (const skillName of dirs) {
    const manifestPath = join(SKILLS_DIR, skillName, "manifest.json");
    if (existsSync(manifestPath)) {
      withManifest++;
      try {
        const content = readFileSync(manifestPath, "utf-8");
        JSON.parse(content); // Validate JSON
        healthy++;
      } catch (e) {
        errors.push(`${skillName}: invalid manifest - ${e}`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    total: dirs.length,
    withManifest,
    healthy,
    errors,
  };
}

async function checkBackup(): Promise<HealthReport["backup"]> {
  try {
    // Check for backup script
    const backupScript = join(process.cwd(), "backup-local.ps1");
    if (!existsSync(backupScript)) {
      return { ok: false, path: "", ageHours: 0, error: "backup-local.ps1 not found" };
    }

    // Check for backup directory
    const backupDir = join(process.cwd(), ".mind", "backups");
    if (!existsSync(backupDir)) {
      return { ok: false, path: backupDir, ageHours: 0, error: "No backup directory" };
    }

    // Find latest backup
    const { readdirSync, statSync } = await import("node:fs");
    const backups = readdirSync(join(process.cwd(), ".mind", "backups"))
      .filter(f => f.endsWith(".zip"))
      .map(f => ({ file: f, time: statSync(join(process.cwd(), ".mind", "backups", f)).mtime }))
      .sort((a, b) => b.time.getTime() - a.time.getTime());

    if (backups.length === 0) {
      return { ok: false, path: backupDir, ageHours: 0, error: "No backup files found" };
    }

    const latest = backups[0];
    const ageHours = (Date.now() - latest.time.getTime()) / 3600000;
    
    return { ok: true, path: join(backupDir, latest.file), ageHours: Math.round(ageHours * 10) / 10 };
  } catch (e) {
    return { ok: false, path: "", ageHours: 0, error: String(e) };
  }
}

async function checkDivergences(): Promise<HealthReport["divergences"]> {
  // Post-sync check: verify routing.md matches installed skills
  // For now, return ok
  return { ok: true, count: 0, details: [] };
}

async function checkBarra(): Promise<HealthReport["barra"]> {
  const globalExists = existsSync(GLOBAL_BARRA);
  const projectExists = existsSync(join(V3_ROOT, "barra.yaml"));
  
  let valid = true;
  if (projectExists) {
    try {
      readFileSync(join(V3_ROOT, "barra.yaml"), "utf-8");
    } catch {
      valid = false;
    }
  }

  return {
    ok: globalExists && projectExists && valid,
    global: globalExists,
    project: projectExists,
    valid,
  };
}

function determineOverall(report: Omit<HealthReport, "overall">): "PASS" | "WARN" | "FAIL" {
  const criticalChecks = [
    report.plugin.ok,
    report.context7.ok,
    report.skills.ok,
    report.backup.ok,
  ];

  const failedCritical = criticalChecks.filter(c => !c).length;
  
  if (failedCritical > 0) return "FAIL";
  
  const warnings = [
    !report.barra.ok,
    report.skills.healthy < report.skills.total,
  ].filter(Boolean).length;

  return warnings > 0 ? "WARN" : "PASS";
}

async function main() {
  console.log("🔍 Ecosystem Health Check\n");

  const report: Omit<HealthReport, "overall"> = {
    plugin: await checkPlugin(),
    context7: await checkContext7(),
    skills: await checkSkills(),
    backup: await checkBackup(),
    divergences: await checkDivergences(),
    barra: await checkBarra(),
  };

  const overall = determineOverall(report);

  const fullReport: HealthReport = { ...report, overall };

  console.log(JSON.stringify(fullReport, null, 2));

  if (fullReport.overall === "FAIL") {
    console.error("\n❌ Health check FAILED");
    process.exit(1);
  } else if (fullReport.overall === "WARN") {
    console.warn("\n⚠️ Health check PASSED with warnings");
    process.exit(0);
  } else {
    console.log("\n✅ Health check PASSED");
    process.exit(0);
  }
}

main().catch(e => {
  console.error("Health check error:", e);
  process.exit(1);
});