import { getCardDef } from '../data/index';
import type {
  AbilityCost,
  AttackType,
  CardDef,
  ConditionSpec,
  GameAction,
  GameState,
  PlayerState,
  Seat,
  StageSlotIndex,
  WsColor,
} from './types';

export function opponent(seat: Seat): Seat {
  return seat === 0 ? 1 : 0;
}

export function opposingCenterSlot(slot: StageSlotIndex): StageSlotIndex {
  return (2 - slot) as StageSlotIndex;
}

export function playerLevel(p: PlayerState): number {
  return p.level.length;
}

export function playerExperience(p: PlayerState): number {
  let sum = 0;
  for (const c of p.level) {
    sum += getCardDef(c.cardId).level;
  }
  return sum;
}

export function stageCharCount(p: PlayerState): number {
  let n = 0;
  for (const s of p.stage) if (s) n++;
  return n;
}

export function backStageCharCount(p: PlayerState, excludeSlot?: number): number {
  let n = 0;
  for (let i = 3; i <= 4; i++) {
    if (i !== excludeSlot && p.stage[i]) n++;
  }
  return n;
}

export function hasColorInClockOrLevel(p: PlayerState, color: WsColor): boolean {
  for (const c of p.level) if (getCardDef(c.cardId).color === color) return true;
  for (const c of p.clock) if (getCardDef(c.cardId).color === color) return true;
  return false;
}

export function countClimaxInWR(p: PlayerState): number {
  let n = 0;
  for (const c of p.waitingRoom) if (getCardDef(c.cardId).type === 'Climax') n++;
  return n;
}

export function evalCondition(
  state: GameState,
  seat: Seat,
  slotIndex: number | null,
  cond?: ConditionSpec
): boolean {
  if (!cond || cond.kind === 'always') return true;
  const p = state.players[seat];
  const opp = state.players[opponent(seat)];
  switch (cond.kind) {
    case 'yourTurn':
      return state.activeSeat === seat;
    case 'oppTurn':
      return state.activeSeat !== seat;
    case 'inCenterStage':
      return slotIndex !== null && slotIndex >= 0 && slotIndex <= 2;
    case 'inMiddleCenter':
      return slotIndex === 1;
    case 'otherCharsAtLeast': {
      const total = stageCharCount(p);
      const selfPresent = slotIndex !== null && p.stage[slotIndex] !== null ? 1 : 0;
      return total - selfPresent >= cond.count;
    }
    case 'charsAtLeast':
      return stageCharCount(p) >= cond.count;
    case 'climaxInArea':
      if (!p.climax) return false;
      if (cond.name) return getCardDef(p.climax.cardId).name === cond.name;
      return true;
    case 'wrClimaxAtMost':
      return countClimaxInWR(p) <= cond.count;
    case 'handAtLeast':
      return p.hand.length >= cond.count;
    case 'handAtMost':
      return p.hand.length <= cond.count;
    case 'stockAtMost':
      return p.stock.length <= cond.count;
    case 'stockAtLeast':
      return p.stock.length >= cond.count;
    case 'memoryAtLeast':
      return p.memory.length >= cond.count;
    case 'experienceAtLeast':
      return playerExperience(p) >= cond.totalLevel;
    case 'levelAtLeast':
      return playerLevel(p) >= cond.level;
    case 'oppLevelAtLeast':
      return playerLevel(opp) >= cond.level;
  }
}

export function effectiveLevelInHand(state: GameState, seat: Seat, def: CardDef): number {
  let lvl = def.level;
  for (const c of def.cont || []) {
    if (c.kind === 'earlyPlay' && evalCondition(state, seat, null, c.cond)) {
      lvl = Math.max(0, lvl - c.levelReduction);
    }
  }
  return lvl;
}

export function backSlotsAssisting(centerSlot: number): number[] {
  if (centerSlot === 0) return [3];
  if (centerSlot === 1) return [3, 4];
  if (centerSlot === 2) return [4];
  return [];
}

