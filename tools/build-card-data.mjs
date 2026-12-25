#!/usr/bin/env node
/**
 * Builds src/data/cards.generated.ts and src/data/decks.generated.ts
 * strictly from the official English WeissSchwarz-ENG-DB JSON files in docs/sources/db/.
 * Printed fields (name, side, type, color, level, cost, power, soul, triggers, traits, rarity)
 * are pulled verbatim from raw JSON; abilities & original summaries are authored 1:1.
 */
import fs from 'node:fs';
import path from 'node:path';

const DB_DIR = path.resolve('docs/sources/db');
const rawByCode = new Map();

const SET_FILES = [
  'HOL_W104', 'BTR_W107', 'LRC_W105', 'SBY_W114', '5HY_W101', 'KS_W76',
  'SFN_S108', 'OSK_S107', 'CSM_S96', 'SAO_S100', 'OVL_S99', 'FS_S77',
];

for (const s of SET_FILES) {
  const arr = JSON.parse(fs.readFileSync(path.join(DB_DIR, `${s}.json`), 'utf8'));
  for (const c of arr) {
    if (!rawByCode.has(c.code)) rawByCode.set(c.code, c);
  }
}

function parseIntOrZero(v) {
  if (typeof v === 'number') return v;
  const n = parseInt(String(v), 10);
  return Number.isFinite(n) ? n : 0;
}

function cleanTraits(attrs) {
  return (attrs || []).filter(t => t && t !== '-' && t.trim() !== '');
}

// Helper builders for crisp, readable ability specs
const cx1k1s = () => ({ cont: [{ kind: 'cxAura', power: 1000, soul: 1 }] });
const cxStandby = () => ({
  auto: [{
    trigger: 'onPlayHand',
    label: 'Standby placement',
    optional: true,
    steps: [{ kind: 'standbySummon', maxLevelOffset: 1 }],
  }],
});
const cx2Soul = () => ({ cont: [{ kind: 'cxAura', power: 0, soul: 2 }] });

/**
 * Curated 168-card catalog (12 iconic English Neo-Standard decks x 14 cards each).
 * Every cardId must match an official record in docs/sources/db/*.json.
 */
