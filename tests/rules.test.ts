import { describe, expect, it } from 'vitest';
import { CARDS, DECKS, validateDeckList } from '../src/data/index';
import {
  apply,
  canDeclareAttack,
  canPlayCharacter,
  canPlayClimax,
  countAllCardsForSeat,
  createMatch,
  dealDamage,
  effectivePower,
  effectiveSoul,
  legalActions,
  makeTrace,
  replayTrace,
  view,
} from '../src/engine/index';
import type { GameAction, GameState, Seat } from '../src/engine/types';

function finishMulligans(state: GameState): GameState {
  let s = state;
  while (s.pending?.kind === 'MULLIGAN') {
    const res = apply(s, { type: 'SUBMIT_PENDING', seat: s.pending.seat, choiceIds: [] });
    expect(res.ok).toBe(true);
    s = res.state;
  }
  return s;
}

describe('Weiß Schwarz Core Rules (WS-01..WS-15)', () => {
  it('WS-01: Neo-Standard deck legality, 5-card opening hand, and Mulligan swap', () => {
    for (const d of DECKS) {
      const v = validateDeckList(d.cards);
      expect(v.valid, `${d.id}: ${v.errors.join('; ')}`).toBe(true);
      expect(v.totalCards).toBe(50);
      expect(v.climaxCount).toBe(8);
    }

    const s0 = createMatch({ seed: 42, firstSeat: 0, deckIds: ['hololive-comet', 'frieren-journey'] });
    expect(s0.players[0].hand.length).toBe(5);
    expect(s0.players[1].hand.length).toBe(5);
    expect(s0.pending?.kind).toBe('MULLIGAN');
    expect(s0.pending?.seat).toBe(0);

    // Seat 0 mulligans 2 cards
    const dumpIds = s0.players[0].hand.slice(0, 2).map(c => c.uid);
    const r1 = apply(s0, { type: 'SUBMIT_PENDING', seat: 0, choiceIds: dumpIds });
    expect(r1.ok).toBe(true);
    expect(r1.state.players[0].hand.length).toBe(5);
    expect(r1.state.players[0].waitingRoom.length).toBe(2);
    expect(r1.state.pending?.kind).toBe('MULLIGAN');
    expect(r1.state.pending?.seat).toBe(1);

    // Seat 1 keeps all 5 -> enters Turn 1 (Stand -> Draw -> Clock)
    const r2 = apply(r1.state, { type: 'SUBMIT_PENDING', seat: 1, choiceIds: [] });
    expect(r2.ok).toBe(true);
    expect(r2.state.phase).toBe('CLOCK');
    expect(r2.state.players[0].hand.length).toBe(6); // 5 + 1 draw
    expect(countAllCardsForSeat(r2.state, 0)).toBe(50);
    expect(countAllCardsForSeat(r2.state, 1)).toBe(50);
  });

  it('WS-02: Turn-1 first player is limited to 1 attack', () => {
    let s = finishMulligans(createMatch({ seed: 100, firstSeat: 0, deckIds: ['hololive-comet', 'frieren-journey'] }));
    s = apply(s, { type: 'SKIP_CLOCK', seat: 0 }).state;
    // Place two Level 0 characters on Center Stage slots 0 and 1 (clear any onPlay prompts)
    const lv0s = s.players[0].deck.filter(c => CARDS[c.cardId].type === 'Character' && CARDS[c.cardId].level === 0).slice(0, 2);
    for (const c of lv0s) {
      s.players[0].deck = s.players[0].deck.filter(x => x.uid !== c.uid);
      s.players[0].hand.push(c);
    }
    s = apply(s, { type: 'PLAY_CHARACTER', seat: 0, cardUid: lv0s[0].uid, slot: 0 }).state;
    while (s.pending) s = apply(s, { type: 'SUBMIT_PENDING', seat: s.pending.seat, choiceIds: s.pending.min === 0 ? [] : [s.pending.candidates[0].id] }).state;
    s = apply(s, { type: 'PLAY_CHARACTER', seat: 0, cardUid: lv0s[1].uid, slot: 1 }).state;
    while (s.pending) s = apply(s, { type: 'SUBMIT_PENDING', seat: s.pending.seat, choiceIds: s.pending.min === 0 ? [] : [s.pending.candidates[0].id] }).state;
    s = apply(s, { type: 'ADVANCE_PHASE', seat: 0 }).state; // CLIMAX
    s = apply(s, { type: 'SKIP_CLIMAX', seat: 0 }).state; // ATTACK_DECLARE

    expect(canDeclareAttack(s, 0, 0, 'DIRECT').ok).toBe(true);
    s = apply(s, { type: 'DECLARE_ATTACK', seat: 0, slot: 0, attackType: 'DIRECT' }).state;
    // Answer any trigger prompts
    while (s.pending) {
      s = apply(s, { type: 'SUBMIT_PENDING', seat: s.pending.seat, choiceIds: s.pending.min === 0 ? [] : [s.pending.candidates[0].id] }).state;
    }
    // Second attack on Turn 1 must be blocked!
    const secondChk = canDeclareAttack(s, 0, 1, 'DIRECT');
    expect(secondChk.ok).toBe(false);
    expect(secondChk.reason).toContain('Turn 1');
  });

  it('WS-03 & WS-11: Clocking draws 2; 7th Clock card triggers Level Up; 4th Level card loses', () => {
    let s = finishMulligans(createMatch({ seed: 55, firstSeat: 0, deckIds: ['bocchi-kessoku', 'oshinoko-bkomachi'] }));
    // Pre-fill 6 cards in Seat 0 clock from deck
    const six = s.players[0].deck.splice(0, 6);
    s.players[0].clock.push(...six);
    const clockCard = s.players[0].hand[0];

    const res = apply(s, { type: 'CLOCK_CARD', seat: 0, cardUid: clockCard.uid });
    expect(res.ok).toBe(true);
    s = res.state;
    expect(s.pending?.kind).toBe('LEVEL_UP');
    expect(s.pending?.candidates.length).toBe(7);

    const pickUid = s.pending!.candidates[0].id;
    s = apply(s, { type: 'SUBMIT_PENDING', seat: 0, choiceIds: [pickUid] }).state;
    expect(s.players[0].level.length).toBe(1);
    expect(s.players[0].clock.length).toBe(0);
    expect(s.players[0].waitingRoom.length).toBe(6);

    // Push to Level 3, then Clock 7 more -> Level 4 loss!
    s.players[0].level.push(...s.players[0].deck.splice(0, 2));
    expect(s.players[0].level.length).toBe(3);
    s.players[0].clock.push(...s.players[0].deck.splice(0, 7));
    s.pending = {
      id: 'test-lvl4',
      seat: 0,
      kind: 'LEVEL_UP',
      prompt: 'Level 4',
      confirmLabel: 'Confirm',
      min: 1,
      max: 1,
      candidates: s.players[0].clock.slice(0, 7).map(c => ({ id: c.uid, uid: c.uid, cardId: c.cardId, label: c.cardId })),
      continuation: { type: 'LEVEL_UP', data: { seat: 0 } },
    };
    s = apply(s, { type: 'SUBMIT_PENDING', seat: 0, choiceIds: [s.players[0].clock[0].uid] }).state;
    expect(s.winner).toBe(1);
    expect(s.phase).toBe('GAME_OVER');
  });

  it('WS-04: Level & Color requirements and Early Play (-1 level)', () => {
    let s = finishMulligans(createMatch({ seed: 77, firstSeat: 0, deckIds: ['hololive-comet', 'frieren-journey'] }));
    s = apply(s, { type: 'SKIP_CLOCK', seat: 0 }).state;

    // Pull a Blue Level 1 Cost 0 card into hand with empty Clock & Level -> blocked by Level & Color
    const bL1 = s.players[0].deck.find(c => CARDS[c.cardId].type === 'Character' && CARDS[c.cardId].level === 1 && CARDS[c.cardId].cost === 0 && CARDS[c.cardId].color === 'BLUE')!;
    s.players[0].deck = s.players[0].deck.filter(x => x.uid !== bL1.uid);
    s.players[0].hand.push(bL1);
    expect(canPlayCharacter(s, 0, bL1.uid, 0).ok).toBe(false);

    // Give Seat 0 a RED Level card (Level 1, wrong color) -> still blocked by BLUE color requirement!
    const rCard = s.players[0].deck.find(c => CARDS[c.cardId].color === 'RED')!;
    s.players[0].deck = s.players[0].deck.filter(x => x.uid !== rCard.uid);
    s.players[0].level.push(rCard);
    const colorChk = canPlayCharacter(s, 0, bL1.uid, 0);
    expect(colorChk.ok).toBe(false);
    expect(colorChk.reason).toContain('BLUE');

    // Add a BLUE card to Clock -> now legal!
    const bCard = s.players[0].deck.find(c => CARDS[c.cardId].color === 'BLUE')!;
    s.players[0].deck = s.players[0].deck.filter(x => x.uid !== bCard.uid);
    s.players[0].clock.push(bCard);
    expect(canPlayCharacter(s, 0, bL1.uid, 0).ok).toBe(true);

    // Climax color requirement check
    s = apply(s, { type: 'ADVANCE_PHASE', seat: 0 }).state;
    const blueCx = s.players[0].deck.find(c => CARDS[c.cardId].type === 'Climax' && CARDS[c.cardId].color === 'BLUE')!;
    s.players[0].deck = s.players[0].deck.filter(x => x.uid !== blueCx.uid);
    s.players[0].hand.push(blueCx);
    expect(canPlayClimax(s, 0, blueCx.uid).ok).toBe(true);
  });

  it('WS-05 & WS-06: Stage swap, Overplay confirmation, Direct/Frontal/Side Soul math & Back Stage Assist', () => {
    let s = finishMulligans(createMatch({ seed: 12, firstSeat: 0, deckIds: ['frieren-journey', 'hololive-comet'] }));
    s = apply(s, { type: 'SKIP_CLOCK', seat: 0 }).state;

    // Place a Level 0 char on Center 0, and Level Assist (SFN/S108-E020) on Back 3 (assists Center 0 & 1)
    const c0 = s.players[0].deck.find(c => c.cardId === 'SFN/S108-E072')!;
    const assist = s.players[0].deck.find(c => c.cardId === 'SFN/S108-E020')!;
    const l3 = s.players[0].deck.find(c => c.cardId === 'SFN/S108-E083')!;
    s.players[0].deck = s.players[0].deck.filter(x => ![c0.uid, assist.uid, l3.uid].includes(x.uid));
    s.players[0].stage[0] = { card: l3, pose: 'STAND', tempPower: 0, tempSoul: 0, tempPowerOppTurn: 0, attackedThisTurn: false, enteredThisTurn: false, usedOncePerTurnIds: [] };
    s.players[0].stage[3] = { card: assist, pose: 'STAND', tempPower: 0, tempSoul: 0, tempPowerOppTurn: 0, attackedThisTurn: false, enteredThisTurn: false, usedOncePerTurnIds: [] };

    // Level 3 (10000) + Level Assist (3 * 500 = 1500) = 11500!
    expect(effectivePower(s, 0, 0)).toBe(11500);
    // Direct attack soul = base 2 + 1 = 3!
    expect(effectiveSoul(s, 0, 0, 'DIRECT')).toBe(3);

    // Put a Level 2 opponent facing slot 0 (opposing slot is 2) -> Side attack soul = 2 - 2 = 0!
    const oppL2 = s.players[1].deck.find(c => CARDS[c.cardId].level === 2)!;
    s.players[1].deck = s.players[1].deck.filter(x => x.uid !== oppL2.uid);
    s.players[1].stage[2] = { card: oppL2, pose: 'STAND', tempPower: 0, tempSoul: 0, tempPowerOppTurn: 0, attackedThisTurn: false, enteredThisTurn: false, usedOncePerTurnIds: [] };
    expect(effectiveSoul(s, 0, 0, 'SIDE')).toBe(0);
    expect(effectiveSoul(s, 0, 0, 'FRONTAL')).toBe(2);

    // Stage move swap 0 <-> 2 (Back 3 no longer assists Center 2!)
    s = apply(s, { type: 'MOVE_STAGE', seat: 0, fromSlot: 0, toSlot: 2 }).state;
    expect(effectivePower(s, 0, 2)).toBe(10000);

    // Overplay confirmation prompt when confirmOverplay is false
    s.players[0].hand.push(c0);
    const overRes = apply(s, { type: 'PLAY_CHARACTER', seat: 0, cardUid: c0.uid, slot: 2, confirmOverplay: false });
    expect(overRes.ok).toBe(true);
    expect(overRes.state.pending?.kind).toBe('OVERPLAY_CONFIRM');
  });

  it('WS-09 & WS-10: Climax Cancel stops damage; Mid-Damage Deck Refresh applies Refresh Point Penalty', () => {
    let s = finishMulligans(createMatch({ seed: 202, firstSeat: 0, deckIds: ['frieren-journey', 'hololive-comet'] }));
    // Stack Seat 1 deck so top card is non-CX and 2nd card is CX -> 3 damage should CANCEL on card #2!
    const cx = s.players[1].deck.find(c => CARDS[c.cardId].type === 'Climax')!;
    const nonCx = s.players[1].deck.find(c => CARDS[c.cardId].type === 'Character')!;
    s.players[1].deck = [nonCx, cx, ...s.players[1].deck.filter(x => x.uid !== cx.uid && x.uid !== nonCx.uid)];

    const cancelRes = dealDamage(s, 1, 3, 0, false);
    expect(cancelRes.cancelled).toBe(true);
    expect(cancelRes.dealt).toBe(0);
    expect(s.players[1].clock.length).toBe(0);
    expect(s.players[1].waitingRoom.length).toBe(2);

    // Now test Mid-Damage Refresh! Leave only 1 non-CX card in deck and put 10 non-CX cards in WR
    const allNonCx = [...s.players[1].deck, ...s.players[1].waitingRoom].filter(c => CARDS[c.cardId].type !== 'Climax');
    const allCx = [...s.players[1].deck, ...s.players[1].waitingRoom].filter(c => CARDS[c.cardId].type === 'Climax');
    s.players[1].deck = [allNonCx[0]];
    s.players[1].waitingRoom = allNonCx.slice(1, 11);
    s.players[1].memory.push(...allNonCx.slice(11), ...allCx); // park remaining cards safely

    const dmgRes = dealDamage(s, 1, 2, 0, false);
    expect(dmgRes.cancelled).toBe(false);
    expect(dmgRes.dealt).toBe(2);
    // 2 damage + 1 uncancelable Refresh Point = 3 cards in Clock!
    expect(s.players[1].clock.length).toBe(3);
  });

  it('WS-14 & WS-15: Hidden-info view() masking & deterministic replayTrace', () => {
    const init = createMatch({ seed: 888, firstSeat: 0, deckIds: ['sao-aincrad', 'fate-heavens-feel'] });
    const v0 = view(init, 0);
    expect(v0.players[1].hand.every(c => 'hidden' in c && !('cardId' in c))).toBe(true);
    expect(v0.players[1].deckSorted.length).toBe(0);
    expect(v0.players[0].deckSorted.length).toBe(45);

    let s = init;
    const acts: GameAction[] = [];
    for (let i = 0; i < 12 && s.winner === null; i++) {
      const seat: Seat = s.pending ? s.pending.seat : s.activeSeat;
      const list = legalActions(s, seat);
      const a = list[0];
      acts.push(a);
      s = apply(s, a).state;
    }
    const trace = makeTrace(init, acts);
    const replayed = replayTrace(trace);
    expect(replayed.actionCount).toBe(s.actionCount);
    expect(replayed.turn).toBe(s.turn);
    expect(replayed.log.length).toBe(s.log.length);
  });

  it('M3.5 Audit Regressions: Clock Level-Up before Draw-2, Rule 9.5 Zero-Power KO, Runner snapshot, View continuation mask', () => {
    // 1. Clocking 7th card opens LEVEL_UP BEFORE drawing 2 cards
    let s = finishMulligans(createMatch({ seed: 911, firstSeat: 0, deckIds: ['lycoris-duo', 'fate-heavens-feel'] }));
    s.players[0].clock.push(...s.players[0].deck.splice(0, 6));
    const handBefore = s.players[0].hand.length;
    s = apply(s, { type: 'CLOCK_CARD', seat: 0, cardUid: s.players[0].hand[0].uid }).state;
    expect(s.pending?.kind).toBe('LEVEL_UP');
    expect(s.players[0].hand.length).toBe(handBefore - 1); // Has NOT drawn 2 yet!
    s = apply(s, { type: 'SUBMIT_PENDING', seat: 0, choiceIds: [s.pending!.candidates[0].id] }).state;
    expect(s.players[0].level.length).toBe(1);
    expect(s.players[0].hand.length).toBe(handBefore + 1); // -1 clocked + 2 drawn AFTER Level Up!
    expect(s.phase).toBe('MAIN');

    // 2. View masks opponent pending continuation
    const vOpp = view(
      { ...s, pending: { id: 'p1', seat: 0, kind: 'OVERPLAY_CONFIRM', prompt: 'x', confirmLabel: 'y', min: 1, max: 1, candidates: [], continuation: { type: 'OVERPLAY_CONFIRM', data: { cardUid: 'secret' } } } },
      1
    );
    expect(vOpp.pending?.continuation.type).toBe('HIDDEN');
    expect(vOpp.pending?.continuation.data).toEqual({});

    // 3. Rule 9.5 Zero-Power KO: LRC/W105-E001 (-1000 power) kills a 500-power opponent char
    const mizuki = s.players[0].deck.find(c => c.cardId === 'LRC/W105-E001')!;
    const rin500 = s.players[1].deck.find(c => c.cardId === 'FS/S77-E045')!; // 500 power!
    s.players[0].deck = s.players[0].deck.filter(c => c.uid !== mizuki.uid);
    s.players[0].hand.push(mizuki);
    s.players[1].deck = s.players[1].deck.filter(c => c.uid !== rin500.uid);
    s.players[1].stage[2] = { card: rin500, pose: 'STAND', tempPower: 0, tempSoul: 0, tempPowerOppTurn: 0, attackedThisTurn: false, enteredThisTurn: false, usedOncePerTurnIds: [] };
    s = apply(s, { type: 'PLAY_CHARACTER', seat: 0, cardUid: mizuki.uid, slot: 0 }).state;
    // 500 - 1000 = -500 <= 0 -> immediately sent to Waiting Room!
    expect(s.players[1].stage[2]).toBeNull();
    expect(s.players[1].waitingRoom.some(c => c.uid === rin500.uid)).toBe(true);

    // 4. Runner snapshot: FS/S77-E054 in slot 0 moves ONCE to slot 1 and does NOT bounce back to slot 0
    const runner = s.players[1].deck.find(c => c.cardId === 'FS/S77-E054')!;
    s.players[1].deck = s.players[1].deck.filter(c => c.uid !== runner.uid);
    s.players[1].stage[0] = { card: runner, pose: 'STAND', tempPower: 0, tempSoul: 0, tempPowerOppTurn: 0, attackedThisTurn: false, enteredThisTurn: false, usedOncePerTurnIds: [] };
    s = apply(s, { type: 'ADVANCE_PHASE', seat: 0 }).state;
    s = apply(s, { type: 'SKIP_CLIMAX', seat: 0 }).state;
    expect(s.players[1].stage[0]).toBeNull();
    expect(s.players[1].stage[1]?.card.uid).toBe(runner.uid);
  });
});