export function rawEffectivePower(state: GameState, seat: Seat, slot: StageSlotIndex): number {
  const p = state.players[seat];
  const opp = state.players[opponent(seat)];
  const st = p.stage[slot];
  if (!st) return 0;
  const def = getCardDef(st.card.cardId);
  let power = def.power;

  const otherChars = Math.max(0, stageCharCount(p) - 1);
  const backChars = backStageCharCount(p, slot);
  const oppChars = stageCharCount(opp);

  // Own CONT abilities
  for (const c of def.cont || []) {
    if (c.kind === 'selfPower' && evalCondition(state, seat, slot, c.cond)) {
      power += c.amount;
      if (c.perOtherChar) power += c.perOtherChar * otherChars;
      if (c.perBackStage) power += c.perBackStage * backChars;
      if (c.perOppChar) power += c.perOppChar * oppChars;
    }
  }

  // Global power buffs from other stage characters
  for (let i = 0; i < 5; i++) {
    const other = p.stage[i];
    if (!other) continue;
    const oDef = getCardDef(other.card.cardId);
    for (const c of oDef.cont || []) {
      if (c.kind === 'globalPower' && evalCondition(state, seat, i, c.cond)) {
        if (i === slot && !c.includeSelf) continue;
        if (c.onlyMiddleCenter && slot !== 1) continue;
        power += c.amount;
      }
    }
  }

  // Back Stage Assist (only applies to Center Stage 0, 1, 2)
  if (slot <= 2) {
    for (const bIdx of backSlotsAssisting(slot)) {
      const bSlot = p.stage[bIdx];
      if (!bSlot) continue;
      const bDef = getCardDef(bSlot.card.cardId);
      for (const c of bDef.cont || []) {
        if (c.kind === 'assistPower' && evalCondition(state, seat, bIdx, c.cond)) {
          if (c.onlyLevel3 && def.level < 3) continue;
          power += c.amount;
        } else if (c.kind === 'assistLevel' && evalCondition(state, seat, bIdx, c.cond)) {
          power += c.perLevel * def.level;
        }
      }
    }
  }

  // Climax aura
  if (p.climax) {
    const cxDef = getCardDef(p.climax.cardId);
    for (const c of cxDef.cont || []) {
      if (c.kind === 'cxAura') power += c.power;
    }
  }

  power += st.tempPower + st.tempPowerOppTurn;
  return power;
}

export function effectivePower(state: GameState, seat: Seat, slot: StageSlotIndex): number {
  return Math.max(0, rawEffectivePower(state, seat, slot));
}

export function effectiveSoul(
  state: GameState,
  seat: Seat,
  slot: StageSlotIndex,
  attackType?: AttackType
): number {
  const p = state.players[seat];
  const opp = state.players[opponent(seat)];
  const st = p.stage[slot];
  if (!st) return 0;
  const def = getCardDef(st.card.cardId);
  let soul = def.soul;

  for (const c of def.cont || []) {
    if (c.kind === 'selfSoul' && evalCondition(state, seat, slot, c.cond)) {
      soul += c.amount;
    }
  }

  if (p.climax) {
    const cxDef = getCardDef(p.climax.cardId);
    for (const c of cxDef.cont || []) {
      if (c.kind === 'cxAura') soul += c.soul;
    }
  }

  soul += st.tempSoul;

  if (attackType === 'DIRECT') {
    soul += 1;
  } else if (attackType === 'SIDE' && slot <= 2) {
    // Use locked sideAttackPenalty if currently in this combat (WS CR 7.2.1.5.2)
    if (state.combat && state.combat.attackerSeat === seat && state.combat.attackerSlot === slot && state.combat.attackType === 'SIDE') {
      soul -= state.combat.sideAttackPenalty;
    } else {
      const oppSlot = opp.stage[opposingCenterSlot(slot)];
      if (oppSlot) {
        const oppDef = getCardDef(oppSlot.card.cardId);
        soul -= oppDef.level;
      }
    }
  }

  return Math.max(0, soul);
}

