import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertVendorIntegrity, inspectVendorIntegrity } from '../skills/mind/mind-game-design/tools/vendor-integrity.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const vendor = path.join(here, '..', 'skills', 'mind', 'mind-game-design', 'references', 'vendor', 'awesome-gamedev-agent-skills');

function writeManifest(root) {
  const file = path.join(root, 'file.txt');
  const hash = crypto.createHash('sha256').update(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).digest('hex');
  fs.writeFileSync(path.join(root, 'SHA256SUMS.txt'), `${hash}  file.txt\n`);
}

test('il manifest reale copre tutti e soli i file con hash validi', () => {
  const result = inspectVendorIntegrity(vendor);
  assert.deepEqual(result.errors, []);
  assert.equal(result.files, 55);
  assert.equal(assertVendorIntegrity(vendor), 55);
});

test('il checker rileva hash stale, file extra e file mancanti', (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'mind-vendor-integrity-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  fs.writeFileSync(path.join(fixture, 'file.txt'), 'contenuto iniziale\r\n');
  writeManifest(fixture);
  assert.deepEqual(inspectVendorIntegrity(fixture).errors, []);
  fs.writeFileSync(path.join(fixture, 'file.txt'), 'contenuto iniziale\n');
  assert.deepEqual(inspectVendorIntegrity(fixture).errors, [], 'CRLF e LF devono avere lo stesso hash testuale');
  fs.mkdirSync(path.join(fixture, '__pycache__'));
  fs.writeFileSync(path.join(fixture, '__pycache__', 'file.pyc'), 'cache locale');
  assert.deepEqual(inspectVendorIntegrity(fixture).errors, [], 'Le cache Python generate non sono file vendor');

  fs.writeFileSync(path.join(fixture, 'file.txt'), 'contenuto cambiato\n');
  assert.match(inspectVendorIntegrity(fixture).errors.join('\n'), /Hash mismatch: file.txt/);

  fs.writeFileSync(path.join(fixture, 'extra.txt'), 'non elencato\n');
  assert.match(inspectVendorIntegrity(fixture).errors.join('\n'), /File vendor non elencato nel manifest: extra.txt/);

  fs.rmSync(path.join(fixture, 'file.txt'));
  fs.rmSync(path.join(fixture, 'extra.txt'));
  assert.match(inspectVendorIntegrity(fixture).errors.join('\n'), /File elencato ma mancante: file.txt/);
});
