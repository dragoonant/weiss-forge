import { getCardDef } from '../data/index';
import {
  canDeclareAttack,
  canPlayCharacter,
  canPlayEvent,
  canUseAct,
  createMatch,
} from '../engine/index';
import type {
  CardInstance,
  GameState,
  GameView,
  Phase,
  PlayerState,
  StagePose,
  StageSlotIndex,
} from '../engine/types';

export type TutorialHighlight =
  | 'clock'
  | 'center'
  | 'back'
  | 'climax'
  | 'attack'
  | 'phase-orb'
  | 'act'
  | 'swap'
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
  takeaway?: string;
}

export interface TutorialScenarioDef {
  id: string;
  number: number;
  kind?: 'anatomy' | 'battle';
  title: string;
  subtitle: string;
  duration: string;
  concepts: string[];
  featuredCardId: string;
  playerDeckId: string;
  oppDeckId: string;
  takeaway: string;
  buildState: () => GameState;
  evaluateCoach: (gameView: GameView, state: GameState) => TutorialLesson;
}

interface SeatRig {
  hand?: string[];
  stage?: Partial<Record<StageSlotIndex, { cardId: string; pose?: StagePose }>>;
  clock?: string[];
  level?: string[];
  stock?: string[];
  waitingRoom?: string[];
  climax?: string | null;
  deckTop?: string[];
  /** Move any remaining Climaxes out of the top N deck positions (useful for Scenario 8 finisher). */
  noClimaxInTop?: number;
  /** Exact remaining deck size (extra cards move into Waiting Room). */
  trimDeckTo?: number;
  mulliganDone?: boolean;
}

function takeCard(pool: CardInstance[], cardId: string): CardInstance {
  const idx = pool.findIndex(c => c.cardId === cardId);
  if (idx < 0) {
    throw new Error(`Tutorial rig missing cardId "${cardId}" in player's 50-card deck`);
  }
  return pool.splice(idx, 1)[0];
}

function rigPlayer(p: PlayerState, rig: SeatRig): void {
  // Gather all 50 card instances back into one pool (guarantees exact 50-card conservation!)
  const pool: CardInstance[] = [
    ...p.deck,
    ...p.hand,
    ...p.clock,
    ...p.level,
    ...p.stock,
    ...p.waitingRoom,
    ...p.memory,
    ...p.resolution,
  ];
  if (p.climax) pool.push(p.climax);
  for (const st of p.stage) {
    if (st) pool.push(st.card);
  }

  p.deck = [];
  p.hand = [];
  p.clock = [];
  p.level = [];
  p.stock = [];
  p.waitingRoom = [];
  p.memory = [];
  p.resolution = [];
  p.climax = null;
  p.stage = [null, null, null, null, null];
  p.refreshPointsPending = 0;
  p.attacksDeclaredThisTurn = 0;
  p.mulliganDone = rig.mulliganDone ?? true;

  for (const id of rig.level ?? []) p.level.push(takeCard(pool, id));
  for (const id of rig.clock ?? []) p.clock.push(takeCard(pool, id));
  for (const id of rig.stock ?? []) p.stock.push(takeCard(pool, id));
  for (const id of rig.hand ?? []) p.hand.push(takeCard(pool, id));
  if (rig.climax) p.climax = takeCard(pool, rig.climax);

  if (rig.stage) {
    for (const [k, spec] of Object.entries(rig.stage)) {
      if (!spec) continue;
      const slot = Number(k) as StageSlotIndex;
      p.stage[slot] = {
        card: takeCard(pool, spec.cardId),
        pose: spec.pose ?? 'STAND',
        tempPower: 0,
        tempSoul: 0,
        tempPowerOppTurn: 0,
        attackedThisTurn: false,
        enteredThisTurn: false,
        usedOncePerTurnIds: [],
      };
    }
  }

  for (const id of rig.waitingRoom ?? []) p.waitingRoom.push(takeCard(pool, id));

  const forcedTop: CardInstance[] = [];
  for (const id of rig.deckTop ?? []) forcedTop.push(takeCard(pool, id));

  // Remaining pool forms the rest of the deck
  let rest = [...pool];
  if (rig.trimDeckTo !== undefined) {
    const keepInRest = Math.max(0, rig.trimDeckTo - forcedTop.length);
    const overflow = rest.slice(keepInRest);
    rest = rest.slice(0, keepInRest);
    p.waitingRoom.push(...overflow);
  }

  if (rig.noClimaxInTop && rig.noClimaxInTop > 0) {
    const nonCx = rest.filter(c => getCardDef(c.cardId).type !== 'Climax');
    const cxs = rest.filter(c => getCardDef(c.cardId).type === 'Climax');
    rest = [...nonCx, ...cxs];
  }

  p.deck = [...forcedTop, ...rest];
}

function buildRiggedScenario(opts: {
  seed: number;
  playerDeckId: string;
  oppDeckId: string;
  turn: number;
  activeSeat: 0 | 1;
  phase: Phase;
  playerRig: SeatRig;
  oppRig: SeatRig;
}): GameState {
  const st = createMatch({
    seed: opts.seed,
    firstSeat: opts.activeSeat,
    deckIds: [opts.playerDeckId, opts.oppDeckId],
    playerNames: ['You', getCardDef(opts.oppRig.hand?.[0] ?? opts.oppRig.stage?.[0]?.cardId ?? opts.oppRig.stage?.[1]?.cardId ?? opts.oppRig.deckTop?.[0] ?? 'SFN/S108-E083').seriesName.split(':')[0].trim()],
  });
  st.turn = opts.turn;
  st.activeSeat = opts.activeSeat;
  st.firstSeat = opts.activeSeat;
  st.phase = opts.phase;
  st.pending = null;
  st.pendingQueue = [];
  st.combat = null;
  st.log = [];

  rigPlayer(st.players[0], opts.playerRig);
  rigPlayer(st.players[1], opts.oppRig);

  return st;
}

