import { GateResult, Evidence, VisualGateCriteria, ScreenshotSpec } from "./types.js";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";

const EVIDENCE_DIR = resolve(process.cwd(), ".mind", "evidence", "visual-gate");

export async function captureScreenshot(url: string, viewport: { width: number; height: number }): Promise<Buffer> {
  // This would use Playwright/Puppeteer in real implementation
  // For now, return a placeholder
  return Buffer.from("placeholder-screenshot");
}

export function pixelDiff(actual: Buffer, expected: Buffer): number {
  // Simplified pixel comparison
  if (actual.length !== expected.length) return actual.length;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) {
    if (actual[i] !== expected[i]) diff++;
  }
  return diff;
}

export function structuralSimilarity(actual: Buffer, expected: Buffer): number {
  // Simplified SSIM - in real implementation use proper algorithm
  return 1.0 - (pixelDiff(actual, expected) / Math.max(actual.length, expected.length));
}

export async function visualGate(artifact: { urls: string[]; viewports: { width: number; height: number }[] }, criteria: VisualGateCriteria): Promise<GateResult> {
  const evidence: Evidence[] = [];
  const timestamp = new Date().toISOString();
  const runDir = join(EVIDENCE_DIR, criteria.feature, timestamp.replace(/[:.]/g, "-"));
  
  if (!existsSync(runDir)) {
    mkdirSync(runDir, { recursive: true });
  }

  for (let i = 0; i < criteria.expected.length; i++) {
    const spec = criteria.expected[i];
    const viewport = artifact.viewports[i] || { width: 1920, height: 1080 };
    
    // Capture actual screenshot
    const actual = await captureScreenshot(spec.url, viewport);
    
    // In real implementation, load expected screenshot from file
    // For now, create placeholder expected
    const expected = Buffer.from("expected-screenshot-placeholder");
    
    const diff = pixelDiff(actual, expected);
    const ssim = structuralSimilarity(actual, expected);
    
    const pass = diff < criteria.tolerance.pixelDiff && ssim > criteria.tolerance.structuralSimilarity;
    
    evidence.push({
      gate: "visual-gate",
      criterion: spec.description,
      expected: { url: spec.url, viewport },
      actual: { url: spec.url, viewport, size: actual.length },
      pass,
      details: `pixelDiff: ${diff}/${criteria.tolerance.pixelDiff}, SSIM: ${ssim.toFixed(4)}/${criteria.tolerance.structuralSimilarity}`,
    });

    // Save evidence files
    writeFileSync(join(runDir, `expected-${i}.png`), expected);
    writeFileSync(join(runDir, `actual-${i}.png`), actual);
  }

  const result: GateResult = {
    pass: evidence.every(e => e.pass),
    evidence,
    storedAt: runDir,
    timestamp,
  };

  // Save result JSON
  writeFileSync(join(runDir, "result.json"), JSON.stringify(result, null, 2));

  return result;
}