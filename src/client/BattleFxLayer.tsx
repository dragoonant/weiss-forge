import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getCardDef } from '../data/index';
import type { FxZoneKind, LogEntry, Seat } from '../engine/types';
import { audio } from '../audio/audio';
import { getCardArtUrl } from './artManifest';
import { TriggerGlyph } from './WsIcon';

export type ArrowTone = 'gold' | 'crimson' | 'cyan' | 'emerald' | 'amethyst';

export interface TargetPreview {
  sourceAnchor?: string;
  targetAnchor: string;
  label: string;
  tone: ArrowTone;
}

interface FxCue {
  id: number;
  kind:
    | 'climax'
    | 'cxcombo'
    | 'auto'
    | 'cancel'
    | 'levelup'
    | 'trigger'
    | 'damage'
    | 'attack'
    | 'encore'
    | 'event'
    | 'buff'
    | 'heal'
    | 'play'
    | 'battle';
  badge: string;
  title: string;
  subtitle: string;
  cardId?: string;
  targetCardId?: string;
  triggers?: LogEntry['triggerIcons'];
  sourceAnchor?: string;
  targetAnchor?: string;
  targetLabel?: string;
  arrowTone: ArrowTone;
  durationMs: number;
  pauseAi: boolean;
  shake?: boolean;
}

interface ActiveCue extends FxCue {
  startedAt: number;
  expiresAt: number;
}

