import { CARDS } from './cards.generated';
import { DECKS } from './decks.generated';
import type { CardDef, DeckDef } from '../engine/types';

export { CARDS } from './cards.generated';
export { DECKS } from './decks.generated';
export { DATA_DEFECTS } from './defects';

export function getCardDef(cardId: string): CardDef {
  const def = CARDS[cardId];
  if (!def) throw new Error(`Unknown cardId: ${cardId}`);
  return def;
}

export function getDeckDef(deckId: string): DeckDef | undefined {
  return DECKS.find(d => d.id === deckId);
}

export function getCardsBySeries(series: string): CardDef[] {
  return Object.values(CARDS).filter(c => c.series === series);
}

export function getAllSeries(): Array<{ series: string; seriesName: string; side: 'W' | 'S' }> {
  const map = new Map<string, { series: string; seriesName: string; side: 'W' | 'S' }>();
  for (const d of DECKS) {
    if (!map.has(d.series)) {
      map.set(d.series, { series: d.series, seriesName: d.seriesName, side: d.side });
    }
  }
  return [...map.values()];
}

export interface DeckValidationResult {
  valid: boolean;
  errors: string[];
  totalCards: number;
  climaxCount: number;
}

export function validateDeckList(cards: { id: string; count: number }[]): DeckValidationResult {
  const errors: string[] = [];
  let totalCards = 0;
  let climaxCount = 0;
  const nameCounts = new Map<string, number>();
  const seriesSet = new Set<string>();

  for (const entry of cards) {
    const def = CARDS[entry.id];
    if (!def) {
      errors.push(`Unknown card ID: ${entry.id}`);
      continue;
    }
    if (entry.count < 1) continue;
    totalCards += entry.count;
    seriesSet.add(def.series);
    const prevName = nameCounts.get(def.name) ?? 0;
    nameCounts.set(def.name, prevName + entry.count);
    if (def.type === 'Climax') climaxCount += entry.count;
  }

  if (totalCards !== 50) {
    errors.push(`Deck must contain exactly 50 cards (currently ${totalCards}).`);
  }
  if (climaxCount > 8) {
    errors.push(`Deck may contain at most 8 Climax cards (currently ${climaxCount}).`);
  }
  if (seriesSet.size > 1) {
    errors.push(`Neo-Standard legality requires 1 series title (found ${[...seriesSet].join(', ')}).`);
  }
  for (const [name, cnt] of nameCounts.entries()) {
    if (cnt > 4) {
      errors.push(`"${name}" exceeds the 4-copy limit (${cnt} copies).`);
    }
  }

  return { valid: errors.length === 0, errors, totalCards, climaxCount };
}
