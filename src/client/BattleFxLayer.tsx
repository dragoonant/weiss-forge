import React, { useEffect, useRef, useState } from 'react';
import { getCardDef } from '../data/index';
import type { LogEntry } from '../engine/types';
import { audio } from '../audio/audio';
import { getCardArtUrl } from './artManifest';
import { TriggerGlyph } from './WsIcon';

interface ActiveBanner {
  id: number;
  kind: 'climax' | 'cancel' | 'levelup' | 'trigger' | 'damage' | 'attack' | 'encore';
  title: string;
  subtitle: string;
  cardId?: string;
  triggers?: LogEntry['triggerIcons'];
}

export const BattleFxLayer: React.FC<{ log: LogEntry[]; fastMode?: boolean }> = ({ log, fastMode = false }) => {
  const seenSeq = useRef<number>(log.length > 0 ? log[log.length - 1].seq : 0);
  const [banner, setBanner] = useState<ActiveBanner | null>(null);
  const [shake, setShake] = useState(false);

  useEffect(() => {
    if (log.length === 0) {
      seenSeq.current = 0;
      return;
    }
    const fresh = log.filter(e => e.seq > seenSeq.current);
    if (fresh.length === 0) return;
    seenSeq.current = fresh[fresh.length - 1].seq;

    // Drive SFX & visual banner strictly from engine log (KB Rule 34)
    let topBanner: ActiveBanner | null = null;
    let triggerShake = false;

    for (const entry of fresh) {
      switch (entry.kind) {
        case 'PLAY_CHAR':
        case 'OVERPLAY':
          audio.playSfx('card-play');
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
          };
          break;
        case 'TRIGGER_REVEAL':
          audio.playSfx('trigger-reveal');
          if (entry.triggerIcons && entry.triggerIcons.length > 0 && !topBanner) {
            topBanner = {
              id: entry.seq,
              kind: 'trigger',
              title: `TRIGGER CHECK`,
              subtitle: entry.triggerIcons.join(' + '),
              cardId: entry.cardId,
              triggers: entry.triggerIcons,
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
          };
          break;
      }
    }

    if (fastMode) return;

    if (triggerShake) {
      setShake(true);
      const t = window.setTimeout(() => setShake(false), 360);
      return () => window.clearTimeout(t);
    }

    if (topBanner) {
      setBanner(topBanner);
      const dur = topBanner.kind === 'climax' || topBanner.kind === 'cancel' || topBanner.kind === 'levelup' ? 1250 : 750;
      const t = window.setTimeout(() => {
        setBanner(prev => (prev?.id === topBanner!.id ? null : prev));
      }, dur);
      return () => window.clearTimeout(t);
    }
  }, [log, fastMode]);

  if (!banner && !shake) return null;

  const artUrl = banner?.cardId ? getCardArtUrl(banner.cardId) : null;

  return (
    <div className={`wf-fx-layer ${shake ? 'wf-fx-shake' : ''}`} aria-hidden="true">
      {banner && (
        <div key={banner.id} className={`wf-fx-banner wf-fx-${banner.kind}`}>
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
          </div>
        </div>
      )}
    </div>
  );
};
