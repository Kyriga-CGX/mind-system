import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const checker = path.join(here, '..', 'skills', 'mind', 'mind-game-design', 'tools', 'game-docs-check.mjs');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'mind-game-docs-'));

function call(root) {
  const result = spawnSync(process.execPath, [checker, root], { encoding: 'utf8' });
  return { code: result.status, output: `${result.stdout || ''}${result.stderr || ''}` };
}

function write(file, content = '# prova\n') {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

try {
  const game = path.join(temp, 'game');
  write(path.join(game, 'GDD.md'), '# GDD\nCore e link: `01-verbi.md`.\n');
  write(path.join(game, '01-verbi.md'));
  write(path.join(game, '02-prova.md'));
  write(path.join(game, '06-production.md'));
  write(path.join(game, 'visual', '06-production', 'review.md'));
  write(path.join(game, 'BACKLOG-POST-SLICE.md'));
  write(path.join(game, 'FEATURES.md'), `# Feature index

| Feature | Stato | Artefatto | Prova | Owner |
|---|---|---|---|---|
| Movimento | greybox | \`01-verbi.md\` | \`02-prova.md\` | feel-engineer |
| Beauty corner | production | \`06-production.md\` | \`visual/06-production/review.md\` | game-art-director |
| Multiplayer | cut | \`BACKLOG-POST-SLICE.md\` |  | game-director |
`);

  const valid = call(game);
  assert.equal(valid.code, 0, valid.output);
  assert.match(valid.output, /DOCS OK: 3 feature/);
  assert.match(valid.output, /verita semantica non verificata/);

  const broken = path.join(temp, 'broken');
  fs.cpSync(game, broken, { recursive: true });
  fs.writeFileSync(path.join(broken, 'FEATURES.md'), fs.readFileSync(path.join(broken, 'FEATURES.md'), 'utf8').replace('`visual/06-production/review.md`', '`missing.md`'));
  const missing = call(broken);
  assert.equal(missing.code, 1, missing.output);
  assert.match(missing.output, /prova obbligatoria mancante/);

  const invalid = path.join(temp, 'invalid');
  fs.cpSync(game, invalid, { recursive: true });
  fs.writeFileSync(path.join(invalid, 'FEATURES.md'), fs.readFileSync(path.join(invalid, 'FEATURES.md'), 'utf8').replace('| greybox |', '| quasi-finito |'));
  const badStatus = call(invalid);
  assert.equal(badStatus.code, 1, badStatus.output);
  assert.match(badStatus.output, /stato non ammesso/);

  const blocked = path.join(temp, 'blocked');
  fs.cpSync(game, blocked, { recursive: true });
  fs.writeFileSync(path.join(blocked, 'FEATURES.md'), fs.readFileSync(path.join(blocked, 'FEATURES.md'), 'utf8').replace('| greybox |', '| blocked |'));
  const noReason = call(blocked);
  assert.equal(noReason.code, 1, noReason.output);
  assert.match(noReason.output, /blocked senza blocked_reason/);
  write(path.join(blocked, 'state.json'), '{"publication_status":"blocked","blocked_reason":"clip mancante"}\n');
  const withReason = call(blocked);
  assert.equal(withReason.code, 0, withReason.output);

  const missingRoot = call(path.join(temp, 'not-here'));
  assert.equal(missingRoot.code, 1, missingRoot.output);
  assert.match(missingRoot.output, /GDD.md mancante/);

  console.log('TEST OK: game docs link/status/prove + blocked_reason + failure injection');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