export const TUTORIAL_SCENARIOS: TutorialScenarioDef[] = [
  /* ==========================================================================
   * LESSON 1: READING A CARD & THE 3 CARD TYPES (INTERACTIVE ANATOMY SHOWCASE)
   * ========================================================================== */
  {
    id: 'card-anatomy',
    number: 1,
    kind: 'anatomy',
    title: 'Reading a Card: Types, Numbers & Icons',
    subtitle: 'Visual breakdown of Characters, Events & Climaxes — Level, Cost, Color, Power, Soul, Triggers & Ability tags.',
    duration: '~1 min',
    concepts: ['3 Card Types', 'Level vs Cost', 'Power vs Soul', 'Trigger Icons & [AUTO]/[ACT]'],
    featuredCardId: 'HOL/W104-E123',
    playerDeckId: 'hololive-comet',
    oppDeckId: 'frieren-journey',
    takeaway: 'Level checks your Level Zone, Cost pays Stock, Power wins Frontal battles, Soul deals Clock damage, and Climaxes cancel damage!',
    buildState: () =>
      buildRiggedScenario({
        seed: 1000,
        playerDeckId: 'hololive-comet',
        oppDeckId: 'frieren-journey',
        turn: 1,
        activeSeat: 0,
        phase: 'CLOCK',
        playerRig: { hand: ['HOL/W104-E123', 'HOL/W104-E112', 'HOL/W104-E111', 'HOL/W104-E145', 'HOL/W104-E121'] },
        oppRig: { hand: ['SFN/S108-E083', 'SFN/S108-E104', 'SFN/S108-E110', 'SFN/S108-E071', 'SFN/S108-E072'] },
      }),
    evaluateCoach: () => ({
      step: 1,
      totalSteps: 5,
      badge: 'LESSON 1 • CARD ANATOMY',
      title: 'Reading a Weiß Schwarz Card',
      body: 'Explore the 3 card types, Level, Cost, Power, Soul, Trigger Icons, and Ability tags.',
      actionHint: 'Step through all 5 visual breakdowns.',
      highlight: null,
    }),
  },

  /* ==========================================================================
   * LESSON 2: CLOCK, STAGE & DIRECT ATTACK
   * ========================================================================== */
  {
    id: 'basics-turn',
    number: 2,
    title: 'Turn Flow: Clock, Stage & Direct Attack',
    subtitle: 'Learn the core turn loop — Clock 1 to Draw 2, deploy Level 0s, and earn Stock by attacking.',
    duration: '~1 min',
    concepts: ['Clock → Draw 2', 'Level 0 (Free)', 'Center vs Back Stage', 'Direct Attack + Stock'],
    featuredCardId: 'HOL/W104-E112',
    playerDeckId: 'hololive-comet',
    oppDeckId: 'frieren-journey',
    takeaway: 'Every turn you can Clock 1 card to draw 2, play Level 0s for free, and attack to flip a Trigger and build Stock!',
    buildState: () =>
      buildRiggedScenario({
        seed: 1001,
        playerDeckId: 'hololive-comet',
        oppDeckId: 'frieren-journey',
        turn: 1,
        activeSeat: 0,
        phase: 'CLOCK',
        playerRig: {
          hand: [
            'HOL/W104-E071', // Lv 3 Nakiri Ayame (ideal Clock target!)
            'HOL/W104-E112', // Lv 0 Murasaki Shion (3500 Center Stage!)
            'HOL/W104-E111', // Lv 0 Moona Hoshinova (Back Stage support!)
            'HOL/W104-E139', // Lv 1 Ina
            'HOL/W104-E145', // COMET Climax
          ],
          deckTop: [
            'HOL/W104-E075', // Drawn on Clock 1
            'HOL/W104-E078', // Drawn on Clock 2
            'HOL/W104-E116', // +1 SOUL trigger flipped on Direct Attack!
          ],
        },
        oppRig: {
          hand: ['SFN/S108-E071', 'SFN/S108-E072', 'SFN/S108-E010', 'SFN/S108-TE02', 'SFN/S108-E079'],
          noClimaxInTop: 5,
        },
      }),
    evaluateCoach: (gameView, _state) => {
      const me = gameView.players[0];
      const totalSteps = 5;
      if (me.stock.length >= 1 || gameView.turn >= 2) {
        return {
          step: 5,
          totalSteps,
          badge: 'LESSON 2 COMPLETE',
          title: 'First Attack & Stock Earned!',
          body: 'Awesome! Your attack flipped the top card of your deck for a Trigger Check, moved it into Stock (your resource currency for Level 1–3 cards), and dealt Direct Soul damage to Frieren!',
          actionHint: 'Move on to Lesson 3 (Level Up & Color Rules), or keep playing!',
          highlight: null,
          isComplete: true,
          takeaway: 'Clock fuels your hand, Center Stage attacks, Back Stage supports, and every attack generates 1 Stock.',
        };
      }
      if (gameView.phase === 'CLOCK') {
        return {
          step: 1,
          totalSteps,
          badge: 'STEP 1 OF 5 • CLOCK PHASE',
          title: 'Pain for Power — Clock 1 to Draw 2',
          body: 'Weiß Schwarz has no land or energy deck! Instead, you voluntarily put 1 card from hand into your Clock to Draw 2 fresh cards. Drag your Level 3 Nakiri Ayame onto your glowing Clock panel (bottom-left). (Every 7 Clock = Level Up; Level 4 loses.)',
          actionHint: 'Drag 1 card from hand onto your glowing Clock box (bottom-left).',
          highlight: 'clock',
        };
      }
      if (gameView.phase === 'MAIN') {
        const centerCount = [0, 1, 2].filter(i => me.stage[i] !== null).length;
        const backCount = [3, 4].filter(i => me.stage[i] !== null).length;
        if (centerCount === 0) {
          return {
            step: 2,
            totalSteps,
            badge: 'STEP 2 OF 5 • CENTER STAGE',
            title: 'Deploy a Level 0 Attacker (0 Stock!)',
            body: 'Level 0 characters cost 0 Stock and ignore Color requirements. Your 3 Center Stage slots are your front-line attackers. Drag Murasaki Shion (Lv 0, 3500 Power) onto Center 1, 2, or 3!',
            actionHint: 'Drag a Level 0 character from hand onto any Center slot.',
            highlight: 'center',
          };
        }
        if (backCount === 0) {
          return {
            step: 3,
            totalSteps,
            badge: 'STEP 3 OF 5 • BACK STAGE',
            title: 'Place Support in Back Stage',
            body: 'Your 2 Back Stage slots cannot be attacked directly — they protect utility and Assist characters! Drag Moona Hoshinova (Lv 0) onto Back 1 or Back 2, then advance to Climax Phase.',
            actionHint: 'Drag a character to Back 1/2, or click Main → Climax on the right.',
            highlight: 'back',
          };
        }
        return {
          step: 3,
          totalSteps,
          badge: 'STEP 3 OF 5 • ADVANCE PHASE',
          title: 'Stage Set — Head to Attack!',
          body: 'Your front and back rows are ready! Click the glowing Main → Climax button on the right.',
          actionHint: 'Click Main → Climax on the right.',
          highlight: 'phase-orb',
        };
      }
      if (gameView.phase === 'CLIMAX') {
        return {
          step: 4,
          totalSteps,
          badge: 'STEP 4 OF 5 • CLIMAX PHASE',
          title: 'Notice Why COMET Is Locked (Color!)',
          body: 'If you clocked a Red card, your Blue COMET Climax is locked until you have Blue in Clock or Level (you’ll master Color Rules in Lesson 2!). Click To Attack Phase on the right — or drop COMET if you clocked Blue!',
          actionHint: 'Click To Attack Phase on the right.',
          highlight: 'phase-orb',
        };
      }
      return {
        step: 5,
        totalSteps,
        badge: 'STEP 5 OF 5 • DIRECT ATTACK',
        title: 'Declare a Direct Attack (+1 Bonus Soul!)',
        body: 'Because the opposing Center slot is empty, you can Direct Attack for +1 extra Soul! On Turn 1, the first player gets 1 attack. Click Direct (+1S) and watch your top card flip for a Trigger Check and become Stock!',
        actionHint: 'Click Direct (+1S) on your Center Stage character.',
        highlight: 'attack',
      };
    },
  },

  /* ==========================================================================
   * LESSON 2: LEVEL UP, COLOR REQUIREMENTS & STOCK
   * ========================================================================== */
  {
    id: 'level-and-color',
    number: 3,
    title: 'Level Up, Color Rules & Stock',
    subtitle: 'Trigger a 7-card Level Up to unlock Blue, then spend Stock to play Level 1 Characters & Events.',
    duration: '~1 min',
    concepts: ['7 Clock = Level Up', 'Level Zone Colors', 'Events', 'Paying Stock'],
    featuredCardId: 'SFN/S108-E079',
    playerDeckId: 'frieren-journey',
    oppDeckId: 'bocchi-kessoku',
    takeaway: 'Level 0 ignores color, but Level 1+ Characters, Events, and Climaxes require a matching color in your Clock or Level Zone.',
    buildState: () =>
      buildRiggedScenario({
        seed: 2002,
        playerDeckId: 'frieren-journey',
        oppDeckId: 'bocchi-kessoku',
        turn: 3,
        activeSeat: 0,
        phase: 'CLOCK',
        playerRig: {
          clock: [
            'SFN/S108-E005', // 6 Yellow cards in Clock (6/7, NO Blue!)
            'SFN/S108-E010',
            'SFN/S108-TE02',
            'SFN/S108-E015',
            'SFN/S108-E020',
            'SFN/S108-E002',
          ],
          stock: ['SFN/S108-E005', 'SFN/S108-E010'],
          hand: [
            'SFN/S108-E072', // Blue Lv 0 -> Clock this to hit 7/7 AND get Blue!
            'SFN/S108-E079', // Blue Lv 1/0 Frieren (currently locked!)
            'SFN/S108-E104', // Blue Lv 1/0 Event: Flight Magic (currently locked!)
            'SFN/S108-TE15', // Blue Lv 1/1 Backup
          ],
          deckTop: ['SFN/S108-E071', 'SFN/S108-E015', 'SFN/S108-E079', 'SFN/S108-E083', 'SFN/S108-E002', 'SFN/S108-E071'],
        },
        oppRig: {
          level: ['BTR/W107-E001'],
          hand: ['BTR/W107-E002', 'BTR/W107-E071', 'BTR/W107-E068', 'BTR/W107-E083'],
          stage: { 1: { cardId: 'BTR/W107-E071' } },
        },
      }),
    evaluateCoach: (gameView, state) => {
      const me = gameView.players[0];
      const totalSteps = 3;
      const playedLv1OrEvent =
        state.log.some(e => e.seat === 0 && (e.kind === 'PLAY_EVENT' || (e.kind === 'PLAY_CHAR' && e.cardId && getCardDef(e.cardId).level >= 1)));

      if (me.level.length >= 1 && playedLv1OrEvent) {
        return {
          step: 3,
          totalSteps,
          badge: 'LESSON 3 COMPLETE',
          title: 'Level & Color Mastery Unlocked!',
          body: 'You hit 7 Clock, locked Blue permanently into your Level Zone, and played a Level 1 Blue card! Remember: cards in Clock clear when you Level Up, but cards in your Level Zone unlock that Color for the ENTIRE rest of the match.',
          actionHint: 'Jump to Lesson 4 (Combat Lanes & Slot Swapping) or keep playing!',
          highlight: null,
          isComplete: true,
          takeaway: 'Always pick a Level Zone color you need for your Level 1–3 finishers and Climaxes.',
        };
      }
      if (gameView.pending?.kind === 'LEVEL_UP' && gameView.pending.seat === 0) {
        return {
          step: 2,
          totalSteps,
          badge: 'STEP 2 OF 3 • LEVEL UP CHOICE',
          title: 'Pick the BLUE Card for Your Level Zone!',
          body: 'You hit 7 cards in Clock! Choose 1 card to place permanently into your Level Zone (the other 6 go to Waiting Room). Pick the BLUE Frieren card so Blue stays unlocked for your Level 1 Frieren and Flight Magic Event!',
          actionHint: 'Click the BLUE card in the Level Up picker and confirm.',
          highlight: null,
        };
      }
      if (gameView.phase === 'CLOCK' && me.level.length === 0) {
        return {
          step: 1,
          totalSteps,
          badge: 'STEP 1 OF 3 • TRIGGER LEVEL UP',
          title: '6/7 Clock — Clock BLUE to Level Up!',
          body: 'Notice you are Level 0 with 6 Yellow cards in Clock (6/7), so your Blue Level 1 cards in hand are locked! Drag your Blue Level 0 Winter Clothes, Frieren onto your Clock (bottom-left) to hit 7/7 and trigger an immediate Level Up!',
          actionHint: 'Drag Blue Lv 0 "Winter Clothes, Frieren" onto your Clock box.',
          highlight: 'clock',
        };
      }
      const canPlayEv = me.hand.some(h => !('hidden' in h) && getCardDef(h.cardId).type === 'Event' && canPlayEvent(state, 0, h.uid).ok);
      const canPlayL1 = me.hand.some(h => !('hidden' in h) && getCardDef(h.cardId).level >= 1 && canPlayCharacter(state, 0, h.uid, 0).ok);
      return {
        step: 3,
        totalSteps,
        badge: 'STEP 3 OF 3 • PLAY LEVEL 1 CARD',
        title: 'Blue Is Unlocked — Deploy Level 1 or Event!',
        body: canPlayL1 || canPlayEv
          ? 'Look at your hand — now that you are Level 1 with Blue in your Level Zone, New Year’s Celebration, Frieren (Lv 1) and Flight Magic (Event) are glowing playable! Drag either one onto the Stage!'
          : 'You leveled up! Drag any glowing Level 1 card onto your Center Stage to finish this lesson.',
        actionHint: 'Drag "New Year\'s Celebration, Frieren" or "Flight Magic" onto Stage.',
        highlight: 'center',
      };
    },
  },

  /* ==========================================================================
   * LESSON 3: FRONT, SIDE, DIRECT & SLOT SWAPPING
   * ========================================================================== */
  {
    id: 'combat-lanes',
    number: 4,
    title: 'Combat Lanes: Swap, Front, Side & Direct',
    subtitle: 'Outmaneuver a massive 9,500 Power wall by swapping lanes, Front-Reversing weak foes, and Side Attacking safely.',
    duration: '~1 min',
    concepts: ['Stage Slot Swap', 'Frontal Attack', 'Side Attack (−Opp Lv)', 'Direct Attack (+1S)'],
    featuredCardId: 'LRC/W105-E034',
    playerDeckId: 'lycoris-duo',
    oppDeckId: 'overlord-nazarick',
    takeaway: 'Swap lanes in Main Phase to dodge bad Power matchups; Side Attack deals safe reduced damage without getting Reversed.',
    buildState: () =>
      buildRiggedScenario({
        seed: 3003,
        playerDeckId: 'lycoris-duo',
        oppDeckId: 'overlord-nazarick',
        turn: 3,
        activeSeat: 0,
        phase: 'MAIN',
        playerRig: {
          level: ['LRC/W105-E034'],
          stock: ['LRC/W105-E001', 'LRC/W105-E004'],
          stage: {
            1: { cardId: 'LRC/W105-E006' }, // 3000 Power facing Demiurge 2000 -> easy Frontal Reverse!
            2: { cardId: 'LRC/W105-E034' }, // 4500 Power stuck facing Ainz 9500!! Swap to empty Center 1 (slot 0)!
          },
          hand: ['LRC/W105-E005', 'LRC/W105-E002', 'LRC/W105-E018'],
          deckTop: ['LRC/W105-E004', 'LRC/W105-E001', 'LRC/W105-E005'],
        },
        oppRig: {
          level: ['OVL/S99-E025', 'OVL/S99-E031'],
          stage: {
            0: { cardId: 'OVL/S99-E028' }, // Opp slot 0 faces Player slot 2 -> Sorcerer King Ainz 9500 Power!
            1: { cardId: 'OVL/S99-E030' }, // Opp slot 1 faces Player slot 1 -> Demiurge 2000 Power!
            // Opp slot 2 (facing Player slot 0) is EMPTY -> Free Direct (+1S)!
          },
          hand: ['OVL/S99-E029', 'OVL/S99-E026', 'OVL/S99-E031'],
          noClimaxInTop: 6,
        },
      }),
    evaluateCoach: (gameView, state) => {
      const me = gameView.players[0];
      const totalSteps = 3;
      const attacks = state.players[0].attacksDeclaredThisTurn;
      if (attacks >= 2 || gameView.turn >= 4) {
        return {
          step: 3,
          totalSteps,
          badge: 'LESSON 4 COMPLETE',
          title: 'Tactical Lane Control Mastered!',
          body: 'Well played! By swapping away from Ainz’s 9,500 wall into the open lane (or using Side Attack to dodge combat) while Front-Reversing Demiurge, you maximized damage without losing your Stage!',
          actionHint: 'Continue to Lesson 5 (Climax & CXCOMBO) or finish this turn!',
          highlight: null,
          isComplete: true,
          takeaway: 'Click two Stage slots in Main Phase to swap for free. Frontal compares Power; Side avoids Reverse (−Opp Lv Soul); Direct adds +1 Soul.',
        };
      }
      if (gameView.phase === 'MAIN') {
        const movedToLeft = me.stage[0] !== null;
        if (!movedToLeft) {
          return {
            step: 1,
            totalSteps,
            badge: 'STEP 1 OF 3 • SWAP STAGE LANES',
            title: 'Dodge Ainz’s 9,500 Wall — Click to Swap!',
            body: 'Look across the board: your right character (4,500 Power) is facing Ainz (9,500 Power!), while the left lane is WIDE OPEN! During Main Phase you can swap Stage slots for FREE: click your right character (Center 3), then click empty Center 1!',
            actionHint: 'Click Center 3 (Takina & Chisato), then click empty Center 1 to move.',
            highlight: 'swap',
          };
        }
        return {
          step: 2,
          totalSteps,
          badge: 'STEP 2 OF 3 • ADVANCE TO COMBAT',
          title: 'Perfect Positioning — Enter Attack Phase!',
          body: 'Now Takina & Chisato has an open lane for Direct (+1S), and Café LycoReco Chisato (3,000) beats Demiurge (2,000) in the middle! Click Main → Climax (then To Attack Phase) on the right.',
          actionHint: 'Click Main → Climax on the right.',
          highlight: 'phase-orb',
        };
      }
      if (gameView.phase === 'CLIMAX') {
        return {
          step: 2,
          totalSteps,
          badge: 'STEP 2 OF 3 • ENTER ATTACK PHASE',
          title: 'Head Into Attack Phase',
          body: 'No Climax needed here — click To Attack Phase on the right to declare your Frontal and Direct attacks!',
          actionHint: 'Click To Attack Phase on the right.',
          highlight: 'phase-orb',
        };
      }
      return {
        step: 3,
        totalSteps,
        badge: 'STEP 3 OF 3 • FRONTAL, DIRECT & SIDE',
        title: 'Execute Your Attacks!',
        body: 'Click Frontal on your middle character (3,000 beats 2,000 to Reverse Demiurge!) and Direct (+1S) on your open-lane character! (Note: whenever you MUST swing into a bigger wall, pick Side to deal Soul − Opp Level damage without getting Reversed.)',
        actionHint: 'Declare 2 attacks using Direct (+1S) and Frontal (or Side).',
        highlight: 'attack',
      };
    },
  },

  /* ==========================================================================
   * LESSON 4: CLIMAX PHASE & CXCOMBO SURGE
   * ========================================================================== */
  {
    id: 'climax-cxcombo',
    number: 5,
    title: 'Climax Phase & CXCOMBO Surge',
    subtitle: 'Drop a widescreen Climax to buff your whole Stage and unleash a matching character’s CXCOMBO!',
    duration: '~1 min',
    concepts: ['Widescreen Climax', '+1000 Power / +1 Soul', 'CXCOMBO Activation', 'Gate Trigger'],
    featuredCardId: 'HOL/W104-E144',
    playerDeckId: 'hololive-comet',
    oppDeckId: 'frieren-journey',
    takeaway: 'Always pair your CXCOMBO characters with their matching widescreen Climax — hover any card to see its CXCOMBO partner.',
    buildState: () =>
      buildRiggedScenario({
        seed: 4004,
        playerDeckId: 'hololive-comet',
        oppDeckId: 'frieren-journey',
        turn: 3,
        activeSeat: 0,
        phase: 'CLIMAX',
        playerRig: {
          level: ['HOL/W104-E111'], // Blue unlocked!
          stock: ['HOL/W104-E112', 'HOL/W104-E116'],
          stage: {
            0: { cardId: 'HOL/W104-E120' }, // Nanashi Mumei (CXCOMBO: "On a Twilight Hill")
            1: { cardId: 'HOL/W104-E139' }, // Ninomae Ina'nis (6500 on your turn!)
          },
          hand: [
            'HOL/W104-E144', // "On a Twilight Hill" widescreen Blue Gate Climax!
            'HOL/W104-E112',
            'HOL/W104-E121',
          ],
          deckTop: ['HOL/W104-E123', 'HOL/W104-E116', 'HOL/W104-E111'],
        },
        oppRig: {
          level: ['SFN/S108-E072'],
          stage: {
            1: { cardId: 'SFN/S108-E079' }, // 4500 Frieren
            2: { cardId: 'SFN/S108-E015' }, // facing player slot 0 (Mumei)
          },
          hand: ['SFN/S108-E071', 'SFN/S108-E005', 'SFN/S108-E010'],
          noClimaxInTop: 6,
        },
      }),
    evaluateCoach: (gameView, state) => {
      const me = gameView.players[0];
      const totalSteps = 2;
      const cxFired = state.log.some(e => e.seat === 0 && e.kind === 'CX_COMBO');
      if (cxFired || (me.climax !== null && state.players[0].attacksDeclaredThisTurn >= 1)) {
        return {
          step: 2,
          totalSteps,
          badge: 'LESSON 5 COMPLETE',
          title: 'CXCOMBO Unleashed!',
          body: 'Look at that burst! Playing "On a Twilight Hill" boosted your entire Stage by +1000 Power & +1 Soul AND triggered Nanashi Mumei’s CXCOMBO bonus on attack! At End Phase, Climaxes move to Waiting Room so you can cycle them back into your deck.',
          actionHint: 'Advance to Lesson 6 (Climax Cancel & Deck Refresh) or finish this turn!',
          highlight: null,
          isComplete: true,
          takeaway: 'Every deck runs 8 Climaxes (max allowed). Match them to your CXCOMBO characters for huge advantage swings.',
        };
      }
      if (gameView.phase === 'CLIMAX' && !me.climax) {
        return {
          step: 1,
          totalSteps,
          badge: 'STEP 1 OF 2 • PLAY WIDESCREEN CLIMAX',
          title: 'Drag "On a Twilight Hill" to Your Climax!',
          body: 'Nanashi Mumei (Center 1) has a CXCOMBO tied to "On a Twilight Hill". Drag your glowing widescreen Climax card from hand into YOUR CLIMAX on the left — watch both Center characters jump +1000 Power & +1 Soul immediately!',
          actionHint: 'Drag "On a Twilight Hill" onto Your Climax (left column).',
          highlight: 'climax',
        };
      }
      return {
        step: 2,
        totalSteps,
        badge: 'STEP 2 OF 2 • TRIGGER CXCOMBO',
        title: 'Attack with Nanashi Mumei!',
        body: 'Your Climax is blazing! Click Frontal on Nanashi Mumei (Center 1) — her power surges past the defender AND her CXCOMBO fires automatically on attack!',
        actionHint: 'Click Frontal on Nanashi Mumei (Center 1) to fire CXCOMBO.',
        highlight: 'attack',
      };
    },
  },

  /* ==========================================================================
   * LESSON 5: CLIMAX CANCEL & DECK REFRESH PENALTY
   * ========================================================================== */
  {
    id: 'cancel-refresh',
    number: 6,
    title: 'Climax Cancel & Deck Refresh',
    subtitle: 'Watch a flipped Climax CANCEL 3 incoming damage, then survive an Interrupt Deck Refresh!',
    duration: '~1 min',
    concepts: ['Climax Cancel', 'Deck Compression', 'Deck Refresh (0 Cards)', 'Refresh Penalty (Rule 9.2)'],
    featuredCardId: 'SFN/S108-E110',
    playerDeckId: 'frieren-journey',
    oppDeckId: 'chainsaw-public-safety',
    takeaway: 'Keeping a high ratio of Climaxes in your deck ("compression") triggers more Cancels; hitting 0 cards shuffles Waiting Room back in for 1 uncancelable Refresh Penalty.',
    buildState: () =>
      buildRiggedScenario({
        seed: 5005,
        playerDeckId: 'frieren-journey',
        oppDeckId: 'chainsaw-public-safety',
        turn: 4,
        activeSeat: 1,
        phase: 'ATTACK_DECLARE',
        playerRig: {
          level: ['SFN/S108-E072'],
          clock: ['SFN/S108-E005', 'SFN/S108-E010'],
          stock: ['SFN/S108-TE02', 'SFN/S108-E015'],
          hand: ['SFN/S108-E079', 'SFN/S108-E083', 'SFN/S108-E071', 'SFN/S108-E104'],
          // ONLY 3 CARDS IN DECK! 2nd card is a Climax -> Guaranteed CLIMAX CANCEL, then next hit triggers REFRESH!
          deckTop: ['SFN/S108-E005', 'SFN/S108-E110', 'SFN/S108-E010'],
          trimDeckTo: 3,
        },
        oppRig: {
          level: ['CSM/S96-E001'],
          stage: {
            0: { cardId: 'CSM/S96-E002' }, // 2 Soul + Direct (+1S) = 3 Damage -> flips card 1, then card 2 CLIMAX CANCEL!!
            1: { cardId: 'CSM/S96-E001' }, // 1 Soul + Direct (+1S) = 2 Damage -> flips card 3 -> DECK HITS 0 -> REFRESH!!
          },
          hand: ['CSM/S96-E004', 'CSM/S96-E006'],
          noClimaxInTop: 5,
        },
      }),
    evaluateCoach: (gameView, state) => {
      const totalSteps = 2;
      const sawCancel = state.log.some(e => e.kind === 'DAMAGE_CANCEL');
      const sawRefresh = state.log.some(e => e.kind === 'REFRESH');

      if (sawCancel && sawRefresh && gameView.activeSeat === 0) {
        return {
          step: 2,
          totalSteps,
          badge: 'LESSON 6 COMPLETE',
          title: 'Climax Cancel & Deck Refresh Survived!',
          body: 'Did you see that?! Flipping a Climax CANCELLED all 3 damage from Power’s swing, and when your Deck hit 0 cards, your Waiting Room immediately shuffled into a fresh deck (putting all your Climaxes back in!) at the cost of 1 uncancelable Refresh Penalty.',
          actionHint: 'Continue to Lesson 7 (Backup Counter Traps) or play out your turn!',
          highlight: null,
          isComplete: true,
          takeaway: 'Good players track how many Climaxes remain in their deck — fewer non-Climaxes left = higher Cancel odds!',
        };
      }
      if (sawCancel) {
        return {
          step: 2,
          totalSteps,
          badge: 'STEP 2 OF 2 • DECK REFRESH',
          title: 'CLIMAX CANCELLED! Now Watch Deck Refresh!',
          body: 'Your flipped Climax just cancelled 3 damage to Waiting Room! You now have only 1 card left in Deck — watch what happens on the next attack: as soon as your deck hits 0, Waiting Room shuffles back into a fresh deck and deals 1 Refresh Penalty!',
          actionHint: 'Click spotlight to skip or watch Chainsaw Man’s second attack trigger Deck Refresh.',
          highlight: null,
        };
      }
      return {
        step: 1,
        totalSteps,
        badge: 'STEP 1 OF 2 • WATCH CLIMAX CANCEL',
        title: 'Incoming 3-Soul Attack — Only 3 Cards in Deck!',
        body: 'Chainsaw Man is about to swing for 3 Soul! In Weiß Schwarz, damage flips cards from your deck one by one into Clock. Watch closely: the 2nd card of your deck is a Climax, which will CANCEL ALL 3 DAMAGE to your Waiting Room!',
        actionHint: 'Watch the incoming attack (click any spotlight banner to step faster).',
        highlight: null,
      };
    },
  },

  /* ==========================================================================
   * LESSON 6: COUNTER STEP & BACKUP TRAPS
   * ========================================================================== */
  {
    id: 'backup-counter',
    number: 7,
    title: 'Counter Step & Backup Traps',
    subtitle: 'Ambush an opponent’s Frontal Attack on THEIR turn by playing a Backup card from hand!',
    duration: '~1 min',
    concepts: ['Counter Window', 'Backup (+Power Fist)', 'Opponent-Turn Reversal', 'Stock Defense'],
    featuredCardId: 'HOL/W104-E121',
    playerDeckId: 'hololive-comet',
    oppDeckId: 'fate-heavens-feel',
    takeaway: 'Holding 1 open Stock and a Backup card in hand lets you punish greedy Frontal Attacks on your opponent’s turn!',
    buildState: () =>
      buildRiggedScenario({
        seed: 6006,
        playerDeckId: 'hololive-comet',
        oppDeckId: 'fate-heavens-feel',
        turn: 4,
        activeSeat: 1,
        phase: 'ATTACK_DECLARE',
        playerRig: {
          level: ['HOL/W104-E111'], // Level 1 Blue unlocked!
          stock: ['HOL/W104-E112', 'HOL/W104-E116'], // 2 Stock to pay Botan's 1-Stock Backup!
          stage: {
            1: { cardId: 'HOL/W104-E120' }, // Nanashi Mumei (4500 Power) defending Center 2!
          },
          hand: [
            'HOL/W104-E121', // Backstreet Lion, Shishiro Botan — COUNTER Backup +2000 (Lv 1 / Cost 1)!
            'HOL/W104-E139',
            'HOL/W104-E112',
          ],
          deckTop: ['HOL/W104-E144', 'HOL/W104-E111', 'HOL/W104-E112'],
        },
        oppRig: {
          level: ['FS/S77-E054', 'FS/S77-E001'],
          stage: {
            1: { cardId: 'FS/S77-E049' }, // Special Feelings, Sakura (5500 Power) attacking Mumei (4500)!
          },
          hand: ['FS/S77-E054', 'FS/S77-E004'],
          noClimaxInTop: 5,
        },
      }),
    evaluateCoach: (gameView, state) => {
      const totalSteps = 2;
      const usedBackup = state.log.some(e => e.seat === 0 && e.kind === 'BACKUP_COUNTER');

      if (usedBackup) {
        return {
          step: 2,
          totalSteps,
          badge: 'LESSON 7 COMPLETE',
          title: 'Ambush Reversal — Backup Trap Sprung!',
          body: 'BOOM! Shishiro Botan’s Backup boosted Nanashi Mumei from 4,500 → 6,500 Power mid-battle, overpowering Sakura’s 5,500 and REVERSING your opponent’s attacker on their own turn! (Remember: Backup only opens during Frontal Attacks, never Side or Direct.)',
          actionHint: 'Advance to Lesson 8 (Brainstorm & Character Encore) or keep playing!',
          highlight: null,
          isComplete: true,
          takeaway: 'Leave 1–2 Stock open when you hold a Backup card — your opponent has to respect the Counter Step on every Frontal Attack.',
        };
      }
      if (gameView.pending?.kind === 'COUNTER_WINDOW' && gameView.pending.seat === 0) {
        return {
          step: 2,
          totalSteps,
          badge: 'STEP 2 OF 2 • PLAY YOUR BACKUP!',
          title: 'Counter Window Open — Spring the Trap!',
          body: 'Sakura (5,500 Power) just Frontal Attacked your Nanashi Mumei (4,500 Power)! Click Backstreet Lion, Shishiro Botan (+2,000 Backup, costs 1 Stock) right now to jump Mumei to 6,500 Power and REVERSE Sakura instead!',
          actionHint: 'Select "Backstreet Lion, Shishiro Botan" in the Counter modal and confirm!',
          highlight: null,
        };
      }
      return {
        step: 1,
        totalSteps,
        badge: 'STEP 1 OF 2 • INCOMING FRONTAL ATTACK',
        title: 'Hold Steady — Wait for the Counter Window!',
        body: 'Your opponent’s Sakura (5,500 Power) is about to Frontal Attack your Mumei (4,500 Power). Normally Mumei would be Reversed — but you have 2 Stock and a +2,000 Backup card in hand! Watch the Counter Window pop open...',
        actionHint: 'Wait for Sakura to declare Frontal Attack (Counter modal pops automatically).',
        highlight: null,
      };
    },
  },

  /* ==========================================================================
   * LESSON 7: BRAINSTORM [ACT] & CHARACTER ENCORE
   * ========================================================================== */
  {
    id: 'brainstorm-encore',
    number: 8,
    title: 'Brainstorm [ACT] & Character Encore',
    subtitle: 'Activate a Back-Stage Brainstorm to turn Stock into hand advantage, then save a Reversed ace with Encore!',
    duration: '~1 min',
    concepts: ['[ACT] Brainstorm', 'Rest Cost', '3-Stock Encore', 'Character Encore (Discard 1)'],
    featuredCardId: '5HY/W101-E051',
    playerDeckId: 'quints-nakano',
    oppDeckId: 'overlord-nazarick',
    takeaway: 'Back-stage Brainstorms convert spare Stock into free hand cards, and Encore keeps key Stage characters alive after a losing trade.',
    buildState: () =>
      buildRiggedScenario({
        seed: 7007,
        playerDeckId: 'quints-nakano',
        oppDeckId: 'overlord-nazarick',
        turn: 3,
        activeSeat: 0,
        phase: 'MAIN',
        playerRig: {
          level: ['5HY/W101-E051'], // Red + Level 1
          clock: ['5HY/W101-E026'], // Green also unlocked!
          stock: ['5HY/W101-E026', '5HY/W101-E028', '5HY/W101-E039'], // 3 Stock!
          stage: {
            1: { cardId: '5HY/W101-E051' }, // Unchanging Feelings, Nino Nakano (Character Encore!)
            3: { cardId: '5HY/W101-E030' }, // Outstanding Physical Ability, Yotsuba (Brainstorm 1, Rest!)
          },
          hand: ['5HY/W101-E024', '5HY/W101-E028', '5HY/W101-E035'],
          waitingRoom: ['5HY/W101-E029', '5HY/W101-E025', '5HY/W101-E032'],
          // Stack 2 Climaxes in the top 4 cards of deck -> GUARANTEED 2-HIT BRAINSTORM!!
          deckTop: ['5HY/W101-E074', '5HY/W101-E026', '5HY/W101-E048', '5HY/W101-E039', '5HY/W101-E028'],
        },
        oppRig: {
          level: ['OVL/S99-E025', 'OVL/S99-E053'],
          stage: {
            1: { cardId: 'OVL/S99-E054' }, // Dedicated Love for the Lord, Albedo (10,000 Power — beats Nino so Encore triggers!)
          },
          hand: ['OVL/S99-E029', 'OVL/S99-E026'],
          noClimaxInTop: 6,
        },
      }),
    evaluateCoach: (gameView, state) => {
      const totalSteps = 3;
      const didBrainstorm = state.log.some(e => e.seat === 0 && e.kind === 'BRAINSTORM');
      const didEncore = state.log.some(e => e.seat === 0 && e.kind === 'ENCORE');

      if (didBrainstorm && (didEncore || gameView.turn >= 4)) {
        return {
          step: 3,
          totalSteps,
          badge: 'LESSON 8 COMPLETE',
          title: 'Brainstorm & Encore Mastered!',
          body: 'You turned 1 Stock into a double-hit Brainstorm to refill your hand, AND learned how Encore lets Reversed characters stay on Stage in REST (either by paying 3 Stock on any character, or discarding 1 Character for printed Character Encore)!',
          actionHint: 'Ready for the Grand Finale — Lesson 9 (Level 3 Finisher)!',
          highlight: null,
          isComplete: true,
          takeaway: 'Keep a Brainstorm character in Back Stage all game, and use Character Encore to maintain board presence cheaply.',
        };
      }
      if (gameView.pending?.kind === 'ENCORE_WINDOW' && gameView.pending.seat === 0) {
        return {
          step: 3,
          totalSteps,
          badge: 'STEP 3 OF 3 • ENCORE STEP!',
          title: 'Save Nino Nakano with Character Encore!',
          body: 'Nino Nakano was Reversed by Albedo — normally she goes to Waiting Room. Because she has Character Encore, you can discard 1 Character from hand (or pay 3 Stock on ANY character) to keep her on Stage in REST for next turn!',
          actionHint: 'Choose Character Encore (or 3 Stock Encore) to revive Nino on Stage!',
          highlight: null,
        };
      }
      if (gameView.pending && gameView.pending.seat === 0) {
        return {
          step: 1,
          totalSteps,
          badge: 'STEP 1 OF 3 • BRAINSTORM HIT!',
          title: 'Double Climax Hit — Pick Your Cards!',
          body: 'Your Brainstorm flipped 2 Climaxes in the top 4 cards! Choose characters to add straight to your hand!',
          actionHint: gameView.pending.prompt,
          highlight: null,
        };
      }
      if (!didBrainstorm && gameView.phase === 'MAIN') {
        const canBs = canUseAct(state, 0, 3, 1).ok;
        return {
          step: 1,
          totalSteps,
          badge: 'STEP 1 OF 3 • ACTIVATE BRAINSTORM',
          title: 'Use Yotsuba’s [ACT] Brainstorm in Back Stage!',
          body: 'Look at Back 1: Yotsuba has a glowing Brainstorm button! Brainstorm pays 1 Stock and Rests her to flip the top 4 cards of your deck — every Climax flipped fetches a character into your hand! Click Brainstorm now!',
          actionHint: canBs ? 'Click the glowing "Brainstorm" button on Back 1 (Yotsuba).' : 'Advance to Attack Phase to test Encore.',
          highlight: canBs ? 'act' : 'phase-orb',
        };
      }
      if (gameView.phase === 'MAIN' || gameView.phase === 'CLIMAX') {
        return {
          step: 2,
          totalSteps,
          badge: 'STEP 2 OF 3 • TEST CHARACTER ENCORE',
          title: 'Head to Attack Phase to Test Encore!',
          body: 'Awesome Brainstorm! Now let’s see Character Encore in action: advance to Attack Phase and Frontal Attack Albedo (10,000 Power) with Nino Nakano — even though Nino gets Reversed, her Encore lets you save her!',
          actionHint: 'Click the Phase Orb on the right to enter Attack Phase.',
          highlight: 'phase-orb',
        };
      }
      const canAtk = canDeclareAttack(state, 0, 1, 'FRONTAL').ok;
      if (canAtk) {
        return {
          step: 2,
          totalSteps,
          badge: 'STEP 2 OF 3 • TRADE INTO ALBEDO',
          title: 'Frontal Attack with Nino Nakano!',
          body: 'Click Frontal on Nino Nakano (Center 2). She’ll deal damage AND get Reversed by Albedo’s 10,000 Power — then when you end Attack Phase, the Encore Step will pop open so you can revive her!',
          actionHint: 'Click Frontal on Nino Nakano (Center 2).',
          highlight: 'attack',
        };
      }
      return {
        step: 3,
        totalSteps,
        badge: 'STEP 3 OF 3 • ENTER ENCORE STEP',
        title: 'Click End Turn → Encore!',
        body: 'Now click End Turn → Encore on the right — the Encore Step will prompt you to save Reversed Nino Nakano!',
        actionHint: 'Click End Turn → Encore on the right.',
        highlight: 'phase-orb',
      };
    },
  },

  /* ==========================================================================
   * LESSON 8: TRIGGER ICONS, HEAL, BURN & LEVEL 4 VICTORY (GRAND FINALE!)
   * ========================================================================== */
  {
    id: 'triggers-finisher',
    number: 9,
    title: 'Grand Finale: Heal, Triggers & Level 3 Burn',
    subtitle: 'Summon Level 3 Hoshimachi Suisei to Heal, fire a Gate Trigger, and burn Frieren to Level 4 for victory!',
    duration: '~1–2 min',
    concepts: ['Level 3 Finisher', 'On-Play Heal', 'Gate Trigger', 'CXCOMBO Burn → Level 4 Win'],
    featuredCardId: 'HOL/W104-E123',
    playerDeckId: 'hololive-comet',
    oppDeckId: 'frieren-journey',
    takeaway: 'Level 3 is the climax of every game: Heal to stay alive, then combine Climax + Trigger Icons + Burn effects to close out Level 4!',
    buildState: () =>
      buildRiggedScenario({
        seed: 8008,
        playerDeckId: 'hololive-comet',
        oppDeckId: 'frieren-journey',
        turn: 7,
        activeSeat: 0,
        phase: 'MAIN',
        playerRig: {
          level: ['HOL/W104-E111', 'HOL/W104-E120', 'HOL/W104-E139'], // Level 3 Blue!
          clock: ['HOL/W104-E112', 'HOL/W104-E116', 'HOL/W104-E075', 'HOL/W104-E078'], // 4/7 Clock -> Suisei heals 1!
          stock: ['HOL/W104-E111', 'HOL/W104-E112', 'HOL/W104-E116', 'HOL/W104-E122'], // 4 Stock (2 for Suisei + 1 for Burn!)
          stage: {
            0: { cardId: 'HOL/W104-E139' }, // Ina (Lv 1) ready on Center 1
          },
          hand: [
            'HOL/W104-E123', // STELLAR into the GALAXY, Hoshimachi Suisei (Lv 3/2: On play Heal 1, CXCOMBO COMET Burn!)
            'HOL/W104-E145', // COMET widescreen Climax!
            'HOL/W104-E075', // Discard fodder for Suisei CXCOMBO Burn!
            'HOL/W104-E078',
          ],
          waitingRoom: ['HOL/W104-E144', 'HOL/W104-E120'], // Gate trigger target ready in WR!
          // Stack SOUL+GATE Climax right on top of deck so Attack #1 fires GATE Trigger!
          deckTop: ['HOL/W104-E144', 'HOL/W104-E116', 'HOL/W104-E121'],
        },
        oppRig: {
          level: ['SFN/S108-E072', 'SFN/S108-E079', 'SFN/S108-E005'], // Opponent is Level 3!
          clock: ['SFN/S108-E010', 'SFN/S108-TE02', 'SFN/S108-E015', 'SFN/S108-E020', 'SFN/S108-E002'], // 5/7 Clock — ONLY 2 DAMAGE FROM LEVEL 4!
          stage: {
            2: { cardId: 'SFN/S108-E079' }, // Facing player slot 0; Center 2 (slot 1) is EMPTY for Suisei Direct!
          },
          hand: ['SFN/S108-E071', 'SFN/S108-E072'],
          noClimaxInTop: 8, // Guaranteed clean finisher showcase!
        },
      }),
    evaluateCoach: (gameView, _state) => {
      const me = gameView.players[0];
      const totalSteps = 3;
      if (gameView.winner === 0) {
        return {
          step: 3,
          totalSteps,
          badge: 'ALL 9 LESSONS MASTERED!',
          title: 'CURTAIN CALL VICTORY — YOU KNOW WEIß SCHWARZ!',
          body: 'Incredible finish! You healed with Level 3 Suisei, dropped COMET, fired a Gate Trigger, and pushed Frieren past 7 Clock at Level 3 into Level 4 defeat! You now know every core rule of Weiß Schwarz — dive into Quick Duel or the Grand Stage Cup!',
          actionHint: 'Click Exit to pick any of the 12 official decks!',
          highlight: null,
          isComplete: true,
          takeaway: 'Every Weiß Schwarz match builds toward this Level 3 race: compress your deck, save Stock, and drop your finisher CXCOMBO!',
        };
      }
      const suiseiOnStage = me.stage.some(st => st?.card.cardId === 'HOL/W104-E123');
      if (gameView.phase === 'MAIN' && !suiseiOnStage) {
        return {
          step: 1,
          totalSteps,
          badge: 'STEP 1 OF 3 • LEVEL 3 FINISHER & HEAL',
          title: 'Summon Level 3 Hoshimachi Suisei!',
          body: 'Frieren is at Level 3, 5/7 Clock — just 2 damage away from Level 4 defeat! Drag STELLAR into the GALAXY, Hoshimachi Suisei (Lv 3, Cost 2 Stock) onto open Center 2. Watch her On-Play ability automatically HEAL 1 card from your Clock!',
          actionHint: 'Drag Level 3 "Hoshimachi Suisei" onto empty Center 2.',
          highlight: 'center',
        };
      }
      if (gameView.phase === 'MAIN' && suiseiOnStage) {
        return {
          step: 2,
          totalSteps,
          badge: 'STEP 2 OF 3 • ADVANCE TO CLIMAX',
          title: 'Clock Healed! Now Drop COMET!',
          body: 'Suisei healed your Clock by 1 and is ready to sing! Click Main → Climax on the right to enter Climax Phase.',
          actionHint: 'Click Main → Climax on the right.',
          highlight: 'phase-orb',
        };
      }
      if (gameView.phase === 'CLIMAX' && !me.climax) {
        return {
          step: 2,
          totalSteps,
          badge: 'STEP 2 OF 3 • PLAY COMET CLIMAX',
          title: 'Drop "COMET" to Activate Suisei’s CXCOMBO!',
          body: 'Drag COMET from your hand into YOUR CLIMAX on the left! This gives +1000 Power, +1 Soul, and unlocks Suisei’s devastating On-Attack Burn CXCOMBO!',
          actionHint: 'Drag "COMET" onto Your Climax (left column).',
          highlight: 'climax',
        };
      }
      if (gameView.pending && gameView.pending.seat === 0) {
        return {
          step: 3,
          totalSteps,
          badge: 'STEP 3 OF 3 • RESOLVE TRIGGER / BURN!',
          title: 'Fire Your Trigger & CXCOMBO Burn!',
          body: 'Resolve the prompt — pay 1 Stock & discard 1 for Suisei’s Burn, or grab a Climax with your Gate Trigger! Push Frieren to Level 4!',
          actionHint: gameView.pending.prompt,
          highlight: null,
        };
      }
      return {
        step: 3,
        totalSteps,
        badge: 'STEP 3 OF 3 • WIN THE MATCH!',
        title: 'Attack with Hoshimachi Suisei for Victory!',
        body: 'Click Direct (+1S) on Hoshimachi Suisei! Watch her COMET Burn, Gate Trigger (+1 Soul + salvage Climax!), and Direct Soul damage push Frieren to Level 4 Curtain Call!',
        actionHint: 'Click Direct (+1S) on Hoshimachi Suisei!',
        highlight: 'attack',
      };
    },
  },
];

export function getTutorialScenario(id: string): TutorialScenarioDef {
  return TUTORIAL_SCENARIOS.find(s => s.id === id) ?? TUTORIAL_SCENARIOS[0];
}
