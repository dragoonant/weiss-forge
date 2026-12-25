# Weiss Forge — Architecture Specification

## 1. Core Contracts
- **Pure deterministic engine (`src/engine/`):** `GameState` is 100% plain JSON (no class instances, Maps, Sets, or functions) so `wf-save` snapshots serialize/restore losslessly in <1 ms (Rule 22).
- **Seeded PRNG (`src/engine/rng.ts`):** Mulberry32 deterministic RNG threaded through `state.rng` for reproducible replays (`makeTrace` / `replayTrace`).
- **One pending decision at a time (`state.pending`):** Every interactive choice (Mulligan, Clock, Level Up pick, Search, Salvage, Look-Top, Brainstorm, Trigger resolution, Backup/Counter window, Encore, Overplay confirmation, Hand-limit discard) is modeled as a typed `PendingDecision` with explicit `seat`, `kind`, `prompt`, `candidates`, `min`, `max`, and `continuation`.
- **`legalActions(state, seat)` is never empty** while `state.winner === null`. Every illegal action returns `{ ok: false, reason }` (`whyNot`), never throws.
- **Hidden-information projection (`view(state, seat)`):** Masks opponent's hand, both decks' ordering (your deck viewer shows cards sorted by level/code/name so draw order remains secret), and stock order where hidden. Moving any card from a public zone (stage, waiting room, resolution, climax area) back to a hidden zone (hand, deck) calls `refreshHiddenUids()` so historical log UIDs cannot leak identity.
- **One-door-per-rule helpers (`src/engine/query.ts`):** Effective Level (in hand with Early Play `-1`), effective Power (base + CONT + Assist + Climax + temp buffs + Backup), effective Soul (base + Climax + Direct Attack +1 / Side Attack `-oppLevel` + temp soul), Color requirement check, Play legality, and Attack legality are computed in one place and shared by engine, UI, and AI.

## 2. Zones (Per Player)
- `deck`: ordered array (index 0 = top of deck)
- `hand`: cards in hand (hand size limit 7 checked in End Phase)
- `clock`: ordered array (index 0 = oldest/bottom, last = top; 7+ triggers Level Up immediately)
- `level`: 0–3 cards (4 cards = immediate game loss)
- `stock`: ordered array (last = top of stock; Stock costs pay from top to Waiting Room)
- `waitingRoom`: discard pile (last = top/most recent)
- `memory`: exiled/memory zone
- `climax`: `CardInstance | null` (Climax Area)
- `stage`: fixed 5-slot array `[0, 1, 2, 3, 4]` where `0, 1, 2` = **Center Stage** (Left, Middle, Right) and `3, 4` = **Back Stage** (Left, Right). Each slot holds `StageSlot | null` (`card`, `pose: 'STAND' | 'REST' | 'REVERSE'`, `tempPower`, `tempSoul`, `cannotSideAttack?`, `cannotReverse?`, `bonusTriggers?`, `attackedThisTurn?`, `enteredThisTurn?`).
- `resolution`: temporary face-up zone for Trigger checks, Damage reveals, Brainstorm flips, and Look-Top reveals.

## 3. UI & Presentation Separation
- `src/engine/` imports zero React/DOM modules.
- `src/ai/` runs inside a dedicated Web Worker (`src/ai/worker.ts`) using `view(state, seat)` + `legalActions`.
- `src/client/` renders the Dual-Stage Theater UI, drives kinetic `BattleFxLayer` strictly from `state.log` entries (Rule 34), and persists `wf-save`, `wf-cup`, `wf-decks`, `wf-prefs` in `localStorage`.
