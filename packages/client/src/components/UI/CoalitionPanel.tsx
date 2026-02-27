import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { ZONES } from '@shasn/shared';

export function CoalitionPanel() {
  const { gameState, playerId, proposeCoalition, acceptCoalition, declineCoalition, withdrawCoalition } = useGame();
  const [showPropose, setShowPropose] = useState(false);
  const [targetId, setTargetId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [split, setSplit] = useState<[number, number]>([50, 50]);

  if (!gameState || !playerId) return null;

  const activeCoalitions = (gameState.coalitions || []).filter(c => c.status === 'active');
  const pendingForMe = (gameState.coalitions || []).filter(
    c => c.status === 'pending' && c.players[1] === playerId
  );

  const myActiveCoalitions = activeCoalitions.filter(
    c => c.players.includes(playerId)
  );

  const otherPlayers = gameState.players.filter(p => p.id !== playerId && !p.isAI);

  // Zones where no one has majority yet and both players have voters
  const eligibleZones = ZONES.filter(z => {
    if (gameState.majorityHolders[z.id]) return false;
    const myVoters = gameState.voterTokens.filter(t => t.zoneId === z.id && t.playerId === playerId).length;
    return myVoters > 0;
  });

  const handlePropose = () => {
    if (targetId && zoneId) {
      proposeCoalition(zoneId, targetId, split);
      setShowPropose(false);
      setTargetId('');
      setZoneId('');
    }
  };

  return (
    <div style={styles.container}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={styles.title}>COALITIONS</div>
        {gameState.phase === 'action_phase' && gameState.players[gameState.currentPlayerIndex].id === playerId && (
          <button className="btn btn-ghost btn-sm" onClick={() => setShowPropose(!showPropose)}>
            {showPropose ? 'Cancel' : '+ Propose'}
          </button>
        )}
      </div>

      {/* Pending proposals for me */}
      {pendingForMe.map(c => {
        const proposer = gameState.players.find(p => p.id === c.players[0]);
        const zone = ZONES.find(z => z.id === c.zoneId);
        return (
          <div key={c.id} style={styles.card}>
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
              {proposer?.name} proposes coalition in {zone?.name}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>
              Split: {c.split[0]}% / {c.split[1]}%
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-gold btn-sm" onClick={() => acceptCoalition(c.id)}>Accept</button>
              <button className="btn btn-ghost btn-sm" onClick={() => declineCoalition(c.id)}>Decline</button>
            </div>
          </div>
        );
      })}

      {/* Active coalitions */}
      {myActiveCoalitions.map(c => {
        const partner = gameState.players.find(p => p.id === c.players.find(id => id !== playerId));
        const zone = ZONES.find(z => z.id === c.zoneId);
        return (
          <div key={c.id} style={styles.card}>
            <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 2 }}>
              🤝 {zone?.name} — with {partner?.name}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
              Split: {c.split[0]}% / {c.split[1]}%
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => withdrawCoalition(c.id)} style={{ fontSize: 10 }}>
              Withdraw
            </button>
          </div>
        );
      })}

      {/* Propose form */}
      {showPropose && (
        <div style={styles.card}>
          <select className="input" value={targetId} onChange={e => setTargetId(e.target.value)} style={{ fontSize: 12, marginBottom: 6 }}>
            <option value="">Select partner</option>
            {otherPlayers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select className="input" value={zoneId} onChange={e => setZoneId(e.target.value)} style={{ fontSize: 12, marginBottom: 6 }}>
            <option value="">Select zone</option>
            {eligibleZones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
          </select>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
            Split: {split[0]}% you / {split[1]}% partner
          </div>
          <input type="range" min={10} max={90} step={10} value={split[0]}
            onChange={e => { const v = +e.target.value; setSplit([v, 100 - v]); }}
            style={{ width: '100%', marginBottom: 8 }} />
          <button className="btn btn-gold btn-sm" onClick={handlePropose}
            disabled={!targetId || !zoneId} style={{ width: '100%' }}>
            Propose Coalition
          </button>
        </div>
      )}

      {pendingForMe.length === 0 && myActiveCoalitions.length === 0 && !showPropose && (
        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>No coalitions.</div>
      )}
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
  card: {
    background: 'var(--bg-tertiary)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: '10px',
  },
};