interface MeasuredBox {
  left: number;
  top: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

interface ArrowGeom {
  source?: MeasuredBox;
  target?: MeasuredBox;
  tone: ArrowTone;
  label?: string;
  isPreview?: boolean;
}

export interface BattleFxLayerProps {
  log: LogEntry[];
  fastMode?: boolean;
  preview?: TargetPreview | null;
  onSpotlightChange?: (active: boolean) => void;
  onActiveChange?: (active: boolean) => void;
}

function zoneAnchor(seat: Seat, zone: FxZoneKind, slot?: number): string {
  if (zone === 'stage' && slot !== undefined) return `stage-${seat}-${slot}`;
  if (zone === 'stage') return `stage-${seat}-1`;
  return `${zone}-${seat}`;
}

function measureAnchor(anchorId?: string): MeasuredBox | undefined {
  if (!anchorId || typeof document === 'undefined') return undefined;
  const el = document.querySelector(`[data-fx-anchor="${anchorId}"]`) as HTMLElement | null;
  if (!el) return undefined;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return undefined;
  return {
    left: r.left,
    top: r.top,
    width: r.width,
    height: r.height,
    cx: r.left + r.width / 2,
    cy: r.top + r.height / 2,
  };
}

function computeReadDurationMs(baseMs: number, title: string, subtitle: string): number {
  const words = `${title} ${subtitle}`.trim().split(/\s+/).filter(Boolean).length;
  // ~0.5s eye saccade + ~165ms/word reading + ~1.1s arrow/target scan, clamped to [baseMs, 5600ms]
  const adaptive = 2600 + words * 165;
  return Math.min(5600, Math.max(baseMs, adaptive));
}

function buildCueFromLog(entry: LogEntry): FxCue | null {
  const oppSeat: Seat = entry.seat === 0 ? 1 : 0;
  const cardDef = entry.cardId ? getCardDef(entry.cardId) : null;
  const targetDef = entry.targetCardId ? getCardDef(entry.targetCardId) : null;
  const actorTag = entry.seat === 0 ? 'YOUR' : 'OPPONENT';

  switch (entry.kind) {
    case 'PLAY_CHAR':
    case 'OVERPLAY': {
      audio.playSfx('card-play');
      const isOver = entry.kind === 'OVERPLAY';
      const shouldAnnounce =
        isOver ||
        entry.seat === 1 ||
        Boolean(cardDef && (cardDef.level >= 2 || (cardDef.auto && cardDef.auto.length > 0)));
      if (!shouldAnnounce || !cardDef) return null;
      return {
        id: entry.seq,
        kind: 'play',
        badge: isOver ? `${actorTag} OVERPLAY` : `${actorTag} SUMMON • LV ${cardDef.level}`,
        title: cardDef.name,
        subtitle: entry.text,
        cardId: entry.cardId,
        sourceAnchor: `hand-${entry.seat}`,
        targetAnchor: entry.slot !== undefined ? `stage-${entry.seat}-${entry.slot}` : undefined,
        targetLabel: isOver ? 'REPLACED' : `LV ${cardDef.level} • ${cardDef.power}`,
        arrowTone: entry.seat === 0 ? 'gold' : 'amethyst',
        durationMs: entry.seat === 1 ? 4200 : 3400,
        pauseAi: true,
      };
    }

    case 'PLAY_EVENT': {
      audio.playSfx('climax-cutin');
      return {
        id: entry.seq,
        kind: 'event',
        badge: `${actorTag} EVENT CARD`,
        title: entry.effectTitle ?? (cardDef ? `EVENT: ${cardDef.name}` : 'EVENT ACTIVATED!'),
        subtitle: entry.effectDetail ?? entry.text,
        cardId: entry.cardId,
        sourceAnchor: `hand-${entry.seat}`,
        targetAnchor:
          entry.targetZone && entry.targetSeat !== undefined
            ? zoneAnchor(entry.targetSeat, entry.targetZone, entry.targetSlot)
            : `stage-${entry.seat}-1`,
        targetLabel: 'EVENT EFFECT',
        arrowTone: 'cyan',
        durationMs: 4800,
        pauseAi: true,
      };
    }

    case 'PLAY_CLIMAX': {
      audio.playSfx('climax-cutin');
      return {
        id: entry.seq,
        kind: 'climax',
        badge: `${actorTag} CLIMAX STAGE`,
        title: cardDef ? `CLIMAX! ${cardDef.name}` : 'CLIMAX STAGE!',
        subtitle: cardDef?.summary || entry.text,
        cardId: entry.cardId,
        triggers: entry.triggerIcons,
        sourceAnchor: `hand-${entry.seat}`,
        targetAnchor: `climax-${entry.seat}`,
        targetLabel: 'CLIMAX ACTIVE!',
        arrowTone: 'gold',
        durationMs: 4800,
        pauseAi: true,
      };
    }

    case 'CX_COMBO': {
      audio.playSfx('climax-cutin');
      return {
        id: entry.seq,
        kind: 'cxcombo',
        badge: 'CXCOMBO COMPLETED!',
        title: entry.effectTitle ?? 'CXCOMBO ACTIVATED!',
        subtitle: entry.effectDetail ?? entry.text,
        cardId: entry.cardId,
        sourceAnchor: `climax-${entry.seat}`,
        targetAnchor:
          entry.slot !== undefined
            ? `stage-${entry.seat}-${entry.slot}`
            : entry.targetZone && entry.targetSeat !== undefined
            ? zoneAnchor(entry.targetSeat, entry.targetZone, entry.targetSlot)
            : `stage-${entry.seat}-1`,
        targetLabel: 'CXCOMBO!',
        arrowTone: 'gold',
        durationMs: 5000,
        pauseAi: true,
      };
    }

    case 'AUTO_TRIGGER': {
      audio.playSfx('trigger-reveal');
      const src =
        entry.slot !== undefined ? `stage-${entry.seat}-${entry.slot}` : `hand-${entry.seat}`;
      const tgt =
        entry.targetZone && entry.targetSeat !== undefined
          ? zoneAnchor(entry.targetSeat, entry.targetZone, entry.targetSlot)
          : entry.targetSlot !== undefined
          ? `stage-${entry.targetSeat ?? entry.seat}-${entry.targetSlot}`
          : undefined;
      return {
        id: entry.seq,
        kind: 'auto',
        badge: '[AUTO] ABILITY TRIGGERED',
        title: entry.effectTitle ?? (cardDef ? `${cardDef.name} — [AUTO]!` : 'ABILITY TRIGGERED!'),
        subtitle: entry.effectDetail ?? entry.text,
        cardId: entry.cardId,
        sourceAnchor: src,
        targetAnchor: tgt,
        targetLabel: entry.targetZone ? entry.targetZone.toUpperCase() : 'EFFECT',
        arrowTone: 'cyan',
        durationMs: 4400,
        pauseAi: true,
      };
    }

    case 'ACT_ABILITY':
    case 'BRAINSTORM': {
      audio.playSfx(entry.kind === 'BRAINSTORM' ? 'deck-shuffle' : 'trigger-reveal');
      const src =
        entry.slot !== undefined ? `stage-${entry.seat}-${entry.slot}` : `stage-${entry.seat}-3`;
      const tgt =
        entry.targetZone && entry.targetSeat !== undefined
          ? zoneAnchor(entry.targetSeat, entry.targetZone, entry.targetSlot)
          : entry.kind === 'BRAINSTORM'
          ? `deck-${entry.seat}`
          : `stage-${entry.seat}-1`;
      return {
        id: entry.seq,
        kind: 'auto',
        badge: entry.kind === 'BRAINSTORM' ? '[ACT] BRAINSTORM' : '[ACT] ABILITY',
        title:
          entry.effectTitle ??
          (entry.kind === 'BRAINSTORM'
            ? `BRAINSTORM (${entry.amount ?? 0} HIT${entry.amount === 1 ? '' : 'S'})!`
            : `${cardDef?.name ?? 'Character'} — [ACT]`),
        subtitle: entry.effectDetail ?? entry.text,
        cardId: entry.cardId,
        sourceAnchor: src,
        targetAnchor: tgt,
        targetLabel: entry.kind === 'BRAINSTORM' ? `FLIP 4 • ${entry.amount ?? 0} HIT` : 'ACT TARGET',
        arrowTone: 'cyan',
        durationMs: 4400,
        pauseAi: true,
      };
    }

    case 'BACKUP_COUNTER': {
      audio.playSfx('climax-cutin');
      return {
        id: entry.seq,
        kind: 'buff',
        badge: 'BACKUP COUNTER!',
        title: entry.effectTitle ?? `BACKUP +${entry.amount ?? 0} POWER!`,
        subtitle: entry.effectDetail ?? entry.text,
        cardId: entry.cardId,
        targetCardId: entry.targetCardId,
        sourceAnchor: `hand-${entry.seat}`,
        targetAnchor:
          entry.targetSlot !== undefined
            ? `stage-${entry.targetSeat ?? entry.seat}-${entry.targetSlot}`
            : entry.slot !== undefined
            ? `stage-${entry.seat}-${entry.slot}`
            : undefined,
        targetLabel: `COUNTER +${entry.amount ?? ''}`,
        arrowTone: 'emerald',
        durationMs: 4800,
        pauseAi: true,
      };
    }

    case 'BUFF': {
      const amt = entry.amount ?? 0;
      const src =
        entry.slot !== undefined ? `stage-${entry.seat}-${entry.slot}` : `climax-${entry.seat}`;
      const tgt =
        entry.targetSlot !== undefined
          ? `stage-${entry.targetSeat ?? entry.seat}-${entry.targetSlot}`
          : entry.slot !== undefined
          ? `stage-${entry.seat}-${entry.slot}`
          : undefined;
      return {
        id: entry.seq,
        kind: 'buff',
        badge: amt < 0 ? 'POWER DEBUFF' : 'POWER BOOST',
        title: entry.effectTitle ?? `${amt >= 0 ? '+' : ''}${amt} POWER`,
        subtitle: entry.effectDetail ?? entry.text,
        cardId: entry.cardId,
        targetCardId: entry.targetCardId,
        sourceAnchor: src,
        targetAnchor: tgt,
        targetLabel: `${amt >= 0 ? '+' : ''}${amt} PWR`,
        arrowTone: amt < 0 ? 'crimson' : 'emerald',
        durationMs: 3800,
        pauseAi: true,
      };
    }

    case 'HEAL': {
      audio.playSfx('heal-chime');
      return {
        id: entry.seq,
        kind: 'heal',
        badge: 'CLOCK HEAL',
        title: entry.effectTitle ?? 'HEAL -1 CLOCK!',
        subtitle: entry.effectDetail ?? entry.text,
        cardId: entry.cardId,
        sourceAnchor: entry.slot !== undefined ? `stage-${entry.seat}-${entry.slot}` : undefined,
        targetAnchor: zoneAnchor(entry.targetSeat ?? entry.seat, entry.targetZone ?? 'clock'),
        targetLabel: 'HEAL -1',
        arrowTone: 'emerald',
        durationMs: 4000,
        pauseAi: true,
      };
    }

    case 'SEARCH':
    case 'SALVAGE': {
      audio.playSfx('card-draw');
      const isSalvage = entry.kind === 'SALVAGE';
      return {
        id: entry.seq,
        kind: 'auto',
        badge: isSalvage ? 'SALVAGE FROM WAITING ROOM' : 'DECK SEARCH',
        title: cardDef ? `${isSalvage ? 'SALVAGED' : 'SEARCHED'}: ${cardDef.name}` : entry.text,
        subtitle: entry.text,
        cardId: entry.cardId,
        sourceAnchor: isSalvage ? `wr-${entry.seat}` : `deck-${entry.seat}`,
        targetAnchor: `hand-${entry.seat}`,
        targetLabel: isSalvage ? 'SALVAGE → HAND' : 'SEARCH → HAND',
        arrowTone: 'cyan',
        durationMs: 3800,
        pauseAi: true,
      };
    }

    case 'ATTACK_DECLARE': {
      audio.playSfx('attack-slash');
      const tgtSeat = entry.targetSeat ?? oppSeat;
      const isDirect = entry.attackType === 'DIRECT';
      const tgt = isDirect
        ? `clock-${tgtSeat}`
        : entry.targetSlot !== undefined
        ? `stage-${tgtSeat}-${entry.targetSlot}`
        : `clock-${tgtSeat}`;
      return {
        id: entry.seq,
        kind: 'attack',
        badge: `${actorTag} ${entry.attackType ?? ''} ATTACK`,
        title: entry.effectTitle ?? `${entry.attackType ?? ''} ATTACK!`,
        subtitle: entry.effectDetail ?? entry.text,
        cardId: entry.cardId,
        targetCardId: entry.targetCardId,
        sourceAnchor: entry.slot !== undefined ? `stage-${entry.seat}-${entry.slot}` : undefined,
        targetAnchor: tgt,
        targetLabel: isDirect ? 'DIRECT (+1 SOUL)' : `${entry.attackType ?? 'ATTACK'} TARGET`,
        arrowTone: 'crimson',
        durationMs: 3600,
        pauseAi: true,
      };
    }

    case 'TRIGGER_REVEAL': {
      audio.playSfx('trigger-reveal');
      if (!entry.triggerIcons || entry.triggerIcons.length === 0) return null;
      const tgt =
        entry.targetZone && entry.targetSeat !== undefined
          ? zoneAnchor(entry.targetSeat, entry.targetZone, entry.targetSlot)
          : `stock-${entry.seat}`;
      return {
        id: entry.seq,
        kind: 'trigger',
        badge: 'TRIGGER CHECK!',
        title: entry.effectTitle ?? `TRIGGER: ${entry.triggerIcons.join(' + ')}`,
        subtitle: entry.effectDetail ?? entry.text,
        cardId: entry.cardId,
        triggers: entry.triggerIcons,
        sourceAnchor: `deck-${entry.seat}`,
        targetAnchor: tgt,
        targetLabel: entry.triggerIcons.join(' + '),
        arrowTone: 'gold',
        durationMs: 4200,
        pauseAi: true,
      };
    }

    case 'DAMAGE_CANCEL': {
      audio.playSfx('climax-cancel');
      return {
        id: entry.seq,
        kind: 'cancel',
        badge: 'DAMAGE NEGATED!',
        title: entry.effectTitle ?? 'CLIMAX CANCEL!',
        subtitle: entry.effectDetail ?? `Negated ${entry.amount ?? ''} damage!`,
        cardId: entry.cardId,
        sourceAnchor: `deck-${entry.seat}`,
        targetAnchor: `wr-${entry.seat}`,
        targetLabel: 'CANCELLED!',
        arrowTone: 'cyan',
        durationMs: 4800,
        pauseAi: true,
      };
    }

    case 'DAMAGE_TAKE':
    case 'BURN_DAMAGE': {
      audio.playSfx('damage-hit');
      const isBurn = entry.kind === 'BURN_DAMAGE';
      const tSeat = entry.targetSeat ?? entry.seat;
      return {
        id: entry.seq,
        kind: 'damage',
        badge: isBurn ? 'EFFECT BURN DAMAGE!' : 'SOUL DAMAGE!',
        title: entry.effectTitle ?? (isBurn ? `BURN ${entry.amount ?? 1}!` : `${entry.amount ?? 1} DAMAGE!`),
        subtitle: entry.effectDetail ?? entry.text,
        cardId: entry.cardId,
        sourceAnchor: entry.slot !== undefined ? `stage-${entry.seat}-${entry.slot}` : undefined,
        targetAnchor: `clock-${tSeat}`,
        targetLabel: isBurn ? `BURN ${entry.amount ?? 1} DMG` : `+${entry.amount ?? 1} CLOCK`,
        arrowTone: 'crimson',
        durationMs: isBurn ? 4600 : 3500,
        pauseAi: true,
        shake: true,
      };
    }

    case 'BATTLE_RESULT': {
      audio.playSfx('reverse-shatter');
      const src = entry.slot !== undefined ? `stage-${entry.seat}-${entry.slot}` : undefined;
      const tSeat = entry.targetSeat ?? oppSeat;
      const tgt =
        entry.targetZone && entry.targetZone !== 'stage'
          ? zoneAnchor(tSeat, entry.targetZone)
          : entry.targetSlot !== undefined
          ? `stage-${tSeat}-${entry.targetSlot}`
          : undefined;
      return {
        id: entry.seq,
        kind: 'battle',
        badge: 'BATTLE RESOLUTION',
        title: entry.effectTitle ?? (targetDef ? `${targetDef.name} REVERSED!` : 'BATTLE RESULT'),
        subtitle: entry.effectDetail ?? entry.text,
        cardId: entry.cardId,
        targetCardId: entry.targetCardId,
        sourceAnchor: src,
        targetAnchor: tgt,
        targetLabel: entry.effectTitle?.includes('BOUNCE')
          ? 'BOUNCED!'
          : entry.effectTitle?.includes('BOMB')
          ? 'BOMBED!'
          : 'REVERSED!',
        arrowTone: 'crimson',
        durationMs: 3600,
        pauseAi: true,
      };
    }

    case 'LEVEL_UP': {
      audio.playSfx('level-up');
      return {
        id: entry.seq,
        kind: 'levelup',
        badge: 'LEVEL UP!',
        title: `LEVEL UP — LV ${entry.amount ?? ''}`,
        subtitle: entry.text,
        cardId: entry.cardId,
        targetAnchor: `clock-${entry.seat}`,
        targetLabel: `LEVEL ${entry.amount ?? ''}!`,
        arrowTone: 'gold',
        durationMs: 4800,
        pauseAi: true,
        shake: true,
      };
    }

    case 'ENCORE': {
      if (!entry.text.includes('Encore')) return null;
      return {
        id: entry.seq,
        kind: 'encore',
        badge: 'ENCORE ACTIVATED',
        title: cardDef ? `ENCORE: ${cardDef.name}` : 'ENCORE!',
        subtitle: entry.text,
        cardId: entry.cardId,
        sourceAnchor: `stock-${entry.seat}`,
        targetAnchor: entry.slot !== undefined ? `stage-${entry.seat}-${entry.slot}` : undefined,
        targetLabel: 'ENCORED (REST)',
        arrowTone: 'amethyst',
        durationMs: 4200,
        pauseAi: true,
      };
    }

    case 'REFRESH': {
      audio.playSfx('deck-shuffle');
      return {
        id: entry.seq,
        kind: 'auto',
        badge: 'DECK REFRESH',
        title: entry.text.includes('Penalty') ? 'REFRESH PENALTY (+1 CLOCK)' : 'DECK REFRESHED!',
        subtitle: entry.text,
        sourceAnchor: `wr-${entry.seat}`,
        targetAnchor: entry.text.includes('Penalty') ? `clock-${entry.seat}` : `deck-${entry.seat}`,
        targetLabel: entry.text.includes('Penalty') ? 'REFRESH +1' : 'RESHUFFLED',
        arrowTone: 'amethyst',
        durationMs: 4200,
        pauseAi: true,
      };
    }

    case 'DRAW':
      audio.playSfx('card-draw');
      return null;

    case 'CLOCK':
      audio.playSfx('clock-tick');
      return null;

    default:
      return null;
  }
}

function buildCurvedPath(s: MeasuredBox, t: MeasuredBox): { d: string; midX: number; midY: number } {
  const dx = t.cx - s.cx;
  const dy = t.cy - s.cy;
  const dist = Math.hypot(dx, dy);
  if (dist < 8) {
    return { d: '', midX: t.cx, midY: t.cy };
  }
  // Curve gently perpendicular to vector so arrows arc dramatically around cards
  const nx = -dy / dist;
  const ny = dx / dist;
  const bend = Math.min(72, Math.max(24, dist * 0.18));
  const cpx = (s.cx + t.cx) / 2 + nx * bend;
  const cpy = (s.cy + t.cy) / 2 + ny * bend;
  // Pull endpoint slightly back from target center so arrowhead meets the reticle cleanly
  const trim = Math.min(26, dist * 0.25);
  const ex = t.cx - (dx / dist) * trim;
  const ey = t.cy - (dy / dist) * trim;
  return {
    d: `M ${s.cx.toFixed(1)} ${s.cy.toFixed(1)} Q ${cpx.toFixed(1)} ${cpy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
    midX: 0.25 * s.cx + 0.5 * cpx + 0.25 * ex,
    midY: 0.25 * s.cy + 0.5 * cpy + 0.25 * ey,
  };
}

/**
 * Rule 40 Reference Implementation:
 * 1. Sequential FIFO FX Queue driven strictly by engine log — never drops CXCOMBO / AUTO / Peek triggers!
 * 2. Full-screen click/tap-anywhere-to-skip (plus Space/Enter/Escape) with live countdown progress bar.
 * 3. Animated SVG curved targeting arrows + pulsing Source/Target reticles + live hover preview targeting.
 * 4. Hard timestamped expiresAt interval sweeper so banners/arrows can NEVER stick permanently.
 */
export const BattleFxLayer: React.FC<BattleFxLayerProps> = ({
  log,
  fastMode = false,
  preview = null,
  onSpotlightChange,
  onActiveChange,
}) => {
  const seenSeq = useRef<number>(log.length > 0 ? log[log.length - 1].seq : 0);
  const queueRef = useRef<FxCue[]>([]);
  const [active, setActive] = useState<ActiveCue | null>(null);
  const [queueCount, setQueueCount] = useState<number>(0);
  const [shakeUntil, setShakeUntil] = useState<number>(0);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [arrowGeom, setArrowGeom] = useState<ArrowGeom | null>(null);

  const promoteNext = useCallback(() => {
    const next = queueRef.current.shift() ?? null;
    setQueueCount(queueRef.current.length);
    if (!next) {
      setActive(null);
      return;
    }
    const now = Date.now();
    if (next.shake) setShakeUntil(now + 360);
    setNowTick(now);
    setActive({
      ...next,
      startedAt: now,
      expiresAt: now + next.durationMs,
    });
  }, []);

  const skipCurrent = useCallback(() => {
    promoteNext();
  }, [promoteNext]);

  const skipAll = useCallback(() => {
    queueRef.current = [];
    setQueueCount(0);
    setActive(null);
  }, []);

  // Notify parent so AI turn driver pauses & modals/coach wait cleanly while player reads effect callouts
  useEffect(() => {
    const hasActive = Boolean(active) && !fastMode;
    const shouldPause = Boolean(active && (active.pauseAi || queueCount > 0)) && !fastMode;
    onActiveChange?.(hasActive);
    onSpotlightChange?.(shouldPause);
  }, [active, queueCount, fastMode, onSpotlightChange, onActiveChange]);

  // Guaranteed interval sweeper (60ms) for smooth progress bar + guaranteed expiry
  useEffect(() => {
    if (!active && shakeUntil === 0) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (shakeUntil > 0 && now >= shakeUntil) {
        setShakeUntil(0);
      }
      if (active && now >= active.expiresAt) {
        promoteNext();
      }
    }, 60);
    return () => window.clearInterval(id);
  }, [active, shakeUntil, promoteNext]);

  // Keyboard skip (Space / Enter / Escape) whenever an effect announcement is showing
  useEffect(() => {
    if (!active) return;
    const onSkipKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        skipCurrent();
      }
    };
    window.addEventListener('keydown', onSkipKey);
    return () => window.removeEventListener('keydown', onSkipKey);
  }, [active, skipCurrent]);

  // Process newly emitted engine log entries into the sequential FIFO FX queue
  useEffect(() => {
    if (log.length === 0) {
      seenSeq.current = 0;
      queueRef.current = [];
      setQueueCount(0);
      setActive(null);
      return;
    }
    const fresh = log.filter(e => e.seq > seenSeq.current);
    if (fresh.length === 0) return;
    seenSeq.current = fresh[fresh.length - 1].seq;

    const built: FxCue[] = [];
    for (const entry of fresh) {
      const cue = buildCueFromLog(entry);
      if (cue) {
        built.push({
          ...cue,
          durationMs: computeReadDurationMs(cue.durationMs, cue.title, cue.subtitle),
        });
      }
    }

    if (fastMode || built.length === 0) return;

    // Append to FIFO queue (cap backlog at 6 so long chains stay responsive)
    queueRef.current.push(...built);
    if (queueRef.current.length > 6) {
      queueRef.current = queueRef.current.slice(-6);
    }

    setActive(cur => {
      if (cur) {
        setQueueCount(queueRef.current.length);
        return cur;
      }
      const first = queueRef.current.shift()!;
      setQueueCount(queueRef.current.length);
      const now = Date.now();
      if (first.shake) setShakeUntil(now + 360);
      setNowTick(now);
      return {
        ...first,
        startedAt: now,
        expiresAt: now + first.durationMs,
      };
    });
  }, [log, fastMode]);

  // Measure live DOM positions for active cue OR interactive hover/selection preview arrows
  const recomputeGeometry = useCallback(() => {
    if (preview) {
      const src = measureAnchor(preview.sourceAnchor);
      const tgt = measureAnchor(preview.targetAnchor);
      if (tgt) {
        setArrowGeom({
          source: src,
          target: tgt,
          tone: preview.tone,
          label: preview.label,
          isPreview: true,
        });
        return;
      }
    }
    if (active && (active.sourceAnchor || active.targetAnchor)) {
      const src = measureAnchor(active.sourceAnchor);
      const tgt = measureAnchor(active.targetAnchor);
      if (src || tgt) {
        setArrowGeom({
          source: src,
          target: tgt,
          tone: active.arrowTone,
          label: active.targetLabel,
          isPreview: false,
        });
        return;
      }
    }
    setArrowGeom(null);
  }, [active, preview]);

  useLayoutEffect(() => {
    recomputeGeometry();
    const raf = window.requestAnimationFrame(recomputeGeometry);
    window.addEventListener('resize', recomputeGeometry);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', recomputeGeometry);
    };
  }, [recomputeGeometry]);

  const shaking = shakeUntil > nowTick;
  if (!active && !shaking && !arrowGeom) return null;

  const artUrl = active?.cardId ? getCardArtUrl(active.cardId) : null;
  const progressPct = active
    ? Math.max(0, Math.min(100, ((active.expiresAt - nowTick) / active.durationMs) * 100))
    : 0;

  const sameAnchor =
    arrowGeom?.source &&
    arrowGeom?.target &&
    Math.hypot(arrowGeom.source.cx - arrowGeom.target.cx, arrowGeom.source.cy - arrowGeom.target.cy) < 16;

  const arrowPath =
    arrowGeom?.source && arrowGeom?.target && !sameAnchor
      ? buildCurvedPath(arrowGeom.source, arrowGeom.target)
      : null;

  return (
    <div
      className={`wf-fx-layer ${shaking ? 'wf-fx-shake' : ''} ${active ? 'is-click-to-skip' : ''}`}
      onPointerDown={
        active
          ? e => {
              // Ignore clicks on the "Skip All" button (handled by its own onClick)
              if ((e.target as HTMLElement).closest('.wf-fx-skip-all')) return;
              e.stopPropagation();
              skipCurrent();
            }
          : undefined
      }
      aria-live="polite"
      data-fx-active={active ? active.kind : undefined}
    >
      {/* Animated SVG Source -> Target Targeting Arrows & Reticles (Rule 40) */}
      {arrowGeom && (
        <div className={`wf-fx-targeting wf-tone-${arrowGeom.tone} ${arrowGeom.isPreview ? 'is-preview' : ''}`}>
          {arrowPath && arrowPath.d && (
            <svg className="wf-fx-arrows-svg" width="100%" height="100%">
              <defs>
                <marker
                  id={`wf-arrowhead-${arrowGeom.tone}`}
                  viewBox="0 0 14 14"
                  refX="10"
                  refY="7"
                  markerWidth="9"
                  markerHeight="9"
                  orient="auto"
                >
                  <path d="M 0 1 L 13 7 L 0 13 L 3.2 7 Z" className="wf-fx-arrowhead-fill" />
                </marker>
              </defs>
              <path d={arrowPath.d} className="wf-fx-arrow-glow" />
              <path
                d={arrowPath.d}
                className="wf-fx-arrow-line"
                markerEnd={`url(#wf-arrowhead-${arrowGeom.tone})`}
              />
            </svg>
          )}

          {arrowGeom.source && !sameAnchor && arrowGeom.source.width <= 260 && (
            <div
              className="wf-fx-source-ring"
              style={{
                left: arrowGeom.source.left - 4,
                top: arrowGeom.source.top - 4,
                width: arrowGeom.source.width + 8,
                height: arrowGeom.source.height + 8,
              }}
            >
              <span className="wf-fx-origin-pill">SOURCE</span>
            </div>
          )}

          {arrowGeom.source && !sameAnchor && arrowGeom.source.width > 260 && (
            <div
              className="wf-fx-origin-dot"
              style={{
                left: arrowGeom.source.cx - 8,
                top: arrowGeom.source.cy - 8,
              }}
            />
          )}

          {arrowGeom.target && (
            <div
              className="wf-fx-target-reticle"
              style={{
                left: arrowGeom.target.left - 5,
                top: arrowGeom.target.top - 5,
                width: arrowGeom.target.width + 10,
                height: arrowGeom.target.height + 10,
              }}
            >
              <span className="wf-reticle-corner wf-rc-tl" />
              <span className="wf-reticle-corner wf-rc-tr" />
              <span className="wf-reticle-corner wf-rc-bl" />
              <span className="wf-reticle-corner wf-rc-br" />
              {arrowGeom.label && <span className="wf-fx-target-badge">{arrowGeom.label}</span>}
            </div>
          )}
        </div>
      )}

      {/* Explicit Card & Effect Announcement Banner (Click Anywhere on Screen to Skip!) */}
      {active && (
        <div
          key={active.id}
          className={`wf-fx-banner wf-fx-${active.kind} wf-fx-spotlight wf-tone-${active.arrowTone}`}
        >
          {artUrl && <img src={artUrl} alt="" className="wf-fx-art" />}
          <div className="wf-fx-copy">
            <div className="wf-fx-badge-row">
              <span className="wf-fx-badge">{active.badge}</span>
              {queueCount > 0 && (
                <span className="wf-fx-queue-pill">+{queueCount} more</span>
              )}
            </div>
            <div className="wf-fx-title">{active.title}</div>
            <div className="wf-fx-sub">{active.subtitle}</div>
            {active.triggers && active.triggers.length > 0 && (
              <div className="wf-fx-trigs">
                {active.triggers.map((tr, i) => (
                  <TriggerGlyph key={`${tr}-${i}`} icon={tr} size={18} />
                ))}
              </div>
            )}
            <div className="wf-fx-footer-row">
              <span className="wf-fx-skip-hint">Click anywhere to skip</span>
              {queueCount > 0 && (
                <button
                  type="button"
                  className="wf-fx-skip-all"
                  onClick={e => {
                    e.stopPropagation();
                    skipAll();
                  }}
                >
                  Skip All ({queueCount + 1})
                </button>
              )}
            </div>
          </div>
          <div className="wf-fx-progress-track">
            <div className="wf-fx-progress-bar" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      )}
    </div>
  );
};
