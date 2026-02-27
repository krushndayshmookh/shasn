import React, { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';

export function HeadlineModal() {
  const { gameState } = useGame();
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 5000);
    return () => clearTimeout(timer);
  }, [gameState?.currentHeadlineCard?.id]);

  if (!gameState?.currentHeadlineCard || !visible) return null;

  const card = gameState.currentHeadlineCard;

  return (
    <div
      style={{
        position: 'fixed',
        top: 60,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 200,
        animation: 'slideUp 0.4s ease',
        maxWidth: 480,
        width: '90%',
      }}
    >
      <div style={{
        background: 'var(--bg-secondary)',
        border: '2px solid var(--gold)',
        borderRadius: 12,
        padding: '20px 24px',
        boxShadow: '0 8px 40px rgba(0,0,0,0.7), 0 0 20px rgba(201,168,76,0.3)',
      }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--gold-dim)', letterSpacing: '0.3em', marginBottom: 6 }}>
          📰 BREAKING NEWS
        </div>
        <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, color: 'var(--gold)', lineHeight: 1.2, marginBottom: 8 }}>
          {card.headline}
        </h2>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic', marginBottom: 10 }}>
          "{card.flavourText}"
        </p>
        <div style={{
          background: 'rgba(201,168,76,0.08)',
          borderRadius: 6,
          padding: '8px 12px',
          fontSize: 13,
          color: 'var(--text-primary)',
          borderLeft: '3px solid var(--gold)',
        }}>
          {card.effectDescription}
        </div>
        <button
          onClick={() => setVisible(false)}
          style={{
            position: 'absolute', top: 10, right: 12,
            background: 'none', border: 'none',
            color: 'var(--text-muted)', cursor: 'pointer', fontSize: 16,
          }}
        >
          ✕
        </button>
      </div>
    </div>
  );
}
