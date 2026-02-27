// ─── Core Enums ────────────────────────────────────────────────────────────

export type IdeologueType = 'capitalist' | 'showstopper' | 'supremo' | 'idealist';

export type GamePhase =
  | 'lobby'
  | 'choose_starting_resources'  // setup: each player picks their starting resources
  | 'draw_ideology'
  | 'resolve_ideology'
  | 'resource_discard'           // enforce 12-cap after ideology + passives
  | 'action_phase'               // free-form: buy, place, gerrymander, trade, coalition
  | 'between_turns'              // conspiracy-card window between turns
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
  volatileSlots: number[];  // 0-indexed slot indices that are volatile
  majorityThreshold: number;
  adjacentZones: string[];
  gridCol: number;
  gridRow: number;
}

export interface VoterToken {
  id: string;
  playerId: string;
  zoneId: string;
  slotIndex: number;       // which slot this voter occupies (0-indexed)
  isMajority: boolean;
  isVolatile: boolean;      // true if placed in a volatile slot — permanent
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
  cost: number;           // flat cost: 4 or 5 of ANY resources (any combination)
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
  markedResource?: ResourceType;  // for Idealist L4 Blind Faith discount
}

// ─── Coalition ───────────────────────────────────────────────────────────────

export interface Coalition {
  id: string;
  zoneId: string;
  players: [string, string];   // [proposerId, targetId]
  split: [number, number];     // point split when majority scored
  status: 'pending' | 'active' | 'withdrawn';
  proposedBy: string;
  exchangedCardType?: IdeologueType; // ideologue type exchanged
}

// ─── Trade ───────────────────────────────────────────────────────────────────

export interface PendingTrade {
  id: string;
  proposerId: string;
  targetId: string;
  offer: Partial<Resources>;
  request: Partial<Resources>;
  offerCardId?: string;
  requestCardId?: string;
}

// ─── Player ─────────────────────────────────────────────────────────────────

export interface IdeologueCounts {
  capitalist: number;
  showstopper: number;
  supremo: number;
  idealist: number;
}

