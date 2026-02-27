import React, { useState } from 'react';
import { useGame } from '../context/GameContext';

export function HomePage() {
  const { createRoom, joinRoom, error, clearError, isConnected } = useGame();
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [mode, setMode] = useState<'none' | 'create' | 'join'>('none');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (playerName.trim()) createRoom(playerName.trim());
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (playerName.trim() && roomCode.trim()) joinRoom(roomCode.trim(), playerName.trim());
  };

  return (
    <div style={styles.container}>
      <div style={styles.bg} />
      <div style={styles.content}>
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.tagline}>A Political Strategy Game</div>
          <h1 style={styles.title}>SHASN</h1>
          <p style={styles.subtitle}>
            Compete for districts. Build your ideology. Win the election.
          </p>
        </div>

        {/* Connection status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 24, justifyContent: 'center' }}>
          <div style={{
            width: 8, height: 8, borderRadius: '50%',
            background: isConnected ? '#2ecc71' : '#e74c3c',
            boxShadow: isConnected ? '0 0 6px #2ecc71' : '0 0 6px #e74c3c',
          }} />
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {isConnected ? 'Server connected' : 'Connecting to server...'}
          </span>
        </div>

        {/* Error */}
        {error && (
          <div style={styles.error}>
            {error}
            <button onClick={clearError} style={styles.errorClose}>✕</button>
          </div>
        )}

        {/* Main buttons */}
        {mode === 'none' && (
          <div style={styles.buttonGroup} className="animate-fade-in">
            <button
              className="btn btn-gold btn-lg"
              onClick={() => setMode('create')}
              disabled={!isConnected}
            >
              Create Game
            </button>
            <button
              className="btn btn-ghost btn-lg"
              onClick={() => setMode('join')}
              disabled={!isConnected}
            >
              Join Game
            </button>
          </div>
        )}

        {/* Create form */}
        {mode === 'create' && (
          <form onSubmit={handleCreate} style={styles.form} className="animate-slide-up">
            <h2 style={styles.formTitle}>Create New Game</h2>
            <input
              className="input"
              type="text"
              placeholder="Your name"
              value={playerName}
              onChange={e => setPlayerName(e.target.value)}
              maxLength={20}
              autoFocus
            />
            <div style={{ display: 'flex', gap: 12 }}>
              <button type="submit" className="btn btn-gold" style={{ flex: 1 }} disabled={!playerName.trim()}>
                Create Room
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setMode('none')}>
                Back
              </button>
            </div>
          </form>
        )}

        {/* Join form */}
        {mode === 'join' && (
          <form onSubmit={handleJoin} style={styles.form} className="animate-slide-up">
            <h2 style={styles.formTitle}>Join Game</h2>
            <input
              className="input"
              type="text"
              placeholder="Your name"
              value={playerName}
              onChange={e => setPlayerName(e.target.value)}
              maxLength={20}
              autoFocus
            />
            <input
              className="input"
              type="text"
              placeholder="Room code"
              value={roomCode}
              onChange={e => setRoomCode(e.target.value.toUpperCase())}
              maxLength={10}
            />
            <div style={{ display: 'flex', gap: 12 }}>
              <button type="submit" className="btn btn-gold" style={{ flex: 1 }}
                disabled={!playerName.trim() || !roomCode.trim()}>
                Join Room
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setMode('none')}>
                Back
              </button>
            </div>
          </form>
        )}

        {/* Features */}
        <div style={styles.features}>
          <FeaturePill icon="🗳" text="2-5 Players" />
          <FeaturePill icon="🤖" text="AI Opponents" />
          <FeaturePill icon="🌐" text="Online Multiplayer" />
          <FeaturePill icon="🃏" text="75+ Cards" />
        </div>
      </div>
    </div>
  );
}

function FeaturePill({ icon, text }: { icon: string; text: string }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 6,
      padding: '6px 14px', background: 'rgba(255,255,255,0.05)',
      borderRadius: 20, fontSize: 13, color: 'var(--text-secondary)',
      border: '1px solid var(--border)',
    }}>
      <span>{icon}</span>
      <span>{text}</span>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  bg: {
    position: 'absolute',
    inset: 0,
    background: 'radial-gradient(ellipse at 50% 20%, rgba(201,168,76,0.08) 0%, transparent 60%), radial-gradient(ellipse at 80% 80%, rgba(41,128,185,0.08) 0%, transparent 50%)',
    pointerEvents: 'none',
  },
  content: {
    width: '100%',
    maxWidth: 480,
    padding: '40px 24px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 24,
    position: 'relative',
  },
  header: {
    textAlign: 'center',
  },
  tagline: {
    fontSize: 11,
    letterSpacing: '0.3em',
    color: 'var(--gold-dim)',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: 96,
    letterSpacing: '0.08em',
    color: 'var(--gold)',
    lineHeight: 1,
    textShadow: '0 0 40px rgba(201,168,76,0.4)',
    marginBottom: 12,
  },
  subtitle: {
    color: 'var(--text-secondary)',
    fontSize: 15,
  },
  error: {
    background: 'rgba(192,57,43,0.2)',
    border: '1px solid var(--red)',
    borderRadius: 8,
    padding: '10px 16px',
    color: 'var(--red-light)',
    fontSize: 14,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    width: '100%',
  },
  errorClose: {
    background: 'none',
    border: 'none',
    color: 'var(--red-light)',
    cursor: 'pointer',
    fontSize: 16,
    padding: '0 4px',
  },
  buttonGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    width: '100%',
  },
  form: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  formTitle: {
    fontFamily: 'var(--font-display)',
    fontSize: 24,
    color: 'var(--gold)',
    letterSpacing: '0.05em',
    marginBottom: 4,
  },
  features: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
};
