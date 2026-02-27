import React, { createContext, useContext, useReducer, useCallback, useRef, useEffect } from 'react';
import { io, Socket } from 'socket.io-client';
import type { GameState, LobbyState, ChatMessage } from '@shasn/shared';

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
      return { ...state, gameState: action.gameState };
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
};

// ─── Context ──────────────────────────────────────────────────────────────────

interface GameContextValue extends GameContextState {
  createRoom: (playerName: string) => void;
  joinRoom: (roomCode: string, playerName: string) => void;
  setReady: (ready: boolean) => void;
  startGame: () => void;
  addAI: (difficulty: 'easy' | 'medium' | 'hard') => void;
  chooseIdeology: (choice: 'A' | 'B') => void;
  buyVoterCard: (cardId: string) => void;
  buyConspiracyCard: (cardId: string) => void;
  endBuyPhase: () => void;
  placeVoter: (zoneId: string, voterCardId: string) => void;
  endPlacePhase: () => void;
  playConspiracy: (cardId: string, targetPlayerId?: string, targetZoneId?: string) => void;
  gerrymander: (tokenId: string, toZoneId: string) => void;
  sendChat: (text: string) => void;
  clearError: () => void;
  addNotification: (text: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  myPlayer: ReturnType<typeof getMyPlayer>;
  isMyTurn: boolean;
}

function getMyPlayer(state: GameContextState) {
  if (!state.gameState || !state.playerId) return null;
  return state.gameState.players.find(p => p.id === state.playerId) ?? null;
}

const GameContext = createContext<GameContextValue | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

const SERVER_URL = 'http://localhost:3001';

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const socketRef = useRef<Socket | null>(null);
  const notifCounter = useRef(0);

  // Initialise socket on mount
  useEffect(() => {
    const socket = io(SERVER_URL, { autoConnect: true });
    socketRef.current = socket;
    dispatch({ type: 'SET_SOCKET', socket });

    socket.on('connect', () => dispatch({ type: 'SET_CONNECTED', connected: true }));
    socket.on('disconnect', () => dispatch({ type: 'SET_CONNECTED', connected: false }));

    socket.on('room_created', ({ roomCode, playerId, lobbyState }) => {
      dispatch({ type: 'ROOM_CREATED', roomCode, playerId, lobby: lobbyState });
    });

    socket.on('room_joined', ({ playerId, lobbyState }) => {
      dispatch({ type: 'ROOM_JOINED', playerId, lobby: lobbyState });
    });

    socket.on('lobby_updated', ({ lobbyState }) => {
      dispatch({ type: 'LOBBY_UPDATED', lobby: lobbyState });
    });

    socket.on('game_started', ({ gameState }) => {
      dispatch({ type: 'GAME_STARTED', gameState });
      dispatch({ type: 'ADD_NOTIFICATION', notification: { id: 'gs', text: 'Game started!', type: 'success' } });
    });

    socket.on('game_state', ({ gameState }) => {
      dispatch({ type: 'GAME_STATE', gameState });
    });

    socket.on('error', ({ message }) => {
      dispatch({ type: 'SET_ERROR', error: message });
    });

    socket.on('action_error', ({ message }) => {
      dispatch({ type: 'SET_ACTION_ERROR', error: message });
      setTimeout(() => dispatch({ type: 'SET_ACTION_ERROR', error: null }), 4000);
    });

    socket.on('chat_message', (msg: ChatMessage) => {
      dispatch({ type: 'CHAT_MESSAGE', msg });
    });

    socket.on('player_disconnected', ({ playerName }) => {
      addNotification(`${playerName} disconnected.`, 'warning');
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const emit = useCallback((event: string, data?: unknown) => {
    socketRef.current?.emit(event, data);
  }, []);

  const addNotification = useCallback((text: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    const id = `notif_${++notifCounter.current}`;
    dispatch({ type: 'ADD_NOTIFICATION', notification: { id, text, type } });
    setTimeout(() => dispatch({ type: 'REMOVE_NOTIFICATION', id }), 4000);
  }, []);

  const value: GameContextValue = {
    ...state,
    myPlayer: getMyPlayer(state),
    isMyTurn: !!state.gameState && !!state.playerId &&
      state.gameState.players[state.gameState.currentPlayerIndex]?.id === state.playerId,

    createRoom: (playerName) => emit('create_room', { playerName }),
    joinRoom: (roomCode, playerName) => emit('join_room', { roomCode, playerName }),
    setReady: (ready) => emit('player_ready', { ready }),
    startGame: () => emit('start_game'),
    addAI: (difficulty) => emit('add_ai', { difficulty }),
    chooseIdeology: (choice) => emit('choose_ideology', { choice }),
    buyVoterCard: (cardId) => emit('buy_voter_card', { cardId }),
    buyConspiracyCard: (cardId) => emit('buy_conspiracy_card', { cardId }),
    endBuyPhase: () => emit('end_buy_phase'),
    placeVoter: (zoneId, voterCardId) => emit('place_voter', { zoneId, voterCardId }),
    endPlacePhase: () => emit('end_place_phase'),
    playConspiracy: (cardId, targetPlayerId, targetZoneId) =>
      emit('play_conspiracy', { cardId, targetPlayerId, targetZoneId }),
    gerrymander: (tokenId, toZoneId) => emit('gerrymander', { tokenId, toZoneId }),
    sendChat: (text) => emit('chat_message', { text }),
    clearError: () => dispatch({ type: 'SET_ERROR', error: null }),
    addNotification,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