export function handLimit(state: GameState, seat: Seat): number {
  const p = state.players[seat];
  let limit = 7;
  for (const st of p.stage) {
    if (!st) continue;
    const def = getCardDef(st.card.cardId);
    for (const c of def.cont || []) {
      if (c.kind === 'handLimitBonus') limit += c.amount;
    }
  }
  return limit;
}

export function canPayCost(
  state: GameState,
  seat: Seat,
  sourceSlot: number | null,
  cost?: AbilityCost
): { ok: boolean; reason?: string } {
  if (!cost) return { ok: true };
  const p = state.players[seat];
  if (cost.stock && p.stock.length < cost.stock) {
    return { ok: false, reason: `Needs ${cost.stock} Stock (have ${p.stock.length}).` };
  }
  if (cost.discard && p.hand.length < cost.discard) {
    return { ok: false, reason: `Needs ${cost.discard} card(s) in hand to discard.` };
  }
  if (cost.discardChar) {
    const chars = p.hand.filter(c => getCardDef(c.cardId).type === 'Character').length;
    if (chars < cost.discardChar) return { ok: false, reason: `Needs ${cost.discardChar} Character(s) in hand.` };
  }
  if (cost.discardClimax) {
    const cxs = p.hand.filter(c => getCardDef(c.cardId).type === 'Climax').length;
    if (cxs < cost.discardClimax) return { ok: false, reason: `Needs a Climax in hand.` };
  }
  if (cost.clockTop && p.deck.length + p.waitingRoom.length < cost.clockTop) {
    return { ok: false, reason: 'Not enough cards in deck to Clock.' };
  }
  if (cost.clockHand && p.hand.length < cost.clockHand) {
    return { ok: false, reason: 'Needs a card in hand to Clock.' };
  }
  if (cost.restSelf) {
    if (sourceSlot === null || !p.stage[sourceSlot] || p.stage[sourceSlot]!.pose !== 'STAND') {
      return { ok: false, reason: 'Character must be STAND to Rest.' };
    }
  }
  if (cost.restChars) {
    const standing = p.stage.filter(s => s && s.pose === 'STAND').length;
    if (standing < cost.restChars) {
      return { ok: false, reason: `Needs ${cost.restChars} STAND characters to Rest.` };
    }
  }
  if (cost.sacOtherStageToWR) {
    const others = p.stage.filter((s, idx) => s && idx !== sourceSlot).length;
    if (others < 1) return { ok: false, reason: 'Needs another character on stage.' };
  }
  if (cost.cxToWR && !p.climax) {
    return { ok: false, reason: 'Needs a Climax in Climax Area.' };
  }
  return { ok: true };
}

export function canPlayCharacter(
  state: GameState,
  seat: Seat,
  cardUid: string,
  slot: StageSlotIndex
): { ok: boolean; reason?: string; isOverplay?: boolean } {
  if (state.winner !== null) return { ok: false, reason: 'Match has ended.' };
  if (state.pending) return { ok: false, reason: 'Resolve current prompt first.' };
  if (state.activeSeat !== seat || state.phase !== 'MAIN') {
    return { ok: false, reason: 'Characters can only be played during your Main Phase.' };
  }
  const p = state.players[seat];
  const card = p.hand.find(c => c.uid === cardUid);
  if (!card) return { ok: false, reason: 'Card is not in your hand.' };
  const def = getCardDef(card.cardId);
  if (def.type !== 'Character') return { ok: false, reason: 'Only Character cards can be placed on Stage.' };

  const effLvl = effectiveLevelInHand(state, seat, def);
  if (effLvl > playerLevel(p)) {
    return { ok: false, reason: `Requires Level ${effLvl} (you are Level ${playerLevel(p)}).` };
  }
  if (def.level >= 1 && !hasColorInClockOrLevel(p, def.color)) {
    return { ok: false, reason: `Requires ${def.color} in your Clock or Level zone.` };
  }
  if (p.stock.length < def.cost) {
    return { ok: false, reason: `Requires ${def.cost} Stock (you have ${p.stock.length}).` };
  }
  return { ok: true, isOverplay: p.stage[slot] !== null };
}

