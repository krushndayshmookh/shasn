import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { RESOURCE_ICONS, RESOURCE_LABELS, totalResources } from '@shasn/shared';
import type { ConspiracyCard, VoterCard, Resources, ResourceType } from '@shasn/shared';

function ResourceCost({ cost }: { cost: Partial<Resources> }) {
  const entries = Object.entries(cost).filter(([, v]) => v && v > 0);
  return (
    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
      {entries.map(([k, v]) => (
        <span key={k} style={styles.costPill}>
          {RESOURCE_ICONS[k]} {v}
        </span>
      ))}
    </div>
  );
}

function ConspiracyPaymentModal({
  card, resources, onBuy, onClose,
}: {
  card: ConspiracyCard; resources: Resources; onBuy: (payment: Partial<Resources>) => void; onClose: () => void;
}) {
  const [payment, setPayment] = useState<Partial<Resources>>({});
  const total = Object.values(payment).reduce((s, v) => s + (v || 0), 0);
  const remaining = card.cost - total;

  const adjustPayment = (key: ResourceType, delta: number) => {
    const current = payment[key] || 0;
    const next = Math.max(0, Math.min(resources[key], current + delta));
    setPayment(prev => ({ ...prev, [key]: next }));
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
        <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 22, color: 'var(--gold)', marginBottom: 4 }}>
          Buy: {card.name}
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 16 }}>
          Cost: {card.cost} resources (any combination). Remaining: {remaining}
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
          {(Object.keys(resources) as ResourceType[]).map(key => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 24, textAlign: 'center' }}>{RESOURCE_ICONS[key]}</span>
              <span style={{ flex: 1, fontSize: 12, color: 'var(--text-secondary)' }}>{RESOURCE_LABELS[key]} ({resources[key]})</span>
              <button className="btn btn-ghost btn-sm" onClick={() => adjustPayment(key, -1)} disabled={(payment[key] || 0) <= 0}>−</button>
              <span style={{ width: 24, textAlign: 'center', fontWeight: 700, fontSize: 14 }}>{payment[key] || 0}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => adjustPayment(key, 1)} disabled={(payment[key] || 0) >= resources[key] || remaining <= 0}>+</button>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-gold" onClick={() => onBuy(payment)} disabled={remaining !== 0} style={{ flex: 1 }}>
            {remaining === 0 ? 'Buy' : `Need ${remaining} more`}
          </button>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export function CardShop() {
  const { gameState, buyVoterCard, buyConspiracyCard, myPlayer } = useGame();
  const [activeTab, setActiveTab] = useState<'voter' | 'conspiracy'>('voter');
  const [payingFor, setPayingFor] = useState<ConspiracyCard | null>(null);

  if (!gameState || !myPlayer) return null;

  const resources = myPlayer.resources;
  const hqCards = gameState.hqMat || [];
  const pendingCount = myPlayer.pendingVoterCards.length;

  return (
    <div style={styles.container}>
      {payingFor && (
        <ConspiracyPaymentModal
          card={payingFor}
          resources={resources}
          onBuy={(payment) => {
            buyConspiracyCard(payingFor.id, payment);
            setPayingFor(null);
          }}
          onClose={() => setPayingFor(null)}
        />
      )}

      <div style={styles.header}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <h3 style={styles.title}>HQ MAT</h3>
          {pendingCount > 0 && (
            <span className="badge badge-gold">{pendingCount} to place</span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div style={styles.tabs}>
        <button
          className={`btn btn-sm ${activeTab === 'voter' ? 'btn-gold' : 'btn-ghost'}`}
          onClick={() => setActiveTab('voter')}
        >
          Vote Bank ({hqCards.length})
        </button>
        <button
          className={`btn btn-sm ${activeTab === 'conspiracy' ? 'btn-gold' : 'btn-ghost'}`}
          onClick={() => setActiveTab('conspiracy')}
        >
          Conspiracy ({gameState.availableConspiracyCards.length})
        </button>
      </div>

      {/* Vote Bank Cards (HQ Mat) */}
      {activeTab === 'voter' && (
        <div style={styles.cardGrid}>
          {hqCards.length === 0 && (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Vote bank deck exhausted.</div>
          )}
          {hqCards.map((card: VoterCard) => {
            const canAffordCard = canAffordVoterCard(resources, card);
            return (
              <div
                key={card.id}
                className="card"
                style={{
                  ...styles.shopCard,
                  opacity: canAffordCard ? 1 : 0.5,
                  borderColor: canAffordCard ? 'var(--border-bright)' : 'var(--border)',
                }}
              >
                <div style={styles.pegIndicator}>
                  {Array.from({ length: card.pegs }).map((_, i) => (
                    <div key={i} style={styles.pegDot} />
                  ))}
                  <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                    {card.pegs} vote{card.pegs > 1 ? 's' : ''}
                  </span>
                </div>
                <div style={styles.cardName}>{card.name}</div>
                <ResourceCost cost={card.cost} />
                {card.markedResource && (
                  <div style={{ fontSize: 10, color: 'var(--gold-dim)', marginTop: 2 }}>
                    Marked: {RESOURCE_ICONS[card.markedResource]} {RESOURCE_LABELS[card.markedResource]}
                  </div>
                )}
                <button
                  className="btn btn-gold btn-sm"
                  onClick={() => buyVoterCard(card.id)}
                  disabled={!canAffordCard}
                  style={{ marginTop: 6, width: '100%' }}
                >
                  {canAffordCard ? 'Buy' : "Can't Afford"}
                </button>
              </div>
            );
          })}
          <div style={{ fontSize: 11, color: 'var(--text-muted)', padding: 4 }}>
            Deck: {gameState.voteBankDeck?.length ?? 0} cards remaining
          </div>
        </div>
      )}

      {/* Conspiracy cards — face down, only cost visible */}
      {activeTab === 'conspiracy' && (
        <div style={styles.cardGrid}>
          {gameState.availableConspiracyCards.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No conspiracy cards available.</div>
          ) : (() => {
            const topCard = gameState.availableConspiracyCards[0];
            const canAffordIt = totalResources(resources) >= topCard.cost;
            return (
              <div className="card" style={{
                ...styles.shopCard,
                opacity: canAffordIt ? 1 : 0.6,
                borderColor: 'var(--border-bright)',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>🃏</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 14, color: 'var(--text-primary)', marginBottom: 4 }}>
                  Conspiracy Card
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>
                  Face down — buy to reveal
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--gold)', marginBottom: 8 }}>
                  Cost: {topCard.cost} any resources
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>
                  {gameState.availableConspiracyCards.length} card{gameState.availableConspiracyCards.length !== 1 ? 's' : ''} remaining in deck
                </div>
                <button
                  className="btn btn-gold btn-sm"
                  onClick={() => setPayingFor(topCard)}
                  disabled={!canAffordIt}
                  style={{ width: '100%' }}
                >
                  {canAffordIt ? 'Buy Top Card' : "Can't Afford"}
                </button>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}

function canAffordVoterCard(resources: Resources, card: VoterCard): boolean {
  for (const [key, val] of Object.entries(card.cost)) {
    if (val && (resources[key as ResourceType] || 0) < val) return false;
  }
  return true;
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    background: 'var(--bg-secondary)',
    borderRadius: 12,
    border: '1px solid var(--border-bright)',
    padding: '14px',
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: 18,
    color: 'var(--gold)',
    letterSpacing: '0.1em',
  },
  tabs: {
    display: 'flex',
    gap: 6,
  },
  cardGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
    gap: 8,
    maxHeight: 280,
    overflowY: 'auto',
  },
  shopCard: {
    padding: '10px',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    transition: 'all 0.2s',
  },
  pegIndicator: {
    display: 'flex',
    gap: 3,
    alignItems: 'center',
    marginBottom: 4,
  },
  pegDot: {
    width: 10,
    height: 10,
    borderRadius: '50%',
    background: 'var(--gold)',
  },
  cardName: {
    fontWeight: 700,
    fontSize: 13,
    color: 'var(--text-primary)',
  },
  cardDesc: {
    fontSize: 11,
    color: 'var(--text-secondary)',
    lineHeight: 1.4,
  },
  costPill: {
    padding: '2px 6px',
    borderRadius: 8,
    background: 'rgba(255,255,255,0.07)',
    fontSize: 11,
    fontWeight: 700,
    color: 'var(--text-primary)',
  },
};
