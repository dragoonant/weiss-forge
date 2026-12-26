import { getCardDef } from '../data/index';
import { shuffleInPlace } from './rng';
import {
  canPayCost,
  evalCondition,
  opponent,
  opposingCenterSlot,
  playerLevel,
  rawEffectivePower,
  stageCharCount,
} from './query';
import type {
  AbilityCost,
  AutoAbility,
  AutoTrigger,
  CardInstance,
  EffectStep,
  GameState,
  LogEntry,
  LogEventKind,
  PendingCandidate,
  Seat,
  StageSlot,
  StageSlotIndex,
} from './types';

export function pushLog(
  state: GameState,
  seat: Seat,
  kind: LogEventKind,
  text: string,
  extra?: Partial<Omit<LogEntry, 'seq' | 'turn' | 'seat' | 'kind' | 'text'>>
): void {
  state.log.push({
    seq: state.log.length + 1,
    turn: state.turn,
    seat,
    kind,
    text,
    ...extra,
  });
}

export function mintUid(state: GameState): string {
  state.nextUid += 1;
  return `c${state.nextUid}`;
}

/**
 * Mints fresh UIDs when cards move from public zones back into hidden zones (hand / deck)
 * so historical log UIDs cannot leak hidden card identities (KB hidden-info invariant).
 */
export function refreshHiddenUids(state: GameState, cards: CardInstance[]): void {
  for (const c of cards) {
    c.uid = mintUid(state);
  }
}

export function makeStageSlot(card: CardInstance, pose: 'STAND' | 'REST' = 'STAND'): StageSlot {
  return {
    card,
    pose,
    tempPower: 0,
    tempSoul: 0,
    tempPowerOppTurn: 0,
    attackedThisTurn: false,
    enteredThisTurn: true,
    usedOncePerTurnIds: [],
  };
}

export function setWinner(state: GameState, winner: Seat, reason: string): void {
  if (state.winner !== null) return;
  state.winner = winner;
  state.winReason = reason;
  state.phase = 'GAME_OVER';
  state.pending = null;
  state.pendingQueue = [];
  state.combat = null;
  pushLog(state, winner, 'WIN', `${state.players[winner].name} wins! (${reason})`);
}

/**
 * Official Weiß Schwarz Refresh Interrupt:
 * The instant a player's deck reaches 0 cards, Waiting Room shuffles into a fresh Deck
 * (cards in Resolution Zone stay in Resolution Zone!), and 1 Refresh Point is queued.
 */
export function checkRefreshInterrupt(state: GameState, seat: Seat): void {
  if (state.winner !== null) return;
  const p = state.players[seat];
  if (p.deck.length > 0) return;
  if (p.waitingRoom.length === 0) return;

  const refreshed = p.waitingRoom.splice(0, p.waitingRoom.length);
  refreshHiddenUids(state, refreshed);
  shuffleInPlace(refreshed, state);
  p.deck.push(...refreshed);
  p.refreshPointsPending += 1;
  pushLog(state, seat, 'REFRESH', `${p.name} refreshes deck (${p.deck.length} cards) — Refresh Penalty queued!`);
}

export function takeTopDeckCard(state: GameState, seat: Seat): CardInstance | null {
  if (state.winner !== null) return null;
  const p = state.players[seat];
  if (p.deck.length === 0) checkRefreshInterrupt(state, seat);
  if (p.deck.length === 0) {
    setWinner(state, opponent(seat), `${p.name} ran out of cards in Deck & Waiting Room.`);
    return null;
  }
  const card = p.deck.shift()!;
  if (p.deck.length === 0) checkRefreshInterrupt(state, seat);
  return card;
}

export function drawCards(state: GameState, seat: Seat, count: number, logEach = false): CardInstance[] {
  const drawn: CardInstance[] = [];
  const p = state.players[seat];
  for (let i = 0; i < count; i++) {
    if (state.winner !== null) break;
    const card = takeTopDeckCard(state, seat);
    if (!card) break;
    p.hand.push(card);
    drawn.push(card);
    if (logEach) {
      pushLog(state, seat, 'DRAW', `${p.name} draws a card.`);
    }
  }
  applyPendingRefreshPoints(state, seat);
  return drawn;
}

export function enqueueLevelUpIfNeeded(state: GameState, seat: Seat): void {
  if (state.winner !== null) return;
  const p = state.players[seat];
  if (p.clock.length < 7) return;
  // Avoid duplicate pending level-up for same seat
  if (state.pending?.kind === 'LEVEL_UP' && state.pending.seat === seat) return;
  if (state.pendingQueue.some(q => q.type === 'LEVEL_UP' && q.seat === seat)) return;

  const item = { type: 'LEVEL_UP', seat, data: {} };
  if (!state.pending) {
    openLevelUpPrompt(state, seat);
  } else {
    state.pendingQueue.unshift(item);
  }
}

export function openLevelUpPrompt(state: GameState, seat: Seat): void {
  const p = state.players[seat];
  if (p.clock.length < 7 || state.winner !== null) return;
  const firstSeven = p.clock.slice(0, 7);
  const candidates: PendingCandidate[] = firstSeven.map(c => {
    const def = getCardDef(c.cardId);
    return {
      id: c.uid,
      uid: c.uid,
      cardId: c.cardId,
      label: def.name,
      sublabel: `${def.color} • Lv ${def.level}`,
    };
  });
  state.pending = {
    id: `lvlup-${state.actionCount}-${seat}`,
    seat,
    kind: 'LEVEL_UP',
    prompt: `Level Up to Level ${p.level.length + 1}! Choose 1 card from your first 7 Clock cards to place in your Level Zone.`,
    confirmLabel: 'Level Up with Selected Card',
    min: 1,
    max: 1,
    candidates,
    continuation: { type: 'LEVEL_UP', data: { seat } },
  };
}

export function applyPendingRefreshPoints(state: GameState, seat: Seat): void {
  if (state.winner !== null) return;
  const p = state.players[seat];
  while (p.refreshPointsPending > 0 && state.winner === null) {
    p.refreshPointsPending -= 1;
    const card = takeTopDeckCard(state, seat);
    if (!card) break;
    p.clock.push(card);
    const def = getCardDef(card.cardId);
    pushLog(state, seat, 'REFRESH', `${p.name} takes 1 uncancelable Refresh Penalty (${def.name} to Clock).`, {
      cardId: card.cardId,
      amount: 1,
    });
    enqueueLevelUpIfNeeded(state, seat);
  }
}

export function payStock(state: GameState, seat: Seat, amount: number): void {
  const p = state.players[seat];
  for (let i = 0; i < amount; i++) {
    const top = p.stock.pop();
    if (top) p.waitingRoom.push(top);
  }
}

/**
 * Deals cancelable Soul or Burn damage to targetSeat.
 * Reveals 1 card at a time into Resolution Zone, stops on Climax Cancel,
 * triggers mid-reveal Refresh if deck empties, applies Refresh Point after,
 * and checks Level Up!
 */
