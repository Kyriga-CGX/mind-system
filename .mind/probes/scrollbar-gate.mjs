import fs from 'node:fs';
const ENFORCE = 'C:/Users/Kyrig/.agents/skills/design-system/enforce.md';
const FIXTURE = 'F:/OpenCode Project/Domande/.mind/visual/scrollbar/fixture.html';
let fail = 0;
function check(name, cond, fix) {
  console.log((cond ? 'PASS' : 'FAIL') + ' ' + name);
  if (!cond) { console.log('  -> ' + fix); fail = 1; }
}
const enforce = fs.readFileSync(ENFORCE, 'utf8');
const uso = enforce.slice(enforce.indexOf('## Uso'));
check('Uso cita Regola 6', uso.includes('Regola 6'), 'aggiungere step per Regola 6 in ## Uso');
check('Uso cita scrollbar-color', uso.includes('scrollbar-color'), 'aggiungere scrollbar-color in ## Uso');
check('Uso cita color-scheme', uso.includes('color-scheme'), 'aggiungere color-scheme in ## Uso');
const hasFixture = fs.existsSync(FIXTURE);
check('fixture esiste', hasFixture, 'creare fixture scrollbar in ' + FIXTURE);
if (hasFixture) {
  const f = fs.readFileSync(FIXTURE, 'utf8');
  check('fixture ha scrollbar-color', f.includes('scrollbar-color'), 'fixture deve usare scrollbar-color coi token');
  check('fixture ha scrollbar-width', f.includes('scrollbar-width'), 'fixture deve usare scrollbar-width');
  check('fixture ha color-scheme', f.includes('color-scheme'), 'fixture deve dichiarare color-scheme su :root');
  check('fixture ha innesto webkit', f.includes('::-webkit-scrollbar'), 'fixture deve avere innesto webkit come extra');
  check('fixture ha scrollbar-gutter', f.includes('scrollbar-gutter'), 'fixture deve usare scrollbar-gutter stable');
  check('fixture usa token', f.includes('var(--'), 'fixture deve usare var(--token), non hex');
}
process.exit(fail ? 1 : 0);
