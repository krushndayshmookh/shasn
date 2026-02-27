import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { RESOURCE_ICONS, RESOURCE_LABELS, GAME_CONFIG } from '@shasn/shared';
import { totalResources } from '@shasn/shared';
import type { ResourceType, Resources } from '@shasn/shared';

const RESOURCE_KEYS: ResourceType[] = ['campaignFunds', 'mediaAttention', 'publicTrust', 'streetClout'];

export function ResourceDiscardPanel() {
  const { gameState, playerId, discardResources, isMyTurn } = useGame();
  const [toDiscard, setToDiscard] = useState<Partial<Resources>>({});

  if (!gameState || gameState.phase !== 'resource_discard') return null;

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  if (currentPlayer.id !== playerId) {
    return (
      <div style={styles.container}>
        <div style={styles.tag}>RESOURCE CAP</div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          {currentPlayer.name} must discard excess resources...
        </p>
      </div>
    );
  }

  const resources = currentPlayer.resources;
  const total = totalResources(resources);
  const excess = total - GAME_CONFIG.RESOURCE_CAP;
  const discardTotal = Object.values(toDiscard).reduce((s, v) => s + (v || 0), 0);
  const remaining = excess - discardTotal;

  const adjust = (key: ResourceType, delta: number) => {
    const current = toDiscard[key] || 0;
    const max = resources[key];
    const next = Math.max(0, Math.min(max, current + delta));
    setToDiscard(prev => ({ ...prev, [key]: next }));
  };

  const handleSubmit = () => {
    if (remaining === 0) {
      discardResources(toDiscard);
      setToDiscard({});
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.tag}>RESOURCE CAP EXCEEDED</div>
      <h3 style={styles.title}>Discard {excess} Resource{excess > 1 ? 's' : ''}</h3>
      <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
        You have {total} resources (max {GAME_CONFIG.RESOURCE_CAP}). Discard {remaining} more.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
        {RESOURCE_KEYS.map(key => (
          <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 24, textAlign: 'center' }}>{RESOURCE_ICONS[key]}</span>
            <span style={{ flex: 1, fontSize: 12 }}>{RESOURCE_LABELS[key]} ({resources[key]})</span>
            <button className="btn btn-ghost btn-sm" onClick={() => adjust(key, -1)} disabled={(toDiscard[key] || 0) <= 0}>−</button>
            <span style={{ width: 24, textAlign: 'center', fontWeight: 700 }}>{toDiscard[key] || 0}</span>
            <button className="btn btn-ghost btn-sm" onClick={() => adjust(key, 1)} disabled={(toDiscard[key] || 0) >= resources[key] || remaining <= 0}>+</button>
          </div>
        ))}
      </div>

      <button className="btn btn-gold" onClick={handleSubmit} disabled={remaining !== 0} style={{ width: '100%' }}>
        {remaining === 0 ? 'Confirm Discard' : `Select ${remaining} more`}
      </button>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    background: 'var(--bg-secondary)',
    border: '1px solid var(--red)',
    borderRadius: 10,
    padding: '14px',
    boxShadow: '0 0 15px rgba(192,57,43,0.15)',
  },
  tag: {
    fontSize: 10, fontWeight: 700, color: 'var(--red-light)',
    textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: 4,
  },
  title: {
    fontFamily: 'var(--font-display)', fontSize: 16,
    color: 'var(--red-light)', marginBottom: 4,
  },
};
