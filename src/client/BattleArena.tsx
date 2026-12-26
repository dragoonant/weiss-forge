import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getCardDef } from '../data/index';
import {
  canDeclareAttack,
  canPlayCharacter,
  canPlayClimax,
  canPlayEvent,
  canUseAct,
  effectivePower,
  effectiveSoul,
  opposingCenterSlot,
  playerLevel,
} from '../engine/index';
import type {
  CardInstance,
  GameAction,
  GameState,
  GameView,
  StageSlotIndex,
} from '../engine/types';
import { getPlaymatUrl } from './artManifest';
import { BattleFxLayer, type TargetPreview } from './BattleFxLayer';
import { CardBack } from './CardBack';
import { CardFace, type ZoomRequest } from './CardFace';
import { PendingModal, PileViewerModal } from './PendingModal';
import { TutorialCoach } from './TutorialCoach';
import type { TutorialScenarioDef } from './tutorialScenarios';
import { ColorOrb, SideBadge } from './WsIcon';

export interface BattleArenaProps {
  state: GameState;
  gameView: GameView;
  aiThinking: boolean;
  fastMode?: boolean;
  tutorialScenario?: TutorialScenarioDef | null;
  onTutorialComplete?: (scenarioId: string) => void;
  onTutorialReplay?: () => void;
  onTutorialNext?: (nextId: string) => void;
  onExitToDojo?: () => void;
  onSpotlightChange?: (active: boolean) => void;
  onAction: (action: GameAction) => void;
  onZoomStart: (req: ZoomRequest) => void;
  onZoomEnd: () => void;
  onOpenHowTo: () => void;
  onExitToTitle: () => void;
  onToggleMute: () => void;
  muted: boolean;
  toast: string | null;
  onShowToast: (msg: string) => void;
}

interface DragState {
  cardUid: string;
  cardId: string;
  pointerId: number;
  isTouch: boolean;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
}

type PileViewTarget = {
  title: string;
  subtitle: string;
  cards: CardInstance[];
} | null;

const PHASE_STEPS = ['CLOCK', 'MAIN', 'CLIMAX', 'ATTACK', 'END'] as const;

