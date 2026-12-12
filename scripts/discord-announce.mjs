#!/usr/bin/env node
// scripts/discord-announce.mjs
// Prepara e posta gli annunci Discord per nuove versioni.
// Segreti solo da env: DISCORD_WEBHOOK_ANNOUNCE, DISCORD_WEBHOOK_PATCHNOTES.
// Default: --dry-run (nessuna rete). --post solo dopo ok esplicito di Kyriga.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const TONES = [
  'diretto',
  'istituzionale',
  'essenziale',
  'flusso',
];
const MAX_PATCHNOTE = 1900;
const ROLE_FALLBACK = '1575272897583386755';
const SUPPORT_EMAIL = 'assistenza@cloud-gx.net';
const SUPPORT_URLS = 'https://www.cloud-gx.net/supporto o https://nemvy.cloud-gx.net/support';
const SUPPORT_FOOTER =
  'Per segnalazioni: scrivi a ' + SUPPORT_EMAIL +
  ' oppure usa il form di supporto su ' + SUPPORT_URLS +
  ' (necessita di registrazione).';
const DEFAULT_QUEUE_DIR = 'C:/Users/Kyrig/.config/opencode/mind/discord-pending/';

function fail(msg) {
  process.stderr.write('discord-announce: ' + msg + '\n');
  process.exit(2);
}

function failHttp(msg) {
  process.stderr.write('discord-announce: ' + msg + '\n');
  process.exit(1);
}

function parseArgs(argv) {
  const o = { version: null, project: 'Domande', dryRun: false, post: false, tone: null, announceFile: null, patchnoteFile: null, processQueue: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--version') o.version = argv[++i] ?? null;
    else if (a === '--project') o.project = argv[++i] ?? null;
    else if (a === '--dry-run') o.dryRun = true;
    else if (a === '--post') o.post = true;
    else if (a === '--tone') o.tone = argv[++i] ?? null;
    else if (a === '--announce-file') o.announceFile = argv[++i] ?? null;
    else if (a === '--patchnote-file') o.patchnoteFile = argv[++i] ?? null;
    else if (a === '--process-queue') o.processQueue = true;
    else fail('argomento sconosciuto: ' + a + ' (uso: --version X.Y.Z --project Nome --dry-run|--post|--process-queue [--tone N|nome])');
  }
  if (o.dryRun && o.post) fail('usa --dry-run oppure --post, non entrambi');
  if (!o.dryRun && !o.post && !o.processQueue) fail('manca --dry-run o --post o --process-queue');
  if ((o.announceFile || o.patchnoteFile) && !(o.announceFile && o.patchnoteFile)) fail('servono entrambi --announce-file e --patchnote-file');
  if (o.processQueue && (o.announceFile || o.patchnoteFile || o.version)) fail('--process-queue non compatibile con altri argomenti');
  return o;
}

function resolveVersion(flag) {
  if (flag) {
    if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(flag)) fail('versione malformata: ' + flag + ' (atteso X.Y.Z[-suffisso])');
    return flag;
  }
  const p = path.join(ROOT, 'VERSION');
  if (!fs.existsSync(p)) fail('VERSION assente e --version non passato');
  const v = fs.readFileSync(p, 'utf8').trim();
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(v)) fail('VERSION malformata: ' + JSON.stringify(v));
  return v;
}

function queueDir() {
  return process.env.DISCORD_QUEUE_DIR || 'C:/Users/Kyrig/.config/opencode/mind/discord-pending/';
}

function findAuthorFiles(flusso, versione) {
  const base = path.join(ROOT, 'announces', flusso + '-' + versione);
  const announce = base + '.announce.md';
  const patchnote = base + '.patchnote.md';
  return fs.existsSync(announce) && fs.existsSync(patchnote)
    ? { announce, patchnote }
    : null;
}

function readChangelogBullets(version) {
  const p = path.join(ROOT, 'CHANGELOG.md');
  if (!fs.existsSync(p)) return [];
  const text = fs.readFileSync(p, 'utf8');
  const lines = text.split(/\r?\n/);
  const head = '## [' + version + ']';
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith(head)) { start = i + 1; break; }
  }
  if (start < 0) return [];
  const bullets = [];
  for (let i = start; i < lines.length; i++) {
    if (/^##\s/.test(lines[i])) break;
    const m = lines[i].match(/^\s*[-*]\s+(.+)\s*$/);
    if (m) {
      bullets.push({ text: m[1], impatto: null, prova: null });
      continue;
    }
    const f = lines[i].match(/^\s{2,}(Impatto|Prova)\s*:\s*(.+?)\s*$/);
    if (f && bullets.length > 0) {
      if (f[1] === 'Impatto') bullets[bullets.length - 1].impatto = f[2];
      else bullets[bullets.length - 1].prova = f[2];
    }
  }
  return bullets;
}

