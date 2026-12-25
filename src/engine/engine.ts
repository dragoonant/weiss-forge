import { getCardDef, getDeckDef } from '../data/index';
import { shuffleInPlace } from './rng';
import {
  canDeclareAttack,
  canPlayCharacter,
  canPlayClimax,
  canPlayEvent,
  canUseAct,
  canUseBackup,
  effectivePower,
  effectiveSoul,
  getEncoreOptions,
  handLimit,
  opponent,
  opposingCenterSlot,
} from './query';
import {
  applyPendingRefreshPoints,
  commitAutoAbility,
  dealDamage,
  drawCards,
  enqueueLevelUpIfNeeded,
  executeEffectSteps,
  makeStageSlot,
  mintUid,
  openLevelUpPrompt,
  payCostImmediate,
  payStock,
  pushLog,
  refreshHiddenUids,
  setWinner,
  startAutoAbility,
  takeTopDeckCard,
  triggerCardAutos,
} from './combat';
import type {
  ApplyResult,
  AutoAbility,
  CardInstance,
  DeckDef,
  EffectStep,
  GameAction,
  GameState,
  GameView,
  MaskedCard,
  PendingCandidate,
  PlayerState,
  PlayerView,
  ReplayTrace,
  Seat,
  StageSlotIndex,
} from './types';

function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

function buildPlayerDeck(
  state: { nextUid: number; rng: number },
  seat: Seat,
  deck: DeckDef
): CardInstance[] {
  const cards: CardInstance[] = [];
  for (const entry of deck.cards) {
    for (let i = 0; i < entry.count; i++) {
      state.nextUid += 1;
      cards.push({ uid: `c${state.nextUid}`, cardId: entry.id, owner: seat });
    }
  }
  shuffleInPlace(cards, state);
  return cards;
}

export interface CreateMatchOptions {
  seed?: number;
  firstSeat?: Seat;
  deckIds: [string, string];
  customDecks?: [DeckDef | null, DeckDef | null];
  playerNames?: [string, string];
}

export function createMatch(opts: CreateMatchOptions): GameState {
  const seed = opts.seed ?? Math.floor(Math.random() * 0x7fffffff);
  const firstSeat: Seat = opts.firstSeat ?? ((seed & 1) as Seat);
  const deck0 = opts.customDecks?.[0] ?? getDeckDef(opts.deckIds[0]);
  const deck1 = opts.customDecks?.[1] ?? getDeckDef(opts.deckIds[1]);
  if (!deck0 || !deck1) {
    throw new Error(`Invalid deckIds: ${opts.deckIds[0]} / ${opts.deckIds[1]}`);
  }

  const state: GameState = {
    version: 1,
    seed,
    rng: seed || 1,
    nextUid: 0,
    turn: 1,
    firstSeat,
    activeSeat: firstSeat,
    phase: 'MULLIGAN',
    players: [
      {
        seat: 0,
        name: opts.playerNames?.[0] ?? 'You',
        deckId: deck0.id,
        series: deck0.series,
        side: deck0.side,
        deck: [],
        hand: [],
        clock: [],
        level: [],
        stock: [],
        waitingRoom: [],
        memory: [],
        climax: null,
        stage: [null, null, null, null, null],
        resolution: [],
        refreshPointsPending: 0,
        attacksDeclaredThisTurn: 0,
        mulliganDone: false,
      },
      {
        seat: 1,
        name: opts.playerNames?.[1] ?? deck1.name.split('—')[0].trim(),
        deckId: deck1.id,
        series: deck1.series,
        side: deck1.side,
        deck: [],
        hand: [],
        clock: [],
        level: [],
        stock: [],
        waitingRoom: [],
        memory: [],
        climax: null,
        stage: [null, null, null, null, null],
        resolution: [],
        refreshPointsPending: 0,
        attacksDeclaredThisTurn: 0,
        mulliganDone: false,
      },
    ],
    combat: null,
    pending: null,
    pendingQueue: [],
    winner: null,
    winReason: null,
    log: [],
    actionCount: 0,
  };

  state.players[0].deck = buildPlayerDeck(state, 0, deck0);
  state.players[1].deck = buildPlayerDeck(state, 1, deck1);

  // Deal 5-card opening hands
  drawCards(state, 0, 5, false);
  drawCards(state, 1, 5, false);

  pushLog(
    state,
    firstSeat,
    'MATCH_START',
    `Match begins! ${state.players[0].name} (${deck0.name}) vs ${state.players[1].name} (${deck1.name}). ${state.players[firstSeat].name} goes first.`,
    { side: state.players[firstSeat].side }
  );

  openMulliganPrompt(state, firstSeat);
  return state;
}

function openMulliganPrompt(state: GameState, seat: Seat): void {
  const p = state.players[seat];
  state.pending = {
    id: `mulligan-${seat}`,
    seat,
    kind: 'MULLIGAN',
    prompt: `Mulligan: Select any cards to send to Waiting Room and redraw (or keep all 5).`,
    confirmLabel: 'Confirm Mulligan',
    min: 0,
    max: p.hand.length,
    candidates: p.hand.map(c => {
      const d = getCardDef(c.cardId);
      return {
        id: c.uid,
        uid: c.uid,
        cardId: c.cardId,
        label: d.name,
        sublabel: `Lv ${d.level}/${d.cost} ${d.type}`,
      };
    }),
    continuation: { type: 'MULLIGAN', data: { seat } },
  };
}

function beginTurn(state: GameState, seat: Seat): void {
  if (state.winner !== null) return;
  state.activeSeat = seat;
  const p = state.players[seat];
  const opp = state.players[opponent(seat)];
  p.attacksDeclaredThisTurn = 0;

  // Clear opponent-turn lingering buffs on the new turn player's stage
  for (const st of p.stage) {
    if (!st) continue;
    st.tempPowerOppTurn = 0;
    st.cannotReverseUntilOppTurn = false;
    st.attackedThisTurn = false;
    st.enteredThisTurn = false;
    st.usedOncePerTurnIds = [];
    st.noBackupThisBattle = false;
    st.onCancelBurn = undefined;
  }
  for (const st of opp.stage) {
    if (!st) continue;
    st.noBackupThisBattle = false;
  }

  pushLog(state, seat, 'TURN_START', `Turn ${state.turn} — ${p.name}'s Turn.`, { side: p.side });

  // 1. Stand Phase
  state.phase = 'STAND';
  for (const st of p.stage) {
    if (st && st.pose === 'REST') st.pose = 'STAND';
  }

  // 2. Draw Phase
  state.phase = 'DRAW';
  drawCards(state, seat, 1, true);
  if (state.winner !== null) return;

  // 3. Clock Phase
  state.phase = 'CLOCK';
  pushLog(state, seat, 'PHASE_CHANGE', `Clock Phase — you may Clock 1 card from hand to draw 2.`);
}

