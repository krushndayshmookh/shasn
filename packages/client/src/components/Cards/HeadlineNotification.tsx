import React, { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';

export function HeadlineNotification() {
  const { gameState } = useGame();
  const [visible, setVisible] = useState(false);
  const [card, setCard] = useState<any>(null);

  useEffect(() => {
    if (gameState?.pendingHeadlines && gameState.pendingHeadlines.length > 0) {
      setCard(gameState.pendingHeadlines[0]);
      setVisible(true);
      const timer = setTimeout(() => setVisible(false), 6000);
      return () => clearTimeout(timer);
    } else {
      setVisible(false);
    }
  }, [gameState?.pendingHeadlines]);

  if (!visible || !card) return null;

  return (
    <div
      onClick={() => setVisible(false)}
      style={{
        position: 'fixed',
        top: 60,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 200,
        animation: 'slideUp 0.4s ease',
        maxWidth: 420,
        width: '90%',
        cursor: 'pointer',
      }}
    >
      <div style={{
        background: 'var(--bg-secondary)',
        border: '2px solid var(--gold)',
        borderRadius: 10,
        padding: '14px 18px',
        boxShadow: '0 8px 40px rgba(0,0,0,0.7), 0 0 20px rgba(201,168,76,0.3)',
      }}>
        <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--gold-dim)', letterSpacing: '0.3em', marginBottom: 4 }}>
          📰 BREAKING NEWS
        </div>
        <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 16, color: 'var(--gold)', lineHeight: 1.2, marginBottom: 6 }}>
          {card.headline}
        </h3>
        <div style={{
          fontSize: 12, color: 'var(--text-primary)',
          borderLeft: '2px solid var(--gold)', paddingLeft: 8,
        }}>
          {card.effectDescription}
        </div>
        <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 6, textAlign: 'right' }}>
          click to dismiss · auto-hides in 6s
        </div>
      </div>
    </div>
  );
}
