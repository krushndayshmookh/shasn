import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { ZONES } from '@shasn/shared';

export function GerrymanderPanel() {
  const { gameState, playerId, gerrymander } = useGame();
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [selectedTargetZone, setSelectedTargetZone] = useState<string | null>(null);

  if (!gameState || !playerId) return null;

  const gerrymandersAvailable = (gameState.gerrymandersAvailable ?? 0) - (gameState.gerrymandersUsedThisTurn ?? 0);
  if (gerrymandersAvailable <= 0) return null;

  // Zones where player holds majority
  const myMajorityZoneIds = Object.entries(gameState.majorityHolders)
    .filter(([, holderId]) => holderId === playerId)
    .map(([zoneId]) => zoneId);

  if (myMajorityZoneIds.length === 0) return null;

  // Collect valid source zones (majority zones + adjacent)
  const allValidZoneIds = new Set<string>();
  for (const zid of myMajorityZoneIds) {
    allValidZoneIds.add(zid);
    const zone = ZONES.find(z => z.id === zid);
    zone?.adjacentZones.forEach(a => allValidZoneIds.add(a));
  }

  // Non-majority, non-volatile, non-coalition tokens in valid zones
  const coalitionZoneIds = new Set(
    (gameState.coalitions || []).filter(c => c.status === 'active').map(c => c.zoneId)
  );

  const movableTokens = gameState.voterTokens.filter(
    t => !t.isMajority && !t.isVolatile && allValidZoneIds.has(t.zoneId) && !coalitionZoneIds.has(t.zoneId)
  );

  const validTargets = [...allValidZoneIds].filter(zid => {
    if (coalitionZoneIds.has(zid)) return false;
    const zone = ZONES.find(z => z.id === zid);
    if (!zone) return false;
    const filled = gameState.voterTokens.filter(t => t.zoneId === zid).length;
    return filled < zone.voterSlots;
  });

  const handleConfirm = () => {
    if (selectedTokenId && selectedTargetZone) {
      gerrymander(selectedTokenId, selectedTargetZone);
      setSelectedTokenId(null);
      setSelectedTargetZone(null);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.title}>
        GERRYMANDER ({gerrymandersAvailable} move{gerrymandersAvailable > 1 ? 's' : ''} left)
      </div>

      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>
        Move a non-majority voter in/around your majority zones.
      </div>

      {/* Select token */}
      <div style={styles.section}>
        <div style={styles.sectionLabel}>Select token to move</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 120, overflowY: 'auto' }}>
          {movableTokens.length === 0 && (
            <div style={{ color: 'var(--text-muted)', fontSize: 11 }}>No movable tokens.</div>
          )}
          {movableTokens.map(token => {
            const player = gameState.players.find(p => p.id === token.playerId);
            const zone = ZONES.find(z => z.id === token.zoneId);
            const isSelected = selectedTokenId === token.id;
            return (
              <button
                key={token.id}
                onClick={() => { setSelectedTokenId(token.id); setSelectedTargetZone(null); }}
                style={{
                  ...styles.optionBtn,
                  borderColor: isSelected ? 'var(--gold)' : 'var(--border)',
                  background: isSelected ? 'rgba(201,168,76,0.1)' : 'var(--bg-tertiary)',
                }}
              >
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: player?.color ?? '#aaa' }} />
                <span style={{ fontSize: 11 }}>{player?.name} in {zone?.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Select target */}
      {selectedTokenId && (
        <div style={styles.section}>
          <div style={styles.sectionLabel}>Destination</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {validTargets
              .filter(zid => {
                const t = movableTokens.find(t => t.id === selectedTokenId);
                return t && zid !== t.zoneId;
              })
              .map(zid => {
                const zone = ZONES.find(z => z.id === zid);
                const isSelected = selectedTargetZone === zid;
                return (
                  <button
                    key={zid}
                    onClick={() => setSelectedTargetZone(zid)}
                    style={{
                      ...styles.zoneBtn,
                      borderColor: isSelected ? 'var(--gold)' : 'var(--border)',
                      background: isSelected ? 'rgba(201,168,76,0.1)' : 'var(--bg-tertiary)',
                      color: isSelected ? 'var(--gold)' : 'var(--text-secondary)',
                    }}
                  >
                    {zone?.name}
                  </button>
                );
              })}
          </div>
        </div>
      )}

      <button
        className="btn btn-gold btn-sm"
        onClick={handleConfirm}
        disabled={!selectedTokenId || !selectedTargetZone}
        style={{ width: '100%', marginTop: 4 }}
      >
        Move Token
      </button>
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
    fontFamily: 'var(--font-display)',
    fontSize: 14,
    color: 'var(--gold)',
    letterSpacing: '0.08em',
    marginBottom: 4,
  },
  section: { marginBottom: 8 },
  sectionLabel: {
    fontSize: 10, fontWeight: 700, color: 'var(--text-muted)',
    textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4,
  },
  optionBtn: {
    display: 'flex', alignItems: 'center', gap: 6,
    padding: '5px 8px', borderRadius: 5, border: '1px solid',
    background: 'var(--bg-tertiary)', color: 'var(--text-primary)',
    cursor: 'pointer', fontSize: 11, textAlign: 'left' as const, transition: 'all 0.15s',
  },
  zoneBtn: {
    padding: '4px 8px', borderRadius: 5, border: '1px solid',
    cursor: 'pointer', fontSize: 11, fontWeight: 600, transition: 'all 0.15s',
  },
};
