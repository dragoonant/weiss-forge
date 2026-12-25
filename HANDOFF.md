# Weiss Forge — Handoff & Review Status

## Summary (Owner)

- **Live Play URL:** https://dragoonant.github.io/weiss-forge/ *(pending owner playtest)*
- **Audio Audition URL:** https://dragoonant.github.io/weiss-forge/sounds.html *(**not verified by ear** — KB Rule 9)*
- **Repository:** https://github.com/dragoonant/weiss-forge (public, GitHub Actions auto-deploy to Pages)
- **Art Review Sheets:** `art/audition/cards-sheet-1.png` through `cards-sheet-11.png` (all 168 cards visually QC'd in **Glossy 2D Anime Collector** style)

### What Shipped (M0 → M11)
1. **1:1 Weiß Schwarz Comprehensive Rules Engine (`src/engine/`):** Pure plain-JSON deterministic engine covering Mulligan, Stand/Draw/Clock (Clock 1 -> Draw 2 -> Level Up at 7)/Main/Climax/Attack/Encore/End phases, Turn-1 single-attack rule, Center (3) & Back (2) stage slots, Character/Event color requirement (Level 0 exempt, Climax checks Clock+Level), Soul Trigger icons (`SOUL`, `GATE`, `COMEBACK`, `CHOICE`, `TREASURE`, `STANDBY`, `RETURN`, `DRAW`, `SHOT`, `POOL`), Front/Side/Direct attacks, Counter/Backup timing, damage step with Climax Cancel to Waiting Room, Level Up with overflow carry-over, Interrupt-style Deck Refresh & Refresh Point penalty (Rule 9.2), Rule Action 9.5 zero-power cleanup, Standby overplay & Character Encore (3 Stock or named Encore), hidden-info `view(state, seat)` projection, deterministic RNG replay, and 3-round Grand Stage Cup state.
2. **Independent M3.5 Rules Audit (12 Fixes Verified):** Read-only rules audit caught and resolved 12 genuine edge cases (`state.pending` preservation across nested `LEVEL_UP`, Clock-before-Draw-2 Level Up, Trigger Step Refresh-induced Level Up queuing, resolution-zone buffering during Brainstorm/mill/Event play, `onAttack` before Trigger Step, interactive hand-cost `USE_ACT` & `sacOtherStageToWR`, Rule Action 9.5 zero-power auto-WR, stackable `shotCount`, locked Side Attack penalty, snapshot-safe Runner `onOppAttackPhaseStart`, Encore slot reset + Character Encore prompt, and opponent `continuation` stripping).
3. **12 Official English Neo-Standard Decks & 168 Unique Cards (`src/data/`):** Sourced live from `CCondeluci/WeissSchwarz-ENG-DB` — 6 Weiß side (`Hololive`, `Bocchi the Rock!`, `Lycoris Recoil`, `Rascal Does Not Dream`, `Quintessential Quintuplets`, `KONOSUBA`) and 6 Schwarz side (`Frieren`, `【OSHI NO KO】`, `Chainsaw Man`, `Sword Art Online`, `Overlord`, `Fate/stay night`). 50 cards & 8 Climaxes per deck, 0 defects, 168/168 verified 1:1 by `audit-cards.ts`.
4. **AI Ladder (`src/ai/`):** Easy / Normal / Hard in a Web Worker. Mirrored 24-game `ai-bench` across all 12 decks: **Normal vs Random 24W–0L (100.0%)**, **Hard vs Easy 20W–4L (83.3%)**, 0 capped.
5. **Dual-Stage Theater UI — Ivory Weiß & Obsidian Schwarz (`src/client/`):** Full-window responsive layout (`100dvw × 100dvh`, 0 overflow across all 5 tested viewports including 390×844 portrait phone & 844×390 landscape phone), custom woven Dual-Stage playmat (`public/art/playmat/dual-stage-mat.webp`), custom SVG Weiß Schwarz trigger/soul/color icons (`WsIcon.tsx`), drag-to-play hand fan, hover / 380ms-hold in-place card zoom (`CardZoom.tsx`), visual card-grid pickers (`PendingModal.tsx`), log-driven kinetic battle FX (`BattleFxLayer.tsx`), autosave/Continue (`wf-save`) with corrupt-save recovery banner, 50-card Neo-Standard Deck Builder, and 3-round Grand Stage Cup bracket.
6. **168 Original Glossy 2D Anime Card Illustrations + 1 Woven Playmat (`public/art/`):** 166 cards generated via Gemini Nano Banana 3×3 anime collector sheets (all 12 decks + all 24 widescreen Climax scenes) + 2 original showcase portraits (`HOL/W104-E123` Suisei & `SFN/S108-E083` Fern) + the Dual-Stage Theater playmat (`169/169` verified by `check-art.mjs`). Every card visually inspected across 11 labeled 4×4 contact sheets.
7. **39 Original ElevenLabs Audio Files (`public/audio/`):** 33 multi-take SFX (`eleven_text_to_sound_v3`, `-18 LUFS` mono) + 6 Dual-Stage Theater instrumental tracks (`music_v2_5`, `-16 LUFS` stereo: `title`, `calm`, `battle`, `tense`, `victory`, `defeat`), wired to `src/audio/audio.ts` and `sounds.html` (**not verified by ear**).
8. **Dual-Stage Title Screen & 3 Battle Showcase Videos (`public/video/`, `src/client/TitleScreen.tsx`):** Three 720p 24fps muted fast-start H.264 anime clash loops (`Hololive vs Frieren`, `Bocchi vs 【OSHI NO KO】`, `Lycoris vs Fate/stay night`) cross-fading behind the Ivory `WEISS` × Amethyst `FORGE` title lockup with synchronized flanking collector cards and scene switcher pills. Generated via local Video Studio (`HunyuanVideo 1.5`) because `.env`'s `GEMINI_API_KEY` returned HTTP 429 (AI Studio monthly spending cap reached); Gemini Omni Flash generator remains ready in `tools/video/gen-title-videos.mjs` if you raise the cap and want to upgrade to 10s reference-guided loops later.

## Pending Owner Reviews
1. **Audio Ear Check (KB Rule 9):** Open https://dragoonant.github.io/weiss-forge/sounds.html and review the 33 SFX takes + 6 music tracks.
2. **Human Playtest:** Play Quick Duel, Grand Stage Cup, and Deck Builder on https://dragoonant.github.io/weiss-forge/.

## Verification Commands
```bash
npm run gate      # typecheck, vitest (12 tests), validate-data, audit-cards, sim (20 games), check-look, check-art, build
npm run e2e       # Playwright real-browser tests (5/5: 5 viewports, autosave reload, touch loop, all 12 decks live sweep)
npm run ai:bench  # Mirrored 24-game AI benchmark across all 12 decks
```