function advancePendingQueue(state: GameState): void {
  while (!state.pending && state.pendingQueue.length > 0 && state.winner === null) {
    const next = state.pendingQueue.shift()!;
    if (next.type === 'LEVEL_UP') {
      openLevelUpPrompt(state, next.seat);
    } else if (next.type === 'RUN_AUTO') {
      const d = next.data as { slot: StageSlotIndex | null; cardId: string; ability: AutoAbility; key: string };
      startAutoAbility(state, next.seat, d.slot, d.cardId, d.ability, d.key);
    } else if (next.type === 'CONTINUE_ATTACK_TRIGGER') {
      continueTriggerStep(state);
    } else if (next.type === 'CONTINUE_ATTACK_COUNTER') {
      beginCounterStep(state);
    } else if (next.type === 'CONTINUE_ATTACK_DAMAGE') {
      beginDamageStep(state);
    } else if (next.type === 'CONTINUE_ATTACK_BATTLE') {
      beginBattleStep(state);
    } else if (next.type === 'CONTINUE_ENCORE') {
      processNextEncore(state);
    } else if (next.type === 'CONTINUE_END_PHASE') {
      finishEndPhase(state);
    }
  }
}

function continueTriggerStep(state: GameState): void {
  if (state.winner !== null || !state.combat) return;
  const combat = state.combat;
  const seat = combat.attackerSeat;
  const p = state.players[seat];
  const atkSlot = p.stage[combat.attackerSlot];

  if (combat.triggerChecksRemaining <= 0) {
    beginCounterStep(state);
    return;
  }

  state.phase = 'ATTACK_TRIGGER';
  combat.triggerChecksRemaining -= 1;

  const card = takeTopDeckCard(state, seat);
  if (!card) return;
  p.resolution.push(card);
  const def = getCardDef(card.cardId);
  const triggers = def.triggers || [];

  pushLog(
    state,
    seat,
    'TRIGGER_REVEAL',
    `Trigger Check: ${def.name}${triggers.length > 0 ? ` [${triggers.join(' + ')}]` : ''}`,
    { cardId: card.cardId, triggerIcons: triggers }
  );

  let movedToHandByTreasure = false;

  // Apply trigger icons
  const triggerSteps: EffectStep[] = [];
  for (const icon of triggers) {
    if (icon === 'SOUL') {
      if (atkSlot) atkSlot.tempSoul += 1;
    } else if (icon === 'COMEBACK') {
      triggerSteps.push({ kind: 'salvage', count: 1, cardType: 'Character' });
    } else if (icon === 'GATE') {
      triggerSteps.push({ kind: 'salvage', count: 1, cardType: 'Climax' });
    } else if (icon === 'TREASURE') {
      // Gold Bar: return triggered Climax to hand, then optional blind stock 1
      const idx = p.resolution.findIndex(c => c.uid === card.uid);
      if (idx >= 0) {
        const [tr] = p.resolution.splice(idx, 1);
        refreshHiddenUids(state, [tr]);
        p.hand.push(tr);
        movedToHandByTreasure = true;
      }
      triggerSteps.push({ kind: 'blindStock', count: 1 });
    } else if (icon === 'STANDBY') {
      triggerSteps.push({ kind: 'standbySummon', maxLevelOffset: 1 });
    } else if (icon === 'CHOICE') {
      // Salvage a Soul-icon character from Waiting Room (or put into Stock if hand full)
      triggerSteps.push({
        kind: 'salvage',
        count: 1,
        cardType: 'Character',
        requireSoulTrigger: true,
        toZone: p.hand.length >= 7 ? 'stock' : 'hand',
      });
    } else if (icon === 'DRAW') {
      triggerSteps.push({ kind: 'draw', count: 1 });
    } else if (icon === 'POOL') {
      triggerSteps.push({ kind: 'blindStock', count: 1 });
    } else if (icon === 'RETURN') {
      triggerSteps.push({ kind: 'bounceOpponent' });
    } else if (icon === 'SHOT') {
      combat.shotActive = true;
    }
  }

  // Put triggered card into Stock (unless Gold Bar moved it to hand)
  if (!movedToHandByTreasure) {
    const idx = p.resolution.findIndex(c => c.uid === card.uid);
    if (idx >= 0) {
      const [tc] = p.resolution.splice(idx, 1);
      p.stock.push(tc);
    }
  }

  applyPendingRefreshPoints(state, seat);

  // Queue continuation back to trigger step (if twin drive) or counter step
  state.pendingQueue.push({ type: 'CONTINUE_ATTACK_TRIGGER', seat, data: {} });

  if (triggerSteps.length > 0 && !state.pending) {
    executeEffectSteps(state, seat, combat.attackerSlot, card.cardId, triggerSteps, 0);
  }
  advancePendingQueue(state);
}

function beginCounterStep(state: GameState): void {
  if (state.winner !== null || !state.combat) return;
  const combat = state.combat;

  if (combat.attackType !== 'FRONTAL') {
    beginDamageStep(state);
    return;
  }

  state.phase = 'ATTACK_COUNTER';
  const defSeat = combat.defenderSeat;
  const defPlayer = state.players[defSeat];
  const backups = defPlayer.hand.filter(c => canUseBackup(state, defSeat, c.uid).ok);

  if (backups.length === 0) {
    beginDamageStep(state);
    return;
  }

  const oppSlot = opposingCenterSlot(combat.attackerSlot);
  const atkPower = effectivePower(state, combat.attackerSeat, combat.attackerSlot);
  const defPower = effectivePower(state, defSeat, oppSlot);

  const candidates: PendingCandidate[] = [
    ...backups.map(c => {
      const d = getCardDef(c.cardId);
      return {
        id: c.uid,
        uid: c.uid,
        cardId: c.cardId,
        label: `Backup: ${d.name} (+${d.isBackup!.power})`,
        sublabel: `Cost ${d.isBackup!.cost} Stock • ${defPower} -> ${defPower + d.isBackup!.power} vs ${atkPower}`,
      };
    }),
    {
      id: 'pass-counter',
      label: 'Pass Counter Step',
      sublabel: `Current power: ${defPower} vs ${atkPower}`,
    },
  ];

  state.pending = {
    id: `counter-${state.actionCount}-${defSeat}`,
    seat: defSeat,
    kind: 'COUNTER_WINDOW',
    prompt: `Counter Step! Play a Backup to boost defending character (${defPower} vs ${atkPower}), or Pass.`,
    confirmLabel: 'Confirm Counter',
    min: 1,
    max: 1,
    candidates,
    continuation: { type: 'COUNTER_CHOICE', data: { defSeat, defSlot: oppSlot } },
  };
}

