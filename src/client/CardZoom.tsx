import React from 'react';
import { getCardDef } from '../data/index';
import { getCardArtUrl } from './artManifest';
import type { ZoomRequest } from './CardFace';
import { ColorOrb, SideBadge, TriggerGlyph } from './WsIcon';
import { WS_COLOR_THEME } from './wsTheme';

export const CardZoom: React.FC<{ zoom: ZoomRequest | null }> = ({ zoom }) => {
  if (!zoom) return null;
  const def = getCardDef(zoom.cardId);
  const colorTh = WS_COLOR_THEME[def.color];
  const artUrl = getCardArtUrl(zoom.cardId);

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const zoomW = Math.min(300, vw - 24);
  const zoomH = Math.min(430, vh - 24);

  // Rule 32: enlarge in place near the hovered/held card, offset clear of finger on touch, clamped inside viewport
  let left = zoom.rect.left + zoom.rect.width / 2 - zoomW / 2;
  let top = zoom.rect.top - zoomH - 12;

  if (zoom.isTouch) {
    // Prefer placing above the finger or to the opposite horizontal side
    if (top < 12) {
      top = Math.max(12, Math.min(vh - zoomH - 12, zoom.rect.top - 40));
      left = zoom.rect.left > vw / 2 ? zoom.rect.left - zoomW - 18 : zoom.rect.right + 18;
    }
  } else {
    if (top < 12) {
      top = zoom.rect.bottom + 10;
    }
    if (top + zoomH > vh - 12) {
      top = Math.max(12, Math.min(vh - zoomH - 12, zoom.rect.top + zoom.rect.height / 2 - zoomH / 2));
      left = zoom.rect.left > vw / 2 ? zoom.rect.left - zoomW - 14 : zoom.rect.right + 14;
    }
  }

  left = Math.max(12, Math.min(vw - zoomW - 12, left));
  top = Math.max(12, Math.min(vh - zoomH - 12, top));

  const shownPower = zoom.effectivePower ?? def.power;
  const shownSoul = zoom.effectiveSoul ?? def.soul;

  return (
    <div
      className="wf-zoom-overlay"
      style={{
        left,
        top,
        width: zoomW,
        ['--wf-card-color' as string]: colorTh.hex,
        ['--wf-card-glow' as string]: colorTh.glow,
      }}
    >
      <div className="wf-zoom-art-wrap">
        {artUrl ? (
          <img src={artUrl} alt={def.name} draggable={false} className="wf-zoom-img" />
        ) : (
          <div className="wf-zoom-ph">
            <span>{def.seriesName}</span>
            <strong>{def.type}</strong>
          </div>
        )}
        <div className="wf-zoom-top-row">
          <SideBadge side={def.side} />
          <span className="wf-zoom-code">{def.id}</span>
        </div>
      </div>

      <div className="wf-zoom-body">
        <div className="wf-zoom-header">
          <ColorOrb color={def.color} size={13} />
          <span className="wf-zoom-name">{def.name}</span>
        </div>

        <div className="wf-zoom-meta">
          <span>{def.seriesName}</span>
          {def.traits.length > 0 && <span>«{def.traits.join('» «')}»</span>}
        </div>

        <div className="wf-zoom-stats">
          {def.type !== 'Climax' ? (
            <>
              <span className="wf-zoom-stat-pill">Lv {def.level}</span>
              <span className="wf-zoom-stat-pill">Cost {def.cost}</span>
            </>
          ) : (
            <span className="wf-zoom-stat-pill">CLIMAX</span>
          )}
          {def.type === 'Character' && (
            <>
              <span className={`wf-zoom-stat-pill ${shownPower > def.power ? 'is-buffed' : ''}`}>
                Power {shownPower}
                {shownPower !== def.power ? ` (Base ${def.power})` : ''}
              </span>
              <span className="wf-zoom-stat-pill">Soul {shownSoul}</span>
            </>
          )}
          {def.triggers.length > 0 && (
            <span className="wf-zoom-stat-pill wf-zoom-trigs">
              {def.triggers.map((t, idx) => (
                <TriggerGlyph key={`${t}-${idx}`} icon={t} size={14} />
              ))}
              {def.triggers.join('+')}
            </span>
          )}
        </div>

        <p className="wf-zoom-summary">{def.summary}</p>
        {def.climaxComboName && (
          <div className="wf-zoom-cx-link">CXCOMBO: “{def.climaxComboName}”</div>
        )}
      </div>
    </div>
  );
};
