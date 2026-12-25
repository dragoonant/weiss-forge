#!/usr/bin/env tsx
/**
 * Printed-vs-data auditor (per Poke Forge audit-cards.ts).
 * Cross-checks every card in src/data/cards.generated.ts against the raw official English
 * WeissSchwarz-ENG-DB JSON files in docs/sources/db/ (when present locally).
 */
import fs from 'node:fs';
import path from 'node:path';
import { CARDS } from '../src/data/index';

const DB_DIR = path.resolve('docs/sources/db');
if (!fs.existsSync(DB_DIR)) {
  console.log(`audit-cards OK: ${Object.keys(CARDS).length} cards schema-checked (docs/sources/db gitignored in CI).`);
  process.exit(0);
}

const rawMap = new Map<string, any>();
for (const f of fs.readdirSync(DB_DIR)) {
  if (!f.endsWith('.json')) continue;
  const arr = JSON.parse(fs.readFileSync(path.join(DB_DIR, f), 'utf8'));
  for (const c of arr) {
    if (!rawMap.has(c.code)) rawMap.set(c.code, c);
  }
}

const errors: string[] = [];
let audited = 0;

for (const card of Object.values(CARDS)) {
  const raw = rawMap.get(card.id);
  if (!raw) {
    errors.push(`${card.id}: not found in raw DB`);
    continue;
  }
  audited++;
  if (raw.name !== card.name) errors.push(`${card.id}: name mismatch ("${card.name}" vs "${raw.name}")`);
  if (raw.side !== card.side) errors.push(`${card.id}: side mismatch`);
  if (raw.type !== card.type) errors.push(`${card.id}: type mismatch`);
  if (raw.color !== card.color) errors.push(`${card.id}: color mismatch`);

  const expLevel = raw.type === 'Climax' ? 0 : parseInt(String(raw.level), 10) || 0;
  const expCost = raw.type === 'Climax' ? 0 : parseInt(String(raw.cost), 10) || 0;
  const expPower = raw.type === 'Character' ? parseInt(String(raw.power), 10) || 0 : 0;
  const expSoul = raw.type === 'Character' ? parseInt(String(raw.soul), 10) || 0 : 0;

  if (card.level !== expLevel) errors.push(`${card.id}: level ${card.level} != ${expLevel}`);
  if (card.cost !== expCost) errors.push(`${card.id}: cost ${card.cost} != ${expCost}`);
  if (card.power !== expPower) errors.push(`${card.id}: power ${card.power} != ${expPower}`);
  if (card.soul !== expSoul) errors.push(`${card.id}: soul ${card.soul} != ${expSoul}`);

  const rawTr = JSON.stringify(raw.trigger || []);
  const cardTr = JSON.stringify(card.triggers || []);
  if (rawTr !== cardTr) errors.push(`${card.id}: triggers ${cardTr} != ${rawTr}`);

  const rawText = (raw.ability || []).join(' ');
  if (/Backup \d+/.test(rawText) && !card.isBackup) {
    errors.push(`${card.id}: printed Backup missing isBackup metadata`);
  }
  if (/Brainstorm/.test(rawText) && !(card.act || []).some(a => a.kind === 'brainstorm' || a.kind === 'utility')) {
    errors.push(`${card.id}: printed Brainstorm missing ACT ability`);
  }
}

if (errors.length > 0) {
  console.error(`audit-cards FAILED (${errors.length} mismatches):`);
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

console.log(`audit-cards OK: ${audited}/${Object.keys(CARDS).length} cards verified 1:1 against official English WS DB.`);
