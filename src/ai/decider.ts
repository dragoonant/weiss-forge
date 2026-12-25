import { getCardDef } from '../data/index';
import {
  apply,
  effectivePower,
  effectiveSoul,
  hasColorInClockOrLevel,
  legalActions,
  opponent,
  opposingCenterSlot,
  playerLevel,
} from '../engine/index';
import type { Difficulty, GameAction, GameState, Seat, StageSlotIndex } from '../engine/types';

function isAssistOrSupport(cardId: string): boolean {
  const def = getCardDef(cardId);
  const hasAssist = (def.cont || []).some(c => c.kind === 'assistPower' || c.kind === 'assistLevel' || c.kind === 'globalPower');
  const hasBrainstorm = (def.act || []).some(a => a.kind === 'brainstorm');
  return hasAssist || hasBrainstorm || def.power <= 1500;
}

export function evaluateState(state: GameState, seat: Seat): number {
  if (state.winner === seat) return 100_000;
  if (state.winner !== null) return -100_000;

  const me = state.players[seat];
  const opp = state.players[opponent(seat)];

  let score = 0;

  // Life damage differential (Level * 7 + Clock) — huge weight!
  const myDamage = me.level.length * 7 + me.clock.length;
  const oppDamage = opp.level.length * 7 + opp.clock.length;
  score += (oppDamage - myDamage) * 28;

  // Lethal proximity bonus/penalty
  if (opp.level.length === 3 && opp.clock.length >= 4) score += 90;
  if (me.level.length === 3 && me.clock.length >= 5) score -= 120;

  // Hand & Stock economy
  score += Math.min(me.hand.length, 7) * 18;
  score -= Math.min(opp.hand.length, 7) * 14;
  score += Math.min(me.stock.length, 10) * 12;
  score -= Math.min(opp.stock.length, 10) * 9;

  // Compression (Climax density in deck!)
  const myCxInDeck = me.deck.filter(c => getCardDef(c.cardId).type === 'Climax').length;
  const myRatio = me.deck.length > 0 ? myCxInDeck / me.deck.length : 0;
  score += myRatio * 65;

  // Stage presence & positioning
  for (let i = 0; i < 5; i++) {
    const slot = i as StageSlotIndex;
    const mySt = me.stage[slot];
    if (mySt) {
      const def = getCardDef(mySt.card.cardId);
      const pwr = effectivePower(state, seat, slot);
      const support = isAssistOrSupport(mySt.card.cardId);
      if (mySt.pose === 'REVERSE') {
        score += 4;
      } else {
        score += 22 + def.level * 12 + pwr / 350;
        if (slot <= 2 && !support) score += 16;
        if (slot >= 3 && support) score += 24;
        if (slot >= 3 && !support && def.power >= 4500) score -= 14;
        if (slot <= 2 && support && def.power <= 1500) score -= 14;
      }
    }
    const oppSt = opp.stage[slot];
    if (oppSt && oppSt.pose !== 'REVERSE') {
      const def = getCardDef(oppSt.card.cardId);
      const pwr = effectivePower(state, opponent(seat), slot);
      score -= 20 + def.level * 10 + pwr / 400;
    }
  }

  // Climax in area bonus during active turn
  if (me.climax && state.activeSeat === seat) {
    score += 32;
  }

  // Memory compression
  score += me.memory.length * 8;

  return score;
}

