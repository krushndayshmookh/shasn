import React from 'react';
import { useGame } from '../../context/GameContext';
import { RESOURCE_ICONS, RESOURCE_LABELS } from '@shasn/shared';
import type { ResourceType } from '@shasn/shared';

const RESOURCE_KEYS: ResourceType[] = ['campaignFunds', 'mediaAttention', 'publicTrust', 'streetClout'];

export function StartingResourcePicker() {
  const { gameState, playerId, chooseStartingResource, isMySetupTurn } = useGame();

  if (!gameState || gameState.phase !== 'choose_starting_resources') return null;

  const setupPlayer = gameState.players[gameState.setupPlayerIndex];
  const isMe = setupPlayer?.id === playerId;
  const remaining = setupPlayer?.startingResourcesRemaining ?? 0;

  if (remaining <= 0) return null;

  return (
    <div style={styles.container}>
      <div style={styles.tag}>SETUP</div>
      <h3 style={styles.title}>
        {isMe ? 'Choose Your Starting Resources' : `${setupPlayer?.name} is choosing...`}
      </h3>
      {isMe && (
        <>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
            Pick {remaining} more resource{remaining > 1 ? 's' : ''} (one at a time).
          </p>
          <div style={styles.grid}>
            {RESOURCE_KEYS.map(key => (
              <button
                key={key}
                className="btn btn-ghost"
                onClick={() => chooseStartingResource(key)}
                style={styles.resourceBtn}
              >
                <span style={{ fontSize: 24 }}>{RESOURCE_ICONS[key]}</span>
                <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{RESOURCE_LABELS[key]}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    background: 'var(--bg-secondary)',
    border: '1px solid var(--gold)',
    borderRadius: 10,
    padding: '16px',
    boxShadow: '0 0 20px rgba(201,168,76,0.15)',
  },
  tag: {
    fontSize: 10, fontWeight: 700, color: 'var(--gold-dim)',
    textTransform: 'uppercase', letterSpacing: '0.2em', marginBottom: 4,
  },
  title: {
    fontFamily: 'var(--font-display)', fontSize: 18,
    color: 'var(--gold)', marginBottom: 8,
  },
  grid: {
    display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8,
  },
  resourceBtn: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
    padding: '12px', borderRadius: 8,
  },
};
