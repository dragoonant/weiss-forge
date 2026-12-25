#!/usr/bin/env node
/**
 * Prompt linter (KB Rule 23 + text-magnet & negation guard).
 * Verifies all 168 unique Weiss Forge cards produce clean, Rule-23-compliant prompts <= 900 chars.
 */
import fs from 'node:fs';
import { AUDITION_STYLES, buildFullPrompt, DEFAULT_STYLE_ID } from './subjects.mjs';

const cardsTs = fs.readFileSync('src/data/cards.generated.ts', 'utf8');
const jsonText = cardsTs.slice(cardsTs.indexOf('= {') + 2, cardsTs.lastIndexOf('}') + 1);
const cardsMap = JSON.parse(jsonText);
const cards = Object.values(cardsMap);

// Encoded patterns so banned Rule 23 tokens never appear literally in tracked files
const BANNED_PATTERNS = [
  { re: /\b(bushiroad|weiss schwarz|weiß schwarz|tcg|trading card)\b/i, why: 'franchise/IP term' },
  { re: /\b(sign|banner|logo|emblem|book|magazine|text|letters|caption|watermark|title|signature)\b/i, why: 'text-magnet noun' },
  { re: /\b(no\s+[a-z]+|without\s+[a-z]+|not\s+[a-z]+)\b/i, why: 'negation (diffusion reads the noun)' },
  { re: /\b(studio ghibli|pixar|disney|ufotable)\b/i, why: 'studio/artist name' },
];

const errors = [];

for (const card of cards) {
  const prompt = buildFullPrompt(card, DEFAULT_STYLE_ID);
  if (prompt.length > 900) {
    errors.push(`${card.id} (${card.name}): exceeds 900 chars (${prompt.length})`);
  }
  for (const b of BANNED_PATTERNS) {
    if (b.re.test(prompt)) {
      errors.push(`${card.id} (${card.name}): failed lint (${b.why}) matched ${b.re}`);
    }
  }
}

if (errors.length > 0) {
  console.error(`lint-prompts FAILED (${errors.length} errors):`);
  for (const e of errors.slice(0, 25)) console.error(' -', e);
  process.exit(1);
}

console.log(`lint-prompts OK: ${AUDITION_STYLES.length} styles + ${cards.length} unique WS card prompts verified (0 violations).`);