function beginDamageStep(state: GameState): void {
  if (state.winner !== null || !state.combat) return;
  const combat = state.combat;
  state.phase = 'ATTACK_DAMAGE';

  const atkSeat = combat.attackerSeat;
  const defSeat = combat.defenderSeat;
  const atkSlot = state.players[atkSeat].stage[combat.attackerSlot];
  const soul = effectiveSoul(state, atkSeat, combat.attackerSlot, combat.attackType);
  combat.damageToDeal = soul;

  if (soul > 0) {
    const res = dealDamage(state, defSeat, soul, atkSeat, false, atkSlot?.card.cardId);
    combat.damageCancelled = res.cancelled;

    // SHOT trigger burn 1 on cancel!
    if (res.cancelled && combat.shotActive && state.winner === null) {
      pushLog(state, atkSeat, 'BURN_DAMAGE', `SHOT Trigger activates! Deals 1 burn damage!`);
      dealDamage(state, defSeat, 1, atkSeat, true, atkSlot?.card.cardId);
    }

    // Card on-cancel burn (e.g. Chainsaw Man)
    if (res.cancelled && atkSlot?.onCancelBurn && !atkSlot.onCancelBurn.used && state.winner === null) {
      atkSlot.onCancelBurn.used = true;
      for (let t = 0; t < atkSlot.onCancelBurn.times; t++) {
        if (state.winner !== null) break;
        dealDamage(state, defSeat, atkSlot.onCancelBurn.amount, atkSeat, true, atkSlot.card.cardId);
      }
    }
  }

  state.pendingQueue.push({ type: 'CONTINUE_ATTACK_BATTLE', seat: atkSeat, data: {} });
  advancePendingQueue(state);
}

function beginBattleStep(state: GameState): void {
  if (state.winner !== null || !state.combat) return;
  const combat = state.combat;
  const atkSeat = combat.attackerSeat;
  const defSeat = combat.defenderSeat;
  const atkSlotIdx = combat.attackerSlot;
  const defSlotIdx = opposingCenterSlot(atkSlotIdx);

  if (combat.attackType === 'FRONTAL') {
    state.phase = 'ATTACK_BATTLE';
    const atkSt = state.players[atkSeat].stage[atkSlotIdx];
    const defSt = state.players[defSeat].stage[defSlotIdx];

    if (atkSt && defSt) {
      const atkP = effectivePower(state, atkSeat, atkSlotIdx);
      const defP = effectivePower(state, defSeat, defSlotIdx);
      const atkName = getCardDef(atkSt.card.cardId).name;
      const defName = getCardDef(defSt.card.cardId).name;

      let atkRev = false;
      let defRev = false;
      if (atkP > defP) {
        if (!defSt.cannotReverseUntilOppTurn) {
          defSt.pose = 'REVERSE';
          defRev = true;
        }
        pushLog(state, atkSeat, 'BATTLE_RESULT', `${atkName} (${atkP}) reverses ${defName} (${defP})!`, {
          cardId: atkSt.card.cardId,
          targetCardId: defSt.card.cardId,
          slot: atkSlotIdx,
          targetSlot: defSlotIdx,
        });
      } else if (defP > atkP) {
        if (!atkSt.cannotReverseUntilOppTurn) {
          atkSt.pose = 'REVERSE';
          atkRev = true;
        }
        pushLog(state, defSeat, 'BATTLE_RESULT', `${defName} (${defP}) holds and reverses ${atkName} (${atkP})!`, {
          cardId: defSt.card.cardId,
          targetCardId: atkSt.card.cardId,
          slot: defSlotIdx,
          targetSlot: atkSlotIdx,
        });
      } else {
        if (!atkSt.cannotReverseUntilOppTurn) {
          atkSt.pose = 'REVERSE';
          atkRev = true;
        }
        if (!defSt.cannotReverseUntilOppTurn) {
          defSt.pose = 'REVERSE';
          defRev = true;
        }
        pushLog(state, atkSeat, 'BATTLE_RESULT', `Power tie (${atkP} vs ${defP}) — both ${atkName} and ${defName} are Reversed!`, {
          cardId: atkSt.card.cardId,
          targetCardId: defSt.card.cardId,
          slot: atkSlotIdx,
          targetSlot: defSlotIdx,
        });
      }

      if (defRev) {
        triggerCardAutos(state, atkSeat, atkSlotIdx, atkSt.card.cardId, 'onReverseOpponent');
        triggerCardAutos(state, defSeat, defSlotIdx, defSt.card.cardId, 'onReversed');
      }
      if (atkRev) {
        triggerCardAutos(state, defSeat, defSlotIdx, defSt.card.cardId, 'onReverseOpponent');
        triggerCardAutos(state, atkSeat, atkSlotIdx, atkSt.card.cardId, 'onReversed');
      }
    }
  }

  // Finish this attack and return to ATTACK_DECLARE
  state.combat = null;
  if (state.winner === null) {
    state.phase = 'ATTACK_DECLARE';
  }
  advancePendingQueue(state);
}

function beginEncoreStep(state: GameState): void {
  if (state.winner !== null) return;
  state.phase = 'ENCORE';
  const active = state.activeSeat;

  // Fire onEncoreStepStart autos
  for (let i = 0; i < 5; i++) {
    const st = state.players[active].stage[i];
    if (st) triggerCardAutos(state, active, i as StageSlotIndex, st.card.cardId, 'onEncoreStepStart');
  }

  state.pendingQueue.push({ type: 'CONTINUE_ENCORE', seat: active, data: {} });
  advancePendingQueue(state);
}

function processNextEncore(state: GameState): void {
  if (state.winner !== null) return;
  // Turn player first, then opponent
  const order: Seat[] = [state.activeSeat, opponent(state.activeSeat)];

  for (const s of order) {
    const p = state.players[s];
    for (let i = 0; i < 5; i++) {
      const st = p.stage[i];
      if (!st || st.pose !== 'REVERSE') continue;
      const slot = i as StageSlotIndex;
      const opts = getEncoreOptions(state, s, slot);
      const def = getCardDef(st.card.cardId);
      if (opts.length === 0) {
        // Auto-send to Waiting Room when no Encore option is payable
        p.stage[slot] = null;
        p.waitingRoom.push(st.card);
        pushLog(state, s, 'ENCORE', `${def.name} leaves Stage to Waiting Room.`, { cardId: st.card.cardId, slot });
        triggerCardAutos(state, s, null, st.card.cardId, 'onStageToWR');
        state.pendingQueue.push({ type: 'CONTINUE_ENCORE', seat: state.activeSeat, data: {} });
        advancePendingQueue(state);
        return;
      }

      // Prompt owner for Encore choice
      const candidates: PendingCandidate[] = [
        { id: 'send-wr', cardId: st.card.cardId, label: `Send ${def.name} to Waiting Room`, sublabel: 'No cost' },
        ...opts.map(o => ({ id: o.id, cardId: st.card.cardId, label: o.label, sublabel: `Keep ${def.name} as REST` })),
      ];
      state.pending = {
        id: `encore-${state.actionCount}-${s}-${slot}`,
        seat: s,
        kind: 'ENCORE_WINDOW',
        prompt: `Encore Step: ${def.name} was Reversed. Pay Encore to keep it on Stage as REST, or send to Waiting Room?`,
        confirmLabel: 'Confirm Encore',
        min: 1,
        max: 1,
        candidates,
        continuation: { type: 'ENCORE_CHOICE', data: { seat: s, slot } },
      };
      return;
    }
  }

  // All Reversed characters resolved -> End Phase!
  beginEndPhase(state);
}