const CARD_SPECS = {
  // =========================================================================
  // 1. HOLOLIVE PRODUCTION (Weiß — Blue/Red 8-Gate Suisei & Mumei)
  // =========================================================================
  'HOL/W104-E111': {
    summary: 'Brainstorm (1, Rest): Flip 4; search deck for 1 character per Climax. On Climax play, may discard 1 to mill-check top level and salvage.',
    act: [{ kind: 'brainstorm', cost: { stock: 1, restSelf: true }, flipCount: 4, brainstormReward: 'search', label: 'Brainstorm Search' }],
    auto: [{ trigger: 'onClimaxPlaced', optional: true, cost: { discard: 1 }, label: 'Climax Salvage', steps: [{ kind: 'salvage', count: 1, cardType: 'Character' }] }],
  },
  'HOL/W104-E112': {
    summary: '3500 beater that moves to open middle Center Stage at opponent Attack Phase start. Opponent characters gain Encore (2).',
    auto: [{ trigger: 'onOppAttackPhaseStart', optional: true, label: 'Center Runner', steps: [{ kind: 'runnerMove', middleOnly: true }] }],
  },
  'HOL/W104-E116': {
    summary: 'On play: Scry top 2 cards. May pay (1) & discard 1 Climax to swap for a Climax in Waiting Room.',
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Top-2 Scry', steps: [{ kind: 'scryTop', count: 2, target: 'self', allowMill: false }] },
      { trigger: 'onPlayHand', optional: true, cost: { stock: 1, discardClimax: 1 }, label: 'Climax Swap', steps: [{ kind: 'salvage', count: 1, cardType: 'Climax' }] },
    ],
  },
  'HOL/W104-E075': {
    summary: 'On play: Reveal top card; if character/event, draw & discard 1. ACT (1, Sac self): Look top 4, pick 1 character.',
    auto: [{ trigger: 'onPlayHand', optional: true, label: 'Top Reveal Loot', steps: [{ kind: 'draw', count: 1, thenDiscard: 1 }] }],
    act: [{ kind: 'utility', cost: { stock: 1, sacSelfToWR: true }, label: 'Look 4 Character', steps: [{ kind: 'lookTopPick', look: 4, pick: 1, filter: 'Character', restTo: 'waitingRoom' }] }],
  },
  'HOL/W104-E078': {
    summary: 'Level 0 Bomb (reverses Level 0 opponent when Reversed). On Stage->WR, pay (1) & Clock top to Look 4 for Level 1+.',
    auto: [
      { trigger: 'onReversed', optional: true, label: 'Level 0 Bomb', steps: [{ kind: 'levelBomb', maxLevel: 0, dest: 'reverse' }] },
      { trigger: 'onStageToWR', optional: true, cost: { stock: 1, clockTop: 1 }, label: 'Riki Look 4', steps: [{ kind: 'lookTopPick', look: 4, pick: 1, filter: 'Level1Plus', restTo: 'waitingRoom' }] },
    ],
  },
  'HOL/W104-E120': {
    summary: 'On attack with another char: +1500 power. CXCOMBO ("On a Twilight Hill"): Look top 1, salvage 1 char, discard 1.',
    climaxComboName: 'On a Twilight Hill',
    auto: [
      { trigger: 'onAttack', cond: { kind: 'otherCharsAtLeast', count: 1 }, label: 'Attack Boost', steps: [{ kind: 'buffSelf', power: 1500 }] },
      { trigger: 'onAttack', cxCombo: 'On a Twilight Hill', label: 'Twilight Hill Combo', steps: [{ kind: 'lookTopPick', look: 1, pick: 1, filter: 'CharOrEvent', restTo: 'waitingRoom' }, { kind: 'salvage', count: 1, cardType: 'Character' }, { kind: 'draw', count: 0, thenDiscard: 1 }] },
    ],
  },
  'HOL/W104-E139': {
    summary: 'Your turn: +2000 power (6500). On attack, gains combat presence for Level 1 trades.',
    cont: [{ kind: 'selfPower', amount: 2000, cond: { kind: 'yourTurn' } }],
    auto: [{ trigger: 'onReverseOpponent', optional: true, cost: { clockTop: 1 }, label: 'Accelerate Salvage', steps: [{ kind: 'salvage', count: 1, cardType: 'Character' }] }],
  },
  'HOL/W104-E122': {
    summary: 'Level Assist (+500 x Level to front). On Climax Phase, buff 1 character +1000 power.',
    cont: [{ kind: 'assistLevel', perLevel: 500 }],
    auto: [{ trigger: 'onClimaxPlaced', label: 'Stage Boost', steps: [{ kind: 'buffTarget', power: 1000 }] }],
  },
  'HOL/W104-E121': {
    summary: 'COUNTER Backup 2000 (Level 1, Cost 1): Send to memory to give battling character +2000 power.',
    isBackup: { level: 1, cost: 1, power: 2000 },
    act: [{ kind: 'backup', cost: { stock: 1 }, backupLevel: 1, backupPower: 2000, label: 'Backup +2000' }],
  },
  'HOL/W104-E092': {
    summary: 'COUNTER Backup 2500 (Level 2, Cost 1). May pay (2) & sac 1 stage char to send opponent early-play to WR.',
    isBackup: { level: 2, cost: 1, power: 2500 },
    act: [{ kind: 'backup', cost: { stock: 1 }, backupLevel: 2, backupPower: 2500, label: 'Backup +2500' }],
    auto: [{ trigger: 'onBackupUsed', optional: true, cost: { stock: 2, sacOtherStageToWR: true }, label: 'Anti-Early-Play', steps: [{ kind: 'antiEarlyPlay', dest: 'waitingRoom' }] }],
  },
  'HOL/W104-E071': {
    summary: 'Early Play (-1 level with <=2 CX in WR). On play: +2000 power until opp turn end, and Heal 1.',
    cont: [{ kind: 'earlyPlay', levelReduction: 1, cond: { kind: 'wrClimaxAtMost', count: 2 } }],
    auto: [
      { trigger: 'onPlayHand', cond: { kind: 'otherCharsAtLeast', count: 1 }, label: 'Stance Buff', steps: [{ kind: 'buffSelf', power: 2000, untilOppTurnEnd: true }] },
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
    ],
  },
  'HOL/W104-E123': {
    summary: 'On play: Heal 1. CXCOMBO ("COMET"): On attack, pay (1) & discard 1 to burn opponent for 2 damage.',
    climaxComboName: 'COMET',
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', cxCombo: 'COMET', optional: true, cost: { stock: 1, discard: 1 }, label: 'COMET Burn 2', steps: [{ kind: 'burn', amount: 2 }] },
    ],
  },
  'HOL/W104-E144': { summary: 'All characters get +1000 power & +1 soul. GATE trigger: salvage 1 Climax.', ...cx1k1s() },
  'HOL/W104-E145': { summary: 'All characters get +1000 power & +1 soul. GATE trigger: salvage 1 Climax.', ...cx1k1s() },

  // =========================================================================
  // 2. BOCCHI THE ROCK! (Weiß — Red/Yellow Kessoku Band Door/Choice)
  // =========================================================================
  'BTR/W107-E001': {
    summary: 'Hand limit +1. Brainstorm (1, Rest): Flip 4; salvage 1 character per Climax revealed.',
    cont: [{ kind: 'handLimitBonus', amount: 1 }],
    act: [{ kind: 'brainstorm', cost: { stock: 1, restSelf: true }, flipCount: 4, brainstormReward: 'salvage', label: 'Brainstorm Salvage' }],
  },
  'BTR/W107-E002': {
    summary: 'Level 0 Stock-Bomb. When Reversed, Look top 3, pick 1 character, discard 1.',
    auto: [
      { trigger: 'onReversed', optional: true, label: 'Level 0 Stock Bomb', steps: [{ kind: 'levelBomb', maxLevel: 0, dest: 'stock' }] },
      { trigger: 'onReversed', optional: true, label: 'Look 3 Loot', steps: [{ kind: 'lookTopPick', look: 3, pick: 1, filter: 'Character', restTo: 'waitingRoom' }, { kind: 'draw', count: 0, thenDiscard: 1 }] },
    ],
  },
  'BTR/W107-E006': {
    summary: 'On play: pay (1) & Clock top to salvage 1 character. Moves to open middle Center Stage at opp Attack Phase.',
    auto: [
      { trigger: 'onPlayHand', optional: true, cost: { stock: 1, clockTop: 1 }, label: 'Riki Salvage', steps: [{ kind: 'salvage', count: 1, cardType: 'Character' }] },
      { trigger: 'onOppAttackPhaseStart', optional: true, label: 'Center Runner', steps: [{ kind: 'runnerMove', middleOnly: true }] },
    ],
  },
  'BTR/W107-E071': {
    summary: 'On play: pay (1) & discard 1 to salvage any character from Waiting Room.',
    auto: [{ trigger: 'onPlayHand', optional: true, cost: { stock: 1, discard: 1 }, label: 'Salvage Character', steps: [{ kind: 'salvage', count: 1, cardType: 'Character' }] }],
  },
  'BTR/W107-TE01': {
    summary: 'Assist: front characters get +500 power. ACT (1, discard CX): Salvage 1 character.',
    cont: [{ kind: 'assistPower', amount: 500 }],
    act: [{ kind: 'utility', cost: { stock: 1, discardClimax: 1 }, label: 'Climax Salvage', steps: [{ kind: 'salvage', count: 1, cardType: 'Character' }] }],
  },
  'BTR/W107-E068': {
    summary: '+1000 power with 3+ other chars. On attack with a Climax: Discard 1 -> Look 3, take up to 2 characters.',
    cont: [{ kind: 'selfPower', amount: 1000, cond: { kind: 'otherCharsAtLeast', count: 3 } }],
    auto: [{ trigger: 'onAttack', cond: { kind: 'climaxInArea' }, optional: true, cost: { discard: 1 }, label: 'Guitarhero Look 3', steps: [{ kind: 'lookTopPick', look: 3, pick: 2, filter: 'Character', restTo: 'waitingRoom' }] }],
  },
  'BTR/W107-E074': {
    summary: 'On play: +500 power per own character. May discard 1 for +1000 more power until end of turn.',
    auto: [
      { trigger: 'onPlayHand', label: 'Band Synergy', steps: [{ kind: 'buffSelf', power: 0, perOwnChar: 500 }] },
      { trigger: 'onPlayHand', optional: true, cost: { discard: 1 }, label: 'Ad-lib Boost', steps: [{ kind: 'buffSelf', power: 1000 }] },
    ],
  },
  'BTR/W107-E083': {
    summary: 'COUNTER Backup 2500 (Level 1, Cost 0): Give battling character +1500 +1000 power.',
    isBackup: { level: 1, cost: 0, power: 2500 },
    act: [{ kind: 'backup', cost: {}, backupLevel: 1, backupPower: 2500, label: 'Backup +2500' }],
  },
  'BTR/W107-E004': {
    summary: 'Level Assist (+500 x Level to front). ACT (Rest 2): Put top 2 cards into Stock.',
    cont: [{ kind: 'assistLevel', perLevel: 500 }],
    act: [{ kind: 'utility', cost: { restChars: 2 }, label: 'Starry Stock +2', steps: [{ kind: 'blindStock', count: 2 }] }],
  },
  'BTR/W107-E095a': {
    summary: 'Event (1/1): Search deck for 1 character and add to hand; send this card to Memory.',
    auto: [{ trigger: 'onPlayHand', label: 'Search Character', steps: [{ kind: 'searchDeck', count: 1, cardType: 'Character' }, { kind: 'sendSelfToMemory' }] }],
  },
  'BTR/W107-E019': {
    summary: 'Early Play (-1 level with <=2 CX in WR). On play: Heal 1. CXCOMBO ("Melancholic Scream at the Future"): Salvage 1 char + Blind Stock 1.',
    climaxComboName: 'Melancholic Scream at the Future',
    cont: [{ kind: 'earlyPlay', levelReduction: 1, cond: { kind: 'wrClimaxAtMost', count: 2 } }],
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', cxCombo: 'Melancholic Scream at the Future', label: 'Steeped White Combo', steps: [{ kind: 'salvage', count: 1, cardType: 'Character' }, { kind: 'blindStock', count: 1 }] },
    ],
  },
  'BTR/W107-E070': {
    summary: 'On play: Heal 1. CXCOMBO ("Breakthrough Overdrive"): Discard 2 on attack -> +3000 power & burn 2x.',
    climaxComboName: 'Breakthrough Overdrive',
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', cxCombo: 'Breakthrough Overdrive', optional: true, cost: { discard: 2 }, label: 'Rock Star Overdrive', steps: [{ kind: 'buffSelf', power: 3000 }, { kind: 'burn', amount: 1, times: 2 }] },
    ],
  },
  'BTR/W107-E097': { summary: 'All characters get +1000 power & +1 soul. COMEBACK trigger: salvage 1 character.', ...cx1k1s() },
  'BTR/W107-E034': { summary: 'All characters get +1000 power & +1 soul. CHOICE trigger: salvage or stock a Soul-icon character.', ...cx1k1s() },

  // =========================================================================
  // 3. LYCORIS RECOIL (Weiß — Red/Yellow Chisato & Takina Door/Choice)
  // =========================================================================
  'LRC/W105-E002': {
    summary: 'Brainstorm (1, Rest): Flip 4; salvage 1 character per Climax. On Climax play, scry opponent top 2.',
    act: [{ kind: 'brainstorm', cost: { stock: 1, restSelf: true }, flipCount: 4, brainstormReward: 'salvage', label: 'Brainstorm Salvage' }],
    auto: [{ trigger: 'onClimaxPlaced', label: 'Hack Top 2', steps: [{ kind: 'scryTop', count: 2, target: 'opp' }] }],
  },
  'LRC/W105-E016': {
    summary: 'Global +500 power to all other characters. On Climax play, debuff 1 opponent character -2000 power.',
    cont: [{ kind: 'globalPower', amount: 500 }],
    auto: [{ trigger: 'onClimaxPlaced', label: 'Snipe -2000', steps: [{ kind: 'buffTarget', power: -2000, includeOpp: true }] }],
  },
  'LRC/W105-E001': {
    summary: 'On play: -1000 power to 1 opponent char. On Stage->WR, discard 1 to Look 4 for 1 character.',
    auto: [
      { trigger: 'onPlayHand', label: 'Debuff -1000', steps: [{ kind: 'buffTarget', power: -1000, includeOpp: true }] },
      { trigger: 'onStageToWR', optional: true, cost: { discard: 1 }, label: 'Look 4 Salvage', steps: [{ kind: 'lookTopPick', look: 4, pick: 1, filter: 'Character', restTo: 'waitingRoom' }] },
    ],
  },
  'LRC/W105-E004': {
    summary: 'Level 0 Stock-Bomb when Reversed. On Reversed, may Clock self to reveal top & add character to hand.',
    auto: [
      { trigger: 'onReversed', optional: true, label: 'Level 0 Stock Bomb', steps: [{ kind: 'levelBomb', maxLevel: 0, dest: 'stock' }] },
      { trigger: 'onReversed', optional: true, cost: { clockTop: 1 }, label: 'Top Check', steps: [{ kind: 'lookTopPick', look: 1, pick: 1, filter: 'Character', restTo: 'waitingRoom' }] },
    ],
  },
  'LRC/W105-E005': {
    summary: 'On play: may discard 1 char to draw 1; may discard 1 Climax to salvage 1 character.',
    auto: [
      { trigger: 'onPlayHand', optional: true, cost: { discardChar: 1 }, label: 'Filter Draw', steps: [{ kind: 'draw', count: 1 }] },
      { trigger: 'onPlayHand', optional: true, cost: { discardClimax: 1 }, label: 'Climax Salvage', steps: [{ kind: 'salvage', count: 1, cardType: 'Character' }] },
    ],
  },
  'LRC/W105-E034': {
    summary: '+1000 power on full LycoReco board. CXCOMBO ("Welcome to LycoReco"): On attack, Look 4 and add 1 character.',
    climaxComboName: 'Welcome to LycoReco',
    cont: [{ kind: 'selfPower', amount: 1000 }],
    auto: [{ trigger: 'onAttack', cxCombo: 'Welcome to LycoReco', cond: { kind: 'otherCharsAtLeast', count: 2 }, label: 'LycoReco Look 4', steps: [{ kind: 'lookTopPick', look: 4, pick: 1, filter: 'Character', restTo: 'waitingRoom' }] }],
  },
  'LRC/W105-E006': {
    summary: 'Your turn: +3000 power (6000). On attack, pay (1) for Twin Drive (2 trigger checks).',
    cont: [{ kind: 'selfPower', amount: 3000, cond: { kind: 'yourTurn' } }],
    auto: [{ trigger: 'onAttack', optional: true, cost: { stock: 1 }, label: 'Twin Drive', steps: [{ kind: 'doubleTrigger' }] }],
  },
  'LRC/W105-E018': {
    summary: 'COUNTER Backup 2000 (Level 1, Cost 0): Give battling character +2000 power.',
    isBackup: { level: 1, cost: 0, power: 2000 },
    act: [{ kind: 'backup', cost: {}, backupLevel: 1, backupPower: 2000, label: 'Backup +2000' }],
  },
  'LRC/W105-E020': {
    summary: 'COUNTER Backup 2500 (Level 2, Cost 1). May pay (1) & sac 1 char to remove early-play.',
    isBackup: { level: 2, cost: 1, power: 2500 },
    act: [{ kind: 'backup', cost: { stock: 1 }, backupLevel: 2, backupPower: 2500, label: 'Backup +2500' }],
  },
  'LRC/W105-E021': {
    summary: 'Assist: front characters get +500 power and +1 Soul.',
    cont: [{ kind: 'assistPower', amount: 500 }],
    auto: [{ trigger: 'onPlayHand', label: 'Café Boost', steps: [{ kind: 'buffAllOwn', power: 500, soul: 1 }] }],
  },
  'LRC/W105-E035': {
    summary: 'Early Play (-1 level with 4+ characters). On play: Heal 1 and +3000 power until opp turn end.',
    cont: [{ kind: 'earlyPlay', levelReduction: 1, cond: { kind: 'charsAtLeast', count: 4 } }],
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onPlayHand', label: 'Chisato Stance', steps: [{ kind: 'buffSelf', power: 3000, untilOppTurnEnd: true }] },
    ],
  },
  'LRC/W105-E003': {
    summary: '+3000 power with 2+ other chars (11500). On play: Heal 1. CXCOMBO ("Whatever Your Order Is, Leave It All up to Us ♪"): Pay (2) on attack to Burn 2.',
    climaxComboName: 'Whatever Your Order Is, Leave It All up to Us ♪',
    cont: [{ kind: 'selfPower', amount: 3000, cond: { kind: 'otherCharsAtLeast', count: 2 } }],
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', cxCombo: 'Whatever Your Order Is, Leave It All up to Us ♪', optional: true, cost: { stock: 2 }, label: 'LycoReco Finisher Burn 2', steps: [{ kind: 'burn', amount: 2 }] },
    ],
  },
  'LRC/W105-E062': { summary: 'All characters get +1000 power & +1 soul. COMEBACK trigger: salvage 1 character.', ...cx1k1s() },
  'LRC/W105-E029': { summary: 'All characters get +1000 power & +1 soul. CHOICE trigger: salvage or stock a Soul-icon character.', ...cx1k1s() },

  // =========================================================================
  // 4. RASCAL DOES NOT DREAM (Weiß — Red/Green Mai & Knapsack Kid Door/Treasure)
  // =========================================================================
  'SBY/W114-E041': {
    summary: 'Assist: front characters get +500 power. Stable Back Stage support.',
    cont: [{ kind: 'assistPower', amount: 500 }],
    act: [{ kind: 'brainstorm', cost: { stock: 1, restSelf: true }, flipCount: 4, brainstormReward: 'salvage', label: 'Brainstorm Salvage' }],
  },
  'SBY/W114-E034': {
    summary: 'On play or Stage->WR: pay (1) & discard 1 to salvage 1 character. On attack: -1000 to opp center.',
    auto: [
      { trigger: 'onPlayHand', optional: true, cost: { stock: 1, discard: 1 }, label: 'Salvage Character', steps: [{ kind: 'salvage', count: 1, cardType: 'Character' }] },
      { trigger: 'onAttack', label: 'Paradox Debuff', steps: [{ kind: 'buffTarget', power: -1000, includeOpp: true }] },
    ],
  },
  'SBY/W114-E038': {
    summary: 'On play: may Clock 1 character from hand to Look 5 and pick 1 character.',
    auto: [{ trigger: 'onPlayHand', optional: true, cost: { clockHand: 1 }, label: 'Look 5 Search', steps: [{ kind: 'lookTopPick', look: 5, pick: 1, filter: 'Character', restTo: 'waitingRoom' }] }],
  },
  'SBY/W114-E047': {
    summary: 'On play: pay (1) & Clock top to search deck for Level 1 or lower char. On attack/reverse: may move to Memory.',
    auto: [
      { trigger: 'onPlayHand', optional: true, cost: { stock: 1, clockTop: 1 }, label: 'Riki Search L1-', steps: [{ kind: 'searchDeck', count: 1, maxLevel: 1, cardType: 'Character' }] },
      { trigger: 'onReversed', optional: true, label: 'To Memory', steps: [{ kind: 'sendSelfToMemory' }] },
    ],
  },
  'SBY/W114-E048': {
    summary: 'CXCOMBO ("Sudden Intense Gaze"): On attack, Look 3 and pick 1 card. Memory bonus: +3000 power & Twin Drive.',
    climaxComboName: 'Sudden Intense Gaze',
    auto: [
      { trigger: 'onAttack', cxCombo: 'Sudden Intense Gaze', cond: { kind: 'otherCharsAtLeast', count: 2 }, label: 'Fukashigi Look 3', steps: [{ kind: 'lookTopPick', look: 3, pick: 1, filter: 'Any', restTo: 'waitingRoom' }] },
      { trigger: 'onAttack', cond: { kind: 'memoryAtLeast', count: 1 }, label: 'Memory Boost & Twin Drive', steps: [{ kind: 'buffSelf', power: 3000 }, { kind: 'doubleTrigger' }] },
    ],
  },
  'SBY/W114-E039': {
    summary: 'When another character attacks, +1000 power. Solid Level 1 side-lane attacker.',
    cont: [{ kind: 'selfPower', amount: 1000, cond: { kind: 'yourTurn' } }],
    auto: [{ trigger: 'onAttack', label: 'Sunset Push', steps: [{ kind: 'buffSelf', power: 1500 }] }],
  },
  'SBY/W114-E036': {
    summary: 'ACT (Rest): Give 1 character +2500 power until end of turn.',
    act: [{ kind: 'utility', cost: { restSelf: true }, label: 'Buff +2500', steps: [{ kind: 'buffTarget', power: 2500 }] }],
  },
  'SBY/W114-E040': {
    summary: 'COUNTER Backup 2500 (Level 2, Cost 1): Give battling character +2500 power.',
    isBackup: { level: 2, cost: 1, power: 2500 },
    act: [{ kind: 'backup', cost: { stock: 1 }, backupLevel: 2, backupPower: 2500, label: 'Backup +2500' }],
  },
  'SBY/W114-E053': {
    summary: 'Level Assist (+500 x Level to front). On play with 4+ other chars: put 1 char from WR into Stock.',
    cont: [{ kind: 'assistLevel', perLevel: 500 }],
    auto: [{ trigger: 'onPlayHand', cond: { kind: 'otherCharsAtLeast', count: 4 }, optional: true, label: 'WR to Stock', steps: [{ kind: 'salvage', count: 1, cardType: 'Character', toZone: 'stock' }] }],
  },
  'SBY/W114-E073a': {
    summary: 'Event (2/1): Send to Memory, salvage up to 2 characters, then discard 1.',
    auto: [{ trigger: 'onPlayHand', label: 'Many Memories Salvage', steps: [{ kind: 'salvage', count: 2, cardType: 'Character' }, { kind: 'draw', count: 0, thenDiscard: 1 }, { kind: 'sendSelfToMemory' }] }],
  },
  'SBY/W114-E037': {
    summary: 'On play: Heal 1. CXCOMBO ("Familiar Young Girl"): Discard 3 on attack -> Burn 2 twice.',
    climaxComboName: 'Familiar Young Girl',
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', cxCombo: 'Familiar Young Girl', optional: true, cost: { discard: 3 }, label: 'Knapsack Twin Burn 2', steps: [{ kind: 'burn', amount: 2, times: 2 }] },
    ],
  },
  'SBY/W114-E049': {
    summary: 'On play: Heal 1. On attack with Memory, pay (1) & discard 1 to deal 1 burn + +2000 power.',
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', optional: true, cost: { stock: 1, discard: 1 }, label: 'Mai Burn 1', steps: [{ kind: 'buffSelf', power: 2000 }, { kind: 'burn', amount: 1 }] },
    ],
  },
  'SBY/W114-E074': { summary: 'All characters get +1000 power & +1 soul. COMEBACK trigger: salvage 1 character.', ...cx1k1s() },
  'SBY/W114-E046': { summary: 'All characters get +1000 power & +1 soul. TREASURE trigger: return to hand + optional blind stock.', ...cx1k1s() },

  // =========================================================================
  // 5. THE QUINTESSENTIAL QUINTUPLETS (Weiß — Red/Green Standby/Treasure)
  // =========================================================================
  '5HY/W101-E026': {
    summary: 'On Reversed: Clock 1 from hand & send self to Memory -> Search deck for 1 character.',
    auto: [{ trigger: 'onReversed', optional: true, cost: { clockHand: 1, sacSelfToMemory: true }, label: 'Memory Search', steps: [{ kind: 'searchDeck', count: 1, cardType: 'Character' }] }],
  },
  '5HY/W101-E028': {
    summary: 'On play: pay (1) & Clock top -> Search deck for 1 character.',
    auto: [{ trigger: 'onPlayHand', optional: true, cost: { stock: 1, clockTop: 1 }, label: 'Quintuplet Search', steps: [{ kind: 'searchDeck', count: 1, cardType: 'Character' }] }],
  },
  '5HY/W101-E030': {
    summary: 'ACT (Rest): If 3+ other chars, draw 1 & discard 1. ACT Brainstorm (1, Rest): Flip 4, salvage per CX.',
    act: [
      { kind: 'utility', cost: { restSelf: true }, label: 'Filter Draw', steps: [{ kind: 'draw', count: 1, thenDiscard: 1 }] },
      { kind: 'brainstorm', cost: { stock: 1, restSelf: true }, flipCount: 4, brainstormReward: 'salvage', label: 'Brainstorm Salvage' },
    ],
  },
  '5HY/W101-E039': {
    summary: 'Global +500 power to other characters. On play: mill 2 for Standby setup.',
    cont: [{ kind: 'globalPower', amount: 500 }],
    auto: [{ trigger: 'onPlayHand', optional: true, label: 'Mill 2 Setup', steps: [{ kind: 'mill', count: 2, target: 'self' }] }],
  },
  '5HY/W101-E051': {
    summary: '+1500 power, +2000 your turn (8500) & Character Encore. CXCOMBO ("Stealthy Strong Attack"): Look top 2, pick 1.',
    climaxComboName: 'Stealthy Strong Attack',
    cont: [
      { kind: 'selfPower', amount: 1500 },
      { kind: 'selfPower', amount: 2000, cond: { kind: 'yourTurn' } },
      { kind: 'charEncore', discardChar: true, cond: { kind: 'otherCharsAtLeast', count: 2 } },
    ],
    auto: [{ trigger: 'onAttack', cxCombo: 'Stealthy Strong Attack', label: 'Standby Look 2', steps: [{ kind: 'lookTopPick', look: 2, pick: 1, filter: 'Any', restTo: 'waitingRoom' }] }],
  },
  '5HY/W101-E024': {
    summary: 'Your turn: +500 power per other character. Solid Level 1 attacker.',
    cont: [{ kind: 'selfPower', amount: 0, perOtherChar: 500, cond: { kind: 'yourTurn' } }],
    auto: [{ trigger: 'onAttack', label: 'Athletic Dash', steps: [{ kind: 'buffSelf', power: 1000 }] }],
  },
  '5HY/W101-E032': {
    summary: 'Level Assist (+500 x Level to front). On play: optional mill 1 to feed Waiting Room.',
    cont: [{ kind: 'assistLevel', perLevel: 500 }],
    auto: [{ trigger: 'onPlayHand', optional: true, label: 'Mill 1', steps: [{ kind: 'mill', count: 1, target: 'self' }] }],
  },
  '5HY/W101-E033': {
    summary: 'COUNTER Backup 2500 (Level 2, Cost 1). If Memory >= 1, pay (1) to search 1 character.',
    isBackup: { level: 2, cost: 1, power: 2500 },
    act: [{ kind: 'backup', cost: { stock: 1 }, backupLevel: 2, backupPower: 2500, label: 'Backup +2500' }],
    auto: [{ trigger: 'onBackupUsed', optional: true, cond: { kind: 'memoryAtLeast', count: 1 }, cost: { stock: 1 }, label: 'Backup Search', steps: [{ kind: 'searchDeck', count: 1, cardType: 'Character' }] }],
  },
  '5HY/W101-E035': {
    summary: 'Experience 5+: +5500 power on your turn (12500). On play: pay (1) & discard 1 to search 1 Climax.',
    cont: [{ kind: 'selfPower', amount: 5500, cond: { kind: 'experienceAtLeast', totalLevel: 5 } }],
    auto: [{ trigger: 'onPlayHand', optional: true, cost: { stock: 1, discard: 1 }, label: 'Search Climax', steps: [{ kind: 'searchDeck', count: 1, cardType: 'Climax' }] }],
  },
  '5HY/W101-E047': {
    summary: 'Event (2/1): Salvage up to 2 characters, discard 1, then move to Memory.',
    auto: [{ trigger: 'onPlayHand', label: 'Salvage 2 Discard 1', steps: [{ kind: 'salvage', count: 2, cardType: 'Character' }, { kind: 'draw', count: 0, thenDiscard: 1 }, { kind: 'sendSelfToMemory' }] }],
  },
  '5HY/W101-E029': {
    summary: 'Early Play (-1 level with 4+ chars). On play: discard 1 to move top Clock to Stock (Heal + Stock!).',
    cont: [{ kind: 'earlyPlay', levelReduction: 1, cond: { kind: 'charsAtLeast', count: 4 } }],
    auto: [{ trigger: 'onPlayHand', optional: true, cost: { discard: 1 }, label: 'Clock-to-Stock Heal', steps: [{ kind: 'clockToStock' }] }],
  },
  '5HY/W101-E025': {
    summary: 'On play: Heal 1. CXCOMBO ("Feelings Void of Lies"): Pay (1) on attack to burn 2 damage.',
    climaxComboName: 'Feelings Void of Lies',
    cont: [{ kind: 'selfPower', amount: 1000, cond: { kind: 'memoryAtLeast', count: 1 } }],
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', cxCombo: 'Feelings Void of Lies', optional: true, cost: { stock: 1 }, label: 'Special Burn 2', steps: [{ kind: 'burn', amount: 2 }] },
    ],
  },
  '5HY/W101-E074': { summary: 'STANDBY Climax: On play and on trigger, summon a character (Level <= yours + 1) from WR as REST.', ...cxStandby() },
  '5HY/W101-E048': { summary: 'All characters get +1000 power & +1 soul. TREASURE trigger: return to hand + optional blind stock.', ...cx1k1s() },

  // =========================================================================
  // 6. KONOSUBA (Weiß — Red/Yellow/Blue Explosion Wind/Draw)
  // =========================================================================
  'KS/W76-E029': {
    summary: 'Brainstorm (1, Rest): Flip 4; salvage 1 character per Climax. On Climax play: +1 Soul to 1 character.',
    act: [{ kind: 'brainstorm', cost: { stock: 1, restSelf: true }, flipCount: 4, brainstormReward: 'salvage', label: 'Brainstorm Salvage' }],
    auto: [{ trigger: 'onClimaxPlaced', label: 'Crimson Soul +1', steps: [{ kind: 'buffTarget', power: 0, soul: 1 }] }],
  },
  'KS/W76-E034': {
    summary: 'Assist: front characters get +500 power. Brainstorm (1): Flip 4, salvage & discard per Climax.',
    cont: [{ kind: 'assistPower', amount: 500 }],
    act: [{ kind: 'brainstorm', cost: { stock: 1 }, flipCount: 4, brainstormReward: 'salvage', label: 'Spammable Brainstorm' }],
  },
  'KS/W76-E004': {
    summary: 'On play: may mill top 3 cards. May pay (1) & discard Climax to swap for a Climax in WR.',
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Mill 3', steps: [{ kind: 'mill', count: 3, target: 'self' }] },
      { trigger: 'onPlayHand', optional: true, cost: { stock: 1, discardClimax: 1 }, label: 'Climax Swap', steps: [{ kind: 'salvage', count: 1, cardType: 'Climax' }] },
    ],
  },
  'KS/W76-E011': {
    summary: 'On play: Scry top 2 cards and give 1 character +1500 power until end of turn.',
    auto: [{ trigger: 'onPlayHand', label: 'Scry & Buff +1500', steps: [{ kind: 'scryTop', count: 2, target: 'self' }, { kind: 'buffTarget', power: 1500 }] }],
  },
  'KS/W76-E006': {
    summary: '+500 power per other character. CXCOMBO ("Orc Invasion!"): On attack, salvage 1 character from WR.',
    climaxComboName: 'Orc Invasion!',
    cont: [{ kind: 'selfPower', amount: 0, perOtherChar: 500 }],
    auto: [{ trigger: 'onAttack', cxCombo: 'Orc Invasion!', cond: { kind: 'otherCharsAtLeast', count: 2 }, label: 'Crusader Salvage', steps: [{ kind: 'salvage', count: 1, cardType: 'Character' }] }],
  },
  'KS/W76-E001': {
    summary: 'Your turn: +1000 power. On Stage->WR: Look top 4 and take up to 1 Climax.',
    cont: [{ kind: 'selfPower', amount: 1000, cond: { kind: 'yourTurn' } }],
    auto: [{ trigger: 'onStageToWR', optional: true, label: 'Look 4 Climax', steps: [{ kind: 'lookTopPick', look: 4, pick: 1, filter: 'Climax', restTo: 'waitingRoom' }] }],
  },
  'KS/W76-E081': {
    summary: 'CXCOMBO ("Quest Failed"): On attack, draw 1 card and +2000 power until end of turn.',
    climaxComboName: 'Quest Failed',
    auto: [{ trigger: 'onAttack', cxCombo: 'Quest Failed', label: 'Goddess Draw & Buff', steps: [{ kind: 'draw', count: 1 }, { kind: 'buffSelf', power: 2000 }] }],
  },
  'KS/W76-E039': {
    summary: 'COUNTER Backup 2500 (Level 2, Cost 1): Give battling character +2500 power.',
    isBackup: { level: 2, cost: 1, power: 2500 },
    act: [{ kind: 'backup', cost: { stock: 1 }, backupLevel: 2, backupPower: 2500, label: 'Backup +2500' }],
  },
  'KS/W76-E040': {
    summary: 'Level 2 Bomb (reverses Level 2- opponent on Reverse). On attack: buff another char +500 x other chars.',
    auto: [
      { trigger: 'onAttack', label: 'Magic Boost', steps: [{ kind: 'buffTarget', power: 0, perOwnChar: 500 }] },
      { trigger: 'onReversed', optional: true, label: 'Level 2 Bomb', steps: [{ kind: 'levelBomb', maxLevel: 2, dest: 'reverse' }] },
    ],
  },
  'KS/W76-E041': {
    summary: 'Level Assist (+500 x Level to front). ACT (2, discard 1): Salvage 1 Climax from WR.',
    cont: [{ kind: 'assistLevel', perLevel: 500 }],
    act: [{ kind: 'utility', cost: { stock: 2, discard: 1 }, label: 'Wiz Climax Salvage', steps: [{ kind: 'salvage', count: 1, cardType: 'Climax' }] }],
  },
  'KS/W76-E032': {
    summary: 'Early Play (-1 level with <=2 CX in WR). +1500 power & Character Encore with 2+ other chars. On play: Heal 1.',
    cont: [
      { kind: 'earlyPlay', levelReduction: 1, cond: { kind: 'wrClimaxAtMost', count: 2 } },
      { kind: 'selfPower', amount: 1500, cond: { kind: 'otherCharsAtLeast', count: 2 } },
      { kind: 'charEncore', discardChar: true, cond: { kind: 'otherCharsAtLeast', count: 2 } },
    ],
    auto: [{ trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] }],
  },
  'KS/W76-E077': {
    summary: '+500 per other char. On play: Heal 1. On attack: pay (1) to mill opp 2 and burn 2 damage.',
    cont: [{ kind: 'selfPower', amount: 0, perOtherChar: 500 }],
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', optional: true, cost: { stock: 1 }, label: 'Crimson Village Burn', steps: [{ kind: 'mill', count: 2, target: 'opp' }, { kind: 'burn', amount: 1, times: 2 }] },
    ],
  },
  'KS/W76-E026': { summary: 'All characters get +1000 power & +1 soul. RETURN (Wind) trigger: bounce 1 opp character to hand.', ...cx1k1s() },
  'KS/W76-E098': { summary: 'All characters get +1000 power & +1 soul. DRAW (Book) trigger: may draw 1 card.', ...cx1k1s() },

  // =========================================================================
  // 7. FRIEREN: BEYOND JOURNEY'S END (Schwarz — Blue/Yellow 8-Book Frieren & Fern)
  // =========================================================================
  'SFN/S108-E071': {
    summary: 'Brainstorm (1, Rest): Flip 4; salvage 1 character per Climax revealed.',
    act: [{ kind: 'brainstorm', cost: { stock: 1, restSelf: true }, flipCount: 4, brainstormReward: 'salvage', label: 'Brainstorm Salvage' }],
  },
  'SFN/S108-E072': {
    summary: 'On play: discard 1 to Look top 4 and take up to 1 Level 1+ card (Akatsuki / Winter Clothes Frieren).',
    auto: [{ trigger: 'onPlayHand', optional: true, cost: { discard: 1 }, label: 'Look 4 Level 1+', steps: [{ kind: 'lookTopPick', look: 4, pick: 1, filter: 'Level1Plus', restTo: 'waitingRoom' }] }],
  },
  'SFN/S108-E005': {
    summary: 'On play: pay (1) & discard 1 to search deck for 1 character. On Stage->WR: may put 1 hand card to Stock.',
    auto: [
      { trigger: 'onPlayHand', optional: true, cost: { stock: 1, discard: 1 }, label: 'Search Character', steps: [{ kind: 'searchDeck', count: 1, cardType: 'Character' }] },
      { trigger: 'onStageToWR', optional: true, label: 'Blind Stock 1', steps: [{ kind: 'blindStock', count: 1 }] },
    ],
  },
  'SFN/S108-E010': {
    summary: '+1500 power (3000) and moves to open middle Center Stage at opponent Attack Phase start.',
    cont: [{ kind: 'selfPower', amount: 1500 }],
    auto: [{ trigger: 'onOppAttackPhaseStart', optional: true, label: 'Center Runner', steps: [{ kind: 'runnerMove', middleOnly: true }] }],
  },
  'SFN/S108-TE02': {
    summary: 'Global +500 power to all other characters. ACT (discard 1, sac self): Search deck for 1 character.',
    cont: [{ kind: 'globalPower', amount: 500 }],
    act: [{ kind: 'utility', cost: { discard: 1, sacSelfToWR: true }, label: 'Search Character', steps: [{ kind: 'searchDeck', count: 1, cardType: 'Character' }] }],
  },
  'SFN/S108-E079': {
    summary: 'Your turn with 2+ other chars: +2000 power. CXCOMBO ("Sight I Couldn\'t See on My Own"): Mill 2 and salvage char with Level <= total milled.',
    climaxComboName: "Sight I Couldn't See on My Own",
    cont: [{ kind: 'selfPower', amount: 2000, cond: { kind: 'otherCharsAtLeast', count: 2 } }],
    auto: [{ trigger: 'onAttack', cxCombo: "Sight I Couldn't See on My Own", cond: { kind: 'otherCharsAtLeast', count: 1 }, label: 'Mill-2 Salvage', steps: [{ kind: 'millAndSalvageByLevel', mill: 2, mode: 'totalLevel' }] }],
  },
  'SFN/S108-E015': {
    summary: '+3000 power (5500). On attack: may discard 1 to Look 4 and pick 1 character.',
    cont: [{ kind: 'selfPower', amount: 3000 }],
    auto: [{ trigger: 'onAttack', optional: true, cost: { discard: 1 }, label: 'Eisen Look 4', steps: [{ kind: 'lookTopPick', look: 4, pick: 1, filter: 'Character', restTo: 'waitingRoom' }] }],
  },
  'SFN/S108-E104': {
    summary: 'Event (1/0): Look top 4 cards, pick 1 character, rest to Waiting Room.',
    auto: [{ trigger: 'onPlayHand', label: 'Flight Magic Look 4', steps: [{ kind: 'lookTopPick', look: 4, pick: 1, filter: 'Character', restTo: 'waitingRoom' }] }],
  },
  'SFN/S108-TE15': {
    summary: 'COUNTER Backup 2500 (Level 1, Cost 1): Give battling character +2500 power.',
    isBackup: { level: 1, cost: 1, power: 2500 },
    act: [{ kind: 'backup', cost: { stock: 1 }, backupLevel: 1, backupPower: 2500, label: 'Backup +2500' }],
  },
  'SFN/S108-E020': {
    summary: 'Level Assist (+500 x Level to front). ACT (2, Rest): Heal 1.',
    cont: [{ kind: 'assistLevel', perLevel: 500 }],
    act: [{ kind: 'utility', cost: { stock: 2, restSelf: true }, label: 'Heiter Heal 1', steps: [{ kind: 'heal' }] }],
  },
  'SFN/S108-E002': {
    summary: 'Early Play (-1 level with 4+ chars). Your turn +2000 power. On play: Heal 1. On attack: pay (3) & discard 2 to Burn 4.',
    cont: [
      { kind: 'earlyPlay', levelReduction: 1, cond: { kind: 'charsAtLeast', count: 4 } },
      { kind: 'selfPower', amount: 2000, cond: { kind: 'yourTurn' } },
    ],
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', optional: true, cost: { stock: 3, discard: 2 }, label: 'Zoltraak Burn 4', steps: [{ kind: 'burn', amount: 4 }] },
    ],
  },
  'SFN/S108-E083': {
    summary: 'On play: Heal 1. CXCOMBO ("Fully-Fledged Mage"): No opponent Backup/Events, and on attack pay (1) & discard 1 to Burn 2.',
    climaxComboName: 'Fully-Fledged Mage',
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', cxCombo: 'Fully-Fledged Mage', optional: true, cost: { stock: 1, discard: 1 }, label: 'Zoltraak Barrage Burn 2', steps: [{ kind: 'noBackupThisBattle' }, { kind: 'burn', amount: 2 }] },
    ],
  },
  'SFN/S108-E110': { summary: 'All characters get +1000 power & +1 soul. DRAW (Book) trigger: may draw 1 card.', ...cx1k1s() },
  'SFN/S108-E111': { summary: 'All characters get +1000 power & +1 soul. DRAW (Book) trigger: may draw 1 card.', ...cx1k1s() },

  // =========================================================================
  // 8. 【OSHI NO KO】 (Schwarz — Red/Yellow B-Komachi Door/Choice)
  // =========================================================================
  'OSK/S107-E001': {
    summary: 'Brainstorm (1, Rest): Flip 4; salvage 1 character per Climax. On Climax play: +1000 power & +1 soul to 1 char.',
    act: [{ kind: 'brainstorm', cost: { stock: 1, restSelf: true }, flipCount: 4, brainstormReward: 'salvage', label: 'Brainstorm Salvage' }],
    auto: [{ trigger: 'onClimaxPlaced', label: 'Idol Encore Boost', steps: [{ kind: 'buffTarget', power: 1000, soul: 1 }] }],
  },
  'OSK/S107-E008': {
    summary: 'On play: bounce 1 Level 0 opp center char. On play/Stage->WR: pay (1) & discard 1 to salvage 1 character.',
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Bounce L0 Opp', steps: [{ kind: 'bounceOpponent', maxLevel: 0 }] },
      { trigger: 'onPlayHand', optional: true, cost: { stock: 1, discard: 1 }, label: 'Salvage Character', steps: [{ kind: 'salvage', count: 1, cardType: 'Character' }] },
    ],
  },
  'OSK/S107-E005': {
    summary: 'Level 0 Stock-Bomb when Reversed.',
    auto: [{ trigger: 'onReversed', optional: true, label: 'Level 0 Stock Bomb', steps: [{ kind: 'levelBomb', maxLevel: 0, dest: 'stock' }] }],
  },
  'OSK/S107-E045': {
    summary: 'In middle Center Stage: +4000 power (4500!). Iconic Center Idol beater.',
    cont: [{ kind: 'selfPower', amount: 4000, cond: { kind: 'inMiddleCenter' } }],
  },
  'OSK/S107-E035': {
    summary: 'On attack: Twin Drive (perform 2 trigger checks, then send top stock to WR).',
    auto: [{ trigger: 'onAttack', label: 'Aqua Twin Drive', steps: [{ kind: 'doubleTrigger' }] }],
  },
  'OSK/S107-E002': {
    summary: 'Your turn with another char: +3000 power (7000). CXCOMBO ("I\'ll Go Sweet Today"): Mill 2 and salvage char with Level <= total milled.',
    climaxComboName: "I'll Go Sweet Today",
    cont: [{ kind: 'selfPower', amount: 3000, cond: { kind: 'yourTurn' } }],
    auto: [{ trigger: 'onAttack', cxCombo: "I'll Go Sweet Today", label: 'Kana Mill-2 Salvage', steps: [{ kind: 'millAndSalvageByLevel', mill: 2, mode: 'totalLevel' }] }],
  },
  'OSK/S107-E010': {
    summary: 'Your turn: all other characters get +1000 power. On Climax play: all chars +500 power.',
    cont: [{ kind: 'globalPower', amount: 1000, cond: { kind: 'yourTurn' } }],
    auto: [{ trigger: 'onClimaxPlaced', label: 'Stage Cheer +500', steps: [{ kind: 'buffAllOwn', power: 500 }] }],
  },
  'OSK/S107-TE07': {
    summary: 'COUNTER Backup 2500 (Level 1, Cost 1): Give battling character +2500 power.',
    isBackup: { level: 1, cost: 1, power: 2500 },
    act: [{ kind: 'backup', cost: { stock: 1 }, backupLevel: 1, backupPower: 2500, label: 'Backup +2500' }],
  },
  'OSK/S107-E014': {
    summary: 'COUNTER Backup 3000 (Level 2, Cost 1): Give battling character +3000 power.',
    isBackup: { level: 2, cost: 1, power: 3000 },
    act: [{ kind: 'backup', cost: { stock: 1 }, backupLevel: 2, backupPower: 3000, label: 'Backup +3000' }],
  },
  'OSK/S107-E040': {
    summary: 'Level Assist (+500 x Level to front). Strong Back Stage idol support.',
    cont: [{ kind: 'assistLevel', perLevel: 500 }],
  },
  'OSK/S107-E003': {
    summary: 'Early Play (-1 level with <=2 CX in WR). +1000 power. On play: Look top 3, pick 1 card.',
    cont: [
      { kind: 'earlyPlay', levelReduction: 1, cond: { kind: 'wrClimaxAtMost', count: 2 } },
      { kind: 'selfPower', amount: 1000 },
    ],
    auto: [{ trigger: 'onPlayHand', label: 'Look 3 Pick 1', steps: [{ kind: 'lookTopPick', look: 3, pick: 1, filter: 'Any', restTo: 'top' }] }],
  },
  'OSK/S107-TE10': {
    summary: 'On play: Heal 1. CXCOMBO ("Idol"): On attack, pay (1) & discard 1 -> Burn 2 damage & +2000 power.',
    climaxComboName: 'Idol',
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', cxCombo: 'Idol', optional: true, cost: { stock: 1, discard: 1 }, label: 'Idol Spotlight Burn 2', steps: [{ kind: 'buffSelf', power: 2000 }, { kind: 'burn', amount: 2 }] },
    ],
  },
  'OSK/S107-E031': { summary: 'All characters get +1000 power & +1 soul. CHOICE trigger: salvage or stock a Soul-icon character.', ...cx1k1s() },
  'OSK/S107-TE12': { summary: 'All characters get +1000 power & +1 soul. COMEBACK trigger: salvage 1 character.', ...cx1k1s() },

  // =========================================================================
  // 9. CHAINSAW MAN (Schwarz — Yellow/Red Devil Hunters Choice/Shot)
  // =========================================================================
  'CSM/S96-E004': {
    summary: 'Brainstorm (1, Rest): Flip 4; salvage 1 character per Climax revealed.',
    act: [{ kind: 'brainstorm', cost: { stock: 1, restSelf: true }, flipCount: 4, brainstormReward: 'salvage', label: 'Brainstorm Salvage' }],
  },
  'CSM/S96-TE03': {
    summary: 'Global +500 power to other characters. ACT (2, Rest): Search deck for 1 character.',
    cont: [{ kind: 'globalPower', amount: 500 }],
    act: [{ kind: 'utility', cost: { stock: 2, restSelf: true }, label: 'Pochita Search', steps: [{ kind: 'searchDeck', count: 1, cardType: 'Character' }] }],
  },
  'CSM/S96-E005': {
    summary: 'On play: pay (1) & discard 1 Climax to search deck for any Climax. On Climax play: +1000 power.',
    auto: [
      { trigger: 'onPlayHand', optional: true, cost: { stock: 1, discardClimax: 1 }, label: 'Search Climax', steps: [{ kind: 'searchDeck', count: 1, cardType: 'Climax' }] },
      { trigger: 'onClimaxPlaced', label: 'Makima Order +1000', steps: [{ kind: 'buffTarget', power: 1000 }] },
    ],
  },
  'CSM/S96-E006': {
    summary: 'On play: pay (1) & discard 1 to salvage 1 character. 2500 Level 0 beater.',
    auto: [{ trigger: 'onPlayHand', optional: true, cost: { stock: 1, discard: 1 }, label: 'Fiend Salvage', steps: [{ kind: 'salvage', count: 1, cardType: 'Character' }] }],
  },
  'CSM/S96-E001': {
    summary: 'Cannot side attack. +500 per other char. CXCOMBO ("Fiend\'s Everyday Life"): On attack, Look 4 and add 1 char.',
    climaxComboName: "Fiend's Everyday Life",
    cont: [
      { kind: 'cannotSideAttack' },
      { kind: 'selfPower', amount: 0, perOtherChar: 500 },
    ],
    auto: [{ trigger: 'onAttack', cxCombo: "Fiend's Everyday Life", cond: { kind: 'otherCharsAtLeast', count: 2 }, label: 'Blood Fiend Look 4', steps: [{ kind: 'lookTopPick', look: 4, pick: 1, filter: 'Character', restTo: 'waitingRoom' }] }],
  },
  'CSM/S96-E007': {
    summary: 'Your turn: +4000 power (7500!), cannot side attack.',
    cont: [
      { kind: 'selfPower', amount: 4000, cond: { kind: 'yourTurn' } },
      { kind: 'cannotSideAttack' },
    ],
  },
  'CSM/S96-E013': {
    summary: 'On play: +1500 power (7000). When battle opponent is Reversed, sends opponent to Memory.',
    auto: [
      { trigger: 'onPlayHand', label: 'Chainsaw Rev +1500', steps: [{ kind: 'buffSelf', power: 1500 }] },
      { trigger: 'onReverseOpponent', label: 'Exile Opponent', steps: [{ kind: 'bottomDeckKickOpponent' }] },
    ],
  },
  'CSM/S96-E008': {
    summary: 'On play: +1500 power. On attack vs Level 3+: +4500 power (12500!) until opp turn end.',
    auto: [
      { trigger: 'onPlayHand', label: 'Power Surge +1500', steps: [{ kind: 'buffSelf', power: 1500 }] },
      { trigger: 'onAttack', cond: { kind: 'oppLevelAtLeast', level: 3 }, label: 'Anti-L3 +4500', steps: [{ kind: 'buffSelf', power: 4500, untilOppTurnEnd: true }] },
    ],
  },
  'CSM/S96-E014': {
    summary: 'COUNTER Backup 3000 (Level 2, Cost 1): Give battling character +3000 power.',
    isBackup: { level: 2, cost: 1, power: 3000 },
    act: [{ kind: 'backup', cost: { stock: 1 }, backupLevel: 2, backupPower: 3000, label: 'Backup +3000' }],
  },
  'CSM/S96-E023': {
    summary: 'Level Assist (+500 x Level to front). ACT (Rest): Give 1 character +2000 power.',
    cont: [{ kind: 'assistLevel', perLevel: 500 }],
    act: [{ kind: 'utility', cost: { restSelf: true }, label: 'Makima Boost +2000', steps: [{ kind: 'buffTarget', power: 2000 }] }],
  },
  'CSM/S96-E002': {
    summary: 'Early Play (-1 level with 4+ chars). Your turn +2500 power. On play: Heal 1.',
    cont: [
      { kind: 'earlyPlay', levelReduction: 1, cond: { kind: 'charsAtLeast', count: 4 } },
      { kind: 'selfPower', amount: 2500, cond: { kind: 'yourTurn' } },
    ],
    auto: [{ trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] }],
  },
  'CSM/S96-E003': {
    summary: '+2000 power with 3+ other chars. On play: Heal 1. CXCOMBO ("Dog and Owner"): On attack, Burn 1 & gain Cancel-Burn 1.',
    climaxComboName: 'Dog and Owner',
    cont: [{ kind: 'selfPower', amount: 2000, cond: { kind: 'otherCharsAtLeast', count: 3 } }],
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', cxCombo: 'Dog and Owner', cond: { kind: 'otherCharsAtLeast', count: 3 }, label: 'Chainsaw Rampage', steps: [{ kind: 'burn', amount: 1 }, { kind: 'grantOnCancelBurn', amount: 1, times: 1 }] },
    ],
  },
  'CSM/S96-E026': { summary: 'All characters get +1000 power & +1 soul. CHOICE trigger: salvage or stock a Soul-icon character.', ...cx1k1s() },
  'CSM/S96-TE09': { summary: 'All characters get +1000 power & +1 soul. SHOT trigger: if attack damage cancels, burn opponent 1.', ...cx1k1s() },

  // =========================================================================
  // 10. SWORD ART ONLINE 10TH (Schwarz — Blue/Yellow Kirito & Asuna Choice/Gate)
  // =========================================================================
  'SAO/S100-E001': {
    summary: 'On Climax play: +1000 power to 1 char. Brainstorm (1, Rest): Flip 4; salvage 1 character per Climax.',
    auto: [{ trigger: 'onClimaxPlaced', label: 'Intel Boost +1000', steps: [{ kind: 'buffTarget', power: 1000 }] }],
    act: [{ kind: 'brainstorm', cost: { stock: 1, restSelf: true }, flipCount: 4, brainstormReward: 'salvage', label: 'Brainstorm Salvage' }],
  },
  'SAO/S100-E002': {
    summary: 'Your turn +1000 power (2500). On play: pay (1) & Clock top -> Search deck for Level 1 or lower character.',
    cont: [{ kind: 'selfPower', amount: 1000, cond: { kind: 'yourTurn' } }],
    auto: [{ trigger: 'onPlayHand', optional: true, cost: { stock: 1, clockTop: 1 }, label: 'Alice Search L1-', steps: [{ kind: 'searchDeck', count: 1, maxLevel: 1, cardType: 'Character' }] }],
  },
  'SAO/S100-E005': {
    summary: 'On play: +2000 power with another char (4000), and Look top 3 for 1 Event.',
    auto: [
      { trigger: 'onPlayHand', cond: { kind: 'otherCharsAtLeast', count: 1 }, label: 'Rapid Thrust +2000', steps: [{ kind: 'buffSelf', power: 2000 }] },
      { trigger: 'onPlayHand', optional: true, label: 'Look 3 Event', steps: [{ kind: 'lookTopPick', look: 3, pick: 1, filter: 'Event', restTo: 'waitingRoom' }] },
    ],
  },
  'SAO/S100-E004': {
    summary: 'ACT (1, Rest): Look top 3, pick 1 character. Reliable Back Stage utility.',
    act: [{ kind: 'utility', cost: { stock: 1, restSelf: true }, label: 'Look 3 Character', steps: [{ kind: 'lookTopPick', look: 3, pick: 1, filter: 'Character', restTo: 'waitingRoom' }] }],
  },
  'SAO/S100-E010': {
    summary: '+1000 power per other char (6000 full board). CXCOMBO ("The World of Swords"): On attack, salvage 1 character.',
    climaxComboName: 'The World of Swords',
    cont: [{ kind: 'selfPower', amount: 0, perOtherChar: 1000 }],
    auto: [{ trigger: 'onAttack', cxCombo: 'The World of Swords', cond: { kind: 'otherCharsAtLeast', count: 3 }, label: 'Commanding Salvage', steps: [{ kind: 'salvage', count: 1, cardType: 'Character' }] }],
  },
  'SAO/S100-E011': {
    summary: 'Global +500 power to all other characters. ACT Brainstorm (1): Flip 3; salvage 1 character per Climax.',
    cont: [{ kind: 'globalPower', amount: 500 }],
    act: [{ kind: 'brainstorm', cost: { stock: 1 }, flipCount: 3, brainstormReward: 'salvage', label: 'Alice Brainstorm' }],
  },
  'SAO/S100-E012': {
    summary: 'On play with another char: +2000 power (6000). Huge Level 1 beatstick.',
    auto: [{ trigger: 'onPlayHand', cond: { kind: 'otherCharsAtLeast', count: 1 }, label: 'Alice Strike +2000', steps: [{ kind: 'buffSelf', power: 2000 }] }],
  },
  'SAO/S100-E021': {
    summary: 'Event (1/0): Mill top 4 and salvage 1 character with Level <= total milled.',
    auto: [{ trigger: 'onPlayHand', label: 'Aincrad Mill-4 Salvage', steps: [{ kind: 'millAndSalvageByLevel', mill: 4, mode: 'totalLevel' }] }],
  },
  'SAO/S100-E013': {
    summary: 'COUNTER Backup 2500 (Level 2, Cost 1): Give battling character +2500 power.',
    isBackup: { level: 2, cost: 1, power: 2500 },
    act: [{ kind: 'backup', cost: { stock: 1 }, backupLevel: 2, backupPower: 2500, label: 'Backup +2500' }],
  },
  'SAO/S100-E082': {
    summary: 'Assist: Level 3+ front characters get +2000 power. ACT Brainstorm (1, Rest 2): Flip 4, burn 1 per CX.',
    cont: [{ kind: 'assistPower', amount: 2000, onlyLevel3: true }],
    act: [{ kind: 'utility', cost: { stock: 1, restChars: 2 }, label: 'Snipe Mill 4 Burn', steps: [{ kind: 'burnMillCount', mill: 4, dmgPerMatch: 1, match: 'climax', targetDeck: 'self' }] }],
  },
  'SAO/S100-E003': {
    summary: 'Early Play (-1 level with 4+ chars). On play: discard 1 to Clock-to-Stock Heal.',
    cont: [{ kind: 'earlyPlay', levelReduction: 1, cond: { kind: 'charsAtLeast', count: 4 } }],
    auto: [{ trigger: 'onPlayHand', optional: true, cost: { discard: 1 }, label: 'Clock-to-Stock Heal', steps: [{ kind: 'clockToStock' }] }],
  },
  'SAO/S100-E077': {
    summary: 'On play: Heal 1. CXCOMBO ("Night-Sky Blade"): On attack, pay (2) & discard 1 to Restand (once per turn)!',
    climaxComboName: 'Night-Sky Blade',
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', cxCombo: 'Night-Sky Blade', optional: true, oncePerTurn: true, cost: { stock: 2, discard: 1 }, label: 'Starburst Restand', steps: [{ kind: 'buffSelf', power: 2000 }, { kind: 'restandSelf' }] },
    ],
  },
  'SAO/S100-E024': { summary: 'All characters get +1000 power & +1 soul. CHOICE trigger: salvage or stock a Soul-icon character.', ...cx1k1s() },
  'SAO/S100-E099': { summary: 'All characters get +1000 power & +1 soul. GATE trigger: salvage 1 Climax.', ...cx1k1s() },

  // =========================================================================
  // 11. OVERLORD (Schwarz — Green/Red Nazarick Treasure/Standby)
  // =========================================================================
  'OVL/S99-E025': {
    summary: 'Brainstorm (1, Rest): Flip 4; salvage 1 character per Climax. On Encore Step with CX: draw 1 & discard 1.',
    act: [{ kind: 'brainstorm', cost: { stock: 1, restSelf: true }, flipCount: 4, brainstormReward: 'salvage', label: 'Brainstorm Salvage' }],
    auto: [{ trigger: 'onEncoreStepStart', optional: true, cond: { kind: 'climaxInArea' }, label: 'Albedo Loot', steps: [{ kind: 'draw', count: 1, thenDiscard: 1 }] }],
  },
  'OVL/S99-E029': {
    summary: 'Global +500 power to all other Nazarick characters.',
    cont: [{ kind: 'globalPower', amount: 500 }],
  },
  'OVL/S99-E026': {
    summary: 'On play: +1500 power (3000). On Stage->WR: discard 1 to Look 4 and pick 1 character.',
    auto: [
      { trigger: 'onPlayHand', label: 'Beast Tamer +1500', steps: [{ kind: 'buffSelf', power: 1500 }] },
      { trigger: 'onStageToWR', optional: true, cost: { discard: 1 }, label: 'Look 4 Character', steps: [{ kind: 'lookTopPick', look: 4, pick: 1, filter: 'Character', restTo: 'waitingRoom' }] },
    ],
  },
  'OVL/S99-E030': {
    summary: 'On play: may mill top 3. Pay (1) & discard 1 Climax to swap for a Climax in WR.',
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Mill 3', steps: [{ kind: 'mill', count: 3, target: 'self' }] },
      { trigger: 'onPlayHand', optional: true, cost: { stock: 1, discardClimax: 1 }, label: 'Climax Swap', steps: [{ kind: 'salvage', count: 1, cardType: 'Climax' }] },
    ],
  },
  'OVL/S99-E032': {
    summary: 'Level Assist (+500 x Level to front). CXCOMBO ("Iä Shub-Niggurath"): Boost all characters +2000 power.',
    climaxComboName: 'Iä Shub-Niggurath',
    cont: [{ kind: 'assistLevel', perLevel: 500 }],
    auto: [{ trigger: 'onClimaxPlaced', cxCombo: 'Iä Shub-Niggurath', label: 'Dark Young Blessing', steps: [{ kind: 'buffAllOwn', power: 2000 }] }],
  },
  'OVL/S99-E053': {
    summary: 'Your turn: +2000 power (6000). Aggressive Level 1 vampire attacker.',
    cont: [{ kind: 'selfPower', amount: 2000, cond: { kind: 'yourTurn' } }],
  },
  'OVL/S99-E031': {
    summary: 'When another character attacks, +2000 power. High-power Level 1 vanguard.',
    auto: [{ trigger: 'onAttack', label: 'Nazarick Might +2000', steps: [{ kind: 'buffSelf', power: 2000 }] }],
  },
  'OVL/S99-E047': {
    summary: 'Event (1/1): Salvage 1 character and give 1 character +1000 power; send to Memory.',
    auto: [{ trigger: 'onPlayHand', label: 'Black Little Goats', steps: [{ kind: 'salvage', count: 1, cardType: 'Character' }, { kind: 'buffTarget', power: 1000 }, { kind: 'sendSelfToMemory' }] }],
  },
  'OVL/S99-E045': {
    summary: '+3000 power with 2+ other chars, +4000 more with a Level 3 (12000 Standby target!).',
    cont: [
      { kind: 'selfPower', amount: 3000, cond: { kind: 'otherCharsAtLeast', count: 2 } },
      { kind: 'selfPower', amount: 4000, cond: { kind: 'levelAtLeast', level: 2 } },
    ],
  },
  'OVL/S99-E063': {
    summary: 'Assist: front characters get +1500 power. Ideal Level 2 Standby Back Stage wall.',
    cont: [{ kind: 'assistPower', amount: 1500 }],
  },
  'OVL/S99-E028': {
    summary: 'On play: Heal 1. CXCOMBO ("Iä Shub-Niggurath"): On attack, pay (1) & discard 1 -> Burn 2 & mill opp 2.',
    climaxComboName: 'Iä Shub-Niggurath',
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', cxCombo: 'Iä Shub-Niggurath', optional: true, cost: { stock: 1, discard: 1 }, label: 'Super-Tier Magic Burn 2', steps: [{ kind: 'mill', count: 2, target: 'opp' }, { kind: 'burn', amount: 2 }] },
    ],
  },
  'OVL/S99-E054': {
    summary: 'On play: Heal 1. CXCOMBO ("Unsuppressible Feelings"): On attack with 2+ other chars, Burn 1 damage.',
    climaxComboName: 'Unsuppressible Feelings',
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', cxCombo: 'Unsuppressible Feelings', cond: { kind: 'otherCharsAtLeast', count: 2 }, label: 'Albedo Devotion Burn 1', steps: [{ kind: 'burn', amount: 1 }] },
    ],
  },
  'OVL/S99-E049': { summary: 'All characters get +1000 power & +1 soul. TREASURE trigger: return to hand + optional blind stock.', ...cx1k1s() },
  'OVL/S99-E073': { summary: 'STANDBY Climax: On play and on trigger, summon a character (Level <= yours + 1) from WR as REST.', ...cxStandby() },

  // =========================================================================
  // 12. FATE/STAY NIGHT [HEAVEN'S FEEL] (Schwarz — Yellow/Red Choice/Wind)
  // =========================================================================
  'FS/S77-E001': {
    summary: 'On Climax play: +500 power to all chars. Brainstorm (1, Rest): Flip 4; search deck for 1 character per CX.',
    auto: [{ trigger: 'onClimaxPlaced', label: 'King\'s Aura +500', steps: [{ kind: 'buffAllOwn', power: 500 }] }],
    act: [{ kind: 'brainstorm', cost: { stock: 1, restSelf: true }, flipCount: 4, brainstormReward: 'search', label: 'Brainstorm Search' }],
  },
  'FS/S77-E054': {
    summary: '2500 Runner: moves to an open Center Stage slot at opponent Attack Phase start.',
    auto: [{ trigger: 'onOppAttackPhaseStart', optional: true, label: 'Center Runner', steps: [{ kind: 'runnerMove' }] }],
  },
  'FS/S77-E045': {
    summary: 'ACT (1, Rest 2): Look top 4, pick 1 Level 1+ card. ACT (1, discard Event): Salvage 1 character.',
    act: [
      { kind: 'utility', cost: { stock: 1, restChars: 2 }, label: 'Look 4 Level 1+', steps: [{ kind: 'lookTopPick', look: 4, pick: 1, filter: 'Level1Plus', restTo: 'waitingRoom' }] },
    ],
  },
  'FS/S77-E053': {
    summary: 'On play: Clock 1 char from hand -> Look top 4, pick 1 character.',
    auto: [{ trigger: 'onPlayHand', optional: true, cost: { clockHand: 1 }, label: 'Alter Look 4', steps: [{ kind: 'lookTopPick', look: 4, pick: 1, filter: 'Character', restTo: 'waitingRoom' }] }],
  },
  'FS/S77-E041': {
    summary: 'On play: +500 power per own char. On attack: mill 2 & salvage character with Level <= total milled.',
    auto: [
      { trigger: 'onPlayHand', label: 'Jeweled Sword +500/char', steps: [{ kind: 'buffSelf', power: 0, perOwnChar: 500 }] },
      { trigger: 'onAttack', optional: true, cost: { stock: 1 }, label: 'Zelretch Mill-2 Salvage', steps: [{ kind: 'millAndSalvageByLevel', mill: 2, mode: 'totalLevel' }] },
    ],
  },
  'FS/S77-E004': {
    summary: 'On attack: give 1 character +2500 power until end of turn.',
    auto: [{ trigger: 'onAttack', label: 'Trace On +2500', steps: [{ kind: 'buffTarget', power: 2500 }] }],
  },
  'FS/S77-E008': {
    summary: '+500 power per Back Stage character (5500). Clean Level 1 Saber frontline.',
    cont: [{ kind: 'selfPower', amount: 0, perBackStage: 500 }],
  },
  'FS/S77-E071': {
    summary: 'Event (1/0): Look top 4 cards, pick 1 character, rest to Waiting Room.',
    auto: [{ trigger: 'onPlayHand', label: 'Shadow Look 4', steps: [{ kind: 'lookTopPick', look: 4, pick: 1, filter: 'Character', restTo: 'waitingRoom' }] }],
  },
  'FS/S77-E012': {
    summary: 'Level Assist (+500 x Level to front). CXCOMBO ("Rule Breaker"): Debuff 1 opponent character -2000 power.',
    climaxComboName: 'Rule Breaker',
    cont: [{ kind: 'assistLevel', perLevel: 500 }],
    auto: [{ trigger: 'onClimaxPlaced', cxCombo: 'Rule Breaker', label: 'Rule Breaker -2000', steps: [{ kind: 'buffTarget', power: -2000, includeOpp: true }] }],
  },
  'FS/S77-E049': {
    summary: 'Anti-Early-Play Bomb (when Reversed, reverses opponent char with Level > opponent Level).',
    auto: [{ trigger: 'onReversed', optional: true, label: 'Anti-Early-Play Bomb', steps: [{ kind: 'antiEarlyPlay', dest: 'waitingRoom' }] }],
  },
  'FS/S77-E042': {
    summary: 'Early Play (-1 level with <=2 CX in WR). On play: Heal 1 and +2000 power until opp turn end.',
    cont: [{ kind: 'earlyPlay', levelReduction: 1, cond: { kind: 'wrClimaxAtMost', count: 2 } }],
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onPlayHand', label: 'Tohsaka Resolve', steps: [{ kind: 'buffSelf', power: 2000, untilOppTurnEnd: true }] },
    ],
  },
  'FS/S77-E003': {
    summary: 'On play: Heal 1. CXCOMBO ("Excalibur"): Discard 2 on attack -> +4000 power & Burn 3 damage!',
    climaxComboName: 'Excalibur',
    auto: [
      { trigger: 'onPlayHand', optional: true, label: 'Heal 1', steps: [{ kind: 'heal' }] },
      { trigger: 'onAttack', cxCombo: 'Excalibur', optional: true, cost: { discard: 2 }, label: 'Excalibur Burn 3', steps: [{ kind: 'buffSelf', power: 4000 }, { kind: 'burn', amount: 3 }] },
    ],
  },
  'FS/S77-E014': { summary: 'All characters get +1000 power & +1 soul. CHOICE trigger: salvage or stock a Soul-icon character.', ...cx1k1s() },
  'FS/S77-E016': { summary: 'All characters get +1000 power & +1 soul. RETURN (Wind) trigger: bounce 1 opp character to hand.', ...cx1k1s() },
};