export function canPlayEvent(
  state: GameState,
  seat: Seat,
  cardUid: string
): { ok: boolean; reason?: string } {
  if (state.winner !== null) return { ok: false, reason: 'Match has ended.' };
  if (state.pending) return { ok: false, reason: 'Resolve current prompt first.' };
  if (state.activeSeat !== seat || state.phase !== 'MAIN') {
    return { ok: false, reason: 'Events can only be played during your Main Phase.' };
  }
  const p = state.players[seat];
  const card = p.hand.find(c => c.uid === cardUid);
  if (!card) return { ok: false, reason: 'Card is not in your hand.' };
  const def = getCardDef(card.cardId);
  if (def.type !== 'Event') return { ok: false, reason: 'Not an Event card.' };

  if (def.level > playerLevel(p)) {
    return { ok: false, reason: `Requires Level ${def.level} (you are Level ${playerLevel(p)}).` };
  }
  if (!hasColorInClockOrLevel(p, def.color)) {
    return { ok: false, reason: `Requires ${def.color} in your Clock or Level zone.` };
  }
  if (p.stock.length < def.cost) {
    return { ok: false, reason: `Requires ${def.cost} Stock (you have ${p.stock.length}).` };
  }
  return { ok: true };
}

export function canPlayClimax(
  state: GameState,
  seat: Seat,
  cardUid: string
): { ok: boolean; reason?: string } {
  if (state.winner !== null) return { ok: false, reason: 'Match has ended.' };
  if (state.pending) return { ok: false, reason: 'Resolve current prompt first.' };
  if (state.activeSeat !== seat || state.phase !== 'CLIMAX') {
    return { ok: false, reason: 'Climaxes can only be played during your Climax Phase.' };
  }
  const p = state.players[seat];
  if (p.climax) return { ok: false, reason: 'A Climax is already in your Climax Area.' };
  const card = p.hand.find(c => c.uid === cardUid);
  if (!card) return { ok: false, reason: 'Card is not in your hand.' };
  const def = getCardDef(card.cardId);
  if (def.type !== 'Climax') return { ok: false, reason: 'Not a Climax card.' };
  if (!hasColorInClockOrLevel(p, def.color)) {
    return { ok: false, reason: `Requires ${def.color} in your Clock or Level zone.` };
  }
  return { ok: true };
}

export function canUseAct(
  state: GameState,
  seat: Seat,
  slot: StageSlotIndex,
  actIndex: number
): { ok: boolean; reason?: string } {
  if (state.winner !== null) return { ok: false, reason: 'Match has ended.' };
  if (state.pending) return { ok: false, reason: 'Resolve current prompt first.' };
  if (state.activeSeat !== seat || state.phase !== 'MAIN') {
    return { ok: false, reason: 'ACT abilities can only be used in your Main Phase.' };
  }
  const p = state.players[seat];
  const st = p.stage[slot];
  if (!st) return { ok: false, reason: 'No character in that slot.' };
  const def = getCardDef(st.card.cardId);
  const act = (def.act || [])[actIndex];
  if (!act || act.kind === 'backup') return { ok: false, reason: 'Not an active Main Phase ACT ability.' };
  return canPayCost(state, seat, slot, act.cost);
}

export function canUseBackup(
  state: GameState,
  defenderSeat: Seat,
  cardUid: string
): { ok: boolean; reason?: string } {
  const combat = state.combat;
  if (!combat || combat.defenderSeat !== defenderSeat || combat.attackType !== 'FRONTAL') {
    return { ok: false, reason: 'Backup can only be used during a Frontal Attack Counter Step.' };
  }
  if (combat.backupUsed) return { ok: false, reason: 'Only 1 Backup can be played per battle.' };
  const atkSlot = state.players[combat.attackerSeat].stage[combat.attackerSlot];
  if (atkSlot?.noBackupThisBattle) {
    return { ok: false, reason: 'Opponent ability prevents playing Backup during this battle.' };
  }
  const p = state.players[defenderSeat];
  const card = p.hand.find(c => c.uid === cardUid);
  if (!card) return { ok: false, reason: 'Card not in hand.' };
  const def = getCardDef(card.cardId);
  if (!def.isBackup) return { ok: false, reason: 'Card does not have Backup.' };
  if (def.isBackup.level > playerLevel(p)) {
    return { ok: false, reason: `Backup requires Level ${def.isBackup.level}.` };
  }
  // Official WS rule: Backup does NOT require color matching (only Level + Stock cost!)
  if (p.stock.length < def.isBackup.cost) {
    return { ok: false, reason: `Backup requires ${def.isBackup.cost} Stock.` };
  }
  return { ok: true };
}

