import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import { Board } from '../components/Board/Board';
import { PlayerPanel } from '../components/Players/PlayerPanel';
import { IdeologyCardPanel } from '../components/Cards/IdeologyCardPanel';
import { CardShop } from '../components/Cards/CardShop';
import { ConspiracyCardHand } from '../components/Cards/ConspiracyCardHand';
import { GameLog } from '../components/UI/GameLog';
import { Chat } from '../components/UI/Chat';
import { VictoryScreen } from '../components/UI/VictoryScreen';
import { PhaseBar } from '../components/UI/PhaseBar';
import { GerrymanderPanel } from '../components/Board/GerrymanderPanel';
import { HeadlineNotification } from '../components/Cards/HeadlineNotification';
import { StartingResourcePicker } from '../components/UI/StartingResourcePicker';
import { ResourceDiscardPanel } from '../components/UI/ResourceDiscardPanel';
import { TradePanel } from '../components/UI/TradePanel';
import { CoalitionPanel } from '../components/UI/CoalitionPanel';
import { BetweenTurnsPanel } from '../components/UI/BetweenTurnsPanel';
import { IdeologuePowerPanel } from '../components/UI/IdeologuePowerPanel';

export function GamePage() {
  const { gameState, playerId, isMyTurn, actionError, endTurn } = useGame();
  const [rightTab, setRightTab] = useState<'log' | 'chat'>('log');

  if (!gameState) return null;

  const phase = gameState.phase;
  const myPlayer = gameState.players.find(p => p.id === playerId);
  const isMyAction = phase === 'action_phase' && isMyTurn;
  const hasPendingVoters = myPlayer && myPlayer.pendingVoterCards.length > 0;

  return (
    <div style={styles.root}>
      {gameState.winner && <VictoryScreen />}
      <HeadlineNotification />
      <PhaseBar />

      <div style={styles.layout}>
        {/* ── Left: Players + Conspiracy Hand ── */}
        <aside style={styles.leftSidebar}>
          <PlayerPanel />
          {myPlayer && <ConspiracyCardHand />}
        </aside>

        {/* ── Center: Board ONLY (stable, no layout shift) ── */}
        <main style={styles.center}>
          <Board />

          {/* Minimal overlay hints on the board area */}
          {hasPendingVoters && isMyAction && (
            <div style={styles.boardHint}>
              📍 Click a zone to place {myPlayer!.pendingVoterCards.length} pending voter{myPlayer!.pendingVoterCards.length > 1 ? 's' : ''}
            </div>
          )}

          {phase === 'action_phase' && !isMyTurn && (
            <div style={styles.boardHint}>
              Waiting for {gameState.players[gameState.currentPlayerIndex].name}...
            </div>
          )}
        </main>

        {/* ── Right: Play Area (top) + Log/Chat (bottom) ── */}
        <aside style={styles.rightPanel}>
          {/* Play Area — scrollable, phase-dependent */}
          <div style={styles.playArea}>
            {actionError && (
              <div style={styles.actionError}>⚠ {actionError}</div>
            )}

            {/* Setup */}
            {phase === 'choose_starting_resources' && <StartingResourcePicker />}

            {/* Ideology */}
            {phase === 'resolve_ideology' && gameState.currentIdeologyCard && <IdeologyCardPanel />}

            {/* Resource discard */}
            {phase === 'resource_discard' && <ResourceDiscardPanel />}

            {/* Between turns */}
            {phase === 'between_turns' && <BetweenTurnsPanel />}

            {/* Action phase — card shop, gerrymander, powers, trade, coalition, end turn */}
            {isMyAction && (
              <>
                <CardShop />
                <GerrymanderPanel />
                <IdeologuePowerPanel />
                <div style={styles.actionRow}>
                  <TradePanel />
                  <CoalitionPanel />
                </div>
                <button className="btn btn-gold" onClick={endTurn} style={{ width: '100%' }}>
                  End Turn
                </button>
              </>
            )}

            {/* Nothing to do — show a quiet state */}
            {phase === 'action_phase' && !isMyTurn && (
              <div style={styles.quietState}>
                It's {gameState.players[gameState.currentPlayerIndex].name}'s turn.
                You can play interrupt conspiracy cards from your hand.
              </div>
            )}
          </div>

          {/* Log/Chat — fixed at bottom */}
          <div style={styles.logChat}>
            <div style={styles.tabs}>
              <button
                className={`btn btn-sm ${rightTab === 'log' ? 'btn-gold' : 'btn-ghost'}`}
                onClick={() => setRightTab('log')}
                style={{ flex: 1 }}
              >
                Log
              </button>
              <button
                className={`btn btn-sm ${rightTab === 'chat' ? 'btn-gold' : 'btn-ghost'}`}
                onClick={() => setRightTab('chat')}
                style={{ flex: 1 }}
              >
                Chat
              </button>
            </div>
            {rightTab === 'chat' ? <Chat /> : <GameLog />}
          </div>
        </aside>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  root: {
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    background: 'var(--bg-primary)',
  },
  layout: {
    flex: 1,
    display: 'grid',
    gridTemplateColumns: '200px 1fr 320px',
    overflow: 'hidden',
  },

  // Left
  leftSidebar: {
    borderRight: '1px solid var(--border)',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },

  // Center — board only, centered
  center: {
    overflow: 'auto',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    position: 'relative',
  },
  boardHint: {
    position: 'absolute',
    bottom: 12,
    left: '50%',
    transform: 'translateX(-50%)',
    background: 'rgba(0,0,0,0.8)',
    border: '1px solid var(--border-bright)',
    borderRadius: 8,
    padding: '6px 14px',
    fontSize: 12,
    color: 'var(--text-muted)',
    whiteSpace: 'nowrap',
    zIndex: 10,
  },

  // Right — split: play area (top, flex) + log/chat (bottom, fixed)
  rightPanel: {
    borderLeft: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  playArea: {
    flex: 1,
    overflowY: 'auto',
    padding: '10px',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  logChat: {
    height: 200,
    minHeight: 160,
    borderTop: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  tabs: {
    display: 'flex',
    gap: 4,
    padding: '6px 8px',
    borderBottom: '1px solid var(--border)',
  },

  // Action phase
  actionRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 8,
  },
  actionError: {
    background: 'rgba(192,57,43,0.15)',
    border: '1px solid var(--red)',
    borderRadius: 8,
    padding: '6px 12px',
    color: 'var(--red-light)',
    fontSize: 12,
  },
  quietState: {
    padding: '16px',
    textAlign: 'center',
    fontSize: 12,
    color: 'var(--text-muted)',
    fontStyle: 'italic',
  },
};