export function dealDamage(
  state: GameState,
  targetSeat: Seat,
  amount: number,
  sourceSeat: Seat,
  isBurn: boolean,
  sourceCardId?: string
): { cancelled: boolean; dealt: number } {
  if (amount <= 0 || state.winner !== null) return { cancelled: false, dealt: 0 };
  const target = state.players[targetSeat];
  let cancelled = false;

  for (let i = 0; i < amount; i++) {
    if (state.winner !== null) break;
    const card = takeTopDeckCard(state, targetSeat);
    if (!card) break;
    target.resolution.push(card);
    const def = getCardDef(card.cardId);
    pushLog(state, targetSeat, 'DAMAGE_REVEAL', `${target.name} reveals ${def.name} (${i + 1}/${amount}).`, {
      cardId: card.cardId,
      amount: i + 1,
    });
    if (def.type === 'Climax') {
      cancelled = true;
      break;
    }
  }

  const srcSlot =
    state.combat && state.combat.attackerSeat === sourceSeat ? state.combat.attackerSlot : undefined;

  if (cancelled) {
    const dumped = target.resolution.splice(0, target.resolution.length);
    target.waitingRoom.push(...dumped);
    pushLog(state, targetSeat, 'DAMAGE_CANCEL', `CLIMAX CANCEL! ${target.name} cancels ${amount} damage!`, {
      cardId: dumped[dumped.length - 1]?.cardId,
      amount,
      cancelled: true,
      targetSeat,
      targetZone: 'wr',
      effectTitle: 'CLIMAX CANCEL!',
      effectDetail: `${target.name} revealed a Climax and negated all ${amount} damage to Waiting Room!`,
    });
    applyPendingRefreshPoints(state, targetSeat);
    return { cancelled: true, dealt: 0 };
  }

  const taken = target.resolution.splice(0, target.resolution.length);
  target.clock.push(...taken);
  const srcName = sourceCardId ? getCardDef(sourceCardId).name : state.players[sourceSeat].name;
  pushLog(
    state,
    sourceSeat,
    isBurn ? 'BURN_DAMAGE' : 'DAMAGE_TAKE',
    `${target.name} takes ${taken.length} ${isBurn ? 'burn ' : ''}damage (${target.clock.length}/7 Clock).`,
    {
      cardId: sourceCardId ?? taken[taken.length - 1]?.cardId,
      slot: srcSlot,
      targetSeat,
      targetZone: 'clock',
      amount: taken.length,
      cancelled: false,
      effectTitle: isBurn ? `BURN ${taken.length} DAMAGE!` : `${taken.length} SOUL DAMAGE!`,
      effectDetail: `${srcName} deals ${taken.length} ${isBurn ? 'effect burn ' : ''}damage to ${target.name}'s Clock (${target.clock.length}/7).`,
    }
  );
  applyPendingRefreshPoints(state, targetSeat);
  enqueueLevelUpIfNeeded(state, targetSeat);
  return { cancelled: false, dealt: taken.length };
}

/**
 * WS CR 9.5 Rule Action: Any character on stage with <= 0 Power is immediately
 * sent to its owner's Waiting Room (firing onStageToWR).
 */
export function checkZeroPowerRuleAction(state: GameState): void {
  if (state.winner !== null) return;
  for (const s of [0, 1] as Seat[]) {
    const p = state.players[s];
    for (let i = 0; i < 5; i++) {
      const st = p.stage[i];
      if (!st) continue;
      if (rawEffectivePower(state, s, i as StageSlotIndex) <= 0) {
        const card = st.card;
        p.stage[i] = null;
        p.waitingRoom.push(card);
        pushLog(state, s, 'BATTLE_RESULT', `${getCardDef(card.cardId).name} drops to 0 Power and leaves Stage!`, {
          cardId: card.cardId,
          slot: i as StageSlotIndex,
        });
        triggerCardAutos(state, s, null, card.cardId, 'onStageToWR');
      }
    }
  }
}

export function payCostImmediate(
  state: GameState,
  seat: Seat,
  sourceSlot: StageSlotIndex | null,
  cost?: AbilityCost
): boolean {
  if (!cost) return true;
  if (!canPayCost(state, seat, sourceSlot, cost).ok) return false;
  const p = state.players[seat];
  if (cost.stock) payStock(state, seat, cost.stock);
  if (cost.clockTop) {
    for (let i = 0; i < cost.clockTop; i++) {
      const c = takeTopDeckCard(state, seat);
      if (c) p.clock.push(c);
    }
    applyPendingRefreshPoints(state, seat);
    enqueueLevelUpIfNeeded(state, seat);
  }
  if (cost.restSelf && sourceSlot !== null && p.stage[sourceSlot]) {
    p.stage[sourceSlot]!.pose = 'REST';
  }
  if (cost.restChars) {
    let rem = cost.restChars;
    if (sourceSlot !== null && p.stage[sourceSlot]?.pose === 'STAND' && rem > 0) {
      p.stage[sourceSlot]!.pose = 'REST';
      rem--;
    }
    for (let i = 4; i >= 0 && rem > 0; i--) {
      if (p.stage[i]?.pose === 'STAND') {
        p.stage[i]!.pose = 'REST';
        rem--;
      }
    }
  }
  if (cost.sacSelfToWR && sourceSlot !== null && p.stage[sourceSlot]) {
    const moved = p.stage[sourceSlot]!.card;
    p.stage[sourceSlot] = null;
    p.waitingRoom.push(moved);
  }
  if (cost.sacSelfToMemory && sourceSlot !== null && p.stage[sourceSlot]) {
    const moved = p.stage[sourceSlot]!.card;
    p.stage[sourceSlot] = null;
    p.memory.push(moved);
  }
  if (cost.sacOtherStageToWR) {
    // Sacrifice the lowest-power other stage character
    let victimIdx = -1;
    let lowestP = Infinity;
    for (let i = 0; i < 5; i++) {
      if (i === sourceSlot || !p.stage[i]) continue;
      const pwr = rawEffectivePower(state, seat, i as StageSlotIndex);
      if (pwr < lowestP) {
        lowestP = pwr;
        victimIdx = i;
      }
    }
    if (victimIdx >= 0 && p.stage[victimIdx]) {
      const moved = p.stage[victimIdx]!.card;
      p.stage[victimIdx] = null;
      p.waitingRoom.push(moved);
      triggerCardAutos(state, seat, null, moved.cardId, 'onStageToWR');
    }
  }
  if (cost.cxToWR && p.climax) {
    p.waitingRoom.push(p.climax);
    p.climax = null;
  }
  return true;
}

/**
 * Helper to pick best default target or open interactive visual picker for an EffectStep.
 * Keeps gameplay crisp while honoring Rule 33 (visual card-grid pickers for every card pick!).
 */
