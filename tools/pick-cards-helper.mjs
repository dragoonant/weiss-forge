import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve('docs/sources/db');
const targets = [
  ['LRC_W105', ['RED', 'YELLOW']],
  ['SBY_W114', ['RED', 'GREEN']],
  ['5HY_W101', ['RED', 'GREEN']],
  ['KS_W76', ['RED', 'YELLOW', 'BLUE']],
  ['OSK_S107', ['RED', 'YELLOW']],
  ['CSM_S96', ['YELLOW', 'RED']],
  ['SAO_S100', ['BLUE', 'YELLOW']],
  ['OVL_S99', ['GREEN', 'RED']],
  ['FS_S77', ['YELLOW', 'RED']],
];

for (const [set, cols] of targets) {
  const raw = JSON.parse(fs.readFileSync(path.join(dir, set + '.json'), 'utf8'));
  const seen = new Set();
  const cards = raw.filter(c => {
    if (!cols.includes(c.color) || c.rarity === 'PR') return false;
    if (seen.has(c.name)) return false;
    seen.add(c.name);
    return true;
  });
  console.log(`\n=== ${set} ===`);
  const pick = (fn, n) => cards.filter(fn).slice(0, n);
  const chosen = [
    ...pick(c => c.type === 'Character' && c.level === '0' && c.ability.some(a => /Brainstorm/i.test(a)), 2),
    ...pick(c => c.type === 'Character' && c.level === '0' && c.ability.some(a => /Assist|All of your other/i.test(a)), 2),
    ...pick(c => c.type === 'Character' && c.level === '0' && c.ability.some(a => /Search your deck|look at up to|return it to your hand|move this card|REVERSE/i.test(a)), 4),
    ...pick(c => c.type === 'Character' && c.level === '1' && c.ability.some(a => /CXCOMBO/.test(a)), 2),
    ...pick(c => c.type === 'Character' && c.level === '1' && c.ability.some(a => /Backup/i.test(a) || /power/.test(a)), 3),
    ...pick(c => c.type === 'Character' && c.level === '2' && c.ability.some(a => /Backup|Assist|level/.test(a)), 3),
    ...pick(c => c.type === 'Character' && c.level === '3' && c.ability.some(a => /CXCOMBO|top card of your clock/i.test(a)), 3),
    ...pick(c => c.type === 'Event', 2),
    ...pick(c => c.type === 'Climax', 5),
  ];
  const uniq = new Map();
  for (const c of chosen) uniq.set(c.code, c);
  for (const c of uniq.values()) {
    console.log(`  ${c.code} | ${c.type[0]} L${c.level}/${c.cost} ${c.color[0]} P${c.power} S${c.soul} ${JSON.stringify(c.trigger)} | ${c.name}`);
    for (const a of c.ability) console.log(`     ${a.slice(0, 210)}`);
  }
}
