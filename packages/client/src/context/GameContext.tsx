import React, { createContext, useContext, useReducer, useCallback, useRef, useEffect } from 'react';
import { io, Socket } from 'socket.io-client';
import type { GameState, LobbyState, ChatMessage, ResourceType, Resources, IdeologueType, AIMode } from '@shasn/shared';

// ─── State ────────────────────────────────────────────────────────────────────

export type AppView = 'home' | 'lobby' | 'game';

interface GameContextState {
  view: AppView;
  socket: Socket | null;
  playerId: string | null;
  roomCode: string | null;
  lobby: LobbyState | null;
  gameState: GameState | null;
  error: string | null;
  actionError: string | null;
  chatMessages: ChatMessage[];
  isConnected: boolean;
  notifications: Notification[];
  betweenTurnsTimeout: number | null;
  aiWaiting: string | null; // AI player name waiting for step
}

interface Notification {
  id: string;
  text: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

// ─── Actions ──────────────────────────────────────────────────────────────────

type Action =
  | { type: 'SET_SOCKET'; socket: Socket }
  | { type: 'SET_CONNECTED'; connected: boolean }
  | { type: 'ROOM_CREATED'; roomCode: string; playerId: string; lobby: LobbyState }
  | { type: 'ROOM_JOINED'; playerId: string; lobby: LobbyState }
  | { type: 'LOBBY_UPDATED'; lobby: LobbyState }
  | { type: 'GAME_STARTED'; gameState: GameState }
  | { type: 'GAME_STATE'; gameState: GameState }
  | { type: 'SET_ERROR'; error: string | null }
  | { type: 'SET_ACTION_ERROR'; error: string | null }
  | { type: 'CHAT_MESSAGE'; msg: ChatMessage }
  | { type: 'ADD_NOTIFICATION'; notification: Notification }
  | { type: 'REMOVE_NOTIFICATION'; id: string }
  | { type: 'SET_BETWEEN_TURNS_TIMEOUT'; timeout: number | null }
  | { type: 'SET_AI_WAITING'; playerName: string | null }
  | { type: 'RESET' };

function reducer(state: GameContextState, action: Action): GameContextState {
  switch (action.type) {
    case 'SET_SOCKET':
      return { ...state, socket: action.socket };
    case 'SET_CONNECTED':
      return { ...state, isConnected: action.connected };
    case 'ROOM_CREATED':
      return { ...state, roomCode: action.roomCode, playerId: action.playerId, lobby: action.lobby, view: 'lobby', error: null };
    case 'ROOM_JOINED':
      return { ...state, playerId: action.playerId, lobby: action.lobby, view: 'lobby', error: null };
    case 'LOBBY_UPDATED':
      return { ...state, lobby: action.lobby };
    case 'GAME_STARTED':
      return { ...state, gameState: action.gameState, view: 'game' };
    case 'GAME_STATE':
      return { ...state, gameState: action.gameState, aiWaiting: null };
    case 'SET_ERROR':
      return { ...state, error: action.error };
    case 'SET_ACTION_ERROR':
      return { ...state, actionError: action.error };
    case 'CHAT_MESSAGE':
      return { ...state, chatMessages: [...state.chatMessages.slice(-99), action.msg] };
    case 'ADD_NOTIFICATION':
      return { ...state, notifications: [...state.notifications, action.notification] };
    case 'REMOVE_NOTIFICATION':
      return { ...state, notifications: state.notifications.filter(n => n.id !== action.id) };
    case 'SET_BETWEEN_TURNS_TIMEOUT':
      return { ...state, betweenTurnsTimeout: action.timeout };
    case 'SET_AI_WAITING':
      return { ...state, aiWaiting: action.playerName };
    case 'RESET':
      return { ...initialState, socket: state.socket };
    default:
      return state;
  }
}

const initialState: GameContextState = {
  view: 'home',
  socket: null,
  playerId: null,
  roomCode: null,
  lobby: null,
  gameState: null,
  error: null,
  actionError: null,
  chatMessages: [],
  isConnected: false,
  notifications: [],
  betweenTurnsTimeout: null,
  aiWaiting: null,
};

// ─── Context ──────────────────────────────────────────────────────────────────

interface GameContextValue extends GameContextState {
  createRoom: (playerName: string) => void;
  joinRoom: (roomCode: string, playerName: string) => void;
  setReady: (ready: boolean) => void;
  startGame: () => void;
  addAI: (difficulty: 'easy' | 'medium' | 'hard') => void;
  chooseStartingResource: (resource: ResourceType) => void;
  chooseIdeology: (choice: 'A' | 'B') => void;
  discardResources: (toDiscard: Partial<Resources>) => void;
  buyVoterCard: (cardId: string) => void;
  buyConspiracyCard: (cardId: string, payment: Partial<Resources>) => void;
  placeVoter: (zoneId: string, voterCardId: string, slotIndex: number) => void;
  playConspiracy: (cardId: string, targetPlayerId?: string, targetZoneId?: string) => void;
  gerrymander: (tokenId: string, toZoneId: string) => void;
  useIdeologuePower: (ideologue: IdeologueType, level: number, opts?: {
    targetPlayerId?: string; targetZoneId?: string; targetTokenId?: string;
    resourcesSpent?: Partial<Resources>; resourcesGained?: Partial<Resources>;
  }) => void;
  proposeCoalition: (zoneId: string, targetPlayerId: string, split: [number, number]) => void;
  acceptCoalition: (coalitionId: string) => void;
  declineCoalition: (coalitionId: string) => void;
  withdrawCoalition: (coalitionId: string) => void;
  proposeTrade: (targetPlayerId: string, offer: Partial<Resources>, request: Partial<Resources>) => void;
  acceptTrade: (tradeId: string) => void;
  declineTrade: (tradeId: string) => void;
  endTurn: () => void;
  passBetweenTurns: () => void;
  sendChat: (text: string) => void;
  clearError: () => void;
  addNotification: (text: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  setAiMode: (mode: AIMode) => void;
  nextAiStep: () => void;
  myPlayer: ReturnType<typeof getMyPlayer>;
  isMyTurn: boolean;
  isMySetupTurn: boolean;
}

function getMyPlayer(state: GameContextState) {
  if (!state.gameState || !state.playerId) return null;
  return state.gameState.players.find(p => p.id === state.playerId) ?? null;
}

const GameContext = createContext<GameContextValue | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

// Dev: the server runs separately on :3001. Production build: the server also serves
// this page, so connect to the page's own origin unless VITE_SERVER_URL was set at build.
const SERVER_URL: string | undefined =
  import.meta.env.VITE_SERVER_URL || (import.meta.env.DEV ? 'http://localhost:3001' : undefined);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const socketRef = useRef<Socket | null>(null);
  const notifCounter = useRef(0);