function beginEndPhase(state: GameState): void {
  if (state.winner !== null) return;
  state.phase = 'END';
  const seat = state.activeSeat;
  const p = state.players[seat];

  // Move Climax to Waiting Room
  if (p.climax) {
    p.waitingRoom.push(p.climax);
    p.climax = null;
  }

  // Clear until-end-of-turn buffs on both sides
  for (const pl of state.players) {
    for (const st of pl.stage) {
      if (!st) continue;
      st.tempPower = 0;
      st.tempSoul = 0;
    }
  }

  // Hand size limit check (default 7)
  const lim = handLimit(state, seat);
  if (p.hand.length > lim) {
    const excess = p.hand.length - lim;
    state.pending = {
      id: `handlim-${state.actionCount}-${seat}`,
      seat,
      kind: 'HAND_DISCARD',
      prompt: `End Phase Hand Limit (${lim}): Discard ${excess} card(s) to Waiting Room.`,
      confirmLabel: `Discard ${excess} Card${excess > 1 ? 's' : ''}`,
      min: excess,
      max: excess,
      candidates: p.hand.map(c => {
        const d = getCardDef(c.cardId);
        return { id: c.uid, uid: c.uid, cardId: c.cardId, label: d.name, sublabel: `Lv ${d.level}/${d.cost} ${d.type}` };
      }),
      continuation: { type: 'HAND_LIMIT_DISCARD', data: { seat } },
    };
    return;
  }

  finishEndPhase(state);
}

function finishEndPhase(state: GameState): void {
  if (state.winner !== null) return;
  state.turn += 1;
  beginTurn(state, opponent(state.activeSeat));
}

