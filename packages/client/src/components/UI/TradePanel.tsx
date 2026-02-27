import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { RESOURCE_ICONS, RESOURCE_LABELS } from '@shasn/shared';
import type { ResourceType, Resources } from '@shasn/shared';

const RESOURCE_KEYS: ResourceType[] = ['campaignFunds', 'mediaAttention', 'publicTrust', 'streetClout'];

export function TradePanel() {
  const { gameState, playerId, proposeTrade, acceptTrade, declineTrade } = useGame();
  const [showPropose, setShowPropose] = useState(false);
  const [targetId, setTargetId] = useState('');
  const [offer, setOffer] = useState<Partial<Resources>>({});
  const [request, setRequest] = useState<Partial<Resources>>({});

  if (!gameState || !playerId) return null;

  const myPendingTrades = (gameState.pendingTrades || []).filter(
    t => t.targetId === playerId
  );

  const myPlayer = gameState.players.find(p => p.id === playerId);
  const otherPlayers = gameState.players.filter(p => p.id !== playerId && !p.isAI);

  const offerTotal = Object.values(offer).reduce((s, v) => s + (v || 0), 0);
  const requestTotal = Object.values(request).reduce((s, v) => s + (v || 0), 0);

  const handlePropose = () => {
    if (targetId && offerTotal > 0 && offerTotal === requestTotal) {
      proposeTrade(targetId, offer, request);
      setShowPropose(false);
      setOffer({});
      setRequest({});
      setTargetId('');
    }
  };

  return (
    <div style={styles.container}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={styles.title}>TRADE</div>
        {gameState.phase === 'action_phase' && gameState.players[gameState.currentPlayerIndex].id === playerId && (
          <button className="btn btn-ghost btn-sm" onClick={() => setShowPropose(!showPropose)}>
            {showPropose ? 'Cancel' : '+ Propose'}
          </button>
        )}
      </div>

      {/* Incoming trades */}
      {myPendingTrades.map(trade => {
        const proposer = gameState.players.find(p => p.id === trade.proposerId);
        return (
          <div key={trade.id} style={styles.tradeCard}>
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
              {proposer?.name} offers:
            </div>
            <div style={{ fontSize: 11, display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 4 }}>
              {Object.entries(trade.offer).filter(([,v]) => v && v > 0).map(([k,v]) => (
                <span key={k}>{RESOURCE_ICONS[k]}{v}</span>
              ))}
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>For your:</div>
            <div style={{ fontSize: 11, display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
              {Object.entries(trade.request).filter(([,v]) => v && v > 0).map(([k,v]) => (
                <span key={k}>{RESOURCE_ICONS[k]}{v}</span>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-gold btn-sm" onClick={() => acceptTrade(trade.id)}>Accept</button>
              <button className="btn btn-ghost btn-sm" onClick={() => declineTrade(trade.id)}>Decline</button>
            </div>
          </div>
        );
      })}

      {/* Propose form */}
      {showPropose && (
        <div style={styles.proposeForm}>
          <select className="input" value={targetId} onChange={e => setTargetId(e.target.value)} style={{ fontSize: 12, marginBottom: 8 }}>
            <option value="">Select player</option>
            {otherPlayers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>

          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>You offer ({offerTotal}):</div>
          {RESOURCE_KEYS.map(key => (
            <ResourceRow key={`o_${key}`} rKey={key} value={offer[key] || 0} max={myPlayer?.resources[key] || 0}
              onChange={v => setOffer(prev => ({ ...prev, [key]: v }))} />
          ))}

          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginTop: 8, marginBottom: 4 }}>You request ({requestTotal}):</div>
          {RESOURCE_KEYS.map(key => (
            <ResourceRow key={`r_${key}`} rKey={key} value={request[key] || 0} max={10}
              onChange={v => setRequest(prev => ({ ...prev, [key]: v }))} />
          ))}

          <div style={{ fontSize: 10, color: offerTotal === requestTotal ? 'var(--green)' : 'var(--red-light)', marginTop: 6 }}>
            {offerTotal === requestTotal ? '✓ Equal trade (1:1)' : 'Must be equal (1:1 trade)'}
          </div>

          <button className="btn btn-gold btn-sm" onClick={handlePropose}
            disabled={!targetId || offerTotal === 0 || offerTotal !== requestTotal}
            style={{ width: '100%', marginTop: 8 }}>
            Send Trade Offer
          </button>
        </div>
      )}

      {myPendingTrades.length === 0 && !showPropose && (
        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>No pending trades.</div>
      )}
    </div>
  );
}

function ResourceRow({ rKey, value, max, onChange }: { rKey: ResourceType; value: number; max: number; onChange: (v: number) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
      <span style={{ width: 20, textAlign: 'center', fontSize: 12 }}>{RESOURCE_ICONS[rKey]}</span>
      <span style={{ flex: 1, fontSize: 11, color: 'var(--text-secondary)' }}>{RESOURCE_LABELS[rKey]}</span>
      <button className="btn btn-ghost btn-sm" style={{ padding: '0 4px', minWidth: 20 }} onClick={() => onChange(Math.max(0, value - 1))} disabled={value <= 0}>−</button>
      <span style={{ width: 16, textAlign: 'center', fontSize: 12, fontWeight: 700 }}>{value}</span>
      <button className="btn btn-ghost btn-sm" style={{ padding: '0 4px', minWidth: 20 }} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max}>+</button>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    background: 'var(--bg-secondary)',
    border: '1px solid var(--border-bright)',
    borderRadius: 10,
    padding: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  title: {
    fontFamily: 'var(--font-display)', fontSize: 14,
    color: 'var(--gold)', letterSpacing: '0.08em',
  },
  tradeCard: {
    background: 'var(--bg-tertiary)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: '10px',
  },
  proposeForm: {
    background: 'var(--bg-tertiary)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: '10px',
  },
};
