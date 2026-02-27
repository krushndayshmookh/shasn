import type { Server, Socket } from 'socket.io';
import type { GameManager, Room } from '../game/GameManager';
import type { GameState } from '@shasn/shared';
import {
  applyAction,
  drawIdeologyCard,
  advanceTurn,
  GAME_CONFIG,
} from '@shasn/shared';

function broadcastGameState(io: Server, room: Room): void {
  if (!room.gameState) return;
  for (const sid of room.socketToPlayerId.keys()) {
    io.to(sid).emit('game_state', { gameState: room.gameState });
  }
}

function broadcastLobby(io: Server, room: Room): void {
  for (const sid of room.socketToPlayerId.keys()) {
    io.to(sid).emit('lobby_updated', { lobbyState: room.lobby });
  }
}

function applyAutoDrawCard(state: GameState): GameState {
  if (state.phase === 'draw_ideology' && !state.currentIdeologyCard && state.winner === null) {
    const { state: withCard } = drawIdeologyCard(state);
    return withCard;
  }
  return state;
}

async function runAITurns(io: Server, room: Room): Promise<void> {
  let safety = 0;
  while (room.gameState && !room.gameState.winner && safety < 60) {
    safety++;

    const gs = room.gameState;
    const currentPlayer = gs.players[gs.currentPlayerIndex];
    if (!currentPlayer.isAI) break;

    const ai = room.aiPlayers.get(currentPlayer.id);
    if (!ai) break;

    await delay(GAME_CONFIG.AI_TURN_DELAY_MS);

    const aiAction = ai.decideAction(room.gameState);

    let gameAction: Parameters<typeof applyAction>[1] | null = null;

    switch (aiAction.type) {
      case 'choose_ideology':
        gameAction = { type: 'CHOOSE_IDEOLOGY', playerId: currentPlayer.id, choice: aiAction.choice };
        break;
      case 'buy_voter_card':
        gameAction = { type: 'BUY_VOTER_CARD', playerId: currentPlayer.id, cardId: aiAction.cardId };
        break;
      case 'buy_conspiracy_card':
        gameAction = { type: 'BUY_CONSPIRACY_CARD', playerId: currentPlayer.id, cardId: aiAction.cardId };
        break;
      case 'end_buy_phase':
        gameAction = { type: 'END_BUY_PHASE', playerId: currentPlayer.id };
        break;
      case 'place_voter':
        gameAction = { type: 'PLACE_VOTER', playerId: currentPlayer.id, zoneId: aiAction.zoneId, voterCardId: aiAction.voterCardId };
        break;
      case 'end_place_phase':
        gameAction = { type: 'END_PLACE_PHASE', playerId: currentPlayer.id };
        break;
      case 'gerrymander':
        gameAction = { type: 'GERRYMANDER', playerId: currentPlayer.id, tokenId: aiAction.tokenId, toZoneId: aiAction.toZoneId };
        break;
      case 'skip_gerrymander':
        gameAction = { type: 'END_PLACE_PHASE', playerId: currentPlayer.id };
        break;
    }

    if (!gameAction) break;

    const { state: newState, error } = applyAction(room.gameState, gameAction);
    if (error) {
      console.warn(`[AI] Action error for ${currentPlayer.name}: ${error}`);
      const { state: advanced } = advanceTurn(room.gameState);
      room.gameState = applyAutoDrawCard(advanced);
      break;
    }

    room.gameState = applyAutoDrawCard(newState);
    broadcastGameState(io, room);

    if (room.gameState.winner) break;

    const nextPlayer = room.gameState.players[room.gameState.currentPlayerIndex];
    if (!nextPlayer.isAI) break;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function registerHandlers(io: Server, socket: Socket, gm: GameManager): void {

  socket.on('create_room', ({ playerName }: { playerName: string }) => {
    if (!playerName?.trim()) {
      socket.emit('error', { message: 'Player name required' });
      return;
    }
    const { room, playerId } = gm.createRoom(socket.id, playerName.trim());
    socket.join(room.code);
    socket.emit('room_created', { roomCode: room.code, playerId, lobbyState: room.lobby });
  });

  socket.on('join_room', ({ roomCode, playerName }: { roomCode: string; playerName: string }) => {
    if (!playerName?.trim() || !roomCode?.trim()) {
      socket.emit('error', { message: 'Room code and player name required' });
      return;
    }
    const result = gm.joinRoom(socket.id, roomCode.trim(), playerName.trim());
    if (!result) {
      socket.emit('error', { message: 'Room not found, full, or game already started' });
      return;
    }
    socket.join(result.room.code);
    socket.emit('room_joined', { playerId: result.playerId, lobbyState: result.room.lobby });
    socket.to(result.room.code).emit('lobby_updated', { lobbyState: result.room.lobby });
    io.to(result.room.code).emit('chat_message', {
      playerId: 'system',
      playerName: 'System',
      text: `${playerName.trim()} joined the room.`,
      timestamp: Date.now(),
    });
  });

  socket.on('add_ai', ({ difficulty }: { difficulty: 'easy' | 'medium' | 'hard' }) => {
    const room = gm.getRoom(socket.id);
    if (!room) return;
    const updated = gm.addAIPlayer(room.code, socket.id, difficulty);
    if (!updated) {
      socket.emit('error', { message: 'Cannot add AI player' });
      return;
    }
    io.to(updated.code).emit('lobby_updated', { lobbyState: updated.lobby });
  });

  socket.on('player_ready', ({ ready }: { ready: boolean }) => {
    const room = gm.setReady(socket.id, ready);
    if (!room) return;
    broadcastLobby(io, room);
  });

  socket.on('start_game', async () => {
    const result = gm.startGame(socket.id);
    if (!result) return;
    if (result.error) {
      socket.emit('error', { message: result.error });
      return;
    }
    const { room } = result;
    io.to(room.code).emit('game_started', { gameState: room.gameState });
    broadcastGameState(io, room);

    if (room.gameState?.players[0]?.isAI) {
      await runAITurns(io, room);
      broadcastGameState(io, room);
    }
  });

  const handleAction = async (action: Parameters<typeof applyAction>[1]) => {
    const room = gm.getRoom(socket.id);
    if (!room || !room.gameState) return;

    const playerId = room.socketToPlayerId.get(socket.id);
    if (!playerId) return;

    const isInterrupt = action.type === 'PLAY_CONSPIRACY';
    if (!isInterrupt) {
      const currentPlayer = room.gameState.players[room.gameState.currentPlayerIndex];
      if (currentPlayer.id !== playerId) {
        socket.emit('action_error', { message: 'Not your turn' });
        return;
      }
    }

    const { state: newState, error } = applyAction(room.gameState, action);
    if (error) {
      socket.emit('action_error', { message: error });
      return;
    }

    room.gameState = applyAutoDrawCard(newState);
    gm.updateGameState(room.code, room.gameState);
    broadcastGameState(io, room);

    if (room.gameState.winner) return;

    const nextPlayer = room.gameState.players[room.gameState.currentPlayerIndex];
    if (nextPlayer.isAI) {
      await runAITurns(io, room);
      broadcastGameState(io, room);
    }
  };

  socket.on('choose_ideology', ({ choice }: { choice: 'A' | 'B' }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'CHOOSE_IDEOLOGY', playerId, choice });
  });

  socket.on('buy_voter_card', ({ cardId }: { cardId: string }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'BUY_VOTER_CARD', playerId, cardId });
  });

  socket.on('buy_conspiracy_card', ({ cardId }: { cardId: string }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'BUY_CONSPIRACY_CARD', playerId, cardId });
  });

  socket.on('end_buy_phase', () => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'END_BUY_PHASE', playerId });
  });

  socket.on('place_voter', ({ zoneId, voterCardId }: { zoneId: string; voterCardId: string }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'PLACE_VOTER', playerId, zoneId, voterCardId });
  });

  socket.on('end_place_phase', () => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'END_PLACE_PHASE', playerId });
  });

  socket.on('play_conspiracy', ({
    cardId, targetPlayerId, targetZoneId,
  }: { cardId: string; targetPlayerId?: string; targetZoneId?: string }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'PLAY_CONSPIRACY', playerId, cardId, targetPlayerId, targetZoneId });
  });

  socket.on('gerrymander', ({ tokenId, toZoneId }: { tokenId: string; toZoneId: string }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'GERRYMANDER', playerId, tokenId, toZoneId });
  });

  socket.on('chat_message', ({ text }: { text: string }) => {
    const room = gm.getRoom(socket.id);
    if (!room) return;
    const playerId = room.socketToPlayerId.get(socket.id);
    if (!playerId) return;

    const playerName = room.gameState?.players.find(p => p.id === playerId)?.name
      ?? room.lobby.players.find(p => p.id === playerId)?.name
      ?? 'Unknown';

    const msg = { playerId, playerName, text: text.slice(0, 200), timestamp: Date.now() };

    if (room.gameState) {
      room.gameState = { ...room.gameState, chat: [...room.gameState.chat.slice(-99), msg] };
      gm.updateGameState(room.code, room.gameState);
    }
    io.to(room.code).emit('chat_message', msg);
  });

  socket.on('disconnect', () => {
    const result = gm.handleDisconnect(socket.id);
    if (!result) return;
    const { room, playerId } = result;
    const playerName = room.gameState?.players.find(p => p.id === playerId)?.name ?? 'A player';
    io.to(room.code).emit('player_disconnected', { playerId, playerName });
    if (room.gameState) broadcastGameState(io, room);
    else broadcastLobby(io, room);
  });
}
