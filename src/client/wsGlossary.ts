import type { CardDef, TriggerIcon } from '../engine/types';

export interface GlossaryEntry {
  term: string;
  category: 'trigger' | 'keyword' | 'ability';
  desc: string;
}

const TRIGGER_GUIDE: Record<TriggerIcon, GlossaryEntry> = {
  SOUL: {
    term: 'Soul Trigger (+1)',
    category: 'trigger',
    desc: 'Adds +1 Soul (extra damage) to this attack when flipped during the Trigger Step.',
  },
  GATE: {
    term: 'Gate / Pant Trigger',
    category: 'trigger',
    desc: 'When triggered, return 1 Climax card from your Waiting Room to your hand.',
  },
  COMEBACK: {
    term: 'Comeback / Door Trigger',
    category: 'trigger',
    desc: 'When triggered, salvage 1 Character card from your Waiting Room to your hand.',
  },
  CHOICE: {
    term: 'Choice Trigger',
    category: 'trigger',
    desc: 'Pick a Soul-trigger Character in your Waiting Room: either return it to hand or send it to Stock.',
  },
  TREASURE: {
    term: 'Treasure / Gold Bar Trigger',
    category: 'trigger',
    desc: 'This Climax returns directly to your hand, and you put the top card of your deck into Stock.',
  },
  STANDBY: {
    term: 'Standby Trigger',
    category: 'trigger',
    desc: 'Play a Character from your Waiting Room (up to your Level +1) directly onto Stage in REST.',
  },
  RETURN: {
    term: 'Return / Wind Trigger',
    category: 'trigger',
    desc: "Bounce 1 of your opponent's Stage Characters back to their hand.",
  },
  DRAW: {
    term: 'Draw / Book Trigger',
    category: 'trigger',
    desc: 'Draw 1 card from the top of your deck.',
  },
  SHOT: {
    term: 'Shot Trigger',
    category: 'trigger',
    desc: 'If this attack’s damage gets Climax-Cancelled, deal 1 follow-up burn damage to your opponent.',
  },
  POOL: {
    term: 'Pool / Bag Trigger',
    category: 'trigger',
    desc: 'Put the top card of your deck directly into your Stock.',
  },
};

export function extractCardGlossary(def: CardDef): GlossaryEntry[] {
  const entries: GlossaryEntry[] = [];
  const seen = new Set<string>();
  const add = (e: GlossaryEntry) => {
    if (seen.has(e.term)) return;
    seen.add(e.term);
    entries.push(e);
  };

  // Trigger icons on this card
  for (const trig of def.triggers) {
    if (TRIGGER_GUIDE[trig]) add(TRIGGER_GUIDE[trig]);
  }

  // Card type primers
  if (def.type === 'Climax') {
    add({
      term: 'Climax & Cancel',
      category: 'keyword',
      desc: 'Played in Climax Phase for team buffs & CXCOMBO. When flipped during damage, a Climax CANCELS all damage from that hit!',
    });
  } else if (def.type === 'Event') {
    add({
      term: 'Event Card',
      category: 'keyword',
      desc: 'Played in Main Phase (requires matching color in Clock or Level). Resolves immediately and moves to Waiting Room.',
    });
  }

  // Ability & keyword tags from structured card data + summary
  if (def.climaxComboName || /CXCOMBO/i.test(def.summary)) {
    add({
      term: 'CXCOMBO',
      category: 'ability',
      desc: 'Bonus effect that activates only while its named Climax card is in your Climax Area.',
    });
  }

  const hasBackup = (def.act || []).some(a => a.kind === 'backup') || /Backup/i.test(def.summary);
  if (hasBackup) {
    add({
      term: 'Backup (Counter)',
      category: 'ability',
      desc: 'During your opponent’s Frontal Attack Counter Step, discard this from hand (and pay Cost) to boost your defender’s Power.',
    });
  }

  const hasBrainstorm = (def.act || []).some(a => a.kind === 'brainstorm') || /Brainstorm/i.test(def.summary);
  if (hasBrainstorm) {
    add({
      term: 'Brainstorm [ACT]',
      category: 'ability',
      desc: 'Flip top cards of your deck to Waiting Room; every Climax flipped grants a bonus search, salvage, or draw!',
    });
  }

  const conts = def.cont || [];
  if (
    conts.some(c => c.kind === 'assistPower' || c.kind === 'assistLevel' || c.kind === 'globalPower') ||
    /Assist/i.test(def.summary)
  ) {
    add({
      term: 'Assist / Stage Buff',
      category: 'ability',
      desc: 'Continuous Power buff while on Stage — ideal in Back Stage slots where opponents cannot directly attack it.',
    });
  }

  if (conts.some(c => c.kind === 'earlyPlay')) {
    add({
      term: 'Early Play',
      category: 'ability',
      desc: 'Reduces this card’s Level in hand when its condition is met, letting you summon a Level 3 finisher while still at Level 2!',
    });
  }

  if (conts.some(c => c.kind === 'charEncore') || /Encore/i.test(def.summary)) {
    add({
      term: 'Character Encore',
      category: 'ability',
      desc: 'When sent from Stage to Waiting Room, discard a Character from hand (or pay 3 Stock) to keep it on Stage in REST.',
    });
  }

  if (/Runner|move.*open.*Center/i.test(def.summary) || (def.auto || []).some(a => a.trigger === 'onOppAttackPhaseStart')) {
    add({
      term: 'Runner [AUTO]',
      category: 'ability',
      desc: 'At the start of your opponent’s Attack Phase, can slide to an open Center Stage slot to dodge stronger attackers.',
    });
  }

  if (/Burn|deal \d+ damage/i.test(def.summary)) {
    add({
      term: 'Burn Damage',
      category: 'ability',
      desc: 'Deals direct effect damage outside normal attack Soul — still cancellable if your opponent flips a Climax.',
    });
  }

  if (/Heal|top.*Clock.*Waiting Room/i.test(def.summary)) {
    add({
      term: 'Clock Heal',
      category: 'ability',
      desc: 'Moves the top card of your Clock to Waiting Room, buying extra breathing room before Level 4.',
    });
  }

  if (/Memory/i.test(def.summary)) {
    add({
      term: 'Memory Compression',
      category: 'ability',
      desc: 'Removes a non-Climax card from the game into Memory, raising the ratio of Climaxes left in your deck for more Cancels!',
    });
  }

  if (/Restand|STAND this/i.test(def.summary)) {
    add({
      term: 'Restand',
      category: 'ability',
      desc: 'Stands an already-rested character so it can declare a second devastating attack in the same Attack Phase.',
    });
  }

  // Cap to 5 most relevant entries so the pop-out stays scannable and crisp
  return entries.slice(0, 5);
}
