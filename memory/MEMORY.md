# SHASN Project Memory

## Project Overview
Full-stack SHASN digital board game — political strategy game with 2-5 players.

## Architecture
- **Monorepo**: npm workspaces (`packages/shared`, `packages/server`, `packages/client`)
- **Shared**: TypeScript types, game logic, card data (JSON). Used as TS source directly (no pre-build needed for dev).
- **Server**: Express + Socket.IO, `tsx` for dev, tsc for prod. Port 3001.
- **Client**: React 18, Vite, Socket.IO client. Port 5173.

## Dev Commands
- `npm run dev` — start both server and client concurrently
- `npm run dev:server` — server only (tsx watch)
- `npm run dev:client` — client only (vite)
- `npm run build` — full production build (shared → server → client)

## Key Files
- `packages/shared/src/types.ts` — all TypeScript types
- `packages/shared/src/constants.ts` — zones (9), voter cards (13), colors, ideologue powers
- `packages/shared/src/gameLogic.ts` — all game state mutations
- `packages/shared/src/cards/ideologyCards.json` — 45 cards
- `packages/shared/src/cards/headlineCards.json` — 17 cards
- `packages/shared/src/cards/conspiracyCards.json` — 22 cards
- `packages/server/src/game/GameManager.ts` — room/lobby/game lifecycle
- `packages/server/src/game/AIPlayer.ts` — AI (easy/medium/hard)
- `packages/server/src/socket/handlers.ts` — all socket events
- `packages/client/src/context/GameContext.tsx` — all state + socket integration
- `packages/client/src/pages/GamePage.tsx` — main game layout
- `packages/client/src/components/Board/ZoneCard.tsx` — clickable zone with voter tokens

## Build Gotcha
If `npm run build` fails with JSX errors, stale `.js`/`.d.ts` files likely leaked into `src/` dirs.
Fix: `find packages/*/src -name "*.js" -delete && find packages/*/src -name "*.d.ts" -delete`

## Game Mechanics Summary
- 9 zones, each with voterSlots + majorityThreshold
- Turn: draw ideology card → choose A/B (gain resources) → buy voter/conspiracy cards → place voters → check majority → gerrymandering
- 4 resources: campaignFunds 💰, mediaAttention 📺, publicTrust 🤝, streetClout ✊
- 4 ideologues: capitalist, showstopper, supremo, idealist (unlock powers at 3/6/9/12 cards)
- Win: most zone majorities when all zones filled or all majorities formed
- Volatile zones trigger headline cards when voters placed
