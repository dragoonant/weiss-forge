import { describe, expect, it } from 'vitest';
import { CARDS, DECKS } from '../src/data/index';
import {
  apply,
  countAllCardsForSeat,
  createMatch,
  effectivePower,
  legalActions,
} from '../src/engine/index';
import type { GameState, Seat } from '../src/engine/types';

function skipMulligans(state: GameState): GameState {
  let s = state;
  while (s.pending?.kind === 'MULLIGAN') {
    s = apply(s, { type: 'SUBMIT_PENDING', seat: s.pending.seat, choiceIds: [] }).state;
  }
  return s;
}

describe('Per-Card Abilities & All 12 Neo-Standard Decks (WS-16)', () => {
  it('Brainstorm ACT flips 4 cards and prompts salvage/search when Climax hits', () => {
    let s = skipMulligans(createMatch({ seed: 303, firstSeat: 0, deckIds: ['hololive-comet', 'bocchi-kessoku'] }));
    s = apply(s, { type: 'SKIP_CLOCK', seat: 0 }).state;

    // Place Moona Hoshinova (Brainstorm Search) on Back Stage 3 and give 1 Stock
    const moona = s.players[0].deck.find(c => c.cardId === 'HOL/W104-E111')!;
    const cx = s.players[0].deck.find(c => CARDS[c.cardId].type === 'Climax')!;
    const stCard = s.players[0].deck.find(c => c.uid !== moona.uid && c.uid !== cx.uid)!;
    s.players[0].deck = s.players[0].deck.filter(c => ![moona.uid, cx.uid, stCard.uid].includes(c.uid));
    s.players[0].deck.unshift(cx); // guarantee at least 1 Climax in top 4!
    s.players[0].stock.push(stCard);
    s.players[0].stage[3] = { card: moona, pose: 'STAND', tempPower: 0, tempSoul: 0, tempPowerOppTurn: 0, attackedThisTurn: false, enteredThisTurn: false, usedOncePerTurnIds: [] };

    const res = apply(s, { type: 'USE_ACT', seat: 0, slot: 3, actIndex: 0 });
    expect(res.ok).toBe(true);
    s = res.state;
    expect(s.players[0].stage[3]?.pose).toBe('REST');
    expect(s.players[0].stock.length).toBe(0);
    expect(s.pending?.kind).toBe('CHOOSE_CARD'); // Search prompt opened!
    s = apply(s, { type: 'SUBMIT_PENDING', seat: 0, choiceIds: [s.pending!.candidates[0].id] }).state;
    expect(countAllCardsForSeat(s, 0)).toBe(50);
  });

  it('Backup Counter boosts defender power in Counter Step and reverses attacker', () => {
    let s = skipMulligans(createMatch({ seed: 404, firstSeat: 0, deckIds: ['frieren-journey', 'hololive-comet'] }));
    s = apply(s, { type: 'SKIP_CLOCK', seat: 0 }).state;

    // Put a 4500 attacker on Seat 0 Center 0, and a 4000 non-runner defender on Seat 1 Center 2 + Backup 2000 (HOL/W104-E121) in Seat 1 hand
    const f1 = s.players[0].deck.find(c => c.cardId === 'SFN/S108-E079')!; // 4500
    const defChar = s.players[1].deck.find(c => c.cardId === 'HOL/W104-E139')!; // 4500 base (no opp-turn buff -> 4500, +2000 = 6500 > 4500)
    const backup = s.players[1].deck.find(c => c.cardId === 'HOL/W104-E121')!; // Backup 2000 L1/1
    const lvl1 = s.players[1].deck.find(c => c.uid !== defChar.uid && c.uid !== backup.uid)!;
    const stock1 = s.players[1].deck.find(c => ![defChar.uid, backup.uid, lvl1.uid].includes(c.uid))!;

    s.players[0].deck = s.players[0].deck.filter(c => c.uid !== f1.uid);
    s.players[0].stage[0] = { card: f1, pose: 'STAND', tempPower: 0, tempSoul: 0, tempPowerOppTurn: 0, attackedThisTurn: false, enteredThisTurn: false, usedOncePerTurnIds: [] };

    s.players[1].deck = s.players[1].deck.filter(c => ![defChar.uid, backup.uid, lvl1.uid, stock1.uid].includes(c.uid));
    s.players[1].stage[2] = { card: defChar, pose: 'STAND', tempPower: 0, tempSoul: 0, tempPowerOppTurn: 0, attackedThisTurn: false, enteredThisTurn: false, usedOncePerTurnIds: [] };
    s.players[1].level.push(lvl1);
    s.players[1].stock.push(stock1);
    s.players[1].hand.push(backup);

    s = apply(s, { type: 'ADVANCE_PHASE', seat: 0 }).state;
    s = apply(s, { type: 'SKIP_CLIMAX', seat: 0 }).state;
    s = apply(s, { type: 'DECLARE_ATTACK', seat: 0, slot: 0, attackType: 'FRONTAL' }).state;

    // Resolve any trigger prompt if Seat 0 triggered a Climax
    while (s.pending && s.pending.kind !== 'COUNTER_WINDOW') {
      s = apply(s, { type: 'SUBMIT_PENDING', seat: s.pending.seat, choiceIds: s.pending.min === 0 ? [] : [s.pending.candidates[0].id] }).state;
    }

    expect(s.pending?.kind).toBe('COUNTER_WINDOW');
    expect(s.pending?.seat).toBe(1);
    s = apply(s, { type: 'SUBMIT_PENDING', seat: 1, choiceIds: [backup.uid] }).state;

    // Defender boosted to 4500 + 2000 = 6500 > 4500 -> Attacker should be REVERSED!
    expect(effectivePower(s, 1, 2)).toBe(6500);
    expect(s.players[0].stage[0]?.pose).toBe('REVERSE');
    expect(s.players[1].stage[2]?.pose).toBe('STAND');
  });

  it('Standby Climax summons a Level+1 Character from Waiting Room as REST', () => {
    let s = skipMulligans(createMatch({ seed: 505, firstSeat: 0, deckIds: ['quints-nakano', 'overlord-nazarick'] }));
    s = apply(s, { type: 'SKIP_CLOCK', seat: 0 }).state;
    s = apply(s, { type: 'ADVANCE_PHASE', seat: 0 }).state; // CLIMAX

    // Put Red card in Clock for color req, Standby CX (5HY/W101-E074) in hand, Level 1 Nino (5HY/W101-E051) in WR
    const standby = s.players[0].deck.find(c => c.cardId === '5HY/W101-E074')!;
    const nino = s.players[0].deck.find(c => c.cardId === '5HY/W101-E051')!;
    const redCard = s.players[0].deck.find(c => CARDS[c.cardId].color === 'RED' && c.uid !== standby.uid && c.uid !== nino.uid)!;
    s.players[0].deck = s.players[0].deck.filter(c => ![standby.uid, nino.uid, redCard.uid].includes(c.uid));
    s.players[0].clock.push(redCard);
    s.players[0].hand.push(standby);
    s.players[0].waitingRoom.push(nino);

    s = apply(s, { type: 'PLAY_CLIMAX', seat: 0, cardUid: standby.uid }).state;
    expect(s.pending?.kind).toBe('CHOOSE_CARD');
    s = apply(s, { type: 'SUBMIT_PENDING', seat: 0, choiceIds: [nino.uid] }).state;
    const summoned = s.players[0].stage.find(st => st?.card.uid === nino.uid);
    expect(summoned).toBeTruthy();
    expect(summoned?.pose).toBe('REST');
  });

  it('All 12 Neo-Standard decks execute cleanly with 50-card conservation', () => {
    for (let i = 0; i < DECKS.length; i += 2) {
      let s = createMatch({ seed: 700 + i, deckIds: [DECKS[i].id, DECKS[i + 1].id] });
      for (let step = 0; step < 60 && s.winner === null; step++) {
        const seat: Seat = s.pending ? s.pending.seat : s.activeSeat;
        const acts = legalActions(s, seat).filter(a => a.type !== 'MOVE_STAGE');
        const chosen = acts.find(a => a.type === 'DECLARE_ATTACK') ?? acts[0];
        const res = apply(s, chosen);
        expect(res.ok).toBe(true);
        s = res.state;
        expect(countAllCardsForSeat(s, 0)).toBe(50);
        expect(countAllCardsForSeat(s, 1)).toBe(50);
      }
    }
  });
});