export interface PowerState {
  capitalist: number[];  // thresholds already unlocked [4, 6]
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
  pendingVoterCards: VoterCard[];   // bought but not placed yet
  majorityVoterCount: number;       // sum of zone majorityThreshold values controlled
  powersUnlocked: PowerState;
  activeEffects: string[];          // e.g. 'double_resources', 'extra_turn'
  startingResourcesRemaining: number; // picks left in setup phase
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
  setupPlayerIndex: number;         // index of player currently picking starting resources
  zones: Zone[];
  voterTokens: VoterToken[];
  ideologyDeck: IdeologyCard[];
  headlineDeck: HeadlineCard[];
  conspiracyDeck: ConspiracyCard[];
  voteBankDeck: VoterCard[];        // shuffled 60-card deck
  hqMat: VoterCard[];              // 3 face-up vote bank cards
  discardPile: IdeologyCard[];
  currentIdeologyCard: IdeologyCard | null;
  pendingHeadlines: HeadlineCard[]; // queued headlines to resolve at end of turn
  availableConspiracyCards: ConspiracyCard[];   // face-up conspiracy shop
  majorityHolders: Record<string, string>;      // zoneId -> playerId (or 'coalition:<id>')
  coalitions: Coalition[];
  pendingTrades: PendingTrade[];
  frozenZones: string[];
  gerrymandersAvailable: number;    // moves available this turn (1 per majority, 2 with Idealist L6)
  gerrymandersUsedThisTurn: number; // moves used so far this turn
  powersUsedThisTurn: Record<string, number>; // 'capitalist_4' -> uses count
  cardsBoughtThisTurn: number;      // for Showman Echo Chamber tracking
  lastIdeologyGains: Partial<Resources> | null; // for copy_ideology conspiracy
  log: LogEntry[];
  chat: ChatMessage[];
  winner: string | null;
  turnNumber: number;
  hostId: string;
  isFinalRound: boolean;            // triggered when all voter slots filled
  finalRoundStartPlayerIndex: number | null; // player who triggered final round
  betweenTurnsPassed: string[];     // players who have passed during between_turns phase
  firstPlayerIndex: number;         // randomly selected first player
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

export type AIMode = 'autoplay' | 'step';

export interface LobbyState {
  roomCode: string;
  hostId: string;
  players: LobbyPlayer[];
  maxPlayers: number;
  gameStarted: boolean;
  aiMode: AIMode;
}

// ─── Socket Events ───────────────────────────────────────────────────────────

// Client → Server
export interface ClientEvents {
  create_room: (data: { playerName: string }) => void;
  join_room: (data: { roomCode: string; playerName: string }) => void;
  player_ready: (data: { ready: boolean }) => void;
  start_game: () => void;
  add_ai: (data: { difficulty: AIDifficulty }) => void;
  set_ai_mode: (data: { mode: AIMode }) => void;
  next_ai_step: () => void;
  choose_starting_resource: (data: { resource: ResourceType }) => void;
  choose_ideology: (data: { choice: 'A' | 'B' }) => void;
  discard_resources: (data: { toDiscard: Partial<Resources> }) => void;
  buy_voter_card: (data: { cardId: string }) => void;
  buy_conspiracy_card: (data: { cardId: string; payment: Partial<Resources> }) => void;
  place_voter: (data: { zoneId: string; voterCardId: string; slotIndex: number }) => void;
  play_conspiracy: (data: { cardId: string; targetPlayerId?: string; targetZoneId?: string; payment?: Partial<Resources> }) => void;
  gerrymander: (data: { tokenId: string; toZoneId: string }) => void;
  use_ideologue_power: (data: { ideologue: IdeologueType; level: number; targetPlayerId?: string; targetZoneId?: string; targetTokenId?: string; resourcesSpent?: Partial<Resources>; resourcesGained?: Partial<Resources> }) => void;
  propose_coalition: (data: { zoneId: string; targetPlayerId: string; split: [number, number] }) => void;
  accept_coalition: (data: { coalitionId: string }) => void;
  decline_coalition: (data: { coalitionId: string }) => void;
  withdraw_coalition: (data: { coalitionId: string }) => void;
  propose_trade: (data: { targetPlayerId: string; offer: Partial<Resources>; request: Partial<Resources>; offerCardId?: string; requestCardId?: string }) => void;
  accept_trade: (data: { tradeId: string }) => void;
  decline_trade: (data: { tradeId: string }) => void;
  end_turn: () => void;
  pass_between_turns: () => void;
  chat_message: (data: { text: string }) => void;
}

// Server → Client
export interface ServerEvents {
  room_created: (data: { roomCode: string; playerId: string; lobbyState: LobbyState }) => void;
  room_joined: (data: { playerId: string; lobbyState: LobbyState }) => void;
  lobby_updated: (data: { lobbyState: LobbyState }) => void;
  error: (data: { message: string }) => void;
  game_started: (data: { gameState: GameState; firstPlayerName: string }) => void;
  game_state: (data: { gameState: GameState }) => void;
  your_turn: (data: { phase: GamePhase }) => void;
  action_error: (data: { message: string }) => void;
  chat_message: (data: ChatMessage) => void;
  player_disconnected: (data: { playerId: string; playerName: string }) => void;
  player_reconnected: (data: { playerId: string; playerName: string }) => void;
  trade_proposed: (data: { trade: PendingTrade; proposerName: string }) => void;
  coalition_proposed: (data: { coalition: Coalition; proposerName: string }) => void;
  between_turns_start: (data: { timeoutMs: number; previousPlayerName: string }) => void;
  ai_waiting: (data: { playerName: string }) => void;
}

// ─── Action Types ────────────────────────────────────────────────────────────

export type GameAction =
  | { type: 'CHOOSE_STARTING_RESOURCE'; playerId: string; resource: ResourceType }
  | { type: 'CHOOSE_IDEOLOGY'; playerId: string; choice: 'A' | 'B' }
  | { type: 'DISCARD_RESOURCES'; playerId: string; toDiscard: Partial<Resources> }
  | { type: 'BUY_VOTER_CARD'; playerId: string; cardId: string }
  | { type: 'BUY_CONSPIRACY_CARD'; playerId: string; cardId: string; payment: Partial<Resources> }
  | { type: 'PLACE_VOTER'; playerId: string; zoneId: string; voterCardId: string; slotIndex: number }
  | { type: 'PLAY_CONSPIRACY'; playerId: string; cardId: string; targetPlayerId?: string; targetZoneId?: string }
  | { type: 'GERRYMANDER'; playerId: string; tokenId: string; toZoneId: string }
  | { type: 'USE_IDEOLOGUE_POWER'; playerId: string; ideologue: IdeologueType; level: number; targetPlayerId?: string; targetZoneId?: string; targetTokenId?: string; resourcesSpent?: Partial<Resources>; resourcesGained?: Partial<Resources> }
  | { type: 'PROPOSE_COALITION'; playerId: string; zoneId: string; targetPlayerId: string; split: [number, number] }
  | { type: 'ACCEPT_COALITION'; playerId: string; coalitionId: string }
  | { type: 'DECLINE_COALITION'; playerId: string; coalitionId: string }
  | { type: 'WITHDRAW_COALITION'; playerId: string; coalitionId: string }
  | { type: 'PROPOSE_TRADE'; playerId: string; targetPlayerId: string; offer: Partial<Resources>; request: Partial<Resources>; offerCardId?: string; requestCardId?: string }
  | { type: 'ACCEPT_TRADE'; playerId: string; tradeId: string }
  | { type: 'DECLINE_TRADE'; playerId: string; tradeId: string }
  | { type: 'END_TURN'; playerId: string }
  | { type: 'PASS_BETWEEN_TURNS'; playerId: string };
