import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve('docs/sources/db');
const sets = [
  'HOL_W104', 'BTR_W107', 'LRC_W105', 'SBY_W114', '5HY_W101', 'KS_W76',
  'SFN_S108', 'OSK_S107', 'CSM_S96', 'SAO_S100', 'OVL_S99', 'FS_S77',
];

const target = process.argv[2];

if (!target) {
  for (const s of sets) {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, s + '.json'), 'utf8'));
    const combos = raw.filter(c => c.ability.some(a => /CXCOMBO/.test(a)));
    const byCx = {};
    for (const c of combos) {
      const txt = c.ability.join(' ');
      const m = txt.match(/"([^"]+)" is (?:in|placed on) your climax area/);
      const cxName = m ? m[1] : 'UNKNOWN';
      if (!byCx[cxName]) byCx[cxName] = [];
      byCx[cxName].push(`${c.code} L${c.level}/${c.cost} ${c.color[0]} ${c.power} ${c.name}`);
    }
    console.log(`\n=== ${s} (${raw[0].expansion}) ===`);
    for (const [cx, list] of Object.entries(byCx)) {
      const cxCard = raw.find(x => x.type === 'Climax' && x.name === cx);
      const trig = cxCard ? `${cxCard.color} ${JSON.stringify(cxCard.trigger)} [${cxCard.code}]` : 'NOT_FOUND';
      console.log(`  CX "${cx}" (${trig}):`);
      for (const item of list.slice(0, 3)) console.log(`    - ${item}`);
    }
  }
} else {
  const raw = JSON.parse(fs.readFileSync(path.join(dir, target + '.json'), 'utf8'));
  const colors = process.argv[3] ? process.argv[3].split(',') : null;
  for (const c of raw) {
    if (colors && !colors.includes(c.color)) continue;
    const isBrainstorm = c.ability.some(a => /Brainstorm/i.test(a));
    const isBackup = c.ability.some(a => /Backup/i.test(a));
    const isCombo = c.ability.some(a => /CXCOMBO/i.test(a));
    const isAssist = c.ability.some(a => /Assist|All of your other/i.test(a));
    const isHeal = c.ability.some(a => /top card of your clock into your waiting room/i.test(a));
    const isSearch = c.ability.some(a => /Search your deck|return it to your hand/i.test(a));
    const isBurn = c.ability.some(a => /deal \d+ damage to your opponent/i.test(a));
    const tags = [
      isCombo && 'CXCOMBO',
      isBrainstorm && 'BRAINSTORM',
      isBackup && 'BACKUP',
      isAssist && 'ASSIST',
      isHeal && 'HEAL',
      isBurn && 'BURN',
      isSearch && 'SEARCH/SALV',
    ].filter(Boolean);
    if (c.type === 'Climax' || c.type === 'Event' || tags.length > 0 || c.rarity === 'RR' || c.rarity === 'R') {
      console.log(`[${c.code}] ${c.rarity} ${c.type[0]} L${c.level}/${c.cost} ${c.color[0]} P:${c.power} S:${c.soul} T:${JSON.stringify(c.trigger)} ${tags.join(',')} :: ${c.name}`);
      for (const a of c.ability) console.log(`    ${a}`);
    }
  }
}
