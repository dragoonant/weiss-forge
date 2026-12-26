export type Seat = 0 | 1;
export type WsSide = 'W' | 'S';
export type WsColor = 'YELLOW' | 'GREEN' | 'RED' | 'BLUE';
export type CardType = 'Character' | 'Event' | 'Climax';
export type TriggerIcon =
  | 'SOUL'
  | 'COMEBACK'
  | 'GATE'
  | 'TREASURE'
  | 'STANDBY'
  | 'CHOICE'
  | 'DRAW'
  | 'POOL'
  | 'RETURN'
  | 'SHOT';

export type StagePose = 'STAND' | 'REST' | 'REVERSE';
export type StageSlotIndex = 0 | 1 | 2 | 3 | 4; // 0,1,2 = Center Stage (L,M,R); 3,4 = Back Stage (L,R)

export type Phase =
  | 'MULLIGAN'
  | 'STAND'
  | 'DRAW'
  | 'CLOCK'
  | 'MAIN'
  | 'CLIMAX'
  | 'ATTACK_DECLARE'
  | 'ATTACK_TRIGGER'
  | 'ATTACK_COUNTER'
  | 'ATTACK_DAMAGE'
  | 'ATTACK_BATTLE'
  | 'ENCORE'
  | 'END'
  | 'GAME_OVER';

export type AttackType = 'DIRECT' | 'FRONTAL' | 'SIDE';

// ============================================================
// Compositional Weiß Schwarz Ability Primitives (1:1 printed)
// ============================================================

export type ConditionSpec =
  | { kind: 'always' }
  | { kind: 'yourTurn' }
  | { kind: 'oppTurn' }
  | { kind: 'inCenterStage' }
  | { kind: 'inMiddleCenter' }
  | { kind: 'otherCharsAtLeast'; count: number }
  | { kind: 'charsAtLeast'; count: number }
  | { kind: 'climaxInArea'; name?: string }
  | { kind: 'wrClimaxAtMost'; count: number }
  | { kind: 'handAtLeast'; count: number }
  | { kind: 'handAtMost'; count: number }
  | { kind: 'stockAtMost'; count: number }
  | { kind: 'stockAtLeast'; count: number }
  | { kind: 'memoryAtLeast'; count: number }
  | { kind: 'experienceAtLeast'; totalLevel: number }
  | { kind: 'levelAtLeast'; level: number }
  | { kind: 'oppLevelAtLeast'; level: number };

export type ContAbility =
  | { kind: 'selfPower'; amount: number; cond?: ConditionSpec; perOtherChar?: number; perBackStage?: number; perOppChar?: number }
  | { kind: 'selfSoul'; amount: number; cond?: ConditionSpec }
  | { kind: 'globalPower'; amount: number; includeSelf?: boolean; cond?: ConditionSpec; onlyMiddleCenter?: boolean }
  | { kind: 'assistPower'; amount: number; cond?: ConditionSpec; onlyLevel3?: boolean }
  | { kind: 'assistLevel'; perLevel: number; cond?: ConditionSpec }
  | { kind: 'earlyPlay'; levelReduction: number; cond: ConditionSpec }
  | { kind: 'cannotSideAttack' }
  | { kind: 'handLimitBonus'; amount: number }
  | { kind: 'charEncore'; discardChar?: boolean; clockEncore?: boolean; stockCost?: number; cond?: ConditionSpec }
  | { kind: 'cxAura'; power: number; soul: number };

export type AutoTrigger =
  | 'onPlayHand'
  | 'onPlayStage'
  | 'onAttack'
  | 'onReverseOpponent'
  | 'onReversed'
  | 'onStageToWR'
  | 'onClimaxPlaced'
  | 'onOppAttackPhaseStart'
  | 'onAttackPhaseStart'
  | 'onEncoreStepStart'
  | 'onDamageCancelled'
  | 'onBackupUsed';

export interface AbilityCost {
  stock?: number;
  discard?: number;
  discardChar?: number;
  discardClimax?: number;
  clockTop?: number;
  clockHand?: number;
  restSelf?: boolean;
  restChars?: number;
  sacSelfToWR?: boolean;
  sacSelfToMemory?: boolean;
  sacOtherStageToWR?: boolean;
  cxToWR?: boolean;
}

