import React, { useEffect, useState } from 'react';
import { getCardDef } from '../data/index';
import type { TriggerIcon } from '../engine/types';
import { CardFace, type ZoomRequest } from './CardFace';
import { ColorOrb, SideBadge, TriggerGlyph } from './WsIcon';

export interface CardAnatomyLessonProps {
  onComplete: () => void;
  onStartNextLesson: () => void;
  onBackToDojo: () => void;
  onZoomStart: (req: ZoomRequest) => void;
  onZoomEnd: () => void;
}

const TOTAL_STEPS = 6;

type BoardZoneKey =
  | 'center'
  | 'back'
  | 'climax'
  | 'clock-level'
  | 'deck'
  | 'wr'
  | 'stock'
  | 'memory'
  | 'phase';

const BOARD_ZONES: Record<BoardZoneKey, { label: string; where: string; desc: string }> = {
  center: {
    label: 'Center Stage (3 Front Slots)',
    where: 'Center Row (Front)',
    desc: 'Your frontline attackers and defenders. Each slot faces the opponent’s opposing Center slot across the divider (empty opposite slot = Direct Attack +1 Soul!).',
  },
  back: {
    label: 'Back Stage (2 Rear Slots)',
    where: 'Center Row (Rear)',
    desc: 'Safe support bench — opponents CANNOT attack your Back Stage! Put Assist buffers and Brainstorm characters here so they stay safe all game.',
  },
  climax: {
    label: 'Climax Area',
    where: 'Left Column (Middle)',
    desc: 'Play 1 widescreen Climax here during Climax Phase for team-wide +Power/+Soul and CXCOMBO activation. Moves to Waiting Room at End Phase.',
  },
  'clock-level': {
    label: 'Level & Clock Gauges (Health & Colors)',
    where: 'Bottom-Left (Yours) / Top-Left (Opponent)',
    desc: 'Your life tracker! Damage goes into Clock (0–6). At 7 Clock you Level Up: pick 1 of the 7 cards for your Level Zone (unlocks higher Levels & Colors). Level 4 loses!',
  },
  deck: {
    label: 'Deck (Draw & Damage Pile)',
    where: 'Right Column (Bottom-Left Tile)',
    desc: 'Your 50-card pile. Every draw, Trigger Check, and incoming damage flips from here. Hitting 0 cards triggers an instant Deck Refresh + 1 uncancelable Refresh Penalty.',
  },
  wr: {
    label: 'Waiting Room (Discard Pile)',
    where: 'Right Column (Bottom-Right Tile)',
    desc: 'Your discard pile — click it anytime to inspect! Shuffles back into a fresh Deck on Refresh, and powers Gate/Comeback salvages and Brainstorms.',
  },
  stock: {
    label: 'Stock (Your Mana / Currency)',
    where: 'Right Column (Purple Tile)',
    desc: 'Paid to summon Cost 1+ Characters, Events, Brainstorms, Backups, and 3-Stock Encore. Built automatically every time you attack (your Trigger Check card goes here!).',
  },
  memory: {
    label: 'Memory (Exile / Compression)',
    where: 'Right Column (Far Bottom-Right)',
    desc: 'Cards sent to Memory stay out of the Deck/Waiting Room cycle for the rest of the game — shrinking non-Climaxes so your Deck cancels damage more often!',
  },
  phase: {
    label: 'Phase Stepper & Metallic Phase Orb',
    where: 'Center Divider & Far Right Button',
    desc: 'Tracks your turn: CLOCK → MAIN → CLIMAX → ATTACK → END. Click the Phase Orb on the right to advance (it glows emerald green when no actions remain in the current phase).',
  },
};