export function canDeclareAttack(
  state: GameState,
  seat: Seat,
  slot: StageSlotIndex,
  attackType: AttackType
): { ok: boolean; reason?: string } {
  if (state.winner !== null) return { ok: false, reason: 'Match has ended.' };
  if (state.pending) return { ok: false, reason: 'Resolve current prompt first.' };
  if (state.activeSeat !== seat || state.phase !== 'ATTACK_DECLARE') {
    return { ok: false, reason: 'Can only declare attacks during Attack Phase.' };
  }
  if (slot > 2) return { ok: false, reason: 'Only Center Stage characters can attack.' };
  const p = state.players[seat];
  if (state.turn === 1 && p.attacksDeclaredThisTurn >= 1) {
    return { ok: false, reason: 'First player may only attack once on Turn 1.' };
  }
  const st = p.stage[slot];
  if (!st) return { ok: false, reason: 'No character in that Center Stage slot.' };
  if (st.pose !== 'STAND') return { ok: false, reason: 'Character must be STAND to attack.' };
  if (st.attackedThisTurn) return { ok: false, reason: 'Character already attacked this turn.' };

  const opp = state.players[opponent(seat)];
  const facing = opp.stage[opposingCenterSlot(slot)];
  if (attackType === 'DIRECT') {
    if (facing) return { ok: false, reason: 'Cannot Direct Attack when an opposing character is present.' };
    return { ok: true };
  }
  if (!facing) {
    return { ok: false, reason: 'Must declare Direct Attack when the opposing slot is empty.' };
  }
  if (attackType === 'SIDE') {
    const def = getCardDef(st.card.cardId);
    if ((def.cont || []).some(c => c.kind === 'cannotSideAttack')) {
      return { ok: false, reason: `${def.name} cannot Side Attack.` };
    }
  }
  return { ok: true };
}

export function getEncoreOptions(state: GameState, seat: Seat, slot: StageSlotIndex): Array<{ id: string; label: string; kind: 'rule' | 'char' | 'clock' }> {
  const p = state.players[seat];
  const st = p.stage[slot];
  if (!st) return [];
  const def = getCardDef(st.card.cardId);
  const opts: Array<{ id: string; label: string; kind: 'rule' | 'char' | 'clock' }> = [];
  if (p.stock.length >= 3) {
    opts.push({ id: 'encore-stock', label: 'Rule Encore (Pay 3 Stock)', kind: 'rule' });
  }
  for (const c of def.cont || []) {
    if (c.kind === 'charEncore' && c.discardChar && evalCondition(state, seat, slot, c.cond)) {
      if (p.hand.some(h => getCardDef(h.cardId).type === 'Character')) {
        opts.push({ id: 'encore-discard', label: 'Character Encore (Discard 1 Character)', kind: 'char' });
      }
    }
  }
  return opts;
}

