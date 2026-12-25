import React, { useState } from 'react';
import { getCardDef } from '../data/index';
import { canDeclareAttack, canPlayCharacter, canPlayClimax } from '../engine/index';
import type { GameState, GameView, StageSlotIndex } from '../engine/types';

export const TUTORIAL_SEED = 130;
export const TUTORIAL_PLAYER_DECK = 'hololive-comet';
export const TUTORIAL_OPP_DECK = 'frieren-journey';

export type TutorialHighlight =
  | 'clock'
  | 'center'
  | 'back'
  | 'climax'
  | 'attack'
  | 'phase-orb'
  | null;

export interface TutorialLesson {
  step: number;
  totalSteps: number;
  badge: string;
  title: string;
  body: string;
  actionHint: string;
  highlight: TutorialHighlight;
  isComplete?: boolean;
}

export function computeTutorialLesson(gameView: GameView, state: GameState): TutorialLesson {
  const me = gameView.players[0];
  const totalSteps = 9;

  if (gameView.winner !== null) {
    return {
      step: totalSteps,
      totalSteps,
      badge: 'TUTORIAL COMPLETE',
      title: gameView.winner === 0 ? 'Stage Victory — You Mastered the Basics!' : 'Great Practice Duel!',
      body: 'You experienced Clock-for-Draw, Center & Back Stage positioning, widescreen Climaxes, Triggers, Stock, and Climax Cancels. You are ready for Quick Duel or the 3-round Grand Stage Cup!',
      actionHint: 'Click Menu to pick any of the 12 Neo-Standard decks.',
      highlight: null,
      isComplete: true,
    };
  }

  // Contextual interrupts take priority whenever a key Weiß Schwarz rule fires
  if (gameView.pending && gameView.pending.seat === 0) {
    if (gameView.pending.kind === 'MULLIGAN') {
      return {
        step: 1,
        totalSteps,
        badge: 'STEP 1 OF 9 • OPENING HAND',
        title: 'Welcome to Weiß Schwarz — Mulligan',
        body: 'Goal: push your opponent to Level 4 (every 7 Clock = 1 Level). Only Level 0 cards can be played on Turn 1. Click your Level 3 cards (Nakiri Ayame) to swap them for fresh draws, keep your Level 0s & COMET Climax, then confirm!',
        actionHint: 'Select any Level 3 cards to redraw, then click Confirm Mulligan.',
        highlight: null,
      };
    }
    if (gameView.pending.kind === 'LEVEL_UP') {
      return {
        step: 9,
        totalSteps,
        badge: 'CORE RULE • LEVEL UP',
        title: '7 Clock Reached — Choose Your Level Card!',
        body: 'You hit 7 cards in Clock! Pick 1 card to lock permanently into your Level Zone. Its Color unlocks Level 1–3 Characters, Events, and Climaxes of that same color (the other 6 cards move to your Waiting Room).',
        actionHint: 'Click 1 card in the modal to set your new Level & Color.',
        highlight: null,
      };
    }
    if (gameView.pending.kind === 'COUNTER_WINDOW') {
      return {
        step: 9,
        totalSteps,
        badge: 'CORE RULE • COUNTER STEP',
        title: 'Defending a Frontal Attack — Backup!',
        body: 'Before Power is compared, you can discard a Backup character (with the green fist badge) from hand to give your defender a surprise Power boost and turn the battle around!',
        actionHint: 'Choose a Backup card if available, or click No Counter.',
        highlight: null,
      };
    }
    if (gameView.pending.kind === 'ENCORE_WINDOW') {
      return {
        step: 9,
        totalSteps,
        badge: 'CORE RULE • ENCORE',
        title: 'Keep a Reversed Character Alive?',
        body: 'Characters Reversed in combat head to your Waiting Room — unless you pay Encore (3 Stock or their printed Encore cost) to keep them on Stage in Rest position for next turn.',
        actionHint: 'Pay Encore to save your character, or send to Waiting Room.',
        highlight: null,
      };
    }
    return {
      step: 8,
      totalSteps,
      badge: 'TRIGGER / ABILITY CHOICE',
      title: 'Resolve Your Card Effect',
      body: 'Card triggers and abilities open visual pickers so you can inspect every option. Hover (or press & hold on touch) any card to read its full text.',
      actionHint: gameView.pending.prompt,
      highlight: null,
    };
  }

  // Opponent turn guidance (especially Turn 2!)
  if (gameView.activeSeat === 1) {
    return {
      step: 8,
      totalSteps,
      badge: 'STEP 8 OF 9 • CLIMAX CANCEL',
      title: 'Opponent Turn — Watch for Climax Cancel!',
      body: 'When you take Soul damage, cards flip from your deck into Clock one by one. If ANY flipped card is a Climax, ALL damage from that attack is CANCELLED and sent straight to your Waiting Room! That comeback tension is the heart of Weiß Schwarz.',
      actionHint: 'Watch Frieren play out her turn — your turn is next.',
      highlight: null,
    };
  }

  // Player Turn 1 & Turn 2 guided progression
  if (gameView.turn <= 2) {
    if (gameView.phase === 'CLOCK') {
      return {
        step: 2,
        totalSteps,
        badge: 'STEP 2 OF 9 • CLOCK PHASE',
        title: 'Pain for Power — Clock 1 to Draw 2',
        body: 'Unlike games with mana decks, you take voluntary damage to fuel your hand. Drag 1 card from your hand onto your glowing Clock panel (bottom-left) to immediately draw 2 cards! (Tip: clocking a high-level card keeps your Level 0s playable.)',
        actionHint: 'Drag 1 hand card to your Clock box (bottom-left), or click Skip Clock.',
        highlight: 'clock',
      };
    }

    if (gameView.phase === 'MAIN') {
      const centerCount = [0, 1, 2].filter(i => me.stage[i] !== null).length;
      const backCount = [3, 4].filter(i => me.stage[i] !== null).length;
      const hasPlayableChar = me.hand.some(
        h => !('hidden' in h) && getCardDef(h.cardId).type === 'Character' && canPlayCharacter(state, 0, h.uid, 0).ok
      );

      if (centerCount === 0 && hasPlayableChar) {
        return {
          step: 3,
          totalSteps,
          badge: 'STEP 3 OF 9 • MAIN PHASE',
          title: 'Deploy to Center Stage (Front Row)',
          body: 'Level 0 characters cost 0 Stock and ignore Color requirements! Your 3 Center Stage slots are your attackers and defenders. Drag a Level 0 character from your hand onto Center 1, 2, or 3.',
          actionHint: 'Drag a glowing Level 0 card from your hand onto any Center slot.',
          highlight: 'center',
        };
      }

      if (backCount === 0 && hasPlayableChar) {
        return {
          step: 4,
          totalSteps,
          badge: 'STEP 4 OF 9 • BACK STAGE',
          title: 'Add Support to Back Stage (Optional)',
          body: 'Nice! Your 2 Back Stage slots cannot be attacked directly — they hold support characters that buff your front row (+Power Assist or Brainstorm). Drag another Level 0 to Back 1 or Back 2, or advance to Climax Phase.',
          actionHint: 'Drag a character to Back 1/2, or click Main → Climax on the right.',
          highlight: 'back',
        };
      }

      return {
        step: 5,
        totalSteps,
        badge: 'STEP 5 OF 9 • ADVANCE PHASE',
        title: 'Stage Set — Enter Climax Phase',
        body: 'Looking sharp! (Bonus tip: during Main Phase you can click any two Stage slots to swap characters freely, or click ACT buttons on stage cards.) Click the glowing Main → Climax button on the right.',
        actionHint: 'Click Main → Climax on the right.',
        highlight: 'phase-orb',
      };
    }

    if (gameView.phase === 'CLIMAX') {
      const hasPlayableCx = me.hand.some(
        h => !('hidden' in h) && getCardDef(h.cardId).type === 'Climax' && canPlayClimax(state, 0, h.uid).ok
      );
      if (hasPlayableCx) {
        return {
          step: 6,
          totalSteps,
          badge: 'STEP 6 OF 9 • CLIMAX PHASE',
          title: 'Drop a Widescreen Climax!',
          body: 'Climax cards power up your entire front row (+1000 Power & +1 Soul) and activate matching CXCOMBO abilities! Drag your widescreen Climax from hand into Your Climax on the left.',
          actionHint: 'Drag your Climax card to Your Climax (left), or click To Attack Phase.',
          highlight: 'climax',
        };
      }
      return {
        step: 6,
        totalSteps,
        badge: 'STEP 6 OF 9 • CLIMAX PHASE',
        title: 'Climax Phase — Ready to Attack',
        body: 'When you hold a widescreen Climax matching your Level/Clock colors, you drop it here for big team buffs and CXCOMBOs. Click To Attack Phase on the right to start combat!',
        actionHint: 'Click To Attack Phase on the right.',
        highlight: 'phase-orb',
      };
    }

    if (gameView.phase === 'ATTACK_DECLARE') {
      const canAtk = [0, 1, 2].some(
        s =>
          canDeclareAttack(state, 0, s as StageSlotIndex, 'DIRECT').ok ||
          canDeclareAttack(state, 0, s as StageSlotIndex, 'FRONTAL').ok
      );
      if (canAtk) {
        return {
          step: 7,
          totalSteps,
          badge: 'STEP 7 OF 9 • ATTACK & STOCK',
          title: 'Declare Your First Attack!',
          body: 'On Turn 1, the first player gets 1 attack. Click Direct (+1S) on your Center character! Every attack flips your top deck card for a Trigger Check (+Soul / Gate / Book), then moves it into Stock — your resource currency for Level 1–3 cards!',
          actionHint: 'Click Direct (+1S) on your Center Stage character.',
          highlight: 'attack',
        };
      }
      return {
        step: 7,
        totalSteps,
        badge: 'STEP 7 OF 9 • END TURN',
        title: 'Attack Done — Pass the Turn!',
        body: 'Notice your Stock went up by 1 and your opponent took Soul damage (unless they flipped a Climax Cancel!). Click End Turn → Encore on the right to let Frieren take her turn.',
        actionHint: 'Click End Turn → Encore on the right.',
        highlight: 'phase-orb',
      };
    }
  }

  // Turn 3+: Free play coaching summary
  return {
    step: 9,
    totalSteps,
    badge: 'STEP 9 OF 9 • FREE PLAY',
    title: 'You Know the Loop — Play to Level 4!',
    body: 'Use Frontal Attack to Reverse weaker foes (compare Power), Side Attack for safe reduced damage (Soul − Opp Level), spend Stock on Level 1–3 characters once you Level Up, and hover/hold any card to inspect full abilities!',
    actionHint: 'Finish this match or hide the guide anytime.',
    highlight: null,
  };
}