const TRIGGER_SHOWCASE: { icon: TriggerIcon; name: string; desc: string }[] = [
  { icon: 'SOUL', name: 'Soul (+1)', desc: 'Adds +1 damage to this attack immediately.' },
  { icon: 'GATE', name: 'Gate (Pant)', desc: 'Salvage 1 Climax from Waiting Room to hand.' },
  { icon: 'COMEBACK', name: 'Comeback (Door)', desc: 'Salvage 1 Character from Waiting Room to hand.' },
  { icon: 'DRAW', name: 'Draw (Book)', desc: 'Draw 1 card from the top of your deck.' },
  { icon: 'CHOICE', name: 'Choice', desc: 'Take a Soul-trigger Character from WR to hand or Stock.' },
  { icon: 'STANDBY', name: 'Standby', desc: 'Summon a Character (≤ your Lv+1) from WR to Stage in REST.' },
  { icon: 'RETURN', name: 'Return (Wind)', desc: "Bounce 1 of your opponent's Characters back to their hand." },
  { icon: 'TREASURE', name: 'Treasure (Bar)', desc: 'Add this Climax to hand and put top deck card into Stock.' },
  { icon: 'SHOT', name: 'Shot', desc: 'If this attack gets Climax-Cancelled, deal 1 burn damage!' },
];

