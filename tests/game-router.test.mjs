import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const router = path.join(root, 'skills', 'mind', 'mind-game-design', 'tools', 'game-router.mjs');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'mind-game-router-'));

function call(args) {
  try {
    const stdout = execFileSync(process.execPath, [router, ...args], { encoding: 'utf8' });
    return { code: 0, stdout };
  } catch (error) {
    return { code: error.status, stdout: error.stdout || '', stderr: error.stderr || '' };
  }
}

function route(project, task, extra = []) {
  const result = call(['--root', project, '--task', task, ...extra]);
  return { ...result, payload: JSON.parse(result.stdout) };
}

function ids(payload) {
  return payload.selected.map((module) => module.id);
}

try {
  const godot = path.join(temp, 'godot');
  const unity = path.join(temp, 'unity');
  const empty = path.join(temp, 'empty');
  const ambiguous = path.join(temp, 'ambiguous');
  for (const dir of [godot, unity, empty, ambiguous]) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(godot, 'project.godot'), '[application]\nconfig/features=PackedStringArray("4.7", "C#")\n');
  fs.mkdirSync(path.join(unity, 'Assets'));
  fs.mkdirSync(path.join(unity, 'ProjectSettings'));
  fs.writeFileSync(path.join(unity, 'ProjectSettings', 'ProjectVersion.txt'), 'm_EditorVersion: 6000.3.29f1\n');
  fs.writeFileSync(path.join(ambiguous, 'project.godot'), '[application]\n');
  fs.mkdirSync(path.join(ambiguous, 'Assets'));
  fs.mkdirSync(path.join(ambiguous, 'ProjectSettings'));
  fs.writeFileSync(path.join(ambiguous, 'ProjectSettings', 'ProjectVersion.txt'), 'm_EditorVersion: 6000.3.29f1\n');

  const registry = call(['--check']);
  assert.equal(registry.code, 0, registry.stdout + registry.stderr);
  assert.match(registry.stdout, /REGISTRY OK: 17 moduli, max 3 playbook/);

  const g01 = route(godot, 'Combat ARPG 3D isometrico');
  assert.equal(g01.code, 0, g01.stdout + g01.stderr);
  assert.deepEqual(ids(g01.payload), ['godot-3d-essentials', 'rpg', 'game-feel']);
  assert.equal(g01.payload.engine, 'godot');
  assert.equal(g01.payload.engine_version, '4.7');
  assert.equal(g01.payload.read_before_code, true);
  assert.equal(g01.payload.catalog_global, false);

  const g02 = route(godot, 'Aggiungi un doppio salto al player');
  assert.equal(g02.code, 0, g02.stdout + g02.stderr);
  assert.deepEqual(ids(g02.payload), ['godot-2d-movement', 'platformer']);

  const g03 = route(unity, 'Crea inventario RPG con salvataggio atomico in Unity');
  assert.equal(g03.code, 0, g03.stdout + g03.stderr);
  assert.deepEqual(ids(g03.payload), ['unity-scriptableobjects', 'rpg', 'save-systems']);
  assert.equal(g03.payload.engine_version, '6000.3.29f1');

  const g04 = route(godot, 'Migliora il game feel di un platformer con doppio salto');
  assert.equal(g04.code, 0, g04.stdout + g04.stderr);
  assert.deepEqual(ids(g04.payload), ['godot-2d-movement', 'platformer', 'game-feel']);

  const audio = route(godot, 'Prepara audio, musica e bus SFX');
  assert.equal(audio.code, 0, audio.stdout + audio.stderr);
  assert.deepEqual(ids(audio.payload), ['godot-gdscript', 'audio-adattivo']);

  const split = route(godot, 'ARPG 3D con salvataggio e HUD');
  assert.equal(split.code, 2, split.stdout + split.stderr);
  assert.equal(split.payload.status, 'split-required');
  assert.equal(split.payload.selected.length, 0);
  assert.equal(split.payload.required.length, 4);

  const unknown = route(empty, 'Fai un platformer');
  assert.equal(unknown.code, 2, unknown.stdout + unknown.stderr);
  assert.equal(unknown.payload.status, 'unknown');

  const both = route(ambiguous, 'Fai un platformer');
  assert.equal(both.code, 2, both.stdout + both.stderr);
  assert.equal(both.payload.status, 'ambiguous');

  const named = route(empty, 'Nuovo platformer in Godot 4.7');
  assert.equal(named.code, 0, named.stdout + named.stderr);
  assert.equal(named.payload.engine, 'godot');
  assert.equal(named.payload.engine_version, 'unknown');

  const out = path.join(temp, 'run', 'routing.json');
  const written = route(godot, 'Doppio salto', ['--out', out]);
  assert.equal(written.code, 0, written.stdout + written.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(out, 'utf8')), written.payload);
  assert.ok(ids(written.payload).length <= 3, 'il router non deve mai superare tre playbook');

  console.log('TEST OK: game router exact-set + detection/versioni + split/ambiguita + routing.json');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
