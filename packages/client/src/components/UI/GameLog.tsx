import React, { useEffect, useRef } from 'react';
import { useGame } from '../../context/GameContext';

const LOG_COLORS: Record<string, string> = {
  action: 'var(--text-secondary)',
  event: 'var(--blue-light)',
  system: 'var(--text-muted)',
  majority: 'var(--gold)',
  win: '#2ecc71',
};

const LOG_PREFIXES: Record<string, string> = {
  action: '›',
  event: '⚡',
  system: '·',
  majority: '✦',
  win: '🏆',
};

export function GameLog() {
  const { gameState } = useGame();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gameState?.log.length]);

  if (!gameState) return null;

  return (
    <div style={styles.container}>
      {[...gameState.log].reverse().map((entry, i) => (
        <div
          key={i}
          style={{
            ...styles.entry,
            color: LOG_COLORS[entry.type] ?? 'var(--text-secondary)',
            opacity: 1 - i * 0.04,
          }}
        >
          <span style={styles.prefix}>{LOG_PREFIXES[entry.type] ?? '·'}</span>
          <span>{entry.text}</span>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    flex: 1,
    overflowY: 'auto',
    padding: '10px 12px',
    display: 'flex',
    flexDirection: 'column-reverse',
    gap: 6,
  },
  entry: {
    fontSize: 12,
    lineHeight: 1.4,
    display: 'flex',
    gap: 6,
    alignItems: 'flex-start',
  },
  prefix: {
    flexShrink: 0,
    opacity: 0.7,
    marginTop: 1,
  },
};