function gitContext() {
  try {
    const out = execSync('git log --oneline -15', { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return out.split('\n').map((l) => l.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

function ledgerPath() {
  return path.join(ROOT, '.mind', 'discord', 'last-tone.txt');
}

function loadDotEnv() {
  let text;
  try {
    text = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
  } catch {
    return;
  }
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const m = t.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) v = v.slice(1, -1);
    if (!(m[1] in process.env)) process.env[m[1]] = v;
  }
}

function readTextFile(rel, label) {
  try {
    return fs.readFileSync(path.isAbsolute(rel) ? rel : path.join(ROOT, rel), 'utf8').replace(/^\uFEFF/, '');
  } catch {
    fail('file non leggibile: ' + label + ' (' + rel + ')');
  }
}

function convertMentions(text, role, label) {
  const emails = [];
  const masked = text.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, (m) => {
    emails.push(m);
    return '\u0000' + (emails.length - 1) + '\u0000';
  });
  const rest = masked.split('@orchestrazione').join('');
  if (/@/.test(rest)) fail('menzione non permessa in ' + label + ' (solo @orchestrazione)');
  const out = masked.split('@orchestrazione').join('<@&' + role + '>');
  return out.replace(/\u0000(\d+)\u0000/g, (_, i) => emails[+i]);
}

function resolveRoleId() {
  const v = process.env.DISCORD_ROLE_ID || ROLE_FALLBACK;
  if (!/^\d+$/.test(v)) fail('DISCORD_ROLE_ID malformato');
  return v;
}

function resolveTone(flag) {
  let idx = -1;
  if (flag !== null && flag !== undefined) {
    if (/^\d+$/.test(flag)) idx = Number(flag) % TONES.length;
    else idx = TONES.indexOf(flag);
    if (idx < 0) fail('tono sconosciuto: ' + flag + ' (0-' + (TONES.length - 1) + ' o ' + TONES.join('|') + ')');
  } else {
    let last = -1;
    try {
      last = TONES.indexOf(fs.readFileSync(ledgerPath(), 'utf8').trim());
    } catch {
      last = -1;
    }
    idx = (last + 1) % TONES.length;
  }
  fs.mkdirSync(path.dirname(ledgerPath()), { recursive: true });
  fs.writeFileSync(ledgerPath(), TONES[idx] + '\n');
  return TONES[idx];
}

function cap(s) {
  return s.length > 0 ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function stripDot(s) {
  return s.replace(/\s*\.\s*$/, '');
}

function buildAnnounce(tone, project, version, highlight) {
  const v = 'V' + version;
  const h = highlight ? stripDot(highlight) : 'aggiornamento disponibile';
  switch (tone) {
    case 'istituzionale':
      return project + ' ' + v + ' disponibile. ' + h + '. Dettagli nella patch-note.';
    case 'essenziale':
      return project + ' ' + v + ': ' + h + '.';
    case 'flusso':
      return project + ' ' + v + ': ' + h + '. Dettagli nella patch-note.';
    case 'diretto':
    default:
      return project + ' ' + v + ' disponibile: ' + h + '.';
  }
}

function capabilityLine(bullet) {
  const b = stripDot(bullet);
  const m = b.match(/^(Aggiunt[oaie]+|Nuov[oaie]+)\s+(.*)$/i);
  if (m) return '- Usa: ' + m[2].charAt(0).toLowerCase() + m[2].slice(1);
  const f = b.match(/^(Corrett[oaie]+|Fix\w*|Risol\w+|Sistemat[oaie]+)\s+(.*)$/i);
  if (f) return '- Controlla che non ricapiti: ' + f[2].charAt(0).toLowerCase() + f[2].slice(1);
  return '- Provalo: ' + b.charAt(0).toLowerCase() + b.slice(1);
}

function withSupportFooter(text) {
  const clean = String(text).replace(/^\uFEFF/, '').replace(/\s+$/, '');
  if (/Per segnalazioni:/.test(clean)) {
    return clean.replace(/Per segnalazioni:[\s\S]*$/, SUPPORT_FOOTER);
  }
  return clean + '\n' + SUPPORT_FOOTER;
}

function buildPatchnote(project, version, bullets, summary) {
  const v = 'V' + version;
  const changed = bullets.length > 0 ? bullets : [];
  const first = stripDot(summary || changed[0]?.text || 'aggiornamento disponibile');
  const lines = [];
  lines.push('**' + project + ' ' + v + ' - note di versione**');
  lines.push('');
  lines.push('In breve');
  lines.push(first);
  lines.push('');
  lines.push('Cosa cambia');
  for (const b of changed) {
    const impatto = b.impatto ? ' ' + cap(stripDot(b.impatto)) : '';
    lines.push('- **' + stripDot(b.text) + '**' + impatto);
    if (b.prova) lines.push('  Prova: ' + stripDot(b.prova));
  }
  lines.push('');
  lines.push('Come provarlo');
  const prove = changed.filter((b) => b.prova);
  if (prove.length > 0) {
    for (const b of prove.slice(0, 3)) lines.push('- ' + cap(stripDot(b.prova)));
  } else {
    lines.push('- Esegui i test del repo e apri una nuova sessione.');
  }
  lines.push('');
  lines.push(SUPPORT_FOOTER);
  let text = lines.join('\n');
  if (text.length > MAX_PATCHNOTE) {
    const head = lines.slice(0, 4);
    const body = [];
    let used = head.join('\n').length + 220;
    let count = 0;
    for (const b of changed) {
      const line = '- **' + stripDot(b.text) + '**';
      if (used + line.length > MAX_PATCHNOTE - 320) break;
      body.push(line);
      used += line.length + 1;
      count++;
    }
    const out = [...head, '', 'Cosa cambia', ...body];
    if (changed.length > count) out.push('- ... (altre ' + (changed.length - count) + ' voci nel changelog)');
    out.push('', 'Come provarlo');
    const prove = changed.filter((b) => b.prova).slice(0, 2);
    if (prove.length > 0) for (const b of prove) out.push('- ' + cap(stripDot(b.prova)));
    else out.push('- Esegui i test del repo e apri una nuova sessione.');
    out.push('', SUPPORT_FOOTER);
    text = out.join('\n');
  }
  return text;
}

async function postTo(url, content) {
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, allowed_mentions: { parse: ['roles'] } }),
    });
  } catch {
    failHttp('Discord post fallito: errore di rete');
  }
  if (!res.ok) failHttp('Discord post fallito: HTTP ' + res.status);
}