function handlePendingSubmission(state: GameState, seat: Seat, choiceIds: string[]): ApplyResult {
  const pend = state.pending;
  if (!pend) return { ok: false, state, reason: 'No pending prompt to answer.' };
  if (pend.seat !== seat) return { ok: false, state, reason: 'Waiting on the other player.' };

  const unique = [...new Set(choiceIds)];
  if (unique.length < pend.min || unique.length > pend.max) {
    return { ok: false, state, reason: `Choose between ${pend.min} and ${pend.max} option(s).` };
  }
  const validIds = new Set(pend.candidates.map(c => c.id));
  for (const id of unique) {
    if (!validIds.has(id)) return { ok: false, state, reason: `Invalid choice: ${id}` };
  }

  // Clear pending before running continuation
  state.pending = null;
  const cont = pend.continuation;
  const p = state.players[seat];

  switch (cont.type) {
    case 'MULLIGAN': {
      const toDump = unique;
      let dumpedCount = 0;
      for (const uid of toDump) {
        const idx = p.hand.findIndex(c => c.uid === uid);
        if (idx >= 0) {
          const [card] = p.hand.splice(idx, 1);
          p.waitingRoom.push(card);
          dumpedCount++;
        }
      }
      if (dumpedCount > 0) drawCards(state, seat, dumpedCount, false);
      p.mulliganDone = true;
      pushLog(state, seat, 'MULLIGAN', `${p.name} mulligans ${dumpedCount} card${dumpedCount === 1 ? '' : 's'}.`, {
        amount: dumpedCount,
      });

      const otherSeat = opponent(seat);
      if (!state.players[otherSeat].mulliganDone) {
        openMulliganPrompt(state, otherSeat);
      } else {
        beginTurn(state, state.firstSeat);
      }
      break;
    }
    case 'LEVEL_UP': {
      const chosenUid = unique[0];
      const firstSeven = p.clock.splice(0, 7);
      const chosenIdx = firstSeven.findIndex(c => c.uid === chosenUid);
      const chosen = firstSeven.splice(chosenIdx >= 0 ? chosenIdx : 0, 1)[0];
      p.level.push(chosen);
      p.waitingRoom.push(...firstSeven);
      const def = getCardDef(chosen.cardId);
      pushLog(state, seat, 'LEVEL_UP', `${p.name} LEVELS UP to Level ${p.level.length}! (${def.name} placed in Level Zone)`, {
        cardId: chosen.cardId,
        amount: p.level.length,
      });

      if (p.level.length >= 4) {
        setWinner(state, opponent(seat), `${p.name} reached Level 4!`);
        return { ok: true, state };
      }
      // If still >= 7 clock (overflow), trigger another Level Up
      enqueueLevelUpIfNeeded(state, seat);
      advancePendingQueue(state);
      break;
    }
    case 'OVERPLAY_CONFIRM': {
      const d = cont.data as { cardUid: string; slot: StageSlotIndex };
      if (unique[0] === 'confirm') {
        executePlayCharacter(state, seat, d.cardUid, d.slot);
      }
      break;
    }
    case 'AUTO_CONFIRM': {
      const d = cont.data as { slot: StageSlotIndex | null; cardId: string; ability: AutoAbility; key: string };
      if (unique[0] === 'yes') {
        commitAutoAbility(state, seat, d.slot, d.cardId, d.ability, d.key);
      }
      advancePendingQueue(state);
      break;
    }
    case 'COST_HAND_PAID': {
      const d = cont.data as { slot: StageSlotIndex | null; cardId: string; isClock: boolean; steps: EffectStep[] };
      for (const uid of unique) {
        const idx = p.hand.findIndex(c => c.uid === uid);
        if (idx >= 0) {
          const [card] = p.hand.splice(idx, 1);
          if (d.isClock) p.clock.push(card);
          else p.waitingRoom.push(card);
        }
      }
      if (d.isClock) enqueueLevelUpIfNeeded(state, seat);
      executeEffectSteps(state, seat, d.slot, d.cardId, d.steps, 0);
      advancePendingQueue(state);
      break;
    }
    case 'EFFECT_DISCARD': {
      const d = cont.data as { sourceSlot: StageSlotIndex | null; sourceCardId: string; remainingSteps: EffectStep[] };
      for (const uid of unique) {
        const idx = p.hand.findIndex(c => c.uid === uid);
        if (idx >= 0) {
          const [card] = p.hand.splice(idx, 1);
          p.waitingRoom.push(card);
        }
      }
      executeEffectSteps(state, seat, d.sourceSlot, d.sourceCardId, d.remainingSteps, 0);
      advancePendingQueue(state);
      break;
    }
    case 'EFFECT_SEARCH_DECK': {
      const d = cont.data as { sourceSlot: StageSlotIndex | null; sourceCardId: string; toZone: 'hand' | 'waitingRoom'; remainingSteps: EffectStep[] };
      for (const uid of unique) {
        const idx = p.deck.findIndex(c => c.uid === uid);
        if (idx >= 0) {
          const [card] = p.deck.splice(idx, 1);
          if (d.toZone === 'waitingRoom') p.waitingRoom.push(card);
          else p.hand.push(card);
          pushLog(state, seat, 'SEARCH', `${p.name} searches ${getCardDef(card.cardId).name} from Deck.`, { cardId: card.cardId });
        }
      }
      shuffleInPlace(p.deck, state);
      executeEffectSteps(state, seat, d.sourceSlot, d.sourceCardId, d.remainingSteps, 0);
      advancePendingQueue(state);
      break;
    }
    case 'EFFECT_SALVAGE': {
      const d = cont.data as { sourceSlot: StageSlotIndex | null; sourceCardId: string; toZone: 'hand' | 'stock'; remainingSteps: EffectStep[] };
      for (const uid of unique) {
        const idx = p.waitingRoom.findIndex(c => c.uid === uid);
        if (idx >= 0) {
          const [card] = p.waitingRoom.splice(idx, 1);
          if (d.toZone === 'stock') {
            p.stock.push(card);
            pushLog(state, seat, 'SALVAGE', `${p.name} puts ${getCardDef(card.cardId).name} from WR into Stock.`, { cardId: card.cardId });
          } else {
            refreshHiddenUids(state, [card]);
            p.hand.push(card);
            pushLog(state, seat, 'SALVAGE', `${p.name} salvages ${getCardDef(card.cardId).name} to Hand.`, { cardId: card.cardId });
          }
        }
      }
      executeEffectSteps(state, seat, d.sourceSlot, d.sourceCardId, d.remainingSteps, 0);
      advancePendingQueue(state);
      break;
    }
    case 'EFFECT_LOOK_TOP': {
      const d = cont.data as { sourceSlot: StageSlotIndex | null; sourceCardId: string; restTo: 'waitingRoom' | 'bottom' | 'top'; remainingSteps: EffectStep[] };
      const held = pend.heldCards ?? [];
      const chosenSet = new Set(unique);
      const rest: CardInstance[] = [];
      for (const card of held) {
        if (chosenSet.has(card.uid)) {
          refreshHiddenUids(state, [card]);
          p.hand.push(card);
          pushLog(state, seat, 'SEARCH', `${p.name} picks ${getCardDef(card.cardId).name} from top cards.`, { cardId: card.cardId });
        } else {
          rest.push(card);
        }
      }
      if (d.restTo === 'top') p.deck.unshift(...rest);
      else if (d.restTo === 'bottom') p.deck.push(...rest);
      else p.waitingRoom.push(...rest);
      applyPendingRefreshPoints(state, seat);
      executeEffectSteps(state, seat, d.sourceSlot, d.sourceCardId, d.remainingSteps, 0);
      advancePendingQueue(state);
      break;
    }
    case 'EFFECT_BUFF_TARGET': {
      const d = cont.data as {
        sourceSlot: StageSlotIndex | null;
        sourceCardId: string;
        targetSeat: Seat;
        power: number;
        soul: number;
        untilOppTurnEnd: boolean;
        remainingSteps: EffectStep[];
      };
      const cand = pend.candidates.find(c => c.id === unique[0]);
      if (cand && cand.slot !== undefined) {
        const st = state.players[d.targetSeat].stage[cand.slot];
        if (st) {
          if (d.untilOppTurnEnd) st.tempPowerOppTurn += d.power;
          else st.tempPower += d.power;
          if (d.soul) st.tempSoul += d.soul;
          pushLog(state, seat, 'BUFF', `${getCardDef(st.card.cardId).name} gets ${d.power >= 0 ? '+' : ''}${d.power} power${d.soul ? ` & +${d.soul} soul` : ''}.`, {
            cardId: st.card.cardId,
            slot: cand.slot,
            amount: d.power,
          });
        }
      }
      executeEffectSteps(state, seat, d.sourceSlot, d.sourceCardId, d.remainingSteps, 0);
      advancePendingQueue(state);
      break;
    }
    case 'EFFECT_BOUNCE_OPP': {
      const d = cont.data as { sourceSlot: StageSlotIndex | null; sourceCardId: string; remainingSteps: EffectStep[] };
      if (unique.length > 0) {
        const cand = pend.candidates.find(c => c.id === unique[0]);
        const oppSeat = opponent(seat);
        const opp = state.players[oppSeat];
        if (cand && cand.slot !== undefined && opp.stage[cand.slot]) {
          const card = opp.stage[cand.slot]!.card;
          opp.stage[cand.slot] = null;
          refreshHiddenUids(state, [card]);
          opp.hand.push(card);
          pushLog(state, seat, 'BATTLE_RESULT', `Wind Bounce! ${getCardDef(card.cardId).name} returns to ${opp.name}'s hand!`, {
            cardId: card.cardId,
            slot: cand.slot,
          });
        }
      }
      executeEffectSteps(state, seat, d.sourceSlot, d.sourceCardId, d.remainingSteps, 0);
      advancePendingQueue(state);
      break;
    }
    case 'EFFECT_STANDBY_PICK': {
      const d = cont.data as { sourceSlot: StageSlotIndex | null; sourceCardId: string; remainingSteps: EffectStep[] };
      if (unique.length > 0) {
        const uid = unique[0];
        const idx = p.waitingRoom.findIndex(c => c.uid === uid);
        if (idx >= 0) {
          const [card] = p.waitingRoom.splice(idx, 1);
          // Place in first open slot (preferring Center Stage for beatsticks, Back Stage for assists)
          const def = getCardDef(card.cardId);
          const isBackAssist = (def.cont || []).some(c => c.kind === 'assistPower' || c.kind === 'assistLevel');
          const prefOrder: StageSlotIndex[] = isBackAssist ? [3, 4, 0, 1, 2] : [0, 1, 2, 3, 4];
          let chosenSlot: StageSlotIndex = prefOrder[0];
          for (const s of prefOrder) {
            if (p.stage[s] === null) {
              chosenSlot = s;
              break;
            }
          }
          if (p.stage[chosenSlot]) {
            p.waitingRoom.push(p.stage[chosenSlot]!.card);
          }
          p.stage[chosenSlot] = makeStageSlot(card, 'REST');
          pushLog(state, seat, 'PLAY_CHAR', `STANDBY summons ${def.name} onto Slot ${chosenSlot + 1} as REST!`, {
            cardId: card.cardId,
            slot: chosenSlot,
          });
        }
      }
      executeEffectSteps(state, seat, d.sourceSlot, d.sourceCardId, d.remainingSteps, 0);
      advancePendingQueue(state);
      break;
    }
    case 'COUNTER_CHOICE': {
      const d = cont.data as { defSeat: Seat; defSlot: StageSlotIndex };
      const pick = unique[0];
      if (pick !== 'pass-counter' && state.combat) {
        const dp = state.players[d.defSeat];
        const idx = dp.hand.findIndex(c => c.uid === pick);
        if (idx >= 0) {
          const [card] = dp.hand.splice(idx, 1);
          const def = getCardDef(card.cardId);
          payStock(state, d.defSeat, def.isBackup!.cost);
          dp.waitingRoom.push(card);
          state.combat.backupUsed = true;
          const targetSt = dp.stage[d.defSlot];
          if (targetSt) {
            targetSt.tempPower += def.isBackup!.power;
          }
          pushLog(
            state,
            d.defSeat,
            'BACKUP_COUNTER',
            `BACKUP COUNTER! ${def.name} gives +${def.isBackup!.power} power!`,
            { cardId: card.cardId, slot: d.defSlot, amount: def.isBackup!.power }
          );
          triggerCardAutos(state, d.defSeat, null, card.cardId, 'onBackupUsed');
        }
      }
      state.pendingQueue.push({ type: 'CONTINUE_ATTACK_DAMAGE', seat: state.activeSeat, data: {} });
      advancePendingQueue(state);
      break;
    }
    case 'ENCORE_CHOICE': {
      const d = cont.data as { seat: Seat; slot: StageSlotIndex };
      const ep = state.players[d.seat];
      const st = ep.stage[d.slot];
      const pick = unique[0];
      if (st) {
        const def = getCardDef(st.card.cardId);
        if (pick === 'encore-stock' && ep.stock.length >= 3) {
          payStock(state, d.seat, 3);
          st.pose = 'REST';
          pushLog(state, d.seat, 'ENCORE', `${ep.name} pays 3 Stock to Encore ${def.name} as REST!`, {
            cardId: st.card.cardId,
            slot: d.slot,
          });
        } else if (pick === 'encore-discard') {
          const chIdx = ep.hand.findIndex(c => getCardDef(c.cardId).type === 'Character');
          if (chIdx >= 0) {
            const [disc] = ep.hand.splice(chIdx, 1);
            ep.waitingRoom.push(disc);
            st.pose = 'REST';
            pushLog(state, d.seat, 'ENCORE', `${ep.name} discards ${getCardDef(disc.cardId).name} for Character Encore on ${def.name}!`, {
              cardId: st.card.cardId,
              slot: d.slot,
            });
          } else {
            ep.stage[d.slot] = null;
            ep.waitingRoom.push(st.card);
          }
        } else {
          ep.stage[d.slot] = null;
          ep.waitingRoom.push(st.card);
          pushLog(state, d.seat, 'ENCORE', `${def.name} sent to Waiting Room.`, {
            cardId: st.card.cardId,
            slot: d.slot,
          });
          triggerCardAutos(state, d.seat, null, st.card.cardId, 'onStageToWR');
        }
      }
      state.pendingQueue.push({ type: 'CONTINUE_ENCORE', seat: state.activeSeat, data: {} });
      advancePendingQueue(state);
      break;
    }
    case 'HAND_LIMIT_DISCARD': {
      for (const uid of unique) {
        const idx = p.hand.findIndex(c => c.uid === uid);
        if (idx >= 0) {
          const [card] = p.hand.splice(idx, 1);
          p.waitingRoom.push(card);
        }
      }
      finishEndPhase(state);
      break;
    }
  }

  return { ok: true, state };
}

