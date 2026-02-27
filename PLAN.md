# SHASN — Rulebook Alignment Plan

## Summary of Gaps

After comparing the official SHASN rulebook against our current implementation, here are all the issues grouped by priority.

---

## 🔴 Critical (Core Mechanics Wrong)

### 1. Ideologue Power Thresholds Are Wrong
**Rulebook:** Levels are **4** and **6** cards (two tiers only). Passive: every 2 cards of a type = +1 matching resource per turn.
**Current:** Uses 3, 6, 9, 12 thresholds with invented powers.

**Fix:**
- Change `POWER_THRESHOLDS` to `[4, 6]`
- Rewrite all 8 powers to match the rulebook exactly:
  - **Capitalist L4 — Open Market:** Trade 1 resource with reserve for any 2 of choice
  - **Capitalist L6 — Land Grab:** Evict up to 2 voters from board (including majority voters). Evicted voters return to owner's hand and must be placed next turn or discarded.
  - **Showman L4 — Echo Chamber:** +1 bonus voter per Vote Bank Card influenced, up to 3 cards/turn
  - **Showman L6 — Targeted Marketing:** Spend 2 Media + 3 any resources to convert 2 opponent voters in same zone into yours (including majority voters)
  - **Supremo L4 — Donations:** Snatch up to 2 resources from other players (no trade, just take)
  - **Supremo L6 — Civil Disobedience:** Spend 1 resource to discard an opponent's voter (including majority), up to 2x per turn
  - **Idealist L4 — Blind Faith:** Discount the marked resource on Vote Bank Cards, up to 3 cards/turn
  - **Idealist L6 — Mass Mobilisation:** Gerrymander 2 voters per majority instead of 1
- Passive power: for every 2 ideology cards of one type → +1 corresponding resource at turn start (not just at thresholds 3 and 3)

### 2. Vote Bank Card System (HQ Mat) Is Missing
**Rulebook:** 60 Vote Bank Cards in a deck. 3 are always face-up on the HQ Mat. Each card has a specific resource cost and places 1, 2, or 3 voters. When bought, replaced from deck. Voters from one card can't be split across zones.
**Current:** Static list of 13 voter cards always available as a shop.

**Fix:**
- Create a deck of 60 Vote Bank Cards (JSON data) with varied costs
- Some cards should have a "marked resource" (for Idealist L4 discount)
- Track 3 open cards on the HQ Mat
- When a card is influenced, replace from deck
- Voters from a single card must go to ONE zone (already enforced)

### 3. Scoring Is Wrong
**Rulebook:** Score = total **majority voters** (flipped pegs). Each zone's majority = majorityThreshold points. Additional voters beyond threshold don't count.
**Current:** `majorityVoterCount` increments by 1 per zone majority (counting zones, not voters).

**Fix:**
- When a majority is formed, the score gained = the zone's `majorityThreshold` number (e.g., a zone needing 6/11 gives exactly 6 points)
- `majorityVoterCount` should accumulate the threshold value, not +1
- Final score = sum of all majority threshold values for controlled zones

### 4. Gerrymandering Is Per-Turn, Not Per-Formation
**Rulebook:** Every turn, a player can gerrymander **1 voter per majority they hold** (not just when a majority is first formed). With Idealist L6, it's 2 per majority.
**Current:** Gerrymandering only triggers once when a majority is formed, then never again.

**Fix:**
- At the start/during each turn, if a player holds any majorities, they can gerrymander
- 1 voter move per majority held (tracked per turn)
- Remove the "pendingGerrymander triggered on formation" logic
- Add gerrymandering as a phase/action available every turn
- Coalition majorities can NOT be gerrymandered

### 5. Resource Cap (12) Not Enforced
**Rulebook:** Players have a cap of 12 total resources. Before taking any actions, excess must be discarded.
**Current:** No cap enforcement anywhere.

**Fix:**
- After receiving resources from ideology card + passive powers, enforce the 12-cap
- Add a UI step where the player chooses which excess resources to discard
- Block further actions until cap is met

### 6. Starting Resources Are Wrong
**Rulebook:** Player 1 gets 1 resource of choice, Player 2 gets 2, Player 3 gets 3, Player 4 gets 4 (to offset first-player advantage).
**Current:** Everyone gets 2 of each (8 total).

**Fix:**
- Add a setup phase where each player picks their starting resources
- Or for simplicity, auto-distribute (P1: 1 random, P2: 2 random, etc.)
- Better UX: let players choose which resources they want

---

## 🟡 Important (Missing Mechanics)

### 7. Coalitions Are Missing
**Rulebook:** Two players can jointly form a majority by combining voters. They must exchange an ideology card (from their most-held type). Coalition zones can't be gerrymandered. Coalitions can be withdrawn at any time. Split ratio is negotiable.

