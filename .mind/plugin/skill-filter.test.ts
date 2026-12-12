import { describe, it, expect } from "vitest";
import {
  normalizeAllowlist,
  keepSkills,
  removeSkills,
  hasSkill,
} from "./skill-filter.js";

const entries = [
  { id: "1", name: "using-mind" },
  { id: "2", name: "mind-brainstorming" },
  { id: "3", name: "mind-image" },
  { id: "4", name: "three-3d" },
];

describe("skill filter", () => {
  it("always keeps using-mind", () => {
    const allow = normalizeAllowlist(["mind-brainstorming"]);
    expect(allow.has("using-mind")).toBe(true);
  });

  it("keeps only allowed skills plus the core", () => {
    const kept = keepSkills(entries, ["mind-brainstorming"]);
    expect(kept.map((entry) => entry.name)).toEqual(["using-mind", "mind-brainstorming"]);
  });

  it("returns the entries to remove", () => {
    const removed = removeSkills(entries, ["three-3d"]);
    expect(removed.map((entry) => entry.name)).toEqual(["mind-brainstorming", "mind-image"]);
  });

  it("detects a missing skill", () => {
    expect(hasSkill(entries, "mind-image")).toBe(true);
    expect(hasSkill(entries, "mind-mobile-pipeline")).toBe(false);
  });
});
