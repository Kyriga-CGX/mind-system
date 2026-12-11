import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, rmSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  stripJsonComments,
  parseJsonc,
  pluginPath,
  planConfigChange,
  install,
} from "./install-mind-plugin.mjs";

const PLUGIN = "F:/OpenCode Project/Domande/.mind/plugin/opencode-plugin-mind-v4.ts";

test("stripJsonComments keeps // inside strings and removes comments", () => {
  const input = `{
    // line comment
    "url": "http://127.0.0.1:8188/v1",
    /* block */
    "ok": true
  }`;
  const stripped = stripJsonComments(input);
  assert.ok(stripped.includes("http://127.0.0.1:8188/v1"));
  assert.ok(!stripped.includes("line comment"));
  assert.ok(!stripped.includes("block"));
  assert.deepEqual(parseJsonc(input), { url: "http://127.0.0.1:8188/v1", ok: true });
});

test("parseJsonc accepts trailing commas", () => {
  const parsed = parseJsonc(`{ "plugins": ["a",], }`);
  assert.deepEqual(parsed, { plugins: ["a"] });
});

test("parseJsonc accepts a UTF-8 BOM", () => {
  const parsed = parseJsonc(`\uFEFF{ "plugins": [] }`);
  assert.deepEqual(parsed, { plugins: [] });
});

test("pluginPath is absolute and uses forward slashes", () => {
  const path = pluginPath("F:/repo");
  assert.equal(path, "F:/repo/.mind/plugin/opencode-plugin-mind-v4.ts");
  assert.ok(!path.includes("\\"));
});

test("check does not modify; add is idempotent; remove removes", () => {
  const text = `{ "plugins": ["other"] }`;

  const check = planConfigChange(text, PLUGIN, "check");
  assert.equal(check.present, false);
  assert.equal(check.changed, false);
  assert.equal(check.nextText, null);

  const added = planConfigChange(text, PLUGIN, "add");
  assert.equal(added.changed, true);
  assert.deepEqual(added.plugins, ["other", PLUGIN]);

  const again = planConfigChange(added.nextText, PLUGIN, "add");
  assert.equal(again.changed, false);

  const removed = planConfigChange(added.nextText, PLUGIN, "remove");
  assert.equal(removed.changed, true);
  assert.deepEqual(removed.plugins, ["other"]);
});

test("install backs up and writes the global config", () => {
  const dir = mkdtempSync(join(tmpdir(), "mind-install-"));
  const file = join(dir, "opencode.jsonc");
  writeFileSync(
    file,
    `{
      // existing config
      "plugins": ["@tarquinen/opencode-dcp@3.2.0"],
      "skills": ["~/.config/opencode/mind/skills"]
    }`
  );

  try {
    const check = install({ configDir: dir, mode: "check" });
    assert.equal(check.ok, true);
    assert.equal(check.present, false);
    assert.equal(check.changed, false);
    assert.equal(readdirSync(dir).filter((name) => name.includes(".bak-mind-")).length, 0);

    const applied = install({ configDir: dir, mode: "add" });
    assert.equal(applied.changed, true);
    assert.ok(applied.backup && applied.backup.includes(".bak-mind-"));
    const written = readFileSync(file, "utf-8");
    assert.ok(written.includes("opencode-plugin-mind-v4.ts"));
    assert.ok(written.includes("@tarquinen/opencode-dcp@3.2.0"));

    const present = install({ configDir: dir, mode: "check" });
    assert.equal(present.present, true);

    const removed = install({ configDir: dir, mode: "remove" });
    assert.equal(removed.changed, true);
    assert.ok(!readFileSync(file, "utf-8").includes("opencode-plugin-mind-v4.ts"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("install reports a missing config directory", () => {
  const result = install({ configDir: join(tmpdir(), "mind-install-missing-does-not-exist"), mode: "check" });
  assert.equal(result.ok, false);
  assert.match(result.reason, /no opencode/);
});
