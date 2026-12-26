import type { CupBracketState, DeckDef, Difficulty, GameAction, GameState } from '../engine/types';
import { CARDS, getDeckDef } from '../data/index';
import type { AudioPrefs } from '../audio/audio';

const KEY_SAVE = 'wf-save';
const KEY_CUP = 'wf-cup';
const KEY_DECKS = 'wf-decks';
const KEY_PREFS = 'wf-prefs';
const KEY_TUTORIAL = 'wf-tutorial-done';

export interface SavedMatchEnvelope {
  version: 1;
  savedAt: string;
  mode: 'quick' | 'cup';
  difficulty: Difficulty;
  playerDeckId: string;
  opponentDeckId: string;
  playerDeckName: string;
  opponentDeckName: string;
  customDecks?: [DeckDef | null, DeckDef | null];
  seed: number;
  actions: GameAction[];
  state: GameState;
}

export interface LoadSaveResult {
  save: SavedMatchEnvelope | null;
  error?: string;
}

export function writeSave(env: SavedMatchEnvelope): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(KEY_SAVE, JSON.stringify(env));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: `Browser refused to store save (${String(err)}).` };
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY_SAVE);
  } catch {
    // ignore
  }
}

export function readSave(): LoadSaveResult {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY_SAVE);
  } catch (err) {
    return { save: null, error: `Storage unavailable: ${String(err)}` };
  }
  if (!raw) return { save: null };

  try {
    const parsed = JSON.parse(raw) as SavedMatchEnvelope;
    if (!parsed || parsed.version !== 1 || !parsed.state || !Array.isArray(parsed.state.players)) {
      return { save: null, error: 'Saved match data is corrupted or incompatible.' };
    }
    if (parsed.state.winner !== null) {
      clearSave();
      return { save: null };
    }
    // Verify referenced decks/cards still exist
    const p0Custom = parsed.customDecks?.[0];
    if (!p0Custom && !getDeckDef(parsed.playerDeckId)) {
      return { save: null, error: `Saved deck "${parsed.playerDeckId}" is no longer available.` };
    }
    if (!getDeckDef(parsed.opponentDeckId)) {
      return { save: null, error: `Opponent deck "${parsed.opponentDeckId}" is no longer available.` };
    }
    for (const pl of parsed.state.players) {
      const sample = pl.deck[0] ?? pl.hand[0] ?? pl.waitingRoom[0];
      if (sample && !CARDS[sample.cardId]) {
        return { save: null, error: `Saved match contains unknown card "${sample.cardId}".` };
      }
    }
    return { save: parsed };
  } catch {
    return { save: null, error: 'Saved match could not be parsed (corrupt JSON).' };
  }
}

export function readCustomDecks(): DeckDef[] {
  try {
    const raw = localStorage.getItem(KEY_DECKS);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function writeCustomDecks(decks: DeckDef[]): boolean {
  try {
    localStorage.setItem(KEY_DECKS, JSON.stringify(decks));
    return true;
  } catch {
    return false;
  }
}

export function readCup(): CupBracketState | null {
  try {
    const raw = localStorage.getItem(KEY_CUP);
    if (!raw) return null;
    return JSON.parse(raw) as CupBracketState;
  } catch {
    return null;
  }
}

export function writeCup(cup: CupBracketState | null): void {
  try {
    if (!cup) localStorage.removeItem(KEY_CUP);
    else localStorage.setItem(KEY_CUP, JSON.stringify(cup));
  } catch {
    // ignore
  }
}

export function readPrefs(): AudioPrefs {
  try {
    const raw = localStorage.getItem(KEY_PREFS);
    if (!raw) return { muted: false, sfxVolume: 0.78, musicVolume: 0.42 };
    const p = JSON.parse(raw);
    return {
      muted: !!p.muted,
      sfxVolume: typeof p.sfxVolume === 'number' ? p.sfxVolume : 0.78,
      musicVolume: typeof p.musicVolume === 'number' ? p.musicVolume : 0.42,
    };
  } catch {
    return { muted: false, sfxVolume: 0.78, musicVolume: 0.42 };
  }
}

export function writePrefs(prefs: AudioPrefs): void {
  try {
    localStorage.setItem(KEY_PREFS, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function readTutorialDone(): string[] {
  try {
    const raw = localStorage.getItem(KEY_TUTORIAL);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function markTutorialDone(scenarioId: string): string[] {
  const prev = readTutorialDone();
  if (prev.includes(scenarioId)) return prev;
  const next = [...prev, scenarioId];
  try {
    localStorage.setItem(KEY_TUTORIAL, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
