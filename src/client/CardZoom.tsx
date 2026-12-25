import React from 'react';
import { getCardDef } from '../data/index';
import { getCardArtUrl } from './artManifest';
import type { ZoomRequest } from './CardFace';
import { extractCardGlossary } from './wsGlossary';
import { ColorOrb, SideBadge, TriggerGlyph } from './WsIcon';
import { WS_COLOR_THEME } from './wsTheme';

export const CardZoom: React.FC<{
  zoom: ZoomRequest | null;
  onDismiss?: () => void;
}> = ({ zoom, onDismiss }) => {
  if (!zoom) return null;
  const def = getCardDef(zoom.cardId);
  const colorTh = WS_COLOR_THEME[def.color];
  const artUrl = getCardArtUrl(zoom.cardId);
  const glossary = extractCardGlossary(def);

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const cardW = Math.min(294, vw - 24);
  const showSideGlossary = glossary.length > 0 && vw >= 640;
  const glossaryW = showSideGlossary ? 226 : 0;
  const totalW = cardW + (showSideGlossary ? glossaryW + 8 : 0);
  const estH = Math.min(435 + (!showSideGlossary && glossary.length > 0 ? 118 : 0), vh - 24);

  // Rule 32: enlarge in place near hovered/held card, offset clear of finger on touch, clamped inside viewport
  let left = zoom.rect.left + zoom.rect.width / 2 - totalW / 2;
  let top = zoom.rect.top - estH - 12;

  if (zoom.isTouch) {
    if (top < 12) {
      top = Math.max(12, Math.min(vh - estH - 12, zoom.rect.top - 40));
      left = zoom.rect.left > vw / 2 ? zoom.rect.left - totalW - 16 : zoom.rect.right + 16;
    }
  } else {
    if (top < 12) {
      top = zoom.rect.bottom + 10;
    }
    if (top + estH > vh - 12) {
      top = Math.max(12, Math.min(vh - estH - 12, zoom.rect.top + zoom.rect.height / 2 - estH / 2));
      left = zoom.rect.left > vw / 2 ? zoom.rect.left - totalW - 14 : zoom.rect.right + 14;
    }
  }

  left = Math.max(12, Math.min(vw - totalW - 12, left));
  top = Math.max(12, Math.min(vh - estH - 12, top));

  const shownPower = zoom.effectivePower ?? def.power;
  const shownSoul = zoom.effectiveSoul ?? def.soul;

  return (
    <>
      {zoom.pinned && (
        <div
          className="wf-zoom-pin-backdrop"
          onClick={onDismiss}
          aria-hidden="true"
        />
      )}
      <div
        className={`wf-zoom-overlay ${showSideGlossary ? 'has-side-glossary' : ''} ${zoom.pinned ? 'is-pinned' : ''}`}
        style={{
          left,
          top,
          width: totalW,
          ['--wf-card-color' as string]: colorTh.hex,
          ['--wf-card-glow' as string]: colorTh.glow,
        }}
        onClick={zoom.pinned ? e => e.stopPropagation() : undefined}
      >
        <div className="wf-zoom-main-card" style={{ width: cardW }}>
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
              {zoom.pinned && onDismiss && (
                <button type="button" className="wf-zoom-close-btn" onClick={onDismiss}>
                  ×
                </button>
              )}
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

        {/* Gundam Forge M8 Lesson: Automatic Keyword & Trigger Guide Pop-Out */}
        {glossary.length > 0 && (
          <aside className="wf-zoom-glossary" aria-label="Keyword and Trigger Guide">
            <div className="wf-zoom-glossary-head">KEYWORD &amp; TRIGGER GUIDE</div>
            <div className="wf-zoom-glossary-list">
              {glossary.map(g => (
                <div key={g.term} className={`wf-gloss-item wf-gloss-${g.category}`}>
                  <strong className="wf-gloss-term">{g.term}</strong>
                  <p className="wf-gloss-desc">{g.desc}</p>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>
    </>
  );
};
