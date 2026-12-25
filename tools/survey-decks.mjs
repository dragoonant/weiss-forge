import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve('docs/sources/db');
const plan = [
  ['HOL_W104', ['BLUE', 'RED']],
  ['BTR_W107', ['RED', 'YELLOW']],
  ['LRC_W105', ['RED', 'YELLOW']],
  ['SBY_W114', ['RED', 'GREEN']],
  ['5HY_W101', ['RED', 'GREEN']],
  ['KS_W76', ['RED', 'YELLOW', 'BLUE']],
  ['SFN_S108', ['BLUE', 'YELLOW']],
  ['OSK_S107', ['RED', 'YELLOW']],
  ['CSM_S96', ['YELLOW', 'RED']],
  ['SAO_S100', ['BLUE', 'YELLOW']],
  ['OVL_S99', ['GREEN', 'RED']],
  ['FS_S77', ['YELLOW', 'RED']],
];

const out = [];
for (const [set, cols] of plan) {
  const raw = JSON.parse(fs.readFileSync(path.join(dir, set + '.json'), 'utf8'));
  const seen = new Set();
  const cards = raw.filter(c => {
    if (!cols.includes(c.color)) return false;
    if (seen.has(c.name)) return false;
    seen.add(c.name);
    return true;
  });
  out.push('\n=== ' + set + ' (' + cols.join('/') + ') ===');
  for (const lv of ['0', '1', '2', '3', '-']) {
    const sub = cards.filter(c => c.level === lv && c.rarity !== 'PR');
    for (const c of sub) {
      const ab = c.ability.join(' | ');
      out.push(`  [${c.code}] ${c.rarity.padEnd(2)} ${c.type[0]} L${c.level}/${c.cost} ${c.color[0]} P${String(c.power).padEnd(5)} S${c.soul} ${JSON.stringify(c.trigger)} :: ${c.name} || ${ab}`);
    }
  }
}
fs.writeFileSync(path.resolve('docs/sources/curated-survey.txt'), out.join('\n'), 'utf8');
console.log('Wrote lines:', out.length);
