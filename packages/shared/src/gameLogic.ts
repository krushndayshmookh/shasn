import type {
  GameState,
  Player,
  Zone,
  VoterToken,
  IdeologyCard,
  HeadlineCard,
  ConspiracyCard,
  VoterCard,
  Resources,
  GameAction,
  GamePhase,
  IdeologueCounts,
} from './types';
import { ZONES, VOTER_CARDS, GAME_CONFIG, POWER_THRESHOLDS } from './constants';
import ideologyCards from './cards/ideologyCards.json';
import headlineCards from './cards/headlineCards.json';
import conspiracyCards from './cards/conspiracyCards.json';

// ─── Shuffle ─────────────────────────────────────────────────────────────────

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ─── Resource Helpers ─────────────────────────────────────────────────────────

export function addResources(base: Resources, delta: Partial<Resources>): Resources {
  return {
    campaignFunds: Math.max(0, base.campaignFunds + (delta.campaignFunds ?? 0)),
    mediaAttention: Math.max(0, base.mediaAttention + (delta.mediaAttention ?? 0)),
    publicTrust: Math.max(0, base.publicTrust + (delta.publicTrust ?? 0)),
    streetClout: Math.max(0, base.streetClout + (delta.streetClout ?? 0)),
  };
}

export function canAfford(resources: Resources, cost: Partial<Resources>): boolean {
  return (
    resources.campaignFunds >= (cost.campaignFunds ?? 0) &&
    resources.mediaAttention >= (cost.mediaAttention ?? 0) &&
    resources.publicTrust >= (cost.publicTrust ?? 0) &&
    resources.streetClout >= (cost.streetClout ?? 0)
  );
}

export function subtractCost(resources: Resources, cost: Partial<Resources>): Resources {
  return {
    campaignFunds: resources.campaignFunds - (cost.campaignFunds ?? 0),
    mediaAttention: resources.mediaAttention - (cost.mediaAttention ?? 0),
    publicTrust: resources.publicTrust - (cost.publicTrust ?? 0),
    streetClout: resources.streetClout - (cost.streetClout ?? 0),
  };
}

export function totalResources(r: Resources): number {
  return r.campaignFunds + r.mediaAttention + r.publicTrust + r.streetClout;
}

// ─── Zone Helpers ─────────────────────────────────────────────────────────────

export function getZone(state: GameState, zoneId: string): Zone | undefined {
  return state.zones.find(z => z.id === zoneId);
}

export function getVotersInZone(state: GameState, zoneId: string): VoterToken[] {
  return state.voterTokens.filter(t => t.zoneId === zoneId);
}

export function getPlayerVotersInZone(state: GameState, playerId: string, zoneId: string): VoterToken[] {
  return state.voterTokens.filter(t => t.zoneId === zoneId && t.playerId === playerId);
}

export function countVotersInZone(state: GameState, zoneId: string): number {
  return state.voterTokens.filter(t => t.zoneId === zoneId).length;
}

export function countPlayerVotersInZone(state: GameState, playerId: string, zoneId: string): number {
  return state.voterTokens.filter(t => t.zoneId === zoneId && t.playerId === playerId).length;
}

export function getZoneLeader(state: GameState, zoneId: string): string | null {
  const zone = getZone(state, zoneId);
  if (!zone) return null;
  const counts: Record<string, number> = {};
  state.voterTokens.filter(t => t.zoneId === zoneId).forEach(t => {
    counts[t.playerId] = (counts[t.playerId] ?? 0) + 1;
  });
  let leader: string | null = null;
  let max = 0;
  for (const [pid, count] of Object.entries(counts)) {
    if (count > max) { max = count; leader = pid; }
    else if (count === max) { leader = null; } // tie
  }
  return leader;
}

// ─── Majority Check ───────────────────────────────────────────────────────────

export function checkMajority(state: GameState, zoneId: string): string | null {
  const zone = getZone(state, zoneId);
  if (!zone) return null;
  if (state.majorityHolders[zoneId]) return null; // already held
  const counts: Record<string, number> = {};
  state.voterTokens.filter(t => t.zoneId === zoneId).forEach(t => {
    counts[t.playerId] = (counts[t.playerId] ?? 0) + 1;
  });
  for (const [pid, count] of Object.entries(counts)) {
    if (count >= zone.majorityThreshold) return pid;
  }
  return null;
}

export function isZoneFull(state: GameState, zoneId: string): boolean {
  const zone = getZone(state, zoneId);
  if (!zone) return false;
  return countVotersInZone(state, zoneId) >= zone.voterSlots;
}

// ─── Win Condition ────────────────────────────────────────────────────────────

export function checkWinCondition(state: GameState): string | null {
  const allMajoritiesFormed = state.zones.every(z => state.majorityHolders[z.id]);
  const allSlotsFilled = state.zones.every(z => isZoneFull(state, z.id));
  if (allMajoritiesFormed || allSlotsFilled) {
    // Count majority voters
    const counts: Record<string, number> = {};
    for (const playerId of Object.values(state.majorityHolders)) {
      counts[playerId] = (counts[playerId] ?? 0) + 1;
    }
    let winner: string | null = null;
    let max = -1;
    for (const [pid, count] of Object.entries(counts)) {
      if (count > max) { max = count; winner = pid; }
    }
    return winner;
  }
  return null;
}

