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
  ResourceType,
  GameAction,
  GamePhase,
  IdeologueCounts,
  IdeologueType,
  Coalition,
  PendingTrade,
} from './types';
import { ZONES, GAME_CONFIG, POWER_THRESHOLDS, IDEOLOGUE_PASSIVE_RESOURCE } from './constants';
import ideologyCards from './cards/ideologyCards.json';
import headlineCards from './cards/headlineCards.json';
import conspiracyCards from './cards/conspiracyCards.json';
import voteBankCards from './cards/voteBankCards.json';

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

/** Check whether player can afford a flat "any resources" cost (4 or 5) */
export function canAffordAnyCost(resources: Resources, amount: number): boolean {
  return totalResources(resources) >= amount;
}

/** Enforce resource cap: clamp each resource so total <= RESOURCE_CAP */
export function capResources(r: Resources): Resources {
  const total = totalResources(r);
  if (total <= GAME_CONFIG.RESOURCE_CAP) return r;
  // Remove excess, proportionally from the highest resource
  let excess = total - GAME_CONFIG.RESOURCE_CAP;
  const capped = { ...r };
  const keys: (keyof Resources)[] = ['campaignFunds', 'mediaAttention', 'publicTrust', 'streetClout'];
  // Sort descending by amount, trim excess
  keys.sort((a, b) => capped[b] - capped[a]);
  for (const k of keys) {
    if (excess <= 0) break;
    const take = Math.min(capped[k], excess);
    capped[k] -= take;
    excess -= take;
  }
  return capped;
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
  const counts: Record<string, number> = {};
  state.voterTokens.filter(t => t.zoneId === zoneId).forEach(t => {
    counts[t.playerId] = (counts[t.playerId] ?? 0) + 1;
  });
  let leader: string | null = null;
  let max = 0;
  for (const [pid, count] of Object.entries(counts)) {
    if (count > max) { max = count; leader = pid; }
    else if (count === max) { leader = null; }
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
  // Check coalition majority
  for (const coalition of state.coalitions) {
    if (coalition.zoneId !== zoneId || coalition.status !== 'active') continue;
    const [p1, p2] = coalition.players;
    const combined = (counts[p1] ?? 0) + (counts[p2] ?? 0);
    if (combined >= zone.majorityThreshold) return `coalition:${coalition.id}`;
  }
  return null;
}

export function isZoneFull(state: GameState, zoneId: string): boolean {
  const zone = getZone(state, zoneId);
  if (!zone) return false;
  return countVotersInZone(state, zoneId) >= zone.voterSlots;
}

export function allSlotsFilled(state: GameState): boolean {
  return state.zones.every(z => isZoneFull(state, z.id));
}

// ─── Win Condition ────────────────────────────────────────────────────────────

/** Score = sum of majorityThreshold values for zones controlled */
export function calculateScore(state: GameState, playerId: string): number {
  let score = 0;
  for (const [zoneId, holder] of Object.entries(state.majorityHolders)) {
    const zone = getZone(state, zoneId);
    if (!zone) continue;
    if (holder === playerId) {
      score += zone.majorityThreshold;
    } else if (holder.startsWith('coalition:')) {
      const coalitionId = holder.replace('coalition:', '');
      const coalition = state.coalitions.find(c => c.id === coalitionId);
      if (coalition && coalition.players.includes(playerId)) {
        const idx = coalition.players.indexOf(playerId);
        score += coalition.split[idx as 0 | 1];
      }
    }
  }
  return score;
}

export function checkWinCondition(state: GameState): string | null {
  const allMajoritiesFormed = state.zones.every(z => state.majorityHolders[z.id]);
  const allFilled = allSlotsFilled(state);

  if (!allMajoritiesFormed && !allFilled) return null;

  // Find winner by highest score
  let winner: string | null = null;
  let maxScore = -1;
  for (const player of state.players) {
    const score = calculateScore(state, player.id);
    if (score > maxScore) {
      maxScore = score;
      winner = player.id;
    }
  }
  return winner;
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

/** Calculate passive resource bonus at turn start: floor(count/2) per ideologue */
export function calcPassiveBonus(player: Player): Partial<Resources> {
  const bonus: Partial<Resources> = {};
  for (const [ideologue, resKey] of Object.entries(IDEOLOGUE_PASSIVE_RESOURCE)) {
    const count = player.ideologueCounts[ideologue as keyof IdeologueCounts];
    const amount = Math.floor(count / 2);
    if (amount > 0) {
      bonus[resKey as ResourceType] = (bonus[resKey as ResourceType] ?? 0) + amount;
    }
  }
  return bonus;
}

/** How many gerrymanders can a player do this turn? */
export function calcGerrymandersAvailable(state: GameState, player: Player): number {
  let majorities = 0;
  for (const [zoneId, holder] of Object.entries(state.majorityHolders)) {
    if (holder === player.id) majorities++;
    else if (holder.startsWith('coalition:')) {
      const coalitionId = holder.replace('coalition:', '');
      const coalition = state.coalitions.find(c => c.id === coalitionId);
      // Coalition zones cannot be gerrymandered
      if (coalition) continue;
    }
  }
  // Idealist L6: 2 voters per majority instead of 1
  const multiplier = player.ideologueCounts.idealist >= 6 ? 2 : 1;
  return majorities * multiplier;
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

// ─── Apply Majority ───────────────────────────────────────────────────────────

function applyMajority(state: GameState, zoneId: string, winnerId: string): GameState {
  const zone = getZone(state, zoneId)!;
  const isCoalition = winnerId.startsWith('coalition:');

  let updatedState = {
    ...state,
    voterTokens: state.voterTokens.map(t =>
      t.zoneId === zoneId ? { ...t, isMajority: true } : t
    ),
    majorityHolders: { ...state.majorityHolders, [zoneId]: winnerId },
  };

  if (!isCoalition) {
    // Update score: add the zone's majorityThreshold
    updatedState = {
      ...updatedState,
      players: updatedState.players.map(p =>
        p.id === winnerId
          ? { ...p, majorityVoterCount: p.majorityVoterCount + zone.majorityThreshold }
          : p
      ),
    };
    const winnerPlayer = updatedState.players.find(p => p.id === winnerId)!;
    updatedState = addLog(updatedState, `${winnerPlayer.name} won the majority in ${zone.name}! (+${zone.majorityThreshold} pts)`, 'majority');
  } else {
    const coalitionId = winnerId.replace('coalition:', '');
    const coalition = state.coalitions.find(c => c.id === coalitionId)!;
    const [p1id, p2id] = coalition.players;
    const [pts1, pts2] = coalition.split;
    const p1 = updatedState.players.find(p => p.id === p1id)!;
    const p2 = updatedState.players.find(p => p.id === p2id)!;
    updatedState = {
      ...updatedState,
      players: updatedState.players.map(p => {
        if (p.id === p1id) return { ...p, majorityVoterCount: p.majorityVoterCount + pts1 };
        if (p.id === p2id) return { ...p, majorityVoterCount: p.majorityVoterCount + pts2 };
        return p;
      }),
    };
    updatedState = addLog(updatedState, `Coalition (${p1.name} + ${p2.name}) won majority in ${zone.name}! (${pts1}/${pts2} pts split)`, 'majority');
  }

  return updatedState;
}

// ─── Initial State ────────────────────────────────────────────────────────────

export function createInitialGameState(gameId: string, players: Player[], hostId: string): GameState {
  const ideoDeck = shuffle(ideologyCards as IdeologyCard[]);
  const hlDeck = shuffle(headlineCards as HeadlineCard[]);
  const conDeck = shuffle(conspiracyCards as ConspiracyCard[]);
  const vbDeck = shuffle(voteBankCards as VoterCard[]);

  // First 4 conspiracy cards go into the shop
  const shopCards = conDeck.slice(0, GAME_CONFIG.CONSPIRACY_SHOP_SIZE);
  const remainingConDeck = conDeck.slice(GAME_CONFIG.CONSPIRACY_SHOP_SIZE);

  // First 3 vote bank cards go to HQ Mat
  const hqMat = vbDeck.slice(0, GAME_CONFIG.HQ_MAT_SIZE);
  const remainingVbDeck = vbDeck.slice(GAME_CONFIG.HQ_MAT_SIZE);

  // Randomly select first player
  const firstPlayerIndex = Math.floor(Math.random() * players.length);

  // Staggered starting resources: P(n) at index n gets n+1 starting picks
  // For simplicity, auto-assign random resources based on player position
  // (The choose_starting_resources phase lets players pick interactively)
  const initialPlayers: Player[] = players.map((p, i) => ({
    ...p,
    resources: { campaignFunds: 0, mediaAttention: 0, publicTrust: 0, streetClout: 0 },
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
    startingResourcesRemaining: i + 1, // P1: 1 pick, P2: 2, P3: 3, P4: 4
  }));

  // Order players so that firstPlayerIndex is index 0 in turn order
  // We reorder players to start from the randomly selected first player
  const reorderedPlayers = [
    ...initialPlayers.slice(firstPlayerIndex),
    ...initialPlayers.slice(0, firstPlayerIndex),
  ];

  return {
    id: gameId,
    phase: 'choose_starting_resources',
    players: reorderedPlayers,
    currentPlayerIndex: 0,
    setupPlayerIndex: 0,          // which player is currently picking starting resources
    zones: ZONES,
    voterTokens: [],
    ideologyDeck: ideoDeck,
    headlineDeck: hlDeck,
    conspiracyDeck: remainingConDeck,
    voteBankDeck: remainingVbDeck,
    hqMat,
    discardPile: [],
    currentIdeologyCard: null,
    pendingHeadlines: [],
    availableConspiracyCards: shopCards,
    majorityHolders: {},
    coalitions: [],
    pendingTrades: [],
    frozenZones: [],
    gerrymandersAvailable: 0,
    gerrymandersUsedThisTurn: 0,
    powersUsedThisTurn: {},
    cardsBoughtThisTurn: 0,
    lastIdeologyGains: null,
    log: [{ text: 'Game started! Good luck, politicians.', type: 'system', timestamp: Date.now() }],
    chat: [],
    winner: null,
    turnNumber: 1,
    hostId,
    isFinalRound: false,
    finalRoundStartPlayerIndex: null,
    betweenTurnsPassed: [],
    firstPlayerIndex,
  };
}

// ─── Choose Starting Resource ─────────────────────────────────────────────────

export function chooseStartingResource(
  state: GameState,
  playerId: string,
  resource: import('./types').ResourceType
): { state: GameState; error?: string } {
  if (state.phase !== 'choose_starting_resources') return { state, error: 'Not in setup phase' };

  const setupPlayer = state.players[state.setupPlayerIndex];
  if (setupPlayer.id !== playerId) return { state, error: 'Not your turn to pick starting resources' };
  if (setupPlayer.startingResourcesRemaining <= 0) return { state, error: 'No more starting resource picks' };

  const updatedPlayer = {
    ...setupPlayer,
    resources: { ...setupPlayer.resources, [resource]: setupPlayer.resources[resource] + 1 },
    startingResourcesRemaining: setupPlayer.startingResourcesRemaining - 1,
  };

  let newState: GameState = {
    ...state,
    players: state.players.map(p => p.id === playerId ? updatedPlayer : p),
  };

  newState = addLog(newState, `${setupPlayer.name} picked +1 ${resource} as starting resource.`, 'action');

  // If this player has no more picks, advance to next player
  if (updatedPlayer.startingResourcesRemaining <= 0) {
    const nextSetupIndex = state.setupPlayerIndex + 1;
    if (nextSetupIndex >= state.players.length) {
      // All players have picked — start the game
      newState = { ...newState, phase: 'draw_ideology', setupPlayerIndex: 0 };
      newState = addLog(newState, `${newState.players[0].name}'s turn begins!`, 'system');
    } else {
      newState = { ...newState, setupPlayerIndex: nextSetupIndex };
      const nextPlayer = newState.players[nextSetupIndex];
      newState = addLog(newState, `${nextPlayer.name} picks ${nextPlayer.startingResourcesRemaining} starting resource(s).`, 'system');
    }
  }

  return { state: newState };
}

// ─── Draw Ideology Card ───────────────────────────────────────────────────────

export function drawIdeologyCard(state: GameState): { state: GameState; card: IdeologyCard | null } {
  if (state.ideologyDeck.length === 0) {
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
  let gainedResources = { ...chosen.resources };
  if (player.activeEffects.includes('double_resources')) {
    gainedResources = {
      campaignFunds: (gainedResources.campaignFunds ?? 0) * 2,
      mediaAttention: (gainedResources.mediaAttention ?? 0) * 2,
      publicTrust: (gainedResources.publicTrust ?? 0) * 2,
      streetClout: (gainedResources.streetClout ?? 0) * 2,
    };
  }

  let newPlayer: Player = {
    ...player,
    resources: addResources(player.resources, gainedResources),
    ideologueCounts: { ...player.ideologueCounts, [ideologue]: newCount },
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

  const updatedPlayers = state.players.map(p => p.id === playerId ? newPlayer : p);

  let newState: GameState = {
    ...state,
    players: updatedPlayers,
    discardPile: [...state.discardPile, card],
    currentIdeologyCard: null,
    lastIdeologyGains: gainedResources,
  };

  newState = addLog(newState, `${player.name} chose "${chosen.text.slice(0, 40)}..." gaining ${describeResources(gainedResources)}.`, 'action');

  if (newlyUnlocked) {
    newState = addLog(newState, `${player.name} unlocked a new ${ideologue.toUpperCase()} power (Level ${newlyUnlocked})!`, 'event');
  }

  // Check resource cap → go to resource_discard if over 12
  const currentPlayer = newState.players.find(p => p.id === playerId)!;
  if (totalResources(currentPlayer.resources) > GAME_CONFIG.RESOURCE_CAP) {
    newState = { ...newState, phase: 'resource_discard' };
  } else {
    // Transition to action phase
    newState = enterActionPhase(newState);
  }

  return { state: newState };
}

// ─── Discard Resources (cap enforcement) ─────────────────────────────────────

export function discardResources(
  state: GameState,
  playerId: string,
  toDiscard: Partial<Resources>
): { state: GameState; error?: string } {
  if (state.phase !== 'resource_discard') return { state, error: 'Not in resource discard phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };

  const player = state.players.find(p => p.id === playerId)!;
  const discardTotal = totalResources({ campaignFunds: toDiscard.campaignFunds ?? 0, mediaAttention: toDiscard.mediaAttention ?? 0, publicTrust: toDiscard.publicTrust ?? 0, streetClout: toDiscard.streetClout ?? 0 });
  const afterResources = subtractCost(player.resources, toDiscard);

  // Validate discard brings us to cap or under
  if (totalResources(afterResources) > GAME_CONFIG.RESOURCE_CAP) {
    return { state, error: `Must discard enough to reach the ${GAME_CONFIG.RESOURCE_CAP} resource cap` };
  }
  // Validate we're not discarding more than we have
  if (!canAfford(player.resources, toDiscard)) {
    return { state, error: 'Cannot discard more resources than you have' };
  }

  let newState: GameState = {
    ...state,
    players: state.players.map(p => p.id === playerId ? { ...p, resources: afterResources } : p),
  };

  newState = addLog(newState, `${player.name} discarded ${discardTotal} resource(s) to meet the cap.`, 'action');
  newState = enterActionPhase(newState);

  return { state: newState };
}

// ─── Enter Action Phase ───────────────────────────────────────────────────────

function enterActionPhase(state: GameState): GameState {
  const player = state.players[state.currentPlayerIndex];
  const gerrymandersAvailable = calcGerrymandersAvailable(state, player);
  return {
    ...state,
    phase: 'action_phase',
    gerrymandersAvailable,
    gerrymandersUsedThisTurn: 0,
    powersUsedThisTurn: {},
    cardsBoughtThisTurn: 0,
  };
}

// ─── Buy Voter Card (from HQ Mat) ─────────────────────────────────────────────

export function buyVoterCard(
  state: GameState,
  playerId: string,
  cardId: string
): { state: GameState; error?: string } {
  if (state.phase !== 'action_phase') return { state, error: 'Not in action phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };

  const player = state.players.find(p => p.id === playerId)!;
  const cardIndex = state.hqMat.findIndex(c => c.id === cardId);
  if (cardIndex === -1) return { state, error: 'Card not on HQ Mat' };

  const card = state.hqMat[cardIndex];

  // Calculate cost with possible Idealist L4 discount (marked resource costs 0)
  let cost = { ...card.cost };
  if (player.ideologueCounts.idealist >= 4 && card.markedResource && state.cardsBoughtThisTurn < 3) {
    cost = { ...cost, [card.markedResource]: 0 };
  }

  if (!canAfford(player.resources, cost)) return { state, error: 'Not enough resources' };

  // Calculate pegs: Showman L4 Echo Chamber: +1 bonus voter per card bought (up to 3 cards)
  let bonusPegs = 0;
  if (player.ideologueCounts.showstopper >= 4 && state.cardsBoughtThisTurn < 3) {
    bonusPegs = 1;
  }
  const totalPegs = (card.pegs + bonusPegs) as 1 | 2 | 3;
  const cardWithBonus = { ...card, pegs: totalPegs };

  // Replace card from deck
  const newHqMat = [...state.hqMat];
  newHqMat.splice(cardIndex, 1);
  let newVbDeck = state.voteBankDeck;
  if (newVbDeck.length > 0) {
    newHqMat.push(newVbDeck[0]);
    newVbDeck = newVbDeck.slice(1);
  }

  const newPlayer: Player = {
    ...player,
    resources: subtractCost(player.resources, cost),
    pendingVoterCards: [...player.pendingVoterCards, { ...cardWithBonus, id: uid() }],
  };

  let newState: GameState = {
    ...state,
    players: state.players.map(p => p.id === playerId ? newPlayer : p),
    hqMat: newHqMat,
    voteBankDeck: newVbDeck,
    cardsBoughtThisTurn: state.cardsBoughtThisTurn + 1,
  };

  const bonusText = bonusPegs > 0 ? ` (+${bonusPegs} Echo Chamber bonus)` : '';
  newState = addLog(newState, `${player.name} bought ${card.name} (${totalPegs} peg${totalPegs > 1 ? 's' : ''}${bonusText}).`, 'action');
  return { state: newState };
}

// ─── Buy Conspiracy Card ──────────────────────────────────────────────────────

export function buyConspiracyCard(
  state: GameState,
  playerId: string,
  cardId: string,
  payment: Partial<Resources>
): { state: GameState; error?: string } {
  if (state.phase !== 'action_phase') return { state, error: 'Not in action phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };

  const player = state.players.find(p => p.id === playerId)!;
  const cardIndex = state.availableConspiracyCards.findIndex(c => c.id === cardId);
  if (cardIndex === -1) return { state, error: 'Card not in shop' };

  const card = state.availableConspiracyCards[cardIndex];

  // Validate payment: total payment must be >= card.cost and player must have those resources
  const payTotal = totalResources({
    campaignFunds: payment.campaignFunds ?? 0,
    mediaAttention: payment.mediaAttention ?? 0,
    publicTrust: payment.publicTrust ?? 0,
    streetClout: payment.streetClout ?? 0,
  });
  if (payTotal < card.cost) return { state, error: `Must pay at least ${card.cost} resources (any combination)` };
  if (!canAfford(player.resources, payment)) return { state, error: 'Not enough resources' };

  // Remove from shop, draw new one
  const newShop = state.availableConspiracyCards.filter((_, i) => i !== cardIndex);
  let newDeck = state.conspiracyDeck;
  if (newDeck.length > 0) {
    newShop.push(newDeck[0]);
    newDeck = newDeck.slice(1);
  }

  const newPlayer: Player = {
    ...player,
    resources: subtractCost(player.resources, payment),
    conspiracyHand: [...player.conspiracyHand, card],
  };

  let newState: GameState = {
    ...state,
    players: state.players.map(p => p.id === playerId ? newPlayer : p),
    availableConspiracyCards: newShop,
    conspiracyDeck: newDeck,
  };

  newState = addLog(newState, `${player.name} acquired Conspiracy card: ${card.name}.`, 'action');
  return { state: newState };
}

// ─── Place Voter ──────────────────────────────────────────────────────────────

export function placeVoter(
  state: GameState,
  playerId: string,
  zoneId: string,
  voterCardId: string,
  slotIndex: number
): { state: GameState; error?: string } {
  if (state.phase !== 'action_phase') return { state, error: 'Not in action phase' };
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

  // Validate slotIndex range
  if (slotIndex < 0 || slotIndex >= zone.voterSlots) return { state, error: 'Invalid slot index' };

  // Check that consecutive slots starting from slotIndex are free
  const occupiedSlots = new Set(
    state.voterTokens.filter(t => t.zoneId === zoneId).map(t => t.slotIndex)
  );
  for (let i = 0; i < voterCard.pegs; i++) {
    const si = slotIndex + i;
    if (si >= zone.voterSlots) return { state, error: `Not enough consecutive slots from position ${slotIndex}` };
    if (occupiedSlots.has(si)) return { state, error: `Slot ${si + 1} is already occupied` };
  }

  // Place pegs — mark as volatile if placed in a volatile slot
  const newTokens: VoterToken[] = [];
  for (let i = 0; i < voterCard.pegs; i++) {
    const si = slotIndex + i;
    const isVolatileSlot = zone.volatileSlots.includes(si);
    newTokens.push({ id: uid(), playerId, zoneId, slotIndex: si, isMajority: false, isVolatile: isVolatileSlot });
  }

  const newPending = player.pendingVoterCards.filter((_, i) => i !== cardIndex);
  const newPlayer = { ...player, pendingVoterCards: newPending };

  let newState: GameState = {
    ...state,
    voterTokens: [...state.voterTokens, ...newTokens],
    players: state.players.map(p => p.id === playerId ? newPlayer : p),
  };

  newState = addLog(newState, `${player.name} placed ${newTokens.length} voter(s) in ${zone.name}.`, 'action');

  // Volatile slot: queue headline card if any placed token is in a volatile slot
  const anyVolatile = newTokens.some(t => t.isVolatile);
  if (anyVolatile && newState.headlineDeck.length > 0) {
    const [hlCard, ...restHl] = newState.headlineDeck;
    newState = {
      ...newState,
      headlineDeck: restHl,
      pendingHeadlines: [...newState.pendingHeadlines, hlCard],
    };
    newState = addLog(newState, `BREAKING: "${hlCard.headline}" — resolves at end of turn.`, 'event');
  }

  // Check majority
  const majorityWinner = checkMajority(newState, zoneId);
  if (majorityWinner) {
    newState = applyMajority(newState, zoneId, majorityWinner);
  }

  // Check win condition (including final round logic)
  const winner = checkWinCondition(newState);
  if (winner) {
    const winnerPlayer = newState.players.find(p => p.id === winner)!;
    newState = { ...newState, winner, phase: 'game_over' };
    newState = addLog(newState, `${winnerPlayer.name} WINS THE ELECTION!`, 'win');
    return { state: newState };
  }

  // Check if all slots are now filled → trigger final round if not already
  if (allSlotsFilled(newState) && !newState.isFinalRound) {
    newState = {
      ...newState,
      isFinalRound: true,
      finalRoundStartPlayerIndex: newState.currentPlayerIndex,
    };
    newState = addLog(newState, 'All voter slots are filled! Final round begins. Each remaining player gets one last turn.', 'event');
  }

  return { state: newState };
}

// ─── Gerrymander ──────────────────────────────────────────────────────────────

export function performGerrymander(
  state: GameState,
  playerId: string,
  tokenId: string,
  toZoneId: string
): { state: GameState; error?: string } {
  if (state.phase !== 'action_phase') return { state, error: 'Not in action phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };
  if (state.gerrymandersUsedThisTurn >= state.gerrymandersAvailable) {
    return { state, error: `No gerrymander moves remaining (used ${state.gerrymandersUsedThisTurn}/${state.gerrymandersAvailable})` };
  }

  const token = state.voterTokens.find(t => t.id === tokenId);
  if (!token) return { state, error: 'Token not found' };
  if (token.isVolatile) return { state, error: 'Volatile tokens cannot be moved' };
  if (token.isMajority) return { state, error: 'Cannot move majority tokens' };

  const fromZone = getZone(state, token.zoneId);
  const toZone = getZone(state, toZoneId);
  if (!fromZone || !toZone) return { state, error: 'Invalid zone' };

  // The token must be in (or adjacent to) a zone where the current player holds majority
  const playerMajorityZones = Object.entries(state.majorityHolders)
    .filter(([, holder]) => holder === playerId)
    .map(([zid]) => zid);

  // Coalition majority zones cannot be gerrymandered
  const coalitionZones = new Set(
    state.coalitions
      .filter(c => c.status === 'active')
      .map(c => c.zoneId)
  );
  const validMajorityZones = playerMajorityZones.filter(zid => !coalitionZones.has(zid));

  // Source must be in or adjacent to one of the player's non-coalition majority zones
  const validSourceZones = new Set<string>();
  for (const mzid of validMajorityZones) {
    validSourceZones.add(mzid);
    const mz = getZone(state, mzid);
    if (mz) mz.adjacentZones.forEach(az => validSourceZones.add(az));
  }

  if (!validSourceZones.has(token.zoneId)) return { state, error: 'Token not in a valid gerrymander source zone' };

  // Target must be adjacent to a majority zone (or be the majority zone)
  const validTargetZones = new Set<string>();
  for (const mzid of validMajorityZones) {
    validTargetZones.add(mzid);
    const mz = getZone(state, mzid);
    if (mz) mz.adjacentZones.forEach(az => validTargetZones.add(az));
  }

  if (!validTargetZones.has(toZoneId)) return { state, error: 'Target zone not adjacent to your majority zone' };
  if (toZoneId === token.zoneId) return { state, error: 'Token is already in that zone' };
  // Cannot move into a zone that already has a majority (unless it's a volatile slot)
  if (state.majorityHolders[toZoneId]) return { state, error: 'Cannot gerrymander into a zone with a majority' };
  if (isZoneFull(state, toZoneId)) return { state, error: 'Target zone is full' };

  // Find first free slot in target zone
  const occupiedInTarget = new Set(
    state.voterTokens.filter(t => t.zoneId === toZoneId).map(t => t.slotIndex)
  );
  let freeSlot = -1;
  for (let s = 0; s < toZone.voterSlots; s++) {
    if (!occupiedInTarget.has(s)) { freeSlot = s; break; }
  }
  if (freeSlot === -1) return { state, error: 'No free slot in target zone' };

  const newTokens = state.voterTokens.map(t =>
    t.id === tokenId ? { ...t, zoneId: toZoneId, slotIndex: freeSlot, isVolatile: toZone.volatileSlots.includes(freeSlot) } : t
  );

  const player = state.players.find(p => p.id === playerId)!;
  let newState: GameState = {
    ...state,
    voterTokens: newTokens,
    gerrymandersUsedThisTurn: state.gerrymandersUsedThisTurn + 1,
  };

  newState = addLog(newState, `${player.name} gerrymandered a voter from ${fromZone.name} to ${toZone.name}.`, 'action');

  // Check new majority in destination
  const newMajority = checkMajority(newState, toZoneId);
  if (newMajority) {
    newState = applyMajority(newState, toZoneId, newMajority);
  }

  // Check win
  const winner = checkWinCondition(newState);
  if (winner) {
    const winnerPlayer = newState.players.find(p => p.id === winner)!;
    newState = { ...newState, winner, phase: 'game_over' };
    newState = addLog(newState, `${winnerPlayer.name} WINS THE ELECTION!`, 'win');
  }

  return { state: newState };
}

// ─── Use Ideologue Power ──────────────────────────────────────────────────────

export function useIdeologuePower(
  state: GameState,
  playerId: string,
  ideologue: IdeologueType,
  level: number,
  opts: {
    targetPlayerId?: string;
    targetZoneId?: string;
    targetTokenId?: string;
    resourcesSpent?: Partial<Resources>;
    resourcesGained?: Partial<Resources>;
  }
): { state: GameState; error?: string } {
  if (state.phase !== 'action_phase') return { state, error: 'Not in action phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };

  const player = state.players.find(p => p.id === playerId)!;
  const powerKey = `${ideologue}_${level}`;

  // Check power is unlocked
  if (!player.powersUnlocked[ideologue].includes(level)) {
    return { state, error: `${ideologue} level ${level} power not yet unlocked` };
  }

  // Check uses for this turn (most powers once-per-turn, Supremo L6 twice)
  const maxUses = (ideologue === 'supremo' && level === 6) ? 2 : 1;
  const usesThisTurn = state.powersUsedThisTurn[powerKey] ?? 0;
  if (usesThisTurn >= maxUses) {
    return { state, error: `Already used ${ideologue} level ${level} power this turn` };
  }

  let newState = { ...state };
  const target = opts.targetPlayerId ? state.players.find(p => p.id === opts.targetPlayerId) : null;

  switch (`${ideologue}_${level}`) {
    case 'capitalist_4': {
      // Open Market: spend 1 resource, gain 2 of any choice
      const spent = opts.resourcesSpent;
      const gained = opts.resourcesGained;
      if (!spent || totalResources({ campaignFunds: spent.campaignFunds ?? 0, mediaAttention: spent.mediaAttention ?? 0, publicTrust: spent.publicTrust ?? 0, streetClout: spent.streetClout ?? 0 }) !== 1) {
        return { state, error: 'Open Market: must spend exactly 1 resource' };
      }
      const gainTotal = gained ? totalResources({ campaignFunds: gained.campaignFunds ?? 0, mediaAttention: gained.mediaAttention ?? 0, publicTrust: gained.publicTrust ?? 0, streetClout: gained.streetClout ?? 0 }) : 0;
      if (gainTotal !== 2) return { state, error: 'Open Market: must gain exactly 2 resources' };
      if (!canAfford(player.resources, spent)) return { state, error: 'Not enough resources to spend' };
      newState = {
        ...newState,
        players: newState.players.map(p =>
          p.id === playerId
            ? { ...p, resources: addResources(subtractCost(p.resources, spent), gained ?? {}) }
            : p
        ),
      };
      newState = addLog(newState, `${player.name} used Open Market: spent ${describeResources(spent)}, gained ${describeResources(gained ?? {})}.`, 'action');
      break;
    }
    case 'capitalist_6': {
      // Land Grab: evict up to 2 voter tokens (including majority) — 2 uses max per turn
      const tokenId = opts.targetTokenId;
      if (!tokenId) return { state, error: 'Land Grab: must specify a token to evict' };
      const token = newState.voterTokens.find(t => t.id === tokenId);
      if (!token) return { state, error: 'Token not found' };
      if (token.isVolatile) return { state, error: 'Cannot evict volatile tokens' };

      const evictedOwner = newState.players.find(p => p.id === token.playerId);
      const evictZone = getZone(newState, token.zoneId);

      // Remove the token
      newState = { ...newState, voterTokens: newState.voterTokens.filter(t => t.id !== tokenId) };

      // If it was a majority token and owner no longer has enough, remove majority
      if (token.isMajority && evictZone) {
        const remaining = newState.voterTokens.filter(t => t.zoneId === token.zoneId && t.playerId === token.playerId).length;
        if (remaining < evictZone.majorityThreshold) {
          const holders = { ...newState.majorityHolders };
          delete holders[token.zoneId];
          newState = {
            ...newState,
            majorityHolders: holders,
            voterTokens: newState.voterTokens.map(t =>
              t.zoneId === token.zoneId ? { ...t, isMajority: false } : t
            ),
            players: newState.players.map(p =>
              p.id === token.playerId
                ? { ...p, majorityVoterCount: Math.max(0, p.majorityVoterCount - evictZone.majorityThreshold) }
                : p
            ),
          };
        }
      }

      const evictedName = evictedOwner?.name ?? 'opponent';
      newState = addLog(newState, `${player.name} used Land Grab: evicted a voter belonging to ${evictedName}.`, 'action');
      // Allow up to 2 uses — update tracker but don't break yet
      newState = { ...newState, powersUsedThisTurn: { ...newState.powersUsedThisTurn, [powerKey]: usesThisTurn + 1 } };
      break;
    }
    case 'showstopper_6': {
      // Targeted Marketing: spend 2 MA + 3 any resources to convert 2 opponent voters in same zone
      const spent = opts.resourcesSpent;
      if (!spent || (spent.mediaAttention ?? 0) < 2) {
        return { state, error: 'Targeted Marketing: must spend at least 2 Media Attention' };
      }
      const totalSpent = totalResources({ campaignFunds: spent.campaignFunds ?? 0, mediaAttention: spent.mediaAttention ?? 0, publicTrust: spent.publicTrust ?? 0, streetClout: spent.streetClout ?? 0 });
      if (totalSpent < 5) return { state, error: 'Targeted Marketing: must spend 2 Media Attention + 3 any resources (5 total)' };
      if (!canAfford(player.resources, spent)) return { state, error: 'Not enough resources' };
      if (!opts.targetZoneId) return { state, error: 'Targeted Marketing: must specify a zone' };

      const zoneTokens = newState.voterTokens.filter(t => t.zoneId === opts.targetZoneId && t.playerId !== playerId && !t.isVolatile);
      const toConvert = zoneTokens.slice(0, 2);
      if (toConvert.length === 0) return { state, error: 'No opponent voters to convert in that zone' };

      // If any majority tokens are converted, remove majority
      for (const ct of toConvert) {
        if (ct.isMajority) {
          const holders = { ...newState.majorityHolders };
          delete holders[ct.zoneId];
          const zone = getZone(newState, ct.zoneId);
          newState = {
            ...newState,
            majorityHolders: holders,
            players: newState.players.map(p =>
              p.id === ct.playerId
                ? { ...p, majorityVoterCount: Math.max(0, p.majorityVoterCount - (zone?.majorityThreshold ?? 1)) }
                : p
            ),
          };
        }
      }

      const convertedIds = new Set(toConvert.map(t => t.id));
      newState = {
        ...newState,
        voterTokens: newState.voterTokens.map(t =>
          convertedIds.has(t.id)
            ? { ...t, playerId, isMajority: false }
            : t
        ),
        players: newState.players.map(p =>
          p.id === playerId ? { ...p, resources: subtractCost(p.resources, spent) } : p
        ),
      };

      // Check for new majority
      if (opts.targetZoneId) {
        const newMaj = checkMajority(newState, opts.targetZoneId);
        if (newMaj) newState = applyMajority(newState, opts.targetZoneId, newMaj);
      }

      newState = addLog(newState, `${player.name} used Targeted Marketing: converted ${toConvert.length} opponent voter(s) in ${getZone(newState, opts.targetZoneId ?? '')?.name}.`, 'action');
      break;
    }
    case 'supremo_4': {
      // Donations: snatch up to 2 resources from other players
      if (!target) return { state, error: 'Donations: must specify a target player' };
      const spent = opts.resourcesSpent; // not spent — this is what we're taking
      const gained = opts.resourcesGained; // resources to snatch
      if (!gained) return { state, error: 'Donations: must specify resources to snatch' };
      const snatchTotal = totalResources({ campaignFunds: gained.campaignFunds ?? 0, mediaAttention: gained.mediaAttention ?? 0, publicTrust: gained.publicTrust ?? 0, streetClout: gained.streetClout ?? 0 });
      if (snatchTotal > 2 || snatchTotal < 1) return { state, error: 'Donations: must snatch 1 or 2 resources' };
      if (!canAfford(target.resources, gained)) return { state, error: `${target.name} doesn't have those resources` };

      newState = {
        ...newState,
        players: newState.players.map(p => {
          if (p.id === opts.targetPlayerId) return { ...p, resources: subtractCost(p.resources, gained) };
          if (p.id === playerId) return { ...p, resources: addResources(p.resources, gained) };
          return p;
        }),
      };
      newState = addLog(newState, `${player.name} used Donations: snatched ${describeResources(gained)} from ${target.name}.`, 'action');
      break;
    }
    case 'supremo_6': {
      // Civil Disobedience: spend 1 resource to discard an opponent's voter (including majority), up to 2x/turn
      const spent = opts.resourcesSpent;
      if (!spent || totalResources({ campaignFunds: spent.campaignFunds ?? 0, mediaAttention: spent.mediaAttention ?? 0, publicTrust: spent.publicTrust ?? 0, streetClout: spent.streetClout ?? 0 }) !== 1) {
        return { state, error: 'Civil Disobedience: must spend exactly 1 resource' };
      }
      if (!canAfford(player.resources, spent)) return { state, error: 'Not enough resources' };
      const tokenId = opts.targetTokenId;
      if (!tokenId) return { state, error: 'Civil Disobedience: must specify a voter token to discard' };
      const token = state.voterTokens.find(t => t.id === tokenId);
      if (!token) return { state, error: 'Token not found' };
      if (token.playerId === playerId) return { state, error: 'Cannot discard your own voter' };
      if (token.isVolatile) return { state, error: 'Cannot discard a volatile voter' };

      // If majority token, remove majority
      let updatedMajorities = { ...newState.majorityHolders };
      let updatedPlayers = [...newState.players];
      if (token.isMajority) {
        const zone = getZone(newState, token.zoneId);
        const remaining = newState.voterTokens.filter(t => t.id !== tokenId && t.zoneId === token.zoneId && t.playerId === token.playerId).length;
        if (zone && remaining < zone.majorityThreshold) {
          delete updatedMajorities[token.zoneId];
          updatedPlayers = updatedPlayers.map(p =>
            p.id === token.playerId
              ? { ...p, majorityVoterCount: Math.max(0, p.majorityVoterCount - zone.majorityThreshold) }
              : p
          );
        }
      }

      newState = {
        ...newState,
        voterTokens: newState.voterTokens.filter(t => t.id !== tokenId),
        majorityHolders: updatedMajorities,
        players: updatedPlayers.map(p =>
          p.id === playerId ? { ...p, resources: subtractCost(p.resources, spent) } : p
        ),
      };
      const tokenOwner = state.players.find(p => p.id === token.playerId);
      newState = addLog(newState, `${player.name} used Civil Disobedience: discarded a ${tokenOwner?.name ?? 'opponent'}'s voter.`, 'action');
      break;
    }
    case 'idealist_4':
      // Blind Faith: passive — handled in buyVoterCard
      return { state, error: 'Blind Faith is a passive power — automatically applied when buying Vote Bank Cards' };
    case 'idealist_6':
      // Mass Mobilisation: passive — handled in gerrymandersAvailable calculation
      return { state, error: 'Mass Mobilisation is a passive power — automatically increases gerrymander moves' };
    default:
      return { state, error: `Unknown power: ${ideologue} level ${level}` };
  }

  // Track power usage
  if (!newState.powersUsedThisTurn[powerKey] || newState.powersUsedThisTurn[powerKey] < usesThisTurn + 1) {
    newState = {
      ...newState,
      powersUsedThisTurn: { ...newState.powersUsedThisTurn, [powerKey]: usesThisTurn + 1 },
    };
  }

  return { state: newState };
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

  // Interrupt cards can be played during between_turns phase; regular cards only in action_phase
  const cardIndex = player.conspiracyHand.findIndex(c => c.id === cardId);
  if (cardIndex === -1) return { state, error: 'Card not in hand' };

  const card = player.conspiracyHand[cardIndex];

  if (!card.isInterrupt && state.phase !== 'action_phase') {
    return { state, error: 'Regular conspiracy cards can only be played during your action phase' };
  }
  if (state.phase === 'action_phase' && state.players[state.currentPlayerIndex].id !== playerId) {
    return { state, error: 'Not your turn' };
  }
  if (state.phase === 'between_turns' && !card.isInterrupt) {
    return { state, error: 'Only interrupt cards can be played during between-turns window' };
  }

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
        const zoneTokens = state.voterTokens.filter(t => t.zoneId === targetZoneId && !t.isMajority && !t.isVolatile);
        if (zoneTokens.length > 0) {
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
      const occupiedSlots = new Set(
        state.voterTokens.filter(t => t.zoneId === targetZoneId).map(t => t.slotIndex)
      );
      const freeSlots: number[] = [];
      for (let s = 0; s < zone.voterSlots; s++) {
        if (!occupiedSlots.has(s)) freeSlots.push(s);
      }
      for (let i = 0; i < Math.min(count, space, freeSlots.length); i++) {
        const si = freeSlots[i];
        newTokens.push({ id: uid(), playerId, zoneId: targetZoneId, slotIndex: si, isMajority: false, isVolatile: zone.volatileSlots.includes(si) });
      }
      let newState = { ...state, voterTokens: [...state.voterTokens, ...newTokens] };
      const maj = checkMajority(newState, targetZoneId);
      if (maj) newState = applyMajority(newState, targetZoneId, maj);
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
      const entries = Object.entries(state.majorityHolders);
      if (entries.length === 0) return state;
      const [lastZoneId] = entries[entries.length - 1];
      const removedHolder = state.majorityHolders[lastZoneId];
      const newHolders = { ...state.majorityHolders };
      delete newHolders[lastZoneId];
      const zone = getZone(state, lastZoneId);
      const threshold = zone?.majorityThreshold ?? 1;
      return {
        ...state,
        majorityHolders: newHolders,
        voterTokens: state.voterTokens.map(t =>
          t.zoneId === lastZoneId ? { ...t, isMajority: false } : t
        ),
        players: state.players.map(p =>
          p.id === removedHolder
            ? { ...p, majorityVoterCount: Math.max(0, p.majorityVoterCount - threshold) }
            : p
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

      const candidates = state.voterTokens.filter(t => {
        if (t.isMajority) return false;
        if (t.isVolatile) return false;
        if (ownOnly && t.playerId !== playerId) return false;
        if (adjacentOnly) {
          const fromZone = getZone(state, t.zoneId);
          if (!fromZone?.adjacentZones.includes(targetZoneId)) return false;
        }
        return true;
      });

      if (candidates.length === 0) return state;

      const tokenToMove = candidates[0];
      if (isZoneFull(state, targetZoneId)) return state;
      const toZone = getZone(state, targetZoneId);
      if (!toZone) return state;

      const occupiedInTarget = new Set(
        state.voterTokens.filter(t => t.zoneId === targetZoneId).map(t => t.slotIndex)
      );
      let freeSlot = -1;
      for (let s = 0; s < toZone.voterSlots; s++) {
        if (!occupiedInTarget.has(s)) { freeSlot = s; break; }
      }
      if (freeSlot === -1) return state;

      return {
        ...state,
        voterTokens: state.voterTokens.map(t =>
          t.id === tokenToMove.id ? { ...t, zoneId: targetZoneId, slotIndex: freeSlot, isVolatile: toZone.volatileSlots.includes(freeSlot) } : t
        ),
      };
    }

    case 'copy_ideology': {
      if (state.lastIdeologyGains) {
        return {
          ...state,
          players: state.players.map(p =>
            p.id === playerId ? { ...p, resources: addResources(p.resources, state.lastIdeologyGains!) } : p
          ),
        };
      }
      return state;
    }

    case 'peek_deck':
      return state; // Client-side display only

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
      return {
        ...state,
        players: state.players.map(p =>
          p.id === lastId ? { ...p, resources: { ...p.resources, campaignFunds: p.resources.campaignFunds + amount } } : p
        ),
      };
    }

    case 'voter_remove_zone': {
      const { zoneId, count } = card.effectData as { zoneId: string; count: number };
      const removable = state.voterTokens.filter(t => t.zoneId === zoneId && !t.isMajority && !t.isVolatile);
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
      let newState = state;
      const newDeck = [...state.conspiracyDeck];
      newState = {
        ...newState,
        players: newState.players.map(p => {
          if (newDeck.length === 0) return p;
          const c = newDeck.shift()!;
          return { ...p, conspiracyHand: [...p.conspiracyHand, c] };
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

// ─── Coalition Actions ─────────────────────────────────────────────────────────

export function proposeCoalition(
  state: GameState,
  playerId: string,
  zoneId: string,
  targetPlayerId: string,
  split: [number, number]
): { state: GameState; error?: string } {
  if (state.phase !== 'action_phase') return { state, error: 'Not in action phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };

  const zone = getZone(state, zoneId);
  if (!zone) return { state, error: 'Zone not found' };
  if (state.majorityHolders[zoneId]) return { state, error: 'Majority already established in this zone' };

  const proposer = state.players.find(p => p.id === playerId)!;
  const target = state.players.find(p => p.id === targetPlayerId);
  if (!target) return { state, error: 'Target player not found' };
  if (targetPlayerId === playerId) return { state, error: 'Cannot form coalition with yourself' };

  // Check if a coalition already exists for this zone
  const existingCoalition = state.coalitions.find(
    c => c.zoneId === zoneId && c.status === 'active'
  );
  if (existingCoalition) return { state, error: 'Coalition already active in this zone' };

  // Exchange ideology card: each player gives their most-held ideologue type card
  const proposerDominant = getDominantIdeologue(proposer);
  const targetDominant = getDominantIdeologue(target);

  const coalition: Coalition = {
    id: uid(),
    zoneId,
    players: [playerId, targetPlayerId],
    split,
    status: 'pending',
    proposedBy: playerId,
    exchangedCardType: proposerDominant as import('./types').IdeologueType,
  };

  let newState: GameState = {
    ...state,
    coalitions: [...state.coalitions, coalition],
    // Exchange ideology counts symbolically
    players: state.players.map(p => {
      if (p.id === playerId) {
        return {
          ...p,
          ideologueCounts: {
            ...p.ideologueCounts,
            [proposerDominant]: Math.max(0, p.ideologueCounts[proposerDominant as keyof IdeologueCounts] - 1),
            [targetDominant]: p.ideologueCounts[targetDominant as keyof IdeologueCounts] + 1,
          },
        };
      }
      if (p.id === targetPlayerId) {
        return {
          ...p,
          ideologueCounts: {
            ...p.ideologueCounts,
            [targetDominant]: Math.max(0, p.ideologueCounts[targetDominant as keyof IdeologueCounts] - 1),
            [proposerDominant]: p.ideologueCounts[proposerDominant as keyof IdeologueCounts] + 1,
          },
        };
      }
      return p;
    }),
  };

  newState = addLog(newState, `${proposer.name} proposed a coalition with ${target.name} in ${zone.name} (split: ${split[0]}/${split[1]}).`, 'event');

  return { state: newState };
}

export function acceptCoalition(
  state: GameState,
  playerId: string,
  coalitionId: string
): { state: GameState; error?: string } {
  const coalition = state.coalitions.find(c => c.id === coalitionId);
  if (!coalition) return { state, error: 'Coalition not found' };
  if (coalition.status !== 'pending') return { state, error: 'Coalition is not pending' };
  if (coalition.players[1] !== playerId) return { state, error: 'Not the target of this coalition' };

  let newState: GameState = {
    ...state,
    coalitions: state.coalitions.map(c =>
      c.id === coalitionId ? { ...c, status: 'active' as const } : c
    ),
  };

  const zone = getZone(state, coalition.zoneId);
  const proposer = state.players.find(p => p.id === coalition.players[0])!;
  const target = state.players.find(p => p.id === playerId)!;
  newState = addLog(newState, `${target.name} accepted coalition with ${proposer.name} in ${zone?.name ?? coalition.zoneId}.`, 'event');

  // Check if combined voters now form a majority
  const maj = checkMajority(newState, coalition.zoneId);
  if (maj) newState = applyMajority(newState, coalition.zoneId, maj);

  return { state: newState };
}

export function declineCoalition(
  state: GameState,
  playerId: string,
  coalitionId: string
): { state: GameState; error?: string } {
  const coalition = state.coalitions.find(c => c.id === coalitionId);
  if (!coalition) return { state, error: 'Coalition not found' };
  if (coalition.players[1] !== playerId && coalition.players[0] !== playerId) {
    return { state, error: 'Not a member of this coalition' };
  }

  const player = state.players.find(p => p.id === playerId)!;
  let newState: GameState = {
    ...state,
    coalitions: state.coalitions.filter(c => c.id !== coalitionId),
    // Reverse the ideology card exchange
    players: state.players.map(p => {
      // Best effort — reverse the exchange
      return p;
    }),
  };

  newState = addLog(newState, `${player.name} declined the coalition proposal.`, 'event');
  return { state: newState };
}

export function withdrawCoalition(
  state: GameState,
  playerId: string,
  coalitionId: string
): { state: GameState; error?: string } {
  const coalition = state.coalitions.find(c => c.id === coalitionId);
  if (!coalition) return { state, error: 'Coalition not found' };
  if (!coalition.players.includes(playerId)) return { state, error: 'Not a member of this coalition' };

  const player = state.players.find(p => p.id === playerId)!;
  const zone = getZone(state, coalition.zoneId);

  // Remove coalition majority if active
  let newState: GameState = {
    ...state,
    coalitions: state.coalitions.map(c =>
      c.id === coalitionId ? { ...c, status: 'withdrawn' as const } : c
    ),
  };

  if (state.majorityHolders[coalition.zoneId] === `coalition:${coalitionId}`) {
    const holders = { ...newState.majorityHolders };
    delete holders[coalition.zoneId];
    // Reverse scoring
    const [p1id, p2id] = coalition.players;
    const [pts1, pts2] = coalition.split;
    newState = {
      ...newState,
      majorityHolders: holders,
      voterTokens: newState.voterTokens.map(t =>
        t.zoneId === coalition.zoneId ? { ...t, isMajority: false } : t
      ),
      players: newState.players.map(p => {
        if (p.id === p1id) return { ...p, majorityVoterCount: Math.max(0, p.majorityVoterCount - pts1) };
        if (p.id === p2id) return { ...p, majorityVoterCount: Math.max(0, p.majorityVoterCount - pts2) };
        return p;
      }),
    };
  }

  // Note: exchanged ideology cards are NOT returned (per rulebook)
  newState = addLog(newState, `${player.name} withdrew from coalition in ${zone?.name ?? coalition.zoneId}. Exchanged ideology cards are not returned.`, 'event');
  return { state: newState };
}

// ─── Trade Actions ────────────────────────────────────────────────────────────

export function proposeTrade(
  state: GameState,
  playerId: string,
  targetPlayerId: string,
  offer: Partial<Resources>,
  request: Partial<Resources>,
  offerCardId?: string,
  requestCardId?: string
): { state: GameState; error?: string } {
  if (state.phase !== 'action_phase') return { state, error: 'Not in action phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };

  const player = state.players.find(p => p.id === playerId)!;
  const target = state.players.find(p => p.id === targetPlayerId);
  if (!target) return { state, error: 'Target player not found' };
  if (targetPlayerId === playerId) return { state, error: 'Cannot trade with yourself' };

  // Enforce 1-for-1: total offer === total request (resources only)
  const offerTotal = totalResources({ campaignFunds: offer.campaignFunds ?? 0, mediaAttention: offer.mediaAttention ?? 0, publicTrust: offer.publicTrust ?? 0, streetClout: offer.streetClout ?? 0 });
  const requestTotal = totalResources({ campaignFunds: request.campaignFunds ?? 0, mediaAttention: request.mediaAttention ?? 0, publicTrust: request.publicTrust ?? 0, streetClout: request.streetClout ?? 0 });
  if (offerTotal !== requestTotal) {
    return { state, error: 'Trades must be 1-for-1 (equal total resources)' };
  }
  if (!canAfford(player.resources, offer)) return { state, error: 'You don\'t have enough resources to offer' };

  const trade: PendingTrade = {
    id: uid(),
    proposerId: playerId,
    targetId: targetPlayerId,
    offer,
    request,
    offerCardId,
    requestCardId,
  };

  let newState: GameState = {
    ...state,
    pendingTrades: [...state.pendingTrades, trade],
  };

  newState = addLog(newState, `${player.name} proposed a trade with ${target.name}: offering ${describeResources(offer)}, requesting ${describeResources(request)}.`, 'event');
  return { state: newState };
}

export function acceptTrade(
  state: GameState,
  playerId: string,
  tradeId: string
): { state: GameState; error?: string } {
  const trade = state.pendingTrades.find(t => t.id === tradeId);
  if (!trade) return { state, error: 'Trade not found' };
  if (trade.targetId !== playerId) return { state, error: 'Not the target of this trade' };

  const proposer = state.players.find(p => p.id === trade.proposerId)!;
  const target = state.players.find(p => p.id === playerId)!;

  if (!canAfford(proposer.resources, trade.offer)) return { state, error: 'Proposer no longer has enough resources' };
  if (!canAfford(target.resources, trade.request)) return { state, error: 'You don\'t have enough resources' };

  // Execute the trade
  let newState: GameState = {
    ...state,
    pendingTrades: state.pendingTrades.filter(t => t.id !== tradeId),
    players: state.players.map(p => {
      if (p.id === trade.proposerId) {
        return {
          ...p,
          resources: addResources(subtractCost(p.resources, trade.offer), trade.request),
        };
      }
      if (p.id === playerId) {
        return {
          ...p,
          resources: addResources(subtractCost(p.resources, trade.request), trade.offer),
        };
      }
      return p;
    }),
  };

  newState = addLog(newState, `${target.name} accepted ${proposer.name}'s trade: ${describeResources(trade.offer)} ↔ ${describeResources(trade.request)}.`, 'action');
  return { state: newState };
}

export function declineTrade(
  state: GameState,
  playerId: string,
  tradeId: string
): { state: GameState; error?: string } {
  const trade = state.pendingTrades.find(t => t.id === tradeId);
  if (!trade) return { state, error: 'Trade not found' };
  if (trade.targetId !== playerId && trade.proposerId !== playerId) {
    return { state, error: 'Not a party to this trade' };
  }

  const player = state.players.find(p => p.id === playerId)!;
  let newState: GameState = {
    ...state,
    pendingTrades: state.pendingTrades.filter(t => t.id !== tradeId),
  };

  newState = addLog(newState, `${player.name} declined the trade.`, 'event');
  return { state: newState };
}

// ─── Pass Between Turns ───────────────────────────────────────────────────────

export function passBetweenTurns(
  state: GameState,
  playerId: string
): { state: GameState; error?: string } {
  if (state.phase !== 'between_turns') return { state, error: 'Not in between-turns phase' };

  if (state.betweenTurnsPassed.includes(playerId)) {
    return { state, error: 'Already passed' };
  }

  let newState: GameState = {
    ...state,
    betweenTurnsPassed: [...state.betweenTurnsPassed, playerId],
  };

  // Check if all non-current players have passed (or it's just the advance trigger)
  const nextPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  const nonCurrentPlayers = state.players.filter(
    (_, i) => i !== nextPlayerIndex // the player whose turn it WILL BE next hasn't passed yet either
  );
  const allPassed = nonCurrentPlayers.every(p => newState.betweenTurnsPassed.includes(p.id));

  if (allPassed) {
    return advanceTurn(newState);
  }

  return { state: newState };
}

// ─── End Turn ─────────────────────────────────────────────────────────────────

export function endTurn(
  state: GameState,
  playerId: string
): { state: GameState; error?: string } {
  if (state.phase !== 'action_phase') return { state, error: 'Not in action phase' };
  if (state.players[state.currentPlayerIndex].id !== playerId) return { state, error: 'Not your turn' };

  // Apply pending headlines (queued during volatile zone placement)
  let newState = state;
  for (const hlCard of newState.pendingHeadlines) {
    newState = addLog(newState, `Headline resolves: "${hlCard.headline}" — ${hlCard.effectDescription}`, 'event');
    newState = applyHeadlineEffect(newState, hlCard);
  }
  newState = { ...newState, pendingHeadlines: [] };

  // Clear pending voter cards (any unplaced cards are discarded)
  const currentPlayer = newState.players[newState.currentPlayerIndex];
  if (currentPlayer.pendingVoterCards.length > 0) {
    newState = {
      ...newState,
      players: newState.players.map(p =>
        p.id === playerId ? { ...p, pendingVoterCards: [] } : p
      ),
    };
  }

  // Cancel any pending trades from this player
  newState = {
    ...newState,
    pendingTrades: newState.pendingTrades.filter(t => t.proposerId !== playerId),
  };

  // Final round check: if all slots filled, check if we've gone around
  if (newState.isFinalRound && newState.finalRoundStartPlayerIndex !== null) {
    const nextIndex = (newState.currentPlayerIndex + 1) % newState.players.length;
    if (nextIndex === newState.finalRoundStartPlayerIndex) {
      // Final round complete — determine winner
      const winner = checkWinCondition(newState);
      if (winner) {
        const winnerPlayer = newState.players.find(p => p.id === winner)!;
        newState = { ...newState, winner, phase: 'game_over' };
        newState = addLog(newState, `${winnerPlayer.name} WINS THE ELECTION!`, 'win');
        return { state: newState };
      }
    }
  }

  // Enter between-turns phase (for conspiracy interrupts)
  newState = {
    ...newState,
    phase: 'between_turns',
    betweenTurnsPassed: [],
  };

  const player = newState.players.find(p => p.id === playerId)!;
  newState = addLog(newState, `${player.name} ended their turn. Other players may now play interrupt cards.`, 'system');

  return { state: newState };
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
    let newState: GameState = {
      ...state,
      players: state.players.map(p => p.id === currentPlayer.id ? newPlayer : p),
      phase: 'draw_ideology',
      currentIdeologyCard: null,
      pendingHeadlines: [],
      frozenZones: [],
      betweenTurnsPassed: [],
    };
    newState = addLog(newState, `${currentPlayer.name} takes an extra turn!`, 'event');
    return { state: newState };
  }

  // Find next human/connected player
  let nextIndex = (state.currentPlayerIndex + 1) % state.players.length;
  let attempts = 0;
  while (!state.players[nextIndex].isConnected && !state.players[nextIndex].isAI && attempts < state.players.length) {
    nextIndex = (nextIndex + 1) % state.players.length;
    attempts++;
  }

  const nextPlayer = state.players[nextIndex];

  // Apply passive resource bonuses at turn start: floor(count/2) per ideologue type
  const passiveBonus = calcPassiveBonus(nextPlayer);
  let nextPlayerUpdated = {
    ...nextPlayer,
    resources: addResources(nextPlayer.resources, passiveBonus),
  };

  // Apply resource cap after passive bonuses
  if (totalResources(nextPlayerUpdated.resources) > GAME_CONFIG.RESOURCE_CAP) {
    nextPlayerUpdated = {
      ...nextPlayerUpdated,
      resources: capResources(nextPlayerUpdated.resources),
    };
  }

  const newTurnNumber = nextIndex <= state.currentPlayerIndex ? state.turnNumber + 1 : state.turnNumber;

  let newState: GameState = {
    ...state,
    currentPlayerIndex: nextIndex,
    players: state.players.map(p => p.id === nextPlayer.id ? nextPlayerUpdated : p),
    phase: 'draw_ideology',
    currentIdeologyCard: null,
    pendingHeadlines: [],
    frozenZones: [],
    betweenTurnsPassed: [],
    turnNumber: newTurnNumber,
  };

  if (Object.keys(passiveBonus).length > 0) {
    newState = addLog(newState, `${nextPlayerUpdated.name} receives passive bonus: ${describeResources(passiveBonus)}.`, 'system');
  }
  newState = addLog(newState, `It's now ${nextPlayerUpdated.name}'s turn.`, 'system');

  return { state: newState };
}

// ─── Apply Action ─────────────────────────────────────────────────────────────

export function applyAction(state: GameState, action: GameAction): { state: GameState; error?: string } {
  switch (action.type) {
    case 'CHOOSE_STARTING_RESOURCE':
      return chooseStartingResource(state, action.playerId, action.resource);
    case 'CHOOSE_IDEOLOGY':
      return resolveIdeologyChoice(state, action.playerId, action.choice);
    case 'DISCARD_RESOURCES':
      return discardResources(state, action.playerId, action.toDiscard);
    case 'BUY_VOTER_CARD':
      return buyVoterCard(state, action.playerId, action.cardId);
    case 'BUY_CONSPIRACY_CARD':
      return buyConspiracyCard(state, action.playerId, action.cardId, action.payment);
    case 'PLACE_VOTER':
      return placeVoter(state, action.playerId, action.zoneId, action.voterCardId, action.slotIndex);
    case 'PLAY_CONSPIRACY':
      return playConspiracyCard(state, action.playerId, action.cardId, action.targetPlayerId, action.targetZoneId);
    case 'GERRYMANDER':
      return performGerrymander(state, action.playerId, action.tokenId, action.toZoneId);
    case 'USE_IDEOLOGUE_POWER':
      return useIdeologuePower(state, action.playerId, action.ideologue, action.level, {
        targetPlayerId: action.targetPlayerId,
        targetZoneId: action.targetZoneId,
        targetTokenId: action.targetTokenId,
        resourcesSpent: action.resourcesSpent,
        resourcesGained: action.resourcesGained,
      });
    case 'PROPOSE_COALITION':
      return proposeCoalition(state, action.playerId, action.zoneId, action.targetPlayerId, action.split);
    case 'ACCEPT_COALITION':
      return acceptCoalition(state, action.playerId, action.coalitionId);
    case 'DECLINE_COALITION':
      return declineCoalition(state, action.playerId, action.coalitionId);
    case 'WITHDRAW_COALITION':
      return withdrawCoalition(state, action.playerId, action.coalitionId);
    case 'PROPOSE_TRADE':
      return proposeTrade(state, action.playerId, action.targetPlayerId, action.offer, action.request, action.offerCardId, action.requestCardId);
    case 'ACCEPT_TRADE':
      return acceptTrade(state, action.playerId, action.tradeId);
    case 'DECLINE_TRADE':
      return declineTrade(state, action.playerId, action.tradeId);
    case 'END_TURN':
      return endTurn(state, action.playerId);
    case 'PASS_BETWEEN_TURNS':
      return passBetweenTurns(state, action.playerId);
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
      score: calculateScore(state, p.id),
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

function getDominantIdeologue(player: Player): string {
  const counts = player.ideologueCounts;
  let dominant = 'idealist';
  let max = 0;
  for (const [k, v] of Object.entries(counts)) {
    if (v > max) { max = v; dominant = k; }
  }
  return dominant;
}

// Re-export voteBankCards for convenience
export const VOTE_BANK_CARDS = voteBankCards as VoterCard[];
