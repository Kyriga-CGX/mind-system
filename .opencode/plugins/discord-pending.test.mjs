import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import plugin, { pendingNotices } from "./discord-pending.js";

const VALID = {
  tag: "announce/game-design/v0.0.1-2",
  flusso: "game-design",
  versione: "v0.0.1-2",
  data: "2026-11-26",
  repo: "Domande",
};

function tmpQueue() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "discord-pending-test-"));
  mkdirSync(path.join(dir, "done"), { recursive: true });
  return dir;
}

function withQueueDir(dir, fn) {
  const prev = process.env.DISCORD_QUEUE_DIR;
  process.env.DISCORD_QUEUE_DIR = dir;
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      if (prev === undefined) delete process.env.DISCORD_QUEUE_DIR;
      else process.env.DISCORD_QUEUE_DIR = prev;
    });
}

test("(1) 1 JSON valido + 1 malformato (+ 1 gia in done/) -> 1 voce", () => {
  const dir = tmpQueue();
  writeFileSync(path.join(dir, "announce-game-design-v0.0.1-2.json"), JSON.stringify(VALID), "utf8");
  writeFileSync(path.join(dir, "rotto.json"), "{ non json !!!", "utf8");
  const doneName = "announce-altro-v9.9.9.json";
  writeFileSync(path.join(dir, doneName), JSON.stringify({ ...VALID, flusso: "altro", versione: "v9.9.9" }), "utf8");
  writeFileSync(path.join(dir, "done", doneName), JSON.stringify({ ...VALID, flusso: "altro", versione: "v9.9.9" }), "utf8");
  assert.deepEqual(pendingNotices(dir), ["game-design v0.0.1-2"]);
});

test("(2) dir vuota -> []", () => {
  assert.deepEqual(pendingNotices(tmpQueue()), []);
});

test("(3) handler con ctx stub non lancia e segnala (iniezione + backstop log)", async () => {
  const dir = tmpQueue();
  writeFileSync(path.join(dir, "announce-game-design-v0.0.1-2.json"), JSON.stringify(VALID), "utf8");
  await withQueueDir(dir, async () => {
    let handler = null;
    const ctx = {
      session: {
        hook(name, fn) {
          if (name === "prompt") handler = fn;
        },
      },
      event: { subscribe() {} },
    };
    await plugin.setup(ctx);
    assert.ok(handler, "hook prompt registrato");
    const event = { sessionID: "s1", prompt: { text: "implementa X" } };
    await handler(event); // non deve lanciare
    assert.match(event.prompt.text, /game-design v0\.0\.1-2/);
    assert.match(event.prompt.text, /announce/);
    assert.ok(existsSync(path.join(dir, "plugin.log")), "backstop: riga scritta su plugin.log");
    assert.match(readFileSync(path.join(dir, "plugin.log"), "utf8"), /game-design v0\.0\.1-2/);
  });
});

test("(4) solo malformato -> [] (ignorato in silenzio)", () => {
  const dir = tmpQueue();
  writeFileSync(path.join(dir, "rotto.json"), "{ non json !!!", "utf8");
  writeFileSync(path.join(dir, "vuoto.json"), "", "utf8");
  writeFileSync(path.join(dir, "senza-campi.json"), JSON.stringify({ tag: "x" }), "utf8");
  assert.deepEqual(pendingNotices(dir), []);
});

test("(5) coda vuota -> handler silenzioso, testo intatto", async () => {
  const dir = tmpQueue();
  await withQueueDir(dir, async () => {
    let handler = null;
    const ctx = {
      session: {
        hook(name, fn) {
          if (name === "prompt") handler = fn;
        },
      },
      event: { subscribe() {} },
    };
    await plugin.setup(ctx);
    assert.ok(handler, "hook prompt registrato");
    const event = { sessionID: "s1", prompt: { text: "implementa X" } };
    await handler(event); // non deve lanciare
    assert.equal(event.prompt.text, "implementa X");
  });
});
