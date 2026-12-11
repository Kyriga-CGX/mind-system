import { describe, it, expect, afterEach } from "vitest";
import {
  visualGate,
  pixelDiff,
  structuralSimilarity,
  VisualGateCriteria,
} from "./visual-gate.js";
import { mkdirSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { PNG } from "pngjs";

const testFeature = "test-feature";
const evidenceDir = join(process.cwd(), ".mind", "evidence", "visual-gate", testFeature);

function solidPng(r: number, g: number, b: number, width = 8, height = 8): Buffer {
  const png = new PNG({ width, height });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = r;
    png.data[i + 1] = g;
    png.data[i + 2] = b;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

function criteriaWith(baselinePath?: string): VisualGateCriteria {
  return {
    feature: testFeature,
    expected: [
      {
        url: "http://fixture.local/",
        viewport: { width: 8, height: 8 },
        description: "Fixture 8x8",
        baselinePath,
      },
    ],
    tolerance: { pixelDiff: 10, structuralSimilarity: 0.95 },
  };
}

afterEach(() => {
  if (existsSync(evidenceDir)) rmSync(evidenceDir, { recursive: true, force: true });
});

describe("real pixel comparison", () => {
  it("returns 0 diff and SSIM 1 for identical PNGs", () => {
    const png = solidPng(200, 30, 40);
    expect(pixelDiff(png, png)).toBe(0);
    expect(structuralSimilarity(png, png)).toBeCloseTo(1, 5);
  });

  it("counts every differing pixel for different colours", () => {
    const red = solidPng(255, 0, 0);
    const blue = solidPng(0, 0, 255);
    expect(pixelDiff(red, blue)).toBe(64);
    expect(structuralSimilarity(red, blue)).toBeLessThan(0.95);
  });

  it("does not compare different dimensions as equal", () => {
    const small = solidPng(1, 2, 3, 8, 8);
    const big = solidPng(1, 2, 3, 16, 16);
    expect(pixelDiff(small, big)).toBe(256);
    expect(structuralSimilarity(small, big)).toBe(0);
  });
});

describe("visualGate", () => {
  it("captures and stores evidence files", async () => {
    const captured = solidPng(10, 20, 30);
    const result = await visualGate(
      { urls: ["http://fixture.local/"], viewports: [{ width: 8, height: 8 }] },
      criteriaWith(),
      { capture: async () => captured }
    );

    expect(result.evidence).toHaveLength(1);
    expect(result.evidence[0].gate).toBe("visual-gate");
    expect(result.evidence[0].criterion).toBe("Fixture 8x8");
    // No baseline: the run creates one and does not claim success.
    expect(result.pass).toBe(false);
    expect(result.evidence[0].details).toContain("baseline created");

    expect(result.storedAt).toContain(".mind");
    expect(result.storedAt).toContain("evidence");
    expect(result.storedAt).toContain("visual-gate");
    expect(existsSync(result.storedAt)).toBe(true);
    expect(existsSync(join(result.storedAt, "result.json"))).toBe(true);
    expect(existsSync(join(result.storedAt, "expected-0.png"))).toBe(true);
    expect(existsSync(join(result.storedAt, "actual-0.png"))).toBe(true);
  });

  it("passes when the actual matches the baseline", async () => {
    mkdirSync(evidenceDir, { recursive: true });
    const baseline = join(evidenceDir, "baseline.png");
    const png = solidPng(120, 130, 140);
    writeFileSync(baseline, png);

    const result = await visualGate(
      { urls: ["http://fixture.local/"], viewports: [{ width: 8, height: 8 }] },
      criteriaWith(baseline),
      { capture: async () => png }
    );

    expect(result.pass).toBe(true);
    expect(result.evidence[0].details).toContain("pixelDiff: 0/10");
    expect(result.evidence[0].details).toContain("SSIM:");
  });

  it("fails when the actual diverges from the baseline", async () => {
    mkdirSync(evidenceDir, { recursive: true });
    const baseline = join(evidenceDir, "baseline.png");
    writeFileSync(baseline, solidPng(255, 0, 0));

    const result = await visualGate(
      { urls: ["http://fixture.local/"], viewports: [{ width: 8, height: 8 }] },
      criteriaWith(baseline),
      { capture: async () => solidPng(0, 0, 255) }
    );

    expect(result.pass).toBe(false);
    expect(result.evidence[0].details).toContain("pixelDiff: 64/10");
  });

  it("reports a capture failure instead of a placeholder", async () => {
    const result = await visualGate(
      { urls: ["http://fixture.local/"], viewports: [{ width: 8, height: 8 }] },
      criteriaWith(),
      { capture: async () => { throw new Error("no browser"); } }
    );

    expect(result.pass).toBe(false);
    expect(result.evidence[0].details).toContain("capture failed");
  });
});
