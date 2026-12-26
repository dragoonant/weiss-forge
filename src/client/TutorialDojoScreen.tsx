import React from 'react';
import { CardFace, type ZoomRequest } from './CardFace';
import { TUTORIAL_SCENARIOS } from './tutorialScenarios';

export interface TutorialDojoScreenProps {
  completedIds: string[];
  onStartScenario: (scenarioId: string) => void;
  onBack: () => void;
  onOpenRules: () => void;
  onZoomStart: (req: ZoomRequest) => void;
  onZoomEnd: () => void;
}

export const TutorialDojoScreen: React.FC<TutorialDojoScreenProps> = ({
  completedIds,
  onStartScenario,
  onBack,
  onOpenRules,
  onZoomStart,
  onZoomEnd,
}) => {
  const doneSet = new Set(completedIds);
  const completedCount = TUTORIAL_SCENARIOS.filter(s => doneSet.has(s.id)).length;
  const nextRecommended =
    TUTORIAL_SCENARIOS.find(s => !doneSet.has(s.id)) ?? TUTORIAL_SCENARIOS[0];

  return (
    <div className="wf-screen wf-dojo-screen">
      <header className="wf-sub-header">
        <button type="button" className="wf-btn wf-btn-ghost" onClick={onBack}>
          ← Back to Stage
        </button>
        <div className="wf-sub-title-block">
          <span className="wf-sub-eyebrow">INTERACTIVE TRAINING • {TUTORIAL_SCENARIOS.length} FOCUSED LESSONS</span>
          <h2>Weiß Schwarz Tutorial Dojo</h2>
        </div>
        <div className="wf-dojo-header-right">
          <span className="wf-dojo-progress-pill">
            {completedCount} / {TUTORIAL_SCENARIOS.length} Mastered
          </span>
          <button type="button" className="wf-btn wf-btn-ghost" onClick={onOpenRules}>
            Rules Reference
          </button>
        </div>
      </header>

      <div className="wf-dojo-intro">
        <p>
          Each bite-sized scenario drops you directly into a live board tailored to teach one signature{' '}
          <strong>Weiß Schwarz</strong> mechanic — play in order from Lesson 1 to {TUTORIAL_SCENARIOS.length}, or jump straight to any rule you want to practice.
        </p>
        <button
          type="button"
          className="wf-btn wf-btn-gold"
          onClick={() => onStartScenario(nextRecommended.id)}
        >
          {completedCount === 0
            ? 'Start Lesson 1: Reading a Card →'
            : completedCount < TUTORIAL_SCENARIOS.length
            ? `Continue Lesson ${nextRecommended.number}: ${nextRecommended.title.split(':')[0]} →`
            : 'Replay Lesson 1 →'}
        </button>
      </div>

      <div className="wf-dojo-grid">
        {TUTORIAL_SCENARIOS.map(sc => {
          const isDone = doneSet.has(sc.id);
          const isNext = sc.id === nextRecommended.id && !isDone;
          return (
            <div
              key={sc.id}
              className={`wf-dojo-card ${isDone ? 'is-done' : ''} ${isNext ? 'is-next' : ''}`}
              onClick={() => onStartScenario(sc.id)}
              role="button"
              tabIndex={0}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onStartScenario(sc.id);
                }
              }}
            >
              <div className="wf-dojo-thumb" onClick={e => e.stopPropagation()}>
                <CardFace
                  cardId={sc.featuredCardId}
                  size="sm"
                  onZoomStart={onZoomStart}
                  onZoomEnd={onZoomEnd}
                />
              </div>
              <div className="wf-dojo-card-body">
                <div className="wf-dojo-card-top">
                  <span className="wf-dojo-num">LESSON {sc.number}</span>
                  <span className="wf-dojo-dur">{sc.duration}</span>
                  {isDone && <span className="wf-dojo-done-tag">✓ Mastered</span>}
                  {isNext && <span className="wf-dojo-next-tag">Up Next</span>}
                </div>
                <h3 className="wf-dojo-card-title">{sc.title}</h3>
                <p className="wf-dojo-card-sub">{sc.subtitle}</p>
                <div className="wf-dojo-concepts">
                  {sc.concepts.map(c => (
                    <span key={c} className="wf-dojo-chip">
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
