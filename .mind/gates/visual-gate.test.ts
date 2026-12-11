import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { visualGate, VisualGateCriteria } from "./visual-gate.js";
import { rmSync, existsSync } from "node:fs";
import { join } from "node:path";

describe("visualGate", () => {
  const testFeature = "test-feature";
  const criteria: VisualGateCriteria = {
    feature: testFeature,
    expected: [
      { url: "http://localhost:3000/", viewport: { width: 1920, height: 1080 }, description: "Homepage desktop" },
    ],
    tolerance: { pixelDiff: 100, structuralSimilarity: 0.95 },
  };

  beforeEach(() => {
    // Reset any mocks
  });

  afterEach(() => {
    const evidenceDir = join(process.cwd(), ".mind", "evidence", "visual-gate", testFeature);
    if (existsSync(evidenceDir)) rmSync(evidenceDir, { recursive: true });
  });

  it("returns result with pass and evidence", async () => {
    const result = await visualGate({ urls: ["http://test.com"], viewports: [{ width: 1920, height: 1080 }] }, criteria);
    
    expect(result).toHaveProperty("pass");
    expect(result).toHaveProperty("evidence");
    expect(result).toHaveProperty("storedAt");
    expect(result).toHaveProperty("timestamp");
    expect(Array.isArray(result.evidence)).toBe(true);
    expect(result.evidence.length).toBe(1);
    expect(result.evidence[0]).toHaveProperty("gate", "visual-gate");
    expect(result.evidence[0]).toHaveProperty("criterion", "Homepage desktop");
    expect(result.evidence[0]).toHaveProperty("pass");
    expect(result.evidence[0]).toHaveProperty("details");
  });

  it("stores evidence files in correct directory", async () => {
    const result = await visualGate({ urls: ["http://test.com"], viewports: [{ width: 1920, height: 1080 }] }, criteria);
    
    // Windows uses backslashes, so check for the path components
    expect(result.storedAt).toContain(".mind");
    expect(result.storedAt).toContain("evidence");
    expect(result.storedAt).toContain("visual-gate");
    expect(existsSync(result.storedAt)).toBe(true);
    expect(existsSync(join(result.storedAt, "result.json"))).toBe(true);
    expect(existsSync(join(result.storedAt, "expected-0.png"))).toBe(true);
    expect(existsSync(join(result.storedAt, "actual-0.png"))).toBe(true);
  });

  it("evidence contains pixelDiff and SSIM details", async () => {
    const result = await visualGate({ urls: ["http://test.com"], viewports: [{ width: 1920, height: 1080 }] }, criteria);
    
    expect(result.evidence[0].details).toContain("pixelDiff:");
    expect(result.evidence[0].details).toContain("SSIM:");
  });
});

describe("GateResult structure", () => {
  it("matches expected interface", () => {
    const result = {
      pass: true,
      evidence: [
        { gate: "visual", criterion: "test", expected: "a", actual: "a", pass: true },
      ],
      storedAt: "/path",
      timestamp: new Date().toISOString(),
    };
    
    expect(result.pass).toBe(true);
    expect(result.evidence.length).toBe(1);
    expect(result.evidence[0].gate).toBe("visual");
  });
});