function choosePendingAction(state: GameState, seat: Seat, difficulty: Difficulty, rng: () => number): GameAction {
  const pend = state.pending!;
  const me = state.players[seat];
  const actions = legalActions(state, seat);

  if (difficulty === 'easy' && rng() < 0.35) {
    return actions[Math.floor(rng() * actions.length)];
  }

  if (pend.kind === 'MULLIGAN') {
    // Keep Level 0 characters and at most 1 Level 1 / Climax; mulligan Level 2/3s & extra Climaxes
    const toDump: string[] = [];
    let keptCx = 0;
    for (const c of me.hand) {
      const d = getCardDef(c.cardId);
      if (d.type === 'Climax') {
        if (keptCx >= 1) toDump.push(c.uid);
        else keptCx++;
      } else if (d.level >= 2 || d.type === 'Event') {
        toDump.push(c.uid);
      }
    }
    return { type: 'SUBMIT_PENDING', seat, choiceIds: toDump };
  }

  if (pend.kind === 'LEVEL_UP') {
    // Prefer a color we don't have in Level yet, then highest printed level (for Experience!)
    const levelColors = new Set(me.level.map(c => getCardDef(c.cardId).color));
    let best = pend.candidates[0];
    let bestSc = -999;
    for (const cand of pend.candidates) {
      const d = getCardDef(cand.cardId!);
      let sc = d.level * 10;
      if (!levelColors.has(d.color)) sc += 30;
      if (d.type === 'Climax') sc -= 15;
      if (sc > bestSc) {
        bestSc = sc;
        best = cand;
      }
    }
    return { type: 'SUBMIT_PENDING', seat, choiceIds: [best.id] };
  }

  if (pend.kind === 'COUNTER_WINDOW' && state.combat) {
    const oppSlot = opposingCenterSlot(state.combat.attackerSlot);
    const atkP = effectivePower(state, state.combat.attackerSeat, state.combat.attackerSlot);
    const defP = effectivePower(state, seat, oppSlot);
    // Only play Backup if we are losing or tied AND the Backup flips the battle in our favor!
    if (defP <= atkP) {
      let bestBackup: string | null = null;
      let bestCost = 99;
      for (const cand of pend.candidates) {
        if (cand.id === 'pass-counter' || !cand.cardId) continue;
        const bk = getCardDef(cand.cardId).isBackup;
        if (bk && defP + bk.power > atkP && bk.cost < bestCost) {
          bestCost = bk.cost;
          bestBackup = cand.id;
        }
      }
      if (bestBackup) return { type: 'SUBMIT_PENDING', seat, choiceIds: [bestBackup] };
    }
    return { type: 'SUBMIT_PENDING', seat, choiceIds: ['pass-counter'] };
  }

  if (pend.kind === 'ENCORE_WINDOW') {
    // Use Character Encore on Lv 1+ beatsticks if hand >= 4; Rule Encore only on Lv 3 with >= 6 stock
    const charOpt = pend.candidates.find(c => c.id === 'encore-discard');
    const stockOpt = pend.candidates.find(c => c.id === 'encore-stock');
    const cardDef = pend.candidates[0]?.cardId ? getCardDef(pend.candidates[0].cardId) : null;
    if (charOpt && me.hand.length >= 4 && (cardDef?.level ?? 0) >= 1) {
      return { type: 'SUBMIT_PENDING', seat, choiceIds: ['encore-discard'] };
    }
    if (stockOpt && me.stock.length >= 6 && (cardDef?.level ?? 0) >= 3) {
      return { type: 'SUBMIT_PENDING', seat, choiceIds: ['encore-stock'] };
    }
    return { type: 'SUBMIT_PENDING', seat, choiceIds: ['send-wr'] };
  }

  if (pend.kind === 'HAND_DISCARD') {
    // Discard least-useful cards (excess Climaxes, high-level cards if Level 0, low-power Lv0s if Level 2+)
    const lvl = playerLevel(me);
    const scored = pend.candidates
      .map(c => {
        const d = getCardDef(c.cardId!);
        let keepVal = 50;
        if (d.type === 'Climax') keepVal = 25;
        else if (d.level > lvl + 1) keepVal = 18;
        else if (d.level === 0 && lvl >= 2) keepVal = 15;
        else if (d.level === lvl || d.level === lvl + 1) keepVal = 65 + d.power / 500;
        return { id: c.id, keepVal };
      })
      .sort((a, b) => a.keepVal - b.keepVal);
    return { type: 'SUBMIT_PENDING', seat, choiceIds: scored.slice(0, pend.min).map(x => x.id) };
  }

  if (pend.kind === 'CHOOSE_CARD') {
    const lvl = playerLevel(me);
    const scored = pend.candidates
      .map(c => {
        const d = getCardDef(c.cardId!);
        let val = 30;
        if (d.type === 'Character') {
          if (d.level === lvl || d.level === lvl + 1) val += 40;
          if (d.climaxComboName) val += 18;
          val += d.power / 400;
        } else if (d.type === 'Climax') {
          val += 35;
        }
        return { id: c.id, val };
      })
      .sort((a, b) => b.val - a.val);
    const pickCount = Math.min(pend.max, scored.length);
    return { type: 'SUBMIT_PENDING', seat, choiceIds: scored.slice(0, pickCount).map(x => x.id) };
  }

  // Evaluate candidate outcomes for YES_NO / CHOOSE_STAGE_CHAR / etc.
  let bestAct = actions[0];
  let bestVal = -Infinity;
  for (const a of actions) {
    const res = apply(state, a);
    if (!res.ok) continue;
    let v = evaluateState(res.state, seat);
    // Slightly prefer activating beneficial effects over passing when scores are close
    if (a.type === 'SUBMIT_PENDING' && a.choiceIds[0] === 'yes') v += 8;
    if (v > bestVal) {
      bestVal = v;
      bestAct = a;
    }
  }
  return bestAct;
}