const DECKS = [
  // === 6 WEISS SIDE DECKS ===
  {
    id: 'hololive-comet',
    name: 'Hololive — Stellar COMET',
    series: 'HOL',
    seriesName: 'hololive production',
    side: 'W',
    colors: ['BLUE', 'RED'],
    archetype: '8-Gate Control',
    tagline: 'Suisei & Mumei loop Gate Climaxes into lethal COMET burns.',
    featuredCardId: 'HOL/W104-E123',
    climaxIds: ['HOL/W104-E144', 'HOL/W104-E145'],
    cards: [
      { id: 'HOL/W104-E111', count: 4 },
      { id: 'HOL/W104-E112', count: 4 },
      { id: 'HOL/W104-E116', count: 3 },
      { id: 'HOL/W104-E075', count: 3 },
      { id: 'HOL/W104-E078', count: 3 },
      { id: 'HOL/W104-E120', count: 4 },
      { id: 'HOL/W104-E139', count: 4 },
      { id: 'HOL/W104-E122', count: 3 },
      { id: 'HOL/W104-E121', count: 3 },
      { id: 'HOL/W104-E092', count: 3 },
      { id: 'HOL/W104-E071', count: 4 },
      { id: 'HOL/W104-E123', count: 4 },
      { id: 'HOL/W104-E144', count: 4 },
      { id: 'HOL/W104-E145', count: 4 },
    ],
  },
  {
    id: 'bocchi-kessoku',
    name: 'Bocchi the Rock! — Kessoku Live',
    series: 'BTR',
    seriesName: 'BOCCHI THE ROCK!',
    side: 'W',
    colors: ['RED', 'YELLOW'],
    archetype: 'Door / Choice Tempo',
    tagline: 'Hitori Gotoh & Nijika overwhelm hand advantage into Overdrive.',
    featuredCardId: 'BTR/W107-E070',
    climaxIds: ['BTR/W107-E097', 'BTR/W107-E034'],
    cards: [
      { id: 'BTR/W107-E001', count: 4 },
      { id: 'BTR/W107-E002', count: 4 },
      { id: 'BTR/W107-E006', count: 4 },
      { id: 'BTR/W107-E071', count: 3 },
      { id: 'BTR/W107-TE01', count: 2 },
      { id: 'BTR/W107-E068', count: 4 },
      { id: 'BTR/W107-E074', count: 4 },
      { id: 'BTR/W107-E083', count: 3 },
      { id: 'BTR/W107-E004', count: 3 },
      { id: 'BTR/W107-E095a', count: 3 },
      { id: 'BTR/W107-E019', count: 4 },
      { id: 'BTR/W107-E070', count: 4 },
      { id: 'BTR/W107-E097', count: 4 },
      { id: 'BTR/W107-E034', count: 4 },
    ],
  },
  {
    id: 'lycoris-duo',
    name: 'Lycoris Recoil — Café LycoReco',
    series: 'LRC',
    seriesName: 'Lycoris Recoil',
    side: 'W',
    colors: ['RED', 'YELLOW'],
    archetype: 'Door / Choice Midrange',
    tagline: 'Chisato & Takina combine Twin Drive tempo with precision burns.',
    featuredCardId: 'LRC/W105-E003',
    climaxIds: ['LRC/W105-E062', 'LRC/W105-E029'],
    cards: [
      { id: 'LRC/W105-E002', count: 4 },
      { id: 'LRC/W105-E016', count: 3 },
      { id: 'LRC/W105-E001', count: 3 },
      { id: 'LRC/W105-E004', count: 3 },
      { id: 'LRC/W105-E005', count: 3 },
      { id: 'LRC/W105-E034', count: 4 },
      { id: 'LRC/W105-E006', count: 4 },
      { id: 'LRC/W105-E018', count: 3 },
      { id: 'LRC/W105-E020', count: 3 },
      { id: 'LRC/W105-E021', count: 4 },
      { id: 'LRC/W105-E035', count: 4 },
      { id: 'LRC/W105-E003', count: 4 },
      { id: 'LRC/W105-E062', count: 4 },
      { id: 'LRC/W105-E029', count: 4 },
    ],
  },
  {
    id: 'rascal-mai',
    name: 'Rascal Does Not Dream — Mai & Memory',
    series: 'SBY',
    seriesName: 'Rascal Does Not Dream',
    side: 'W',
    colors: ['RED', 'GREEN'],
    archetype: 'Door / Treasure Compression',
    tagline: 'Mai Sakurajima compresses deck with Memory for relentless cancels.',
    featuredCardId: 'SBY/W114-E049',
    climaxIds: ['SBY/W114-E074', 'SBY/W114-E046'],
    cards: [
      { id: 'SBY/W114-E041', count: 4 },
      { id: 'SBY/W114-E034', count: 4 },
      { id: 'SBY/W114-E038', count: 4 },
      { id: 'SBY/W114-E047', count: 4 },
      { id: 'SBY/W114-E048', count: 4 },
      { id: 'SBY/W114-E039', count: 4 },
      { id: 'SBY/W114-E036', count: 3 },
      { id: 'SBY/W114-E040', count: 3 },
      { id: 'SBY/W114-E053', count: 3 },
      { id: 'SBY/W114-E073a', count: 2 },
      { id: 'SBY/W114-E037', count: 3 },
      { id: 'SBY/W114-E049', count: 4 },
      { id: 'SBY/W114-E074', count: 4 },
      { id: 'SBY/W114-E046', count: 4 },
    ],
  },
  {
    id: 'quints-nakano',
    name: 'Quintessential Quintuplets — Fivefold Stage',
    series: '5HY',
    seriesName: 'The Quintessential Quintuplets',
    side: 'W',
    colors: ['RED', 'GREEN'],
    archetype: 'Standby / Treasure Wall',
    tagline: 'Nino & Yotsuba cheat oversized Level 1–2 beatsticks with Standby.',
    featuredCardId: '5HY/W101-E025',
    climaxIds: ['5HY/W101-E074', '5HY/W101-E048'],
    cards: [
      { id: '5HY/W101-E026', count: 4 },
      { id: '5HY/W101-E028', count: 4 },
      { id: '5HY/W101-E030', count: 4 },
      { id: '5HY/W101-E039', count: 4 },
      { id: '5HY/W101-E051', count: 4 },
      { id: '5HY/W101-E024', count: 4 },
      { id: '5HY/W101-E032', count: 3 },
      { id: '5HY/W101-E033', count: 3 },
      { id: '5HY/W101-E035', count: 3 },
      { id: '5HY/W101-E047', count: 2 },
      { id: '5HY/W101-E029', count: 3 },
      { id: '5HY/W101-E025', count: 4 },
      { id: '5HY/W101-E074', count: 4 },
      { id: '5HY/W101-E048', count: 4 },
    ],
  },
  {
    id: 'konosuba-crimson',
    name: 'KONOSUBA — Crimson Legend',
    series: 'KS',
    seriesName: 'KONOSUBA',
    side: 'W',
    colors: ['RED', 'YELLOW', 'BLUE'],
    archetype: 'Wind / Book Party Chaos',
    tagline: 'Megumin, Aqua & Darkness disrupt stages with Wind bounce and Book draws.',
    featuredCardId: 'KS/W76-E077',
    climaxIds: ['KS/W76-E026', 'KS/W76-E098'],
    cards: [
      { id: 'KS/W76-E029', count: 4 },
      { id: 'KS/W76-E034', count: 4 },
      { id: 'KS/W76-E004', count: 4 },
      { id: 'KS/W76-E011', count: 4 },
      { id: 'KS/W76-E006', count: 4 },
      { id: 'KS/W76-E001', count: 4 },
      { id: 'KS/W76-E081', count: 4 },
      { id: 'KS/W76-E039', count: 3 },
      { id: 'KS/W76-E040', count: 2 },
      { id: 'KS/W76-E041', count: 2 },
      { id: 'KS/W76-E032', count: 3 },
      { id: 'KS/W76-E077', count: 4 },
      { id: 'KS/W76-E026', count: 4 },
      { id: 'KS/W76-E098', count: 4 },
    ],
  },

  // === 6 SCHWARZ SIDE DECKS ===
  {
    id: 'frieren-journey',
    name: "Frieren — Beyond Journey's End",
    series: 'SFN',
    seriesName: "Frieren: Beyond Journey's End",
    side: 'S',
    colors: ['BLUE', 'YELLOW'],
    archetype: '8-Book Mage Control',
    tagline: 'Frieren & Fern draw deep with 8-Book into unstoppable Zoltraak burns.',
    featuredCardId: 'SFN/S108-E083',
    climaxIds: ['SFN/S108-E110', 'SFN/S108-E111'],
    cards: [
      { id: 'SFN/S108-E071', count: 4 },
      { id: 'SFN/S108-E072', count: 4 },
      { id: 'SFN/S108-E005', count: 3 },
      { id: 'SFN/S108-E010', count: 3 },
      { id: 'SFN/S108-TE02', count: 2 },
      { id: 'SFN/S108-E079', count: 4 },
      { id: 'SFN/S108-E015', count: 4 },
      { id: 'SFN/S108-E104', count: 3 },
      { id: 'SFN/S108-TE15', count: 3 },
      { id: 'SFN/S108-E020', count: 4 },
      { id: 'SFN/S108-E002', count: 4 },
      { id: 'SFN/S108-E083', count: 4 },
      { id: 'SFN/S108-E110', count: 4 },
      { id: 'SFN/S108-E111', count: 4 },
    ],
  },
  {
    id: 'oshinoko-bkomachi',
    name: '【OSHI NO KO】 — B-Komachi Center',
    series: 'OSK',
    seriesName: '【OSHI NO KO】',
    side: 'S',
    colors: ['RED', 'YELLOW'],
    archetype: 'Choice / Door Idol Aggro',
    tagline: 'Ai, Kana & Ruby dominate Center Stage power into Idol Encore burns.',
    featuredCardId: 'OSK/S107-TE10',
    climaxIds: ['OSK/S107-E031', 'OSK/S107-TE12'],
    cards: [
      { id: 'OSK/S107-E001', count: 4 },
      { id: 'OSK/S107-E008', count: 4 },
      { id: 'OSK/S107-E005', count: 3 },
      { id: 'OSK/S107-E045', count: 3 },
      { id: 'OSK/S107-E035', count: 3 },
      { id: 'OSK/S107-E002', count: 4 },
      { id: 'OSK/S107-E010', count: 4 },
      { id: 'OSK/S107-TE07', count: 3 },
      { id: 'OSK/S107-E014', count: 3 },
      { id: 'OSK/S107-E040', count: 3 },
      { id: 'OSK/S107-E003', count: 4 },
      { id: 'OSK/S107-TE10', count: 4 },
      { id: 'OSK/S107-E031', count: 4 },
      { id: 'OSK/S107-TE12', count: 4 },
    ],
  },
  {
    id: 'chainsaw-public-safety',
    name: 'Chainsaw Man — Division 4',
    series: 'CSM',
    seriesName: 'Chainsaw Man',
    side: 'S',
    colors: ['YELLOW', 'RED'],
    archetype: 'Choice / Shot Rush',
    tagline: 'Denji, Power & Makima punish every cancel with relentless Shot burns.',
    featuredCardId: 'CSM/S96-E003',
    climaxIds: ['CSM/S96-E026', 'CSM/S96-TE09'],
    cards: [
      { id: 'CSM/S96-E004', count: 4 },
      { id: 'CSM/S96-TE03', count: 4 },
      { id: 'CSM/S96-E005', count: 4 },
      { id: 'CSM/S96-E006', count: 4 },
      { id: 'CSM/S96-E001', count: 4 },
      { id: 'CSM/S96-E007', count: 4 },
      { id: 'CSM/S96-E013', count: 4 },
      { id: 'CSM/S96-E008', count: 2 },
      { id: 'CSM/S96-E014', count: 2 },
      { id: 'CSM/S96-E023', count: 2 },
      { id: 'CSM/S96-E002', count: 4 },
      { id: 'CSM/S96-E003', count: 4 },
      { id: 'CSM/S96-E026', count: 4 },
      { id: 'CSM/S96-TE09', count: 4 },
    ],
  },
  {
    id: 'sao-aincrad',
    name: 'Sword Art Online — Night-Sky Blade',
    series: 'SAO',
    seriesName: 'Sword Art Online',
    side: 'S',
    colors: ['BLUE', 'YELLOW'],
    archetype: 'Choice / Gate Restand',
    tagline: 'Asuna commands Level 1 before Kirito unleashes Starburst Restand.',
    featuredCardId: 'SAO/S100-E077',
    climaxIds: ['SAO/S100-E024', 'SAO/S100-E099'],
    cards: [
      { id: 'SAO/S100-E001', count: 4 },
      { id: 'SAO/S100-E002', count: 4 },
      { id: 'SAO/S100-E005', count: 4 },
      { id: 'SAO/S100-E004', count: 4 },
      { id: 'SAO/S100-E010', count: 4 },
      { id: 'SAO/S100-E011', count: 3 },
      { id: 'SAO/S100-E012', count: 3 },
      { id: 'SAO/S100-E021', count: 3 },
      { id: 'SAO/S100-E013', count: 3 },
      { id: 'SAO/S100-E082', count: 2 },
      { id: 'SAO/S100-E003', count: 4 },
      { id: 'SAO/S100-E077', count: 4 },
      { id: 'SAO/S100-E024', count: 4 },
      { id: 'SAO/S100-E099', count: 4 },
    ],
  },
  {
    id: 'overlord-nazarick',
    name: 'Overlord — Tomb of Nazarick',
    series: 'OVL',
    seriesName: 'Overlord',
    side: 'S',
    colors: ['GREEN', 'RED'],
    archetype: 'Treasure / Standby Dominance',
    tagline: 'Ainz & Albedo deploy massive Guardians early via Standby into Super-Tier Magic.',
    featuredCardId: 'OVL/S99-E028',
    climaxIds: ['OVL/S99-E049', 'OVL/S99-E073'],
    cards: [
      { id: 'OVL/S99-E025', count: 4 },
      { id: 'OVL/S99-E029', count: 4 },
      { id: 'OVL/S99-E026', count: 4 },
      { id: 'OVL/S99-E030', count: 4 },
      { id: 'OVL/S99-E032', count: 3 },
      { id: 'OVL/S99-E053', count: 4 },
      { id: 'OVL/S99-E031', count: 4 },
      { id: 'OVL/S99-E047', count: 3 },
      { id: 'OVL/S99-E045', count: 3 },
      { id: 'OVL/S99-E063', count: 2 },
      { id: 'OVL/S99-E028', count: 4 },
      { id: 'OVL/S99-E054', count: 3 },
      { id: 'OVL/S99-E049', count: 4 },
      { id: 'OVL/S99-E073', count: 4 },
    ],
  },
  {
    id: 'fate-heavens-feel',
    name: "Fate/stay night — Heaven's Feel",
    series: 'FS',
    seriesName: "Fate/stay night [Heaven's Feel]",
    side: 'S',
    colors: ['YELLOW', 'RED'],
    archetype: 'Choice / Wind Noble Phantasm',
    tagline: 'Saber, Rin & Shirou clear walls with Rule Breaker before Excalibur finishes.',
    featuredCardId: 'FS/S77-E003',
    climaxIds: ['FS/S77-E014', 'FS/S77-E016'],
    cards: [
      { id: 'FS/S77-E001', count: 4 },
      { id: 'FS/S77-E054', count: 4 },
      { id: 'FS/S77-E045', count: 4 },
      { id: 'FS/S77-E053', count: 4 },
      { id: 'FS/S77-E041', count: 4 },
      { id: 'FS/S77-E004', count: 4 },
      { id: 'FS/S77-E008', count: 4 },
      { id: 'FS/S77-E071', count: 3 },
      { id: 'FS/S77-E012', count: 2 },
      { id: 'FS/S77-E049', count: 2 },
      { id: 'FS/S77-E042', count: 3 },
      { id: 'FS/S77-E003', count: 4 },
      { id: 'FS/S77-E014', count: 4 },
      { id: 'FS/S77-E016', count: 4 },
    ],
  },
];