function executePlayCharacter(state: GameState, seat: Seat, cardUid: string, slot: StageSlotIndex): void {
  const p = state.players[seat];
  const idx = p.hand.findIndex(c => c.uid === cardUid);
  if (idx < 0) return;
  const [card] = p.hand.splice(idx, 1);
  const def = getCardDef(card.cardId);

  if (def.cost > 0) payStock(state, seat, def.cost);

  const prev = p.stage[slot];
  if (prev) {
    p.waitingRoom.push(prev.card);
    pushLog(state, seat, 'OVERPLAY', `${p.name} overplays ${getCardDef(prev.card.cardId).name} with ${def.name} on Slot ${slot + 1}.`, {
      cardId: card.cardId,
      targetCardId: prev.card.cardId,
      slot,
    });
    triggerCardAutos(state, seat, null, prev.card.cardId, 'onStageToWR');
  } else {
    pushLog(state, seat, 'PLAY_CHAR', `${p.name} plays ${def.name} onto ${slot <= 2 ? 'Center' : 'Back'} Slot ${slot + 1}.`, {
      cardId: card.cardId,
      slot,
    });
  }

  p.stage[slot] = makeStageSlot(card, 'STAND');
  triggerCardAutos(state, seat, slot, card.cardId, 'onPlayHand');
  triggerCardAutos(state, seat, slot, card.cardId, 'onPlayStage');
  advancePendingQueue(state);
}

