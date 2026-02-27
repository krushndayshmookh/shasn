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
import { HeadlineModal } from '../components/Cards/HeadlineModal';
import { StartingResourcePicker } from '../components/UI/StartingResourcePicker';
import { ResourceDiscardPanel } from '../components/UI/ResourceDiscardPanel';
import { TradePanel } from '../components/UI/TradePanel';
import { CoalitionPanel } from '../components/UI/CoalitionPanel';
import { BetweenTurnsPanel } from '../components/UI/BetweenTurnsPanel';
import { IdeologuePowerPanel } from '../components/UI/IdeologuePowerPanel';

export function GamePage() {
  const { gameState, playerId, isMyTurn, actionError, endTurn } = useGame();
  const [showChat, setShowChat] = useState(false);

  if (!gameState) return null;

  const phase = gameState.phase;
  const myPlayer = gameState.players.find(p => p.id === playerId);

  const showSetup = phase === 'choose_starting_resources';
  const showIdeology = phase === 'resolve_ideology' && !!gameState.currentIdeologyCard;
  const showDiscard = phase === 'resource_discard';
  const showAction = phase === 'action_phase' && isMyTurn;
  const showBetweenTurns = phase === 'between_turns';
  const hasPendingVoters = myPlayer && myPlayer.pendingVoterCards.length > 0;

  return (
    <div style={styles.root}>
      {/* Victory Screen */}
      {gameState.winner && <VictoryScreen />}

      {/* Headline toast */}
      <HeadlineModal />

      {/* Phase Bar */}
      <PhaseBar />

      {/* Main layout */}
      <div style={styles.layout}>
        {/* Left: Players */}
        <aside style={styles.sidebar}>
          <PlayerPanel />
          {myPlayer && <ConspiracyCardHand />}
        </aside>

        {/* Center: Board + action panels */}
        <main style={styles.main}>
          {actionError && (
            <div style={styles.actionError} className="animate-fade-in">⚠ {actionError}</div>
          )}

          {/* Setup phase */}
          {showSetup && <StartingResourcePicker />}

          {/* Ideology side panel renders inline, not as modal */}
          {showIdeology && <IdeologyCardPanel />}

          {/* Resource discard */}
          {showDiscard && <ResourceDiscardPanel />}

          {/* Between turns */}
          {showBetweenTurns && <BetweenTurnsPanel />}

          {/* The Board is always visible */}
          <Board />

          {/* Action phase panels (only for active player) */}
          {showAction && (
            <div style={styles.actionPanels}>
              <CardShop />
              <div style={styles.actionRow}>
                <GerrymanderPanel />
                <IdeologuePowerPanel />
              </div>
              <div style={styles.actionRow}>
                <TradePanel />
                <CoalitionPanel />
              </div>

              {hasPendingVoters && (
                <div style={styles.placementHint}>
                  📍 Click a zone on the board to place your {myPlayer!.pendingVoterCards.length} pending voter card{myPlayer!.pendingVoterCards.length > 1 ? 's' : ''}.
                </div>
              )}

              <button className="btn btn-gold" onClick={endTurn} style={{ width: '100%' }}>
                End Turn
              </button>
            </div>
          )}

          {/* If it's action phase but not my turn */}
          {phase === 'action_phase' && !isMyTurn && (
            <div style={{ padding: '12px', background: 'var(--bg-secondary)', borderRadius: 10, border: '1px solid var(--border)', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
              Waiting for {gameState.players[gameState.currentPlayerIndex].name} to finish their actions...
            </div>
          )}
        </main>

        {/* Right: Log/Chat */}
        <aside style={styles.rightPanel}>
          <div style={styles.tabs}>
            <button
              className={`btn btn-sm ${!showChat ? 'btn-gold' : 'btn-ghost'}`}
              onClick={() => setShowChat(false)}
              style={{ flex: 1 }}
            >
              Log
            </button>
            <button
              className={`btn btn-sm ${showChat ? 'btn-gold' : 'btn-ghost'}`}
              onClick={() => setShowChat(true)}
              style={{ flex: 1 }}
            >
              Chat
            </button>
          </div>
          {showChat ? <Chat /> : <GameLog />}
        </aside>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  root: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    background: 'var(--bg-primary)',
  },
  layout: {
    flex: 1,
    display: 'grid',
    gridTemplateColumns: '220px 1fr 240px',
    overflow: 'hidden',
    gap: 0,
  },
  sidebar: {
    borderRight: '1px solid var(--border)',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    gap: 0,
  },
  main: {
    overflow: 'auto',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    position: 'relative',
  },
  rightPanel: {
    borderLeft: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  tabs: {
    display: 'flex',
    gap: 4,
    padding: '8px',
    borderBottom: '1px solid var(--border)',
  },
  actionError: {
    background: 'rgba(192,57,43,0.15)',
    border: '1px solid var(--red)',
    borderRadius: 8,
    padding: '8px 14px',
    color: 'var(--red-light)',
    fontSize: 13,
  },
  actionPanels: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  actionRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 10,
  },
  placementHint: {
    background: 'rgba(201,168,76,0.1)',
    border: '1px solid var(--gold)',
    borderRadius: 8,
    padding: '10px 14px',
    fontSize: 13,
    color: 'var(--gold)',
    textAlign: 'center',
  },
};
