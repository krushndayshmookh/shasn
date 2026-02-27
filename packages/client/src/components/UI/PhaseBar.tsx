import React from 'react';
import { useGame } from '../../context/GameContext';
import { IDEOLOGUE_ICONS, RESOURCE_ICONS, GAME_CONFIG } from '@shasn/shared';
import { totalResources } from '@shasn/shared';

const PHASE_LABELS: Record<string, string> = {
  lobby: 'Lobby',
  choose_starting_resources: 'Pick Starting Resources',
  draw_ideology: 'Drawing Ideology Card',
  resolve_ideology: 'Choose Your Stance',
  resource_discard: 'Discard Excess Resources',
  action_phase: 'Action Phase',
  between_turns: 'Between Turns',
  game_over: 'Game Over',
};

const PHASE_STEPS = ['draw_ideology', 'resolve_ideology', 'resource_discard', 'action_phase'];

export function PhaseBar() {
  const { gameState, isMyTurn, playerId, lobby, aiWaiting, setAiMode, nextAiStep } = useGame();
  if (!gameState) return null;

  const current = gameState.players[gameState.currentPlayerIndex];
  const me = gameState.players.find(p => p.id === playerId);

  const isSetup = gameState.phase === 'choose_starting_resources';
  const setupPlayer = isSetup ? gameState.players[gameState.setupPlayerIndex] : null;

  return (
    <div style={styles.bar}>
      {/* Turn info */}
      <div style={styles.turnInfo}>
        <div
          style={{
            width: 10, height: 10, borderRadius: '50%',
            background: isSetup ? (setupPlayer?.color ?? '#aaa') : current.color,
            boxShadow: `0 0 6px ${isSetup ? (setupPlayer?.color ?? '#aaa') : current.color}`,
            flexShrink: 0,
          }}
        />
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 16, letterSpacing: '0.05em', color: 'var(--text-primary)' }}>
          {isSetup
            ? (setupPlayer?.id === playerId ? 'Pick Your Resources' : `${setupPlayer?.name} picking...`)
            : (isMyTurn ? 'Your Turn' : `${current.name}'s Turn`)}
        </span>
        {!isSetup && current.isAI && <span className="badge badge-grey">🤖 AI</span>}
        <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 4 }}>
          {isSetup ? 'Setup' : `Turn ${gameState.turnNumber}`}
        </span>
        {gameState.isFinalRound && (
          <span className="badge badge-red" style={{ marginLeft: 4 }}>FINAL ROUND</span>
        )}
      </div>

      {/* Phase indicator */}
      {!isSetup && (
        <div style={styles.phaseSteps}>
          {PHASE_STEPS.map((phase) => {
            const isActive = gameState.phase === phase ||
              (phase === 'resource_discard' && gameState.phase === 'resource_discard');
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
      )}

      {/* Between turns indicator */}
      {gameState.phase === 'between_turns' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
          <span style={{ fontSize: 12, color: 'var(--gold)', fontWeight: 700 }}>
            ⏳ Between Turns — Play conspiracy cards or pass
          </span>
        </div>
      )}

      {/* My resources mini */}
      {me && (
        <div style={styles.resources}>
          {Object.entries(me.resources).map(([k, v]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: 11 }} title={k}>
              <span>{RESOURCE_ICONS[k]}</span>
              <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{v}</span>
            </div>
          ))}
          <span style={{
            fontSize: 10,
            color: totalResources(me.resources) >= GAME_CONFIG.RESOURCE_CAP ? 'var(--red-light)' : 'var(--text-muted)',
            fontWeight: 600,
          }}>
            ({totalResources(me.resources)}/{GAME_CONFIG.RESOURCE_CAP})
          </span>
        </div>
      )}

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
      {/* AI mode controls */}
      {lobby && gameState.players.some(p => p.isAI) && (
        <div style={styles.aiControls}>
          <button
            className={`btn btn-sm ${lobby.aiMode === 'autoplay' ? 'btn-gold' : 'btn-ghost'}`}
            onClick={() => setAiMode('autoplay')}
            style={{ fontSize: 10, padding: '2px 8px' }}
            title="AI plays automatically"
          >
            ▶ Auto
          </button>
          <button
            className={`btn btn-sm ${lobby.aiMode === 'step' ? 'btn-gold' : 'btn-ghost'}`}
            onClick={() => setAiMode('step')}
            style={{ fontSize: 10, padding: '2px 8px' }}
            title="Step through AI actions one at a time"
          >
            ⏭ Step
          </button>
          {lobby.aiMode === 'step' && aiWaiting && (
            <button
              className="btn btn-sm btn-gold"
              onClick={nextAiStep}
              style={{ fontSize: 10, padding: '2px 10px', animation: 'glow 1.5s ease-in-out infinite' }}
            >
              Next → {aiWaiting}
            </button>
          )}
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
  resources: {
    display: 'flex',
    gap: 8,
  },
  ideologues: {
    display: 'flex',
    gap: 12,
  },
  aiControls: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    marginLeft: 'auto',
  },
};
