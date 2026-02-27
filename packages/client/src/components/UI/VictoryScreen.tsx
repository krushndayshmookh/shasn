import React from 'react';
import { useGame } from '../../context/GameContext';
import { getFinalScores, IDEOLOGUE_ICONS, ZONES } from '@shasn/shared';

export function VictoryScreen() {
  const { gameState, playerId } = useGame();
  if (!gameState?.winner) return null;

  const scores = getFinalScores(gameState);
  const winner = gameState.players.find(p => p.id === gameState.winner)!;
  const isIWon = gameState.winner === playerId;

  // Count majority holders per zone
  const zonesByHolder: Record<string, string[]> = {};
  for (const [zoneId, holderId] of Object.entries(gameState.majorityHolders)) {
    if (!zonesByHolder[holderId]) zonesByHolder[holderId] = [];
    const zone = ZONES.find(z => z.id === zoneId);
    if (zone) zonesByHolder[holderId].push(zone.name);
  }

  return (
    <div className="modal-overlay" style={{ zIndex: 500, alignItems: 'center' }}>
      <div className="modal" style={{ maxWidth: 600, textAlign: 'center' }}>
        {/* Trophy animation */}
        <div style={{
          fontSize: 64,
          marginBottom: 8,
          animation: 'glow 2s ease-in-out infinite',
        }}>
          🏆
        </div>

        {isIWon ? (
          <>
            <div style={{ fontSize: 13, letterSpacing: '0.3em', color: 'var(--gold-dim)', marginBottom: 8 }}>
              CONGRATULATIONS
            </div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 56, color: 'var(--gold)', marginBottom: 4, lineHeight: 1 }}>
              YOU WIN!
            </h1>
          </>
        ) : (
          <>
            <div style={{ fontSize: 13, letterSpacing: '0.2em', color: 'var(--text-muted)', marginBottom: 8 }}>
              GAME OVER
            </div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 48, color: 'var(--gold)', marginBottom: 4 }}>
              {winner.name} WINS!
            </h1>
          </>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 24 }}>
          <div style={{ width: 12, height: 12, borderRadius: '50%', background: winner.color }} />
          <span style={{ color: 'var(--text-secondary)', fontSize: 15 }}>
            {winner.majorityVoterCount} zone majorit{winner.majorityVoterCount === 1 ? 'y' : 'ies'}
          </span>
        </div>

        {/* Scoreboard */}
        <div style={{ textAlign: 'left', marginBottom: 24 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 10 }}>
            Final Standings
          </div>
          {scores.map((s, i) => (
            <div
              key={s.playerId}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 14px',
                borderRadius: 8,
                marginBottom: 6,
                background: i === 0 ? 'rgba(201,168,76,0.12)' : 'var(--bg-tertiary)',
                border: `1px solid ${i === 0 ? 'rgba(201,168,76,0.3)' : 'var(--border)'}`,
              }}
            >
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, color: 'var(--text-muted)', width: 28 }}>
                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
              </div>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{s.name}</div>
                {zonesByHolder[s.playerId] && (
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {zonesByHolder[s.playerId].join(', ')}
                  </div>
                )}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, color: i === 0 ? 'var(--gold)' : 'var(--text-primary)' }}>
                  {s.score}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>zones</div>
              </div>
            </div>
          ))}
        </div>

        {/* Ideologue breakdown */}
        <div style={{ textAlign: 'left', marginBottom: 24 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 10 }}>
            Ideologue Profile
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {gameState.players.map(player => (
              <div key={player.id} style={{
                padding: '10px 12px',
                background: 'var(--bg-tertiary)',
                borderRadius: 8,
                border: '1px solid var(--border)',
                borderLeft: `3px solid ${player.color}`,
              }}>
                <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>{player.name}</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {Object.entries(player.ideologueCounts).map(([k, v]) => (
                    <span key={k} style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {IDEOLOGUE_ICONS[k]} {v}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <button
          className="btn btn-gold btn-lg"
          onClick={() => window.location.reload()}
          style={{ width: '100%' }}
        >
          Play Again
        </button>
      </div>
    </div>
  );
}
