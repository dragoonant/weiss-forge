import React, { useState } from 'react';
import { DECKS } from '../data/index';
import type { DeckDef, Difficulty, WsSide } from '../engine/types';
import { CardFace, type ZoomRequest } from './CardFace';
import { ColorOrb, SideBadge } from './WsIcon';

export interface DeckPickerProps {
  customDecks: DeckDef[];
  hasExistingSave: boolean;
  mode: 'quick' | 'cup';
  onStart: (playerDeckId: string, opponentDeckId: string, difficulty: Difficulty, customDeck?: DeckDef | null) => void;
  onBack: () => void;
  onZoomStart: (req: ZoomRequest) => void;
  onZoomEnd: () => void;
}

export const DeckPicker: React.FC<DeckPickerProps> = ({
  customDecks,
  hasExistingSave,
  mode,
  onStart,
  onBack,
  onZoomStart,
  onZoomEnd,
}) => {
  const allDecks = [...customDecks, ...DECKS];
  const [filterSide, setFilterSide] = useState<'ALL' | WsSide>('ALL');
  const [playerDeckId, setPlayerDeckId] = useState(DECKS[0].id);
  const [oppDeckId, setOppDeckId] = useState(DECKS[6].id); // Frieren default opponent!
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');

  const visibleDecks = allDecks.filter(d => filterSide === 'ALL' || d.side === filterSide);
  const selectedPlayer = allDecks.find(d => d.id === playerDeckId) ?? DECKS[0];
  const isCustom = customDecks.some(d => d.id === selectedPlayer.id);

  return (
    <div className="wf-screen wf-picker-screen">
      <div className="wf-screen-topbar">
        <button type="button" className="wf-btn wf-btn-ghost" onClick={onBack}>
          ← Back to Stage
        </button>
        <div>
          <div className="wf-modal-kicker">{mode === 'cup' ? 'GRAND STAGE CUP ENTRY' : 'QUICK DUEL SETUP'}</div>
          <h2 className="wf-screen-title">Choose Your Neo-Standard Deck</h2>
        </div>
        <div className="wf-filter-pills">
          {(['ALL', 'W', 'S'] as const).map(f => (
            <button
              key={f}
              type="button"
              className={`wf-scene-pill ${filterSide === f ? 'is-active' : ''}`}
              onClick={() => setFilterSide(f)}
            >
              {f === 'ALL' ? 'All 12' : f === 'W' ? 'Weiß Side' : 'Schwarz Side'}
            </button>
          ))}
        </div>
      </div>

      <div className="wf-deck-grid">
        {visibleDecks.map(deck => {
          const isMine = deck.id === playerDeckId;
          const isOpp = mode === 'quick' && deck.id === oppDeckId;
          return (
            <div
              key={deck.id}
              className={`wf-deck-card wf-deck-${deck.side.toLowerCase()} ${isMine ? 'is-selected' : ''}`}
              onClick={() => setPlayerDeckId(deck.id)}
            >
              <CardFace
                cardId={deck.featuredCardId}
                size="sm"
                onZoomStart={onZoomStart}
                onZoomEnd={onZoomEnd}
              />
              <div className="wf-deck-info">
                <div className="wf-deck-badges">
                  <SideBadge side={deck.side} />
                  {deck.colors.map(c => (
                    <ColorOrb key={c} color={c} size={10} />
                  ))}
                </div>
                <strong className="wf-deck-name">{deck.name}</strong>
                <span className="wf-deck-arch">{deck.archetype}</span>
                <p className="wf-deck-tag">{deck.tagline}</p>
                {mode === 'quick' && (
                  <button
                    type="button"
                    className={`wf-mini-btn ${isOpp ? 'is-active' : ''}`}
                    onClick={e => {
                      e.stopPropagation();
                      setOppDeckId(deck.id);
                    }}
                  >
                    {isOpp ? 'Selected Opponent' : 'Set as Opponent'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="wf-picker-footer">
        <div className="wf-diff-group">
          <span>AI Tier:</span>
          {(['easy', 'normal', 'hard'] as Difficulty[]).map(d => (
            <button
              key={d}
              type="button"
              className={`wf-scene-pill ${difficulty === d ? 'is-active' : ''}`}
              onClick={() => setDifficulty(d)}
            >
              {d.toUpperCase()}
            </button>
          ))}
        </div>
        <div className="wf-start-wrap">
          {hasExistingSave && <span className="wf-replace-warn">Starting a new match replaces your saved match.</span>}
          <button
            type="button"
            className="wf-btn wf-btn-gold"
            onClick={() => onStart(selectedPlayer.id, oppDeckId, difficulty, isCustom ? selectedPlayer : null)}
          >
            {mode === 'cup' ? `Enter Cup with ${selectedPlayer.name}` : `Start Duel vs ${allDecks.find(d => d.id === oppDeckId)?.name.split('—')[0].trim()}`}
          </button>
        </div>
      </div>
    </div>
  );
};
