# Weiss Forge — Core Weiß Schwarz Rules Specification (1:1 Comprehensive Rules)

## 1. Deck Construction (Neo-Standard)
- Exactly **50 cards**.
- Maximum **4 copies** of cards with the same card name.
- Maximum **8 Climax cards**.
- **Neo-Standard:** All 50 cards must share the same series title code (`series`).

## 2. Game Setup
- Shuffle both 50-card decks using deterministic seeded RNG.
- Determine first player (coin flip / seat 0 or 1).
- Each player draws **5 cards**.
- **Mulligan:** Starting with the first player, each player may choose any number of cards (0–5) from hand to put into Waiting Room, then draw that many cards.

## 3. Turn Structure
1. **Stand Phase:** All of the turn player's `REST` characters on stage become `STAND`. (`REVERSE` characters stay `REVERSE` if any remained.)
2. **Draw Phase:** Turn player draws 1 card from top of deck.
3. **Clock Phase:** Turn player may optionally choose 1 card from hand and place it on top of their Clock; if they do, they draw 2 cards. (Immediately triggers Level Up if Clock >= 7.)
4. **Main Phase:** Turn player may perform any number of the following in any order:
   - **Play Character from hand** to any of the 5 stage slots (if Level <= player Level [accounting for Early Play `-1`], Color requirement met for Level 1+, and Stock >= Cost). Paying Stock moves top `cost` cards of Stock to Waiting Room. Playing onto an occupied slot sends the previous character to Waiting Room (Overplay, requires confirmation in UI per Rule 33).
   - **Move / Swap Characters** freely between any of the 5 stage slots (preserving `STAND`/`REST`/`REVERSE` pose).
   - **Play Event from hand** (if Level, Color, and Stock requirements met; resolves then goes to Waiting Room or Memory).
   - **Activate `[ACT]` abilities** on stage characters (Brainstorm, buffs, utility).
5. **Climax Phase:** Turn player may optionally play **1 Climax card** from hand into their Climax Area (must satisfy Color requirement!). Fires Climax `[AUTO]` / `[CXCOMBO]` on-placement triggers.
6. **Attack Phase:**
   - **First Player Turn-1 Restriction:** On Turn 1 (first player's first turn), the turn player may declare **at most 1 attack**. On all subsequent turns, each `STAND` Center Stage character (slots 0, 1, 2) may attack once.
   - **Attack Declaration Step:** Choose a `STAND` Center Stage character -> set it to `REST`, choose attack type:
     - **Direct Attack** (opposing Center Stage slot is empty): attacker gains `+1 Soul` for this attack; skips Counter & Battle steps.
     - **Frontal Attack** (opposing Center Stage slot occupied): proceeds through Trigger -> Counter -> Damage -> Battle steps.
     - **Side Attack** (opposing Center Stage slot occupied, unless prevented): attacker loses Soul equal to opposing character's Level (min 0); skips Counter & Battle steps.
     - Fires `onAttack` `[AUTO]` & `[CXCOMBO]` abilities (including burn/search/salvage/buff).
   - **Trigger Step:** Turn player flips the top card of their deck into Resolution Zone:
     - Apply trigger icon(s):
       - `SOUL`: attacker gets `+1 Soul` until end of turn (applied per SOUL icon, so `SOUL+SOUL` = `+2 Soul`).
       - `COMEBACK` (Door): may choose 1 character in Waiting Room and return to hand.
       - `GATE` (Pants): may choose 1 Climax in Waiting Room and return to hand.
       - `TREASURE` (Gold Bar): return the triggered Climax to hand, then may put top card of deck into Stock.
       - `STANDBY`: may choose 1 character in Waiting Room with Level <= player Level + 1 and place it on any stage slot as `REST`.
       - `CHOICE`: may choose 1 character with a `SOUL` trigger icon in Waiting Room and either return to hand or put into Stock.
       - `DRAW` (Book): may draw 1 card.
       - `POOL` (Bag): may put top card of deck into Stock.
       - `RETURN` (Wind/Bounce): may choose 1 opponent character on stage and return it to opponent's hand.
       - `SHOT`: grants attacker "if damage dealt by this character is canceled during this turn, deal 1 damage to opponent".
     - Put the triggered card from Resolution Zone into Stock (unless `TREASURE` moved it to hand).
   - **Counter Step (Frontal Attack only):** Defending player may play **1** `[COUNTER]` Backup character (from hand, matching Level & Color & Stock cost -> grants defending character `+Backup Power` until end of turn) or `[COUNTER]` Event.
   - **Damage Step:** Attacker deals damage equal to effective Soul (if > 0):
     - Reveal cards one by one from top of defending player's deck into Resolution Zone.
     - **Climax Cancel:** If a Climax is revealed, stop immediately! Move all cards in Resolution Zone to defender's Waiting Room (0 damage taken). Fires `onDamageCancelled` triggers (e.g., `SHOT` burn 1).
     - **No Cancel:** After all `N` cards are revealed with no Climax, move all cards in Resolution Zone to defender's Clock.
     - **Check Refresh & Level Up** per Interrupt Rules below!
   - **Battle Step (Frontal Attack only):** Compare attacker effective Power vs defender effective Power:
     - Higher Power wins; lower Power character becomes `REVERSE`.
     - Equal Power -> both become `REVERSE`.
     - Fires `onReverseOpponent` / `onReversed` triggers (Bombs, Clock-kicks, etc.).
   - **Encore Step:** Starting with turn player, then non-turn player, each `REVERSE` character on stage is sent to Waiting Room — before/as it goes to WR, owner may pay **Rule Encore `[3 Stock]`** or card-specific **Character Encore** (e.g. discard 1 character) to return it to its same stage slot as `REST`!
7. **End Phase:**
   - Move Climax from Climax Area to Waiting Room.
   - Fire end-of-turn `[AUTO]` triggers.
   - Clear until-end-of-turn buffs.
   - **Hand Size Limit:** If turn player has > 7 cards in hand (or > 7 + handLimitMod), discard down to limit.
   - Pass turn to opponent.

## 4. Interrupt Rules (Check Timing)
- **Color Requirement:** Level 0 characters have NO color requirement. Level 1+ characters, Events, and Climaxes require at least 1 card of matching Color in the player's **Clock or Level Zone**.
- **Deck Refresh (Interrupt):** The instant a player's deck reaches **0 cards** (even mid-damage reveal or mid-Brainstorm!):
  1. Immediately shuffle all cards in that player's Waiting Room into a fresh Deck (cards currently in Resolution Zone stay in Resolution Zone!).
  2. Queue **1 Refresh Point**.
  3. As soon as the current damage/action finishes resolving, apply the Refresh Point: put the top card of that player's deck into their Clock (**cannot be canceled**!).
  4. If both Deck AND Waiting Room are empty when a card must be drawn/revealed, that player loses immediately.
- **Level Up (Interrupt):** Whenever a player has **7 or more cards in Clock**:
  1. The player chooses **1 card** among the **first 7 cards** of their Clock (`clock[0..6]`) to place into their **Level Zone**.
  2. The remaining 6 of those first 7 cards go to Waiting Room; any overflow cards (`clock[7+]`) remain in Clock.
  3. **Defeat Condition:** If a player reaches **4 cards in their Level Zone (Level 4)**, they immediately lose the game!
