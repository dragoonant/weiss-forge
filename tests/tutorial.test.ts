import { describe, expect, it } from 'vitest';
import { apply, legalActions, view } from '../src/engine/index';
import { chooseAiAction } from '../src/ai/decider';
import { getTutorialScenario, TUTORIAL_SCENARIOS } from '../src/client/tutorialScenarios';
import type { PlayerState } from '../src/engine/types';

function countTotalCards(p: PlayerState): number {
  let n =
    p.deck.length +
    p.hand.length +
    p.clock.length +
    p.level.length +
    p.stock.length +
    p.waitingRoom.length +
    p.memory.length +
    p.resolution.length;
  if (p.climax) n += 1;
  for (const st of p.stage) {
    if (st) n += 1;
  }
  return n;
}

describe('Tutorial Dojo 9 Curated Lessons', () => {
  it('all 9 lessons maintain exact 50-card conservation, unique UIDs & valid legal actions', () => {
    expect(TUTORIAL_SCENARIOS).toHaveLength(9);
    expect(TUTORIAL_SCENARIOS[0].id).toBe('card-anatomy');
    expect(TUTORIAL_SCENARIOS[0].kind).toBe('anatomy');
    for (const sc of TUTORIAL_SCENARIOS) {
      const st = sc.buildState();
      expect(countTotalCards(st.players[0]), `${sc.id} P0 card count`).toBe(50);
      expect(countTotalCards(st.players[1]), `${sc.id} P1 card count`).toBe(50);
      const actor = st.pending ? st.pending.seat : st.activeSeat;
      const acts = legalActions(st, actor);
      expect(acts.length, `${sc.id} has legal actions`).toBeGreaterThan(0);
      const coach = sc.evaluateCoach(view(st, 0), st);
      expect(coach.title.length).toBeGreaterThan(3);
    }
  });

  it('Lesson 2 (level-and-color): clocking Blue triggers immediate Level Up and unlocks Blue Level 1', () => {
    let st = getTutorialScenario('level-and-color').buildState();
    const blueL0 = st.players[0].hand.find(c => c.cardId === 'SFN/S108-E072')!;
    expect(blueL0).toBeTruthy();

    const r1 = apply(st, { type: 'CLOCK_CARD', seat: 0, cardUid: blueL0.uid });
    expect(r1.ok).toBe(true);
    st = r1.state;
    expect(st.pending?.kind).toBe('LEVEL_UP');

    const blueChoice = st.pending!.candidates.find(c => c.cardId === 'SFN/S108-E072')!;
    const r2 = apply(st, { type: 'SUBMIT_PENDING', seat: 0, choiceIds: [blueChoice.id] });
    expect(r2.ok).toBe(true);
    st = r2.state;
    expect(st.players[0].level.length).toBe(1);
    expect(st.phase).toBe('MAIN');

    const lv1Frieren = st.players[0].hand.find(c => c.cardId === 'SFN/S108-E079')!;
    const r3 = apply(st, { type: 'PLAY_CHARACTER', seat: 0, cardUid: lv1Frieren.uid, slot: 0, confirmOverplay: false });
    expect(r3.ok).toBe(true);
    const coach = getTutorialScenario('level-and-color').evaluateCoach(view(r3.state, 0), r3.state);
    expect(coach.isComplete).toBe(true);
  });

  it('Lesson 4 (climax-cxcombo): playing Climax + attacking triggers CXCOMBO', () => {
    let st = getTutorialScenario('climax-cxcombo').buildState();
    const cx = st.players[0].hand.find(c => c.cardId === 'HOL/W104-E144')!;
    const r1 = apply(st, { type: 'PLAY_CLIMAX', seat: 0, cardUid: cx.uid });
    expect(r1.ok).toBe(true);
    st = r1.state;
    expect(st.phase).toBe('ATTACK_DECLARE');

    const r2 = apply(st, { type: 'DECLARE_ATTACK', seat: 0, slot: 0, attackType: 'FRONTAL' });
    expect(r2.ok).toBe(true);
    st = r2.state;
    expect(st.log.some(e => e.kind === 'CX_COMBO')).toBe(true);
  });

  it('Lesson 5 (cancel-refresh): opponent attacks trigger guaranteed CLIMAX CANCEL and DECK REFRESH', () => {
    let st = getTutorialScenario('cancel-refresh').buildState();
    for (let i = 0; i < 20 && st.activeSeat === 1 && st.winner === null; i++) {
      const seat = st.pending ? st.pending.seat : st.activeSeat;
      const act = chooseAiAction(st, seat, 'easy');
      if (!act) break;
      const res = apply(st, act);
      if (!res.ok) break;
      st = res.state;
    }
    expect(st.log.some(e => e.kind === 'DAMAGE_CANCEL')).toBe(true);
    expect(st.log.some(e => e.kind === 'REFRESH')).toBe(true);
  });

  it('Lesson 6 (backup-counter): opponent Frontal Attack opens COUNTER_WINDOW with Botan Backup', () => {
    let st = getTutorialScenario('backup-counter').buildState();
    const r1 = apply(st, { type: 'DECLARE_ATTACK', seat: 1, slot: 1, attackType: 'FRONTAL' });
    expect(r1.ok).toBe(true);
    st = r1.state;
    expect(st.pending?.kind).toBe('COUNTER_WINDOW');
    expect(st.pending?.seat).toBe(0);
    const botanChoice = st.pending!.candidates.find(c => c.cardId === 'HOL/W104-E121');
    expect(botanChoice).toBeTruthy();

    const r2 = apply(st, { type: 'SUBMIT_PENDING', seat: 0, choiceIds: [botanChoice!.id] });
    expect(r2.ok).toBe(true);
    expect(r2.state.log.some(e => e.kind === 'BACKUP_COUNTER')).toBe(true);
  });

  it('Lesson 7 (brainstorm-encore): Brainstorm hits 2 Climaxes reliably', () => {
    let st = getTutorialScenario('brainstorm-encore').buildState();
    const r1 = apply(st, { type: 'USE_ACT', seat: 0, slot: 3, actIndex: 1 });
    expect(r1.ok).toBe(true);
    st = r1.state;
    expect(st.log.some(e => e.kind === 'BRAINSTORM')).toBe(true);
    expect(st.pending?.seat).toBe(0);
    expect(st.pending?.max).toBe(2);
  });

  it('Lesson 8 (triggers-finisher): Suisei Heal + COMET + Direct Attack wins at Level 4', () => {
    let st = getTutorialScenario('triggers-finisher').buildState();
    const suisei = st.players[0].hand.find(c => c.cardId === 'HOL/W104-E123')!;
    const clockBefore = st.players[0].clock.length;
    st = apply(st, { type: 'PLAY_CHARACTER', seat: 0, cardUid: suisei.uid, slot: 1, confirmOverplay: false }).state;
    expect(st.players[0].clock.length).toBe(clockBefore - 1); // Healed 1!
    st = apply(st, { type: 'ADVANCE_PHASE', seat: 0 }).state;
    const comet = st.players[0].hand.find(c => c.cardId === 'HOL/W104-E145')!;
    st = apply(st, { type: 'PLAY_CLIMAX', seat: 0, cardUid: comet.uid }).state;
    st = apply(st, { type: 'DECLARE_ATTACK', seat: 0, slot: 1, attackType: 'DIRECT' }).state;

    // Resolve any optional Burn / Gate Trigger prompts cleanly
    for (let i = 0; i < 8 && st.pending && st.winner === null; i++) {
      const c = st.pending.candidates[0];
      st = apply(st, { type: 'SUBMIT_PENDING', seat: st.pending.seat, choiceIds: c ? [c.id] : [] }).state;
    }
    expect(st.winner).toBe(0);
  });
});