export type EffectStep =
  | { kind: 'heal' }
  | { kind: 'clockToStock' }
  | { kind: 'burn'; amount: number; times?: number }
  | { kind: 'burnMillCount'; mill: number; dmgPerMatch: number; match: 'climax' | 'level0' | 'soulTrigger'; targetDeck: 'self' | 'opp' }
  | { kind: 'draw'; count: number; thenDiscard?: number }
  | { kind: 'searchDeck'; count: number; maxLevel?: number; cardType?: CardType | 'CharOrEvent'; toZone?: 'hand' | 'waitingRoom' }
  | { kind: 'salvage'; count: number; maxLevel?: number; cardType?: CardType | 'CharOrEvent'; toZone?: 'hand' | 'stock'; requireSoulTrigger?: boolean }
  | { kind: 'lookTopPick'; look: number; pick: number; filter?: 'Character' | 'Event' | 'Climax' | 'CharOrEvent' | 'Level1Plus' | 'Any'; restTo?: 'waitingRoom' | 'bottom' | 'top' }
  | { kind: 'millAndSalvageByLevel'; mill: number; mode: 'totalLevel' | 'soulCount' | 'charCount' }
  | { kind: 'mill'; count: number; target: 'self' | 'opp' }
  | { kind: 'buffSelf'; power: number; soul?: number; untilOppTurnEnd?: boolean; perOwnChar?: number; perOppChar?: number }
  | { kind: 'buffTarget'; power: number; soul?: number; untilOppTurnEnd?: boolean; perOwnChar?: number; includeOpp?: boolean }
  | { kind: 'buffAllOwn'; power: number; soul?: number }
  | { kind: 'blindStock'; count: number }
  | { kind: 'scryTop'; count: number; target: 'self' | 'opp'; allowMill?: boolean }
  | { kind: 'restandSelf' }
  | { kind: 'clockKickOpponent' }
  | { kind: 'bottomDeckKickOpponent' }
  | { kind: 'bounceOpponent'; maxLevel?: number }
  | { kind: 'levelBomb'; maxLevel?: number; maxCost?: number; dest?: 'reverse' | 'stock' | 'clock' | 'bottomDeck' }
  | { kind: 'runnerMove'; middleOnly?: boolean }
  | { kind: 'standbySummon'; maxLevelOffset?: number }
  | { kind: 'stockSwapOpponent' }
  | { kind: 'antiEarlyPlay'; dest: 'waitingRoom' | 'stock' | 'memory' }
  | { kind: 'doubleTrigger' }
  | { kind: 'returnSelfToHand' }
  | { kind: 'sendSelfToStock' }
  | { kind: 'sendSelfToMemory' }
  | { kind: 'clockSwapHand' }
  | { kind: 'topCheckStockIfLevel1Plus' }
  | { kind: 'oppWrReturnToDeck'; count: number }
  | { kind: 'noBackupThisBattle' }
  | { kind: 'cannotReverseThisTurn' }
  | { kind: 'grantOnCancelBurn'; amount: number; times?: number };

export interface AutoAbility {
  trigger: AutoTrigger;
  cxCombo?: string;
  cond?: ConditionSpec;
  cost?: AbilityCost;
  optional?: boolean;
  oncePerTurn?: boolean;
  steps: EffectStep[];
  label: string;
}

export interface ActAbility {
  kind: 'brainstorm' | 'backup' | 'utility';
  cost: AbilityCost;
  /** For brainstorm */
  flipCount?: number;
  brainstormReward?: 'salvage' | 'search' | 'draw' | 'look3';
  /** For backup */
  backupPower?: number;
  backupLevel?: number;
  /** For utility or bonus effect on backup */
  steps?: EffectStep[];
  label: string;
}

export interface CardDef {
  id: string;
  name: string;
  series: string;
  seriesName: string;
  side: WsSide;
  type: CardType;
  color: WsColor;
  level: number;
  cost: number;
  power: number;
  soul: number;
  triggers: TriggerIcon[];
  traits: string[];
  rarity: string;
  summary: string;
  climaxComboName?: string;
  isBackup?: { level: number; cost: number; power: number };
  cont?: ContAbility[];
  auto?: AutoAbility[];
  act?: ActAbility[];
}