export function executeEffectSteps(
  state: GameState,
  seat: Seat,
  sourceSlot: StageSlotIndex | null,
  sourceCardId: string,
  steps: EffectStep[],
  stepIndex = 0
): void {
  if (state.winner !== null) return;
  const p = state.players[seat];
  const oppSeat = opponent(seat);
  const opp = state.players[oppSeat];

  for (let idx = stepIndex; idx < steps.length; idx++) {
    if (state.winner !== null) return;
    // Audit Fix #1: Never overwrite an active pending prompt (e.g. LEVEL_UP)!
    if (state.pending) {
      state.pendingQueue.unshift({
        type: 'RESUME_EFFECT_STEPS',
        seat,
        data: { seat, sourceSlot, sourceCardId, steps: steps.slice(idx) },
      });
      return;
    }
    const step = steps[idx];
    const remainingSteps = steps.slice(idx + 1);

    switch (step.kind) {
      case 'heal': {
        if (p.clock.length > 0) {
          const healed = p.clock.pop()!;
          p.waitingRoom.push(healed);
          const srcName = getCardDef(sourceCardId).name;
          pushLog(state, seat, 'HEAL', `${p.name} heals 1 Clock (${getCardDef(healed.cardId).name} to WR).`, {
            cardId: sourceCardId,
            slot: sourceSlot ?? undefined,
            targetSeat: seat,
            targetZone: 'clock',
            amount: 1,
            effectTitle: 'HEAL -1 CLOCK!',
            effectDetail: `${srcName} removes 1 damage from ${p.name}'s Clock to Waiting Room.`,
          });
        }
        break;
      }
      case 'clockToStock': {
        if (p.clock.length > 0) {
          const healed = p.clock.pop()!;
          p.stock.push(healed);
          const srcName = getCardDef(sourceCardId).name;
          pushLog(state, seat, 'HEAL', `${p.name} moves top Clock to Stock (+1 Stock, Heal 1).`, {
            cardId: sourceCardId,
            slot: sourceSlot ?? undefined,
            targetSeat: seat,
            targetZone: 'stock',
            amount: 1,
            effectTitle: 'CLOCK HEAL → +1 STOCK!',
            effectDetail: `${srcName} moves 1 Clock card into Stock (Heals 1 & builds Stock!).`,
          });
        }
        break;
      }
      case 'burn': {
        const times = step.times ?? 1;
        for (let t = 0; t < times; t++) {
          if (state.winner !== null) break;
          dealDamage(state, oppSeat, step.amount, seat, true, sourceCardId);
        }
        break;
      }
      case 'burnMillCount': {
        const deckOwner = step.targetDeck === 'self' ? seat : oppSeat;
        const ownerP = state.players[deckOwner];
        let matches = 0;
        // Audit Fix #4: hold milled cards in resolution so mid-mill Refresh cannot re-shuffle them!
        const milled: CardInstance[] = [];
        for (let i = 0; i < step.mill; i++) {
          const c = takeTopDeckCard(state, deckOwner);
          if (!c) break;
          const def = getCardDef(c.cardId);
          ownerP.resolution.push(c);
          milled.push(c);
          if (step.match === 'climax' && def.type === 'Climax') matches++;
          if (step.match === 'level0' && def.level === 0) matches++;
          if (step.match === 'soulTrigger' && def.triggers.includes('SOUL')) matches++;
        }
        for (const c of milled) {
          const rIdx = ownerP.resolution.findIndex(x => x.uid === c.uid);
          if (rIdx >= 0) ownerP.resolution.splice(rIdx, 1);
          ownerP.waitingRoom.push(c);
        }
        applyPendingRefreshPoints(state, deckOwner);
        if (matches > 0 && state.winner === null) {
          dealDamage(state, oppSeat, matches * step.dmgPerMatch, seat, true, sourceCardId);
        }
        break;
      }
      case 'draw': {
        if (step.count > 0) drawCards(state, seat, step.count, true);
        if (state.winner !== null) return;
        if (step.thenDiscard && step.thenDiscard > 0 && p.hand.length > 0) {
          if (state.pending) {
            state.pendingQueue.unshift({
              type: 'RESUME_EFFECT_STEPS',
              seat,
              data: { seat, sourceSlot, sourceCardId, steps: [{ kind: 'draw', count: 0, thenDiscard: step.thenDiscard }, ...remainingSteps] },
            });
            return;
          }
          const count = Math.min(step.thenDiscard, p.hand.length);
          state.pending = {
            id: `disc-${state.actionCount}-${idx}`,
            seat,
            kind: 'HAND_DISCARD',
            prompt: `Choose ${count} card(s) from your hand to discard to Waiting Room.`,
            confirmLabel: `Discard ${count} Card${count > 1 ? 's' : ''}`,
            min: count,
            max: count,
            candidates: p.hand.map(c => {
              const d = getCardDef(c.cardId);
              return { id: c.uid, uid: c.uid, cardId: c.cardId, label: d.name, sublabel: `Lv ${d.level} ${d.type}` };
            }),
            continuation: {
              type: 'EFFECT_DISCARD',
              data: { seat, sourceSlot, sourceCardId, remainingSteps },
            },
          };
          return;
        }
        break;
      }
      case 'searchDeck': {
        const matches = p.deck.filter(c => {
          const d = getCardDef(c.cardId);
          if (step.maxLevel !== undefined && d.level > step.maxLevel) return false;
          if (step.cardType === 'CharOrEvent') return d.type === 'Character' || d.type === 'Event';
          if (step.cardType && d.type !== step.cardType) return false;
          return true;
        });
        if (matches.length === 0) {
          shuffleInPlace(p.deck, state);
          break;
        }
        // Sort display candidates by level/name so deck order stays hidden
        const sorted = matches.slice().sort((a, b) => {
          const da = getCardDef(a.cardId);
          const db = getCardDef(b.cardId);
          return da.level - db.level || da.name.localeCompare(db.name);
        });
        state.pending = {
          id: `search-${state.actionCount}-${idx}`,
          seat,
          kind: 'CHOOSE_CARD',
          prompt: `Search Deck: choose up to ${step.count} matching card(s) to add to your hand.`,
          confirmLabel: 'Take Selected',
          min: 0,
          max: Math.min(step.count, sorted.length),
          candidates: sorted.map(c => {
            const d = getCardDef(c.cardId);
            return { id: c.uid, uid: c.uid, cardId: c.cardId, label: d.name, sublabel: `Lv ${d.level}/${d.cost} ${d.color}` };
          }),
          continuation: {
            type: 'EFFECT_SEARCH_DECK',
            data: { seat, sourceSlot, sourceCardId, toZone: step.toZone ?? 'hand', remainingSteps },
          },
        };
        return;
      }
      case 'salvage': {
        const matches = p.waitingRoom.filter(c => {
          const d = getCardDef(c.cardId);
          if (step.maxLevel !== undefined && d.level > step.maxLevel) return false;
          if (step.requireSoulTrigger && !d.triggers.includes('SOUL')) return false;
          if (step.cardType === 'CharOrEvent') return d.type === 'Character' || d.type === 'Event';
          if (step.cardType && d.type !== step.cardType) return false;
          return true;
        });
        if (matches.length === 0) break;
        state.pending = {
          id: `salvage-${state.actionCount}-${idx}`,
          seat,
          kind: 'CHOOSE_CARD',
          prompt: `Waiting Room: choose up to ${step.count} card(s) to return to ${step.toZone === 'stock' ? 'Stock' : 'Hand'}.`,
          confirmLabel: step.toZone === 'stock' ? 'Put in Stock' : 'Return to Hand',
          min: 0,
          max: Math.min(step.count, matches.length),
          candidates: matches.map(c => {
            const d = getCardDef(c.cardId);
            return { id: c.uid, uid: c.uid, cardId: c.cardId, label: d.name, sublabel: `Lv ${d.level}/${d.cost} ${d.color}` };
          }),
          continuation: {
            type: 'EFFECT_SALVAGE',
            data: { seat, sourceSlot, sourceCardId, toZone: step.toZone ?? 'hand', remainingSteps },
          },
        };
        return;
      }
      case 'lookTopPick': {
        const revealed: CardInstance[] = [];
        for (let i = 0; i < step.look; i++) {
          const c = takeTopDeckCard(state, seat);
          if (!c) break;
          p.resolution.push(c);
          revealed.push(c);
        }
        for (const c of revealed) {
          const rIdx = p.resolution.findIndex(x => x.uid === c.uid);
          if (rIdx >= 0) p.resolution.splice(rIdx, 1);
        }
        // Audit Fix #12: if deckout ended game mid-loop, dump to WR and stop
        if (state.winner !== null) {
          p.waitingRoom.push(...revealed);
          return;
        }
        if (revealed.length === 0) break;
        const eligible = revealed.filter(c => {
          const d = getCardDef(c.cardId);
          if (!step.filter || step.filter === 'Any') return true;
          if (step.filter === 'Character') return d.type === 'Character';
          if (step.filter === 'Event') return d.type === 'Event';
          if (step.filter === 'Climax') return d.type === 'Climax';
          if (step.filter === 'CharOrEvent') return d.type === 'Character' || d.type === 'Event';
          if (step.filter === 'Level1Plus') return d.type !== 'Climax' && d.level >= 1;
          return true;
        });
        if (eligible.length === 0) {
          if (step.restTo === 'top') p.deck.unshift(...revealed);
          else if (step.restTo === 'bottom') p.deck.push(...revealed);
          else p.waitingRoom.push(...revealed);
          applyPendingRefreshPoints(state, seat);
          break;
        }
        state.pending = {
          id: `look-${state.actionCount}-${idx}`,
          seat,
          kind: 'CHOOSE_CARD',
          prompt: `Look Top ${revealed.length}: choose up to ${step.pick} eligible card(s) to add to your hand.`,
          confirmLabel: 'Add to Hand',
          min: 0,
          max: Math.min(step.pick, eligible.length),
          heldCards: revealed,
          candidates: eligible.map(c => {
            const d = getCardDef(c.cardId);
            return { id: c.uid, uid: c.uid, cardId: c.cardId, label: d.name, sublabel: `Lv ${d.level}/${d.cost} ${d.type}` };
          }),
          continuation: {
            type: 'EFFECT_LOOK_TOP',
            data: { seat, sourceSlot, sourceCardId, restTo: step.restTo ?? 'waitingRoom', remainingSteps },
          },
        };
        return;
      }
      case 'millAndSalvageByLevel': {
        let total = 0;
        const milled: CardInstance[] = [];
        for (let i = 0; i < step.mill; i++) {
          const c = takeTopDeckCard(state, seat);
          if (!c) break;
          const d = getCardDef(c.cardId);
          p.resolution.push(c);
          milled.push(c);
          if (step.mode === 'totalLevel') total += d.type === 'Climax' ? 0 : d.level;
          else if (step.mode === 'soulCount') total += d.triggers.includes('SOUL') ? 1 : 0;
          else if (step.mode === 'charCount') total += d.type === 'Character' ? 1 : 0;
        }
        for (const c of milled) {
          const rIdx = p.resolution.findIndex(x => x.uid === c.uid);
          if (rIdx >= 0) p.resolution.splice(rIdx, 1);
          p.waitingRoom.push(c);
        }
        applyPendingRefreshPoints(state, seat);
        if (state.winner !== null) return;
        pushLog(state, seat, 'SALVAGE', `${p.name} mills ${step.mill} (max salvage Level ${total}).`, {
          cardId: sourceCardId,
          amount: total,
        });
        const nextSteps: EffectStep[] = [{ kind: 'salvage', count: 1, maxLevel: total, cardType: 'Character' }, ...remainingSteps];
        executeEffectSteps(state, seat, sourceSlot, sourceCardId, nextSteps, 0);
        return;
      }
      case 'mill': {
        const tSeat = step.target === 'self' ? seat : oppSeat;
        const tp = state.players[tSeat];
        const milled: CardInstance[] = [];
        for (let i = 0; i < step.count; i++) {
          const c = takeTopDeckCard(state, tSeat);
          if (!c) break;
          tp.resolution.push(c);
          milled.push(c);
        }
        for (const c of milled) {
          const rIdx = tp.resolution.findIndex(x => x.uid === c.uid);
          if (rIdx >= 0) tp.resolution.splice(rIdx, 1);
          tp.waitingRoom.push(c);
        }
        if (milled.length > 0) {
          const srcName = getCardDef(sourceCardId).name;
          pushLog(state, seat, 'AUTO_TRIGGER', `${srcName} mills ${milled.length} card${milled.length === 1 ? '' : 's'} from ${tp.name}'s Deck.`, {
            cardId: sourceCardId,
            slot: sourceSlot ?? undefined,
            targetSeat: tSeat,
            targetZone: 'deck',
            amount: milled.length,
            effectTitle: `MILL ${milled.length} CARDS`,
            effectDetail: `${srcName} sends top ${milled.length} of ${tp.name}'s Deck to Waiting Room.`,
          });
        }
        applyPendingRefreshPoints(state, tSeat);
        break;
      }
      case 'buffSelf': {
        if (sourceSlot !== null && p.stage[sourceSlot]) {
          const st = p.stage[sourceSlot]!;
          let amt = step.power;
          if (step.perOwnChar) amt += step.perOwnChar * stageCharCount(p);
          if (step.perOppChar) amt += step.perOppChar * stageCharCount(opp);
          if (step.untilOppTurnEnd) st.tempPowerOppTurn += amt;
          else st.tempPower += amt;
          if (step.soul) st.tempSoul += step.soul;
          const cName = getCardDef(st.card.cardId).name;
          pushLog(state, seat, 'BUFF', `${cName} gets ${amt >= 0 ? '+' : ''}${amt} power${step.soul ? ` & +${step.soul} soul` : ''}.`, {
            cardId: st.card.cardId,
            slot: sourceSlot,
            targetSeat: seat,
            targetSlot: sourceSlot,
            targetZone: 'stage',
            amount: amt,
            effectTitle: `POWER BOOST ${amt >= 0 ? '+' : ''}${amt}${step.soul ? ` / +${step.soul}S` : ''}`,
            effectDetail: `${cName} powers up by ${amt >= 0 ? '+' : ''}${amt}${step.soul ? ` & +${step.soul} Soul` : ''}!`,
          });
        }
        break;
      }
      case 'buffTarget': {
        const targetSeat = step.includeOpp ? oppSeat : seat;
        const tp = state.players[targetSeat];
        const occupied = tp.stage
          .map((s, i) => (s ? { slot: i as StageSlotIndex, st: s } : null))
          .filter(Boolean) as Array<{ slot: StageSlotIndex; st: StageSlot }>;
        if (occupied.length === 0) break;
        const amt = step.power + (step.perOwnChar ? step.perOwnChar * stageCharCount(p) : 0);
        if (occupied.length === 1) {
          const target = occupied[0];
          if (step.untilOppTurnEnd) target.st.tempPowerOppTurn += amt;
          else target.st.tempPower += amt;
          if (step.soul) target.st.tempSoul += step.soul;
          const tName = getCardDef(target.st.card.cardId).name;
          const sName = getCardDef(sourceCardId).name;
          pushLog(state, seat, 'BUFF', `${tName} gets ${amt >= 0 ? '+' : ''}${amt} power${step.soul ? ` & +${step.soul} soul` : ''}.`, {
            cardId: sourceCardId,
            targetCardId: target.st.card.cardId,
            slot: sourceSlot ?? undefined,
            targetSeat,
            targetSlot: target.slot,
            targetZone: 'stage',
            amount: amt,
            effectTitle: `${amt >= 0 ? 'BUFF' : 'DEBUFF'} ${amt >= 0 ? '+' : ''}${amt}${step.soul ? ` / +${step.soul}S` : ''}`,
            effectDetail: `${sName} targets ${tName} for ${amt >= 0 ? '+' : ''}${amt} Power${step.soul ? ` & +${step.soul} Soul` : ''}!`,
          });
          checkZeroPowerRuleAction(state);
          break;
        }
        state.pending = {
          id: `buff-${state.actionCount}-${idx}`,
          seat,
          kind: 'CHOOSE_STAGE_CHAR',
          prompt: `Choose 1 ${step.includeOpp ? "opponent's" : 'of your'} character(s) to get ${amt >= 0 ? '+' : ''}${amt} power${step.soul ? ` & +${step.soul} soul` : ''}.`,
          confirmLabel: 'Apply Buff',
          min: 1,
          max: 1,
          candidates: occupied.map(o => {
            const d = getCardDef(o.st.card.cardId);
            return {
              id: `slot-${targetSeat}-${o.slot}`,
              cardId: o.st.card.cardId,
              slot: o.slot,
              seat: targetSeat,
              label: d.name,
              sublabel: `Slot ${o.slot <= 2 ? 'Center' : 'Back'} ${o.slot + 1}`,
            };
          }),
          continuation: {
            type: 'EFFECT_BUFF_TARGET',
            data: { seat, sourceSlot, sourceCardId, targetSeat, power: amt, soul: step.soul ?? 0, untilOppTurnEnd: !!step.untilOppTurnEnd, remainingSteps },
          },
        };
        return;
      }
      case 'buffAllOwn': {
        for (const st of p.stage) {
          if (!st) continue;
          st.tempPower += step.power;
          if (step.soul) st.tempSoul += step.soul;
        }
        const sName = getCardDef(sourceCardId).name;
        pushLog(state, seat, 'BUFF', `All of ${p.name}'s characters get +${step.power} power${step.soul ? ` & +${step.soul} soul` : ''}.`, {
          cardId: sourceCardId,
          slot: sourceSlot ?? undefined,
          targetSeat: seat,
          targetSlot: 1,
          targetZone: 'stage',
          amount: step.power,
          effectTitle: `STAGE BUFF +${step.power}${step.soul ? ` / +${step.soul}S` : ''}`,
          effectDetail: `${sName} boosts all of ${p.name}'s Stage characters by +${step.power} Power!`,
        });
        break;
      }
      case 'blindStock': {
        let added = 0;
        for (let i = 0; i < step.count; i++) {
          const c = takeTopDeckCard(state, seat);
          if (!c) break;
          p.stock.push(c);
          added++;
        }
        if (added > 0) {
          const sName = getCardDef(sourceCardId).name;
          pushLog(state, seat, 'AUTO_TRIGGER', `${sName} sends top ${added} card${added === 1 ? '' : 's'} of Deck straight to Stock!`, {
            cardId: sourceCardId,
            slot: sourceSlot ?? undefined,
            targetSeat: seat,
            targetZone: 'stock',
            amount: added,
            effectTitle: `+${added} BLIND STOCK!`,
            effectDetail: `${sName} adds ${added} card${added === 1 ? '' : 's'} from Deck directly into Stock.`,
          });
        }
        applyPendingRefreshPoints(state, seat);
        break;
      }
      case 'scryTop': {
        // Lightweight non-blocking scry with clear visual announcement
        const tSeat = step.target === 'self' ? seat : oppSeat;
        const tp = state.players[tSeat];
        let reordered = false;
        if (tp.deck.length >= 2 && step.count >= 2) {
          const top0 = getCardDef(tp.deck[0].cardId);
          const top1 = getCardDef(tp.deck[1].cardId);
          if (tSeat === seat && top0.type === 'Climax' && top1.type !== 'Climax') {
            [tp.deck[0], tp.deck[1]] = [tp.deck[1], tp.deck[0]];
            reordered = true;
          }
        }
        const sName = getCardDef(sourceCardId).name;
        const shortName = sName.split(',')[0];
        pushLog(
          state,
          seat,
          'AUTO_TRIGGER',
          `${sName} peeks at the top ${step.count} card${step.count === 1 ? '' : 's'} of ${tp.name}'s Deck${reordered ? ' (Climax tucked safely deeper!)' : ''}!`,
          {
            cardId: sourceCardId,
            slot: sourceSlot ?? undefined,
            targetSeat: tSeat,
            targetZone: 'deck',
            amount: step.count,
            effectTitle: `${shortName} — DECK PEEK (TOP ${step.count})!`,
            effectDetail: `${sName} enabled a peek at top ${step.count} of ${tp.name}'s Deck${reordered ? ' and reordered them!' : '.'}`,
          }
        );
        break;
      }
      case 'restandSelf': {
        if (sourceSlot !== null && p.stage[sourceSlot]) {
          p.stage[sourceSlot]!.pose = 'STAND';
          p.stage[sourceSlot]!.attackedThisTurn = false;
          const rName = getCardDef(p.stage[sourceSlot]!.card.cardId).name;
          pushLog(state, seat, 'CX_COMBO', `${rName} RESTANDS for another attack!`, {
            cardId: p.stage[sourceSlot]!.card.cardId,
            slot: sourceSlot,
            targetSeat: seat,
            targetSlot: sourceSlot,
            targetZone: 'stage',
            effectTitle: 'RESTAND — ATTACK AGAIN!',
            effectDetail: `${rName} stands back up for an extra attack!`,
          });
        }
        break;
      }
      case 'clockKickOpponent':
      case 'bottomDeckKickOpponent': {
        if (sourceSlot !== null && sourceSlot <= 2) {
          const oppSlotIdx = opposingCenterSlot(sourceSlot);
          const oppSt = opp.stage[oppSlotIdx];
          if (oppSt) {
            const kicked = oppSt.card;
            opp.stage[oppSlotIdx] = null;
            const kName = getCardDef(kicked.cardId).name;
            const sName = getCardDef(sourceCardId).name;
            if (step.kind === 'clockKickOpponent') {
              opp.clock.push(kicked);
              pushLog(state, seat, 'BURN_DAMAGE', `${kName} is kicked into ${opp.name}'s Clock!`, {
                cardId: sourceCardId,
                targetCardId: kicked.cardId,
                slot: sourceSlot,
                targetSeat: oppSeat,
                targetZone: 'clock',
                amount: 1,
                effectTitle: 'CLOCK KICK!',
                effectDetail: `${sName} kicks ${kName} straight into ${opp.name}'s Clock!`,
              });
              enqueueLevelUpIfNeeded(state, oppSeat);
            } else {
              refreshHiddenUids(state, [kicked]);
              opp.deck.push(kicked);
              pushLog(state, seat, 'BATTLE_RESULT', `${kName} is sent to the bottom of ${opp.name}'s deck!`, {
                cardId: sourceCardId,
                targetCardId: kicked.cardId,
                slot: sourceSlot,
                targetSeat: oppSeat,
                targetZone: 'deck',
                effectTitle: 'BOTTOM-DECK KICK!',
                effectDetail: `${sName} sends ${kName} to the bottom of ${opp.name}'s Deck!`,
              });
            }
          }
        }
        break;
      }
      case 'bounceOpponent': {
        const targets = opp.stage
          .map((s, i) => (s ? { slot: i as StageSlotIndex, st: s } : null))
          .filter(x => x && (step.maxLevel === undefined || getCardDef(x.st.card.cardId).level <= step.maxLevel)) as Array<{ slot: StageSlotIndex; st: StageSlot }>;
        if (targets.length === 0) break;
        state.pending = {
          id: `bounce-${state.actionCount}-${idx}`,
          seat,
          kind: 'CHOOSE_STAGE_CHAR',
          prompt: `Choose up to 1 opponent character${step.maxLevel !== undefined ? ` (Lv <= ${step.maxLevel})` : ''} to return to their hand.`,
          confirmLabel: 'Bounce to Hand',
          min: 0,
          max: 1,
          candidates: targets.map(t => {
            const d = getCardDef(t.st.card.cardId);
            return {
              id: `slot-${oppSeat}-${t.slot}`,
              cardId: t.st.card.cardId,
              slot: t.slot,
              seat: oppSeat,
              label: d.name,
              sublabel: `Lv ${d.level} • ${d.power} Power`,
            };
          }),
          continuation: {
            type: 'EFFECT_BOUNCE_OPP',
            data: { seat, sourceSlot, sourceCardId, remainingSteps },
          },
        };
        return;
      }
      case 'levelBomb': {
        if (sourceSlot !== null && sourceSlot <= 2) {
          const oppIdx = opposingCenterSlot(sourceSlot);
          const oppSt = opp.stage[oppIdx];
          if (oppSt) {
            const oDef = getCardDef(oppSt.card.cardId);
            const okLvl = step.maxLevel === undefined || oDef.level <= step.maxLevel;
            const okCost = step.maxCost === undefined || oDef.cost <= step.maxCost;
            if (okLvl && okCost) {
              if (step.dest === 'stock') {
                opp.stage[oppIdx] = null;
                opp.stock.push(oppSt.card);
                if (opp.stock.length > 0) {
                  const bot = opp.stock.shift()!;
                  opp.waitingRoom.push(bot);
                }
                pushLog(state, seat, 'BATTLE_RESULT', `Bomb! ${oDef.name} sent to opponent's Stock!`, {
                  cardId: sourceCardId,
                  targetCardId: oppSt.card.cardId,
                  slot: sourceSlot,
                  targetSeat: oppSeat,
                  targetSlot: oppIdx,
                  targetZone: 'stock',
                  effectTitle: 'STOCK BOMB!',
                  effectDetail: `${getCardDef(sourceCardId).name} blasts ${oDef.name} into ${opp.name}'s Stock!`,
                });
              } else if (step.dest === 'bottomDeck') {
                opp.stage[oppIdx] = null;
                refreshHiddenUids(state, [oppSt.card]);
                opp.deck.push(oppSt.card);
                pushLog(state, seat, 'BATTLE_RESULT', `Bomb! ${oDef.name} sent to bottom of opponent's deck!`, {
                  cardId: sourceCardId,
                  targetCardId: oppSt.card.cardId,
                  slot: sourceSlot,
                  targetSeat: oppSeat,
                  targetSlot: oppIdx,
                  targetZone: 'deck',
                  effectTitle: 'BOTTOM-DECK BOMB!',
                  effectDetail: `${getCardDef(sourceCardId).name} blasts ${oDef.name} to the bottom of ${opp.name}'s Deck!`,
                });
              } else {
                oppSt.pose = 'REVERSE';
                pushLog(state, seat, 'BATTLE_RESULT', `Level Bomb reverses ${oDef.name}!`, {
                  cardId: sourceCardId,
                  targetCardId: oppSt.card.cardId,
                  slot: sourceSlot,
                  targetSeat: oppSeat,
                  targetSlot: oppIdx,
                  targetZone: 'stage',
                  effectTitle: 'LEVEL BOMB!',
                  effectDetail: `${getCardDef(sourceCardId).name} automatically Reverses ${oDef.name}!`,
                });
                triggerCardAutos(state, oppSeat, oppIdx, oppSt.card.cardId, 'onReversed');
              }
            }
          }
        }
        break;
      }
      case 'antiEarlyPlay': {
        const oppLvl = playerLevel(opp);
        const targets = opp.stage
          .map((s, i) => (s ? { slot: i as StageSlotIndex, st: s } : null))
          .filter(x => x && getCardDef(x.st.card.cardId).level > oppLvl) as Array<{ slot: StageSlotIndex; st: StageSlot }>;
        if (targets.length === 0) break;
        const t = targets[0];
        const card = t.st.card;
        opp.stage[t.slot] = null;
        if (step.dest === 'memory') opp.memory.push(card);
        else if (step.dest === 'stock') opp.stock.push(card);
        else {
          opp.waitingRoom.push(card);
          triggerCardAutos(state, oppSeat, null, card.cardId, 'onStageToWR');
        }
        pushLog(state, seat, 'BATTLE_RESULT', `Anti-Early-Play removes ${getCardDef(card.cardId).name} to ${step.dest}!`, {
          cardId: sourceCardId,
          targetCardId: card.cardId,
          slot: sourceSlot ?? undefined,
          targetSeat: oppSeat,
          targetSlot: t.slot,
          targetZone: step.dest === 'memory' ? 'memory' : step.dest === 'stock' ? 'stock' : 'wr',
          effectTitle: 'ANTI-EARLY-PLAY REMOVAL!',
          effectDetail: `${getCardDef(sourceCardId).name} removes early-played ${getCardDef(card.cardId).name} to ${step.dest}!`,
        });
        break;
      }
      case 'runnerMove': {
        if (sourceSlot !== null && sourceSlot <= 2 && p.stage[sourceSlot]) {
          const openSlots: StageSlotIndex[] = step.middleOnly
            ? (p.stage[1] === null ? [1] : [])
            : ([0, 1, 2].filter(i => i !== sourceSlot && p.stage[i] === null) as StageSlotIndex[]);
          if (openSlots.length > 0) {
            const dest = openSlots[0];
            p.stage[dest] = p.stage[sourceSlot];
            p.stage[sourceSlot] = null;
            pushLog(state, seat, 'MOVE_CHAR', `${getCardDef(p.stage[dest]!.card.cardId).name} runs to open Center slot ${dest + 1}!`, {
              cardId: p.stage[dest]!.card.cardId,
              slot: dest,
            });
          }
        }
        break;
      }
      case 'standbySummon': {
        const maxLvl = playerLevel(p) + (step.maxLevelOffset ?? 1);
        const eligible = p.waitingRoom.filter(c => {
          const d = getCardDef(c.cardId);
          return d.type === 'Character' && d.level <= maxLvl;
        });
        if (eligible.length === 0) break;
        state.pending = {
          id: `standby-${state.actionCount}-${idx}`,
          seat,
          kind: 'CHOOSE_CARD',
          prompt: `STANDBY: Choose up to 1 Character (Lv <= ${maxLvl}) in Waiting Room to summon onto Stage as REST.`,
          confirmLabel: 'Summon as REST',
          min: 0,
          max: 1,
          candidates: eligible.map(c => {
            const d = getCardDef(c.cardId);
            return { id: c.uid, uid: c.uid, cardId: c.cardId, label: d.name, sublabel: `Lv ${d.level}/${d.cost} • ${d.power} Power` };
          }),
          continuation: {
            type: 'EFFECT_STANDBY_PICK',
            data: { seat, sourceSlot, sourceCardId, remainingSteps },
          },
        };
        return;
      }
      case 'stockSwapOpponent': {
        const n = opp.stock.length;
        if (n > 0) {
          const dumped = opp.stock.splice(0, n);
          refreshHiddenUids(state, dumped);
          opp.deck.push(...dumped);
          shuffleInPlace(opp.deck, state);
          for (let i = 0; i < n; i++) {
            const c = takeTopDeckCard(state, oppSeat);
            if (!c) break;
            opp.stock.push(c);
          }
          applyPendingRefreshPoints(state, oppSeat);
          pushLog(state, seat, 'CX_COMBO', `Stock Swap! ${opp.name}'s ${n} Stock shuffled into Deck and replaced!`, { amount: n });
        }
        break;
      }
      case 'doubleTrigger': {
        if (state.combat && state.combat.attackerSeat === seat) {
          state.combat.triggerChecksRemaining += 1;
          pushLog(state, seat, 'BUFF', `Twin Drive active! Perform 2 Trigger Checks this attack.`, { cardId: sourceCardId });
        }
        break;
      }
      case 'noBackupThisBattle': {
        if (sourceSlot !== null && p.stage[sourceSlot]) {
          p.stage[sourceSlot]!.noBackupThisBattle = true;
          const sName = getCardDef(sourceCardId).name;
          pushLog(state, seat, 'AUTO_TRIGGER', `${sName} blocks Backup Counters for this battle!`, {
            cardId: sourceCardId,
            slot: sourceSlot,
            targetSeat: oppSeat,
            targetZone: 'hand',
            effectTitle: 'ANTI-BACKUP LOCK!',
            effectDetail: `${sName} prevents the opponent from playing Backup Counters this battle.`,
          });
        }
        break;
      }
      case 'cannotReverseThisTurn': {
        if (sourceSlot !== null && p.stage[sourceSlot]) {
          p.stage[sourceSlot]!.cannotReverseUntilOppTurn = true;
          const sName = getCardDef(sourceCardId).name;
          pushLog(state, seat, 'AUTO_TRIGGER', `${sName} cannot be Reversed!`, {
            cardId: sourceCardId,
            slot: sourceSlot,
            targetSeat: seat,
            targetSlot: sourceSlot,
            targetZone: 'stage',
            effectTitle: 'CANNOT BE REVERSED!',
            effectDetail: `${sName} gains reverse immunity!`,
          });
        }
        break;
      }
      case 'grantOnCancelBurn': {
        if (sourceSlot !== null && p.stage[sourceSlot]) {
          p.stage[sourceSlot]!.onCancelBurn = { amount: step.amount, times: step.times ?? 1, used: false };
          const sName = getCardDef(sourceCardId).name;
          pushLog(state, seat, 'AUTO_TRIGGER', `${sName} arms On-Cancel Burn (${step.amount} dmg)!`, {
            cardId: sourceCardId,
            slot: sourceSlot,
            targetSeat: oppSeat,
            targetZone: 'clock',
            amount: step.amount,
            effectTitle: `ON-CANCEL BURN (${step.amount}) ARMED!`,
            effectDetail: `If ${sName}'s damage is cancelled, deal ${step.amount} burn damage!`,
          });
        }
        break;
      }
      case 'returnSelfToHand': {
        if (sourceSlot !== null && p.stage[sourceSlot]) {
          const card = p.stage[sourceSlot]!.card;
          p.stage[sourceSlot] = null;
          refreshHiddenUids(state, [card]);
          p.hand.push(card);
          pushLog(state, seat, 'AUTO_TRIGGER', `${getCardDef(card.cardId).name} returns to Hand!`, {
            cardId: card.cardId,
            slot: sourceSlot,
            targetSeat: seat,
            targetZone: 'hand',
            effectTitle: 'RETURN TO HAND',
            effectDetail: `${getCardDef(card.cardId).name} bounces itself safely back to Hand.`,
          });
        }
        break;
      }
      case 'sendSelfToStock': {
        if (sourceSlot !== null && p.stage[sourceSlot]) {
          const card = p.stage[sourceSlot]!.card;
          p.stage[sourceSlot] = null;
          p.stock.push(card);
          pushLog(state, seat, 'AUTO_TRIGGER', `${getCardDef(card.cardId).name} moves itself into Stock!`, {
            cardId: card.cardId,
            slot: sourceSlot,
            targetSeat: seat,
            targetZone: 'stock',
            effectTitle: 'MOVED TO STOCK',
            effectDetail: `${getCardDef(card.cardId).name} converts itself into +1 Stock.`,
          });
        }
        break;
      }
      case 'sendSelfToMemory': {
        if (sourceSlot !== null && p.stage[sourceSlot]) {
          const card = p.stage[sourceSlot]!.card;
          p.stage[sourceSlot] = null;
          p.memory.push(card);
          pushLog(state, seat, 'AUTO_TRIGGER', `${getCardDef(card.cardId).name} moves to Memory (Deck Compression)!`, {
            cardId: card.cardId,
            slot: sourceSlot,
            targetSeat: seat,
            targetZone: 'memory',
            effectTitle: 'SENT TO MEMORY!',
            effectDetail: `${getCardDef(card.cardId).name} leaves the deck permanently in Memory.`,
          });
        } else {
          // Move played Event from resolution (or WR fallback) to Memory
          const resIdx = p.resolution.findIndex(c => c.cardId === sourceCardId);
          if (resIdx >= 0) {
            const [ev] = p.resolution.splice(resIdx, 1);
            p.memory.push(ev);
          } else {
            const evIdx = p.waitingRoom.findIndex(c => c.cardId === sourceCardId);
            if (evIdx >= 0) {
              const [ev] = p.waitingRoom.splice(evIdx, 1);
              p.memory.push(ev);
            }
          }
          pushLog(state, seat, 'AUTO_TRIGGER', `${getCardDef(sourceCardId).name} is placed into Memory!`, {
            cardId: sourceCardId,
            targetSeat: seat,
            targetZone: 'memory',
            effectTitle: 'EVENT TO MEMORY!',
            effectDetail: `${getCardDef(sourceCardId).name} compresses into Memory after resolving.`,
          });
        }
        break;
      }
      case 'clockSwapHand': {
        if (p.clock.length > 0 && p.hand.length > 0) {
          const topClock = p.clock.pop()!;
          const handCard = p.hand.pop()!;
          refreshHiddenUids(state, [topClock]);
          p.hand.push(topClock);
          p.clock.push(handCard);
          pushLog(state, seat, 'AUTO_TRIGGER', `${getCardDef(sourceCardId).name} swaps 1 card between Clock and Hand!`, {
            cardId: sourceCardId,
            slot: sourceSlot ?? undefined,
            targetSeat: seat,
            targetZone: 'clock',
            effectTitle: 'CLOCK SWAP!',
            effectDetail: `${getCardDef(sourceCardId).name} exchanged a Clock card with Hand.`,
          });
        }
        break;
      }
      case 'topCheckStockIfLevel1Plus': {
        const c = takeTopDeckCard(state, seat);
        if (c) {
          const d = getCardDef(c.cardId);
          const hit = d.type !== 'Climax' && d.level >= 1;
          if (hit) {
            p.stock.push(c);
          } else {
            p.deck.unshift(c);
          }
          pushLog(
            state,
            seat,
            'AUTO_TRIGGER',
            `${getCardDef(sourceCardId).name} checks top of Deck (${d.name}): ${hit ? 'Lv 1+ — added to Stock!' : 'returned to top of Deck.'}`,
            {
              cardId: sourceCardId,
              slot: sourceSlot ?? undefined,
              targetSeat: seat,
              targetZone: hit ? 'stock' : 'deck',
              effectTitle: hit ? 'TOP CHECK HIT → +1 STOCK!' : 'TOP CHECK — KEPT ON DECK',
              effectDetail: `Revealed ${d.name} (Lv ${d.level} ${d.type}).`,
            }
          );
          applyPendingRefreshPoints(state, seat);
        }
        break;
      }
      case 'oppWrReturnToDeck': {
        const ret = opp.waitingRoom.splice(0, Math.min(step.count, opp.waitingRoom.length));
        if (ret.length > 0) {
          refreshHiddenUids(state, ret);
          opp.deck.push(...ret);
          shuffleInPlace(opp.deck, state);
          pushLog(state, seat, 'AUTO_TRIGGER', `${getCardDef(sourceCardId).name} shuffles ${ret.length} card(s) from ${opp.name}'s WR back into Deck!`, {
            cardId: sourceCardId,
            slot: sourceSlot ?? undefined,
            targetSeat: oppSeat,
            targetZone: 'deck',
            amount: ret.length,
            effectTitle: 'OPPONENT DECK DILUTION!',
            effectDetail: `Shuffled ${ret.length} cards from ${opp.name}'s Waiting Room into Deck.`,
          });
        }
        break;
      }
    }
  }
}

