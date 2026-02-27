import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import { Board } from '../components/Board/Board';
import { PlayerPanel } from '../components/Players/PlayerPanel';
import { IdeologyCardModal } from '../components/Cards/IdeologyCardModal';
import { CardShop } from '../components/Cards/CardShop';
import { ConspiracyCardHand } from '../components/Cards/ConspiracyCardHand';
import { GameLog } from '../components/UI/GameLog';
import { Chat } from '../components/UI/Chat';
import { VictoryScreen } from '../components/UI/VictoryScreen';
import { PhaseBar } from '../components/UI/PhaseBar';
import { GerrymanderModal } from '../components/Board/GerrymanderModal';
import { HeadlineModal } from '../components/Cards/HeadlineModal';

export function GamePage() {
  const { gameState, playerId, isMyTurn, actionError } = useGame();
  const [showChat, setShowChat] = useState(false);
  const [showLog, setShowLog] = useState(false);

  if (!gameState) return null;

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const myPlayer = gameState.players.find(p => p.id === playerId);

  const showIdeologyModal = gameState.phase === 'resolve_ideology' && !!gameState.currentIdeologyCard;
  const showBuyShop = gameState.phase === 'buy_phase' && isMyTurn;
  const showGerrymander = gameState.phase === 'gerrymandering' && isMyTurn;
  const showHeadline = !!gameState.currentHeadlineCard && gameState.phase === 'place_voters';

  return (
    <div style={styles.root}>
      {/* Victory Screen */}
      {gameState.winner && <VictoryScreen />}

      {/* Modals */}
      {showIdeologyModal && <IdeologyCardModal />}
      {showGerrymander && <GerrymanderModal />}
      {showHeadline && <HeadlineModal />}

      {/* Phase Bar */}
      <PhaseBar />

      {/* Main layout */}
      <div style={styles.layout}>
        {/* Left: Players */}
        <aside style={styles.sidebar}>
          <PlayerPanel />
          {myPlayer && (
            <ConspiracyCardHand />
          )}
        </aside>

        {/* Center: Board */}
        <main style={styles.main}>
          {actionError && (
            <div style={styles.actionError} className="animate-fade-in">
              ⚠ {actionError}
            </div>
          )}
          <Board />
          {showBuyShop && <CardShop />}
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
};
