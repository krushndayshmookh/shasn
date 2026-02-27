import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { VOTER_CARDS, RESOURCE_ICONS, canAfford } from '@shasn/shared';
import type { ConspiracyCard } from '@shasn/shared';

function ResourceCost({ cost }: { cost: Record<string, number | undefined> }) {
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

export function CardShop() {
  const { gameState, buyVoterCard, buyConspiracyCard, endBuyPhase, myPlayer } = useGame();
  const [activeTab, setActiveTab] = useState<'voter' | 'conspiracy'>('voter');

  if (!gameState || !myPlayer) return null;

  const resources = myPlayer.resources;
  const pendingCount = myPlayer.pendingVoterCards.length;

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <h3 style={styles.title}>CARD SHOP</h3>
          {pendingCount > 0 && (
            <span className="badge badge-gold">
              {pendingCount} to place
            </span>
          )}
        </div>
        <button className="btn btn-ghost btn-sm" onClick={endBuyPhase}>
          Done Buying →
        </button>
      </div>

      {/* Tabs */}
      <div style={styles.tabs}>
        <button
          className={`btn btn-sm ${activeTab === 'voter' ? 'btn-gold' : 'btn-ghost'}`}
          onClick={() => setActiveTab('voter')}
        >
          Voter Cards
        </button>
        <button
          className={`btn btn-sm ${activeTab === 'conspiracy' ? 'btn-gold' : 'btn-ghost'}`}
          onClick={() => setActiveTab('conspiracy')}
        >
          Conspiracy Cards ({gameState.availableConspiracyCards.length})
        </button>
      </div>

      {/* Voter cards */}
      {activeTab === 'voter' && (
        <div style={styles.cardGrid}>
          {VOTER_CARDS.map(card => {
            const affordable = canAfford(resources, card.cost);
            return (
              <div
                key={card.id}
                className="card"
                style={{
                  ...styles.shopCard,
                  opacity: affordable ? 1 : 0.5,
                  borderColor: affordable ? 'var(--border-bright)' : 'var(--border)',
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
                <div style={styles.cardDesc}>{card.description}</div>
                <ResourceCost cost={card.cost} />
                <button
                  className="btn btn-gold btn-sm"
                  onClick={() => buyVoterCard(card.id)}
                  disabled={!affordable}
                  style={{ marginTop: 8, width: '100%' }}
                >
                  {affordable ? 'Buy' : 'Can\'t Afford'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Conspiracy cards */}
      {activeTab === 'conspiracy' && (
        <div style={styles.cardGrid}>
          {gameState.availableConspiracyCards.length === 0 && (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              No conspiracy cards available.
            </div>
          )}
          {gameState.availableConspiracyCards.map(card => (
            <ConspiracyShopCard
              key={card.id}
              card={card}
              resources={resources}
              onBuy={() => buyConspiracyCard(card.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ConspiracyShopCard({
  card, resources, onBuy,
}: {
  card: ConspiracyCard;
  resources: { campaignFunds: number; mediaAttention: number; publicTrust: number; streetClout: number };
  onBuy: () => void;
}) {
  const affordable = canAfford(resources, card.cost);
  return (
    <div
      className="card"
      style={{
        ...styles.shopCard,
        opacity: affordable ? 1 : 0.5,
        borderColor: card.isInterrupt ? 'rgba(192,57,43,0.5)' : affordable ? 'var(--border-bright)' : 'var(--border)',
      }}
    >
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 4 }}>
        {card.isInterrupt && <span className="badge badge-red">INTERRUPT</span>}
        <span style={styles.cardName}>{card.name}</span>
      </div>
      <div style={styles.cardDesc}>{card.description}</div>
      <div style={{ fontStyle: 'italic', fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>
        "{card.flavourText}"
      </div>
      <ResourceCost cost={card.cost} />
      <button
        className="btn btn-gold btn-sm"
        onClick={onBuy}
        disabled={!affordable}
        style={{ marginTop: 8, width: '100%' }}
      >
        {affordable ? 'Buy' : 'Can\'t Afford'}
      </button>
    </div>
  );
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
