# Weiss Forge — Rules Test Checklist

Stable test IDs locked into `tests/rules.test.ts` and `tests/cards.test.ts`:

- `WS-01`: Setup — 50-card Neo-Standard legality (max 4 per name, max 8 CX, single series), 5-card opening hand, Mulligan swap.
- `WS-02`: Turn 1 restriction — first player may declare at most 1 attack on Turn 1; second player may declare up to 3 attacks on Turn 2.
- `WS-03`: Clock Phase — putting 1 hand card to Clock draws 2 cards; Clocking card #7 immediately triggers Level Up choice.
- `WS-04`: Color & Level requirements — Level 0 plays with any color; Level 1+ Character, Event, and Climax require matching color in Clock or Level; Early Play (`-1 level`) allows Level 3 at Level 2 when condition holds.
- `WS-05`: Stage movement & Overplay — characters swap freely between Center/Back Stage during Main Phase preserving pose; playing onto an occupied slot sends previous card to Waiting Room.
- `WS-06`: Direct / Frontal / Side Attack Soul math — Direct adds +1 Soul & skips Counter/Battle; Side subtracts opposing Level (min 0) & skips Counter/Battle; Frontal runs full Trigger -> Counter -> Damage -> Battle.
- `WS-07`: All Climax Trigger Icons — `SOUL`, `SOUL+SOUL`, `COMEBACK`, `GATE`, `TREASURE`, `STANDBY`, `CHOICE`, `DRAW`, `POOL`, `RETURN`, `SHOT` resolve accurately and place triggered card in Stock (except `TREASURE` -> hand + optional blind stock).
- `WS-08`: Counter / Backup Step — defender plays Backup from hand during Frontal Attack Counter Step, pays Stock, adds Backup power until end of turn, winning Battle comparison.
- `WS-09`: Damage & Climax Cancel — revealing a Climax mid-damage cancels ALL damage and sends Resolution Zone to Waiting Room; `SHOT` triggers 1 burn on cancel; non-canceled damage goes to Clock.
- `WS-10`: Mid-Damage Refresh & Refresh Point Penalty — deck hitting 0 mid-reveal shuffles WR immediately without disturbing Resolution Zone, finishes remaining damage, then applies 1 uncancelable Refresh Point to Clock.
- `WS-11`: Level Up & Level 4 Loss — Clock reaching 7 prompts defender to choose 1 of `clock[0..6]` for Level Zone, sends other 6 to WR, keeps overflow (`clock[7+]`); 4th Level card immediately ends game.
- `WS-12`: Battle Step & Encore Step — lower power becomes `REVERSE`, tie reverses both; Encore Step allows Rule Encore (3 Stock) or Character Encore (discard 1 char) to return `REVERSE` char as `REST`, otherwise sends to WR.
- `WS-13`: End Phase — Climax leaves Climax Area to WR, temporary buffs expire, hand > 7 discards down to 7, turn passes.
- `WS-14`: Hidden-Info Leak Test — `view(state, oppSeat)` masks opponent hand, deck order, and refreshes UIDs when cards return from public zones to hidden zones.
- `WS-15`: Deterministic Replay & Autosave Round-Trip — `replayTrace` reproduces identical state hash; JSON snapshot round-trips cleanly.
- `WS-16`: Per-Card & Ability Verification — Brainstorm, CX Combos, Heal, Burn, Restand, Level Assist, Back-Stage Assist, Runners, Bombs, Stock Swap, and Events execute cleanly across all 12 decks.