// Validate and build cards map
const cardsOut = {};
const errors = [];

for (const deck of DECKS) {
  let total = 0;
  let cxCount = 0;
  for (const entry of deck.cards) {
    total += entry.count;
    if (entry.count < 1 || entry.count > 4) errors.push(`${deck.id}: illegal count ${entry.count} for ${entry.id}`);
    const raw = rawByCode.get(entry.id);
    if (!raw) {
      errors.push(`${deck.id}: card code not found in DB: ${entry.id}`);
      continue;
    }
    const spec = CARD_SPECS[entry.id];
    if (!spec) {
      errors.push(`${deck.id}: missing CARD_SPECS for ${entry.id}`);
      continue;
    }
    if (raw.type === 'Climax') cxCount += entry.count;
    if (raw.set !== deck.series) {
      errors.push(`${deck.id}: series mismatch ${entry.id} (${raw.set} != ${deck.series})`);
    }
    if (!cardsOut[entry.id]) {
      cardsOut[entry.id] = {
        id: raw.code,
        name: raw.name,
        series: raw.set,
        seriesName: deck.seriesName,
        side: raw.side,
        type: raw.type,
        color: raw.color,
        level: raw.type === 'Climax' ? 0 : parseIntOrZero(raw.level),
        cost: raw.type === 'Climax' ? 0 : parseIntOrZero(raw.cost),
        power: raw.type === 'Character' ? parseIntOrZero(raw.power) : 0,
        soul: raw.type === 'Character' ? parseIntOrZero(raw.soul) : 0,
        triggers: raw.trigger || [],
        traits: cleanTraits(raw.attributes),
        rarity: raw.rarity,
        summary: spec.summary,
        ...(spec.climaxComboName ? { climaxComboName: spec.climaxComboName } : {}),
        ...(spec.isBackup ? { isBackup: spec.isBackup } : {}),
        ...(spec.cont ? { cont: spec.cont } : {}),
        ...(spec.auto ? { auto: spec.auto } : {}),
        ...(spec.act ? { act: spec.act } : {}),
      };
    }
  }
  if (total !== 50) errors.push(`${deck.id}: total cards = ${total}, expected 50`);
  if (cxCount !== 8) errors.push(`${deck.id}: climax count = ${cxCount}, expected 8`);
}

