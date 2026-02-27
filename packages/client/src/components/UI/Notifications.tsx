import React from 'react';
import { useGame } from '../../context/GameContext';

const NOTIF_COLORS: Record<string, string> = {
  info: 'var(--blue)',
  success: 'var(--green)',
  warning: 'var(--gold)',
  error: 'var(--red)',
};

const NOTIF_BG: Record<string, string> = {
  info: 'rgba(41,128,185,0.15)',
  success: 'rgba(39,174,96,0.15)',
  warning: 'rgba(201,168,76,0.15)',
  error: 'rgba(192,57,43,0.15)',
};

export function Notifications() {
  const { notifications } = useGame();

  if (notifications.length === 0) return null;

  return (
    <div style={{
      position: 'fixed',
      bottom: 20,
      right: 20,
      zIndex: 1000,
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      pointerEvents: 'none',
    }}>
      {notifications.map(n => (
        <div
          key={n.id}
          className="animate-slide-up"
          style={{
            padding: '10px 16px',
            borderRadius: 8,
            background: NOTIF_BG[n.type] ?? NOTIF_BG.info,
            border: `1px solid ${NOTIF_COLORS[n.type] ?? NOTIF_COLORS.info}`,
            color: 'var(--text-primary)',
            fontSize: 13,
            fontWeight: 500,
            boxShadow: 'var(--shadow-card)',
            maxWidth: 320,
          }}
        >
          {n.text}
        </div>
      ))}
    </div>
  );
}
