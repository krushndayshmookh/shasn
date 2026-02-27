import type { GameState, Player, LobbyState, LobbyPlayer, AIDifficulty, ResourceType } from '@shasn/shared';
import {
  createInitialGameState,
  drawIdeologyCard,
  applyAction,
  checkWinCondition,
  PLAYER_COLORS,
  GAME_CONFIG,
  addLog,
  advanceTurn,
} from '@shasn/shared';
import { nanoid } from 'nanoid';
import { AIPlayer } from './AIPlayer';

export interface Room {
  code: string;
  hostId: string;
  lobby: LobbyState;
  gameState: GameState | null;
  aiPlayers: Map<string, AIPlayer>;
  socketToPlayerId: Map<string, string>;
  playerIdToSocket: Map<string, string>;
  betweenTurnsTimer: ReturnType<typeof setTimeout> | null;
}

export class GameManager {
  private rooms: Map<string, Room> = new Map();
  private socketToRoom: Map<string, string> = new Map();

  createRoom(socketId: string, playerName: string): { room: Room; playerId: string } {
    const roomCode = nanoid(6).toUpperCase();
    const playerId = nanoid(12);

    const lobbyPlayer: LobbyPlayer = {
      id: playerId,
      name: playerName,
      color: PLAYER_COLORS[0],
      isReady: false,
      isAI: false,
    };

    const lobby: LobbyState = {
      roomCode,
      hostId: playerId,
      players: [lobbyPlayer],
      maxPlayers: GAME_CONFIG.MAX_PLAYERS,
      gameStarted: false,
      aiMode: 'autoplay',
    };

    const room: Room = {
      code: roomCode,
      hostId: playerId,
      lobby,
      gameState: null,
      aiPlayers: new Map(),
      socketToPlayerId: new Map([[socketId, playerId]]),
      playerIdToSocket: new Map([[playerId, socketId]]),
      betweenTurnsTimer: null,
    };

    this.rooms.set(roomCode, room);
    this.socketToRoom.set(socketId, roomCode);

    return { room, playerId };
  }

  joinRoom(socketId: string, roomCode: string, playerName: string): { room: Room; playerId: string } | null {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) return null;
    if (room.lobby.players.length >= GAME_CONFIG.MAX_PLAYERS) return null;
    if (room.lobby.gameStarted) return null;

    const playerId = nanoid(12);
    const colorIndex = room.lobby.players.length;

    const lobbyPlayer: LobbyPlayer = {
      id: playerId,
      name: playerName,
      color: PLAYER_COLORS[colorIndex] ?? '#aaaaaa',
      isReady: false,
      isAI: false,
    };

    room.lobby = {
      ...room.lobby,
      players: [...room.lobby.players, lobbyPlayer],
    };

    room.socketToPlayerId.set(socketId, playerId);
    room.playerIdToSocket.set(playerId, socketId);
    this.socketToRoom.set(socketId, roomCode.toUpperCase());

