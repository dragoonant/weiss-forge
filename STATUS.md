# Weiss Forge — Status

**Updated:** 2026-12-26
**Current Milestone:** M0–M11 + M8 Polish, 9-Lesson Tutorial Dojo & Dual-Stage Theater Board Complete & Verified
**Live URL:** https://dragoonant.github.io/weiss-forge/
**Audio Audition:** https://dragoonant.github.io/weiss-forge/sounds.html *(not verified by ear — KB Rule 9)*

## Milestone Checklist
- [x] M0: Repo (`dragoonant/weiss-forge`), `tabletop-kb` submodule, authority docs (`PLAN.md`, `CLAUDE.md`, `NOTICE.md`, `docs/rights.md`, `docs/takedown.md`), Vite/TS/Vitest/Playwright scaffold, `gh-pages` workflow
- [x] M1: Live English Weiß Schwarz card research (`CCondeluci/WeissSchwarz-ENG-DB`), `docs/spec/`, 168 official English cards & 12 validated 50-card Neo-Standard decks (6 Weiß, 6 Schwarz, 8 Climax each, 0 defects, 168/168 audited)
- [x] M2: Full 1:1 Weiß Schwarz Comprehensive Rules engine (`src/engine/`), headless invariant sim (20/20 games, 0 conservation errors, 0 leaks, 0 stalls), hidden-info `view(state, seat)`, unit & per-card tests
- [x] M3: Dual-Stage Theater UI — Ivory Weiß & Obsidian Schwarz (Rules 8, 21–39), Deck Builder, 3-round Grand Stage Cup, autosave/Continue (`wf-save`), drag-to-play, hover/380ms-hold zoom, Playwright E2E (6/6 passing across 5 viewports + touch + all 12 decks + Tutorial Dojo)
- [x] M3.5: Independent read-only rules/card audit — 12 edge-case engine bugs found, fixed, and covered by regression tests in `tests/rules.test.ts`
- [x] M4: AI Ladder (Easy / Normal / Hard in Web Worker), mirrored 24-game `ai-bench`: **Normal vs Random 24W–0L (100.0%)**, **Hard vs Easy 20W–4L (83.3%)**, 0 capped
- [x] M5: Glossy 2D Anime Collector card illustrations — all **168/168 cards** (166 via Gemini Nano Banana 3×3 anime sheets + 2 original showcase cards) + 1 Dual-Stage Theater woven playmat (`169/169` verified by `check-art.mjs`, visually QC'd across all 11 labeled 4×4 contact sheets; local studios stopped)
- [x] M6: 39 ElevenLabs audio assets — 33 multi-take SFX (`eleven_text_to_sound_v3`, `-18 LUFS` mono) + 6 Dual-Stage Theater instrumental tracks (`music_v2_5`, `-16 LUFS` stereo), Web Audio 3.0 s equal-power crossfade loop baking + silence trim + Safari unlock guard, wired to `src/audio/audio.ts` and `sounds.html` (**not verified by ear**)
- [x] M8 Polish & Tutorial Dojo: Gundam Forge M8 playtest polish (2.6 s click-to-skip Card Spotlight + AI pause, timestamped FX sweeper, automatic Weiß Schwarz Keyword & Trigger Guide pop-out beside CardZoom, custom SVG Dual-Stage opponent card backs, underlined interactive Battle Log zoom, `ResizeObserver` hand fan), **9-Lesson Tutorial Dojo** (Lesson 1 Visual Card Anatomy + Step 6 Interactive Game Board Tour with plain-English TCG analogies + 8 deterministic engine-tested scenario drills in `tests/tutorial.test.ts`), and **Lavish Dual-Stage Anime Theater Board** (real `<img>` woven Ivory Weiß × Obsidian Schwarz playmat + Golden Compass Star, dynamic Climax-color stage auras, sculpted beveled pedestals with ornate metallic brackets, film-notched CX frames, 3D thickness-stacked piles, sculpted Phase Orb)
- [x] M11: Title Screen Overhaul & 3 animated 720p 24fps Weiß vs Schwarz battle showcase loops (`public/video/battle-1..3.mp4` generated via local Video Studio HunyuanVideo 1.5 after Gemini AI Studio monthly spending cap returned HTTP 429; visually frame-inspected & wired into `src/client/titleVideos.ts`)
- [x] M7: Rule 21 `check-look.mjs`, full `node tools/gate.mjs` (8/8) + Playwright E2E (6/6) green, privacy scan clean, public GitHub Pages live verified, all 3 KBs (`tabletop-kb`, `arcade-kb`, `3d-game-generation`) updated, `HANDOFF.md` written