if (errors.length > 0) {
  console.error('BUILD CARD DATA FAILED:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

fs.mkdirSync(path.resolve('src/data'), { recursive: true });

const cardsTs = `// Auto-generated by tools/build-card-data.mjs from official English WeissSchwarz-ENG-DB JSONs.
import type { CardDef } from '../engine/types';

export const CARDS: Record<string, CardDef> = ${JSON.stringify(cardsOut, null, 2)};
`;

const decksTs = `// Auto-generated by tools/build-card-data.mjs — 12 English Neo-Standard Decks (6 Weiss, 6 Schwarz).
import type { DeckDef } from '../engine/types';

export const DECKS: DeckDef[] = ${JSON.stringify(DECKS, null, 2)};
`;

fs.writeFileSync(path.resolve('src/data/cards.generated.ts'), cardsTs, 'utf8');
fs.writeFileSync(path.resolve('src/data/decks.generated.ts'), decksTs, 'utf8');

const cardCount = Object.keys(cardsOut).length;
const triggers = new Set(Object.values(cardsOut).flatMap(c => c.triggers));
console.log(`Generated ${cardCount} unique official WS cards across ${DECKS.length} Neo-Standard decks (6 W / 6 S).`);
console.log(`Trigger icons covered (${triggers.size}):`, [...triggers].join(', '));