/**
 * Fires matching AUTO abilities on a single card (or all stage cards for a seat).
 */
export function triggerCardAutos(
  state: GameState,
  seat: Seat,
  slot: StageSlotIndex | null,
  cardId: string,
  trigger: AutoTrigger
): void {
  if (state.winner !== null) return;
  const p = state.players[seat];
  const def = getCardDef(cardId);
  const autos = (def.auto || []).filter(a => a.trigger === trigger);
  if (autos.length === 0) return;

  for (let i = 0; i < autos.length; i++) {
    const ab = autos[i];
    if (ab.cxCombo) {
      if (!p.climax || getCardDef(p.climax.cardId).name !== ab.cxCombo) continue;
    }
    if (!evalCondition(state, seat, slot, ab.cond)) continue;
    if (ab.oncePerTurn && slot !== null && p.stage[slot]) {
      const key = `${trigger}-${i}`;
      if (p.stage[slot]!.usedOncePerTurnIds.includes(key)) continue;
    }
    if (!canPayCost(state, seat, slot, ab.cost).ok) continue;

    // Queue or open immediately
    const qItem = {
      type: 'RUN_AUTO',
      seat,
      data: { slot, cardId, ability: ab, key: `${trigger}-${i}` },
    };
    if (!state.pending) {
      startAutoAbility(state, seat, slot, cardId, ab, `${trigger}-${i}`);
    } else {
      state.pendingQueue.push(qItem);
    }
  }
}