function validateAuthorFiles(ar, pr, a, q) {
  if (!ar.trimStart().startsWith('@orchestrazione')) fail('file annuncio: deve iniziare con @orchestrazione');
  if (!pr.trimStart().startsWith('@orchestrazione')) fail('file patch-note: deve iniziare con @orchestrazione');
  for (const s of ['In breve', 'Cosa cambia', 'Come provarlo']) {
    if (!pr.includes(s)) fail('file patch-note: manca la sezione ' + s);
  }
  if (!pr.includes('Per segnalazioni:') || !pr.includes('cloud-gx.net/supporto') || !pr.includes('nemvy.cloud-gx.net/support'))
    fail('file patch-note: manca il footer segnalazioni (cloud-gx.net/supporto + nemvy.cloud-gx.net/support)');
  if (a.length > MAX_PATCHNOTE) fail('file annuncio: oltre ' + MAX_PATCHNOTE + ' caratteri');
  if (q.length > MAX_PATCHNOTE) fail('file patch-note: oltre ' + MAX_PATCHNOTE + ' caratteri');
}

async function processQueue() {
  loadDotEnv();
  const qdir = queueDir();
  const doneDir = path.join(qdir, 'done');
  fs.mkdirSync(qdir, { recursive: true });
  fs.mkdirSync(doneDir, { recursive: true });

  const files = fs.readdirSync(qdir).filter(f => f.endsWith('.json') && !f.startsWith('.'));
  if (files.length === 0) {
    console.log('Coda vuota, nulla da processare');
    return;
  }

  const announceUrl = process.env.DISCORD_WEBHOOK_ANNOUNCE || '';
  const patchUrl = process.env.DISCORD_WEBHOOK_PATCHNOTES || '';
  if (!announceUrl) fail('manca env DISCORD_WEBHOOK_ANNOUNCE (nessuna rete toccata)');
  if (!patchUrl) fail('manca env DISCORD_WEBHOOK_PATCHNOTES (nessuna rete toccata)');

  const role = resolveRoleId();

  for (const file of files) {
    const filePath = path.join(qdir, file);
    let payload;
    try {
      payload = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (e) {
      console.error('Errore lettura ' + file + ': ' + e.message);
      continue;
    }

    const { tag, flusso, versione, data, repo } = payload;
    console.log('Processando: ' + tag);

    const project = flusso || repo || 'Domande';
    const version = versione;
    const authored = findAuthorFiles(flusso, versione);
    let announceRaw;
    let patchnoteRaw;

    if (authored) {
      announceRaw = readTextFile(authored.announce, 'annuncio');
      patchnoteRaw = withSupportFooter(readTextFile(authored.patchnote, 'patch-note'));
    } else {
      const changelog = readChangelogBullets(version);
      if (changelog.length === 0) {
        console.error('Nessun changelog per ' + project + ' ' + version + ' e nessun file in announces/: non posto un annuncio generico.');
        continue;
      }
      const tone = resolveTone(null);
      const announce = buildAnnounce(tone, project, version, changelog[0]?.text ?? null);
      const patchnote = buildPatchnote(project, version, changelog);
      announceRaw = '@orchestrazione\n' + announce;
      patchnoteRaw = '@orchestrazione\n' + patchnote;
    }

    const announceConverted = convertMentions(announceRaw, role, 'annuncio');
    const patchnoteConverted = convertMentions(patchnoteRaw, role, 'patch-note');
    validateAuthorFiles(announceRaw, patchnoteRaw, announceConverted, patchnoteConverted);

    try {
      await postTo(process.env.DISCORD_WEBHOOK_ANNOUNCE, announceConverted);
      await postTo(process.env.DISCORD_WEBHOOK_PATCHNOTES, patchnoteConverted);
      console.log('Postato: ' + tag);
    } catch (e) {
      console.error('Errore post Discord per ' + tag + ': ' + e.message);
      continue;
    }

    // Sposta in done/
    fs.mkdirSync(path.join(queueDir(), 'done'), { recursive: true });
    const dest = path.join(queueDir(), 'done', path.basename(filePath));
    fs.renameSync(filePath, dest);
    console.log('Spostato in done/: ' + file);
  }

  console.log('Coda processata completamente');
}

async function main() {
  loadDotEnv();
  const args = parseArgs(process.argv.slice(2));

  if (args.processQueue) {
    await processQueue();
    return;
  }

  if (args.announceFile) {
    const role = resolveRoleId();

    const announceRaw = readTextFile(args.announceFile, 'annuncio');
    const patchnoteRaw = withSupportFooter(readTextFile(args.patchnoteFile, 'patch-note'));
    const announce = convertMentions(announceRaw, role, 'annuncio');
    const patchnote = convertMentions(patchnoteRaw, role, 'patch-note');
    validateAuthorFiles(announceRaw, patchnoteRaw, announce, patchnote);
    if (args.post) {
      const announceUrl = process.env.DISCORD_WEBHOOK_ANNOUNCE || '';
      const patchUrl = process.env.DISCORD_WEBHOOK_PATCHNOTES || '';
      if (!announceUrl) fail('manca env DISCORD_WEBHOOK_ANNOUNCE (nessuna rete toccata)');
      if (!patchUrl) fail('manca env DISCORD_WEBHOOK_PATCHNOTES (nessuna rete toccata)');
      await postTo(announceUrl, announce);
      await postTo(patchUrl, patchnote);
      process.stdout.write(JSON.stringify({ posted: true, files: true }) + '\n');
      return;
    }
    process.stdout.write(JSON.stringify({ announce: { content: announce, tone: null }, patchnote: { content: patchnote } }, null, 2) + '\n');
    return;
  }
  const version = resolveVersion(args.version);
  const changelog = readChangelogBullets(version);
  if (changelog.length === 0) {
    fail('nessun changelog per ' + version + ' e nessun file in announces/: non genero un annuncio generico');
  }
  const tone = resolveTone(args.tone);
  const tag = '<@&' + resolveRoleId() + '> ';
  const announce = buildAnnounce(tone, args.project, version, changelog[0]?.text ?? null);
  const patchnote = buildPatchnote(args.project, version, changelog);
  if (args.post) {
    const announceUrl = process.env.DISCORD_WEBHOOK_ANNOUNCE || '';
    const patchUrl = process.env.DISCORD_WEBHOOK_PATCHNOTES || '';
    if (!announceUrl) fail('manca env DISCORD_WEBHOOK_ANNOUNCE (nessuna rete toccata)');
    if (!patchUrl) fail('manca env DISCORD_WEBHOOK_PATCHNOTES (nessuna rete toccata)');
    await postTo(announceUrl, tag + announce);
    await postTo(patchUrl, tag + patchnote);
    process.stdout.write(JSON.stringify({ posted: true, version }) + '\n');
    return;
  }
  process.stdout.write(JSON.stringify({ announce: { content: tag + announce, tone }, patchnote: { content: tag + patchnote } }, null, 2) + '\n');
}

main().then(() => process.exit(0)).catch((e) => {
  process.stderr.write('discord-announce: ' + ((e && e.message) || e) + '\n');
  process.exit(1);
});