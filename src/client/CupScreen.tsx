import React from 'react';
import { getDeckDef } from '../data/index';
import type { CupBracketState } from '../engine/types';
import { CardFace, type ZoomRequest } from './CardFace';

export interface CupScreenProps {
  cup: CupBracketState;
  onPlayRound: () => void;
  onResetCup: () => void;
  onBack: () => void;
  onZoomStart: (req: ZoomRequest) => void;
  onZoomEnd: () => void;
}

export const CupScreen: React.FC<CupScreenProps> = ({
  cup,
  onPlayRound,
  onResetCup,
  onBack,
  onZoomStart,
  onZoomEnd,
}) => {
  const playerDeck = getDeckDef(cup.playerDeckId);
  const champion = cup.round >= 3 && !cup.failed;

  return (
    <div className="wf-screen wf-cup-screen">
      <div className="wf-screen-topbar">
        <button type="button" className="wf-btn wf-btn-ghost" onClick={onBack}>
          ← Back to Stage
        </button>
        <div>
          <div className="wf-modal-kicker">GRAND STAGE CUP • {cup.difficulty.toUpperCase()} TIER</div>
          <h2 className="wf-screen-title">
            {champion ? 'GRAND STAGE CHAMPION!' : cup.failed ? 'Cup Run Ended' : `Round ${cup.round + 1} of 3`}
          </h2>
        </div>
        <button type="button" className="wf-btn wf-btn-ghost" onClick={onResetCup}>
          New Cup Entry
        </button>
      </div>

      <div className="wf-cup-player-banner">
        {playerDeck && (
          <CardFace
            cardId={playerDeck.featuredCardId}
            size="sm"
            onZoomStart={onZoomStart}
            onZoomEnd={onZoomEnd}
          />
        )}
        <div>
          <div className="wf-modal-kicker">YOUR CHALLENGER DECK</div>
          <strong>{playerDeck?.name ?? cup.playerDeckId}</strong>
          <p>{playerDeck?.tagline}</p>
        </div>
      </div>

      <div className="wf-cup-bracket">
        {cup.opponents.map((opp, idx) => {
          const oDeck = getDeckDef(opp.deckId);
          const isCurrent = idx === cup.round && !cup.failed && !champion;
          return (
            <div
              key={opp.deckId}
              className={`wf-cup-node ${opp.beaten ? 'is-beaten' : ''} ${isCurrent ? 'is-current' : ''}`}
            >
              <div className="wf-cup-round-tag">{opp.title}</div>
              {oDeck && (
                <CardFace
                  cardId={oDeck.featuredCardId}
                  size="md"
                  onZoomStart={onZoomStart}
                  onZoomEnd={onZoomEnd}
                />
              )}
              <strong>{opp.name}</strong>
              <span className="wf-cup-status">
                {opp.beaten ? 'DEFEATED ✓' : isCurrent ? 'UP NEXT' : 'LOCKED'}
              </span>
            </div>
          );
        })}
      </div>

      <div className="wf-picker-footer">
        {champion ? (
          <button type="button" className="wf-btn wf-btn-gold" onClick={onResetCup}>
            Start Another Grand Stage Cup
          </button>
        ) : cup.failed ? (
          <button type="button" className="wf-btn wf-btn-gold" onClick={onResetCup}>
            Retry Grand Stage Cup
          </button>
        ) : (
          <button type="button" className="wf-btn wf-btn-gold" onClick={onPlayRound}>
            Play {cup.opponents[cup.round]?.title}
          </button>
        )}
      </div>
    </div>
  );
};