export const CardAnatomyLesson: React.FC<CardAnatomyLessonProps> = ({
  onComplete,
  onStartNextLesson,
  onBackToDojo,
  onZoomStart,
  onZoomEnd,
}) => {
  const [step, setStep] = useState(1);
  const [activeZone, setActiveZone] = useState<BoardZoneKey>('center');

  useEffect(() => {
    if (step === TOTAL_STEPS) {
      onComplete();
    }
  }, [step, onComplete]);

  const suiseiDef = getCardDef('HOL/W104-E123');
  const eventDef = getCardDef('SFN/S108-E104');
  const climaxDef = getCardDef('HOL/W104-E145');

  return (
    <div className="wf-screen wf-anatomy-screen" data-anatomy-step={step}>
      <header className="wf-anatomy-header">
        <button type="button" className="wf-btn wf-btn-ghost" onClick={onBackToDojo}>
          ← Back to Dojo
        </button>
        <div className="wf-anatomy-head-center">
          <span className="wf-sub-eyebrow">
            LESSON 1 OF 9 • STEP {step} OF {TOTAL_STEPS}
          </span>
          <h2>Reading a Card &amp; The Game Board</h2>
        </div>
        <div className="wf-anatomy-step-pills">
          {[1, 2, 3, 4, 5, 6].map(n => (
            <button
              key={n}
              type="button"
              className={`wf-anatomy-pill ${n === step ? 'is-now' : n < step ? 'is-done' : ''}`}
              onClick={() => setStep(n)}
            >
              {n}
            </button>
          ))}
        </div>
      </header>

      <main className="wf-anatomy-stage">
        {/* STEP 1: THE 3 CARD TYPES */}
        {step === 1 && (
          <div className="wf-anatomy-panel">
            <div className="wf-anatomy-intro">
              <h3>Every 50-Card Deck Has 3 Card Types</h3>
              <p>
                Hover (or press &amp; hold on mobile) any card below to inspect it up close! Every Weiß Schwarz deck is
                exactly <strong>50 cards</strong> with at most <strong>4 copies</strong> of any card and at most{' '}
                <strong>8 Climax cards</strong>.
              </p>
            </div>
            <div className="wf-anatomy-types-grid">
              <div className="wf-type-card">
                <div className="wf-type-card-art">
                  <CardFace cardId={suiseiDef.id} size="lg" onZoomStart={onZoomStart} onZoomEnd={onZoomEnd} />
                </div>
                <span className="wf-type-tag wf-type-char">1. CHARACTER</span>
                <h4>Your Fighters &amp; Supports</h4>
                <p>
                  Played onto your <strong>Center Stage</strong> (front 3 slots: attackers &amp; defenders) or{' '}
                  <strong>Back Stage</strong> (rear 2 slots: safe support buffs). Has <strong>Level</strong>,{' '}
                  <strong>Cost</strong>, <strong>Power</strong>, and <strong>Soul</strong>.
                </p>
              </div>

              <div className="wf-type-card">
                <div className="wf-type-card-art">
                  <CardFace cardId={eventDef.id} size="lg" onZoomStart={onZoomStart} onZoomEnd={onZoomEnd} />
                </div>
                <span className="wf-type-tag wf-type-event">2. EVENT</span>
                <h4>One-Shot Tactical Spells</h4>
                <p>
                  Played from hand during <strong>Main Phase</strong> (or as a Counter if marked). Has{' '}
                  <strong>Level</strong> and <strong>Cost</strong>, no Power/Soul — resolves its effect immediately and
                  moves straight to your <strong>Waiting Room</strong>.
                </p>
              </div>

              <div className="wf-type-card">
                <div className="wf-type-card-art">
                  <CardFace cardId={climaxDef.id} size="lg" onZoomStart={onZoomStart} onZoomEnd={onZoomEnd} />
                </div>
                <span className="wf-type-tag wf-type-cx">3. CLIMAX (CX — MAX 8)</span>
                <h4>Widescreen Game-Changers</h4>
                <p>
                  Played in <strong>Climax Phase</strong> for free to boost your entire Stage (+Power/+Soul) and unlock{' '}
                  <strong>CXCOMBO</strong> abilities. Even better: when flipped from your deck while taking damage, a
                  Climax <strong>CANCELS ALL DAMAGE</strong> from that attack!
                </p>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: LEVEL, COST & COLOR */}
        {step === 2 && (
          <div className="wf-anatomy-panel wf-anatomy-split">
            <div className="wf-anatomy-showcase-col">
              <div className="wf-anatomy-card-frame">
                <CardFace cardId={suiseiDef.id} size="lg" onZoomStart={onZoomStart} onZoomEnd={onZoomEnd} />
                <div className="wf-callout-pin wf-pin-level">LEVEL (3)</div>
                <div className="wf-callout-pin wf-pin-cost">COST (2)</div>
                <div className="wf-callout-pin wf-pin-color">COLOR (BLUE)</div>
              </div>
              <span className="wf-anatomy-caption">
                Example: Level 3 / Cost 2 Blue Character (Hoshimachi Suisei)
              </span>
            </div>

            <div className="wf-anatomy-explain-col">
              <h3>Top-Left Numbers: Level, Cost &amp; Color</h3>
              <div className="wf-explain-box wf-box-gold">
                <h4>1. Top Number = LEVEL (0, 1, 2, or 3)</h4>
                <p>
                  Your own <strong>Level Zone</strong> (bottom-left gauge) must be <strong>at least this number</strong>{' '}
                  to play the card. You start the game at <strong>Level 0</strong>, so only Level 0 cards can be played
                  at the start! Every 7 damage in Clock raises you +1 Level (Level 4 loses).
                </p>
              </div>

              <div className="wf-explain-box wf-box-purple">
                <h4>2. Bottom Number = COST (Stock Paid)</h4>
                <p>
                  The number of cards you must pay from your <strong>Stock pile</strong> (earned automatically every
                  time you attack!) to play this card. <strong>Cost 0 cards are completely FREE!</strong> Suisei is{' '}
                  <strong>Cost 2</strong>, so she requires sending 2 Stock to your Waiting Room.
                </p>
              </div>

              <div className="wf-explain-box wf-box-blue">
                <h4 className="wf-inline-head">
                  3. Card Color Border — <ColorOrb color="YELLOW" size={11} /> <ColorOrb color="GREEN" size={11} />{' '}
                  <ColorOrb color="RED" size={11} /> <ColorOrb color="BLUE" size={11} />
                </h4>
                <p>
                  <strong>Level 0 Characters ignore Color</strong> — play them anytime! However,{' '}
                  <strong>Level 1–3 Characters, ALL Events, and ALL Climaxes</strong> require at least 1 card of the
                  matching Color sitting in your <strong>Clock or Level Zone</strong>.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: POWER & SOUL */}
        {step === 3 && (
          <div className="wf-anatomy-panel wf-anatomy-split">
            <div className="wf-anatomy-showcase-col">
              <div className="wf-anatomy-card-frame">
                <CardFace cardId={suiseiDef.id} size="lg" onZoomStart={onZoomStart} onZoomEnd={onZoomEnd} />
                <div className="wf-callout-pin wf-pin-power">POWER (10000)</div>
                <div className="wf-callout-pin wf-pin-soul">SOUL (♦♦ = 2 DMG)</div>
              </div>
              <span className="wf-anatomy-caption">
                Bottom bar: Attack Power (left) &amp; Soul Diamonds (right)
              </span>
            </div>

            <div className="wf-anatomy-explain-col">
              <h3>Bottom Bar: Attack Power vs. Soul Damage</h3>
              <div className="wf-explain-box wf-box-gold">
                <h4>1. Attack POWER (e.g. 1500, 4500, 10000)</h4>
                <p>
                  Power is <strong>NOT</strong> how much damage you deal to the opponent! Power is{' '}
                  <strong>ONLY compared character-vs-character</strong> during a <strong>Frontal Attack</strong>. The
                  character with higher Power wins and <strong>Reverses</strong> (turns upside-down) the loser. If tied,
                  both are Reversed.
                </p>
              </div>

              <div className="wf-explain-box wf-box-purple">
                <h4>2. SOUL Diamonds (♦ = 1, ♦♦ = 2)</h4>
                <p>
                  <strong>Soul IS the damage dealt to the opponent’s Clock!</strong> Most Level 0–1 characters have{' '}
                  <strong>1 Soul (♦)</strong>; Level 3 finishers like Suisei have <strong>2 Soul (♦♦)</strong>.
                </p>
                <ul className="wf-anatomy-list">
                  <li>
                    <strong>Direct Attack (empty opposing slot):</strong> +1 bonus Soul!
                  </li>
                  <li>
                    <strong>Frontal Attack (facing an enemy):</strong> Deals printed Soul + Trigger/Climax bonuses, then
                    compares Power.
                  </li>
                  <li>
                    <strong>Side Attack (safe poke):</strong> Skips Power combat completely, but subtracts the opposing
                    character’s Level from your Soul (`Soul − Opp Level`).
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: TRIGGER ICONS & STOCK */}
        {step === 4 && (
          <div className="wf-anatomy-panel wf-anatomy-split">
            <div className="wf-anatomy-showcase-col">
              <div className="wf-anatomy-card-frame">
                <CardFace cardId={climaxDef.id} size="lg" onZoomStart={onZoomStart} onZoomEnd={onZoomEnd} />
                <div className="wf-callout-pin wf-pin-trigger">TRIGGER ICONS</div>
              </div>
              <span className="wf-anatomy-caption">
                Top-Right Corner: Flipped from deck during every Attack!
              </span>
            </div>

            <div className="wf-anatomy-explain-col">
              <h3>Top-Right Corner: Trigger Icons &amp; Stock</h3>
              <p className="wf-anatomy-lead">
                Every time one of your characters attacks, you flip the top card of your deck for a{' '}
                <strong>Trigger Check</strong>. Only its <strong>top-right Trigger Icon</strong> activates (if it has
                one), and then that card moves straight into your <strong>Stock</strong> pile to pay future Costs!
              </p>
              <div className="wf-trigger-grid">
                {TRIGGER_SHOWCASE.map(t => (
                  <div key={t.icon} className="wf-trigger-row">
                    <TriggerGlyph icon={t.icon} size={18} />
                    <div>
                      <strong>{t.name}:</strong> <span>{t.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 5: ABILITY TAGS, TRAITS & SIDES */}
        {step === 5 && (
          <div className="wf-anatomy-panel wf-anatomy-split">
            <div className="wf-anatomy-showcase-col">
              <div className="wf-anatomy-card-frame">
                <CardFace cardId="HOL/W104-E121" size="lg" onZoomStart={onZoomStart} onZoomEnd={onZoomEnd} />
                <div className="wf-callout-pin wf-pin-backup">BACKUP COUNTER (+2000)</div>
              </div>
              <span className="wf-anatomy-caption">
                Hover (desktop) or press &amp; hold (mobile) ANY card in battle to open its full text + Keyword Guide!
              </span>
            </div>

            <div className="wf-anatomy-explain-col">
              <h3>Reading Abilities, Traits &amp; Sides</h3>
              <div className="wf-ability-grid">
                <div className="wf-explain-box wf-box-blue">
                  <h4>[CONT] Continuous</h4>
                  <p>Always active while the card is on Stage (e.g., Assist +500 Power, Early Play, Character Encore).</p>
                </div>
                <div className="wf-explain-box wf-box-gold">
                  <h4>[AUTO] Automatic</h4>
                  <p>Triggers automatically when a moment happens — On Play, On Attack, On Reverse, or On Climax Placed.</p>
                </div>
                <div className="wf-explain-box wf-box-purple">
                  <h4>[ACT] Activated &amp; Backup</h4>
                  <p>
                    Manual abilities you click in Main Phase (like <strong>Brainstorm</strong>) — or{' '}
                    <strong>Backup</strong> (green fist badge) played from hand during an opponent’s Frontal Attack!
                  </p>
                </div>
                <div className="wf-explain-box wf-box-green">
                  <h4>CXCOMBO &amp; Weiß / Schwarz Sides</h4>
                  <p>
                    <strong>CXCOMBO</strong> activates only while its named Climax is in your Climax Area.{' '}
                    <SideBadge side="W" /> and <SideBadge side="S" /> mark a series’ side — all decks play by the exact
                    same rules!
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 6: INTERACTIVE TOUR OF THE GAME BOARD */}
        {step === 6 && (
          <div className="wf-anatomy-panel wf-anatomy-board-panel">
            <div className="wf-anatomy-intro">
              <h3>Tour of the Game Board — Click or Hover Any Zone!</h3>
              <p>
                Here is the exact layout of the Dual-Stage Arena you’ll play on. Select any highlighted zone below to see
                what it holds and how it connects to your turn.
              </p>
            </div>

            <div className="wf-board-tour-wrap">
              {/* Interactive Miniature Tabletop Diagram */}
              <div className="wf-mini-board" role="group" aria-label="Interactive Weiß Schwarz board zones">
                <div className="wf-mb-col wf-mb-left">
                  <button
                    type="button"
                    className={`wf-mb-zone wf-mb-opp ${activeZone === 'clock-level' ? 'is-selected' : ''}`}
                    onMouseEnter={() => setActiveZone('clock-level')}
                    onClick={() => setActiveZone('clock-level')}
                  >
                    <span>Opp LV / CLK</span>
                  </button>
                  <button
                    type="button"
                    className={`wf-mb-zone wf-mb-opp ${activeZone === 'climax' ? 'is-selected' : ''}`}
                    onMouseEnter={() => setActiveZone('climax')}
                    onClick={() => setActiveZone('climax')}
                  >
                    <span>Opp Climax</span>
                  </button>
                  <button
                    type="button"
                    className={`wf-mb-zone wf-mb-gold ${activeZone === 'climax' ? 'is-selected' : ''}`}
                    onMouseEnter={() => setActiveZone('climax')}
                    onClick={() => setActiveZone('climax')}
                  >
                    <strong>Your Climax</strong>
                  </button>
                  <button
                    type="button"
                    className={`wf-mb-zone wf-mb-gold ${activeZone === 'clock-level' ? 'is-selected' : ''}`}
                    onMouseEnter={() => setActiveZone('clock-level')}
                    onClick={() => setActiveZone('clock-level')}
                  >
                    <strong>Level &amp; Clock</strong>
                  </button>
                </div>

                <div className="wf-mb-col wf-mb-mid">
                  <div className="wf-mb-opp-stage">
                    <span>Opponent Back (2) &amp; Center Stage (3) — Mirrored Across</span>
                  </div>
                  <button
                    type="button"
                    className={`wf-mb-zone wf-mb-phase ${activeZone === 'phase' ? 'is-selected' : ''}`}
                    onMouseEnter={() => setActiveZone('phase')}
                    onClick={() => setActiveZone('phase')}
                  >
                    <strong>CLOCK • MAIN • CLIMAX • ATTACK • END</strong>
                  </button>
                  <button
                    type="button"
                    className={`wf-mb-zone wf-mb-stage-row ${activeZone === 'center' ? 'is-selected' : ''}`}
                    onMouseEnter={() => setActiveZone('center')}
                    onClick={() => setActiveZone('center')}
                  >
                    <strong>Center Stage (3 Front Attackers)</strong>
                    <div className="wf-mb-slots">
                      <span>C1</span>
                      <span>C2</span>
                      <span>C3</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    className={`wf-mb-zone wf-mb-stage-row wf-mb-back-row ${activeZone === 'back' ? 'is-selected' : ''}`}
                    onMouseEnter={() => setActiveZone('back')}
                    onClick={() => setActiveZone('back')}
                  >
                    <strong>Back Stage (2 Safe Supports)</strong>
                    <div className="wf-mb-slots">
                      <span>B1</span>
                      <span>B2</span>
                    </div>
                  </button>
                  <div className="wf-mb-hand-strip">Your Hand (Drag cards up onto zones to play!)</div>
                </div>

                <div className="wf-mb-col wf-mb-right">
                  <div className="wf-mb-opp-piles">Opp Deck / WR / Stock</div>
                  <button
                    type="button"
                    className={`wf-mb-zone wf-mb-orb ${activeZone === 'phase' ? 'is-selected' : ''}`}
                    onMouseEnter={() => setActiveZone('phase')}
                    onClick={() => setActiveZone('phase')}
                  >
                    <strong>Phase Orb</strong>
                  </button>
                  <div className="wf-mb-pile-grid">
                    <button
                      type="button"
                      className={`wf-mb-zone ${activeZone === 'deck' ? 'is-selected' : ''}`}
                      onMouseEnter={() => setActiveZone('deck')}
                      onClick={() => setActiveZone('deck')}
                    >
                      <strong>Deck</strong>
                    </button>
                    <button
                      type="button"
                      className={`wf-mb-zone ${activeZone === 'wr' ? 'is-selected' : ''}`}
                      onMouseEnter={() => setActiveZone('wr')}
                      onClick={() => setActiveZone('wr')}
                    >
                      <strong>Waiting Rm</strong>
                    </button>
                    <button
                      type="button"
                      className={`wf-mb-zone wf-mb-purple ${activeZone === 'stock' ? 'is-selected' : ''}`}
                      onMouseEnter={() => setActiveZone('stock')}
                      onClick={() => setActiveZone('stock')}
                    >
                      <strong>Stock</strong>
                    </button>
                    <button
                      type="button"
                      className={`wf-mb-zone ${activeZone === 'memory' ? 'is-selected' : ''}`}
                      onMouseEnter={() => setActiveZone('memory')}
                      onClick={() => setActiveZone('memory')}
                    >
                      <strong>Memory</strong>
                    </button>
                  </div>
                </div>
              </div>

              {/* Active Zone Explanation + Quick Legend */}
              <div className="wf-board-tour-info">
                <div className="wf-explain-box wf-box-gold wf-board-active-box">
                  <span className="wf-board-where">{BOARD_ZONES[activeZone].where}</span>
                  <h4>{BOARD_ZONES[activeZone].label}</h4>
                  <p>{BOARD_ZONES[activeZone].desc}</p>
                </div>

                <div className="wf-board-quick-pills">
                  {(Object.keys(BOARD_ZONES) as BoardZoneKey[]).map(key => (
                    <button
                      key={key}
                      type="button"
                      className={`wf-board-qpill ${activeZone === key ? 'is-selected' : ''}`}
                      onClick={() => setActiveZone(key)}
                    >
                      {BOARD_ZONES[key].label.split(' (')[0]}
                    </button>
                  ))}
                </div>

                <div className="wf-tut-takeaway">
                  <strong>Lesson 1 Mastered!</strong> You know every card stat AND every board zone — jump into{' '}
                  <strong>Lesson 2</strong> to play your first turn live!
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="wf-anatomy-footer">
        <button
          type="button"
          className="wf-btn wf-btn-ghost"
          disabled={step === 1}
          onClick={() => setStep(s => Math.max(1, s - 1))}
        >
          ← Previous
        </button>

        <div className="wf-tut-dots" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6].map(n => (
            <span
              key={n}
              className={`wf-tut-dot ${n < step ? 'is-done' : n === step ? 'is-now' : ''}`}
            />
          ))}
        </div>

        {step < TOTAL_STEPS ? (
          <button
            type="button"
            className="wf-btn wf-btn-gold"
            onClick={() => setStep(s => Math.min(TOTAL_STEPS, s + 1))}
          >
            Next:{' '}
            {step === 1
              ? 'Level, Cost & Color'
              : step === 2
              ? 'Power & Soul'
              : step === 3
              ? 'Trigger Icons'
              : step === 4
              ? 'Abilities & Tags'
              : 'Tour the Game Board'}{' '}
            →
          </button>
        ) : (
          <button type="button" className="wf-btn wf-btn-gold" onClick={onStartNextLesson}>
            Start Lesson 2: Turn Flow →
          </button>
        )}
      </footer>
    </div>
  );
};