  useEffect(() => {
    const socket = SERVER_URL ? io(SERVER_URL, { autoConnect: true }) : io({ autoConnect: true });
    socketRef.current = socket;
    dispatch({ type: 'SET_SOCKET', socket });

    socket.on('connect', () => dispatch({ type: 'SET_CONNECTED', connected: true }));
    socket.on('disconnect', () => dispatch({ type: 'SET_CONNECTED', connected: false }));

    socket.on('room_created', ({ roomCode, playerId, lobbyState }: { roomCode: string; playerId: string; lobbyState: LobbyState }) => {
      dispatch({ type: 'ROOM_CREATED', roomCode, playerId, lobby: lobbyState });
    });

    socket.on('room_joined', ({ playerId, lobbyState }: { playerId: string; lobbyState: LobbyState }) => {
      dispatch({ type: 'ROOM_JOINED', playerId, lobby: lobbyState });
    });

    socket.on('lobby_updated', ({ lobbyState }: { lobbyState: LobbyState }) => {
      dispatch({ type: 'LOBBY_UPDATED', lobby: lobbyState });
    });

    socket.on('game_started', ({ gameState }: { gameState: GameState }) => {
      dispatch({ type: 'GAME_STARTED', gameState });
      addNotificationDirect('Game started!', 'success');
    });

    socket.on('game_state', ({ gameState }: { gameState: GameState }) => {
      dispatch({ type: 'GAME_STATE', gameState });
    });

    socket.on('error', ({ message }: { message: string }) => {
      dispatch({ type: 'SET_ERROR', error: message });
    });

    socket.on('action_error', ({ message }: { message: string }) => {
      dispatch({ type: 'SET_ACTION_ERROR', error: message });
      setTimeout(() => dispatch({ type: 'SET_ACTION_ERROR', error: null }), 4000);
    });

    socket.on('chat_message', (msg: ChatMessage) => {
      dispatch({ type: 'CHAT_MESSAGE', msg });
    });

    socket.on('player_disconnected', ({ playerName }: { playerName: string }) => {
      addNotificationDirect(`${playerName} disconnected.`, 'warning');
    });

    socket.on('between_turns_start', ({ timeoutMs }: { timeoutMs: number }) => {
      dispatch({ type: 'SET_BETWEEN_TURNS_TIMEOUT', timeout: timeoutMs });
    });

    socket.on('trade_proposed', ({ proposerName }: { proposerName: string }) => {
      addNotificationDirect(`${proposerName} proposed a trade!`, 'info');
    });

    socket.on('coalition_proposed', ({ proposerName }: { proposerName: string }) => {
      addNotificationDirect(`${proposerName} proposed a coalition!`, 'info');
    });

    socket.on('ai_waiting', ({ playerName }: { playerName: string }) => {
      dispatch({ type: 'SET_AI_WAITING', playerName });
    });

    return () => { socket.disconnect(); };
  }, []);

