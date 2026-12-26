import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '../audio/audio';
import { chooseAiAction } from '../ai/decider';
import { DECKS, getDeckDef } from '../data/index';
import {
  advanceCupBracket,
  apply,
  createCupBracket,
  createMatch,
  view,
} from '../engine/index';
import type {
  CupBracketState,
  DeckDef,
  Difficulty,
  GameAction,
  GameState,
  Seat,
} from '../engine/types';
import { BattleArena } from './BattleArena';
import type { ZoomRequest } from './CardFace';
import { CardZoom } from './CardZoom';
import { CupScreen } from './CupScreen';
import { DeckBuilder } from './DeckBuilder';
import { DeckPicker } from './DeckPicker';
import { HowToPlayModal } from './HowToPlayModal';
import {
  clearSave,
  markTutorialDone,
  readCup,
  readCustomDecks,
  readPrefs,
  readSave,
  readTutorialDone,
  writeCup,
  writeCustomDecks,
  writePrefs,
  writeSave,
  type SavedMatchEnvelope,
} from './storage';
import { TitleScreen } from './TitleScreen';
import { CardAnatomyLesson } from './CardAnatomyLesson';
import { TutorialDojoScreen } from './TutorialDojoScreen';
import { getTutorialScenario } from './tutorialScenarios';

type Screen = 'title' | 'picker' | 'cup' | 'builder' | 'dojo' | 'anatomy' | 'battle';

