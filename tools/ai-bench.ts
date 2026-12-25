#!/usr/bin/env tsx
/**
 * Mirrored-pair AI benchmark across all 12 Neo-Standard decks (KB gotcha: true mirrored pairs!).
 * Gate targets:
 *  - Normal vs Random >= 95%
 *  - Hard vs Easy >= 80%
 *  - 0 capped games
 */
import { DECKS } from '../src/data/index';
import { apply, createMatch, legalActions } from '../src/engine/index';
import { chooseAiAction } from '../src/ai/decider';
import type { Difficulty, GameAction, Seat } from '../src/engine/types';

type BotKind = Difficulty | 'random';

function runBot(kind: BotKind, state: ReturnType<typeof createMatch>, seat: Seat, rng: () => number): GameAction {
  if (kind === 'random') {
    const acts = legalActions(state, seat).filter(a => a.type !== 'MOVE_STAGE');
    const pool = acts.length > 0 ? acts : legalActions(state, seat);
    return pool[Math.floor(rng() * pool.length)];
  }
  return chooseAiAction(state, seat, kind) ?? legalActions(state, seat)[0];
}

function benchMatchup(botA: BotKind, botB: BotKind, games = 24): { winsA: number; winsB: number; capped: number } {
  let winsA = 0;
  let winsB = 0;
  let capped = 0;

  for (let g = 0; g < games; g++) {
    // True mirrored pairs: pairIdx uses same two decks, alternating who sits in Seat 0 vs Seat 1
    const pairIdx = Math.floor(g / 2);
    const deck0 = DECKS[pairIdx % DECKS.length];
    const deck1 = DECKS[(pairIdx + 6) % DECKS.length];
    const seatA: Seat = (g % 2) as Seat;
    const seed = 5000 + pairIdx * 131 + (g % 2);

    let state = createMatch({ seed, firstSeat: 0, deckIds: [deck0.id, deck1.id] });
    let rState = seed ^ 0x1234567;
    const rng = () => {
      rState = (rState + 0x6d2b79f5) | 0;
      let t = Math.imul(rState ^ (rState >>> 15), 1 | rState);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    let steps = 0;
    while (state.winner === null && steps < 900) {
      steps++;
      const seat: Seat = state.pending ? state.pending.seat : state.activeSeat;
      const kind = seat === seatA ? botA : botB;
      const act = runBot(kind, state, seat, rng);
      const res = apply(state, act);
      if (!res.ok) throw new Error(`Bench action failed: ${res.reason}`);
      state = res.state;
    }

    if (state.winner === null) capped++;
    else if (state.winner === seatA) winsA++;
    else winsB++;
  }
  return { winsA, winsB, capped };
}

const r1 = benchMatchup('normal', 'random', 24);
const pct1 = ((r1.winsA / (r1.winsA + r1.winsB)) * 100).toFixed(1);
console.log(`Normal vs Random: ${r1.winsA}W-${r1.winsB}L (${pct1}%), capped=${r1.capped}`);

const r2 = benchMatchup('hard', 'easy', 24);
const pct2 = ((r2.winsA / (r2.winsA + r2.winsB)) * 100).toFixed(1);
console.log(`Hard vs Easy:     ${r2.winsA}W-${r2.winsB}L (${pct2}%), capped=${r2.capped}`);

if (r1.capped > 0 || r2.capped > 0) {
  console.error('ai-bench FAILED: capped games > 0');
  process.exit(1);
}
if (Number(pct1) < 95) {
  console.error(`ai-bench FAILED: Normal vs Random (${pct1}%) < 95%`);
  process.exit(1);
}
if (Number(pct2) < 80) {
  console.error(`ai-bench FAILED: Hard vs Easy (${pct2}%) < 80%`);
  process.exit(1);
}
console.log('ai-bench OK: all ladder targets passed!');
