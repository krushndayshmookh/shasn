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
        {/* Col 1: Players + Conspiracy Hand */}
        <aside style={styles.leftSidebar}>
          <PlayerPanel />
          {myPlayer && <ConspiracyCardHand />}
        </aside>

        {/* Col 2: Board (fills remaining space) */}
        <main style={styles.center}>
          <Board />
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

        {/* Col 3: Play Area */}
        <aside style={styles.playArea}>
          {actionError && (
            <div style={styles.actionError}>⚠ {actionError}</div>
          )}

          {phase === 'choose_starting_resources' && <StartingResourcePicker />}
          {phase === 'resolve_ideology' && gameState.currentIdeologyCard && <IdeologyCardPanel />}
          {phase === 'resource_discard' && <ResourceDiscardPanel />}
          {phase === 'between_turns' && <BetweenTurnsPanel />}

          {isMyAction && (
            <>
              <CardShop />
              <GerrymanderPanel />
              <IdeologuePowerPanel />
              <TradePanel />
              <CoalitionPanel />
              <button className="btn btn-gold" onClick={endTurn} style={{ width: '100%' }}>
                End Turn
              </button>
            </>
          )}

          {phase === 'action_phase' && !isMyTurn && (
            <div style={styles.quietState}>
              It's {gameState.players[gameState.currentPlayerIndex].name}'s turn.
              You can play interrupt conspiracy cards from your hand.
            </div>
          )}
        </aside>

        {/* Col 4: Log / Chat */}
        <aside style={styles.logChatCol}>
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
    gridTemplateColumns: '220px 1fr 320px 220px',
    overflow: 'hidden',
  },
  leftSidebar: {
    borderRight: '1px solid var(--border)',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },
  center: {
    overflow: 'auto',
    display: 'flex',
    flexDirection: 'column',
    padding: '16px',
    position: 'relative',
    minWidth: 0,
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
  playArea: {
    borderLeft: '1px solid var(--border)',
    overflowY: 'auto',
    padding: '10px',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  logChatCol: {
    borderLeft: '1px solid var(--border)',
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
