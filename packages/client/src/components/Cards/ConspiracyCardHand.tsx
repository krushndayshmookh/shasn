import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { ZONES } from '@shasn/shared';
import type { ConspiracyCard } from '@shasn/shared';

function PlayConspiracyModal({
  card,
  onClose,
}: {
  card: ConspiracyCard;
  onClose: () => void;
}) {
  const { gameState, playerId, playConspiracy } = useGame();
  const [targetPlayer, setTargetPlayer] = useState<string>('');
  const [targetZone, setTargetZone] = useState<string>('');

  if (!gameState) return null;

  const needsPlayerTarget: boolean = (
    ['steal_resource', 'block_zone', 'press_embargo'].includes(card.effectType) &&
    !!(card.effectData as Record<string, unknown>).fromTarget
  );

  const needsZoneTarget = [
    'remove_voter', 'add_voter_self', 'block_zone', 'move_voter',
  ].includes(card.effectType);

  const otherPlayers = gameState.players.filter(p => p.id !== playerId);

  const handlePlay = () => {
    playConspiracy(
      card.id,
      needsPlayerTarget && targetPlayer ? targetPlayer : undefined,
      needsZoneTarget && targetZone ? targetZone : undefined,
    );
    onClose();
  };

  const canPlay =
    (!needsPlayerTarget || targetPlayer) &&
    (!needsZoneTarget || targetZone);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, color: 'var(--red-light)', fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', marginBottom: 4 }}>
            Play Conspiracy Card
          </div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, color: 'var(--gold)' }}>
            {card.name}
          </h2>
        </div>

        <p style={{ color: 'var(--text-primary)', fontSize: 14, lineHeight: 1.6, marginBottom: 8 }}>
          {card.description}
        </p>
        <p style={{ color: 'var(--text-muted)', fontSize: 12, fontStyle: 'italic', marginBottom: 16 }}>
          "{card.flavourText}"
        </p>

        {card.isInterrupt && (
          <div style={{ background: 'rgba(192,57,43,0.15)', borderRadius: 6, padding: '8px 12px', marginBottom: 12, fontSize: 12, color: 'var(--red-light)' }}>
            ⚡ INTERRUPT — Can be played at any time, even during another player's turn.
          </div>
        )}

        {needsPlayerTarget && (
          <div style={{ marginBottom: 12 }}>
            <div style={styles.label}>Target Player</div>
            <select
              value={targetPlayer}
              onChange={e => setTargetPlayer(e.target.value)}
              className="input"
            >
              <option value="">— Select target —</option>
              {otherPlayers.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        )}

        {needsZoneTarget && (
          <div style={{ marginBottom: 12 }}>
            <div style={styles.label}>Target Zone</div>
            <select
              value={targetZone}
              onChange={e => setTargetZone(e.target.value)}
              className="input"
            >
              <option value="">— Select zone —</option>
              {ZONES.map(z => (
                <option key={z.id} value={z.id}>{z.name}</option>
              ))}
            </select>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
          <button className="btn btn-danger" onClick={handlePlay} disabled={!canPlay} style={{ flex: 1 }}>
            Play Card
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export function ConspiracyCardHand() {
  const { myPlayer } = useGame();
  const [selectedCard, setSelectedCard] = useState<ConspiracyCard | null>(null);

  if (!myPlayer || myPlayer.conspiracyHand.length === 0) return null;

  return (
    <>
      {selectedCard && (
        <PlayConspiracyModal card={selectedCard} onClose={() => setSelectedCard(null)} />
      )}

      <div style={styles.container}>
        <div style={styles.label}>Conspiracy Cards ({myPlayer.conspiracyHand.length})</div>
        <div style={styles.cardList}>
          {myPlayer.conspiracyHand.map(card => (
            <button
              key={card.id}
              onClick={() => setSelectedCard(card)}
              style={styles.conspiracyCard}
              title={card.description}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <span style={styles.cardName}>{card.name}</span>
                {card.isInterrupt && <span style={styles.interruptBadge}>INT</span>}
              </div>
              <div style={styles.cardDesc}>{card.description.slice(0, 60)}...</div>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '12px',
    borderTop: '1px solid var(--border)',
    flex: 1,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  label: {
    fontSize: 11,
    fontWeight: 700,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
    marginBottom: 4,
  },
  cardList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    overflowY: 'auto',
    flex: 1,
  },
  conspiracyCard: {
    background: 'rgba(192,57,43,0.1)',
    border: '1px solid rgba(192,57,43,0.3)',
    borderRadius: 8,
    padding: '8px 10px',
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'all 0.2s',
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
  },
  cardName: {
    fontSize: 12,
    fontWeight: 700,
    color: 'var(--text-primary)',
  },
  cardDesc: {
    fontSize: 10,
    color: 'var(--text-muted)',
    lineHeight: 1.4,
  },
  interruptBadge: {
    fontSize: 9,
    fontWeight: 700,
    color: 'var(--red-light)',
    background: 'rgba(192,57,43,0.2)',
    padding: '1px 4px',
    borderRadius: 3,
    letterSpacing: '0.05em',
    flexShrink: 0,
  },
};