// ─── Ideologue Power Helpers ─────────────────────────────────────────────────

export function getUnlockedThresholds(count: number): number[] {
  return POWER_THRESHOLDS.filter(t => count >= t);
}

export function getNewlyUnlockedPower(oldCount: number, newCount: number): number | null {
  for (const t of POWER_THRESHOLDS) {
    if (oldCount < t && newCount >= t) return t;
  }
  return null;
}

// ─── Log Helper ──────────────────────────────────────────────────────────────

export function addLog(state: GameState, text: string, type: 'action' | 'event' | 'system' | 'majority' | 'win' = 'action'): GameState {
  return {
    ...state,
    log: [...state.log.slice(-99), { text, type, timestamp: Date.now() }],
  };
}

// ─── Unique ID ────────────────────────────────────────────────────────────────

let _idCounter = 0;
export function uid(): string {
  return `${Date.now()}_${++_idCounter}_${Math.random().toString(36).slice(2, 7)}`;
}

// ─── Initial State ────────────────────────────────────────────────────────────

export function createInitialGameState(gameId: string, players: Player[], hostId: string): GameState {
  const ideoDeck = shuffle(ideologyCards as IdeologyCard[]);
  const hlDeck = shuffle(headlineCards as HeadlineCard[]);
  const conDeck = shuffle(conspiracyCards as ConspiracyCard[]);

  // First 4 conspiracy cards go into the shop
  const shopCards = conDeck.slice(0, GAME_CONFIG.CONSPIRACY_SHOP_SIZE);
  const remainingConDeck = conDeck.slice(GAME_CONFIG.CONSPIRACY_SHOP_SIZE);

  const initialPlayers: Player[] = players.map(p => ({
    ...p,
    resources: { ...GAME_CONFIG.STARTING_RESOURCES },
    ideologueCounts: { capitalist: 0, showstopper: 0, supremo: 0, idealist: 0 },
    conspiracyHand: [],
    pendingVoterCards: [],
    majorityVoterCount: 0,
    powersUnlocked: {
      capitalist: [],
      showstopper: [],
      supremo: [],
      idealist: [],
    },
    activeEffects: [],
  }));

  return {
    id: gameId,
    phase: 'draw_ideology',
    players: initialPlayers,
    currentPlayerIndex: 0,
    zones: ZONES,
    voterTokens: [],
    ideologyDeck: ideoDeck,
    headlineDeck: hlDeck,
    conspiracyDeck: remainingConDeck,
    discardPile: [],
    currentIdeologyCard: null,
    currentHeadlineCard: null,
    availableConspiracyCards: shopCards,
    majorityHolders: {},
    frozenZones: [],
    pendingGerrymander: null,
    log: [{ text: 'Game started! Good luck, politicians.', type: 'system', timestamp: Date.now() }],
    chat: [],
    winner: null,
    turnNumber: 1,
    hostId,
    gerrymanderedThisTurn: false,
  };
}

// ─── Draw Ideology Card ───────────────────────────────────────────────────────

export function drawIdeologyCard(state: GameState): { state: GameState; card: IdeologyCard | null } {
  if (state.ideologyDeck.length === 0) {
    // Reshuffle discard
    if (state.discardPile.length === 0) return { state, card: null };
    const newDeck = shuffle(state.discardPile);
    state = { ...state, ideologyDeck: newDeck, discardPile: [] };
  }
  const [card, ...rest] = state.ideologyDeck;
  return {
    state: { ...state, ideologyDeck: rest, currentIdeologyCard: card, phase: 'resolve_ideology' },
    card,
  };
}

// ─── Resolve Ideology Choice ──────────────────────────────────────────────────

