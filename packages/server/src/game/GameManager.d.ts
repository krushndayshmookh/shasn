import type { GameState, LobbyState, AIDifficulty } from '@shasn/shared';
import { applyAction } from '@shasn/shared';
import { AIPlayer } from './AIPlayer';
export interface Room {
    code: string;
    hostId: string;
    lobby: LobbyState;
    gameState: GameState | null;
    aiPlayers: Map<string, AIPlayer>;
    socketToPlayerId: Map<string, string>;
    playerIdToSocket: Map<string, string>;
}
export declare class GameManager {
    private rooms;
    private socketToRoom;
    createRoom(socketId: string, playerName: string): {
        room: Room;
        playerId: string;
    };
    joinRoom(socketId: string, roomCode: string, playerName: string): {
        room: Room;
        playerId: string;
    } | null;
    addAIPlayer(roomCode: string, hostSocketId: string, difficulty: AIDifficulty): Room | null;
    setReady(socketId: string, ready: boolean): Room | null;
    startGame(socketId: string): {
        room: Room;
        error?: string;
    } | null;
    applyGameAction(socketId: string, action: Parameters<typeof applyAction>[1]): {
        room: Room;
        error?: string;
    } | null;
    handleDisconnect(socketId: string): {
        room: Room;
        playerId: string;
    } | null;
    handleReconnect(socketId: string, roomCode: string, playerId: string): Room | null;
    getRoom(socketId: string): Room | null;
    getRoomByCode(code: string): Room | null;
    getAIPlayer(room: Room, aiId: string): AIPlayer | undefined;
    updateGameState(roomCode: string, state: GameState): void;
    getAllSocketIdsInRoom(room: Room): string[];
}
//# sourceMappingURL=GameManager.d.ts.map