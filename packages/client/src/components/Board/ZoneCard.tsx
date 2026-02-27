import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import type { Zone, VoterToken } from '@shasn/shared';

interface Props {
  zone: Zone;
}

export function ZoneCard({ zone }: Props) {
  const { gameState, playerId, isMyTurn, placeVoter } = useGame();
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);

  if (!gameState) return null;

  const myPlayer = gameState.players.find(p => p.id === playerId);
  const majorityHolder = gameState.majorityHolders[zone.id];
  const majorityPlayer = majorityHolder ? gameState.players.find(p => p.id === majorityHolder) : null;
  const isFrozen = gameState.frozenZones.includes(zone.id);

  const tokens = gameState.voterTokens.filter(t => t.zoneId === zone.id);
  const tokenBySlot: Record<number, VoterToken> = {};
  let unslottedTokens: VoterToken[] = [];
  for (const t of tokens) {
    if (t.slotIndex != null) {
      tokenBySlot[t.slotIndex] = t;
    } else {
      unslottedTokens.push(t);
    }
  }
  // Backfill tokens without slotIndex into first available slots
  if (unslottedTokens.length > 0) {
    let nextSlot = 0;
    for (const t of unslottedTokens) {
      while (nextSlot < zone.voterSlots && tokenBySlot[nextSlot]) nextSlot++;
      if (nextSlot < zone.voterSlots) {
        tokenBySlot[nextSlot] = t;
        nextSlot++;
      }
    }
  }

  const filledSlots = tokens.length;
  const coalition = gameState.coalitions?.find(c => c.zoneId === zone.id && c.status === 'active');

  // Can the current player place here?
  const canPlace = isMyTurn &&
    gameState.phase === 'action_phase' &&
    !majorityHolder &&
    !isFrozen &&
    myPlayer &&
    myPlayer.pendingVoterCards.length > 0;

  const firstPendingCard = myPlayer?.pendingVoterCards[0];
  const pegsNeeded = firstPendingCard?.pegs ?? 0;

  // Check if a slot click is valid (enough consecutive free slots starting at slotIndex)
  const canPlaceAt = (slotIndex: number): boolean => {
    if (!canPlace || !firstPendingCard) return false;
    for (let i = 0; i < pegsNeeded; i++) {
      const si = slotIndex + i;
      if (si >= zone.voterSlots) return false;
      if (tokenBySlot[si]) return false;
    }
    return true;
  };

  const handleSlotClick = (slotIndex: number) => {
    if (!canPlaceAt(slotIndex) || !firstPendingCard) return;
    placeVoter(zone.id, firstPendingCard.id, slotIndex);
  };

  // Get slots that would be highlighted on hover (preview of placement)
  const previewSlots = new Set<number>();
  if (hoveredSlot !== null && canPlaceAt(hoveredSlot)) {
    for (let i = 0; i < pegsNeeded; i++) {
      previewSlots.add(hoveredSlot + i);
    }
  }

  return (
    <div style={{
      ...styles.card,
      borderColor: majorityPlayer ? majorityPlayer.color
        : coalition ? 'var(--gold)'
        : isFrozen ? 'var(--blue)'
        : 'var(--border)',
      background: majorityPlayer
        ? `linear-gradient(135deg, var(--bg-card), ${majorityPlayer.color}11)`
        : isFrozen ? 'rgba(41,128,185,0.05)' : 'var(--bg-card)',
      boxShadow: majorityPlayer ? `0 0 12px ${majorityPlayer.color}40` : 'var(--shadow-card)',
    }}>
      {/* Header */}
      <div style={styles.header}>
        <div style={{ flex: 1 }}>
          <div style={styles.zoneName}>{zone.name}</div>
          <div style={styles.zoneDetails}>
            <span>🏠 {filledSlots}/{zone.voterSlots}</span>
            <span>⚖ {zone.majorityThreshold}</span>
            {isFrozen && <span className="badge badge-blue">❄</span>}
            {coalition && <span className="badge badge-gold">🤝</span>}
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

      {/* Slot grid */}
      <div style={styles.slotGrid}>
        {Array.from({ length: zone.voterSlots }).map((_, slotIdx) => {
          const token = tokenBySlot[slotIdx];
          const isVolatile = zone.volatileSlots.includes(slotIdx);
          const isPreview = previewSlots.has(slotIdx);
          const clickable = !token && canPlace && canPlaceAt(slotIdx);
          const player = token ? gameState.players.find(p => p.id === token.playerId) : null;

          return (
            <div
              key={slotIdx}
              onClick={() => !token && handleSlotClick(slotIdx)}
              onMouseEnter={() => !token && setHoveredSlot(slotIdx)}
              onMouseLeave={() => setHoveredSlot(null)}
              title={
                token
                  ? `${player?.name}${token.isVolatile ? ' (volatile — permanent)' : ''}`
                  : isVolatile
                  ? `Slot ${slotIdx + 1} — ⚡ Volatile (triggers headline, permanent)`
                  : `Slot ${slotIdx + 1}`
              }
              style={{
                width: 28,
                height: 28,
                borderRadius: isVolatile ? 4 : '50%',
                border: token
                  ? `2px solid ${token.isMajority ? '#fff' : player?.color ?? '#555'}`
                  : isPreview
                  ? `2px solid ${myPlayer?.color ?? 'var(--gold)'}`
                  : isVolatile
                  ? '2px dashed rgba(201,168,76,0.5)'
                  : '1px dashed var(--border)',
                background: token
                  ? player?.color ?? '#555'
                  : isPreview
                  ? `${myPlayer?.color ?? 'var(--gold)'}33`
                  : 'transparent',
                cursor: clickable ? 'pointer' : 'default',
                transition: 'all 0.15s',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 10,
                color: 'var(--text-muted)',
                boxShadow: token?.isMajority ? `0 0 6px ${player?.color}` : isPreview ? `0 0 8px ${myPlayer?.color}40` : 'none',
                position: 'relative',
              }}
            >
              {!token && isVolatile && <span style={{ fontSize: 9, opacity: 0.6 }}>⚡</span>}
              {token?.isMajority && <span style={{ fontSize: 9, color: '#fff' }}>★</span>}
            </div>
          );
        })}
      </div>

      {/* Progress bar */}
      <div style={styles.progressContainer}>
        {(() => {
          const counts: Record<string, { count: number; color: string }> = {};
          for (const t of tokens) {
            const p = gameState.players.find(pl => pl.id === t.playerId);
            if (!p) continue;
            if (!counts[t.playerId]) counts[t.playerId] = { count: 0, color: p.color };
            counts[t.playerId].count++;
          }
          return Object.values(counts).map((entry, i) => (
            <div key={i} style={{ height: '100%', width: `${(entry.count / zone.voterSlots) * 100}%`, background: entry.color, transition: 'width 0.3s' }} />
          ));
        })()}
      </div>

      {/* Place hint */}
      {canPlace && hoveredSlot !== null && !canPlaceAt(hoveredSlot) && !tokenBySlot[hoveredSlot] && (
        <div style={styles.placeHint}>
          <span style={{ color: 'var(--red-light)' }}>Need {pegsNeeded} consecutive free slot{pegsNeeded > 1 ? 's' : ''}</span>
        </div>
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
    minHeight: 130,
  },
  header: { display: 'flex', alignItems: 'flex-start', gap: 8 },
  zoneName: { fontFamily: 'var(--font-display)', fontSize: 13, letterSpacing: '0.05em', color: 'var(--text-primary)', lineHeight: 1.2 },
  zoneDetails: { display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2, fontSize: 10, color: 'var(--text-muted)', alignItems: 'center' },
  majorityBadge: { fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 4, border: '1px solid', whiteSpace: 'nowrap', flexShrink: 0 },
  slotGrid: { display: 'flex', flexWrap: 'wrap', gap: 4, flex: 1, alignContent: 'flex-start' },
  progressContainer: { height: 3, background: 'var(--bg-tertiary)', borderRadius: 2, display: 'flex', overflow: 'hidden' },
  placeHint: { position: 'absolute', bottom: 4, left: 0, right: 0, textAlign: 'center', fontSize: 9, fontWeight: 700 },
};