export function apply(prevState: GameState, action: GameAction): ApplyResult {
  if (prevState.winner !== null) {
    return { ok: false, state: prevState, reason: 'Match is already finished.' };
  }

  const state = cloneState(prevState);
  state.actionCount += 1;

  if (action.type === 'SUBMIT_PENDING') {
    const res = handlePendingSubmission(state, action.seat, action.choiceIds);
    return res.ok ? res : { ok: false, state: prevState, reason: res.reason };
  }

  if (state.pending) {
    return { ok: false, state: prevState, reason: 'Resolve the current prompt first.' };
  }
  if (action.seat !== state.activeSeat) {
    return { ok: false, state: prevState, reason: "It is not your turn." };
  }

  const seat = action.seat;
  const p = state.players[seat];

  switch (action.type) {
    case 'CLOCK_CARD': {
      if (state.phase !== 'CLOCK') return { ok: false, state: prevState, reason: 'Not in Clock Phase.' };
      const idx = p.hand.findIndex(c => c.uid === action.cardUid);
      if (idx < 0) return { ok: false, state: prevState, reason: 'Card not in hand.' };
      const [card] = p.hand.splice(idx, 1);
      p.clock.push(card);
      const def = getCardDef(card.cardId);
      pushLog(state, seat, 'CLOCK', `${p.name} Clocks ${def.name} (${p.clock.length}/7) and draws 2 cards.`, {
        cardId: card.cardId,
        amount: p.clock.length,
      });
      enqueueLevelUpIfNeeded(state, seat);
      drawCards(state, seat, 2, false);
      if (state.winner === null) {
        state.phase = 'MAIN';
        pushLog(state, seat, 'PHASE_CHANGE', `Main Phase — play Characters, Events, Move Stage, or use ACT abilities.`);
      }
      advancePendingQueue(state);
      return { ok: true, state };
    }
    case 'SKIP_CLOCK': {
      if (state.phase !== 'CLOCK') return { ok: false, state: prevState, reason: 'Not in Clock Phase.' };
      state.phase = 'MAIN';
      pushLog(state, seat, 'PHASE_CHANGE', `${p.name} skips Clock -> Main Phase.`);
      return { ok: true, state };
    }
    case 'PLAY_CHARACTER': {
      const chk = canPlayCharacter(state, seat, action.cardUid, action.slot);
      if (!chk.ok) return { ok: false, state: prevState, reason: chk.reason };
      if (chk.isOverplay && !action.confirmOverplay) {
        const card = p.hand.find(c => c.uid === action.cardUid)!;
        const newDef = getCardDef(card.cardId);
        const oldDef = getCardDef(p.stage[action.slot]!.card.cardId);
        state.pending = {
          id: `overplay-${state.actionCount}`,
          seat,
          kind: 'OVERPLAY_CONFIRM',
          prompt: `Replace ${oldDef.name} on Slot ${action.slot + 1} with ${newDef.name}? (${oldDef.name} goes to Waiting Room.)`,
          confirmLabel: `Replace & Play ${newDef.name}`,
          min: 1,
          max: 1,
          candidates: [
            { id: 'confirm', cardId: card.cardId, label: `Replace & Play ${newDef.name}`, sublabel: `Sends ${oldDef.name} to Waiting Room` },
            { id: 'cancel', label: 'Cancel', sublabel: 'Keep hand card' },
          ],
          continuation: { type: 'OVERPLAY_CONFIRM', data: { cardUid: action.cardUid, slot: action.slot } },
        };
        return { ok: true, state };
      }
      executePlayCharacter(state, seat, action.cardUid, action.slot);
      return { ok: true, state };
    }
    case 'MOVE_STAGE': {
      if (state.phase !== 'MAIN') return { ok: false, state: prevState, reason: 'Can only move Stage characters in Main Phase.' };
      if (action.fromSlot === action.toSlot) return { ok: false, state: prevState, reason: 'Select a different destination slot.' };
      if (!p.stage[action.fromSlot] && !p.stage[action.toSlot]) {
        return { ok: false, state: prevState, reason: 'No character to move.' };
      }
      const tmp = p.stage[action.toSlot];
      p.stage[action.toSlot] = p.stage[action.fromSlot];
      p.stage[action.fromSlot] = tmp;
      const movedCard = p.stage[action.toSlot]?.card ?? p.stage[action.fromSlot]?.card;
      pushLog(state, seat, 'MOVE_CHAR', `${p.name} swaps Stage slots ${action.fromSlot + 1} and ${action.toSlot + 1}.`, {
        cardId: movedCard?.cardId,
        slot: action.toSlot,
      });
      return { ok: true, state };
    }
    case 'PLAY_EVENT': {
      const chk = canPlayEvent(state, seat, action.cardUid);
      if (!chk.ok) return { ok: false, state: prevState, reason: chk.reason };
      const idx = p.hand.findIndex(c => c.uid === action.cardUid);
      const [card] = p.hand.splice(idx, 1);
      const def = getCardDef(card.cardId);
      if (def.cost > 0) payStock(state, seat, def.cost);
      p.waitingRoom.push(card);
      pushLog(state, seat, 'PLAY_EVENT', `${p.name} plays Event: ${def.name}!`, { cardId: card.cardId });
      triggerCardAutos(state, seat, null, card.cardId, 'onPlayHand');
      advancePendingQueue(state);
      return { ok: true, state };
    }
    case 'USE_ACT': {
      const chk = canUseAct(state, seat, action.slot, action.actIndex);
      if (!chk.ok) return { ok: false, state: prevState, reason: chk.reason };
      const st = p.stage[action.slot]!;
      const def = getCardDef(st.card.cardId);
      const act = def.act![action.actIndex];

      payCostImmediate(state, seat, action.slot, act.cost);

      if (act.kind === 'brainstorm') {
        const flipN = act.flipCount ?? 4;
        let cxHits = 0;
        const flippedNames: string[] = [];
        for (let i = 0; i < flipN; i++) {
          const c = takeTopDeckCard(state, seat);
          if (!c) break;
          const d = getCardDef(c.cardId);
          flippedNames.push(d.name);
          p.waitingRoom.push(c);
          if (d.type === 'Climax') cxHits++;
        }
        applyPendingRefreshPoints(state, seat);
        pushLog(
          state,
          seat,
          'BRAINSTORM',
          `Brainstorm (${def.name}): flipped ${flipN}, hit ${cxHits} Climax${cxHits === 1 ? '' : 'es'}!`,
          { cardId: st.card.cardId, slot: action.slot, amount: cxHits }
        );
        if (cxHits > 0) {
          const reward = act.brainstormReward ?? 'salvage';
          const steps: EffectStep[] = [];
          if (reward === 'search') steps.push({ kind: 'searchDeck', count: cxHits, cardType: 'Character' });
          else if (reward === 'draw') steps.push({ kind: 'draw', count: cxHits });
          else steps.push({ kind: 'salvage', count: cxHits, cardType: 'Character' });
          executeEffectSteps(state, seat, action.slot, st.card.cardId, steps, 0);
        }
      } else {
        pushLog(state, seat, 'ACT_ABILITY', `${def.name} activates ${act.label}!`, {
          cardId: st.card.cardId,
          slot: action.slot,
        });
        if (act.steps) {
          executeEffectSteps(state, seat, action.slot, st.card.cardId, act.steps, 0);
        }
      }
      advancePendingQueue(state);
      return { ok: true, state };
    }
    case 'ADVANCE_PHASE': {
      if (state.phase === 'MAIN') {
        state.phase = 'CLIMAX';
        pushLog(state, seat, 'PHASE_CHANGE', `Climax Phase — play a Climax or proceed to Attack Phase.`);
        return { ok: true, state };
      }
      return { ok: false, state: prevState, reason: 'Cannot advance from this phase.' };
    }
    case 'PLAY_CLIMAX': {
      const chk = canPlayClimax(state, seat, action.cardUid);
      if (!chk.ok) return { ok: false, state: prevState, reason: chk.reason };
      const idx = p.hand.findIndex(c => c.uid === action.cardUid);
      const [card] = p.hand.splice(idx, 1);
      const def = getCardDef(card.cardId);
      p.climax = card;
      pushLog(state, seat, 'PLAY_CLIMAX', `CLIMAX! ${p.name} plays "${def.name}"!`, {
        cardId: card.cardId,
        triggerIcons: def.triggers,
        side: p.side,
      });

      // Fire Climax's own onPlayHand (e.g. Standby placement!)
      triggerCardAutos(state, seat, null, card.cardId, 'onPlayHand');
      // Fire stage characters' onClimaxPlaced
      for (let i = 0; i < 5; i++) {
        const st = p.stage[i];
        if (st) triggerCardAutos(state, seat, i as StageSlotIndex, st.card.cardId, 'onClimaxPlaced');
      }

      enterAttackPhase(state, seat);
      return { ok: true, state };
    }
    case 'SKIP_CLIMAX': {
      if (state.phase !== 'CLIMAX') return { ok: false, state: prevState, reason: 'Not in Climax Phase.' };
      enterAttackPhase(state, seat);
      return { ok: true, state };
    }
    case 'DECLARE_ATTACK': {
      const chk = canDeclareAttack(state, seat, action.slot, action.attackType);
      if (!chk.ok) return { ok: false, state: prevState, reason: chk.reason };
      const st = p.stage[action.slot]!;
      const def = getCardDef(st.card.cardId);
      st.pose = 'REST';
      st.attackedThisTurn = true;
      p.attacksDeclaredThisTurn += 1;

      const oppSeat = opponent(seat);
      state.combat = {
        attackerSeat: seat,
        attackerSlot: action.slot,
        defenderSeat: oppSeat,
        attackType: action.attackType,
        triggerChecksRemaining: 1,
        shotActive: false,
        backupUsed: false,
        damageToDeal: 0,
        damageCancelled: false,
      };

      pushLog(
        state,
        seat,
        'ATTACK_DECLARE',
        `${def.name} declares ${action.attackType} ATTACK!`,
        {
          cardId: st.card.cardId,
          slot: action.slot,
          targetSlot: opposingCenterSlot(action.slot),
          attackType: action.attackType,
        }
      );

      // Fire attacker's onAttack AUTO & CXCOMBO triggers before Trigger Step
      state.pendingQueue.push({ type: 'CONTINUE_ATTACK_TRIGGER', seat, data: {} });
      triggerCardAutos(state, seat, action.slot, st.card.cardId, 'onAttack');
      advancePendingQueue(state);
      return { ok: true, state };
    }
    case 'END_ATTACK_PHASE': {
      if (state.phase !== 'ATTACK_DECLARE') {
        return { ok: false, state: prevState, reason: 'Can only end Attack Phase between attacks.' };
      }
      beginEncoreStep(state);
      return { ok: true, state };
    }
  }
}