export interface TutorialCoachProps {
  lesson: TutorialLesson;
  onExitTutorial: () => void;
}

export const TutorialCoach: React.FC<TutorialCoachProps> = ({ lesson, onExitTutorial }) => {
  const [minimized, setMinimized] = useState(false);

  if (minimized) {
    return (
      <div className="wf-tut-pill-wrap">
        <button
          type="button"
          className="wf-tut-reopen-btn"
          onClick={() => setMinimized(false)}
        >
          Tutorial Guide ({lesson.step}/{lesson.totalSteps}) — Show
        </button>
      </div>
    );
  }

  return (
    <aside className="wf-tut-coach" aria-live="polite" data-tutorial-step={lesson.step}>
      <div className="wf-tut-head">
        <span className="wf-tut-badge">{lesson.badge}</span>
        <div className="wf-tut-controls">
          <button type="button" className="wf-tut-mini-btn" onClick={() => setMinimized(true)}>
            Hide
          </button>
          <button type="button" className="wf-tut-mini-btn" onClick={onExitTutorial}>
            Exit
          </button>
        </div>
      </div>

      <h3 className="wf-tut-title">{lesson.title}</h3>
      <p className="wf-tut-body">{lesson.body}</p>

      <div className="wf-tut-foot">
        <span className="wf-tut-action-hint">{lesson.actionHint}</span>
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
