import React from 'react';
import { useGame } from '../context/GameContext';
import { PLAYER_COLORS } from '@shasn/shared';

export function LobbyPage() {
  const { lobby, playerId, roomCode, setReady, startGame, addAI, error, clearError } = useGame();

  if (!lobby) return null;

  const me = lobby.players.find(p => p.id === playerId);
  const isHost = lobby.hostId === playerId;
  const allReady = lobby.players.every(p => p.isReady || p.isAI || p.id === lobby.hostId);
  const canStart = lobby.players.length >= 2 && allReady;

  return (
    <div style={styles.container}>
      <div style={styles.bg} />
      <div style={styles.panel}>
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.subtitle}>Waiting Room</div>
          <h1 style={styles.title}>SHASN</h1>
          <div style={styles.roomCode}>
            <span style={styles.roomCodeLabel}>Room Code</span>
            <span style={styles.roomCodeValue}>{roomCode}</span>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => navigator.clipboard.writeText(roomCode ?? '')}
              title="Copy room code"
            >
              📋
            </button>
          </div>
        </div>

        {error && (
          <div className="card" style={{ background: 'rgba(192,57,43,0.15)', borderColor: 'var(--red)' }}>
            <span style={{ color: 'var(--red-light)' }}>{error}</span>
            <button className="btn btn-ghost btn-sm" onClick={clearError}>✕</button>
          </div>
        )}

        {/* Player list */}
        <div style={styles.playerList}>
          <div style={styles.sectionTitle}>Players ({lobby.players.length}/{lobby.maxPlayers})</div>
          {lobby.players.map((player, i) => (
            <div
              key={player.id}
              className="card"
              style={{
                ...styles.playerRow,
                borderLeft: `3px solid ${PLAYER_COLORS[i] ?? '#aaa'}`,
                animation: `fadeIn 0.3s ease ${i * 0.05}s both`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{
                  width: 32, height: 32, borderRadius: '50%',
                  background: PLAYER_COLORS[i] ?? '#aaa',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 14, fontWeight: 700, color: '#fff',
                }}>
                  {player.name[0].toUpperCase()}
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>
                    {player.name}
                    {player.id === playerId && <span style={{ color: 'var(--gold)', fontSize: 11, marginLeft: 6 }}>(you)</span>}
                    {player.id === lobby.hostId && <span style={{ color: 'var(--text-muted)', fontSize: 11, marginLeft: 6 }}>host</span>}
                  </div>
                  {player.isAI && (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>🤖 AI — {player.aiDifficulty}</div>
                  )}
                </div>
              </div>
              <span className={`badge ${player.isReady || player.isAI ? 'badge-green' : 'badge-grey'}`}>
                {player.isAI ? 'AI' : player.isReady ? 'Ready' : 'Not ready'}
              </span>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div style={styles.actions}>
          {!me?.isAI && (
            <button
              className={`btn ${me?.isReady ? 'btn-ghost' : 'btn-gold'}`}
              onClick={() => setReady(!me?.isReady)}
              style={{ flex: 1 }}
            >
              {me?.isReady ? 'Not Ready' : 'Ready Up'}
            </button>
          )}

          {isHost && lobby.players.length < lobby.maxPlayers && (
            <div style={{ display: 'flex', gap: 6 }}>
              {(['easy', 'medium', 'hard'] as const).map(d => (
                <button
                  key={d}
                  className="btn btn-ghost btn-sm"
                  onClick={() => addAI(d)}
                  title={`Add ${d} AI`}
                >
                  🤖 {d[0].toUpperCase() + d.slice(1)}
                </button>
              ))}
            </div>
          )}
        </div>

        {isHost && (
          <button
            className="btn btn-gold btn-lg"
            onClick={startGame}
            disabled={!canStart}
            style={{ width: '100%' }}
          >
            {canStart ? 'Start Game' : lobby.players.length < 2 ? 'Need at least 2 players' : 'Waiting for players...'}
          </button>
        )}

        {!isHost && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 14 }}>
            Waiting for host to start the game...
          </div>
        )}

        {/* Instructions */}
        <div className="card" style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          <strong style={{ color: 'var(--gold)', fontFamily: 'var(--font-display)', letterSpacing: '0.05em' }}>
            HOW TO PLAY
          </strong>
          <p style={{ marginTop: 8 }}>
            Each turn: Draw an ideology card, choose your answer to gain resources, buy voter cards, and place voters in zones.
            Win a zone's majority by reaching its threshold. The player with the most zone majorities wins!
          </p>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'auto',
    position: 'relative',
  },
  bg: {
    position: 'absolute',
    inset: 0,
    background: 'radial-gradient(ellipse at 50% 0%, rgba(201,168,76,0.06) 0%, transparent 60%)',
    pointerEvents: 'none',
  },
  panel: {
    width: '100%',
    maxWidth: 520,
    padding: '32px 24px',
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    position: 'relative',
  },
  header: {
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 11,
    letterSpacing: '0.3em',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: 56,
    color: 'var(--gold)',
    lineHeight: 1,
    marginBottom: 16,
  },
  roomCode: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    background: 'var(--bg-tertiary)',
    borderRadius: 8,
    padding: '8px 16px',
    border: '1px solid var(--border)',
  },
  roomCodeLabel: {
    fontSize: 11,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
  },
  roomCodeValue: {
    fontFamily: 'var(--font-display)',
    fontSize: 28,
    color: 'var(--gold)',
    letterSpacing: '0.2em',
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 700,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
    marginBottom: 4,
  },
  playerList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  playerRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 14px',
  },
  actions: {
    display: 'flex',
    gap: 12,
    flexWrap: 'wrap',
    alignItems: 'center',
  },
};
