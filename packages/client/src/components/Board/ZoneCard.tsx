import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import type { Zone } from '@shasn/shared';

interface Props {
  zone: Zone;
}

export function ZoneCard({ zone }: Props) {
  const { gameState, playerId, isMyTurn, placeVoter } = useGame();
  const [isHovered, setIsHovered] = useState(false);

  if (!gameState) return null;

  const myPlayer = gameState.players.find(p => p.id === playerId);
  const majorityHolder = gameState.majorityHolders[zone.id];
  const majorityPlayer = majorityHolder ? gameState.players.find(p => p.id === majorityHolder) : null;
  const isFrozen = gameState.frozenZones.includes(zone.id);

  // Tokens in this zone
  const tokens = gameState.voterTokens.filter(t => t.zoneId === zone.id);
  const playerTokenMap: Record<string, { count: number; color: string; name: string; isMajority: boolean; volatileCount: number }> = {};

  for (const token of tokens) {
    const player = gameState.players.find(p => p.id === token.playerId);
    if (!player) continue;
    if (!playerTokenMap[token.playerId]) {
      playerTokenMap[token.playerId] = { count: 0, color: player.color, name: player.name, isMajority: false, volatileCount: 0 };
    }
    playerTokenMap[token.playerId].count++;
    if (token.isMajority) playerTokenMap[token.playerId].isMajority = true;
    if (token.isVolatile) playerTokenMap[token.playerId].volatileCount++;
  }

  const filledSlots = tokens.length;
  const emptySlots = zone.voterSlots - filledSlots;

  // Can place voter here during action phase
  const canPlace = isMyTurn &&
    gameState.phase === 'action_phase' &&
    !majorityHolder &&
    !isFrozen &&
    myPlayer &&
    myPlayer.pendingVoterCards.length > 0;

  const firstPendingCard = myPlayer?.pendingVoterCards[0];
  const spaceAvailable = emptySlots >= (firstPendingCard?.pegs ?? 0);
  const isClickable = canPlace && spaceAvailable;

  // Check for coalition in this zone
  const coalition = gameState.coalitions?.find(c => c.zoneId === zone.id && c.status === 'active');

  const handleClick = () => {
    if (!isClickable || !firstPendingCard) return;
    placeVoter(zone.id, firstPendingCard.id);
  };

  return (
    <div
      onClick={handleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        ...styles.card,
        borderColor: majorityPlayer
          ? majorityPlayer.color
          : coalition
          ? 'var(--gold)'
          : isClickable && isHovered
          ? 'var(--gold)'
          : isFrozen
          ? 'var(--blue)'
          : zone.isVolatile
          ? 'rgba(201,168,76,0.3)'
          : 'var(--border)',
        cursor: isClickable ? 'pointer' : 'default',
        transform: isClickable && isHovered ? 'scale(1.02)' : 'scale(1)',
        background: majorityPlayer
          ? `linear-gradient(135deg, var(--bg-card), ${majorityPlayer.color}11)`
          : isFrozen
          ? 'rgba(41,128,185,0.05)'
          : 'var(--bg-card)',
        boxShadow: majorityPlayer
          ? `0 0 12px ${majorityPlayer.color}40`
          : isClickable && isHovered
          ? 'var(--shadow-glow)'
          : 'var(--shadow-card)',
      }}
    >
      {/* Zone name and flags */}
      <div style={styles.header}>
        <div style={{ flex: 1 }}>
          <div style={styles.zoneName}>{zone.name}</div>
          <div style={styles.zoneDetails}>
            <span title="Voter slots">🏠 {filledSlots}/{zone.voterSlots}</span>
            <span title="Majority threshold">⚖ {zone.majorityThreshold}</span>
            {zone.isVolatile && <span className="badge badge-gold" title="Volatile — triggers Headlines">⚡</span>}
            {isFrozen && <span className="badge badge-blue">❄ Frozen</span>}
            {coalition && <span className="badge badge-gold" title="Coalition zone">🤝</span>}
          </div>
        </div>
        {majorityPlayer && (
          <div style={{
            ...styles.majorityBadge,
            background: majorityPlayer.color + '22',
            borderColor: majorityPlayer.color,
            color: majorityPlayer.color,
          }}>
            ✦ {majorityPlayer.name}
          </div>
        )}
      </div>

      {/* Voter tokens */}
      <div style={styles.tokens}>
        {Object.values(playerTokenMap).map((entry, i) => (
          <div key={i} style={styles.tokenGroup}>
            {Array.from({ length: entry.count }).map((_, j) => (
              <div
                key={j}
                title={`${entry.name}${entry.isMajority ? ' (majority)' : ''}`}
                style={{
                  ...styles.token,
                  background: entry.color,
                  boxShadow: entry.isMajority ? `0 0 6px ${entry.color}` : 'none',
                  border: entry.isMajority ? `2px solid #fff` : '2px solid transparent',
                }}
              />
            ))}
          </div>
        ))}
        {Array.from({ length: Math.min(emptySlots, 8) }).map((_, i) => (
          <div key={`empty_${i}`} style={styles.tokenEmpty} />
        ))}
        {emptySlots > 8 && <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>+{emptySlots - 8}</span>}
      </div>

      {/* Progress bar */}
      <div style={styles.progressContainer}>
        {Object.values(playerTokenMap).map((entry, i) => {
          const pct = (entry.count / zone.voterSlots) * 100;
          return (
            <div
              key={i}
              style={{
                ...styles.progressSegment,
                width: `${pct}%`,
                background: entry.color,
                opacity: entry.isMajority ? 1 : 0.7,
              }}
            />
          );
        })}
      </div>

      {/* Place hint */}
      {isClickable && isHovered && firstPendingCard && (
        <div style={styles.placeHint}>
          Click to place {firstPendingCard.pegs} voter{firstPendingCard.pegs > 1 ? 's' : ''}
        </div>
      )}
      {canPlace && !spaceAvailable && isHovered && (
        <div style={{ ...styles.placeHint, color: 'var(--red-light)' }}>Not enough space</div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  card: {
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 10,
    padding: '10px',
    transition: 'all 0.2s ease',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    height: '100%',
    minHeight: 120,
  },
  header: { display: 'flex', alignItems: 'flex-start', gap: 8 },
  zoneName: { fontFamily: 'var(--font-display)', fontSize: 14, letterSpacing: '0.05em', color: 'var(--text-primary)', lineHeight: 1.2 },
  zoneDetails: { display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 2, fontSize: 10, color: 'var(--text-muted)', alignItems: 'center' },
  majorityBadge: { fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 4, border: '1px solid', whiteSpace: 'nowrap', flexShrink: 0 },
  tokens: { display: 'flex', flexWrap: 'wrap', gap: 4, flex: 1, alignContent: 'flex-start' },
  tokenGroup: { display: 'flex', gap: 2 },
  token: { width: 16, height: 16, borderRadius: '50%', transition: 'all 0.2s' },
  tokenEmpty: { width: 16, height: 16, borderRadius: '50%', border: '1px dashed var(--border)', background: 'transparent' },
  progressContainer: { height: 4, background: 'var(--bg-tertiary)', borderRadius: 2, display: 'flex', overflow: 'hidden' },
  progressSegment: { height: '100%', transition: 'width 0.3s ease' },
  placeHint: { position: 'absolute', bottom: 6, left: 0, right: 0, textAlign: 'center', fontSize: 10, color: 'var(--gold)', fontWeight: 700, letterSpacing: '0.05em' },
};