export interface DeckDef {
  id: string;
  name: string;
  series: string;
  seriesName: string;
  side: WsSide;
  colors: WsColor[];
  archetype: string;
  tagline: string;
  featuredCardId: string;
  climaxIds: string[];
  cards: { id: string; count: number }[];
}

// ============================================================
// Runtime Engine State (100% Plain JSON)
// ============================================================

export interface CardInstance {
  uid: string;
  cardId: string;
  owner: Seat;
}

export interface StageSlot {
  card: CardInstance;
  pose: StagePose;
  tempPower: number;
  tempSoul: number;
  tempPowerOppTurn: number;
  cannotReverseUntilOppTurn?: boolean;
  noBackupThisBattle?: boolean;
  doubleTriggerThisAttack?: boolean;
  onCancelBurn?: { amount: number; times: number; used: boolean };
  attackedThisTurn: boolean;
  enteredThisTurn: boolean;
  usedOncePerTurnIds: string[];
}

export interface PlayerState {
  seat: Seat;
  name: string;
  deckId: string;
  series: string;
  side: WsSide;
  deck: CardInstance[];
  hand: CardInstance[];
  clock: CardInstance[];
  level: CardInstance[];
  stock: CardInstance[];
  waitingRoom: CardInstance[];
  memory: CardInstance[];
  climax: CardInstance | null;
  stage: (StageSlot | null)[]; // length 5: 0..2 Center, 3..4 Back
  resolution: CardInstance[];
  refreshPointsPending: number;
  attacksDeclaredThisTurn: number;
  mulliganDone: boolean;
}

export interface CombatContext {
  attackerSeat: Seat;
  attackerSlot: StageSlotIndex;
  defenderSeat: Seat;
  attackType: AttackType;
  sideAttackPenalty: number;
  triggerChecksRemaining: number;
  shotCount: number;
  backupUsed: boolean;
  damageToDeal: number;
  damageCancelled: boolean;
}

export type PendingKind =
  | 'MULLIGAN'
  | 'LEVEL_UP'
  | 'HAND_DISCARD'
  | 'CHOOSE_CARD'
  | 'CHOOSE_STAGE_SLOT'
  | 'CHOOSE_STAGE_CHAR'
  | 'YES_NO'
  | 'CHOOSE_MODE'
  | 'COUNTER_WINDOW'
  | 'ENCORE_WINDOW'
  | 'OVERPLAY_CONFIRM';

export interface PendingCandidate {
  id: string;
  cardId?: string;
  uid?: string;
  slot?: StageSlotIndex;
  seat?: Seat;
  label: string;
  sublabel?: string;
}

export interface PendingDecision {
  id: string;
  seat: Seat;
  kind: PendingKind;
  prompt: string;
  confirmLabel: string;
  min: number;
  max: number;
  candidates: PendingCandidate[];
  /** Temporary cards held outside zones (e.g. Look-Top reveal) so 50-card conservation counts them */
  heldCards?: CardInstance[];
  /** Opaque plain-JSON payload for resuming engine execution */
  continuation: {
    type: string;
    data: Record<string, unknown>;
  };
}

export type LogEventKind =
  | 'MATCH_START'
  | 'TURN_START'
  | 'PHASE_CHANGE'
  | 'MULLIGAN'
  | 'DRAW'
  | 'CLOCK'
  | 'LEVEL_UP'
  | 'PLAY_CHAR'
  | 'OVERPLAY'
  | 'MOVE_CHAR'
  | 'PLAY_EVENT'
  | 'PLAY_CLIMAX'
  | 'CX_COMBO'
  | 'AUTO_TRIGGER'
  | 'ACT_ABILITY'
  | 'BRAINSTORM'
  | 'ATTACK_DECLARE'
  | 'TRIGGER_REVEAL'
  | 'BACKUP_COUNTER'
  | 'DAMAGE_REVEAL'
  | 'DAMAGE_CANCEL'
  | 'DAMAGE_TAKE'
  | 'BURN_DAMAGE'
  | 'BATTLE_RESULT'
  | 'ENCORE'
  | 'REFRESH'
  | 'HEAL'
  | 'SEARCH'
  | 'SALVAGE'
  | 'BUFF'
  | 'WIN';

export type FxZoneKind = 'stage' | 'clock' | 'deck' | 'wr' | 'stock' | 'memory' | 'hand' | 'climax';