**Fix:**
- Add coalition data structure: `coalitions: Record<zoneId, { players: [id, id], split: [number, number] }>`
- Add "Propose Coalition" and "Accept/Decline" socket events
- When formed: exchange ideology cards (auto-pick most held type)
- Coalition majorities: combined voters meet threshold, split points by negotiated ratio
- "Withdraw from Coalition" action (no cost, but exchanged cards aren't returned)
- Disable gerrymandering for coalition zones

### 8. Trading Is Missing
**Rulebook:** Players can trade resources 1-for-1 (equitable trades only). Can also trade Conspiracy Cards. No limit on trades per turn.

**Fix:**
- Add trade proposal UI: select resources/cards to offer and request
- Enforce 1-for-1 ratio
- Socket events: `propose_trade`, `accept_trade`, `decline_trade`
- Trading can happen during the active player's turn

### 9. Conspiracy Card Costs Are Wrong
**Rulebook:** Conspiracy Cards cost 4 or 5 of **any** resources (pay with any combination). The cost number is on the back of the card.
**Current:** Cards have specific resource type costs.

**Fix:**
- Change conspiracy card costs to a single number (4 or 5)
- Player pays with any combination totaling that amount
- Add cost selection UI

### 10. Conspiracy Card Timing Is Wrong
**Rulebook:** Can be played after an opponent's turn ends, before the next turn starts. Block! and Reverse! can interrupt during another player's turn.
**Current:** Only playable during your own turn.

**Fix:**
- Add an "between turns" window where players can play conspiracy cards
- Add interrupt capability for Block! and Reverse! cards
- Timer or "pass" button for the between-turns window

### 11. Volatile Zones: Voters Are Permanent
**Rulebook:** Voters placed in volatile spots are permanent — cannot be converted, discarded, moved, or gerrymandered, even by L6 powers.
**Current:** No permanence tracking.

**Fix:**
- Add `isVolatile: boolean` to VoterToken
- Mark voters placed in volatile spots
- Exempt them from all move/remove/convert/gerrymander operations
- Gerrymandering INTO a volatile spot is allowed (opponent's voter)

### 12. Headline Card Timing
**Rulebook:** Headlines are read at the END of the turn. The effect applies to the player whose voter is in the volatile zone.
**Current:** Applied immediately on placement.

**Fix:**
- Queue headline cards to resolve at end of turn
- Track which player's voter triggered it
- Apply effect to the triggering player's voter owner (could be opponent if gerrymandered in)

### 13. Turn Structure Is Too Rigid
**Rulebook:** After answering ideology card and enforcing resource cap, remaining actions can be taken in **any order**: buy voters, place voters, buy conspiracy, use conspiracy, trade, gerrymander, form/collapse coalitions.
**Current:** Strict linear phases: draw → resolve → buy → place → gerrymander.

**Fix:**
- After ideology resolution + resource cap enforcement, enter a single "action phase"
- Player can freely: buy voter cards, place bought voters, buy conspiracy cards, play conspiracy cards, trade, gerrymander, form/collapse coalitions
- Player clicks "End Turn" when done
- Certain actions still have dependencies (must buy a voter card before placing it)

---

## 🟢 UX Improvements

### 14. Ideology Card Modal Should Not Block the Screen
**User request:** The card popup covers the whole screen and prevents seeing the game state.

**Fix:**
- Change from full-screen modal overlay to a **side panel** or **slide-in drawer** on the right/left
- Or make it a floating card in the corner that's dismissible/collapsible
- The board and player panels should remain visible and interactive (for reading state, not for actions)
- Keep the nice card styling, just reposition it

### 15. End Game Clause
**Rulebook:** If all vote spots are filled (no majorities in some zones), final round begins from the player who cast the final vote. Remaining players get one last turn each.
**Current:** Only checks for all majorities formed.

**Fix:**
- Add "all slots filled" detection
- Trigger final round mode
- Track which player cast the final vote
- Give remaining players one turn each (no voter placement, but can use conspiracies, form coalitions, negotiate, gerrymander)

### 16. First Player Vote
**Rulebook:** All players vote to determine who goes first (can't vote for themselves).
**Current:** First player is the host/first joined.

**Fix:**
- Add a voting phase in lobby/pre-game
- Or keep it simple: random selection with a brief animation

---

## Implementation Order

1. **Fix Ideologue Powers** (thresholds + all 8 powers + passive) — foundational
2. **Fix Scoring** (majority voters, not zone count) — affects win condition
3. **Fix Vote Bank Card system** (HQ Mat with 3 open cards from deck) — core mechanic
4. **Fix Gerrymandering** (per-turn, per-majority, not per-formation) — core mechanic
5. **Fix Starting Resources** (staggered by player order)
6. **Add Resource Cap** (12, with discard UI)
7. **Fix Turn Structure** (free-form action phase after ideology)
8. **Fix Conspiracy Card costs** (flat 4 or 5 any-resource)
9. **Fix Volatile Zone permanence** + Headline timing
10. **Add Coalitions**
11. **Add Trading**
12. **Fix Conspiracy Card timing** (between-turns window)
13. **UX: Ideology card as side panel** (not full-screen modal)
14. **Add End Game Clause**
15. **Add First Player selection**
