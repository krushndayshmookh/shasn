import { createInitialGameState, drawIdeologyCard, applyAction, PLAYER_COLORS, GAME_CONFIG, advanceTurn, } from '@shasn/shared';
import { nanoid } from 'nanoid';
import { AIPlayer } from './AIPlayer';
export class GameManager {
    constructor() {
        this.rooms = new Map();
        this.socketToRoom = new Map();
    }
    createRoom(socketId, playerName) {
        const roomCode = nanoid(6).toUpperCase();
        const playerId = nanoid(12);
        const lobbyPlayer = {
            id: playerId,
            name: playerName,
            color: PLAYER_COLORS[0],
            isReady: false,
            isAI: false,
        };
        const lobby = {
            roomCode,
            hostId: playerId,
            players: [lobbyPlayer],
            maxPlayers: GAME_CONFIG.MAX_PLAYERS,
            gameStarted: false,
        };
        const room = {
            code: roomCode,
            hostId: playerId,
            lobby,
            gameState: null,
            aiPlayers: new Map(),
            socketToPlayerId: new Map([[socketId, playerId]]),
            playerIdToSocket: new Map([[playerId, socketId]]),
        };
        this.rooms.set(roomCode, room);
        this.socketToRoom.set(socketId, roomCode);
        return { room, playerId };
    }
    joinRoom(socketId, roomCode, playerName) {
        const room = this.rooms.get(roomCode.toUpperCase());
        if (!room)
            return null;
        if (room.lobby.players.length >= GAME_CONFIG.MAX_PLAYERS)
            return null;
        if (room.lobby.gameStarted)
            return null;
        const playerId = nanoid(12);
        const colorIndex = room.lobby.players.length;
        const lobbyPlayer = {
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
    addAIPlayer(roomCode, hostSocketId, difficulty) {
        const room = this.rooms.get(roomCode);
        if (!room)
            return null;
        const hostId = room.socketToPlayerId.get(hostSocketId);
        if (hostId !== room.hostId)
            return null;
        if (room.lobby.players.length >= GAME_CONFIG.MAX_PLAYERS)
            return null;
        const aiId = `ai_${nanoid(8)}`;
        const colorIndex = room.lobby.players.length;
        const diffNames = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
        const lobbyPlayer = {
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
    setReady(socketId, ready) {
        const roomCode = this.socketToRoom.get(socketId);
        if (!roomCode)
            return null;
        const room = this.rooms.get(roomCode);
        if (!room)
            return null;
        const playerId = room.socketToPlayerId.get(socketId);
        if (!playerId)
            return null;
        room.lobby = {
            ...room.lobby,
            players: room.lobby.players.map(p => p.id === playerId ? { ...p, isReady: ready } : p),
        };
        return room;
    }
    startGame(socketId) {
        const roomCode = this.socketToRoom.get(socketId);
        if (!roomCode)
            return null;
        const room = this.rooms.get(roomCode);
        if (!room)
            return null;
        const hostId = room.socketToPlayerId.get(socketId);
        if (hostId !== room.hostId)
            return { room, error: 'Only the host can start the game' };
        if (room.lobby.players.length < GAME_CONFIG.MIN_PLAYERS)
            return { room, error: `Need at least ${GAME_CONFIG.MIN_PLAYERS} players` };
        const allReady = room.lobby.players.every(p => p.isReady || p.isAI || p.id === room.hostId);
        if (!allReady)
            return { room, error: 'Not all players are ready' };
        const players = room.lobby.players.map(lp => ({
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
        }));
        const gameId = nanoid(12);
        room.gameState = createInitialGameState(gameId, players, room.hostId);
        room.lobby = { ...room.lobby, gameStarted: true };
        // Auto-draw first ideology card
        const { state: withCard } = drawIdeologyCard(room.gameState);
        room.gameState = withCard;
        return { room };
    }
    applyGameAction(socketId, action) {
        const roomCode = this.socketToRoom.get(socketId);
        if (!roomCode)
            return null;
        const room = this.rooms.get(roomCode);
        if (!room || !room.gameState)
            return null;
        const playerId = room.socketToPlayerId.get(socketId);
        if (!playerId)
            return null;
        // Validate it's the player's turn for non-interrupt actions
        const { type } = action;
        const isInterruptAction = type === 'PLAY_CONSPIRACY';
        if (!isInterruptAction) {
            const currentPlayer = room.gameState.players[room.gameState.currentPlayerIndex];
            if (currentPlayer.id !== playerId) {
                return { room, error: 'Not your turn' };
            }
        }
        const { state: newState, error } = applyAction(room.gameState, action);
        if (error)
            return { room, error };
        // After resolving action, if in draw_ideology phase with no card, draw one
        let finalState = newState;
        if (finalState.phase === 'draw_ideology' && !finalState.currentIdeologyCard && finalState.winner === null) {
            const { state: withCard } = drawIdeologyCard(finalState);
            finalState = withCard;
        }
        room.gameState = finalState;
        return { room };
    }
    handleDisconnect(socketId) {
        const roomCode = this.socketToRoom.get(socketId);
        if (!roomCode)
            return null;
        const room = this.rooms.get(roomCode);
        if (!room)
            return null;
        const playerId = room.socketToPlayerId.get(socketId);
        if (!playerId)
            return null;
        this.socketToRoom.delete(socketId);
        room.socketToPlayerId.delete(socketId);
        if (room.gameState) {
            room.gameState = {
                ...room.gameState,
                players: room.gameState.players.map(p => p.id === playerId ? { ...p, isConnected: false } : p),
            };
        }
        else {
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
            }
            else {
                room.gameState = state;
            }
        }
        return { room, playerId };
    }
    handleReconnect(socketId, roomCode, playerId) {
        const room = this.rooms.get(roomCode.toUpperCase());
        if (!room)
            return null;
        const player = room.gameState?.players.find(p => p.id === playerId)
            ?? room.lobby.players.find(p => p.id === playerId);
        if (!player)
            return null;
        room.socketToPlayerId.set(socketId, playerId);
        room.playerIdToSocket.set(playerId, socketId);
        this.socketToRoom.set(socketId, roomCode.toUpperCase());
        if (room.gameState) {
            room.gameState = {
                ...room.gameState,
                players: room.gameState.players.map(p => p.id === playerId ? { ...p, isConnected: true } : p),
            };
        }
        return room;
    }
    getRoom(socketId) {
        const roomCode = this.socketToRoom.get(socketId);
        if (!roomCode)
            return null;
        return this.rooms.get(roomCode) ?? null;
    }
    getRoomByCode(code) {
        return this.rooms.get(code.toUpperCase()) ?? null;
    }
    getAIPlayer(room, aiId) {
        return room.aiPlayers.get(aiId);
    }
    updateGameState(roomCode, state) {
        const room = this.rooms.get(roomCode);
        if (room)
            room.gameState = state;
    }
    getAllSocketIdsInRoom(room) {
        return Array.from(room.socketToPlayerId.keys());
    }
}
//# sourceMappingURL=GameManager.js.map