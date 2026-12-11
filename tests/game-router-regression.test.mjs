import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { routeTask } from '../skills/mind/mind-game-design/tools/game-router.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const project = fs.mkdtempSync(path.join(os.tmpdir(), 'mind-game-router-regression-'));
fs.writeFileSync(path.join(project, 'project.godot'), '[application]\nconfig/features=PackedStringArray("4.7")\n');

test.after(() => fs.rmSync(project, { recursive: true, force: true }));

function selected(payload) {
  return payload.selected.map((module) => module.id);
}

test('due generi richiedono split anche dentro il budget di tre playbook', () => {
  const result = routeTask({ root: project, task: 'Nuovo platformer RPG in Godot' });
  assert.equal(result.status, 'split-required');
  assert.deepEqual(selected(result), []);
  assert.equal(result.required.filter((module) => module.kind === 'genre').length, 2);
});

test('due discipline richiedono split anche dentro il budget di tre playbook', () => {
  const result = routeTask({ root: project, task: 'Nuovo gioco in Godot con salvataggio e HUD' });
  assert.equal(result.status, 'split-required');
  assert.deepEqual(selected(result), []);
  assert.equal(result.required.filter((module) => module.kind === 'discipline').length, 2);
});

test('le esclusioni italiane e inglesi non diventano capability richieste', async (t) => {
  const tasks = [
    'Nuovo platformer in Godot 4.7, senza salvataggio e senza HUD',
    'New platformer in Godot, no save system and no HUD',
    'New platformer in Godot, without save system and without HUD',
  ];
  for (const task of tasks) {
    await t.test(task, () => {
      const result = routeTask({ root: project, task });
      assert.equal(result.status, 'routed', result.message);
      assert.deepEqual(selected(result), ['godot-2d-movement', 'platformer']);
      assert.equal(result.required.some((module) => ['save-systems', 'game-ui-ux'].includes(module.id)), false);
    });
  }
});

test('non solo / not only resta una richiesta positiva', () => {
  const italian = routeTask({ root: project, task: 'Platformer in Godot con non solo salvataggio' });
  const english = routeTask({ root: project, task: 'Platformer in Godot with not only save system' });
  assert.equal(italian.status, 'routed', italian.message);
  assert.equal(english.status, 'routed', english.message);
  assert.ok(selected(italian).includes('save-systems'));
  assert.ok(selected(english).includes('save-systems'));
});
