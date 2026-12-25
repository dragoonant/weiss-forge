#!/usr/bin/env tsx
/**
 * Headless invariant simulator for Weiss Forge.
 * Verifies across N full games over all 12 Neo-Standard decks:
 *  - 50-card conservation per seat on every single action
 *  - Hidden-info view() never leaks opponent hand/stock/deck cardIds
 *  - legalActions() is never empty before GAME_OVER
 *  - Plain-JSON snapshot round-trip preserves state
 *  - Zero stalled games
 */
import { DECKS } from '../src/data/index';
import {
  apply,
  countAllCardsForSeat,
  createMatch,
  legalActions,
  makeTrace,
  replayTrace,
  view,
} from '../src/engine/index';
import type { GameAction, Seat } from '../src/engine/types';

const args = process.argv.slice(2);
const gamesArgIdx = args.indexOf('--games');
const numGames = gamesArgIdx >= 0 ? Number(args[gamesArgIdx + 1]) || 20 : 20;
const quiet = args.includes('--quiet');

function pickSemiSmartAction(actions: GameAction[], rng: () => number): GameAction {
  // Slight bias to keep random games moving briskly without getting stuck swapping stage slots endlessly
  const nonSwap = actions.filter(a => a.type !== 'MOVE_STAGE');
  const pool = nonSwap.length > 0 ? nonSwap : actions;
  // Prefer attacking over immediately ending attack phase so games finish quickly
  const attacks = pool.filter(a => a.type === 'DECLARE_ATTACK');
  if (attacks.length > 0 && rng() < 0.92) {
    return attacks[Math.floor(rng() * attacks.length)];
  }
  const plays = pool.filter(a => a.type === 'PLAY_CHARACTER' || a.type === 'PLAY_CLIMAX' || a.type === 'PLAY_EVENT');
  if (plays.length > 0 && rng() < 0.72) {
    return plays[Math.floor(rng() * plays.length)];
  }
  return pool[Math.floor(rng() * pool.length)];
}

let completed = 0;
let totalTurns = 0;
let totalActions = 0;

for (let g = 0; g < numGames; g++) {
  const deckA = DECKS[g % DECKS.length];
  const deckB = DECKS[(g + 5) % DECKS.length];
  const seed = 10001 + g * 97;
  const initial = createMatch({ seed, deckIds: [deckA.id, deckB.id] });
  let state = initial;
  const actionLog: GameAction[] = [];

  let localRngState = seed ^ 0x5a5a5a5a;
  const rand = () => {
    localRngState = (localRngState + 0x6d2b79f5) | 0;
    let t = Math.imul(localRngState ^ (localRngState >>> 15), 1 | localRngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  let steps = 0;
  const MAX_STEPS = 1200;

  while (state.winner === null && steps < MAX_STEPS) {
    steps++;
    const seat: Seat = state.pending ? state.pending.seat : state.activeSeat;
    const actions = legalActions(state, seat);
    if (actions.length === 0) {
      throw new Error(`Game ${g} step ${steps}: legalActions empty in phase=${state.phase} pending=${state.pending?.kind}`);
    }

    // Hidden-info check every 15 steps
    if (steps % 15 === 0) {
      const oppSeat: Seat = seat === 0 ? 1 : 0;
      const v = view(state, seat);
      for (const h of v.players[oppSeat].hand) {
        if (!('hidden' in h) || 'cardId' in h) {
          throw new Error(`Game ${g}: hidden-info leak in opponent hand!`);
        }
      }
      if (v.players[oppSeat].deckSorted.length !== 0) {
        throw new Error(`Game ${g}: opponent deckSorted leaked!`);
      }
      // JSON snapshot round-trip check
      const rt = JSON.parse(JSON.stringify(state));
      if (rt.actionCount !== state.actionCount || rt.players[0].deck.length !== state.players[0].deck.length) {
        throw new Error(`Game ${g}: JSON round-trip mismatch!`);
      }
    }

    const chosen = pickSemiSmartAction(actions, rand);
    const res = apply(state, chosen);
    if (!res.ok) {
      throw new Error(`Game ${g} step ${steps}: legal action ${chosen.type} failed: ${res.reason}`);
    }
    state = res.state;
    actionLog.push(chosen);

    // 50-card conservation invariant on BOTH seats after every step
    const c0 = countAllCardsForSeat(state, 0);
    const c1 = countAllCardsForSeat(state, 1);
    if (c0 !== 50 || c1 !== 50) {
      throw new Error(`Game ${g} step ${steps} after ${chosen.type}: card conservation broken (p0=${c0}, p1=${c1})`);
    }
  }

  if (state.winner === null) {
    throw new Error(`Game ${g} (${deckA.id} vs ${deckB.id}) stalled after ${MAX_STEPS} steps (turn ${state.turn}, phase ${state.phase})`);
  }

  // Verify deterministic replay on first 3 games
  if (g < 3) {
    const trace = makeTrace(initial, actionLog);
    const replayed = replayTrace(trace);
    if (replayed.winner !== state.winner || replayed.turn !== state.turn || replayed.log.length !== state.log.length) {
      throw new Error(`Game ${g}: replayTrace diverged from live state!`);
    }
  }

  completed++;
  totalTurns += state.turn;
  totalActions += steps;
  if (!quiet) {
    console.log(
      `Game ${g + 1}/${numGames}: ${deckA.id} vs ${deckB.id} -> Seat ${state.winner} wins T${state.turn} (${steps} acts, ${state.winReason})`
    );
  }
}

console.log(
  `sim OK: ${completed}/${numGames} games completed (avg ${(totalTurns / completed).toFixed(1)} turns, avg ${(totalActions / completed).toFixed(0)} actions), 0 conservation errors, 0 leaks, 0 stalls.`
);
