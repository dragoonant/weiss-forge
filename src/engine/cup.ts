import { DECKS } from '../data/index';
import type { CupBracketState, Difficulty } from './types';

const CUP_TITLES = ['Quarterfinal Spotlight', 'Semifinal Encore', 'Grand Stage Final'];

export function createCupBracket(playerDeckId: string, difficulty: Difficulty, seed = Date.now()): CupBracketState {
  const pool = DECKS.filter(d => d.id !== playerDeckId);
  // Deterministic pick of 3 varied opponents (mixing Weiß & Schwarz)
  let s = seed | 0;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const shuffled = pool.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return {
    id: `cup-${seed}`,
    playerDeckId,
    difficulty,
    round: 0,
    opponents: shuffled.slice(0, 3).map((d, idx) => ({
      deckId: d.id,
      name: d.name,
      title: CUP_TITLES[idx],
      beaten: false,
    })),
    failed: false,
  };
}

export function advanceCupBracket(cup: CupBracketState, playerWon: boolean): CupBracketState {
  if (!playerWon) {
    return { ...cup, failed: true };
  }
  const opponents = cup.opponents.map((o, idx) =>
    idx === cup.round ? { ...o, beaten: true } : o
  );
  return {
    ...cup,
    round: Math.min(3, cup.round + 1),
    opponents,
  };
}
