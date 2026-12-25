#!/usr/bin/env node
/**
 * Plans 4K 3x3 Gemini Nano Banana 3 card sheets for all missing Weiss Forge cards.
 * Separates Portrait cards (Characters & Events -> 3:4 sheets) from Landscape Climax cards (4:3 sheets).
 */
import fs from 'node:fs';
import path from 'node:path';
import { buildSubjectForCard } from './subjects.mjs';

const OUT_DIR = path.resolve('public/art/cards');
const PLAN_DIR = path.resolve('art/audition/gemini');
fs.mkdirSync(PLAN_DIR, { recursive: true });

const cardsTs = fs.readFileSync('src/data/cards.generated.ts', 'utf8');
const cardsMap = JSON.parse(cardsTs.slice(cardsTs.indexOf('= {') + 2, cardsTs.lastIndexOf('}') + 1));
const allCards = Object.values(cardsMap);

function slugOf(cardId) {
  return cardId.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const FEATURED_PRIORITY = [
  'BTR/W107-E070',
  'OSK/S107-TE10',
  'LRC/W105-E003',
  'FS/S77-E003',
];

const missing = allCards.filter(c => !fs.existsSync(path.join(OUT_DIR, `${slugOf(c.id)}.webp`)));
const portraits = missing
  .filter(c => c.type !== 'Climax')
  .sort((a, b) => {
    const pa = FEATURED_PRIORITY.indexOf(a.id);
    const pb = FEATURED_PRIORITY.indexOf(b.id);
    if (pa >= 0 && pb >= 0) return pa - pb;
    if (pa >= 0) return -1;
    if (pb >= 0) return 1;
    return a.series.localeCompare(b.series) || a.level - b.level;
  });
const climaxes = missing.filter(c => c.type === 'Climax');

const sheets = [];
let idx = 1;

function chunk(arr, kind, aspect) {
  for (let i = 0; i < arr.length; i += 9) {
    const group = arr.slice(i, i + 9);
    const id = `sheet-${String(idx).padStart(2, '0')}-${kind}`;
    sheets.push({
      id,
      kind,
      aspect,
      file: `art/audition/gemini/${id}.png`,
      cards: group.map(c => ({
        id: c.id,
        slug: slugOf(c.id),
        name: c.name,
        series: c.series,
        type: c.type,
        subject: buildSubjectForCard(c),
      })),
    });
    idx++;
  }
}

chunk(portraits, 'portrait', '3:4');
chunk(climaxes, 'climax', '4:3');

const plan = { totalMissing: missing.length, sheets };
fs.writeFileSync(path.join(PLAN_DIR, 'sheets-plan.json'), JSON.stringify(plan, null, 2), 'utf8');
console.log(`Planned ${sheets.length} 3x3 sheets (${portraits.length} portrait cards + ${climaxes.length} climax cards = ${missing.length} missing).`);