    return { room, playerId };
  }

  addAIPlayer(roomCode: string, hostSocketId: string, difficulty: AIDifficulty): Room | null {
    const room = this.rooms.get(roomCode);
    if (!room) return null;
    const hostId = room.socketToPlayerId.get(hostSocketId);
    if (hostId !== room.hostId) return null;
    if (room.lobby.players.length >= GAME_CONFIG.MAX_PLAYERS) return null;

    const aiId = `ai_${nanoid(8)}`;
    const colorIndex = room.lobby.players.length;
    const diffNames: Record<AIDifficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

    const lobbyPlayer: LobbyPlayer = {
      id: aiId,
      name: `AI Bot (${diffNames[difficulty]})`,
      color: PLAYER_COLORS[colorIndex] ?? '#aaaaaa',
      isReady: true,
      isAI: true,
      aiDifficulty: difficulty,
    };

    room.lobby = {
      ...room.lobby,
      players: [...room.lobby.players, lobbyPlayer],
    };

    const ai = new AIPlayer(aiId, difficulty);
    room.aiPlayers.set(aiId, ai);

    return room;
  }

  setReady(socketId: string, ready: boolean): Room | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;
    const room = this.rooms.get(roomCode);
    if (!room) return null;
    const playerId = room.socketToPlayerId.get(socketId);
    if (!playerId) return null;

    room.lobby = {
      ...room.lobby,
      players: room.lobby.players.map(p =>
        p.id === playerId ? { ...p, isReady: ready } : p
      ),
    };
    return room;
  }

  startGame(socketId: string): { room: Room; error?: string } | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;
    const room = this.rooms.get(roomCode);
    if (!room) return null;

    const hostId = room.socketToPlayerId.get(socketId);
    if (hostId !== room.hostId) return { room, error: 'Only the host can start the game' };
    if (room.lobby.players.length < GAME_CONFIG.MIN_PLAYERS) return { room, error: `Need at least ${GAME_CONFIG.MIN_PLAYERS} players` };

    const allReady = room.lobby.players.every(p => p.isReady || p.isAI || p.id === room.hostId);
    if (!allReady) return { room, error: 'Not all players are ready' };

    const players: Player[] = room.lobby.players.map(lp => ({
      id: lp.id,
      name: lp.name,
      color: lp.color,
      isAI: lp.isAI,
      aiDifficulty: lp.aiDifficulty,
      isConnected: true,
      isReady: true,
      resources: { campaignFunds: 0, mediaAttention: 0, publicTrust: 0, streetClout: 0 },
      ideologueCounts: { capitalist: 0, showstopper: 0, supremo: 0, idealist: 0 },
      conspiracyHand: [],
      pendingVoterCards: [],
      majorityVoterCount: 0,
      powersUnlocked: { capitalist: [], showstopper: [], supremo: [], idealist: [] },
      activeEffects: [],
      startingResourcesRemaining: 0, // will be set in createInitialGameState
    }));

    const gameId = nanoid(12);
    room.gameState = createInitialGameState(gameId, players, room.hostId);
    room.lobby = { ...room.lobby, gameStarted: true };

    return { room };
  }

  applyGameAction(
    socketId: string,
    action: Parameters<typeof applyAction>[1],
    allowAnyPlayer = false
  ): { room: Room; error?: string } | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;
    const room = this.rooms.get(roomCode);
    if (!room || !room.gameState) return null;

    const playerId = room.socketToPlayerId.get(socketId);
    if (!playerId) return null;

    // Validate it's the player's turn for non-interrupt/non-setup actions
    if (!allowAnyPlayer) {
      const { type } = action;
      const isInterruptAction = type === 'PLAY_CONSPIRACY' || type === 'PASS_BETWEEN_TURNS'
        || type === 'ACCEPT_TRADE' || type === 'DECLINE_TRADE'
        || type === 'ACCEPT_COALITION' || type === 'DECLINE_COALITION';

      if (!isInterruptAction) {
        const currentPlayer = room.gameState.players[room.gameState.currentPlayerIndex];
        if (currentPlayer.id !== playerId) {
          return { room, error: 'Not your turn' };
        }
      }

      // For choose_starting_resources, only the setupPlayerIndex player can pick
      if (type === 'CHOOSE_STARTING_RESOURCE') {
        const setupPlayer = room.gameState.players[room.gameState.setupPlayerIndex];
        if (setupPlayer.id !== playerId) {
          return { room, error: 'Not your turn to pick starting resources' };
        }
      }
    }

    const { state: newState, error } = applyAction(room.gameState, action);
    if (error) return { room, error };

    // After resolving action, if in draw_ideology phase with no card, draw one
    let finalState = newState;
    if (finalState.phase === 'draw_ideology' && !finalState.currentIdeologyCard && finalState.winner === null) {
      const { state: withCard } = drawIdeologyCard(finalState);
      finalState = withCard;
    }

    room.gameState = finalState;
    return { room };
  }

  handleDisconnect(socketId: string): { room: Room; playerId: string } | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;
    const room = this.rooms.get(roomCode);
    if (!room) return null;

    const playerId = room.socketToPlayerId.get(socketId);
    if (!playerId) return null;

    this.socketToRoom.delete(socketId);
    room.socketToPlayerId.delete(socketId);

    if (room.gameState) {
      room.gameState = {
        ...room.gameState,
        players: room.gameState.players.map(p =>
          p.id === playerId ? { ...p, isConnected: false } : p
        ),
      };
    } else {
      room.lobby = {
        ...room.lobby,
        players: room.lobby.players.filter(p => p.id !== playerId),
      };
      room.playerIdToSocket.delete(playerId);
    }

    // If game is in progress and disconnected player's turn, advance
    if (room.gameState && room.gameState.players[room.gameState.currentPlayerIndex].id === playerId) {
      const { state } = advanceTurn(room.gameState);
      if (state.phase === 'draw_ideology' && !state.currentIdeologyCard) {
        const { state: withCard } = drawIdeologyCard(state);
        room.gameState = withCard;
      } else {
        room.gameState = state;
      }
    }

    return { room, playerId };
  }

  handleReconnect(socketId: string, roomCode: string, playerId: string): Room | null {
    const room = this.rooms.get(roomCode.toUpperCase());
    if (!room) return null;

    const player = room.gameState?.players.find(p => p.id === playerId)
      ?? room.lobby.players.find(p => p.id === playerId);
    if (!player) return null;

    room.socketToPlayerId.set(socketId, playerId);
    room.playerIdToSocket.set(playerId, socketId);
    this.socketToRoom.set(socketId, roomCode.toUpperCase());

    if (room.gameState) {
      room.gameState = {
        ...room.gameState,
        players: room.gameState.players.map(p =>
          p.id === playerId ? { ...p, isConnected: true } : p
        ),
      };
    }

    return room;
  }

  getRoom(socketId: string): Room | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;
    return this.rooms.get(roomCode) ?? null;
  }

  getRoomByCode(code: string): Room | null {
    return this.rooms.get(code.toUpperCase()) ?? null;
  }

  getAIPlayer(room: Room, aiId: string): AIPlayer | undefined {
    return room.aiPlayers.get(aiId);
  }

  updateGameState(roomCode: string, state: GameState): void {
    const room = this.rooms.get(roomCode);
    if (room) room.gameState = state;
  }

  getAllSocketIdsInRoom(room: Room): string[] {
    return Array.from(room.socketToPlayerId.keys());
  }
}