export function startAutoAbility(
  state: GameState,
  seat: Seat,
  slot: StageSlotIndex | null,
  cardId: string,
  ab: AutoAbility,
  key: string
): void {
  if (state.winner !== null) return;
  if (!canPayCost(state, seat, slot, ab.cost).ok) return;

  const hasCost = !!(
    ab.cost &&
    (ab.cost.stock ||
      ab.cost.discard ||
      ab.cost.discardChar ||
      ab.cost.discardClimax ||
      ab.cost.clockTop ||
      ab.cost.clockHand ||
      ab.cost.sacSelfToWR ||
      ab.cost.sacSelfToMemory ||
      ab.cost.sacOtherStageToWR)
  );

  // If optional with a cost, ask Yes/No first! (Zero-cost optional heals/buffs auto-fire when clearly helpful, or ask when situational)
  if (ab.optional && hasCost) {
    const def = getCardDef(cardId);
    const costBits: string[] = [];
    if (ab.cost?.stock) costBits.push(`Pay ${ab.cost.stock} Stock`);
    if (ab.cost?.discard) costBits.push(`Discard ${ab.cost.discard}`);
    if (ab.cost?.discardChar) costBits.push(`Discard ${ab.cost.discardChar} Char`);
    if (ab.cost?.discardClimax) costBits.push(`Discard ${ab.cost.discardClimax} Climax`);
    if (ab.cost?.clockTop) costBits.push(`Clock top of deck`);
    if (ab.cost?.clockHand) costBits.push(`Clock 1 from hand`);
    if (ab.cost?.sacSelfToMemory) costBits.push(`Send self to Memory`);
    if (ab.cost?.sacOtherStageToWR) costBits.push(`Sacrifice 1 Stage char`);

    state.pending = {
      id: `auto-yn-${state.actionCount}-${seat}`,
      seat,
      kind: 'YES_NO',
      prompt: `${def.name} — ${ab.label}: ${costBits.join(' + ')}?`,
      confirmLabel: 'Activate Ability',
      min: 1,
      max: 1,
      candidates: [
        { id: 'yes', cardId, label: `Yes — ${ab.label}`, sublabel: costBits.join(' + ') },
        { id: 'no', label: 'No — Decline', sublabel: 'Keep resources' },
      ],
      continuation: {
        type: 'AUTO_CONFIRM',
        data: { seat, slot, cardId, ability: ab, key },
      },
    };
    return;
  }

  commitAutoAbility(state, seat, slot, cardId, ab, key);
}