export interface LogEntry {
  seq: number;
  turn: number;
  seat: Seat;
  kind: LogEventKind;
  text: string;
  cardId?: string;
  targetCardId?: string;
  slot?: StageSlotIndex;
  targetSeat?: Seat;
  targetSlot?: StageSlotIndex;
  targetZone?: FxZoneKind;
  effectTitle?: string;
  effectDetail?: string;
  amount?: number;
  triggerIcons?: TriggerIcon[];
  attackType?: AttackType;
  cancelled?: boolean;
  side?: WsSide;
}

export interface GameState {
  version: number;
  seed: number;
  rng: number;
  nextUid: number;
  turn: number;
  firstSeat: Seat;
  activeSeat: Seat;
  phase: Phase;
  players: [PlayerState, PlayerState];
  combat: CombatContext | null;
  pending: PendingDecision | null;
  pendingQueue: Array<{ type: string; seat: Seat; data: Record<string, unknown> }>;
  winner: Seat | null;
  winReason: string | null;
  log: LogEntry[];
  actionCount: number;
}

// ============================================================
// Actions (One Door Into Engine Reducer)
// ============================================================

export type GameAction =
  | { type: 'SUBMIT_PENDING'; seat: Seat; choiceIds: string[] }
  | { type: 'CLOCK_CARD'; seat: Seat; cardUid: string }
  | { type: 'SKIP_CLOCK'; seat: Seat }
  | { type: 'PLAY_CHARACTER'; seat: Seat; cardUid: string; slot: StageSlotIndex; confirmOverplay?: boolean }
  | { type: 'MOVE_STAGE'; seat: Seat; fromSlot: StageSlotIndex; toSlot: StageSlotIndex }
  | { type: 'PLAY_EVENT'; seat: Seat; cardUid: string }
  | { type: 'USE_ACT'; seat: Seat; slot: StageSlotIndex; actIndex: number }
  | { type: 'ADVANCE_PHASE'; seat: Seat }
  | { type: 'PLAY_CLIMAX'; seat: Seat; cardUid: string }
  | { type: 'SKIP_CLIMAX'; seat: Seat }
  | { type: 'DECLARE_ATTACK'; seat: Seat; slot: StageSlotIndex; attackType: AttackType }
  | { type: 'END_ATTACK_PHASE'; seat: Seat };

export interface ApplyResult {
  ok: boolean;
  state: GameState;
  reason?: string;
}

// ============================================================
// Hidden-Info View Projection
// ============================================================

export interface MaskedCard {
  uid: string;
  hidden: true;
  owner: Seat;
}

export interface PlayerView {
  seat: Seat;
  name: string;
  deckId: string;
  series: string;
  side: WsSide;
  deckCount: number;
  /** Own deck sorted (order hidden); opponent deck empty */
  deckSorted: CardInstance[];
  handCount: number;
  hand: (CardInstance | MaskedCard)[];
  clock: CardInstance[];
  level: CardInstance[];
  stockCount: number;
  /** Stock is public count, own stock order viewable for inspection */
  stock: (CardInstance | MaskedCard)[];
  waitingRoom: CardInstance[];
  memory: CardInstance[];
  climax: CardInstance | null;
  stage: (StageSlot | null)[];
  resolution: CardInstance[];
  attacksDeclaredThisTurn: number;
}

export interface GameView {
  viewerSeat: Seat;
  turn: number;
  firstSeat: Seat;
  activeSeat: Seat;
  phase: Phase;
  players: [PlayerView, PlayerView];
  combat: CombatContext | null;
  pending: PendingDecision | null;
  winner: Seat | null;
  winReason: string | null;
  log: LogEntry[];
  actionCount: number;
}

export interface ReplayTrace {
  version: number;
  seed: number;
  firstSeat: Seat;
  deckIds: [string, string];
  customDecks?: [DeckDef | null, DeckDef | null];
  actions: GameAction[];
}

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface CupBracketState {
  id: string;
  playerDeckId: string;
  difficulty: Difficulty;
  round: number; // 0 = Quarterfinal, 1 = Semifinal, 2 = Grand Final, 3 = Champion
  opponents: { deckId: string; name: string; title: string; beaten: boolean }[];
  failed: boolean;
}
