import { GateResult, Evidence, VisualGateCriteria, ScreenshotSpec } from "./types.js";
import { mkdirSync, writeFileSync, existsSync, readFileSync, rmSync } from "node:fs";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { PNG } from "pngjs";

const EVIDENCE_DIR = resolve(process.cwd(), ".mind", "evidence", "visual-gate");

const BROWSER_CANDIDATES = [
  process.env.EDGE_BIN,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/microsoft-edge",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean) as string[];

function findBrowser(): string | null {
  for (const candidate of BROWSER_CANDIDATES) {
    if (candidate && existsSync(candidate)) return candidate;
  }
  return null;
}

/**
 * Capture a real PNG of a URL with a headless browser.
 *
 * Throws when no browser is available; visualGate then reports the failure
 * instead of writing a placeholder image.
 */
export async function captureScreenshot(
  url: string,
  viewport: { width: number; height: number }
): Promise<Buffer> {
  const browser = findBrowser();
  if (!browser) {
    throw new Error("No Chromium/Edge browser found for screenshot capture");
  }

  const stamp = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const outFile = join(tmpdir(), `mind-shot-${stamp}.png`);
  const profileDir = join(tmpdir(), `mind-shot-profile-${stamp}`);
  mkdirSync(profileDir, { recursive: true });

  try {
    const result = spawnSync(
      browser,
      [
        "--headless=new",
        "--no-first-run",
        "--no-default-browser-check",
        "--hide-scrollbars",
        "--enable-unsafe-swiftshader",
        "--use-angle=swiftshader",
        `--user-data-dir=${profileDir}`,
        `--window-size=${viewport.width},${viewport.height}`,
        "--virtual-time-budget=2500",
        `--screenshot=${outFile}`,
        url,
      ],
      { timeout: 30000, windowsHide: true }
    );

    if (result.error) throw result.error;
    if (!existsSync(outFile)) {
      throw new Error(`Browser did not write a screenshot (exit ${result.status})`);
    }
    return readFileSync(outFile);
  } finally {
    try { rmSync(outFile, { force: true }); } catch { /* already gone */ }
    try { rmSync(profileDir, { recursive: true, force: true }); } catch { /* locked */ }
  }
}

interface DecodedPng {
  width: number;
  height: number;
  data: Buffer;
}

function decodePng(buffer: Buffer): DecodedPng {
  return PNG.sync.read(buffer) as DecodedPng;
}

/**
 * Number of pixels whose RGB differ between the two PNGs.
 *
 * This decodes both images; it is not a byte-by-byte file diff. Different
 * dimensions count every pixel of the larger image as different.
 */
export function pixelDiff(actual: Buffer, expected: Buffer): number {
  if (!actual?.length || !expected?.length) return Number.POSITIVE_INFINITY;

  let a: DecodedPng;
  let b: DecodedPng;
  try {
    a = decodePng(actual);
    b = decodePng(expected);
  } catch {
    return Number.POSITIVE_INFINITY;
  }

  if (a.width !== b.width || a.height !== b.height) {
    return Math.max(a.width * a.height, b.width * b.height);
  }

  let diff = 0;
  const length = Math.min(a.data.length, b.data.length);
  for (let i = 0; i + 2 < length; i += 4) {
    if (
      a.data[i] !== b.data[i] ||
      a.data[i + 1] !== b.data[i + 1] ||
      a.data[i + 2] !== b.data[i + 2]
    ) {
      diff += 1;
    }
  }
  return diff;
}

/**
 * Structural similarity over luminance (SSIM constants for 8-bit images).
 *
 * Returns 1 for identical images and 0 when dimensions differ.
 */
export function structuralSimilarity(actual: Buffer, expected: Buffer): number {
  if (!actual?.length || !expected?.length) return 0;

  let a: DecodedPng;
  let b: DecodedPng;
  try {
    a = decodePng(actual);
    b = decodePng(expected);
  } catch {
    return 0;
  }

  if (a.width !== b.width || a.height !== b.height) return 0;

  const count = a.width * a.height;
  if (count === 0) return 0;

  const lumA = new Float64Array(count);
  const lumB = new Float64Array(count);
  let meanA = 0;
  let meanB = 0;

  for (let p = 0, i = 0; p < count; p++, i += 4) {
    const la = 0.299 * a.data[i] + 0.587 * a.data[i + 1] + 0.114 * a.data[i + 2];
    const lb = 0.299 * b.data[i] + 0.587 * b.data[i + 1] + 0.114 * b.data[i + 2];
    lumA[p] = la;
    lumB[p] = lb;
    meanA += la;
    meanB += lb;
  }
  meanA /= count;
  meanB /= count;

  let varA = 0;
  let varB = 0;
  let cov = 0;
  for (let p = 0; p < count; p++) {
    const da = lumA[p] - meanA;
    const db = lumB[p] - meanB;
    varA += da * da;
    varB += db * db;
    cov += da * db;
  }
  varA /= count;
  varB /= count;
  cov /= count;

  const C1 = 6.5025; // (0.01 * 255)^2
  const C2 = 58.5225; // (0.03 * 255)^2
  const numerator = (2 * meanA * meanB + C1) * (2 * cov + C2);
  const denominator = (meanA * meanA + meanB * meanB + C1) * (varA + varB + C2);
  if (denominator === 0) return 1;
  return Math.max(0, Math.min(1, numerator / denominator));
}

export interface VisualGateDeps {
  capture?: (url: string, viewport: { width: number; height: number }) => Promise<Buffer>;
}

export async function visualGate(
  artifact: { urls: string[]; viewports: { width: number; height: number }[] },
  criteria: VisualGateCriteria,
  deps: VisualGateDeps = {}
): Promise<GateResult> {
  const evidence: Evidence[] = [];
  const timestamp = new Date().toISOString();
  const runDir = join(EVIDENCE_DIR, criteria.feature, timestamp.replace(/[:.]/g, "-"));

  if (!existsSync(runDir)) {
    mkdirSync(runDir, { recursive: true });
  }

  const capture = deps.capture ?? captureScreenshot;

  for (let i = 0; i < criteria.expected.length; i++) {
    const spec = criteria.expected[i];
    const viewport = spec.viewport || artifact.viewports[i] || { width: 1920, height: 1080 };

    let actual: Buffer;
    let captureError: string | null = null;
    try {
      actual = await capture(spec.url, viewport);
    } catch (error) {
      captureError = error instanceof Error ? error.message : String(error);
      actual = Buffer.alloc(0);
    }

    const baselineExists = Boolean(spec.baselinePath && existsSync(spec.baselinePath));
    const expected = baselineExists
      ? readFileSync(spec.baselinePath as string)
      : actual;

    const diff = baselineExists ? pixelDiff(actual, expected) : 0;
    const ssim = baselineExists ? structuralSimilarity(actual, expected) : actual.length > 0 ? 1 : 0;
    const compared = baselineExists && actual.length > 0;
    const pass =
      compared &&
      diff < criteria.tolerance.pixelDiff &&
      ssim > criteria.tolerance.structuralSimilarity;

    evidence.push({
      gate: "visual-gate",
      criterion: spec.description,
      expected: {
        url: spec.url,
        viewport,
        baselinePath: spec.baselinePath ?? null,
        baselineCreated: !baselineExists,
      },
      actual: {
        url: spec.url,
        viewport,
        size: actual.length,
        captureError,
      },
      pass,
      details: captureError
        ? `capture failed: ${captureError}`
        : baselineExists
          ? `pixelDiff: ${diff}/${criteria.tolerance.pixelDiff}, SSIM: ${ssim.toFixed(4)}/${criteria.tolerance.structuralSimilarity}`
          : `baseline created from actual; pixelDiff: 0, SSIM: 1.0000 (no comparison yet)`,
    });

    writeFileSync(join(runDir, `expected-${i}.png`), expected);
    writeFileSync(join(runDir, `actual-${i}.png`), actual);
  }

  const result: GateResult = {
    pass: evidence.length > 0 && evidence.every((entry) => entry.pass),
    evidence,
    storedAt: runDir,
    timestamp,
  };

  writeFileSync(join(runDir, "result.json"), JSON.stringify(result, null, 2));

  return result;
}
