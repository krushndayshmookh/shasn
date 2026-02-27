import React, { useState, useRef, useEffect } from 'react';
import { useGame } from '../../context/GameContext';

export function Chat() {
  const { chatMessages, sendChat, playerId } = useGame();
  const [msg, setMsg] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (msg.trim()) {
      sendChat(msg.trim());
      setMsg('');
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.messages}>
        {chatMessages.length === 0 && (
          <div style={{ color: 'var(--text-muted)', fontSize: 12, textAlign: 'center', marginTop: 20 }}>
            No messages yet. Say something!
          </div>
        )}
        {chatMessages.map((m, i) => (
          <div key={i} style={{
            ...styles.message,
            alignSelf: m.playerId === playerId ? 'flex-end' : 'flex-start',
          }}>
            {m.playerId !== playerId && (
              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2 }}>{m.playerName}</div>
            )}
            <div style={{
              ...styles.bubble,
              background: m.playerId === playerId
                ? 'rgba(201,168,76,0.15)'
                : m.playerId === 'system'
                ? 'rgba(255,255,255,0.04)'
                : 'var(--bg-tertiary)',
              borderColor: m.playerId === playerId ? 'rgba(201,168,76,0.3)' : 'var(--border)',
              fontStyle: m.playerId === 'system' ? 'italic' : 'normal',
              color: m.playerId === 'system' ? 'var(--text-muted)' : 'var(--text-primary)',
            }}>
              {m.text}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSend} style={styles.inputRow}>
        <input
          className="input"
          value={msg}
          onChange={e => setMsg(e.target.value)}
          placeholder="Type a message..."
          maxLength={200}
          style={{ fontSize: 12, padding: '6px 10px' }}
        />
        <button type="submit" className="btn btn-gold btn-sm" disabled={!msg.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  messages: {
    flex: 1,
    overflowY: 'auto',
    padding: '10px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  message: {
    maxWidth: '85%',
    display: 'flex',
    flexDirection: 'column',
  },
  bubble: {
    padding: '6px 10px',
    borderRadius: 8,
    border: '1px solid',
    fontSize: 12,
    lineHeight: 1.4,
  },
  inputRow: {
    display: 'flex',
    gap: 6,
    padding: '8px 10px',
    borderTop: '1px solid var(--border)',
  },
};