  const emit = useCallback((event: string, data?: unknown) => {
    socketRef.current?.emit(event, data);
  }, []);

  const addNotificationDirect = (text: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    const id = `notif_${++notifCounter.current}`;
    dispatch({ type: 'ADD_NOTIFICATION', notification: { id, text, type } });
    setTimeout(() => dispatch({ type: 'REMOVE_NOTIFICATION', id }), 4000);
  };

  const addNotification = useCallback(addNotificationDirect, []);

  const value: GameContextValue = {
    ...state,
    myPlayer: getMyPlayer(state),
    isMyTurn: !!state.gameState && !!state.playerId &&
      state.gameState.players[state.gameState.currentPlayerIndex]?.id === state.playerId,
    isMySetupTurn: !!state.gameState && !!state.playerId &&
      state.gameState.phase === 'choose_starting_resources' &&
      state.gameState.players[state.gameState.setupPlayerIndex]?.id === state.playerId,

    createRoom: (playerName) => emit('create_room', { playerName }),
    joinRoom: (roomCode, playerName) => emit('join_room', { roomCode, playerName }),
    setReady: (ready) => emit('player_ready', { ready }),
    startGame: () => emit('start_game'),
    addAI: (difficulty) => emit('add_ai', { difficulty }),
    chooseStartingResource: (resource) => emit('choose_starting_resource', { resource }),
    chooseIdeology: (choice) => emit('choose_ideology', { choice }),
    discardResources: (toDiscard) => emit('discard_resources', { toDiscard }),
    buyVoterCard: (cardId) => emit('buy_voter_card', { cardId }),
    buyConspiracyCard: (cardId, payment) => emit('buy_conspiracy_card', { cardId, payment }),
    placeVoter: (zoneId, voterCardId, slotIndex) => emit('place_voter', { zoneId, voterCardId, slotIndex }),
    playConspiracy: (cardId, targetPlayerId, targetZoneId) =>
      emit('play_conspiracy', { cardId, targetPlayerId, targetZoneId }),
    gerrymander: (tokenId, toZoneId) => emit('gerrymander', { tokenId, toZoneId }),
    useIdeologuePower: (ideologue, level, opts) =>
      emit('use_ideologue_power', { ideologue, level, ...opts }),
    proposeCoalition: (zoneId, targetPlayerId, split) =>
      emit('propose_coalition', { zoneId, targetPlayerId, split }),
    acceptCoalition: (coalitionId) => emit('accept_coalition', { coalitionId }),
    declineCoalition: (coalitionId) => emit('decline_coalition', { coalitionId }),
    withdrawCoalition: (coalitionId) => emit('withdraw_coalition', { coalitionId }),
    proposeTrade: (targetPlayerId, offer, request) =>
      emit('propose_trade', { targetPlayerId, offer, request }),
    acceptTrade: (tradeId) => emit('accept_trade', { tradeId }),
    declineTrade: (tradeId) => emit('decline_trade', { tradeId }),
    endTurn: () => emit('end_turn'),
    passBetweenTurns: () => emit('pass_between_turns'),
    sendChat: (text) => emit('chat_message', { text }),
    clearError: () => dispatch({ type: 'SET_ERROR', error: null }),
    addNotification,
    setAiMode: (mode: AIMode) => emit('set_ai_mode', { mode }),
    nextAiStep: () => emit('next_ai_step'),
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
