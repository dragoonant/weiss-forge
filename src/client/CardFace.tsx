import React, { useRef } from 'react';
import { getCardDef } from '../data/index';
import type { StagePose } from '../engine/types';
import { getCardArtUrl } from './artManifest';
import { TriggerGlyph } from './WsIcon';
import { WS_COLOR_THEME } from './wsTheme';

export interface ZoomRequest {
  cardId: string;
  rect: DOMRect;
  effectivePower?: number;
  effectiveSoul?: number;
  isTouch: boolean;
  pinned?: boolean;
}

export interface CardFaceProps {
  cardId: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  pose?: StagePose;
  effectivePower?: number;
  effectiveSoul?: number;
  selected?: boolean;
  playable?: boolean;
  disabled?: boolean;
  badgeText?: string;
  countBadge?: number;
  onZoomStart?: (req: ZoomRequest) => void;
  onZoomEnd?: () => void;
  onClick?: (e: React.MouseEvent) => void;
  onPointerDown?: (e: React.PointerEvent) => void;
  className?: string;
}

export const CardFace: React.FC<CardFaceProps> = ({
  cardId,
  size = 'md',
  pose = 'STAND',
  effectivePower,
  effectiveSoul,
  selected = false,
  playable = false,
  disabled = false,
  badgeText,
  countBadge,
  onZoomStart,
  onZoomEnd,
  onClick,
  onPointerDown,
  className = '',
}) => {
  const def = getCardDef(cardId);
  const colorTh = WS_COLOR_THEME[def.color];
  const artUrl = getCardArtUrl(cardId);
  const elRef = useRef<HTMLDivElement | null>(null);
  const holdTimer = useRef<number | null>(null);
  const holdOrigin = useRef<{ x: number; y: number } | null>(null);
  const heldZoomOpen = useRef(false);

  const clearHold = () => {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    holdOrigin.current = null;
  };

  const handlePointerEnter = (e: React.PointerEvent) => {
    // Rule 32: pointing device (mouse) zooms on hover, dismisses on leave
    if (e.pointerType === 'mouse' && onZoomStart && elRef.current) {
      onZoomStart({
        cardId,
        rect: elRef.current.getBoundingClientRect(),
        effectivePower,
        effectiveSoul,
        isTouch: false,
      });
    }
  };

  const handlePointerLeave = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && onZoomEnd) {
      onZoomEnd();
    }
  };

  const handleLocalPointerDown = (e: React.PointerEvent) => {
    onPointerDown?.(e);
    if (e.pointerType !== 'mouse' && onZoomStart) {
      clearHold();
      heldZoomOpen.current = false;
      holdOrigin.current = { x: e.clientX, y: e.clientY };
      holdTimer.current = window.setTimeout(() => {
        if (elRef.current) {
          heldZoomOpen.current = true;
          onZoomStart({
            cardId,
            rect: elRef.current.getBoundingClientRect(),
            effectivePower,
            effectiveSoul,
            isTouch: true,
          });
        }
      }, 380);
    }
  };

  const handleLocalPointerMove = (e: React.PointerEvent) => {
    if (holdOrigin.current) {
      const dx = e.clientX - holdOrigin.current.x;
      const dy = e.clientY - holdOrigin.current.y;
      if (Math.hypot(dx, dy) > 10) {
        clearHold();
        if (heldZoomOpen.current) {
          heldZoomOpen.current = false;
          onZoomEnd?.();
        }
      }
    }
  };

  const handleLocalPointerUpOrCancel = () => {
    clearHold();
    if (heldZoomOpen.current) {
      onZoomEnd?.();
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    // Rule 32: releasing a touch hold suppresses trailing click
    if (heldZoomOpen.current) {
      heldZoomOpen.current = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    onClick?.(e);
  };

  const shownPower = effectivePower ?? def.power;
  const shownSoul = effectiveSoul ?? def.soul;
  const powerBuffed = effectivePower !== undefined && effectivePower > def.power;
  const powerDebuffed = effectivePower !== undefined && effectivePower < def.power;
  const isFoil = def.rarity === 'RR' || def.rarity === 'CR' || def.rarity === 'RRR' || def.level === 3 || def.type === 'Climax';

  return (
    <div
      ref={elRef}
      data-card-id={cardId}
      className={[
        'wf-card',
        `wf-card-${size}`,
        `wf-card-type-${def.type.toLowerCase()}`,
        `wf-card-side-${def.side.toLowerCase()}`,
        `wf-pose-${pose.toLowerCase()}`,
        isFoil ? 'wf-card-foil' : '',
        selected ? 'wf-card-selected' : '',
        playable ? 'wf-card-playable' : '',
        disabled ? 'wf-card-disabled' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        ['--wf-card-color' as string]: colorTh.hex,
        ['--wf-card-glow' as string]: colorTh.glow,
      }}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handleLocalPointerDown}
      onPointerMove={handleLocalPointerMove}
      onPointerUp={handleLocalPointerUpOrCancel}
      onPointerCancel={handleLocalPointerUpOrCancel}
      onClick={handleClick}
    >
      {/* Artwork Viewport */}
      <div className="wf-card-art">
        {artUrl ? (
          <img src={artUrl} alt={def.name} draggable={false} className="wf-card-img" />
        ) : (
          <div className="wf-card-placeholder">
            <div className="wf-card-ph-sigil">{def.series}</div>
            <div className="wf-card-ph-type">{def.type.toUpperCase()}</div>
          </div>
        )}
        {isFoil && <div className="wf-card-sheen" />}
      </div>

      {/* Top Left: Level / Cost emblem (WS Authentic) */}
      {def.type !== 'Climax' ? (
        <div className="wf-card-lvlcost" style={{ background: colorTh.badgeBg, color: colorTh.badgeText }}>
          <span className="wf-card-lvl">{def.level}</span>
          <span className="wf-card-cost">{def.cost}</span>
        </div>
      ) : (
        <div className="wf-card-cx-pill" style={{ background: colorTh.badgeBg, color: colorTh.badgeText }}>
          CX
        </div>
      )}

      {/* Top Right: Trigger Icons */}
      {def.triggers.length > 0 && (
        <div className="wf-card-triggers">
          {def.triggers.map((t, i) => (
            <span key={`${t}-${i}`} className="wf-card-trig-chip">
              <TriggerGlyph icon={t} size={size === 'xs' ? 11 : 13} />
            </span>
          ))}
        </div>
      )}

      {/* Backup / Combo / Count badges */}
      {def.isBackup && <div className="wf-card-backup-tag">+{def.isBackup.power}</div>}
      {badgeText && <div className="wf-card-custom-badge">{badgeText}</div>}
      {countBadge !== undefined && <div className="wf-card-count-badge">×{countBadge}</div>}

      {/* Bottom Info Plate */}
      <div className="wf-card-footer">
        <div className="wf-card-name">{def.name}</div>
        {def.type === 'Character' ? (
          <div className="wf-card-stats">
            <span className={`wf-card-power ${powerBuffed ? 'is-buffed' : ''} ${powerDebuffed ? 'is-debuffed' : ''}`}>
              {shownPower}
            </span>
            <span className="wf-card-souls">
              {Array.from({ length: Math.min(4, Math.max(0, shownSoul)) }).map((_, i) => (
                <span key={i} className="wf-soul-pip" />
              ))}
            </span>
          </div>
        ) : (
          <div className="wf-card-stats">
            <span className="wf-card-kind-label">{def.type === 'Climax' ? def.triggers.join(' / ') || 'CLIMAX' : 'EVENT'}</span>
          </div>
        )}
      </div>

      {pose === 'REVERSE' && <div className="wf-reverse-stamp">REV</div>}
    </div>
  );
};
