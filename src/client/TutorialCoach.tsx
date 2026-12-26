import React, { useState } from 'react';
import {
  TUTORIAL_SCENARIOS,
  type TutorialLesson,
  type TutorialScenarioDef,
} from './tutorialScenarios';

export type { TutorialHighlight, TutorialLesson } from './tutorialScenarios';

export interface TutorialCoachProps {
  scenario: TutorialScenarioDef;
  lesson: TutorialLesson;
  onReplay: () => void;
  onNextScenario: (nextId: string) => void;
  onExitToDojo: () => void;
}

export const TutorialCoach: React.FC<TutorialCoachProps> = ({
  scenario,
  lesson,
  onReplay,
  onNextScenario,
  onExitToDojo,
}) => {
  const [minimized, setMinimized] = useState(false);

  const nextScenario = TUTORIAL_SCENARIOS.find(s => s.number === scenario.number + 1) ?? null;

  if (minimized) {
    return (
      <div className="wf-tut-pill-wrap">
        <button
          type="button"
          className="wf-tut-reopen-btn"
          onClick={() => setMinimized(false)}
        >
          Lesson {scenario.number}/{TUTORIAL_SCENARIOS.length} ({lesson.step}/{lesson.totalSteps}) — Show Guide
        </button>
      </div>
    );
  }

  return (
    <aside
      className={`wf-tut-coach ${lesson.isComplete ? 'is-complete' : ''}`}
      aria-live="polite"
      data-tutorial-scenario={scenario.id}
      data-tutorial-step={lesson.step}
    >
      <div className="wf-tut-head">
        <span className="wf-tut-badge">
          LESSON {scenario.number}/{TUTORIAL_SCENARIOS.length} • {lesson.badge}
        </span>
        <div className="wf-tut-controls">
          <button type="button" className="wf-tut-mini-btn" onClick={onReplay}>
            Replay
          </button>
          <button type="button" className="wf-tut-mini-btn" onClick={() => setMinimized(true)}>
            Hide
          </button>
          <button type="button" className="wf-tut-mini-btn" onClick={onExitToDojo}>
            Dojo
          </button>
        </div>
      </div>

      <h3 className="wf-tut-title">{lesson.title}</h3>
      <p className="wf-tut-body">{lesson.body}</p>

      {lesson.isComplete && lesson.takeaway && (
        <div className="wf-tut-takeaway">
          <strong>Key Takeaway:</strong> {lesson.takeaway}
        </div>
      )}

      <div className="wf-tut-foot">
        {lesson.isComplete ? (
          <div className="wf-tut-complete-actions">
            {nextScenario ? (
              <button
                type="button"
                className="wf-btn wf-btn-gold wf-tut-next-btn"
                onClick={() => onNextScenario(nextScenario.id)}
              >
                Next: Lesson {nextScenario.number} ({nextScenario.title.split(':')[0]}) →
              </button>
            ) : (
              <button
                type="button"
                className="wf-btn wf-btn-gold wf-tut-next-btn"
                onClick={onExitToDojo}
              >
                Finish Dojo &amp; Return →
              </button>
            )}
            <button type="button" className="wf-tut-mini-btn" onClick={() => setMinimized(true)}>
              Keep Playing
            </button>
          </div>
        ) : (
          <span className="wf-tut-action-hint">{lesson.actionHint}</span>
        )}
        <div className="wf-tut-dots" aria-hidden="true">
          {Array.from({ length: lesson.totalSteps }).map((_, idx) => (
            <span
              key={idx}
              className={`wf-tut-dot ${idx + 1 < lesson.step ? 'is-done' : idx + 1 === lesson.step ? 'is-now' : ''}`}
            />
          ))}
        </div>
      </div>
    </aside>
  );
};
