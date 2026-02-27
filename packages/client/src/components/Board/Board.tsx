import React from 'react';
import { useGame } from '../../context/GameContext';
import { ZoneCard } from './ZoneCard';
import { ZONES } from '@shasn/shared';

export function Board() {
  const { gameState } = useGame();
  if (!gameState) return null;

  // 3-col, 4-row grid based on zone gridCol/gridRow
  const maxCol = Math.max(...ZONES.map(z => z.gridCol));
  const maxRow = Math.max(...ZONES.map(z => z.gridRow));

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h2 style={styles.title}>ELECTORAL MAP</h2>
        <div style={styles.legend}>
          {gameState.players.map(p => (
            <div key={p.id} style={styles.legendItem}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: p.color }} />
              <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{p.name}</span>
              <span style={{ fontSize: 11, color: 'var(--gold)' }}>✦{p.majorityVoterCount}</span>
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          ...styles.grid,
          gridTemplateColumns: `repeat(${maxCol}, 1fr)`,
          gridTemplateRows: `repeat(${maxRow}, 1fr)`,
        }}
      >
        {ZONES.map(zone => (
          <div
            key={zone.id}
            style={{
              gridColumn: zone.gridCol,
              gridRow: zone.gridRow,
            }}
          >
            <ZoneCard zone={zone} />
          </div>
        ))}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    flex: 1,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: 18,
    color: 'var(--gold)',
    letterSpacing: '0.1em',
  },
  legend: {
    display: 'flex',
    gap: 12,
    flexWrap: 'wrap',
  },
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  grid: {
    display: 'grid',
    gap: 8,
    flex: 1,
    minHeight: 0,
  },
};
