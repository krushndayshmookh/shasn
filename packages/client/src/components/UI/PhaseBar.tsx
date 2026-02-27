import React from 'react';
import { useGame } from '../../context/GameContext';
import { IDEOLOGUE_ICONS } from '@shasn/shared';

const PHASE_LABELS: Record<string, string> = {
  draw_ideology: 'Drawing Ideology Card',
  resolve_ideology: 'Choose Your Stance',
  buy_phase: 'Buy Cards',
  place_voters: 'Place Voters',
  gerrymandering: 'Gerrymandering',
  headline: 'Headline Event',
  game_over: 'Game Over',
};

const PHASE_STEPS = ['draw_ideology', 'resolve_ideology', 'buy_phase', 'place_voters'];

export function PhaseBar() {
  const { gameState, isMyTurn, playerId } = useGame();
  if (!gameState) return null;

  const current = gameState.players[gameState.currentPlayerIndex];
  const me = gameState.players.find(p => p.id === playerId);

  return (
    <div style={styles.bar}>
      {/* Turn info */}
      <div style={styles.turnInfo}>
        <div
          style={{
            width: 10, height: 10, borderRadius: '50%',
            background: current.color,
            boxShadow: `0 0 6px ${current.color}`,
            flexShrink: 0,
          }}
        />
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 16, letterSpacing: '0.05em', color: 'var(--text-primary)' }}>
          {isMyTurn ? 'Your Turn' : `${current.name}'s Turn`}
        </span>
        {current.isAI && <span className="badge badge-grey">🤖 AI</span>}
        <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 4 }}>
          Turn {gameState.turnNumber}
        </span>
      </div>

      {/* Phase indicator */}
      <div style={styles.phaseSteps}>
        {PHASE_STEPS.map((phase) => {
          const isActive = gameState.phase === phase;
          const stepIdx = PHASE_STEPS.indexOf(phase);
          const currentIdx = PHASE_STEPS.indexOf(gameState.phase);
          const isPast = currentIdx > stepIdx;
          return (
            <div key={phase} style={styles.phaseStep}>
              <div style={{
                ...styles.stepDot,
                background: isActive ? 'var(--gold)' : isPast ? 'var(--border-bright)' : 'var(--bg-tertiary)',
                border: `2px solid ${isActive ? 'var(--gold)' : 'var(--border)'}`,
              }} />
              <span style={{
                fontSize: 10,
                color: isActive ? 'var(--gold)' : 'var(--text-muted)',
                fontWeight: isActive ? 700 : 400,
                whiteSpace: 'nowrap',
              }}>
                {PHASE_LABELS[phase]}
              </span>
            </div>
          );
        })}
      </div>

      {/* My ideologues mini */}
      {me && (
        <div style={styles.ideologues}>
          {Object.entries(me.ideologueCounts).map(([k, v]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 12 }} title={k}>
              <span>{IDEOLOGUE_ICONS[k]}</span>
              <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{v}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  bar: {
    height: 44,
    borderBottom: '1px solid var(--border)',
    background: 'var(--bg-secondary)',
    display: 'flex',
    alignItems: 'center',
    padding: '0 16px',
    gap: 20,
    flexShrink: 0,
  },
  turnInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    minWidth: 180,
  },
  phaseSteps: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  phaseStep: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
  },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    flexShrink: 0,
  },
  ideologues: {
    display: 'flex',
    gap: 12,
  },
};
