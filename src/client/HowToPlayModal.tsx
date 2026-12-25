import React from 'react';

export const HowToPlayModal: React.FC<{
  onClose: () => void;
  onStartTutorial?: () => void;
}> = ({ onClose, onStartTutorial }) => (
  <div className="wf-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
    <div className="wf-modal-panel wf-howto-panel" onClick={e => e.stopPropagation()}>
      <div className="wf-modal-header">
        <div>
          <div className="wf-modal-kicker">Weiß Schwarz Field Manual</div>
          <h3 className="wf-modal-title">How to Play Weiss Forge</h3>
        </div>
        <div className="wf-howto-header-actions">
          {onStartTutorial && (
            <button type="button" className="wf-btn wf-btn-prism" onClick={onStartTutorial}>
              Launch Interactive Tutorial
            </button>
          )}
          <button type="button" className="wf-btn wf-btn-gold" onClick={onClose}>
            Close
          </button>
        </div>
      </div>

      <div className="wf-howto-grid">
        <section>
          <h4>Goal &amp; Damage (Level 4 Loses)</h4>
          <p>
            Push your opponent to <strong>Level 4</strong>. Every 7 cards in Clock triggers an immediate <strong>Level Up</strong>:
            pick 1 of those 7 cards for your Level Zone and send the other 6 to Waiting Room.
          </p>
        </section>
        <section>
          <h4>Climax Cancel &amp; Deck Refresh</h4>
          <p>
            Damage reveals cards from deck one at a time. Revealing a <strong>Climax</strong> immediately cancels ALL damage from that hit!
            When a deck reaches 0 cards, Waiting Room shuffles into a fresh deck immediately and queues <strong>1 uncancelable Refresh Penalty</strong>.
          </p>
        </section>
        <section>
          <h4>Turn Phases &amp; Color Rules</h4>
          <p>
            <strong>Stand → Draw → Clock</strong> (Clock 1 card to draw 2) → <strong>Main</strong> (play Characters/Events, swap slots, use ACT/Brainstorm)
            → <strong>Climax</strong> (play 1 Climax) → <strong>Attack</strong> (max 1 attack on Turn 1) → <strong>Encore → End</strong> (hand limit 7).
            Level 0 characters ignore color; Level 1+ cards, Events, and Climaxes need a matching color in your Clock or Level Zone.
          </p>
        </section>
        <section>
          <h4>Controls &amp; Touch</h4>
          <p>
            <strong>Play Cards:</strong> Drag cards from your hand onto any Stage slot, Clock zone, or Climax Area (single taps never mistap-play).
            <br />
            <strong>Inspect Cards:</strong> Hover with a mouse or tap-and-hold on touch to enlarge any card anywhere.
            <br />
            <strong>Autosave:</strong> Matches autosave in browser storage (`wf-save`); note local server and GitHub Pages keep separate browser storage.
          </p>
        </section>
      </div>
    </div>
  </div>
);