export function commitAutoAbility(
  state: GameState,
  seat: Seat,
  slot: StageSlotIndex | null,
  cardId: string,
  ab: AutoAbility,
  key: string
): void {
  const p = state.players[seat];
  if (ab.oncePerTurn && slot !== null && p.stage[slot]) {
    p.stage[slot]!.usedOncePerTurnIds.push(key);
  }
  const def = getCardDef(cardId);
  if (ab.cxCombo) {
    pushLog(state, seat, 'CX_COMBO', `CXCOMBO! ${def.name} triggers ${ab.label}!`, {
      cardId,
      slot: slot ?? undefined,
      targetSeat: seat,
      targetSlot: slot ?? undefined,
      targetZone: 'climax',
      effectTitle: 'CXCOMBO ACTIVATED!',
      effectDetail: `${def.name} completes "${ab.cxCombo}" — ${ab.label}!`,
    });
  } else {
    const opensChoice = ab.steps.some(
      s =>
        s.kind === 'lookTopPick' ||
        s.kind === 'searchDeck' ||
        s.kind === 'salvage' ||
        s.kind === 'buffTarget' ||
        s.kind === 'bounceOpponent' ||
        s.kind === 'standbySummon' ||
        s.kind === 'millAndSalvageByLevel' ||
        (s.kind === 'draw' && (s.thenDiscard ?? 0) > 0)
    );
    if (opensChoice || ab.steps.length > 1) {
      const targetZone = ab.steps.some(s => s.kind === 'lookTopPick' || s.kind === 'searchDeck' || s.kind === 'draw')
        ? 'deck'
        : ab.steps.some(s => s.kind === 'salvage' || s.kind === 'standbySummon')
        ? 'wr'
        : 'stage';
      pushLog(state, seat, 'AUTO_TRIGGER', `[AUTO] ${def.name} activates: ${ab.label}!`, {
        cardId,
        slot: slot ?? undefined,
        targetSeat: seat,
        targetZone,
        effectTitle: `${def.name.split(',')[0]} — [AUTO] TRIGGERED!`,
        effectDetail: `${def.name}: ${ab.label}`,
      });
    }
  }

  // Handle interactive hand-discard or hand-clock costs first if present
  const cost = ab.cost;
  if (cost && (cost.discard || cost.discardChar || cost.discardClimax || cost.clockHand)) {
    const reqCount = cost.discard || cost.discardChar || cost.discardClimax || cost.clockHand || 1;
    const isClock = !!cost.clockHand;
    const eligible = p.hand.filter(c => {
      const d = getCardDef(c.cardId);
      if (cost.discardChar) return d.type === 'Character';
      if (cost.discardClimax) return d.type === 'Climax';
      return true;
    });
    if (eligible.length < reqCount) return;

    // Pay non-hand parts of cost now
    const restCost: AbilityCost = { ...cost, discard: 0, discardChar: 0, discardClimax: 0, clockHand: 0 };
    payCostImmediate(state, seat, slot, restCost);
    if (state.winner !== null) return;
    if (state.pending) {
      // LEVEL_UP opened from clockTop -> resume hand cost after LEVEL_UP!
      state.pendingQueue.unshift({
        type: 'RUN_AUTO',
        seat,
        data: { slot, cardId, ability: { ...ab, cost: { discard: cost.discard, discardChar: cost.discardChar, discardClimax: cost.discardClimax, clockHand: cost.clockHand }, optional: false }, key },
      });
      return;
    }

    state.pending = {
      id: `cost-hand-${state.actionCount}-${seat}`,
      seat,
      kind: 'HAND_DISCARD',
      prompt: `${getCardDef(cardId).name}: Choose ${reqCount} card(s) to ${isClock ? 'put in Clock' : 'discard'} for ${ab.label}.`,
      confirmLabel: isClock ? 'Put in Clock' : `Discard ${reqCount}`,
      min: reqCount,
      max: reqCount,
      candidates: eligible.map(c => {
        const d = getCardDef(c.cardId);
        return { id: c.uid, uid: c.uid, cardId: c.cardId, label: d.name, sublabel: `Lv ${d.level} ${d.type}` };
      }),
      continuation: {
        type: 'COST_HAND_PAID',
        data: { seat, slot, cardId, isClock, steps: ab.steps },
      },
    };
    return;
  }

  payCostImmediate(state, seat, slot, cost);
  executeEffectSteps(state, seat, slot, cardId, ab.steps, 0);
}