function phaseStepIndex(phase: GameState['phase']): number {
  if (phase === 'CLOCK') return 0;
  if (phase === 'MAIN') return 1;
  if (phase === 'CLIMAX') return 2;
  if (phase.startsWith('ATTACK') || phase === 'ENCORE') return 3;
  return 4;
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  state,
  gameView,
  aiThinking,
  fastMode = false,
  tutorialScenario = null,
  onTutorialComplete,
  onTutorialReplay,
  onTutorialNext,
  onExitToDojo,
  onSpotlightChange,
  onAction,
  onZoomStart,
  onZoomEnd,
  onOpenHowTo,
  onExitToTitle,
  onToggleMute,
  muted,
  toast,
  onShowToast,
}) => {
  const [logOpen, setLogOpen] = useState(false);
  const [pileViewer, setPileViewer] = useState<PileViewTarget>(null);
  const [swapFrom, setSwapFrom] = useState<StageSlotIndex | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [targetPreview, setTargetPreview] = useState<TargetPreview | null>(null);
  const [fxActive, setFxActive] = useState(false);
  const dragRef = useRef<DragState | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const handTrayRef = useRef<HTMLElement | null>(null);
  const [handTrayWidth, setHandTrayWidth] = useState<number>(960);

  const me = gameView.players[0];
  const opp = gameView.players[1];
  const myTurn = gameView.activeSeat === 0 && !gameView.pending && gameView.winner === null;
  const playmatUrl = getPlaymatUrl();
  const tutorialLesson = useMemo(
    () => (tutorialScenario ? tutorialScenario.evaluateCoach(gameView, state) : null),
    [tutorialScenario, gameView, state]
  );
  const tutHighlight = tutorialLesson?.highlight ?? null;

  useEffect(() => {
    if (tutorialScenario && tutorialLesson?.isComplete) {
      onTutorialComplete?.(tutorialScenario.id);
    }
  }, [tutorialScenario, tutorialLesson?.isComplete, onTutorialComplete]);

  // Keyboard shortcut: L toggles Log Drawer, Escape cancels drag & closes overlays; Safari-proof blur/unmount drag cleanup
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'l' || e.key === 'L') {
        if (document.activeElement?.tagName === 'INPUT') return;
        setLogOpen(v => !v);
      } else if (e.key === 'Escape') {
        dragCleanupRef.current?.();
        setLogOpen(false);
        setPileViewer(null);
        setSwapFrom(null);
        onZoomEnd();
      }
    };
    const onBlur = () => {
      dragCleanupRef.current?.();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', onBlur);
    return () => {
      dragCleanupRef.current?.();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', onBlur);
    };
  }, [onZoomEnd]);

  // Gundam Forge M8 Lesson: ResizeObserver separates hand cards cleanly whenever horizontal space permits
  useEffect(() => {
    const el = handTrayRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => setHandTrayWidth(el.clientWidth || window.innerWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Reset swap highlight & hover target preview on phase/turn change
  useEffect(() => {
    setSwapFrom(null);
    setTargetPreview(null);
  }, [gameView.phase, gameView.turn, gameView.actionCount]);

  // Compute playable status for each hand card
  const handLegality = useMemo(() => {
    const map = new Map<string, { ok: boolean; reason?: string; targets: string[] }>();
    for (const h of me.hand) {
      if ('hidden' in h) continue;
      const def = getCardDef(h.cardId);
      if (!myTurn) {
        map.set(h.uid, { ok: false, reason: aiThinking ? 'Waiting for opponent...' : 'Not your action window.', targets: [] });
        continue;
      }
      if (gameView.phase === 'CLOCK') {
        map.set(h.uid, { ok: true, targets: ['clock'] });
        continue;
      }
      if (gameView.phase === 'MAIN') {
        if (def.type === 'Character') {
          const chk = canPlayCharacter(state, 0, h.uid, 0);
          if (chk.ok) map.set(h.uid, { ok: true, targets: ['stage-0', 'stage-1', 'stage-2', 'stage-3', 'stage-4'] });
          else map.set(h.uid, { ok: false, reason: chk.reason, targets: [] });
        } else if (def.type === 'Event') {
          const chk = canPlayEvent(state, 0, h.uid);
          map.set(h.uid, { ok: chk.ok, reason: chk.reason, targets: chk.ok ? ['stage-any'] : [] });
        } else {
          map.set(h.uid, { ok: false, reason: 'Climaxes are played during Climax Phase.', targets: [] });
        }
        continue;
      }
      if (gameView.phase === 'CLIMAX') {
        if (def.type === 'Climax') {
          const chk = canPlayClimax(state, 0, h.uid);
          map.set(h.uid, { ok: chk.ok, reason: chk.reason, targets: chk.ok ? ['climax'] : [] });
        } else {
          map.set(h.uid, { ok: false, reason: 'Only Climax cards can be played in Climax Phase.', targets: [] });
        }
        continue;
      }
      map.set(h.uid, { ok: false, reason: `Cannot play hand cards during ${gameView.phase.replace('_', ' ')}.`, targets: [] });
    }
    return map;
  }, [me.hand, myTurn, aiThinking, gameView.phase, state]);

  // Rule 31: Drag-to-board only! Attach window listeners synchronously in pointerdown
  const beginHandPointerDown = (e: React.PointerEvent, card: CardInstance) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const isTouch = e.pointerType !== 'mouse';
    const threshold = isTouch ? 10 : 6;
    const init: DragState = {
      cardUid: card.uid,
      cardId: card.cardId,
      pointerId: e.pointerId,
      isTouch,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      active: false,
    };
    dragRef.current = init;

    const handleMove = (ev: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      const dist = Math.hypot(ev.clientX - cur.startX, ev.clientY - cur.startY);
      if (!cur.active && dist >= threshold) {
        onZoomEnd();
        const legal = handLegality.get(cur.cardUid);
        if (!legal?.ok) {
          onShowToast(legal?.reason ?? 'Cannot play this card right now.');
          cleanup();
          return;
        }
        cur.active = true;
      }
      if (cur.active) {
        cur.x = ev.clientX;
        cur.y = ev.clientY;
        setDrag({ ...cur });
      }
    };

    const handleUp = (ev: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      const wasActive = cur.active;
      const dropX = ev.clientX;
      const dropY = ev.clientY;
      cleanup();

      if (!wasActive) return;

      // Resolve drop target via elementFromPoint
      const el = document.elementFromPoint(dropX, dropY) as HTMLElement | null;
      const zoneEl = el?.closest('[data-drop-zone]') as HTMLElement | null;
      const handEl = el?.closest('[data-hand-tray]');
      if (handEl) return; // Dropped back on hand -> cancel!

      const zone = zoneEl?.dataset.dropZone;
      const def = getCardDef(cur.cardId);

      if (gameView.phase === 'CLOCK') {
        if (zone === 'clock' || zone?.startsWith('stage') || zone === 'climax' || zone === 'arena') {
          onAction({ type: 'CLOCK_CARD', seat: 0, cardUid: cur.cardUid });
        }
        return;
      }

      if (gameView.phase === 'CLIMAX' && def.type === 'Climax') {
        if (zone === 'climax' || zone?.startsWith('stage') || zone === 'arena') {
          onAction({ type: 'PLAY_CLIMAX', seat: 0, cardUid: cur.cardUid });
        }
        return;
      }

      if (gameView.phase === 'MAIN') {
        if (def.type === 'Event') {
          if (zone && zone !== 'hand') {
            onAction({ type: 'PLAY_EVENT', seat: 0, cardUid: cur.cardUid });
          }
          return;
        }
        if (def.type === 'Character') {
          if (zone && zone.startsWith('stage-')) {
            const slotIdx = Number(zone.replace('stage-', '')) as StageSlotIndex;
            onAction({ type: 'PLAY_CHARACTER', seat: 0, cardUid: cur.cardUid, slot: slotIdx, confirmOverplay: false });
          } else if (zone === 'arena') {
            // Dropped on battlefield -> pick nearest open slot
            const openIdx = me.stage.findIndex(s => s === null);
            if (openIdx >= 0) {
              onAction({ type: 'PLAY_CHARACTER', seat: 0, cardUid: cur.cardUid, slot: openIdx as StageSlotIndex, confirmOverplay: false });
            } else {
              onShowToast('Stage is full — drag onto a specific character slot to replace it.');
            }
          }
        }
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      dragCleanupRef.current = null;
      dragRef.current = null;
      setDrag(null);
    };
    dragCleanupRef.current = cleanup;

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  // Phase advance button metadata (Hearthstone/Dual-Stage metallic orb)
  const phaseButton = useMemo(() => {
    if (gameView.winner !== null) return { label: 'Match Ended', disabled: true, jobsDone: false, act: null as GameAction | null };
    if (!myTurn) return { label: aiThinking ? 'Opponent Turn...' : 'Resolve Prompt', disabled: true, jobsDone: false, act: null as GameAction | null };

    if (gameView.phase === 'CLOCK') {
      return { label: 'Skip Clock → Main', disabled: false, jobsDone: false, act: { type: 'SKIP_CLOCK', seat: 0 } as GameAction };
    }
    if (gameView.phase === 'MAIN') {
      const anyHandPlayable = [...handLegality.values()].some(v => v.ok);
      return { label: 'To Climax Phase', disabled: false, jobsDone: !anyHandPlayable, act: { type: 'ADVANCE_PHASE', seat: 0 } as GameAction };
    }
    if (gameView.phase === 'CLIMAX') {
      const anyCx = [...handLegality.values()].some(v => v.ok);
      return { label: 'To Attack Phase', disabled: false, jobsDone: !anyCx, act: { type: 'SKIP_CLIMAX', seat: 0 } as GameAction };
    }
    if (gameView.phase === 'ATTACK_DECLARE') {
      const anyAtk = [0, 1, 2].some(
        s =>
          canDeclareAttack(state, 0, s as StageSlotIndex, 'DIRECT').ok ||
          canDeclareAttack(state, 0, s as StageSlotIndex, 'FRONTAL').ok
      );
      return { label: anyAtk ? 'End Attack Phase' : 'End Turn → Encore', disabled: false, jobsDone: !anyAtk, act: { type: 'END_ATTACK_PHASE', seat: 0 } as GameAction };
    }
    return { label: 'Waiting...', disabled: true, jobsDone: false, act: null as GameAction | null };
  }, [gameView.winner, gameView.phase, myTurn, aiThinking, handLegality, state]);

  const activeDragDef = drag?.active ? getCardDef(drag.cardId) : null;
  const phaseBannerText = useMemo(() => {
    if (gameView.winner !== null) return gameView.winReason ?? 'Match complete';
    if (gameView.pending) return gameView.pending.prompt;
    if (!myTurn) return `${opp.name} is thinking...`;
    if (gameView.phase === 'CLOCK') return 'Clock Phase: Drag 1 hand card to Clock to draw 2, or click Skip Clock.';
    if (gameView.phase === 'MAIN') return swapFrom !== null ? 'Click another Stage slot to swap positions (or click same slot to cancel).' : 'Main Phase: Drag Characters onto any Stage slot, click a Stage char to swap, or use ACT.';
    if (gameView.phase === 'CLIMAX') return 'Climax Phase: Drag 1 Climax card into Climax Area, or advance to Attack Phase.';
    if (gameView.phase === 'ATTACK_DECLARE') return state.turn === 1 ? 'Attack Phase (Turn 1: Max 1 Attack): Choose Direct, Frontal, or Side on a STAND Center character.' : 'Attack Phase: Choose Direct, Frontal, or Side on your STAND Center Stage characters.';
    return `Phase: ${gameView.phase}`;
  }, [gameView, myTurn, opp.name, swapFrom, state.turn]);

  // Opponent Center Stage visually mirrored [2, 1, 0] and Back Stage [4, 3] so facing slots align vertically!
  const oppCenterOrder: StageSlotIndex[] = [2, 1, 0];
  const oppBackOrder: StageSlotIndex[] = [4, 3];
  const myCenterOrder: StageSlotIndex[] = [0, 1, 2];
  const myBackOrder: StageSlotIndex[] = [3, 4];

  const renderLevelClockTrack = (p: typeof me, seatIdx: 0 | 1) => {
    const lvl = p.level.length;
    const clk = p.clock.length;
    const clockDropHighlight = seatIdx === 0 && drag?.active && gameView.phase === 'CLOCK';
    const clockTutBeacon = seatIdx === 0 && tutHighlight === 'clock';
    const nearLevelUp = clk >= 5;
    return (
      <div
        className={`wf-gauge-panel wf-gauge-${p.side.toLowerCase()} ${nearLevelUp ? 'is-danger-clock' : ''} ${clockDropHighlight ? 'is-drop-ready' : ''} ${clockTutBeacon ? 'wf-tut-beacon' : ''}`}
        data-drop-zone={seatIdx === 0 ? 'clock' : undefined}
        data-fx-anchor={`clock-${seatIdx}`}
        onClick={() =>
          setPileViewer({
            title: `${p.name}'s Clock & Level`,
            subtitle: `Level ${lvl}/4 • Clock ${clk}/7 — Colors active for Level 1+, Events & Climaxes`,
            cards: [...p.level, ...p.clock],
          })
        }
      >
        <div className="wf-gauge-row">
          <span className="wf-gauge-label">LV</span>
          <div className="wf-level-pips">
            {[0, 1, 2].map(idx => {
              const card = p.level[idx];
              return (
                <span key={idx} className={`wf-level-pip ${card ? 'is-filled' : ''}`}>
                  {card ? <ColorOrb color={getCardDef(card.cardId).color} size={10} /> : null}
                </span>
              );
            })}
          </div>
          <strong className="wf-gauge-num">{lvl}</strong>
        </div>
        <div className="wf-gauge-row">
          <span className="wf-gauge-label">CLK</span>
          <div className="wf-clock-pips">
            {[0, 1, 2, 3, 4, 5, 6].map(idx => {
              const card = p.clock[idx];
              return (
                <span key={idx} className={`wf-clock-pip ${card ? 'is-filled' : ''}`}>
                  {card ? <ColorOrb color={getCardDef(card.cardId).color} size={7} /> : null}
                </span>
              );
            })}
          </div>
          <strong className="wf-gauge-num">{clk}/7</strong>
        </div>
      </div>
    );
  };

  const activeClimaxColor =
    me.climax
      ? getCardDef(me.climax.cardId).color.toLowerCase()
      : opp.climax
      ? getCardDef(opp.climax.cardId).color.toLowerCase()
      : null;

  return (
    <div
      className={`wf-arena ${activeClimaxColor ? `wf-climax-aura-${activeClimaxColor}` : ''}`}
      data-drop-zone="arena"
    >
      <div className="wf-arena-backdrop" aria-hidden="true">
        {playmatUrl && (
          <img src={playmatUrl} alt="" className="wf-arena-playmat-img" draggable={false} />
        )}
        <div className="wf-arena-stage-lights" />
        <svg className="wf-arena-arch-svg" viewBox="0 0 1280 720" preserveAspectRatio="none">
          {/* Dual-Stage Theater Proscenium Horizon & Spotlight Framing */}
          <defs>
            <linearGradient id="wf-horizon-g" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(230,198,124,0)" />
              <stop offset="22%" stopColor="rgba(230,198,124,0.58)" />
              <stop offset="50%" stopColor="rgba(255,246,214,0.92)" />
              <stop offset="78%" stopColor="rgba(192,132,252,0.58)" />
              <stop offset="100%" stopColor="rgba(192,132,252,0)" />
            </linearGradient>
          </defs>
          <line x1="80" y1="348" x2="1200" y2="348" stroke="url(#wf-horizon-g)" strokeWidth="2" />
          <line x1="160" y1="354" x2="1120" y2="354" stroke="url(#wf-horizon-g)" strokeWidth="0.9" opacity="0.55" />
          <polygon points="640,328 656,348 640,368 624,348" fill="rgba(20,14,34,0.82)" stroke="#e6c67c" strokeWidth="1.5" />
          <polygon points="640,334 648,348 640,362 632,348" fill="#fde68a" opacity="0.85" />
          {/* Subtle upper/lower theater framing rails */}
          <path d="M 195 56 L 235 56 M 195 56 L 195 92" stroke="rgba(192,132,252,0.45)" strokeWidth="1.5" fill="none" />
          <path d="M 1085 56 L 1045 56 M 1085 56 L 1085 92" stroke="rgba(192,132,252,0.45)" strokeWidth="1.5" fill="none" />
          <path d="M 195 568 L 235 568 M 195 568 L 195 532" stroke="rgba(230,198,124,0.55)" strokeWidth="1.5" fill="none" />
          <path d="M 1085 568 L 1045 568 M 1085 568 L 1085 532" stroke="rgba(230,198,124,0.55)" strokeWidth="1.5" fill="none" />
        </svg>
        <div className="wf-arena-vignette" />
      </div>

      {/* Top HUD Bar */}
      <header className="wf-arena-topbar">
        <div className="wf-player-chip">
          <SideBadge side={opp.side} />
          <span className="wf-player-name">{opp.name}</span>
          <span className="wf-turn-pill">Turn {gameView.turn}</span>
        </div>

        {/* Opponent Arched Dual-Stage SVG Card Backs (Rule 30 & Gundam Forge M8) */}
        <div className="wf-opp-hand-strip" data-fx-anchor="hand-1" aria-label={`Opponent hand: ${opp.handCount} cards`}>
          <span className="wf-opp-hand-kicker">OPP HAND</span>
          <div className="wf-opp-backs-row">
            {opp.hand.map((c, idx) => (
              <CardBack key={c.uid} className="wf-opp-back" style={{ ['--i' as string]: idx }} />
            ))}
          </div>
          <span className="wf-hand-count-tag">{opp.handCount}</span>
        </div>

        <div className="wf-topbar-actions">
          <button type="button" className="wf-icon-btn" onClick={() => setLogOpen(v => !v)}>
            Log ({gameView.log.length})
          </button>
          <button type="button" className="wf-icon-btn" onClick={onToggleMute}>
            {muted ? 'Unmute' : 'Sound'}
          </button>
          <button type="button" className="wf-icon-btn" onClick={onOpenHowTo}>
            Rules
          </button>
          <button type="button" className="wf-icon-btn" onClick={onExitToTitle}>
            Menu
          </button>
        </div>
      </header>

      {/* Main 3-Column Dual-Stage Tabletop */}
      <main className="wf-table-grid">
        {/* LEFT COLUMN: Gauges, Climax Areas & Memory */}
        <aside className="wf-col-left">
          {renderLevelClockTrack(opp, 1)}

          <div className={`wf-climax-box wf-opp-climax ${opp.climax ? 'has-climax' : ''}`} data-fx-anchor="climax-1">
            <span className="wf-zone-tag">Opp Climax</span>
            {opp.climax ? (
              <CardFace cardId={opp.climax.cardId} size="xs" onZoomStart={onZoomStart} onZoomEnd={onZoomEnd} />
            ) : (
              <div className="wf-slot-empty-mini">CX Stage</div>
            )}
          </div>

          <div
            className={`wf-climax-box wf-my-climax ${me.climax ? 'has-climax' : ''} ${drag?.active && gameView.phase === 'CLIMAX' && activeDragDef?.type === 'Climax' ? 'is-drop-ready' : ''} ${tutHighlight === 'climax' ? 'wf-tut-beacon' : ''}`}
            data-drop-zone="climax"
            data-fx-anchor="climax-0"
          >
            <span className="wf-zone-tag">Your Climax</span>
            {me.climax ? (
              <CardFace cardId={me.climax.cardId} size="xs" onZoomStart={onZoomStart} onZoomEnd={onZoomEnd} />
            ) : (
              <div className="wf-slot-empty-mini">{gameView.phase === 'CLIMAX' ? 'Drop CX' : 'CX Stage'}</div>
            )}
          </div>

          {renderLevelClockTrack(me, 0)}
        </aside>

        {/* CENTER COLUMN: Mirrored Opponent Stage + Theater Divider + Player Stage */}
        <section className="wf-col-stage">
          {/* Opponent Back Stage [4, 3] */}
          <div className="wf-stage-row wf-back-row wf-opp-row">
            {oppBackOrder.map(slotIdx => {
              const st = opp.stage[slotIdx];
              return (
                <div key={`opp-b-${slotIdx}`} data-fx-anchor={`stage-1-${slotIdx}`} className={`wf-stage-slot wf-slot-back wf-slot-opp ${st ? 'is-occupied' : ''}`}>
                  {st ? (
                    <CardFace
                      cardId={st.card.cardId}
                      size="sm"
                      pose={st.pose}
                      effectivePower={effectivePower(state, 1, slotIdx)}
                      effectiveSoul={effectiveSoul(state, 1, slotIdx)}
                      onZoomStart={onZoomStart}
                      onZoomEnd={onZoomEnd}
                    />
                  ) : (
                    <span className="wf-slot-ghost">
                      <em className="wf-slot-roman">{slotIdx === 4 ? 'B1' : 'B2'}</em>
                      Opp Back
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Opponent Center Stage [2, 1, 0] */}
          <div className="wf-stage-row wf-center-row wf-opp-row">
            {oppCenterOrder.map(slotIdx => {
              const st = opp.stage[slotIdx];
              const isTarget = gameView.combat && gameView.combat.attackerSeat === 0 && opposingCenterSlot(gameView.combat.attackerSlot) === slotIdx;
              return (
                <div key={`opp-c-${slotIdx}`} data-fx-anchor={`stage-1-${slotIdx}`} className={`wf-stage-slot wf-slot-center wf-slot-opp ${st ? 'is-occupied' : ''} ${isTarget ? 'is-combat-target' : ''}`}>
                  {st ? (
                    <CardFace
                      cardId={st.card.cardId}
                      size="md"
                      pose={st.pose}
                      effectivePower={effectivePower(state, 1, slotIdx)}
                      effectiveSoul={effectiveSoul(state, 1, slotIdx)}
                      onZoomStart={onZoomStart}
                      onZoomEnd={onZoomEnd}
                    />
                  ) : (
                    <span className="wf-slot-ghost">
                      <em className="wf-slot-roman">{slotIdx === 2 ? 'I' : slotIdx === 1 ? 'II' : 'III'}</em>
                      Opp Center
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Dual-Stage Center Divider & Phase Stepper */}
          <div className="wf-stage-divider">
            <div className="wf-phase-strip">
              {PHASE_STEPS.map((label, idx) => (
                <span key={label} className={`wf-phase-chip ${phaseStepIndex(gameView.phase) === idx ? 'is-active' : ''}`}>
                  {label}
                </span>
              ))}
            </div>
            <div className="wf-hint-pill">{toast ?? phaseBannerText}</div>
          </div>

          {/* Player Center Stage [0, 1, 2] */}
          <div className="wf-stage-row wf-center-row wf-my-row">
            {myCenterOrder.map(slotIdx => {
              const st = me.stage[slotIdx];
              const isDropTarget = drag?.active && gameView.phase === 'MAIN' && activeDragDef?.type === 'Character';
              const isSwapSel = swapFrom === slotIdx;
              const canDirect = myTurn && gameView.phase === 'ATTACK_DECLARE' && canDeclareAttack(state, 0, slotIdx, 'DIRECT').ok;
              const canFrontal = myTurn && gameView.phase === 'ATTACK_DECLARE' && canDeclareAttack(state, 0, slotIdx, 'FRONTAL').ok;
              const canSide = myTurn && gameView.phase === 'ATTACK_DECLARE' && canDeclareAttack(state, 0, slotIdx, 'SIDE').ok;
              const def = st ? getCardDef(st.card.cardId) : null;
              const readyActs =
                st && myTurn && gameView.phase === 'MAIN'
                  ? (def?.act || [])
                      .map((a, idx) => ({ a, idx }))
                      .filter(x => x.a.kind !== 'backup' && canUseAct(state, 0, slotIdx, x.idx).ok)
                  : [];

              return (
                <div
                  key={`my-c-${slotIdx}`}
                  data-drop-zone={`stage-${slotIdx}`}
                  data-fx-anchor={`stage-0-${slotIdx}`}
                  className={[
                    'wf-stage-slot',
                    'wf-slot-center',
                    'wf-slot-my',
                    st ? 'is-occupied' : '',
                    isDropTarget ? 'is-drop-ready' : '',
                    (tutHighlight === 'center' && !st) || (tutHighlight === 'swap' && (slotIdx === 0 || slotIdx === 2)) ? 'wf-tut-beacon' : '',
                    isSwapSel ? 'is-swap-selected' : '',
                    swapFrom !== null && swapFrom !== slotIdx ? 'is-swap-target' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => {
                    if (!myTurn || gameView.phase !== 'MAIN') return;
                    if (swapFrom === null) {
                      if (st) setSwapFrom(slotIdx);
                    } else if (swapFrom === slotIdx) {
                      setSwapFrom(null);
                    } else {
                      onAction({ type: 'MOVE_STAGE', seat: 0, fromSlot: swapFrom, toSlot: slotIdx });
                      setSwapFrom(null);
                    }
                  }}
                >
                  {st ? (
                    <>
                      <CardFace
                        cardId={st.card.cardId}
                        size="md"
                        pose={st.pose}
                        effectivePower={effectivePower(state, 0, slotIdx)}
                        effectiveSoul={effectiveSoul(state, 0, slotIdx)}
                        playable={canDirect || canFrontal || readyActs.length > 0}
                        onZoomStart={onZoomStart}
                        onZoomEnd={onZoomEnd}
                      />
                      {(canDirect || canFrontal || canSide) && (
                        <div className="wf-inline-actions" onClick={e => e.stopPropagation()}>
                          {canDirect && (
                            <button
                              type="button"
                              className={`wf-act-pill wf-act-direct ${tutHighlight === 'attack' ? 'wf-tut-beacon' : ''}`}
                              onMouseEnter={() =>
                                setTargetPreview({
                                  sourceAnchor: `stage-0-${slotIdx}`,
                                  targetAnchor: 'clock-1',
                                  label: 'DIRECT (+1 SOUL)',
                                  tone: 'gold',
                                })
                              }
                              onMouseLeave={() => setTargetPreview(null)}
                              onClick={() => {
                                setTargetPreview(null);
                                onAction({ type: 'DECLARE_ATTACK', seat: 0, slot: slotIdx, attackType: 'DIRECT' });
                              }}
                            >
                              Direct (+1S)
                            </button>
                          )}
                          {canFrontal && (
                            <button
                              type="button"
                              className={`wf-act-pill wf-act-frontal ${tutHighlight === 'attack' ? 'wf-tut-beacon' : ''}`}
                              onMouseEnter={() =>
                                setTargetPreview({
                                  sourceAnchor: `stage-0-${slotIdx}`,
                                  targetAnchor: `stage-1-${opposingCenterSlot(slotIdx)}`,
                                  label: 'FRONTAL CLASH',
                                  tone: 'crimson',
                                })
                              }
                              onMouseLeave={() => setTargetPreview(null)}
                              onClick={() => {
                                setTargetPreview(null);
                                onAction({ type: 'DECLARE_ATTACK', seat: 0, slot: slotIdx, attackType: 'FRONTAL' });
                              }}
                            >
                              Frontal
                            </button>
                          )}
                          {canSide && (
                            <button
                              type="button"
                              className="wf-act-pill wf-act-side"
                              onMouseEnter={() =>
                                setTargetPreview({
                                  sourceAnchor: `stage-0-${slotIdx}`,
                                  targetAnchor: `stage-1-${opposingCenterSlot(slotIdx)}`,
                                  label: 'SIDE ATTACK (NO BATTLE)',
                                  tone: 'cyan',
                                })
                              }
                              onMouseLeave={() => setTargetPreview(null)}
                              onClick={() => {
                                setTargetPreview(null);
                                onAction({ type: 'DECLARE_ATTACK', seat: 0, slot: slotIdx, attackType: 'SIDE' });
                              }}
                            >
                              Side
                            </button>
                          )}
                        </div>
                      )}
                      {readyActs.length > 0 && (
                        <div className="wf-inline-actions" onClick={e => e.stopPropagation()}>
                          {readyActs.map(({ a, idx }) => (
                            <button
                              key={idx}
                              type="button"
                              className={`wf-act-pill wf-act-ability ${tutHighlight === 'act' && a.kind === 'brainstorm' ? 'wf-tut-beacon' : ''}`}
                              onClick={() => onAction({ type: 'USE_ACT', seat: 0, slot: slotIdx, actIndex: idx })}
                            >
                              {a.kind === 'brainstorm' ? 'Brainstorm' : 'ACT'}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="wf-slot-ghost">
                      <em className="wf-slot-roman">{slotIdx === 0 ? 'I' : slotIdx === 1 ? 'II' : 'III'}</em>
                      {isDropTarget ? 'Drop Here' : `Center ${slotIdx + 1}`}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Player Back Stage [3, 4] */}
          <div className="wf-stage-row wf-back-row wf-my-row">
            {myBackOrder.map(slotIdx => {
              const st = me.stage[slotIdx];
              const isDropTarget = drag?.active && gameView.phase === 'MAIN' && activeDragDef?.type === 'Character';
              const isSwapSel = swapFrom === slotIdx;
              const def = st ? getCardDef(st.card.cardId) : null;
              const readyActs =
                st && myTurn && gameView.phase === 'MAIN'
                  ? (def?.act || [])
                      .map((a, idx) => ({ a, idx }))
                      .filter(x => x.a.kind !== 'backup' && canUseAct(state, 0, slotIdx, x.idx).ok)
                  : [];

              return (
                <div
                  key={`my-b-${slotIdx}`}
                  data-drop-zone={`stage-${slotIdx}`}
                  data-fx-anchor={`stage-0-${slotIdx}`}
                  className={[
                    'wf-stage-slot',
                    'wf-slot-back',
                    'wf-slot-my',
                    st ? 'is-occupied' : '',
                    isDropTarget ? 'is-drop-ready' : '',
                    tutHighlight === 'back' && !st ? 'wf-tut-beacon' : '',
                    isSwapSel ? 'is-swap-selected' : '',
                    swapFrom !== null && swapFrom !== slotIdx ? 'is-swap-target' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => {
                    if (!myTurn || gameView.phase !== 'MAIN') return;
                    if (swapFrom === null) {
                      if (st) setSwapFrom(slotIdx);
                    } else if (swapFrom === slotIdx) {
                      setSwapFrom(null);
                    } else {
                      onAction({ type: 'MOVE_STAGE', seat: 0, fromSlot: swapFrom, toSlot: slotIdx });
                      setSwapFrom(null);
                    }
                  }}
                >
                  {st ? (
                    <>
                      <CardFace
                        cardId={st.card.cardId}
                        size="sm"
                        pose={st.pose}
                        effectivePower={effectivePower(state, 0, slotIdx)}
                        effectiveSoul={effectiveSoul(state, 0, slotIdx)}
                        playable={readyActs.length > 0}
                        onZoomStart={onZoomStart}
                        onZoomEnd={onZoomEnd}
                      />
                      {readyActs.length > 0 && (
                        <div className="wf-inline-actions" onClick={e => e.stopPropagation()}>
                          {readyActs.map(({ a, idx }) => (
                            <button
                              key={idx}
                              type="button"
                              className={`wf-act-pill wf-act-ability ${tutHighlight === 'act' && a.kind === 'brainstorm' ? 'wf-tut-beacon' : ''}`}
                              onClick={() => onAction({ type: 'USE_ACT', seat: 0, slot: slotIdx, actIndex: idx })}
                            >
                              {a.kind === 'brainstorm' ? 'Brainstorm' : 'ACT'}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="wf-slot-ghost">
                      <em className="wf-slot-roman">{slotIdx === 3 ? 'B1' : 'B2'}</em>
                      {isDropTarget ? 'Drop Support' : `Back ${slotIdx - 2}`}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* RIGHT COLUMN: Clickable Piles (Deck, WR, Stock, Memory) + Metallic Phase Orb */}
        <aside className="wf-col-right">
          {/* Opponent Piles */}
          <div className="wf-pile-cluster">
            <button
              type="button"
              className="wf-pile-tile"
              data-fx-anchor="deck-1"
              onClick={() =>
                onShowToast(`Opponent Deck: ${opp.deckCount} cards remaining (draw order hidden).`)
              }
            >
              <span className="wf-pile-label">Opp Deck</span>
              <strong className="wf-pile-count">{opp.deckCount}</strong>
            </button>
            <button
              type="button"
              className="wf-pile-tile"
              data-fx-anchor="wr-1"
              onClick={() =>
                setPileViewer({
                  title: `${opp.name}'s Waiting Room`,
                  subtitle: 'Ordered oldest to most recent.',
                  cards: opp.waitingRoom,
                })
              }
            >
              <span className="wf-pile-label">Opp WR</span>
              <strong className="wf-pile-count">{opp.waitingRoom.length}</strong>
            </button>
            <button
              type="button"
              className="wf-pile-tile"
              data-fx-anchor="stock-1"
              onClick={() => onShowToast(`Opponent Stock: ${opp.stockCount} cards.`)}
            >
              <span className="wf-pile-label">Opp Stock</span>
              <strong className="wf-pile-count">{opp.stockCount}</strong>
            </button>
            {opp.memory.length > 0 && (
              <button
                type="button"
                className="wf-pile-tile"
                data-fx-anchor="memory-1"
                onClick={() =>
                  setPileViewer({
                    title: `${opp.name}'s Memory`,
                    subtitle: 'Cards exiled in Memory.',
                    cards: opp.memory,
                  })
                }
              >
                <span className="wf-pile-label">Opp Mem</span>
                <strong className="wf-pile-count">{opp.memory.length}</strong>
              </button>
            )}
          </div>

          {/* Tactile Metallic Phase / End-Turn Orb */}
          <button
            type="button"
            className={`wf-phase-orb ${phaseButton.jobsDone ? 'is-jobs-done' : ''} ${tutHighlight === 'phase-orb' ? 'wf-tut-beacon' : ''}`}
            disabled={phaseButton.disabled}
            onClick={() => phaseButton.act && onAction(phaseButton.act)}
          >
            <span className="wf-phase-orb-ring" />
            <span className="wf-phase-orb-text">{phaseButton.label}</span>
          </button>

          {/* Player Piles (Rule 30: clickable sorted Deck, WR, Stock, Memory) */}
          <div className="wf-pile-cluster">
            <button
              type="button"
              className="wf-pile-tile wf-pile-gold"
              data-fx-anchor="deck-0"
              onClick={() =>
                setPileViewer({
                  title: 'Your Deck (Sorted)',
                  subtitle: 'Cards remaining in your deck, sorted so draw order remains secret.',
                  cards: me.deckSorted,
                })
              }
            >
              <span className="wf-pile-label">Deck</span>
              <strong className="wf-pile-count">{me.deckCount}</strong>
            </button>
            <button
              type="button"
              className="wf-pile-tile"
              data-fx-anchor="wr-0"
              onClick={() =>
                setPileViewer({
                  title: 'Your Waiting Room',
                  subtitle: 'Cards in discard order.',
                  cards: me.waitingRoom,
                })
              }
            >
              <span className="wf-pile-label">Waiting Rm</span>
              <strong className="wf-pile-count">{me.waitingRoom.length}</strong>
            </button>
            <button
              type="button"
              className="wf-pile-tile wf-pile-stock"
              data-fx-anchor="stock-0"
              onClick={() =>
                setPileViewer({
                  title: 'Your Stock',
                  subtitle: `Top card pays first. (${me.stockCount} Stock available)`,
                  cards: me.stock.filter((c): c is CardInstance => !('hidden' in c)),
                })
              }
            >
              <span className="wf-pile-label">Stock</span>
              <strong className="wf-pile-count">{me.stockCount}</strong>
            </button>
            <button
              type="button"
              className="wf-pile-tile"
              data-fx-anchor="memory-0"
              onClick={() =>
                setPileViewer({
                  title: 'Your Memory',
                  subtitle: 'Cards compressed in Memory.',
                  cards: me.memory,
                })
              }
            >
              <span className="wf-pile-label">Memory</span>
              <strong className="wf-pile-count">{me.memory.length}</strong>
            </button>
          </div>
        </aside>
      </main>

      {/* BOTTOM TRAY: Centered Fanned Hand with ResizeObserver Positive Separation (Rule 30/31 & Gundam Forge M8) */}
      <footer className="wf-hand-tray" data-hand-tray="true" data-fx-anchor="hand-0" ref={handTrayRef}>
        {(() => {
          const count = me.hand.length;
          const approxCardW = handTrayWidth < 600 ? 70 : handTrayWidth < 920 ? 76 : 86;
          const usableW = Math.max(240, handTrayWidth - 28);
          const totalCardW = count * approxCardW;
          const gapPx =
            count <= 1
              ? 0
              : totalCardW + (count - 1) * 8 <= usableW
              ? 8
              : Math.max(-28, Math.floor((usableW - totalCardW) / (count - 1)));
          return (
            <div className="wf-hand-fan" style={{ ['--wf-hand-gap' as string]: `${gapPx}px` }}>
              {me.hand.map((item, idx) => {
                if ('hidden' in item) return null;
                const legal = handLegality.get(item.uid);
                const isDraggingThis = drag?.active && drag.cardUid === item.uid;
                const total = me.hand.length;
                const mid = (total - 1) / 2;
                const offset = idx - mid;
                const angle = gapPx >= 0 ? Math.max(-5, Math.min(5, offset * 1.1)) : Math.max(-12, Math.min(12, offset * 2.1));
                const dropY = Math.abs(offset) * (gapPx >= 0 ? 1.4 : 2.2);
                return (
                  <div
                    key={item.uid}
                    className={`wf-hand-card-wrap ${isDraggingThis ? 'is-dragging' : ''}`}
                    style={{
                      ['--wf-fan-rot' as string]: `${angle}deg`,
                      ['--wf-fan-y' as string]: `${dropY}px`,
                      zIndex: idx + 1,
                    }}
                  >
                    <CardFace
                      cardId={item.cardId}
                      size="md"
                      playable={!!legal?.ok}
                      disabled={!legal?.ok && myTurn}
                      onZoomStart={onZoomStart}
                      onZoomEnd={onZoomEnd}
                      onPointerDown={e => beginHandPointerDown(e, item)}
                      onClick={() => {
                        // Rule 31: never play on click/tap — show brief drag hint or whyNot!
                        if (legal?.ok) {
                          onShowToast('Drag card onto Stage, Clock, or Climax Area to play.');
                        } else if (legal?.reason) {
                          onShowToast(legal.reason);
                        }
                      }}
                    />
                  </div>
                );
              })}
            </div>
          );
        })()}
      </footer>

      {/* Active Drag Ghost (offset upward on touch so finger doesn't hide card) */}
      {drag?.active && (
        <div
          className="wf-drag-ghost"
          style={{
            left: drag.x,
            top: drag.isTouch ? drag.y - 68 : drag.y - 20,
          }}
        >
          <CardFace cardId={drag.cardId} size="md" playable />
        </div>
      )}

      {/* Log-Driven Kinetic FX Layer, Sequential Effect Callouts & SVG Targeting Arrows (Rules 34 & 40) */}
      <BattleFxLayer
        log={gameView.log}
        fastMode={fastMode}
        preview={targetPreview}
        onSpotlightChange={onSpotlightChange}
        onActiveChange={setFxActive}
      />

      {/* Sliding Log Drawer with Interactive Card Zoom Links (Rule 30 & Gundam Forge M8) */}
      <aside className={`wf-log-drawer ${logOpen ? 'is-open' : ''}`}>
        <div className="wf-log-header">
          <strong>Match Log</strong>
          <button type="button" className="wf-icon-btn" onClick={() => setLogOpen(false)}>
            Close
          </button>
        </div>
        <div className="wf-log-scroll">
          {gameView.log.slice(-120).map(entry => {
            const cardName = entry.cardId ? getCardDef(entry.cardId).name : null;
            const splitIdx = cardName ? entry.text.indexOf(cardName) : -1;
            const triggerLogZoom = (el: HTMLElement, pinned: boolean) => {
              if (!entry.cardId) return;
              onZoomStart({
                cardId: entry.cardId,
                rect: el.getBoundingClientRect(),
                isTouch: pinned,
                pinned,
              });
            };
            return (
              <div key={entry.seq} className={`wf-log-line wf-log-${entry.kind.toLowerCase()}`}>
                <span className="wf-log-turn">T{entry.turn}</span>
                <span>
                  {entry.cardId && cardName && splitIdx >= 0 ? (
                    <>
                      {entry.text.slice(0, splitIdx)}
                      <button
                        type="button"
                        className="wf-log-card-btn"
                        data-log-card-id={entry.cardId}
                        onMouseEnter={e => triggerLogZoom(e.currentTarget, false)}
                        onMouseLeave={onZoomEnd}
                        onClick={e => {
                          e.stopPropagation();
                          triggerLogZoom(e.currentTarget, true);
                        }}
                      >
                        {cardName}
                      </button>
                      {entry.text.slice(splitIdx + cardName.length)}
                    </>
                  ) : entry.cardId && cardName ? (
                    <>
                      {entry.text}{' '}
                      <button
                        type="button"
                        className="wf-log-card-btn"
                        data-log-card-id={entry.cardId}
                        onMouseEnter={e => triggerLogZoom(e.currentTarget, false)}
                        onMouseLeave={onZoomEnd}
                        onClick={e => {
                          e.stopPropagation();
                          triggerLogZoom(e.currentTarget, true);
                        }}
                      >
                        [{cardName}]
                      </button>
                    </>
                  ) : (
                    entry.text
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Guided Interactive Tutorial Coach (steps aside cleanly during active FX callouts) */}
      {tutorialScenario && tutorialLesson && !fxActive && (
        <TutorialCoach
          scenario={tutorialScenario}
          lesson={tutorialLesson}
          onReplay={() => onTutorialReplay?.()}
          onNextScenario={id => onTutorialNext?.(id)}
          onExitToDojo={() => (onExitToDojo ? onExitToDojo() : onExitToTitle())}
        />
      )}

      {/* Pending Interactive Picker Modal (Rule 33 — waits cleanly for triggering effect callout to finish or skip) */}
      {gameView.pending && gameView.pending.seat === 0 && (!fxActive || gameView.pending.kind === 'MULLIGAN') && (
        <PendingModal
          pending={gameView.pending}
          onSubmit={choiceIds => onAction({ type: 'SUBMIT_PENDING', seat: 0, choiceIds })}
          onZoomStart={onZoomStart}
          onZoomEnd={onZoomEnd}
          onTargetPreview={setTargetPreview}
        />
      )}

      {/* Open Information Pile Viewer */}
      {pileViewer && (
        <PileViewerModal
          heading={pileViewer.title}
          subtitle={pileViewer.subtitle}
          cards={pileViewer.cards}
          onClose={() => setPileViewer(null)}
          onZoomStart={onZoomStart}
          onZoomEnd={onZoomEnd}
        />
      )}

      {/* Victory / Defeat Curtain Call Overlay */}
      {gameView.winner !== null && (
        <div className="wf-modal-backdrop" role="dialog" aria-modal="true">
          <div className="wf-modal-panel wf-victory-panel">
            <div className="wf-modal-kicker">Curtain Call • Turn {gameView.turn}</div>
            <h2 className={`wf-victory-title ${gameView.winner === 0 ? 'is-win' : 'is-loss'}`}>
              {gameView.winner === 0 ? 'VICTORY — GRAND ENCORE!' : 'DEFEAT — LEVEL 4 REACHED'}
            </h2>
            <p className="wf-victory-sub">{gameView.winReason}</p>
            <div className="wf-victory-summary">
              <span>Your Level: {playerLevel(state.players[0])} ({state.players[0].clock.length}/7)</span>
              <span>Opponent Level: {playerLevel(state.players[1])} ({state.players[1].clock.length}/7)</span>
            </div>
            <div className="wf-modal-footer">
              <button type="button" className="wf-btn wf-btn-gold" onClick={onExitToTitle}>
                Return to Stage Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
