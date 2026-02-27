// ─── Core Enums ────────────────────────────────────────────────────────────

export type IdeologueType = 'capitalist' | 'showstopper' | 'supremo' | 'idealist';

export type GamePhase =
  | 'lobby'
  | 'draw_ideology'
  | 'resolve_ideology'
  | 'buy_phase'
  | 'place_voters'
  | 'gerrymandering'
  | 'headline'
  | 'game_over';

export type AIDifficulty = 'easy' | 'medium' | 'hard';

export type ResourceType = 'campaignFunds' | 'mediaAttention' | 'publicTrust' | 'streetClout';

// ─── Resources ──────────────────────────────────────────────────────────────

export interface Resources {
  campaignFunds: number;
  mediaAttention: number;
  publicTrust: number;
  streetClout: number;
}

// ─── Board ──────────────────────────────────────────────────────────────────

export interface Zone {
  id: string;
  name: string;
  voterSlots: number;
  majorityThreshold: number;
  isVolatile: boolean;
  adjacentZones: string[];
  gridCol: number;
  gridRow: number;
}

export interface VoterToken {
  id: string;
  playerId: string;
  zoneId: string;
  isMajority: boolean;
}

// ─── Cards ──────────────────────────────────────────────────────────────────

export interface IdeologyCardChoice {
  text: string;
  ideologue: IdeologueType;
  resources: Partial<Resources>;
}

export interface IdeologyCard {
  id: string;
  question: string;
  context: string;
  choiceA: IdeologyCardChoice;
  choiceB: IdeologyCardChoice;
}

export interface HeadlineCard {
  id: string;
  headline: string;
  flavourText: string;
  effectDescription: string;
  effectType:
    | 'resource_all_gain'
    | 'resource_all_lose'
    | 'resource_leader_gain'
    | 'resource_last_gain'
    | 'voter_remove_zone'
    | 'voter_add_volatile'
    | 'skip_turn'
    | 'double_resources'
    | 'zone_freeze'
    | 'conspiracy_free'
    | 'majority_bonus';
  effectData: Record<string, unknown>;
}

export interface ConspiracyCard {
  id: string;
  name: string;
  description: string;
  flavourText: string;
  cost: Partial<Resources>;
  isInterrupt: boolean;
  effectType:
    | 'steal_resource'
    | 'remove_voter'
    | 'add_voter_self'
    | 'block_zone'
    | 'double_next_resources'
    | 'swap_voters'
    | 'peek_deck'
    | 'extra_turn'
    | 'nullify_majority'
    | 'resource_drain_all'
    | 'copy_ideology'
    | 'move_voter';
  effectData: Record<string, unknown>;
}

export interface VoterCard {
  id: string;
  name: string;
  pegs: 1 | 2 | 3;
  cost: Partial<Resources>;
  description: string;
}

// ─── Player ─────────────────────────────────────────────────────────────────

export interface IdeologueCounts {
  capitalist: number;
  showstopper: number;
  supremo: number;
  idealist: number;
}

export interface PowerState {
  capitalist: number[];  // thresholds already unlocked [3,6,9,12]
  showstopper: number[];
  supremo: number[];
  idealist: number[];
}

export interface Player {
  id: string;
  name: string;
  color: string;
  isAI: boolean;
  aiDifficulty?: AIDifficulty;
  isConnected: boolean;
  isReady: boolean;
  resources: Resources;
  ideologueCounts: IdeologueCounts;
  conspiracyHand: ConspiracyCard[];
  pendingVoterCards: VoterCard[];  // bought but not placed yet
  majorityVoterCount: number;
  powersUnlocked: PowerState;
  activeEffects: string[];  // e.g. 'double_resources', 'extra_turn'
}

// ─── Game State ──────────────────────────────────────────────────────────────

export interface ChatMessage {
  playerId: string;
  playerName: string;
  text: string;
  timestamp: number;
}

export interface LogEntry {
  text: string;
  type: 'action' | 'event' | 'system' | 'majority' | 'win';
  timestamp: number;
}