export function legalActions(state: GameState, seat: Seat): GameAction[] {
  if (state.winner !== null) return [];
  if (state.pending) {
    if (state.pending.seat !== seat) return [];
    const actions: GameAction[] = [];
    const { min, max, candidates, kind } = state.pending;
    if (kind === 'YES_NO' || kind === 'CHOOSE_MODE' || kind === 'COUNTER_WINDOW' || kind === 'ENCORE_WINDOW' || kind === 'OVERPLAY_CONFIRM') {
      for (const c of candidates) {
        actions.push({ type: 'SUBMIT_PENDING', seat, choiceIds: [c.id] });
      }
      return actions;
    }
    if (min === 0) {
      actions.push({ type: 'SUBMIT_PENDING', seat, choiceIds: [] });
    }
    if (max === 1) {
      for (const c of candidates) {
        actions.push({ type: 'SUBMIT_PENDING', seat, choiceIds: [c.id] });
      }
    } else {
      // Single-pick & multi-pick representative actions for AI / fuzzing
      const count = Math.max(min, Math.min(max, candidates.length));
      if (count > 0 && min === max) {
        actions.push({ type: 'SUBMIT_PENDING', seat, choiceIds: candidates.slice(0, count).map(c => c.id) });
        if (candidates.length > count) {
          actions.push({ type: 'SUBMIT_PENDING', seat, choiceIds: candidates.slice(candidates.length - count).map(c => c.id) });
        }
      } else {
        for (const c of candidates) {
          actions.push({ type: 'SUBMIT_PENDING', seat, choiceIds: [c.id] });
        }
        if (candidates.length >= 2 && max >= 2) {
          actions.push({ type: 'SUBMIT_PENDING', seat, choiceIds: candidates.slice(0, Math.min(max, candidates.length)).map(c => c.id) });
        }
      }
    }
    return actions;
  }

  if (state.activeSeat !== seat) return [];
  const p = state.players[seat];
  const actions: GameAction[] = [];

  if (state.phase === 'CLOCK') {
    actions.push({ type: 'SKIP_CLOCK', seat });
    for (const c of p.hand) {
      actions.push({ type: 'CLOCK_CARD', seat, cardUid: c.uid });
    }
    return actions;
  }

  if (state.phase === 'MAIN') {
    actions.push({ type: 'ADVANCE_PHASE', seat });
    for (const c of p.hand) {
      const def = getCardDef(c.cardId);
      if (def.type === 'Character') {
        for (let s = 0; s < 5; s++) {
          const chk = canPlayCharacter(state, seat, c.uid, s as StageSlotIndex);
          if (chk.ok) {
            actions.push({ type: 'PLAY_CHARACTER', seat, cardUid: c.uid, slot: s as StageSlotIndex, confirmOverplay: true });
          }
        }
      } else if (def.type === 'Event') {
        if (canPlayEvent(state, seat, c.uid).ok) {
          actions.push({ type: 'PLAY_EVENT', seat, cardUid: c.uid });
        }
      }
    }
    for (let s = 0; s < 5; s++) {
      const st = p.stage[s];
      if (!st) continue;
      const def = getCardDef(st.card.cardId);
      for (let i = 0; i < (def.act || []).length; i++) {
        if (canUseAct(state, seat, s as StageSlotIndex, i).ok) {
          actions.push({ type: 'USE_ACT', seat, slot: s as StageSlotIndex, actIndex: i });
        }
      }
    }
    // Stage swaps (include moves from higher slots into empty lower slots!)
    for (let from = 0; from < 5; from++) {
      for (let to = from + 1; to < 5; to++) {
        if (p.stage[from] || p.stage[to]) {
          actions.push({ type: 'MOVE_STAGE', seat, fromSlot: from as StageSlotIndex, toSlot: to as StageSlotIndex });
        }
      }
    }
    return actions;
  }

  if (state.phase === 'CLIMAX') {
    actions.push({ type: 'SKIP_CLIMAX', seat });
    for (const c of p.hand) {
      if (canPlayClimax(state, seat, c.uid).ok) {
        actions.push({ type: 'PLAY_CLIMAX', seat, cardUid: c.uid });
      }
    }
    return actions;
  }

  if (state.phase === 'ATTACK_DECLARE') {
    actions.push({ type: 'END_ATTACK_PHASE', seat });
    for (let s = 0; s < 3; s++) {
      const slot = s as StageSlotIndex;
      for (const atkType of ['DIRECT', 'FRONTAL', 'SIDE'] as AttackType[]) {
        if (canDeclareAttack(state, seat, slot, atkType).ok) {
          actions.push({ type: 'DECLARE_ATTACK', seat, slot, attackType: atkType });
        }
      }
    }
    return actions;
  }

  return actions;
}