function scoreAction(state: GameState, seat: Seat, action: GameAction, difficulty: Difficulty): number {
  const me = state.players[seat];
  const opp = state.players[opponent(seat)];

  // Never waste turns swapping stage slots unless it fixes support-in-front / attacker-in-back
  if (action.type === 'MOVE_STAGE') {
    const fromSt = me.stage[action.fromSlot];
    const toSt = me.stage[action.toSlot];
    if (!fromSt && !toSt) return -9999;
    const fromCenter = action.fromSlot <= 2;
    const toCenter = action.toSlot <= 2;
    if (fromCenter === toCenter) return -500;
    const fromSup = fromSt ? isAssistOrSupport(fromSt.card.cardId) : false;
    const toSup = toSt ? isAssistOrSupport(toSt.card.cardId) : false;
    // Good swap: moving a support from Center to Back, or a beater from Back to Center
    if (fromCenter && fromSup && (!toSt || !toSup)) return 24;
    if (!fromCenter && !fromSup && (!toSt || toSup)) return 24;
    return -500;
  }

  // Clocking heuristics
  if (action.type === 'CLOCK_CARD') {
    const myLvl = playerLevel(me);
    if (myLvl >= 3 && me.clock.length >= 4) return -400; // Never risk dying to Clock!
    if (myLvl >= 3 && me.hand.length >= 5) return -180;
    const card = me.hand.find(c => c.uid === action.cardUid);
    if (!card) return -999;
    const def = getCardDef(card.cardId);
    let sc = 45;
    if (!hasColorInClockOrLevel(me, def.color)) sc += 32; // Color fixing!
    if (def.type === 'Climax') sc -= 40; // Avoid clocking Climax unless necessary
    if (def.level > myLvl + 1) sc += 18;
    if (me.hand.length <= 4) sc += 28;
    return sc;
  }
  if (action.type === 'SKIP_CLOCK') {
    const myLvl = playerLevel(me);
    if (myLvl >= 3 && me.clock.length >= 4) return 150;
    if (myLvl >= 3 && me.hand.length >= 5) return 60;
    return 5;
  }

  // Simulate action!
  const res = apply(state, action);
  if (!res.ok) return -99999;
  let score = evaluateState(res.state, seat);

  // Domain priors for crisp Weiß Schwarz tempo
  if (action.type === 'PLAY_CHARACTER') {
    const prevSlot = me.stage[action.slot];
    const card = me.hand.find(c => c.uid === action.cardUid);
    const def = card ? getCardDef(card.cardId) : null;
    if (prevSlot) {
      const prevDef = getCardDef(prevSlot.card.cardId);
      // Penalize wasteful lateral overplays!
      if (def && def.level <= prevDef.level && def.power <= prevDef.power + 1000) {
        score -= 110;
      } else {
        score -= 22; // Mild cost for replacing an existing board piece
      }
    } else {
      score += 38; // Filling empty stage slots is huge in WS!
    }
    if (def) {
      const sup = isAssistOrSupport(def.id);
      if (action.slot >= 3 && sup) score += 28;
      if (action.slot <= 2 && !sup) score += 24;
      if (action.slot <= 2 && sup && me.stage.slice(3).some(s => s === null)) score -= 30;
    }
  }

  if (action.type === 'PLAY_CLIMAX') {
    const standingFront = me.stage.slice(0, 3).filter(s => s && s.pose === 'STAND').length;
    const card = me.hand.find(c => c.uid === action.cardUid);
    const cxName = card ? getCardDef(card.cardId).name : '';
    const hasCombo = me.stage.some(s => s && getCardDef(s.card.cardId).climaxComboName === cxName);
    if (hasCombo && standingFront >= 1) score += 85;
    else if (standingFront >= 2) score += 48;
    else if (standingFront === 0) score -= 90;
  }

  if (action.type === 'DECLARE_ATTACK') {
    const st = me.stage[action.slot];
    const oppIdx = opposingCenterSlot(action.slot);
    const oppSt = opp.stage[oppIdx];
    const atkP = effectivePower(state, seat, action.slot);
    const defP = oppSt ? effectivePower(state, opponent(seat), oppIdx) : 0;
    const soul = effectiveSoul(state, seat, action.slot, action.attackType);
    const def = st ? getCardDef(st.card.cardId) : null;

    score += 75 + soul * 24;
    if (action.attackType === 'DIRECT') {
      score += 42;
    } else if (action.attackType === 'FRONTAL') {
      if (atkP > defP) score += 38;
      else if (atkP === defP) score += 8;
      else score -= 18;
    } else if (action.attackType === 'SIDE') {
      if (soul <= 0) score -= 90;
      else if (atkP < defP) score += 22; // Smart side attack when losing power!
      else score -= 24;
    }
    // Prefer attacking with CXCOMBO character first
    if (def?.climaxComboName && me.climax && getCardDef(me.climax.cardId).name === def.climaxComboName) {
      score += 20;
    }
  }

  if (action.type === 'END_ATTACK_PHASE') {
    const canStillAttack = legalActions(state, seat).some(a => a.type === 'DECLARE_ATTACK');
    if (canStillAttack) score -= 240; // Never leave free attacks on the table!
  }

  if (action.type === 'ADVANCE_PHASE') {
    score -= 2; // Slight tie-breaker to finish useful Main Phase plays first
  }

  if (action.type === 'USE_ACT') {
    if (me.deck.length <= 4) score -= 60; // Avoid reckless self-refresh at low deck
    else score += 16;
  }

  // Hard AI 2-ply lookahead on key Main/Attack decisions
  if (difficulty === 'hard' && res.state.winner === null && !res.state.pending && res.state.activeSeat === seat) {
    const nextActs = legalActions(res.state, seat)
      .filter(a => a.type !== 'MOVE_STAGE')
      .slice(0, 6);
    let bestFollow = score;
    for (const na of nextActs) {
      const r2 = apply(res.state, na);
      if (r2.ok) {
        const v2 = evaluateState(r2.state, seat);
        if (v2 > bestFollow) bestFollow = v2;
      }
    }
    score = score * 0.65 + bestFollow * 0.35;
  }

  return score;
}

