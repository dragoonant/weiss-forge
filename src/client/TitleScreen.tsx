import React, { useEffect, useState } from 'react';
import { DECKS } from '../data/index';
import type { SavedMatchEnvelope } from './storage';
import { TITLE_VIDEOS } from './titleVideos';
import { CardFace, type ZoomRequest } from './CardFace';
import { ColorOrb, DualStageCrest } from './WsIcon';

export interface TitleScreenProps {
  savedMatch: SavedMatchEnvelope | null;
  saveError: string | null;
  onContinue: () => void;
  onDiscardSave: () => void;
  onQuickDuel: () => void;
  onCupMode: () => void;
  onDeckBuilder: () => void;
  onStartTutorial: () => void;
  onHowToPlay: () => void;
  onZoomStart: (req: ZoomRequest) => void;
  onZoomEnd: () => void;
}

const DEFAULT_SHOWCASE = [
  { label: 'Hololive vs Frieren', leftCardId: 'HOL/W104-E123', rightCardId: 'SFN/S108-E083' },
  { label: 'Bocchi vs 【OSHI NO KO】', leftCardId: 'BTR/W107-E070', rightCardId: 'OSK/S107-TE10' },
  { label: 'Lycoris vs Fate/stay night', leftCardId: 'LRC/W105-E003', rightCardId: 'FS/S77-E003' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  savedMatch,
  saveError,
  onContinue,
  onDiscardSave,
  onQuickDuel,
  onCupMode,
  onDeckBuilder,
  onStartTutorial,
  onHowToPlay,
  onZoomStart,
  onZoomEnd,
}) => {
  const [clipIdx, setClipIdx] = useState(0);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const hasVideos = TITLE_VIDEOS.length > 0;
  const activeClips = hasVideos ? TITLE_VIDEOS : DEFAULT_SHOWCASE;
  const current = activeClips[clipIdx % activeClips.length];

  useEffect(() => {
    const id = window.setInterval(() => {
      setClipIdx(prev => (prev + 1) % activeClips.length);
    }, 10_000);
    return () => window.clearInterval(id);
  }, [activeClips.length]);

  const savedSummary = savedMatch
    ? `Turn ${savedMatch.state.turn} • ${savedMatch.playerDeckName} (Lv ${savedMatch.state.players[0].level.length}/${savedMatch.state.players[0].clock.length}) vs ${savedMatch.opponentDeckName} (Lv ${savedMatch.state.players[1].level.length}/${savedMatch.state.players[1].clock.length})`
    : '';

  return (
    <div className="wf-screen wf-title-screen">
      {/* Full-Bleed Cross-Fading Gemini Battle Video Backdrop (M11) */}
      <div className="wf-title-bg-layer" aria-hidden="true">
        {hasVideos ? (
          TITLE_VIDEOS.map((vid, idx) => (
            <video
              key={vid.id}
              src={vid.src}
              autoPlay
              loop
              muted
              playsInline
              className={`wf-title-video ${idx === clipIdx ? 'is-active' : ''}`}
            />
          ))
        ) : (
          <div className="wf-title-theater-curtains" />
        )}
        <div className="wf-title-vignette" />
      </div>

      {/* Synchronized Flanking Holo Showcase Cards */}
      <div className="wf-title-stage-wrap">
        <div className="wf-showcase-flank wf-flank-left">
          <CardFace
            cardId={current.leftCardId}
            size="lg"
            onZoomStart={onZoomStart}
            onZoomEnd={onZoomEnd}
          />
          <span className="wf-flank-caption">WEIß SIDE</span>
        </div>

        <div className="wf-title-center">
          <div className="wf-title-brand">
            <DualStageCrest size={52} />
            <div className="wf-title-wordmark-wrap">
              <div className="wf-title-kicker">DUAL-STAGE ANIME CARD THEATER</div>
              <h1 className="wf-title-wordmark">
                <span className="wf-wm-weiss">WEISS</span>
                <span className="wf-wm-divider">×</span>
                <span className="wf-wm-schwarz">FORGE</span>
              </h1>
            </div>
          </div>

          <div className="wf-color-strip">
            <ColorOrb color="YELLOW" size={11} />
            <ColorOrb color="GREEN" size={11} />
            <ColorOrb color="RED" size={11} />
            <ColorOrb color="BLUE" size={11} />
            <span className="wf-color-strip-text">
              {DECKS.length} English Neo-Standard Decks • 168 Official Cards • Full Comp Rules
            </span>
          </div>

          {/* Save Error Notice (Rule 22 — never silent) */}
          {saveError && (
            <div className="wf-save-error-banner">
              <span>{saveError}</span>
              <button type="button" className="wf-btn wf-btn-ghost" onClick={onDiscardSave}>
                Discard Corrupt Save
              </button>
            </div>
          )}

          {/* Continue Match Banner (Rule 22) */}
          {savedMatch && (
            <div className="wf-continue-card">
              <div className="wf-continue-info">
                <span className="wf-continue-kicker">IN-PROGRESS MATCH • SAVED {new Date(savedMatch.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                <strong>{savedSummary}</strong>
              </div>
              <div className="wf-continue-actions">
                <button type="button" className="wf-btn wf-btn-gold" onClick={onContinue}>
                  Continue Match
                </button>
                {!confirmDiscard ? (
                  <button type="button" className="wf-btn wf-btn-ghost" onClick={() => setConfirmDiscard(true)}>
                    Discard
                  </button>
                ) : (
                  <button
                    type="button"
                    className="wf-btn wf-btn-danger"
                    onClick={() => {
                      setConfirmDiscard(false);
                      onDiscardSave();
                    }}
                  >
                    Confirm Discard
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 4 Glass Mode Cards */}
          <div className="wf-mode-grid">
            <button type="button" className="wf-mode-card wf-mode-weiss" onClick={onQuickDuel}>
              <span className="wf-mode-eyebrow">1v1 SOLO PLAYTEST</span>
              <strong>Quick Duel</strong>
              <p>Pick any Weiß or Schwarz Neo-Standard deck vs Easy, Normal, or Hard AI.</p>
            </button>
            <button type="button" className="wf-mode-card wf-mode-gold" onClick={onCupMode}>
              <span className="wf-mode-eyebrow">3-ROUND TOURNAMENT</span>
              <strong>Grand Stage Cup</strong>
              <p>Climb a 3-round championship bracket for the Dual-Stage Crown.</p>
            </button>
            <button type="button" className="wf-mode-card wf-mode-schwarz" onClick={onDeckBuilder}>
              <span className="wf-mode-eyebrow">50-CARD NEO-STANDARD</span>
              <strong>Deck Builder</strong>
              <p>Brew custom single-title 50-card lists with live 4-copy &amp; 8-Climax checks.</p>
            </button>
            <button type="button" className="wf-mode-card wf-mode-prism" onClick={onStartTutorial}>
              <span className="wf-mode-eyebrow">9 GUIDED LESSONS</span>
              <strong>Tutorial Dojo</strong>
              <p>Start with Card Anatomy &amp; 3 Card Types, then master Clock, Level Up, Combat, Cancel &amp; Backup.</p>
            </button>
          </div>

          {/* Scene Switcher Pill */}
          <div className="wf-scene-switcher">
            {activeClips.map((c, idx) => (
              <button
                key={c.label}
                type="button"
                className={`wf-scene-pill ${idx === clipIdx ? 'is-active' : ''}`}
                onClick={() => setClipIdx(idx)}
              >
                {c.label}
              </button>
            ))}
          </div>

          <footer className="wf-title-footer">
            Unofficial, non-commercial Weiß Schwarz fan project by <strong>evilgouki</strong> •{' '}
            <button type="button" className="wf-footer-btn-link" onClick={onHowToPlay}>
              Rules Reference
            </button>{' '}
            • <a href="./sounds.html" className="wf-footer-link">Audio Audition</a>
          </footer>
        </div>

        <div className="wf-showcase-flank wf-flank-right">
          <CardFace
            cardId={current.rightCardId}
            size="lg"
            onZoomStart={onZoomStart}
            onZoomEnd={onZoomEnd}
          />
          <span className="wf-flank-caption">SCHWARZ SIDE</span>
        </div>
      </div>
    </div>
  );
};
