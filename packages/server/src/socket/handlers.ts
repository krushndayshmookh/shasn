import type { Server, Socket } from 'socket.io';
import type { GameManager, Room } from '../game/GameManager';
import type { GameState, Resources, ResourceType } from '@shasn/shared';
import {
  applyAction,
  drawIdeologyCard,
  advanceTurn,
  GAME_CONFIG,
  ZONES,
} from '@shasn/shared';
import { AIPlayer } from '../game/AIPlayer';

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
  const stepMode = room.lobby.aiMode === 'step';
  let safety = 0;
  while (room.gameState && !room.gameState.winner && safety < 80) {
    safety++;

    const gs = room.gameState;
    const currentPlayer = gs.players[gs.currentPlayerIndex];

    // Skip between_turns for AI (they auto-pass)
    if (gs.phase === 'between_turns') {
      const { state: advanced } = advanceTurn(gs);
      room.gameState = applyAutoDrawCard(advanced);
      broadcastGameState(io, room);
      if (stepMode && !room.gameState.winner) {
        const next = room.gameState.players[room.gameState.currentPlayerIndex];
        if (next.isAI) { io.to(room.code).emit('ai_waiting', { playerName: next.name }); return; }
      }
      if (!room.gameState.winner) {
        const next = room.gameState.players[room.gameState.currentPlayerIndex];
        if (!next.isAI) break;
      }
      continue;
    }

    // For choose_starting_resources, handle the setup player
    if (gs.phase === 'choose_starting_resources') {
      const setupPlayer = gs.players[gs.setupPlayerIndex];
      if (!setupPlayer.isAI) break;
      const ai = room.aiPlayers.get(setupPlayer.id);
      if (!ai) break;
      await delay(500);
      const aiAction = ai.decideAction(room.gameState);
      if (aiAction.type !== 'choose_starting_resource') break;
      const { state: newState, error } = applyAction(room.gameState, {
        type: 'CHOOSE_STARTING_RESOURCE',
        playerId: setupPlayer.id,
        resource: aiAction.resource,
      });
      if (error) break;
      room.gameState = newState.phase === 'draw_ideology' ? applyAutoDrawCard(newState) : newState;
      broadcastGameState(io, room);
      if (stepMode) {
        const np = room.gameState.phase === 'choose_starting_resources'
          ? room.gameState.players[room.gameState.setupPlayerIndex]
          : room.gameState.players[room.gameState.currentPlayerIndex];
        if (np?.isAI) { io.to(room.code).emit('ai_waiting', { playerName: np.name }); return; }
        break;
      }
      continue;
    }

    if (!currentPlayer.isAI) break;

    const ai = room.aiPlayers.get(currentPlayer.id);
    if (!ai) break;

    await delay(stepMode ? 300 : GAME_CONFIG.AI_TURN_DELAY_MS);

    const aiAction = ai.decideAction(room.gameState);

    let gameAction: Parameters<typeof applyAction>[1] | null = null;

    switch (aiAction.type) {
      case 'choose_ideology':
        gameAction = { type: 'CHOOSE_IDEOLOGY', playerId: currentPlayer.id, choice: aiAction.choice };
        break;
      case 'discard_resources':
        gameAction = { type: 'DISCARD_RESOURCES', playerId: currentPlayer.id, toDiscard: aiAction.toDiscard };
        break;
      case 'buy_voter_card':
        gameAction = { type: 'BUY_VOTER_CARD', playerId: currentPlayer.id, cardId: aiAction.cardId };
        break;
      case 'buy_conspiracy_card':
        gameAction = { type: 'BUY_CONSPIRACY_CARD', playerId: currentPlayer.id, cardId: aiAction.cardId, payment: aiAction.payment };
        break;
      case 'place_voter': {
        const aiZone = ZONES.find(z => z.id === aiAction.zoneId);
        const occupied = new Set(
          (room.gameState?.voterTokens ?? []).filter(t => t.zoneId === aiAction.zoneId).map(t => t.slotIndex)
        );
        let aiSlot = 0;
        if (aiZone) {
          for (let s = 0; s < aiZone.voterSlots; s++) {
            if (!occupied.has(s)) { aiSlot = s; break; }
          }
        }
        gameAction = { type: 'PLACE_VOTER', playerId: currentPlayer.id, zoneId: aiAction.zoneId, voterCardId: aiAction.voterCardId, slotIndex: aiSlot };
        break;
      }
      case 'gerrymander':
        gameAction = { type: 'GERRYMANDER', playerId: currentPlayer.id, tokenId: aiAction.tokenId, toZoneId: aiAction.toZoneId };
        break;
      case 'end_turn':
        gameAction = { type: 'END_TURN', playerId: currentPlayer.id };
        break;
      case 'pass_between_turns':
        gameAction = { type: 'PASS_BETWEEN_TURNS', playerId: currentPlayer.id };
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

    // In step mode, pause after each AI action
    if (stepMode) {
      const np = room.gameState.players[room.gameState.currentPlayerIndex];
      if (np.isAI || room.gameState.phase === 'between_turns') {
        io.to(room.code).emit('ai_waiting', { playerName: np.name });
      }
      return;
    }

    // Check if next player is also AI
    const nextPlayer = room.gameState.players[room.gameState.currentPlayerIndex];
    const isNextAI = nextPlayer.isAI;

    // For between_turns, all human players need to act; if current turn just ended
    if (room.gameState.phase === 'between_turns') {
      // Auto-pass for AI players during between_turns
      continue;
    }

    if (!isNextAI) break;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Clear any running between-turns timer
function clearBetweenTurnsTimer(room: Room): void {
  if (room.betweenTurnsTimer) {
    clearTimeout(room.betweenTurnsTimer);
    room.betweenTurnsTimer = null;
  }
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

  socket.on('set_ai_mode', ({ mode }: { mode: 'autoplay' | 'step' }) => {
    const room = gm.getRoom(socket.id);
    if (!room) return;
    if (socket.id !== room.hostId) return; // host only
    room.lobby.aiMode = mode;
    io.to(room.code).emit('lobby_updated', { lobbyState: room.lobby });
  });

  socket.on('next_ai_step', async () => {
    const room = gm.getRoom(socket.id);
    if (!room || !room.gameState || room.lobby.aiMode !== 'step') return;
    await runAITurns(io, room);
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
    const firstPlayer = room.gameState?.players[0];
    io.to(room.code).emit('game_started', {
      gameState: room.gameState,
      firstPlayerName: firstPlayer?.name ?? 'Unknown',
    });
    broadcastGameState(io, room);

    // Handle AI turns during setup (choose_starting_resources)
    if (room.gameState?.phase === 'choose_starting_resources') {
      await runAITurns(io, room);
      broadcastGameState(io, room);
    }

    // If first player is AI, run their turns
    if (room.gameState?.players[0]?.isAI) {
      await runAITurns(io, room);
      broadcastGameState(io, room);
    }
  });

  /** Generic action handler — validates turn and applies action */
  const handleAction = async (
    action: Parameters<typeof applyAction>[1],
    allowAnyPlayer = false
  ) => {
    const room = gm.getRoom(socket.id);
    if (!room || !room.gameState) return;

    const playerId = room.socketToPlayerId.get(socket.id);
    if (!playerId) return;

    const isAnyPlayerAction = allowAnyPlayer ||
      action.type === 'PLAY_CONSPIRACY' ||
      action.type === 'PASS_BETWEEN_TURNS' ||
      action.type === 'ACCEPT_TRADE' ||
      action.type === 'DECLINE_TRADE' ||
      action.type === 'ACCEPT_COALITION' ||
      action.type === 'DECLINE_COALITION';

    if (!isAnyPlayerAction) {
      // For setup phase: check setupPlayerIndex
      if (room.gameState.phase === 'choose_starting_resources' && action.type === 'CHOOSE_STARTING_RESOURCE') {
        const setupPlayer = room.gameState.players[room.gameState.setupPlayerIndex];
        if (setupPlayer.id !== playerId) {
          socket.emit('action_error', { message: 'Not your turn to pick starting resources' });
          return;
        }
      } else {
        const currentPlayer = room.gameState.players[room.gameState.currentPlayerIndex];
        if (currentPlayer.id !== playerId) {
          socket.emit('action_error', { message: 'Not your turn' });
          return;
        }
      }
    }

    const { state: newState, error } = applyAction(room.gameState, action);
    if (error) {
      socket.emit('action_error', { message: error });
      return;
    }

    // Clear any between-turns timer when turn advances
    if (newState.phase === 'draw_ideology' && room.gameState.phase === 'between_turns') {
      clearBetweenTurnsTimer(room);
    }

    let finalState = applyAutoDrawCard(newState);
    gm.updateGameState(room.code, finalState);
    room.gameState = finalState;
    broadcastGameState(io, room);

    if (room.gameState.winner) return;

    // Start between-turns timeout
    if (finalState.phase === 'between_turns') {
      const previousPlayerName = room.gameState.players.find(p => p.id === playerId)?.name ?? 'Unknown';
      io.to(room.code).emit('between_turns_start', {
        timeoutMs: GAME_CONFIG.BETWEEN_TURNS_TIMEOUT_MS,
        previousPlayerName,
      });

      // Auto-advance after timeout if no one plays interrupt cards
      clearBetweenTurnsTimer(room);
      room.betweenTurnsTimer = setTimeout(async () => {
        if (!room.gameState || room.gameState.phase !== 'between_turns') return;
        const { state: advanced } = advanceTurn(room.gameState);
        room.gameState = applyAutoDrawCard(advanced);
        gm.updateGameState(room.code, room.gameState);
        broadcastGameState(io, room);

        if (!room.gameState.winner) {
          const nextPlayer = room.gameState.players[room.gameState.currentPlayerIndex];
          if (nextPlayer.isAI) {
            await runAITurns(io, room);
            broadcastGameState(io, room);
          }
        }
      }, GAME_CONFIG.BETWEEN_TURNS_TIMEOUT_MS);

      // If next player is AI, run their turns after the timer (handled above)
      return;
    }

    const nextPlayer = room.gameState.players[room.gameState.currentPlayerIndex];
    if (nextPlayer.isAI) {
      await runAITurns(io, room);
      broadcastGameState(io, room);
    }
  };

  // ─── Game Action Handlers ───────────────────────────────────────────────────

  socket.on('choose_starting_resource', ({ resource }: { resource: ResourceType }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'CHOOSE_STARTING_RESOURCE', playerId, resource }, true);
  });

  socket.on('choose_ideology', ({ choice }: { choice: 'A' | 'B' }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'CHOOSE_IDEOLOGY', playerId, choice });
  });

  socket.on('discard_resources', ({ toDiscard }: { toDiscard: Partial<Resources> }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'DISCARD_RESOURCES', playerId, toDiscard });
  });

  socket.on('buy_voter_card', ({ cardId }: { cardId: string }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'BUY_VOTER_CARD', playerId, cardId });
  });

  socket.on('buy_conspiracy_card', ({ cardId, payment }: { cardId: string; payment: Partial<Resources> }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'BUY_CONSPIRACY_CARD', playerId, cardId, payment: payment ?? {} });
  });

  socket.on('place_voter', ({ zoneId, voterCardId, slotIndex }: { zoneId: string; voterCardId: string; slotIndex: number }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'PLACE_VOTER', playerId, zoneId, voterCardId, slotIndex });
  });

  socket.on('play_conspiracy', ({
    cardId, targetPlayerId, targetZoneId,
  }: { cardId: string; targetPlayerId?: string; targetZoneId?: string }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'PLAY_CONSPIRACY', playerId, cardId, targetPlayerId, targetZoneId }, true);
  });

  socket.on('gerrymander', ({ tokenId, toZoneId }: { tokenId: string; toZoneId: string }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'GERRYMANDER', playerId, tokenId, toZoneId });
  });

  socket.on('use_ideologue_power', (data: {
    ideologue: string; level: number;
    targetPlayerId?: string; targetZoneId?: string; targetTokenId?: string;
    resourcesSpent?: Partial<Resources>; resourcesGained?: Partial<Resources>;
  }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({
      type: 'USE_IDEOLOGUE_POWER',
      playerId,
      ideologue: data.ideologue as import('@shasn/shared').IdeologueType,
      level: data.level,
      targetPlayerId: data.targetPlayerId,
      targetZoneId: data.targetZoneId,
      targetTokenId: data.targetTokenId,
      resourcesSpent: data.resourcesSpent,
      resourcesGained: data.resourcesGained,
    });
  });

  socket.on('propose_coalition', (data: { zoneId: string; targetPlayerId: string; split: [number, number] }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'PROPOSE_COALITION', playerId, ...data });
  });

  socket.on('accept_coalition', ({ coalitionId }: { coalitionId: string }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'ACCEPT_COALITION', playerId, coalitionId }, true);
  });

  socket.on('decline_coalition', ({ coalitionId }: { coalitionId: string }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'DECLINE_COALITION', playerId, coalitionId }, true);
  });

  socket.on('withdraw_coalition', ({ coalitionId }: { coalitionId: string }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'WITHDRAW_COALITION', playerId, coalitionId });
  });

  socket.on('propose_trade', (data: {
    targetPlayerId: string; offer: Partial<Resources>; request: Partial<Resources>;
    offerCardId?: string; requestCardId?: string;
  }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (!playerId || !room?.gameState) return;
    handleAction({
      type: 'PROPOSE_TRADE', playerId,
      targetPlayerId: data.targetPlayerId,
      offer: data.offer,
      request: data.request,
      offerCardId: data.offerCardId,
      requestCardId: data.requestCardId,
    });
    // Notify the target player
    const targetSocketId = room.playerIdToSocket.get(data.targetPlayerId);
    if (targetSocketId && room.gameState) {
      const trade = room.gameState.pendingTrades.find(t => t.proposerId === playerId && t.targetId === data.targetPlayerId);
      const proposerName = room.gameState.players.find(p => p.id === playerId)?.name ?? 'Unknown';
      if (trade) {
        io.to(targetSocketId).emit('trade_proposed', { trade, proposerName });
      }
    }
  });

  socket.on('accept_trade', ({ tradeId }: { tradeId: string }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'ACCEPT_TRADE', playerId, tradeId }, true);
  });

  socket.on('decline_trade', ({ tradeId }: { tradeId: string }) => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) handleAction({ type: 'DECLINE_TRADE', playerId, tradeId }, true);
  });

  socket.on('end_turn', async () => {
    const room = gm.getRoom(socket.id);
    const playerId = room?.socketToPlayerId.get(socket.id);
    if (playerId) await handleAction({ type: 'END_TURN', playerId });
  });

  socket.on('pass_between_turns', async () => {
    const room = gm.getRoom(socket.id);
    if (!room || !room.gameState) return;
    const playerId = room.socketToPlayerId.get(socket.id);
    if (!playerId) return;

    const { state: newState, error } = applyAction(room.gameState, { type: 'PASS_BETWEEN_TURNS', playerId });
    if (error) { socket.emit('action_error', { message: error }); return; }

    let finalState = newState;
    if (finalState.phase === 'draw_ideology') {
      clearBetweenTurnsTimer(room);
      finalState = applyAutoDrawCard(finalState);
    }

    room.gameState = finalState;
    gm.updateGameState(room.code, room.gameState);
    broadcastGameState(io, room);

    if (room.gameState.winner) return;
    const nextPlayer = room.gameState.players[room.gameState.currentPlayerIndex];
    if (nextPlayer.isAI) {
      await runAITurns(io, room);
      broadcastGameState(io, room);
    }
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
