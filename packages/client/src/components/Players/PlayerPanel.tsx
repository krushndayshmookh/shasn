import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { RESOURCE_ICONS, IDEOLOGUE_ICONS, IDEOLOGUE_COLORS, VOTER_CARDS } from '@shasn/shared';

export function PlayerPanel() {
  const { gameState, playerId, isMyTurn, endPlacePhase } = useGame();
  const [expandedPlayer, setExpandedPlayer] = useState<string | null>(null);

  if (!gameState) return null;

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];

  return (
    <div style={styles.container}>
      <div style={styles.title}>PLAYERS</div>
      <div style={styles.list}>
        {gameState.players.map((player, i) => {
          const isMe = player.id === playerId;
          const isCurrent = player.id === currentPlayer.id;
          const isExpanded = expandedPlayer === player.id;

          return (
            <div key={player.id}>
              <div
                onClick={() => setExpandedPlayer(isExpanded ? null : player.id)}
                style={{
                  ...styles.playerRow,
                  borderLeft: `3px solid ${player.color}`,
                  background: isCurrent ? `${player.color}12` : 'transparent',
                  cursor: 'pointer',
                }}
              >
                {/* Name + indicators */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
                  <div style={{
                    width: isCurrent ? 10 : 8,
                    height: isCurrent ? 10 : 8,
                    borderRadius: '50%',
                    background: player.color,
                    boxShadow: isCurrent ? `0 0 6px ${player.color}` : 'none',
                    flexShrink: 0,
                    transition: 'all 0.2s',
                  }} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: isCurrent ? 'var(--text-primary)' : 'var(--text-secondary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {player.name}
                      {isMe && <span style={{ color: 'var(--gold)', marginLeft: 4 }}>★</span>}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', display: 'flex', gap: 6 }}>
                      {player.isAI && <span>🤖 {player.aiDifficulty}</span>}
                      {!player.isConnected && <span style={{ color: 'var(--red-light)' }}>⚡ disc.</span>}
                    </div>
                  </div>
                </div>

                {/* Majority count */}
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--gold)', fontFamily: 'var(--font-display)' }}>
                    {player.majorityVoterCount}
                  </div>
                  <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>ZONES</div>
                </div>
              </div>

              {/* Expanded details */}
              {isExpanded && (
                <div style={styles.expandedPanel} className="animate-fade-in">
                  {/* Resources */}
                  <div style={styles.section}>
                    <div style={styles.sectionLabel}>Resources</div>
                    <div style={styles.resourceGrid}>
                      {Object.entries(player.resources).map(([key, val]) => (
                        <div key={key} style={styles.resourceItem}>
                          <span style={{ fontSize: 14 }}>{RESOURCE_ICONS[key]}</span>
                          <span style={{ fontSize: 13, fontWeight: 700 }}>{val}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Ideologue counts */}
                  <div style={styles.section}>
                    <div style={styles.sectionLabel}>Ideologues</div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {Object.entries(player.ideologueCounts).map(([key, val]) => (
                        <div key={key} style={{
                          display: 'flex', alignItems: 'center', gap: 3,
                          padding: '3px 8px', borderRadius: 8,
                          background: `${IDEOLOGUE_COLORS[key]}20`,
                          fontSize: 12,
                        }}>
                          <span>{IDEOLOGUE_ICONS[key]}</span>
                          <span style={{ color: IDEOLOGUE_COLORS[key], fontWeight: 700 }}>{val}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Pending voter cards */}
                  {player.pendingVoterCards.length > 0 && (
                    <div style={styles.section}>
                      <div style={styles.sectionLabel}>Pending Placement</div>
                      {player.pendingVoterCards.map(vc => (
                        <div key={vc.id} style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 2 }}>
                          • {vc.name} ({vc.pegs} peg{vc.pegs > 1 ? 's' : ''})
                        </div>
                      ))}
                      {isMe && gameState.phase === 'place_voters' && (
                        <button className="btn btn-ghost btn-sm" onClick={endPlacePhase} style={{ marginTop: 6 }}>
                          Skip placement
                        </button>
                      )}
                    </div>
                  )}

                  {/* Conspiracy cards (only show count for others) */}
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    🃏 {player.conspiracyHand.length} conspiracy card{player.conspiracyHand.length !== 1 ? 's' : ''}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Turn phase actions for me */}
      {isMyTurn && gameState.phase === 'place_voters' && (
        <div style={styles.actionBar}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>
            Click a zone on the board to place voters.
          </div>
          <button className="btn btn-ghost btn-sm" onClick={endPlacePhase} style={{ width: '100%' }}>
            Skip Placement
          </button>
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 0,
    overflow: 'hidden',
    flex: 1,
  },
  title: {
    fontSize: 10,
    fontWeight: 700,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.15em',
    padding: '12px 12px 8px',
    borderBottom: '1px solid var(--border)',
  },
  list: {
    overflowY: 'auto',
    flex: 1,
  },
  playerRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 12px',
    cursor: 'pointer',
    transition: 'all 0.15s',
    borderBottom: '1px solid rgba(255,255,255,0.03)',
  },
  expandedPanel: {
    padding: '8px 12px 12px',
    background: 'rgba(255,255,255,0.02)',
    borderBottom: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: 700,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
  },
  resourceGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 6,
  },
  resourceItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '4px 8px',
    background: 'rgba(255,255,255,0.04)',
    borderRadius: 6,
  },
  actionBar: {
    padding: '10px 12px',
    borderTop: '1px solid var(--border)',
  },
};