function enterAttackPhase(state: GameState, activeSeat: Seat): void {
  state.phase = 'ATTACK_DECLARE';
  const oppSeat = opponent(activeSeat);
  // Fire opponent's onOppAttackPhaseStart (e.g. Center Runners!)
  const opp = state.players[oppSeat];
  for (let i = 0; i < 3; i++) {
    const st = opp.stage[i];
    if (st) triggerCardAutos(state, oppSeat, i as StageSlotIndex, st.card.cardId, 'onOppAttackPhaseStart');
  }
  pushLog(state, activeSeat, 'PHASE_CHANGE', `Attack Phase — declare attacks with STAND Center Stage characters.`);
  advancePendingQueue(state);
}

// ============================================================
// Hidden-Info View Projection (KB Invariant)
// ============================================================

function projectPlayer(p: PlayerState, isViewer: boolean): PlayerView {
  const deckSorted = isViewer
    ? p.deck.slice().sort((a, b) => {
        const da = getCardDef(a.cardId);
        const db = getCardDef(b.cardId);
        return da.level - db.level || da.name.localeCompare(db.name) || a.uid.localeCompare(b.uid);
      })
    : [];

  const hand: (CardInstance | MaskedCard)[] = isViewer
    ? p.hand.slice()
    : p.hand.map((_, idx) => ({ uid: `opp-hand-${idx}`, hidden: true, owner: p.seat }));

  const stock: (CardInstance | MaskedCard)[] = isViewer
    ? p.stock.slice()
    : p.stock.map((_, idx) => ({ uid: `opp-stock-${idx}`, hidden: true, owner: p.seat }));

  return {
    seat: p.seat,
    name: p.name,
    deckId: p.deckId,
    series: p.series,
    side: p.side,
    deckCount: p.deck.length,
    deckSorted,
    handCount: p.hand.length,
    hand,
    clock: p.clock.slice(),
    level: p.level.slice(),
    stockCount: p.stock.length,
    stock,
    waitingRoom: p.waitingRoom.slice(),
    memory: p.memory.slice(),
    climax: p.climax,
    stage: p.stage.slice(),
    resolution: p.resolution.slice(),
    attacksDeclaredThisTurn: p.attacksDeclaredThisTurn,
  };
}

export function view(state: GameState, viewerSeat: Seat): GameView {
  const pending =
    state.pending && state.pending.seat === viewerSeat
      ? state.pending
      : state.pending
      ? {
          ...state.pending,
          candidates: [],
          heldCards: undefined,
          prompt: `Waiting for ${state.players[state.pending.seat].name}...`,
        }
      : null;

  return {
    viewerSeat,
    turn: state.turn,
    firstSeat: state.firstSeat,
    activeSeat: state.activeSeat,
    phase: state.phase,
    players: [
      projectPlayer(state.players[0], viewerSeat === 0),
      projectPlayer(state.players[1], viewerSeat === 1),
    ],
    combat: state.combat,
    pending,
    winner: state.winner,
    winReason: state.winReason,
    log: state.log.slice(),
    actionCount: state.actionCount,
  };
}

export function makeTrace(
  initial: GameState,
  actions: GameAction[],
  customDecks?: [DeckDef | null, DeckDef | null]
): ReplayTrace {
  return {
    version: initial.version,
    seed: initial.seed,
    firstSeat: initial.firstSeat,
    deckIds: [initial.players[0].deckId, initial.players[1].deckId],
    customDecks,
    actions: actions.slice(),
  };
}

export function replayTrace(trace: ReplayTrace): GameState {
  let state = createMatch({
    seed: trace.seed,
    firstSeat: trace.firstSeat,
    deckIds: trace.deckIds,
    customDecks: trace.customDecks,
  });
  for (const act of trace.actions) {
    const res = apply(state, act);
    if (!res.ok) {
      throw new Error(`Replay diverged at action ${act.type}: ${res.reason}`);
    }
    state = res.state;
  }
  return state;
}

export function countAllCardsForSeat(state: GameState, seat: Seat): number {
  const p = state.players[seat];
  let total =
    p.deck.length +
    p.hand.length +
    p.clock.length +
    p.level.length +
    p.stock.length +
    p.waitingRoom.length +
    p.memory.length +
    p.resolution.length +
    (p.climax ? 1 : 0);
  for (const st of p.stage) if (st) total += 1;
  if (state.pending?.heldCards) {
    for (const c of state.pending.heldCards) if (c.owner === seat) total += 1;
  }
  return total;
}

export { mintUid };