export function resolveIdeologyChoice(
  state: GameState,
  playerId: string,
  choice: 'A' | 'B'
): { state: GameState; error?: string } {
  const player = state.players.find(p => p.id === playerId);
  if (!player) return { state, error: 'Player not found' };
  if (state.phase !== 'resolve_ideology') return { state, error: 'Not in ideology phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };

  const card = state.currentIdeologyCard;
  if (!card) return { state, error: 'No ideology card drawn' };

  const chosen = choice === 'A' ? card.choiceA : card.choiceB;
  const ideologue = chosen.ideologue as keyof IdeologueCounts;
  const oldCount = player.ideologueCounts[ideologue];
  const newCount = oldCount + 1;

  // Apply double_resources effect if active
  let resources = chosen.resources;
  if (player.activeEffects.includes('double_resources')) {
    resources = {
      campaignFunds: (resources.campaignFunds ?? 0) * 2,
      mediaAttention: (resources.mediaAttention ?? 0) * 2,
      publicTrust: (resources.publicTrust ?? 0) * 2,
      streetClout: (resources.streetClout ?? 0) * 2,
    };
  }

  let newPlayer: Player = {
    ...player,
    resources: addResources(player.resources, resources),
    ideologueCounts: {
      ...player.ideologueCounts,
      [ideologue]: newCount,
    },
    activeEffects: player.activeEffects.filter(e => e !== 'double_resources'),
  };

  // Check for newly unlocked power
  const newlyUnlocked = getNewlyUnlockedPower(oldCount, newCount);
  if (newlyUnlocked) {
    newPlayer = {
      ...newPlayer,
      powersUnlocked: {
        ...newPlayer.powersUnlocked,
        [ideologue]: [...newPlayer.powersUnlocked[ideologue as keyof typeof newPlayer.powersUnlocked], newlyUnlocked],
      },
    };
  }

  // Showstopper power: gain +1 media at turn start (handled in advanceTurn)
  // Idealist power: gain +1 trust at turn start

  const updatedPlayers = state.players.map(p => p.id === playerId ? newPlayer : p);

  // Discard the ideology card
  let newState: GameState = {
    ...state,
    players: updatedPlayers,
    discardPile: [...state.discardPile, card],
    currentIdeologyCard: null,
    phase: 'buy_phase',
  };

  newState = addLog(
    newState,
    `${player.name} chose "${chosen.text.slice(0, 40)}..." gaining ${describeResources(resources)}.`,
    'action'
  );

  if (newlyUnlocked) {
    newState = addLog(newState, `${player.name} unlocked a new ${ideologue.toUpperCase()} power!`, 'event');
  }

  return { state: newState };
}

// ─── Buy Voter Card ───────────────────────────────────────────────────────────

export function buyVoterCard(
  state: GameState,
  playerId: string,
  cardId: string
): { state: GameState; error?: string } {
  if (state.phase !== 'buy_phase') return { state, error: 'Not in buy phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };

  const player = state.players.find(p => p.id === playerId)!;
  const card = VOTER_CARDS.find(c => c.id === cardId);
  if (!card) return { state, error: 'Unknown voter card' };

  // Apply capitalist discount
  let cost = { ...card.cost };
  if (card.pegs === 3 && player.ideologueCounts.capitalist >= 6) {
    cost = { ...cost, campaignFunds: Math.max(0, (cost.campaignFunds ?? 0) - 1) };
  }

  if (!canAfford(player.resources, cost)) return { state, error: 'Not enough resources' };

  const newPlayer: Player = {
    ...player,
    resources: subtractCost(player.resources, cost),
    pendingVoterCards: [...player.pendingVoterCards, { ...card, id: uid() }],
  };

  let newState = {
    ...state,
    players: state.players.map(p => p.id === playerId ? newPlayer : p),
  };

  newState = addLog(newState, `${player.name} bought ${card.name} (${card.pegs} peg${card.pegs > 1 ? 's' : ''}).`, 'action');
  return { state: newState };
}

// ─── Buy Conspiracy Card ──────────────────────────────────────────────────────

export function buyConspiracyCard(
  state: GameState,
  playerId: string,
  cardId: string
): { state: GameState; error?: string } {
  if (state.phase !== 'buy_phase') return { state, error: 'Not in buy phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };

  const player = state.players.find(p => p.id === playerId)!;
  const cardIndex = state.availableConspiracyCards.findIndex(c => c.id === cardId);
  if (cardIndex === -1) return { state, error: 'Card not in shop' };

  const card = state.availableConspiracyCards[cardIndex];
  if (!canAfford(player.resources, card.cost)) return { state, error: 'Not enough resources' };

  // Remove from shop, draw new one
  const newShop = state.availableConspiracyCards.filter((_, i) => i !== cardIndex);
  let newDeck = state.conspiracyDeck;
  if (newDeck.length > 0) {
    newShop.push(newDeck[0]);
    newDeck = newDeck.slice(1);
  }

  const newPlayer: Player = {
    ...player,
    resources: subtractCost(player.resources, card.cost),
    conspiracyHand: [...player.conspiracyHand, card],
  };

  let newState = {
    ...state,
    players: state.players.map(p => p.id === playerId ? newPlayer : p),
    availableConspiracyCards: newShop,
    conspiracyDeck: newDeck,
  };

  newState = addLog(newState, `${player.name} acquired a Conspiracy card: ${card.name}.`, 'action');
  return { state: newState };
}

// ─── End Buy Phase ────────────────────────────────────────────────────────────

export function endBuyPhase(
  state: GameState,
  playerId: string
): { state: GameState; error?: string } {
  if (state.phase !== 'buy_phase') return { state, error: 'Not in buy phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };

  const player = state.players.find(p => p.id === playerId)!;
  const hasPendingCards = player.pendingVoterCards.length > 0;

  // If player has voter cards to place, go to place_voters phase
  // Otherwise end turn
  if (hasPendingCards) {
    return { state: { ...state, phase: 'place_voters' } };
  }
  return advanceTurn(state);
}

// ─── Place Voter ──────────────────────────────────────────────────────────────

export function placeVoter(
  state: GameState,
  playerId: string,
  zoneId: string,
  voterCardId: string
): { state: GameState; error?: string } {
  if (state.phase !== 'place_voters') return { state, error: 'Not in placement phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };

  const player = state.players.find(p => p.id === playerId)!;
  const zone = getZone(state, zoneId);
  if (!zone) return { state, error: 'Zone not found' };
  if (state.frozenZones.includes(zoneId)) return { state, error: 'Zone is frozen this round' };
  if (state.majorityHolders[zoneId]) return { state, error: 'Majority already held in this zone' };

  const cardIndex = player.pendingVoterCards.findIndex(c => c.id === voterCardId);
  if (cardIndex === -1) return { state, error: 'Voter card not in hand' };

  const voterCard = player.pendingVoterCards[cardIndex];
  const currentCount = countVotersInZone(state, zoneId);
  const available = zone.voterSlots - currentCount;

  if (available < voterCard.pegs) return { state, error: `Not enough space. Zone has ${available} slot(s) left.` };

  // Place pegs
  const newTokens: VoterToken[] = [];
  for (let i = 0; i < voterCard.pegs; i++) {
    newTokens.push({ id: uid(), playerId, zoneId, isMajority: false });
  }

  // Showstopper power (9 cards): move 1 voter to adjacent zone after placement
  // This is handled client-side as optional UI

  const newPending = player.pendingVoterCards.filter((_, i) => i !== cardIndex);
  let newPlayer = { ...player, pendingVoterCards: newPending };

  // Idealist power (6): Local Leader and Street Team place +1 voter
  if (player.ideologueCounts.idealist >= 6) {
    const isBonus = voterCard.id.startsWith('vc_street_team') || voterCard.id.startsWith('vc_local_leader');
    if (isBonus && available > voterCard.pegs) {
      newTokens.push({ id: uid(), playerId, zoneId, isMajority: false });
    }
  }

  let newState: GameState = {
    ...state,
    voterTokens: [...state.voterTokens, ...newTokens],
    players: state.players.map(p => p.id === playerId ? newPlayer : p),
  };

  newState = addLog(newState, `${player.name} placed ${newTokens.length} voter(s) in ${zone.name}.`, 'action');

  // Check if volatile zone triggers headline
  if (zone.isVolatile && newState.headlineDeck.length > 0) {
    const [hlCard, ...restHl] = newState.headlineDeck;
    newState = {
      ...newState,
      headlineDeck: restHl,
      currentHeadlineCard: hlCard,
    };
    newState = addLog(newState, `BREAKING: "${hlCard.headline}"`, 'event');
    newState = applyHeadlineEffect(newState, hlCard);
  }

  // Check majority
  const majorityWinner = checkMajority(newState, zoneId);
  if (majorityWinner) {
    const winnerPlayer = newState.players.find(p => p.id === majorityWinner)!;
    // Mark majority tokens
    newState = {
      ...newState,
      voterTokens: newState.voterTokens.map(t =>
        t.zoneId === zoneId && t.playerId === majorityWinner ? { ...t, isMajority: true } : t
      ),
      majorityHolders: { ...newState.majorityHolders, [zoneId]: majorityWinner },
      players: newState.players.map(p =>
        p.id === majorityWinner
          ? { ...p, majorityVoterCount: p.majorityVoterCount + 1 }
          : p
      ),
    };
    newState = addLog(newState, `${winnerPlayer.name} has won the majority in ${zone.name}!`, 'majority');

    // Supremo power (6): move 2 voters instead of 1 on gerrymandering
    newState = { ...newState, pendingGerrymander: zoneId, phase: 'gerrymandering' };
  }

  // Check win condition
  const winner = checkWinCondition(newState);
  if (winner) {
    const winnerPlayer = newState.players.find(p => p.id === winner)!;
    newState = { ...newState, winner, phase: 'game_over' };
    newState = addLog(newState, `${winnerPlayer.name} WINS THE ELECTION!`, 'win');
    return { state: newState };
  }

  // If still in place_voters phase and has more cards, stay; otherwise advance
  if (newState.phase === 'place_voters') {
    const updatedPlayer = newState.players.find(p => p.id === playerId)!;
    if (updatedPlayer.pendingVoterCards.length === 0) {
      return advanceTurn(newState);
    }
  }

  return { state: newState };
}

// ─── End Place Phase ──────────────────────────────────────────────────────────

export function endPlacePhase(
  state: GameState,
  playerId: string
): { state: GameState; error?: string } {
  if (state.phase !== 'place_voters') return { state, error: 'Not in place phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };

  // Discard remaining pending voter cards (player chose not to use them)
  const newState = {
    ...state,
    players: state.players.map(p =>
      p.id === playerId ? { ...p, pendingVoterCards: [] } : p
    ),
  };
  return advanceTurn(newState);
}

// ─── Gerrymandering ───────────────────────────────────────────────────────────

export function performGerrymander(
  state: GameState,
  playerId: string,
  tokenId: string,
  toZoneId: string
): { state: GameState; error?: string } {
  if (state.phase !== 'gerrymandering') return { state, error: 'Not in gerrymandering phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };
  if (!state.pendingGerrymander) return { state, error: 'No gerrymandering pending' };

  const fromZoneId = state.pendingGerrymander;
  const token = state.voterTokens.find(t => t.id === tokenId);
  if (!token) return { state, error: 'Token not found' };
  if (token.isMajority) return { state, error: 'Cannot move majority tokens' };

  const fromZone = getZone(state, fromZoneId);
  const toZone = getZone(state, toZoneId);
  if (!fromZone || !toZone) return { state, error: 'Invalid zone' };

  // Token must be in the majority zone or adjacent, and destination must be adjacent to it or the same zone
  const validSources = [fromZoneId, ...fromZone.adjacentZones];
  const validTargets = [fromZoneId, ...fromZone.adjacentZones];

  if (!validSources.includes(token.zoneId)) return { state, error: 'Token not in valid source zone' };
  if (!validTargets.includes(toZoneId)) return { state, error: 'Target zone not adjacent to majority zone' };
  if (toZoneId === token.zoneId) return { state, error: 'Token is already in that zone' };
  if (state.majorityHolders[toZoneId]) return { state, error: 'Cannot move into a zone with a majority' };

  // Check space
  if (isZoneFull(state, toZoneId)) return { state, error: 'Target zone is full' };

  const newTokens = state.voterTokens.map(t =>
    t.id === tokenId ? { ...t, zoneId: toZoneId } : t
  );

  const player = state.players.find(p => p.id === playerId)!;
  let newState: GameState = {
    ...state,
    voterTokens: newTokens,
    pendingGerrymander: null,
    gerrymanderedThisTurn: true,
  };

  newState = addLog(newState, `${player.name} gerrymandered a voter from ${fromZone.name} to ${toZone.name}.`, 'action');

  // Check new majority in destination
  const newMajority = checkMajority(newState, toZoneId);
  if (newMajority) {
    const winnerPlayer = newState.players.find(p => p.id === newMajority)!;
    newState = {
      ...newState,
      voterTokens: newState.voterTokens.map(t =>
        t.zoneId === toZoneId && t.playerId === newMajority ? { ...t, isMajority: true } : t
      ),
      majorityHolders: { ...newState.majorityHolders, [toZoneId]: newMajority },
      players: newState.players.map(p =>
        p.id === newMajority ? { ...p, majorityVoterCount: p.majorityVoterCount + 1 } : p
      ),
    };
    newState = addLog(newState, `${winnerPlayer.name} formed another majority in ${toZone.name}!`, 'majority');
  }

  // Check win
  const winner = checkWinCondition(newState);
  if (winner) {
    const winnerPlayer = newState.players.find(p => p.id === winner)!;
    newState = { ...newState, winner, phase: 'game_over' };
    newState = addLog(newState, `${winnerPlayer.name} WINS THE ELECTION!`, 'win');
    return { state: newState };
  }

  // Continue to voter placement or advance turn
  const currentPlayer = newState.players[newState.currentPlayerIndex];
  if (currentPlayer.pendingVoterCards.length > 0) {
    return { state: { ...newState, phase: 'place_voters' } };
  }
  return advanceTurn(newState);
}

// ─── Play Conspiracy Card ─────────────────────────────────────────────────────

export function playConspiracyCard(
  state: GameState,
  playerId: string,
  cardId: string,
  targetPlayerId?: string,
  targetZoneId?: string
): { state: GameState; error?: string } {
  const player = state.players.find(p => p.id === playerId);
  if (!player) return { state, error: 'Player not found' };

  const cardIndex = player.conspiracyHand.findIndex(c => c.id === cardId);
  if (cardIndex === -1) return { state, error: 'Card not in hand' };

  const card = player.conspiracyHand[cardIndex];

  // Remove card from hand
  const newPlayer = {
    ...player,
    conspiracyHand: player.conspiracyHand.filter((_, i) => i !== cardIndex),
  };
  let newState: GameState = {
    ...state,
    players: state.players.map(p => p.id === playerId ? newPlayer : p),
  };

  newState = addLog(newState, `${player.name} plays conspiracy: ${card.name}!`, 'event');
  newState = applyConspiracyEffect(newState, card, playerId, targetPlayerId, targetZoneId);

  return { state: newState };
}

// ─── Apply Conspiracy Effect ──────────────────────────────────────────────────

function applyConspiracyEffect(
  state: GameState,
  card: ConspiracyCard,
  playerId: string,
  targetPlayerId?: string,
  targetZoneId?: string
): GameState {
  const player = state.players.find(p => p.id === playerId)!;

  switch (card.effectType) {
    case 'steal_resource': {
      const { resource, amount, fromTarget, toSelf, bonus } = card.effectData as {
        resource: keyof Resources;
        amount: number;
        fromTarget: boolean;
        toSelf: boolean;
        bonus?: Partial<Resources>;
      };
      let newState = state;
      if (fromTarget && targetPlayerId) {
        const target = state.players.find(p => p.id === targetPlayerId);
        if (target) {
          const stolen = Math.min(amount, target.resources[resource]);
          newState = {
            ...newState,
            players: newState.players.map(p => {
              if (p.id === targetPlayerId) return { ...p, resources: { ...p.resources, [resource]: p.resources[resource] - stolen } };
              if (toSelf && p.id === playerId) return { ...p, resources: { ...p.resources, [resource]: p.resources[resource] + stolen } };
              return p;
            }),
          };
        }
      } else if (!fromTarget && toSelf) {
        newState = {
          ...newState,
          players: newState.players.map(p => {
            if (p.id === playerId) {
              let r = { ...p.resources, [resource]: p.resources[resource] + amount };
              if (bonus) r = addResources(r, bonus);
              return { ...p, resources: r };
            }
            return p;
          }),
        };
      } else if (fromTarget && !toSelf && targetPlayerId) {
        // drain from target
        const target = state.players.find(p => p.id === targetPlayerId);
        if (target) {
          const drain = Math.min(amount, target.resources[resource]);
          newState = {
            ...newState,
            players: newState.players.map(p =>
              p.id === targetPlayerId ? { ...p, resources: { ...p.resources, [resource]: p.resources[resource] - drain } } : p
            ),
          };
        }
      }
      return newState;
    }

    case 'remove_voter': {
      if (targetZoneId) {
        const zoneTokens = state.voterTokens.filter(t => t.zoneId === targetZoneId && !t.isMajority);
        if (zoneTokens.length > 0) {
          // Remove one (prefer opponent's)
          const opponentToken = zoneTokens.find(t => t.playerId !== playerId);
          const tokenToRemove = opponentToken ?? zoneTokens[0];
          return { ...state, voterTokens: state.voterTokens.filter(t => t.id !== tokenToRemove.id) };
        }
      }
      return state;
    }

    case 'add_voter_self': {
      const count = (card.effectData as { count: number }).count;
      if (!targetZoneId) return state;
      const zone = getZone(state, targetZoneId);
      if (!zone || isZoneFull(state, targetZoneId) || state.majorityHolders[targetZoneId]) return state;
      const newTokens: VoterToken[] = [];
      const space = zone.voterSlots - countVotersInZone(state, targetZoneId);
      for (let i = 0; i < Math.min(count, space); i++) {
        newTokens.push({ id: uid(), playerId, zoneId: targetZoneId, isMajority: false });
      }
      let newState = { ...state, voterTokens: [...state.voterTokens, ...newTokens] };
      // Check majority
      const maj = checkMajority(newState, targetZoneId);
      if (maj) {
        const majPlayer = newState.players.find(p => p.id === maj)!;
        newState = {
          ...newState,
          voterTokens: newState.voterTokens.map(t =>
            t.zoneId === targetZoneId && t.playerId === maj ? { ...t, isMajority: true } : t
          ),
          majorityHolders: { ...newState.majorityHolders, [targetZoneId]: maj },
          players: newState.players.map(p =>
            p.id === maj ? { ...p, majorityVoterCount: p.majorityVoterCount + 1 } : p
          ),
        };
        newState = addLog(newState, `${majPlayer.name} formed a majority in ${zone.name}!`, 'majority');
      }
      return newState;
    }

    case 'block_zone': {
      if (!targetZoneId) return state;
      return { ...state, frozenZones: [...state.frozenZones, targetZoneId] };
    }

    case 'double_next_resources': {
      return {
        ...state,
        players: state.players.map(p =>
          p.id === playerId ? { ...p, activeEffects: [...p.activeEffects, 'double_resources'] } : p
        ),
      };
    }

    case 'extra_turn': {
      return {
        ...state,
        players: state.players.map(p =>
          p.id === playerId ? { ...p, activeEffects: [...p.activeEffects, 'extra_turn'] } : p
        ),
      };
    }

    case 'nullify_majority': {
      if ((card.effectData as { negateConspiracy?: boolean }).negateConspiracy) {
        return state; // handled at a higher level
      }
      // Nullify the most recent majority
      const entries = Object.entries(state.majorityHolders);
      if (entries.length === 0) return state;
      const [lastZoneId] = entries[entries.length - 1];
      const removedPlayerId = state.majorityHolders[lastZoneId];
      const newHolders = { ...state.majorityHolders };
      delete newHolders[lastZoneId];
      // Un-mark majority tokens
      return {
        ...state,
        majorityHolders: newHolders,
        voterTokens: state.voterTokens.map(t =>
          t.zoneId === lastZoneId ? { ...t, isMajority: false } : t
        ),
        players: state.players.map(p =>
          p.id === removedPlayerId ? { ...p, majorityVoterCount: Math.max(0, p.majorityVoterCount - 1) } : p
        ),
      };
    }

    case 'resource_drain_all': {
      const { resource, amount, selfGain } = card.effectData as {
        resource: keyof Resources;
        amount: number;
        selfGain?: Partial<Resources>;
      };
      return {
        ...state,
        players: state.players.map(p => {
          let newRes = { ...p.resources, [resource]: Math.max(0, p.resources[resource] - amount) };
          if (selfGain && p.id === playerId) newRes = addResources(newRes, selfGain);
          return { ...p, resources: newRes };
        }),
      };
    }

    case 'move_voter': {
      if (!targetZoneId) return state;
      const { ownOnly, adjacentOnly } = card.effectData as { ownOnly: boolean; adjacentOnly: boolean };

      // Find a valid token
      const candidates = state.voterTokens.filter(t => {
        if (t.isMajority) return false;
        if (ownOnly && t.playerId !== playerId) return false;
        if (adjacentOnly) {
          const fromZone = getZone(state, t.zoneId);
          if (!fromZone?.adjacentZones.includes(targetZoneId)) return false;
        }
        return true;
      });

      if (candidates.length === 0) return state;

      // For simplicity, move the first matching candidate
      // In real play, the client would let the player choose
      const tokenToMove = candidates[0];
      if (isZoneFull(state, targetZoneId)) return state;

      return {
        ...state,
        voterTokens: state.voterTokens.map(t =>
          t.id === tokenToMove.id ? { ...t, zoneId: targetZoneId } : t
        ),
      };
    }

    case 'copy_ideology':
    case 'peek_deck':
      // These have more complex resolution; return state unchanged for now
      return state;

    default:
      return state;
  }
}

// ─── Apply Headline Effect ────────────────────────────────────────────────────

export function applyHeadlineEffect(state: GameState, card: HeadlineCard): GameState {
  switch (card.effectType) {
    case 'resource_all_gain': {
      const { resource, amount } = card.effectData as { resource: keyof Resources; amount: number };
      return {
        ...state,
        players: state.players.map(p => ({
          ...p,
          resources: { ...p.resources, [resource]: p.resources[resource] + amount },
        })),
      };
    }

    case 'resource_all_lose': {
      const { resource, amount } = card.effectData as { resource: keyof Resources; amount: number };
      return {
        ...state,
        players: state.players.map(p => ({
          ...p,
          resources: { ...p.resources, [resource]: Math.max(0, p.resources[resource] - amount) },
        })),
      };
    }

    case 'resource_leader_gain': {
      const { resource, amount, leaderResource } = card.effectData as {
        resource: keyof Resources;
        amount: number;
        leaderResource: keyof Resources;
      };
      let leaderId: string | null = null;
      let leadMax = -1;
      for (const p of state.players) {
        if (p.resources[leaderResource] > leadMax) {
          leadMax = p.resources[leaderResource];
          leaderId = p.id;
        }
      }
      if (!leaderId) return state;
      return {
        ...state,
        players: state.players.map(p =>
          p.id === leaderId ? { ...p, resources: { ...p.resources, [resource]: p.resources[resource] + amount } } : p
        ),
      };
    }

    case 'resource_last_gain': {
      const { amount } = card.effectData as { amount: number };
      let lastId: string | null = null;
      let lastMin = Infinity;
      for (const p of state.players) {
        if (p.majorityVoterCount < lastMin) {
          lastMin = p.majorityVoterCount;
          lastId = p.id;
        }
      }
      if (!lastId) return state;
      // Give them 2 of a useful resource (campaignFunds)
      return {
        ...state,
        players: state.players.map(p =>
          p.id === lastId ? { ...p, resources: { ...p.resources, campaignFunds: p.resources.campaignFunds + amount } } : p
        ),
      };
    }

    case 'voter_remove_zone': {
      const { zoneId, count } = card.effectData as { zoneId: string; count: number };
      const removable = state.voterTokens.filter(t => t.zoneId === zoneId && !t.isMajority);
      const toRemove = shuffle(removable).slice(0, count);
      return {
        ...state,
        voterTokens: state.voterTokens.filter(t => !toRemove.find(r => r.id === t.id)),
      };
    }

    case 'zone_freeze': {
      const { zoneId } = card.effectData as { zoneId: string };
      if (state.frozenZones.includes(zoneId)) return state;
      return { ...state, frozenZones: [...state.frozenZones, zoneId] };
    }

    case 'conspiracy_free': {
      // Each player gets a free conspiracy card
      let newState = state;
      const newDeck = [...state.conspiracyDeck];
      newState = {
        ...newState,
        players: newState.players.map(p => {
          if (newDeck.length === 0) return p;
          const card = newDeck.shift()!;
          return { ...p, conspiracyHand: [...p.conspiracyHand, card] };
        }),
        conspiracyDeck: newDeck,
      };
      return newState;
    }

    case 'majority_bonus': {
      const { zoneId, gains } = card.effectData as { zoneId: string; gains: Partial<Resources> };
      const holder = state.majorityHolders[zoneId];
      const leader = holder ?? getZoneLeader(state, zoneId);
      if (!leader) return state;
      return {
        ...state,
        players: state.players.map(p =>
          p.id === leader ? { ...p, resources: addResources(p.resources, gains) } : p
        ),
      };
    }

    default:
      return state;
  }
}

// ─── Advance Turn ─────────────────────────────────────────────────────────────

export function advanceTurn(state: GameState): { state: GameState; error?: string } {
  const currentPlayer = state.players[state.currentPlayerIndex];

  // Handle extra_turn effect
  if (currentPlayer.activeEffects.includes('extra_turn')) {
    const newPlayer = {
      ...currentPlayer,
      activeEffects: currentPlayer.activeEffects.filter(e => e !== 'extra_turn'),
    };
    const newState: GameState = {
      ...state,
      players: state.players.map(p => p.id === currentPlayer.id ? newPlayer : p),
      phase: 'draw_ideology',
      currentIdeologyCard: null,
      pendingGerrymander: null,
      frozenZones: [],
      gerrymanderedThisTurn: false,
    };
    return { state: addLog(newState, `${currentPlayer.name} takes an extra turn!`, 'event') };
  }

  // Find next human/connected player
  let nextIndex = (state.currentPlayerIndex + 1) % state.players.length;
  let attempts = 0;
  while (!state.players[nextIndex].isConnected && !state.players[nextIndex].isAI && attempts < state.players.length) {
    nextIndex = (nextIndex + 1) % state.players.length;
    attempts++;
  }

  const nextPlayer = state.players[nextIndex];

  // Apply turn-start powers
  let nextPlayerUpdated = { ...nextPlayer };

  // Showstopper (3): +1 mediaAttention at turn start
  if (nextPlayerUpdated.ideologueCounts.showstopper >= 3) {
    nextPlayerUpdated = {
      ...nextPlayerUpdated,
      resources: { ...nextPlayerUpdated.resources, mediaAttention: nextPlayerUpdated.resources.mediaAttention + 1 },
    };
  }

  // Idealist (3): +1 publicTrust at turn start
  if (nextPlayerUpdated.ideologueCounts.idealist >= 3) {
    nextPlayerUpdated = {
      ...nextPlayerUpdated,
      resources: { ...nextPlayerUpdated.resources, publicTrust: nextPlayerUpdated.resources.publicTrust + 1 },
    };
  }

  const newTurnNumber = nextIndex <= state.currentPlayerIndex ? state.turnNumber + 1 : state.turnNumber;

  let newState: GameState = {
    ...state,
    currentPlayerIndex: nextIndex,
    players: state.players.map(p => p.id === nextPlayer.id ? nextPlayerUpdated : p),
    phase: 'draw_ideology',
    currentIdeologyCard: null,
    currentHeadlineCard: null,
    pendingGerrymander: null,
    frozenZones: [],
    gerrymanderedThisTurn: false,
    turnNumber: newTurnNumber,
  };

  newState = addLog(newState, `It's now ${nextPlayerUpdated.name}'s turn.`, 'system');
  return { state: newState };
}

// ─── Apply Action ─────────────────────────────────────────────────────────────

export function applyAction(state: GameState, action: GameAction): { state: GameState; error?: string } {
  switch (action.type) {
    case 'CHOOSE_IDEOLOGY':
      return resolveIdeologyChoice(state, action.playerId, action.choice);
    case 'BUY_VOTER_CARD':
      return buyVoterCard(state, action.playerId, action.cardId);
    case 'BUY_CONSPIRACY_CARD':
      return buyConspiracyCard(state, action.playerId, action.cardId);
    case 'PLACE_VOTER':
      return placeVoter(state, action.playerId, action.zoneId, action.voterCardId);
    case 'PLAY_CONSPIRACY':
      return playConspiracyCard(state, action.playerId, action.cardId, action.targetPlayerId, action.targetZoneId);
    case 'GERRYMANDER':
      return performGerrymander(state, action.playerId, action.tokenId, action.toZoneId);
    case 'END_BUY_PHASE':
      return endBuyPhase(state, action.playerId);
    case 'END_PLACE_PHASE':
      return endPlacePhase(state, action.playerId);
    default:
      return { state, error: 'Unknown action' };
  }
}

// ─── Scoring ──────────────────────────────────────────────────────────────────

export function getFinalScores(state: GameState): { playerId: string; name: string; score: number; color: string }[] {
  return state.players
    .map(p => ({
      playerId: p.id,
      name: p.name,
      score: p.majorityVoterCount,
      color: p.color,
    }))
    .sort((a, b) => b.score - a.score);
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function describeResources(r: Partial<Resources>): string {
  const parts: string[] = [];
  if (r.campaignFunds) parts.push(`${r.campaignFunds}💰`);
  if (r.mediaAttention) parts.push(`${r.mediaAttention}📺`);
  if (r.publicTrust) parts.push(`${r.publicTrust}🤝`);
  if (r.streetClout) parts.push(`${r.streetClout}✊`);
  return parts.join(' ') || 'nothing';
}