export interface GameState {
  id: string;
  phase: GamePhase;
  players: Player[];
  currentPlayerIndex: number;
  zones: Zone[];
  voterTokens: VoterToken[];
  ideologyDeck: IdeologyCard[];
  headlineDeck: HeadlineCard[];
  conspiracyDeck: ConspiracyCard[];
  discardPile: IdeologyCard[];
  currentIdeologyCard: IdeologyCard | null;
  currentHeadlineCard: HeadlineCard | null;
  availableConspiracyCards: ConspiracyCard[];   // face-up shop
  majorityHolders: Record<string, string>;       // zoneId -> playerId
  frozenZones: string[];                          // zone ids frozen by headline
  pendingGerrymander: string | null;              // zoneId if gerrymandering needed
  log: LogEntry[];
  chat: ChatMessage[];
  winner: string | null;
  turnNumber: number;
  hostId: string;
  gerrymanderedThisTurn: boolean;
}

// ─── Lobby ──────────────────────────────────────────────────────────────────

export interface LobbyPlayer {
  id: string;
  name: string;
  color: string;
  isReady: boolean;
  isAI: boolean;
  aiDifficulty?: AIDifficulty;
}

export interface LobbyState {
  roomCode: string;
  hostId: string;
  players: LobbyPlayer[];
  maxPlayers: number;
  gameStarted: boolean;
}

// ─── Socket Events ───────────────────────────────────────────────────────────

// Client → Server
export interface ClientEvents {
  create_room: (data: { playerName: string }) => void;
  join_room: (data: { roomCode: string; playerName: string }) => void;
  player_ready: (data: { ready: boolean }) => void;
  start_game: () => void;
  add_ai: (data: { difficulty: AIDifficulty }) => void;
  choose_ideology: (data: { choice: 'A' | 'B' }) => void;
  buy_voter_card: (data: { cardId: string }) => void;
  buy_conspiracy_card: (data: { cardId: string }) => void;
  place_voter: (data: { zoneId: string; voterCardId: string }) => void;
  play_conspiracy: (data: { cardId: string; targetPlayerId?: string; targetZoneId?: string }) => void;
  gerrymander: (data: { tokenId: string; toZoneId: string }) => void;
  end_buy_phase: () => void;
  end_place_phase: () => void;
  chat_message: (data: { text: string }) => void;
}

// Server → Client
export interface ServerEvents {
  room_created: (data: { roomCode: string; playerId: string; lobbyState: LobbyState }) => void;
  room_joined: (data: { playerId: string; lobbyState: LobbyState }) => void;
  lobby_updated: (data: { lobbyState: LobbyState }) => void;
  error: (data: { message: string }) => void;
  game_started: (data: { gameState: GameState }) => void;
  game_state: (data: { gameState: GameState }) => void;
  your_turn: (data: { phase: GamePhase }) => void;
  action_error: (data: { message: string }) => void;
  chat_message: (data: ChatMessage) => void;
  player_disconnected: (data: { playerId: string; playerName: string }) => void;
  player_reconnected: (data: { playerId: string; playerName: string }) => void;
}

// ─── Action Types ────────────────────────────────────────────────────────────

export type GameAction =
  | { type: 'CHOOSE_IDEOLOGY'; playerId: string; choice: 'A' | 'B' }
  | { type: 'BUY_VOTER_CARD'; playerId: string; cardId: string }
  | { type: 'BUY_CONSPIRACY_CARD'; playerId: string; cardId: string }
  | { type: 'PLACE_VOTER'; playerId: string; zoneId: string; voterCardId: string }
  | { type: 'PLAY_CONSPIRACY'; playerId: string; cardId: string; targetPlayerId?: string; targetZoneId?: string }
  | { type: 'GERRYMANDER'; playerId: string; tokenId: string; toZoneId: string }
  | { type: 'END_BUY_PHASE'; playerId: string }
  | { type: 'END_PLACE_PHASE'; playerId: string };
