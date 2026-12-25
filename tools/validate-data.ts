#!/usr/bin/env tsx
/**
 * Validates all 12 Neo-Standard decks, 168 cards, CXCOMBO references, and zero DATA_DEFECTS.
 */
import { CARDS, DECKS, DATA_DEFECTS, validateDeckList } from '../src/data/index';

const errors: string[] = [];

if (DATA_DEFECTS.length > 0) {
  errors.push(`DATA_DEFECTS is non-empty (${DATA_DEFECTS.length} unresolved defects)`);
}

for (const deck of DECKS) {
  const res = validateDeckList(deck.cards);
  if (!res.valid) {
    for (const e of res.errors) errors.push(`${deck.id}: ${e}`);
  }
  if (!CARDS[deck.featuredCardId]) {
    errors.push(`${deck.id}: featuredCardId ${deck.featuredCardId} missing from CARDS`);
  }
  const deckCxNames = new Set(
    deck.cards
      .map(e => CARDS[e.id])
      .filter(c => c && c.type === 'Climax')
      .map(c => c.name)
  );
  for (const entry of deck.cards) {
    const c = CARDS[entry.id];
    if (!c) continue;
    if (c.climaxComboName && !deckCxNames.has(c.climaxComboName)) {
      errors.push(`${deck.id}: card ${c.id} (${c.name}) CXCOMBO "${c.climaxComboName}" has no matching Climax in deck`);
    }
  }
}

for (const c of Object.values(CARDS)) {
  if (!c.summary || c.summary.trim().length < 8) {
    errors.push(`${c.id}: missing summary`);
  }
  if (c.type === 'Character' && c.power <= 0) {
    errors.push(`${c.id}: Character has non-positive power (${c.power})`);
  }
  if (c.type === 'Climax' && (c.level !== 0 || c.cost !== 0)) {
    errors.push(`${c.id}: Climax must have level 0 & cost 0`);
  }
}

if (errors.length > 0) {
  console.error(`validate-data FAILED (${errors.length} errors):`);
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

console.log(`validate-data OK: ${Object.keys(CARDS).length} cards, ${DECKS.length} Neo-Standard decks (50 cards each), 0 defects.`);
