import React from 'react';
import { useGame } from '../../context/GameContext';

export function BetweenTurnsPanel() {
  const { gameState, playerId, passBetweenTurns } = useGame();

  if (!gameState || gameState.phase !== 'between_turns' || !playerId) return null;

  const alreadyPassed = (gameState.betweenTurnsPassed || []).includes(playerId);

  return (
    <div style={styles.container}>
      <div style={styles.title}>BETWEEN TURNS</div>
      <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
        Play interrupt conspiracy cards now, or pass. Game continues when all pass or timer expires.
      </p>
      {alreadyPassed ? (
        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>✓ You've passed. Waiting for others...</div>
      ) : (
        <button className="btn btn-ghost" onClick={passBetweenTurns} style={{ width: '100%' }}>
          Pass (No Cards to Play)
        </button>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    background: 'var(--bg-secondary)',
    border: '1px solid var(--border-bright)',
    borderRadius: 10,
    padding: '14px',
  },
  title: {
    fontFamily: 'var(--font-display)', fontSize: 14,
    color: 'var(--gold)', letterSpacing: '0.08em', marginBottom: 4,
  },
};
