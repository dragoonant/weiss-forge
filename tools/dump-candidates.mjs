import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve('docs/sources/db');
const sets = process.argv.slice(2);

for (const s of sets) {
  const raw = JSON.parse(fs.readFileSync(path.join(dir, s + '.json'), 'utf8'));
  // Deduplicate by base name+code (keep non-alt-art E001..E150 or TE01..TE20)
  const seen = new Set();
  const cards = [];
  for (const c of raw) {
    if (seen.has(c.name + '|' + c.level + '|' + c.color)) continue;
    seen.add(c.name + '|' + c.level + '|' + c.color);
    cards.push(c);
  }
  console.log(`\n================ ${s} (${raw[0].expansion}) ================`);
  const byCat = {
    'L0': cards.filter(c => c.type === 'Character' && c.level === '0'),
    'L1': cards.filter(c => c.type === 'Character' && c.level === '1'),
    'L2': cards.filter(c => c.type === 'Character' && c.level === '2'),
    'L3': cards.filter(c => c.type === 'Character' && c.level === '3'),
    'EV': cards.filter(c => c.type === 'Event'),
    'CX': cards.filter(c => c.type === 'Climax'),
  };
  for (const [k, list] of Object.entries(byCat)) {
    // Score cards by playability/cleanliness
    const ranked = list.slice().sort((a, b) => {
      const score = x => {
        const t = x.ability.join(' ');
        let sc = 0;
        if (x.rarity === 'RR') sc += 30;
        if (x.rarity === 'R') sc += 20;
        if (/CXCOMBO/.test(t)) sc += 25;
        if (/Brainstorm/.test(t)) sc += 25;
        if (/Backup/.test(t)) sc += 22;
        if (/top card of your clock into your waiting room/.test(t)) sc += 18;
        if (/Assist/.test(t)) sc += 15;
        if (/deal \d+ damage/.test(t)) sc += 15;
        if (/Search your deck/.test(t)) sc += 12;
        if (/return it to your hand/.test(t)) sc += 12;
        return sc - Math.floor(t.length / 80);
      };
      return score(b) - score(a);
    });
    const limit = k === 'L0' ? 12 : k === 'L1' ? 10 : k === 'L2' ? 6 : k === 'L3' ? 8 : k === 'EV' ? 4 : 6;
    console.log(`--- ${k} ---`);
    for (const c of ranked.slice(0, limit)) {
      console.log(`  [${c.code}] ${c.rarity} ${c.color[0]} L${c.level}/${c.cost} P${c.power} S${c.soul} Tr:${JSON.stringify(c.trigger)} :: ${c.name}`);
      for (const a of c.ability) console.log(`      ${a}`);
    }
  }
}
