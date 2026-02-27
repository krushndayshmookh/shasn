# SHASN — Digital Board Game Build Brief

## Overview
Build a complete web-based version of the SHASN political strategy board game. Monorepo structure with React frontend and Node/Express + Socket.IO backend.

## Tech Stack
- **Monorepo** with npm workspaces (packages: `client`, `server`, `shared`)
- **Frontend:** React (Vite), React Router, CSS Modules or Tailwind CSS, Socket.IO client
- **Backend:** Node.js, Express, Socket.IO for real-time multiplayer
- **Shared:** Game logic, types, constants shared between client and server

## Game Mechanics (Faithful to SHASN board game)

### Board
- 9 zones on the game board, each with a voter capacity and majority threshold
- Some zones have "Volatile Areas" that trigger Headline Cards
- Players place voter pegs in zones to compete for majorities

### Turn Structure
1. **Draw Ideology Card** — player to the right reads a political dilemma with 2 answer choices
2. Each answer maps to an Ideologue: **Capitalist**, **Showstopper**, **Supremo**, or **Idealist**
3. Choosing an answer gives resources AND collects the card under that ideology
4. **Collect Resources** — 4 types: Campaign Funds, Media Attention, Public Trust, Street Clout
5. **Buy Voter Cards** — spend resource combos to buy voter cards (place 1, 2, or 3 voter pegs in a zone)
6. **Form Majorities** — reach the zone's majority threshold to lock in majority voters
7. **Gerrymandering** — on forming a majority, move one non-majority voter peg in/out of that zone or between adjacent zones
8. **Conspiracy Cards** — purchasable with resources, provide attacks/benefits, can interrupt
9. **Headline Cards** — triggered by volatile areas, global effects

### Ideologue Powers
As players collect ideology cards of one type, they unlock powers:
- **Capitalist** — economic/resource advantages
- **Showstopper** — media/visibility powers  
- **Supremo** — authoritarian/control powers
- **Idealist** — grassroots/people powers

### Win Condition
Game ends when all zones have formed majorities OR all voter slots are filled. Player with the most majority voters wins.

## Build Steps (in order)

### Step 1: Project Setup & Board Rendering
- Initialize monorepo with npm workspaces: `packages/client`, `packages/server`, `packages/shared`
- Set up Vite + React for client
- Set up Express for server
- Create the game board: 9 zones rendered as an interactive grid/map
- Each zone shows: name, voter slots, majority threshold, current voters
- Use CSS grid or SVG for the board layout
- Make it visually appealing with a political theme (dark with accent colors)

### Step 2: Player Turns & Zone Claiming
- Support 2-5 players with unique colors
- Implement turn rotation
- Players can click zones to place voter tokens
- Show whose turn it is, player info panels
- Basic game state management

### Step 3: Ideology Cards & Dilemma System
- Create a deck of 40+ ideology/dilemma cards as JSON data
- Each card: question text, 2 answer options, each mapped to an ideologue + resource reward
- UI: Card draw animation, dilemma display with choice buttons
- Track ideology cards collected per player per ideologue type
- Resource inventory display per player

### Step 4: Resource System & Voter Cards
- 4 resource types with icons: Campaign Funds (💰), Media Attention (📺), Public Trust (🤝), Street Clout (✊)
- Voter card shop: spend resources to buy voter cards of different strengths (1/2/3 pegs)
- Different voter cards cost different resource combinations
- Player resource panel with counts
- Purchase UI with affordable/unaffordable states

### Step 5: Zone Control & Majorities
- Multiple players can have voters in the same zone
- Majority threshold per zone — when a player reaches it, they "win" that zone
- Visual indicator for majority holder
- Majority voter count tracking for final scoring
- Gerrymandering mechanic after forming a majority

### Step 6: Headline Cards & Conspiracy Cards
- Headline card deck (15+ cards) with global effects
- Triggered when voters land on volatile areas
- Conspiracy card deck (20+ cards) — purchasable, some are interrupts
- Card effect resolution system
- Card hand display for each player

### Step 7: Win Condition & Scoring
- End game detection (all majorities formed OR all slots filled)
- Final score calculation (count majority voters only)
- Victory screen with rankings
- Game stats and recap

### Step 8: Online Multiplayer
- Socket.IO integration for real-time play
- Lobby system: create room, get code, join with code
- Server-authoritative game state (server validates all moves)
- Handle disconnection/reconnection
- Player ready system
- Chat in-game

### Step 9: AI Opponents
- AI player implementation for single-player/mixed games
- Easy AI: random valid moves
- Medium AI: prioritize zones near majority, save resources for powerful cards
- Hard AI: strategic resource management, blocking opponents, combo plays
- AI turn delay for natural feel

## Design Guidelines
- **Theme:** Dark political theme — deep navy/charcoal background, gold accents, red/blue political colors
- **Typography:** Bold, authoritative fonts
- **Cards:** Styled like campaign materials
- **Board:** Clean grid with clear zone boundaries, voter tokens as colored circles/pegs
- **Responsive:** Works on desktop and tablet
- **Animations:** Card draws, voter placement, majority celebrations

## File Structure
```
shasn/
├── package.json (workspaces root)
├── packages/
│   ├── shared/
│   │   ├── package.json
│   │   └── src/
│   │       ├── types.ts
│   │       ├── constants.ts
│   │       ├── gameLogic.ts
│   │       ├── cards/
│   │       │   ├── ideologyCards.json
│   │       │   ├── headlineCards.json
│   │       │   └── conspiracyCards.json
│   │       └── index.ts
│   ├── server/
│   │   ├── package.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── game/
│   │       │   ├── GameManager.ts
│   │       │   └── AIPlayer.ts
│   │       ├── socket/
│   │       │   └── handlers.ts
│   │       └── routes/
│   │           └── lobby.ts
│   └── client/
│       ├── package.json
│       ├── vite.config.ts
│       └── src/
│           ├── App.tsx
│           ├── main.tsx
│           ├── components/
│           │   ├── Board/
│           │   ├── Cards/
│           │   ├── Players/
│           │   ├── Lobby/
│           │   └── UI/
│           ├── hooks/
│           ├── context/
│           └── styles/
```

## Important Notes
- Use TypeScript throughout
- All game logic lives in `shared` so server can validate
- Client is a thin rendering layer — state comes from server
- Cards data is JSON in shared package
- Make the dilemma questions interesting and politically themed (fictional/generic, not real-world partisan)
- Include at least 40 ideology cards, 15 headline cards, 20 conspiracy cards
- The game should be PLAYABLE end-to-end when done