export function chooseAiAction(
  state: GameState,
  seat: Seat,
  difficulty: Difficulty = 'normal',
  seedOffset = 0
): GameAction | null {
  const actions = legalActions(state, seat);
  if (actions.length === 0) return null;
  if (actions.length === 1) return actions[0];

  // Deterministic lightweight RNG from state
  let s = (state.rng ^ (state.actionCount * 2654435761) ^ seedOffset) | 0;
  const rng = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  if (state.pending) {
    return choosePendingAction(state, seat, difficulty, rng);
  }

  // Easy AI plays slightly suboptimally so beginners can learn & win
  if (difficulty === 'easy') {
    const nonSwap = actions.filter(a => a.type !== 'MOVE_STAGE');
    const pool = nonSwap.length > 0 ? nonSwap : actions;
    if (rng() < 0.35) {
      return pool[Math.floor(rng() * pool.length)];
    }
    const scored = pool.map(a => ({ a, sc: scoreAction(state, seat, a, 'easy') + (rng() - 0.5) * 90 }));
    scored.sort((x, y) => y.sc - x.sc);
    return scored[0].a;
  }

  // Normal & Hard AI
  let best = actions[0];
  let bestSc = -Infinity;
  for (const a of actions) {
    const sc = scoreAction(state, seat, a, difficulty) + (difficulty === 'normal' ? (rng() - 0.5) * 4 : 0);
    if (sc > bestSc) {
      bestSc = sc;
      best = a;
    }
  }
  return best;
}
