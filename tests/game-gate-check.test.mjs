import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const checker = path.join(here, '..', 'skills', 'mind', 'mind-game-design', 'tools', 'game-gate-check.mjs');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'mind-game-gate-'));

function call(mode, root) {
  const result = spawnSync(process.execPath, [checker, mode, root], { encoding: 'utf8' });
  return { code: result.status, output: `${result.stdout || ''}${result.stderr || ''}` };
}

function write(file, content = 'evidenza\n') {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function writeJson(file, value) {
  write(file, `${JSON.stringify(value, null, 2)}\n`);
}

try {
  const game = path.join(temp, 'game');
  for (const name of ['target.png', 'ingame-16x9.png', 'ingame-21x9.png', 'ingame-4x3.png', 'grayscale.png']) {
    write(path.join(game, 'visual', '06-production', name), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  for (const name of ['gameplay.mp4', 'visual.md', 'review.md']) write(path.join(game, 'visual', '06-production', name));
  write(path.join(game, '06-production.md'));
  write(path.join(game, '06-playtest.md'));
  write(path.join(game, '10-verifica.md'));
  write(path.join(game, 'GDD.md'), '# GDD\n');
  write(path.join(game, 'FEATURES.md'), `# Feature index

| Feature | Stato | Artefatto | Prova | Owner |
|---|---|---|---|---|
| Beauty corner | production | \`06-production.md\` | \`visual/06-production/review.md\` | game-art-director |
`);
  writeJson(path.join(game, 'visual', '06-production', 'evidence.json'), {
    schema: 1,
    reviews: { implementer: 'pass', independent: 'pass', orchestrator: 'pass' },
    criteria: Array.from({ length: 12 }, (_, index) => ({ id: index + 1, status: 'pass', evidence: `frame:${index + 1}` })),
  });
  const testers = Array.from({ length: 5 }, (_, index) => ({
    id: `T${index + 1}`,
    external: true,
    developer: false,
    agent: false,
    clip: `clips/T${index + 1}.mp4`,
    completed_unaided: index < 4,
    blockers_open: 0,
  }));
  for (const tester of testers) write(path.join(game, tester.clip));
  writeJson(path.join(game, '06-playtest.json'), { schema: 1, testers });
  writeJson(path.join(game, 'state.json'), {
    publication_status: 'keep',
    blocked_reason: '',
    gates_passed: ['G0', 'G1', 'G2', 'G3', 'G4', 'G5', 'G6A', 'G6B', 'G7', 'G8', 'G9'],
  });

  const production = call('--production', game);
  assert.equal(production.code, 0, production.output);
  assert.match(production.output, /G6A OK/);
  const playtest = call('--playtest', game);
  assert.equal(playtest.code, 0, playtest.output);
  assert.match(playtest.output, /G6B OK/);
  const final = call('--final', game);
  assert.equal(final.code, 0, final.output);
  assert.match(final.output, /G10 OK/);
  assert.match(final.output, /qualita, lettura umana e identita dei tester/);

  const reviewFail = path.join(temp, 'review-fail');
  fs.cpSync(game, reviewFail, { recursive: true });
  const reviewJson = JSON.parse(fs.readFileSync(path.join(reviewFail, 'visual', '06-production', 'evidence.json'), 'utf8'));
  reviewJson.reviews.independent = 'not-read';
  writeJson(path.join(reviewFail, 'visual', '06-production', 'evidence.json'), reviewJson);
  const noReview = call('--production', reviewFail);
  assert.equal(noReview.code, 1, noReview.output);
  assert.match(noReview.output, /review independent non PASS/);

  const aiTester = path.join(temp, 'ai-tester');
  fs.cpSync(game, aiTester, { recursive: true });
  const aiJson = JSON.parse(fs.readFileSync(path.join(aiTester, '06-playtest.json'), 'utf8'));
  aiJson.testers[0].agent = true;
  writeJson(path.join(aiTester, '06-playtest.json'), aiJson);
  const noAi = call('--playtest', aiTester);
  assert.equal(noAi.code, 1, noAi.output);
  assert.match(noAi.output, /persona esterna umana/);

  const threeCompletions = path.join(temp, 'three-completions');
  fs.cpSync(game, threeCompletions, { recursive: true });
  const completionJson = JSON.parse(fs.readFileSync(path.join(threeCompletions, '06-playtest.json'), 'utf8'));
  completionJson.testers[3].completed_unaided = false;
  writeJson(path.join(threeCompletions, '06-playtest.json'), completionJson);
  const notEnough = call('--playtest', threeCompletions);
  assert.equal(notEnough.code, 1, notEnough.output);
  assert.match(notEnough.output, /completamenti senza aiuto insufficienti: 3 < 4/);

  const blocked = path.join(temp, 'blocked');
  fs.cpSync(game, blocked, { recursive: true });
  const state = JSON.parse(fs.readFileSync(path.join(blocked, 'state.json'), 'utf8'));
  state.publication_status = 'blocked';
  state.blocked_reason = 'tester esterni assenti';
  writeJson(path.join(blocked, 'state.json'), state);
  const noKeep = call('--final', blocked);
  assert.equal(noKeep.code, 1, noKeep.output);
  assert.match(noKeep.output, /publication_status non keep/);
  assert.match(noKeep.output, /blocked_reason ancora aperta/);

  console.log('TEST OK: gate G6A/G6B/G10 + review/umani/4su5 + BLOCKED non aggirabile');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
