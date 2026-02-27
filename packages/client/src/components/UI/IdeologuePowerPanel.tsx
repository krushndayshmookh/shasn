import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import {
  IDEOLOGUE_ICONS, IDEOLOGUE_LABELS, IDEOLOGUE_COLORS,
  IDEOLOGUE_POWERS, POWER_THRESHOLDS, RESOURCE_ICONS, RESOURCE_LABELS,
} from '@shasn/shared';
import type { IdeologueType, ResourceType, Resources } from '@shasn/shared';

const IDEOLOGUE_KEYS: IdeologueType[] = ['capitalist', 'showstopper', 'supremo', 'idealist'];
const RESOURCE_KEYS: ResourceType[] = ['campaignFunds', 'mediaAttention', 'publicTrust', 'streetClout'];

export function IdeologuePowerPanel() {
  const { gameState, playerId, useIdeologuePower } = useGame();
  const [expanded, setExpanded] = useState<string | null>(null);

  if (!gameState || !playerId) return null;
  if (gameState.phase !== 'action_phase') return null;
  if (gameState.players[gameState.currentPlayerIndex].id !== playerId) return null;

  const myPlayer = gameState.players.find(p => p.id === playerId);
  if (!myPlayer) return null;

  const usedThisTurn = gameState.powersUsedThisTurn || {};

  // Check which powers are available
  const available: { ideologue: IdeologueType; level: number; desc: string }[] = [];
  for (const ideo of IDEOLOGUE_KEYS) {
    const count = myPlayer.ideologueCounts[ideo] || 0;
    for (const threshold of POWER_THRESHOLDS) {
      if (count >= threshold) {
        const key = `${ideo}_${threshold}`;
        if (!usedThisTurn[key]) {
          available.push({
            ideologue: ideo,
            level: threshold,
            desc: IDEOLOGUE_POWERS[ideo]?.[threshold] || '',
          });
        }
      }
    }
  }

  if (available.length === 0) return null;

  return (
    <div style={styles.container}>
      <div style={styles.title}>IDEOLOGUE POWERS</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {available.map(pw => {
          const key = `${pw.ideologue}_${pw.level}`;
          const isExpanded = expanded === key;
          const color = IDEOLOGUE_COLORS[pw.ideologue];
          return (
            <div key={key}>
              <button
                onClick={() => setExpanded(isExpanded ? null : key)}
                style={{
                  ...styles.powerBtn,
                  borderColor: isExpanded ? color : 'var(--border)',
                  background: isExpanded ? `${color}12` : 'var(--bg-tertiary)',
                }}
              >
                <span>{IDEOLOGUE_ICONS[pw.ideologue]}</span>
                <span style={{ color, fontWeight: 700, fontSize: 12 }}>
                  {IDEOLOGUE_LABELS[pw.ideologue]} L{pw.level}
                </span>
              </button>
              {isExpanded && (
                <PowerActivation
                  ideologue={pw.ideologue}
                  level={pw.level}
                  desc={pw.desc}
                  gameState={gameState}
                  playerId={playerId}
                  onUse={useIdeologuePower}
                  onClose={() => setExpanded(null)}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PowerActivation({
  ideologue, level, desc, gameState, playerId, onUse, onClose,
}: {
  ideologue: IdeologueType; level: number; desc: string;
  gameState: any; playerId: string;
  onUse: (ideo: IdeologueType, lvl: number, opts?: any) => void;
  onClose: () => void;
}) {
  const [targetPlayerId, setTargetPlayerId] = useState('');
  const [targetZoneId, setTargetZoneId] = useState('');
  const [resourcesSpent, setResourcesSpent] = useState<Partial<Resources>>({});

  const otherPlayers = gameState.players.filter((p: any) => p.id !== playerId);
  const needsTarget = ['supremo'].includes(ideologue) || (ideologue === 'showstopper' && level === 6);
  const needsZone = ideologue === 'showstopper' && level === 6;
  const needsResources = (ideologue === 'showstopper' && level === 6) || (ideologue === 'supremo' && level === 6);

  const color = IDEOLOGUE_COLORS[ideologue];

  const handleActivate = () => {
    onUse(ideologue, level, {
      targetPlayerId: targetPlayerId || undefined,
      targetZoneId: targetZoneId || undefined,
      resourcesSpent: Object.keys(resourcesSpent).length > 0 ? resourcesSpent : undefined,
    });
    onClose();
  };

  return (
    <div style={{ padding: '8px 10px', background: `${color}08`, borderRadius: '0 0 8px 8px', border: `1px solid ${color}30`, borderTop: 'none' }}>
      <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.4, marginBottom: 8 }}>{desc}</div>

      {needsTarget && (
        <select className="input" value={targetPlayerId} onChange={e => setTargetPlayerId(e.target.value)} style={{ fontSize: 11, marginBottom: 6 }}>
          <option value="">Target player</option>
          {otherPlayers.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      )}

      {needsZone && (
        <select className="input" value={targetZoneId} onChange={e => setTargetZoneId(e.target.value)} style={{ fontSize: 11, marginBottom: 6 }}>
          <option value="">Target zone</option>
          {(gameState as any).voterTokens && ([] as string[]).concat(
            ...Object.keys(gameState.majorityHolders || {}).length ? [] : []
          )}
        </select>
      )}

      <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
        <button className="btn btn-gold btn-sm" onClick={handleActivate} style={{ flex: 1 }}>
          Activate
        </button>
        <button className="btn btn-ghost btn-sm" onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    background: 'var(--bg-secondary)',
    border: '1px solid var(--border-bright)',
    borderRadius: 10,
    padding: '12px',
  },
  title: {
    fontFamily: 'var(--font-display)', fontSize: 14,
    color: 'var(--gold)', letterSpacing: '0.08em', marginBottom: 6,
  },
  powerBtn: {
    display: 'flex', alignItems: 'center', gap: 6,
    padding: '6px 10px', borderRadius: 6, border: '1px solid',
    cursor: 'pointer', width: '100%', textAlign: 'left' as const,
    transition: 'all 0.15s', background: 'var(--bg-tertiary)',
  },
};
