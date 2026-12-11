import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const manifestName = 'SHA256SUMS.txt';

function walk(directory, prefix = '') {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      return entry.name === '__pycache__' ? [] : walk(path.join(directory, entry.name), relative);
    }
    return relative === manifestName || entry.name.endsWith('.pyc') ? [] : [relative];
  });
}

export function hashVendorFile(file, relative) {
  const content = fs.readFileSync(file);
  const basename = path.posix.basename(relative);
  const isText = /\.(?:md|txt|json|ya?ml|py|gd)$/i.test(relative) || ['LICENSE', 'NOTICE'].includes(basename);
  const normalized = isText ? Buffer.from(content.toString('utf8').replace(/\r\n/g, '\n'), 'utf8') : content;
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

export function inspectVendorIntegrity(vendorRoot) {
  const errors = [];
  const manifestPath = path.join(vendorRoot, manifestName);
  if (!fs.existsSync(manifestPath)) return { files: 0, errors: [`Manifest mancante: ${manifestPath}`] };

  const lines = fs.readFileSync(manifestPath, 'utf8').split(/\r?\n/).filter(Boolean);
  const manifest = new Map();
  for (const line of lines) {
    const match = line.match(/^([a-f0-9]{64})  (.+)$/);
    if (!match) {
      errors.push(`Riga manifest invalida: ${line}`);
      continue;
    }
    const [, expected, relative] = match;
    if (manifest.has(relative)) errors.push(`Path duplicato nel manifest: ${relative}`);
    manifest.set(relative, expected);
    if (path.isAbsolute(relative) || relative.split('/').includes('..')) {
      errors.push(`Path non sicuro nel manifest: ${relative}`);
      continue;
    }
    const file = path.join(vendorRoot, ...relative.split('/'));
    if (!fs.existsSync(file)) {
      errors.push(`File elencato ma mancante: ${relative}`);
      continue;
    }
    const actual = hashVendorFile(file, relative);
    if (actual !== expected) errors.push(`Hash mismatch: ${relative}: expected ${expected}, actual ${actual}`);
  }

  for (const relative of walk(vendorRoot)) {
    if (!manifest.has(relative)) errors.push(`File vendor non elencato nel manifest: ${relative}`);
  }
  return { files: manifest.size, errors };
}

export function assertVendorIntegrity(vendorRoot) {
  const result = inspectVendorIntegrity(vendorRoot);
  if (result.errors.length) throw new Error(result.errors.join('\n'));
  return result.files;
}
