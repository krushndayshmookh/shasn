import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { ZONES } from '@shasn/shared';

export function GerrymanderModal() {
  const { gameState, playerId, gerrymander, endPlacePhase } = useGame();
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [selectedTargetZone, setSelectedTargetZone] = useState<string | null>(null);

  if (!gameState) return null;

  const fromZoneId = gameState.pendingGerrymander;
  if (!fromZoneId) return null;

  const fromZone = ZONES.find(z => z.id === fromZoneId);
  if (!fromZone) return null;

  const validSourceZoneIds = [fromZoneId, ...fromZone.adjacentZones];
  const validTargetZoneIds = [fromZoneId, ...fromZone.adjacentZones];

  // Non-majority tokens in valid source zones
  const movableTokens = gameState.voterTokens.filter(
    t => !t.isMajority && validSourceZoneIds.includes(t.zoneId)
  );

  // Valid target zones (not the token's current zone, not full, no majority)
  const validTargets = validTargetZoneIds.filter(zid => {
    if (gameState.majorityHolders[zid]) return false;
    const zone = ZONES.find(z => z.id === zid);
    if (!zone) return false;
    const filled = gameState.voterTokens.filter(t => t.zoneId === zid).length;
    return filled < zone.voterSlots;
  });

  const handleConfirm = () => {
    if (selectedTokenId && selectedTargetZone) {
      gerrymander(selectedTokenId, selectedTargetZone);
    }
  };

  const handleSkip = () => {
    endPlacePhase();
  };

  return (
    <div className="modal-overlay">
      <div className="modal" style={{ maxWidth: 500 }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 28, color: 'var(--gold)', marginBottom: 4 }}>
          GERRYMANDERING
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 20 }}>
          You formed a majority in <strong style={{ color: 'var(--text-primary)' }}>{fromZone.name}</strong>!
          Move one non-majority voter token to or from an adjacent zone.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Select token */}
          <div>
            <div style={styles.sectionLabel}>Select token to move</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
              {movableTokens.length === 0 && (
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No movable tokens available.</div>
              )}
              {movableTokens.map(token => {
                const player = gameState.players.find(p => p.id === token.playerId);
                const zone = ZONES.find(z => z.id === token.zoneId);
                const isSelected = selectedTokenId === token.id;
                return (
                  <button
                    key={token.id}
                    onClick={() => setSelectedTokenId(token.id)}
                    style={{
                      ...styles.optionBtn,
                      borderColor: isSelected ? 'var(--gold)' : 'var(--border)',
                      background: isSelected ? 'rgba(201,168,76,0.1)' : 'var(--bg-tertiary)',
                    }}
                  >
                    <div style={{ width: 12, height: 12, borderRadius: '50%', background: player?.color ?? '#aaa' }} />
                    <span>{player?.name} in {zone?.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Select target zone */}
          {selectedTokenId && (
            <div>
              <div style={styles.sectionLabel}>Select destination zone</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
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
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          <button
            className="btn btn-gold"
            onClick={handleConfirm}
            disabled={!selectedTokenId || !selectedTargetZone}
            style={{ flex: 1 }}
          >
            Move Token
          </button>
          <button className="btn btn-ghost" onClick={handleSkip}>
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  sectionLabel: {
    fontSize: 11,
    fontWeight: 700,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
    marginBottom: 6,
  },
  optionBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 12px',
    borderRadius: 6,
    border: '1px solid',
    background: 'var(--bg-tertiary)',
    color: 'var(--text-primary)',
    cursor: 'pointer',
    fontSize: 13,
    textAlign: 'left',
    transition: 'all 0.15s',
  },
  zoneBtn: {
    padding: '6px 12px',
    borderRadius: 6,
    border: '1px solid',
    cursor: 'pointer',
    fontSize: 12,
    fontWeight: 600,
    transition: 'all 0.15s',
  },
};