export const App: React.FC = () => {
  const [screen, setScreen] = useState<Screen>('title');
  const [pickerMode, setPickerMode] = useState<'quick' | 'cup'>('quick');
  const [howToOpen, setHowToOpen] = useState(false);

  const [savedMatch, setSavedMatch] = useState<SavedMatchEnvelope | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const [customDecks, setCustomDecks] = useState<DeckDef[]>(() => readCustomDecks());
  const [cup, setCup] = useState<CupBracketState | null>(() => readCup());
  const [tutorialDone, setTutorialDone] = useState<string[]>(() => readTutorialDone());

  const [matchState, setMatchState] = useState<GameState | null>(null);
  const [matchMeta, setMatchMeta] = useState<{
    mode: 'quick' | 'cup' | 'tutorial';
    tutorialScenarioId?: string;
    difficulty: Difficulty;
    playerDeckName: string;
    opponentDeckName: string;
    customDecks?: [DeckDef | null, DeckDef | null];
    actions: GameAction[];
  } | null>(null);

  const [aiThinking, setAiThinking] = useState(false);
  const [spotlightPaused, setSpotlightPaused] = useState(false);
  const [zoom, setZoom] = useState<ZoomRequest | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [muted, setMuted] = useState<boolean>(() => {
    const p = readPrefs();
    audio.setPrefs(p);
    return p.muted;
  });

  const workerRef = useRef<Worker | null>(null);
  const workerReqId = useRef(0);
  const toastTimer = useRef<number | null>(null);

  // URL query support for Playwright live deck sweeps (?auto&fast&d0=X&d1=Y)
  const urlParams = useMemo(() => {
    if (typeof window === 'undefined') return { auto: false, fast: false, d0: null, d1: null };
    const sp = new URLSearchParams(window.location.search);
    return {
      auto: sp.has('auto'),
      fast: sp.has('fast'),
      d0: sp.get('d0'),
      d1: sp.get('d1'),
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const clearZoom = useCallback(() => setZoom(null), []);

  // Load saved match on startup
  useEffect(() => {
    const res = readSave();
    setSavedMatch(res.save);
    setSaveError(res.error ?? null);
  }, []);

  // Global Rule 24 mobile no-select fallback + Rule 32 blur/escape zoom clear + audio unlock
  useEffect(() => {
    const isEditable = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };
    const onSelectStart = (e: Event) => {
      if (!isEditable(e.target)) e.preventDefault();
    };
    const onContextMenu = (e: Event) => {
      if (!isEditable(e.target)) e.preventDefault();
    };
    const onBlur = () => setZoom(null);
    const onPointer = () => audio.unlock();

    document.addEventListener('selectstart', onSelectStart);
    document.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pointerdown', onPointer, { once: true });
    return () => {
      document.removeEventListener('selectstart', onSelectStart);
      document.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, []);

  // Clear zoom on screen or pending changes, and clear transient zoom on log updates (Rule 32 & Gundam Forge M8)
  useEffect(() => {
    setZoom(null);
  }, [screen, matchState?.pending?.id, matchState?.actionCount]);

  useEffect(() => {
    setZoom(prev => (prev?.pinned ? prev : null));
  }, [matchState?.log.length]);

  // Music Director mood updates
  useEffect(() => {
    if (screen !== 'battle' || !matchState) {
      audio.playMusic('title');
      return;
    }
    if (matchState.winner === 0) {
      audio.playMusic('victory');
    } else if (matchState.winner === 1) {
      audio.playMusic('defeat');
    } else {
      const maxLvl = Math.max(matchState.players[0].level.length, matchState.players[1].level.length);
      if (maxLvl >= 3) audio.playMusic('tense');
      else if (maxLvl >= 1) audio.playMusic('battle');
      else audio.playMusic('calm');
    }
  }, [screen, matchState]);

  // Initialize Web Worker for AI
  useEffect(() => {
    try {
      const w = new Worker(new URL('../ai/worker.ts', import.meta.url), { type: 'module' });
      workerRef.current = w;
      return () => {
        w.terminate();
        workerRef.current = null;
      };
    } catch {
      return undefined;
    }
  }, []);

  const persistMatch = useCallback(
    (
      nextState: GameState,
      meta: {
        mode: 'quick' | 'cup' | 'tutorial';
        difficulty: Difficulty;
        playerDeckName: string;
        opponentDeckName: string;
        customDecks?: [DeckDef | null, DeckDef | null];
        actions: GameAction[];
      }
    ) => {
      if (meta.mode === 'tutorial') {
        // Never overwrite an in-progress Quick Duel / Cup save with tutorial practice
        return;
      }
      if (nextState.winner !== null) {
        clearSave();
        setSavedMatch(null);
        return;
      }
      const env: SavedMatchEnvelope = {
        version: 1,
        savedAt: new Date().toISOString(),
        mode: meta.mode,
        difficulty: meta.difficulty,
        playerDeckId: nextState.players[0].deckId,
        opponentDeckId: nextState.players[1].deckId,
        playerDeckName: meta.playerDeckName,
        opponentDeckName: meta.opponentDeckName,
        customDecks: meta.customDecks,
        seed: nextState.seed,
        actions: meta.actions,
        state: nextState,
      };
      const wr = writeSave(env);
      if (!wr.ok && wr.error) {
        setStorageWarning(wr.error);
      } else {
        setStorageWarning(null);
        setSavedMatch(env);
      }
    },
    []
  );

  const startNewMatch = useCallback(
    (
      playerDeckId: string,
      opponentDeckId: string,
      difficulty: Difficulty,
      mode: 'quick' | 'cup',
      customDeck?: DeckDef | null
    ) => {
      const pDeck = customDeck ?? getDeckDef(playerDeckId) ?? DECKS[0];
      const oDeck = getDeckDef(opponentDeckId) ?? DECKS[6];
      const customPair: [DeckDef | null, DeckDef | null] = [customDeck ?? null, null];
      const initial = createMatch({
        deckIds: [pDeck.id, oDeck.id],
        customDecks: customPair,
        playerNames: ['You', oDeck.name.split('—')[0].trim()],
      });
      const meta = {
        mode,
        difficulty,
        playerDeckName: pDeck.name,
        opponentDeckName: oDeck.name,
        customDecks: customPair,
        actions: [] as GameAction[],
      };
      setMatchState(initial);
      setMatchMeta(meta);
      setScreen('battle');
      persistMatch(initial, meta);
    },
    [persistMatch]
  );

  const startTutorialScenario = useCallback((scenarioId: string) => {
    const sc = getTutorialScenario(scenarioId);
    if (sc.kind === 'anatomy') {
      setHowToOpen(false);
      setSpotlightPaused(false);
      setScreen('anatomy');
      return;
    }
    const pDeck = getDeckDef(sc.playerDeckId) ?? DECKS[0];
    const oDeck = getDeckDef(sc.oppDeckId) ?? DECKS[6];
    const initial = sc.buildState();
    const meta = {
      mode: 'tutorial' as const,
      tutorialScenarioId: sc.id,
      difficulty: 'easy' as Difficulty,
      playerDeckName: pDeck.name,
      opponentDeckName: oDeck.name,
      customDecks: [null, null] as [DeckDef | null, DeckDef | null],
      actions: [] as GameAction[],
    };
    setHowToOpen(false);
    setSpotlightPaused(false);
    setMatchState(initial);
    setMatchMeta(meta);
    setScreen('battle');
  }, []);

  const handleTutorialComplete = useCallback((scenarioId: string) => {
    setTutorialDone(prev => (prev.includes(scenarioId) ? prev : markTutorialDone(scenarioId)));
  }, []);

  // Auto-launch ?auto&fast live sweep for Playwright E2E
  useEffect(() => {
    if (urlParams.auto && !matchState) {
      const d0 = urlParams.d0 ?? DECKS[0].id;
      const d1 = urlParams.d1 ?? DECKS[6].id;
      startNewMatch(d0, d1, 'normal', 'quick');
    }
  }, [urlParams, matchState, startNewMatch]);

  const dispatchAction = useCallback(
    (action: GameAction) => {
      setZoom(null);
      setMatchState(prev => {
        if (!prev || !matchMeta) return prev;
        const res = apply(prev, action);
        if (!res.ok) {
          showToast(res.reason ?? 'Illegal action.');
          return prev;
        }
        const nextMeta = { ...matchMeta, actions: [...matchMeta.actions, action] };
        setMatchMeta(nextMeta);
        persistMatch(res.state, nextMeta);

        if (res.state.winner !== null && matchMeta.mode === 'cup') {
          setCup(prevCup => {
            if (!prevCup) return prevCup;
            const updated = advanceCupBracket(prevCup, res.state.winner === 0);
            writeCup(updated);
            return updated;
          });
        }
        return res.state;
      });
    },
    [matchMeta, persistMatch, showToast]
  );

  // AI Turn Driver (runs in Web Worker, or both seats in ?auto mode)
  useEffect(() => {
    if (screen !== 'battle' || !matchState || !matchMeta || matchState.winner !== null) {
      setAiThinking(false);
      return;
    }
    const actorSeat: Seat = matchState.pending ? matchState.pending.seat : matchState.activeSeat;
    const isAiTurn = actorSeat === 1 || urlParams.auto;
    if (!isAiTurn) {
      setAiThinking(false);
      return;
    }
    // Gundam Forge M8 Lesson: pause AI turn driver while a dramatic card spotlight is active
    if (spotlightPaused && !urlParams.fast) {
      return;
    }

    setAiThinking(true);
    const delayMs = urlParams.fast ? 10 : matchState.pending ? 260 : 380;
    let cancelled = false;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const w = workerRef.current;
      if (w && !urlParams.fast) {
        const reqId = ++workerReqId.current;
        const onMsg = (ev: MessageEvent<{ id: number; action: GameAction | null }>) => {
          if (ev.data.id !== reqId) return;
          w.removeEventListener('message', onMsg);
          if (cancelled) return;
          setAiThinking(false);
          if (ev.data.action) dispatchAction(ev.data.action);
        };
        w.addEventListener('message', onMsg);
        w.postMessage({
          id: reqId,
          state: matchState,
          seat: actorSeat,
          difficulty: matchMeta.difficulty,
        });
      } else {
        const act = chooseAiAction(matchState, actorSeat, matchMeta.difficulty);
        setAiThinking(false);
        if (act && !cancelled) dispatchAction(act);
      }
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [screen, matchState, matchMeta, urlParams.auto, urlParams.fast, spotlightPaused, dispatchAction]);

  const handleContinue = () => {
    if (!savedMatch) return;
    setMatchState(savedMatch.state);
    setMatchMeta({
      mode: savedMatch.mode,
      difficulty: savedMatch.difficulty,
      playerDeckName: savedMatch.playerDeckName,
      opponentDeckName: savedMatch.opponentDeckName,
      customDecks: savedMatch.customDecks,
      actions: savedMatch.actions,
    });
    setScreen('battle');
  };

  const handleDiscardSave = () => {
    clearSave();
    setSavedMatch(null);
    setSaveError(null);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    const prefs = { ...audio.getPrefs(), muted: next };
    audio.setPrefs(prefs);
    writePrefs(prefs);
  };

  const handleSaveCustomDeck = (deck: DeckDef) => {
    setCustomDecks(prev => {
      const idx = prev.findIndex(d => d.id === deck.id);
      const next = idx >= 0 ? prev.map((d, i) => (i === idx ? deck : d)) : [deck, ...prev];
      writeCustomDecks(next);
      return next;
    });
  };

  const handleDeleteCustomDeck = (id: string) => {
    setCustomDecks(prev => {
      const next = prev.filter(d => d.id !== id);
      writeCustomDecks(next);
      return next;
    });
  };

  const gameView = useMemo(() => (matchState ? view(matchState, 0) : null), [matchState]);

  return (
    <div className="wf-app-root">
      {storageWarning && (
        <div className="wf-storage-warn">{storageWarning}</div>
      )}

      {screen === 'title' && (
        <TitleScreen
          savedMatch={savedMatch}
          saveError={saveError}
          onContinue={handleContinue}
          onDiscardSave={handleDiscardSave}
          onQuickDuel={() => {
            setPickerMode('quick');
            setScreen('picker');
          }}
          onCupMode={() => {
            if (cup && !cup.failed && cup.round < 3) {
              setScreen('cup');
            } else {
              setPickerMode('cup');
              setScreen('picker');
            }
          }}
          onDeckBuilder={() => setScreen('builder')}
          onStartTutorial={() => setScreen('dojo')}
          onHowToPlay={() => setHowToOpen(true)}
          onZoomStart={setZoom}
          onZoomEnd={clearZoom}
        />
      )}

      {screen === 'picker' && (
        <DeckPicker
          customDecks={customDecks}
          hasExistingSave={Boolean(savedMatch)}
          mode={pickerMode}
          onBack={() => setScreen('title')}
          onZoomStart={setZoom}
          onZoomEnd={clearZoom}
          onStart={(pId, oId, diff, customDeck) => {
            if (pickerMode === 'cup') {
              const newCup = createCupBracket(pId, diff);
              setCup(newCup);
              writeCup(newCup);
              setScreen('cup');
            } else {
              startNewMatch(pId, oId, diff, 'quick', customDeck);
            }
          }}
        />
      )}

      {screen === 'cup' && cup && (
        <CupScreen
          cup={cup}
          onBack={() => setScreen('title')}
          onResetCup={() => {
            setCup(null);
            writeCup(null);
            setPickerMode('cup');
            setScreen('picker');
          }}
          onPlayRound={() => {
            const opp = cup.opponents[cup.round];
            if (!opp) return;
            const customDeck = customDecks.find(d => d.id === cup.playerDeckId) ?? null;
            startNewMatch(cup.playerDeckId, opp.deckId, cup.difficulty, 'cup', customDeck);
          }}
          onZoomStart={setZoom}
          onZoomEnd={clearZoom}
        />
      )}

      {screen === 'builder' && (
        <DeckBuilder
          customDecks={customDecks}
          onSaveDeck={handleSaveCustomDeck}
          onDeleteDeck={handleDeleteCustomDeck}
          onBack={() => setScreen('title')}
          onZoomStart={setZoom}
          onZoomEnd={clearZoom}
        />
      )}

      {screen === 'dojo' && (
        <TutorialDojoScreen
          completedIds={tutorialDone}
          onStartScenario={startTutorialScenario}
          onBack={() => setScreen('title')}
          onOpenRules={() => setHowToOpen(true)}
          onZoomStart={setZoom}
          onZoomEnd={clearZoom}
        />
      )}

      {screen === 'anatomy' && (
        <CardAnatomyLesson
          onComplete={() => handleTutorialComplete('card-anatomy')}
          onStartNextLesson={() => startTutorialScenario('basics-turn')}
          onBackToDojo={() => setScreen('dojo')}
          onZoomStart={setZoom}
          onZoomEnd={clearZoom}
        />
      )}

      {screen === 'battle' && matchState && gameView && (
        <BattleArena
          state={matchState}
          gameView={gameView}
          aiThinking={aiThinking}
          fastMode={urlParams.fast}
          tutorialScenario={
            matchMeta?.mode === 'tutorial' && matchMeta.tutorialScenarioId
              ? getTutorialScenario(matchMeta.tutorialScenarioId)
              : null
          }
          onTutorialComplete={handleTutorialComplete}
          onTutorialReplay={() => {
            if (matchMeta?.tutorialScenarioId) startTutorialScenario(matchMeta.tutorialScenarioId);
          }}
          onTutorialNext={startTutorialScenario}
          onExitToDojo={() => setScreen('dojo')}
          onSpotlightChange={setSpotlightPaused}
          onAction={dispatchAction}
          onZoomStart={setZoom}
          onZoomEnd={clearZoom}
          onOpenHowTo={() => setHowToOpen(true)}
          onExitToTitle={() => {
            if (matchMeta?.mode === 'tutorial') setScreen('dojo');
            else setScreen(matchMeta?.mode === 'cup' && cup ? 'cup' : 'title');
          }}
          onToggleMute={handleToggleMute}
          muted={muted}
          toast={toast}
          onShowToast={showToast}
        />
      )}

      {howToOpen && (
        <HowToPlayModal
          onClose={() => setHowToOpen(false)}
          onStartTutorial={() => {
            setHowToOpen(false);
            setScreen('dojo');
          }}
        />
      )}

      {/* Unified In-Place Card Zoom + Automatic Keyword & Trigger Guide (Rule 32) */}
      <CardZoom zoom={zoom} onDismiss={clearZoom} />
    </div>
  );
};
