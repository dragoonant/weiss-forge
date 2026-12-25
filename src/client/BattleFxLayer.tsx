import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getCardDef } from '../data/index';
import type { LogEntry } from '../engine/types';
import { audio } from '../audio/audio';
import { getCardArtUrl } from './artManifest';
import { TriggerGlyph } from './WsIcon';

interface ActiveBanner {
  id: number;
  kind: 'climax' | 'cancel' | 'levelup' | 'trigger' | 'damage' | 'attack' | 'encore' | 'event';
  title: string;
  subtitle: string;
  cardId?: string;
  triggers?: LogEntry['triggerIcons'];
  spotlight: boolean;
  expiresAt: number;
}

export interface BattleFxLayerProps {
  log: LogEntry[];
  fastMode?: boolean;
  onSpotlightChange?: (active: boolean) => void;
}

/**
 * Gundam Forge M8 Lessons:
 * 1. Timestamped expiresAt interval sweeper (never cancelled useEffect([log]) timeouts that leak stuck banners!)
 * 2. Dramatic pulsating Card Spotlight (2.6s for Climaxes, Cancels, Events, Backups, Level Ups, Opponent plays)
 *    with click/tap-anywhere-to-skip and clean AI pause callback.
 */
export const BattleFxLayer: React.FC<BattleFxLayerProps> = ({
  log,
  fastMode = false,
  onSpotlightChange,
}) => {
  const seenSeq = useRef<number>(log.length > 0 ? log[log.length - 1].seq : 0);
  const [banner, setBanner] = useState<ActiveBanner | null>(null);
  const [shakeUntil, setShakeUntil] = useState<number>(0);

  const dismissBanner = useCallback(() => {
    setBanner(null);
  }, []);

  // Notify parent when dramatic spotlight pauses/resumes AI turn driver
  useEffect(() => {
    onSpotlightChange?.(Boolean(banner?.spotlight) && !fastMode);
  }, [banner, fastMode, onSpotlightChange]);

  // Guaranteed interval sweeper so banners and screen-shakes can NEVER stick permanently
  useEffect(() => {
    if (!banner && shakeUntil === 0) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setBanner(prev => (prev && now >= prev.expiresAt ? null : prev));
      setShakeUntil(prev => (prev > 0 && now >= prev ? 0 : prev));
    }, 100);
    return () => window.clearInterval(id);
  }, [banner, shakeUntil]);

  // Allow clicking/tapping anywhere or pressing Space/Escape to skip spotlight immediately
  useEffect(() => {
    if (!banner?.spotlight) return;
    const onSkipKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ') setBanner(null);
    };
    window.addEventListener('keydown', onSkipKey);
    return () => window.removeEventListener('keydown', onSkipKey);
  }, [banner?.spotlight]);

  useEffect(() => {
    if (log.length === 0) {
      seenSeq.current = 0;
      setBanner(null);
      return;
    }
    const fresh = log.filter(e => e.seq > seenSeq.current);
    if (fresh.length === 0) return;
    seenSeq.current = fresh[fresh.length - 1].seq;

    let topBanner: Omit<ActiveBanner, 'expiresAt'> | null = null;
    let triggerShake = false;

    for (const entry of fresh) {
      switch (entry.kind) {
        case 'PLAY_CHAR':
        case 'OVERPLAY':
          audio.playSfx('card-play');
          if (entry.seat === 1 && entry.cardId && !topBanner) {
            const def = getCardDef(entry.cardId);
            if (def.level >= 2) {
              topBanner = {
                id: entry.seq,
                kind: 'attack',
                title: `OPPONENT PLAYS LV ${def.level}`,
                subtitle: `${def.name} (${def.power} PWR / ${def.soul} SOUL)`,
                cardId: entry.cardId,
                spotlight: true,
              };
            }
          }
          break;
        case 'PLAY_EVENT':
          audio.playSfx('climax-cutin');
          topBanner = {
            id: entry.seq,
            kind: 'event',
            title: entry.seat === 1 ? 'OPPONENT EVENT!' : 'EVENT RESOLVED!',
            subtitle: entry.cardId ? getCardDef(entry.cardId).name : entry.text,
            cardId: entry.cardId,
            spotlight: true,
          };
          break;
        case 'DRAW':
          audio.playSfx('card-draw');
          break;
        case 'CLOCK':
          audio.playSfx('clock-tick');
          break;
        case 'PLAY_CLIMAX':
        case 'CX_COMBO':
          audio.playSfx('climax-cutin');
          topBanner = {
            id: entry.seq,
            kind: 'climax',
            title: entry.kind === 'PLAY_CLIMAX' ? 'CLIMAX STAGE!' : 'CLIMAX COMBO!',
            subtitle: entry.cardId ? getCardDef(entry.cardId).name : entry.text,
            cardId: entry.cardId,
            triggers: entry.triggerIcons,
            spotlight: true,
          };
          break;
        case 'TRIGGER_REVEAL':
          audio.playSfx('trigger-reveal');
          if (entry.triggerIcons && entry.triggerIcons.length > 0 && !topBanner) {
            topBanner = {
              id: entry.seq,
              kind: 'trigger',
              title: 'TRIGGER CHECK',
              subtitle: entry.triggerIcons.join(' + '),
              cardId: entry.cardId,
              triggers: entry.triggerIcons,
              spotlight: false,
            };
          }
          break;
        case 'ATTACK_DECLARE':
          audio.playSfx('attack-slash');
          if (!topBanner) {
            topBanner = {
              id: entry.seq,
              kind: 'attack',
              title: `${entry.attackType ?? ''} ATTACK`,
              subtitle: entry.cardId ? getCardDef(entry.cardId).name : entry.text,
              cardId: entry.cardId,
              spotlight: false,
            };
          }
          break;
        case 'DAMAGE_CANCEL':
          audio.playSfx('climax-cancel');
          topBanner = {
            id: entry.seq,
            kind: 'cancel',
            title: 'CLIMAX CANCEL!',
            subtitle: `Negated ${entry.amount ?? ''} damage!`,
            cardId: entry.cardId,
            spotlight: true,
          };
          break;
        case 'DAMAGE_TAKE':
        case 'BURN_DAMAGE':
          audio.playSfx('damage-hit');
          triggerShake = true;
          topBanner = {
            id: entry.seq,
            kind: 'damage',
            title: entry.kind === 'BURN_DAMAGE' ? `BURN ${entry.amount ?? 1}!` : `${entry.amount ?? 1} DAMAGE!`,
            subtitle: entry.text,
            cardId: entry.cardId,
            spotlight: false,
          };
          break;
        case 'LEVEL_UP':
          audio.playSfx('level-up');
          triggerShake = true;
          topBanner = {
            id: entry.seq,
            kind: 'levelup',
            title: `LEVEL UP — LV ${entry.amount ?? ''}`,
            subtitle: entry.text,
            cardId: entry.cardId,
            spotlight: true,
          };
          break;
        case 'BATTLE_RESULT':
          audio.playSfx('reverse-shatter');
          break;
        case 'HEAL':
          audio.playSfx('heal-chime');
          break;
        case 'REFRESH':
        case 'BRAINSTORM':
          audio.playSfx('deck-shuffle');
          break;
        case 'BACKUP_COUNTER':
          audio.playSfx('climax-cutin');
          topBanner = {
            id: entry.seq,
            kind: 'climax',
            title: `BACKUP +${entry.amount ?? ''}!`,
            subtitle: entry.cardId ? getCardDef(entry.cardId).name : entry.text,
            cardId: entry.cardId,
            spotlight: true,
          };
          break;
      }
    }

    if (fastMode) return;

    const now = Date.now();
    if (triggerShake) {
      setShakeUntil(now + 360);
    }
    if (topBanner) {
      const dur = topBanner.spotlight ? 2600 : 1050;
      setBanner({ ...topBanner, expiresAt: now + dur });
    }
  }, [log, fastMode]);

  const shaking = shakeUntil > Date.now();
  if (!banner && !shaking) return null;

  const artUrl = banner?.cardId ? getCardArtUrl(banner.cardId) : null;

  return (
    <div
      className={`wf-fx-layer ${shaking ? 'wf-fx-shake' : ''} ${banner?.spotlight ? 'is-spotlight-clickable' : ''}`}
      onClick={banner?.spotlight ? dismissBanner : undefined}
      aria-live="polite"
    >
      {banner && (
        <div
          key={banner.id}
          className={`wf-fx-banner wf-fx-${banner.kind} ${banner.spotlight ? 'wf-fx-spotlight' : ''}`}
          onClick={e => {
            e.stopPropagation();
            dismissBanner();
          }}
        >
          {artUrl && <img src={artUrl} alt="" className="wf-fx-art" />}
          <div className="wf-fx-copy">
            <div className="wf-fx-title">{banner.title}</div>
            <div className="wf-fx-sub">{banner.subtitle}</div>
            {banner.triggers && banner.triggers.length > 0 && (
              <div className="wf-fx-trigs">
                {banner.triggers.map((tr, i) => (
                  <TriggerGlyph key={`${tr}-${i}`} icon={tr} size={18} />
                ))}
              </div>
            )}
            {banner.spotlight && <div className="wf-fx-skip-hint">Click anywhere to skip</div>}
          </div>
        </div>
      )}
    </div>
  );
};
