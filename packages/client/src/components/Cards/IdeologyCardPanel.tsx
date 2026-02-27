import React, { useState, useEffect } from 'react';
import { useGame } from '../../context/GameContext';
import { IDEOLOGUE_ICONS, IDEOLOGUE_COLORS, IDEOLOGUE_LABELS, RESOURCE_ICONS } from '@shasn/shared';
import type { Resources, IdeologyCard } from '@shasn/shared';

interface RevealState {
  choice: 'A' | 'B';
  ideologue: string;
  resources: Partial<Resources>;
  text: string;
}

export function IdeologyCardPanel() {
  const { gameState, isMyTurn, chooseIdeology, playerId } = useGame();
  const [reveal, setReveal] = useState<RevealState | null>(null);

  // Clear reveal when the card changes (next turn)
  const cardId = gameState?.currentIdeologyCard?.question;
  useEffect(() => {
    setReveal(null);
  }, [cardId]);

  // Show reveal panel for 4 seconds after choice
  if (reveal) {
    const color = IDEOLOGUE_COLORS[reveal.ideologue] ?? '#aaa';
    const icon = IDEOLOGUE_ICONS[reveal.ideologue] ?? '?';
    const label = IDEOLOGUE_LABELS[reveal.ideologue] ?? reveal.ideologue;
    const resEntries = Object.entries(reveal.resources).filter(([, v]) => v && v > 0);

    return (
      <div style={{ ...styles.panel, borderColor: color, boxShadow: `0 0 25px ${color}40` }} className="animate-fade-in">
        <div style={styles.tag}>YOUR CHOICE REVEALED</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <span style={{ fontSize: 28 }}>{icon}</span>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, color }}>{label}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Choice {reveal.choice}</div>
          </div>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.4, margin: '4px 0 8px', fontStyle: 'italic' }}>
          "{reveal.text}"
        </p>
        {resEntries.length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {resEntries.map(([key, val]) => (
              <span key={key} style={{
                display: 'inline-flex', alignItems: 'center', gap: 4,
                padding: '4px 10px', borderRadius: 10,
                background: `${color}15`, border: `1px solid ${color}40`,
                fontSize: 14, fontWeight: 700, color: 'var(--text-primary)',
              }}>
                {RESOURCE_ICONS[key]} +{val}
              </span>
            ))}
          </div>
        )}
        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 6, textAlign: 'center' }}>
          Continuing in a moment...
        </div>
      </div>
    );
  }

  if (!gameState?.currentIdeologyCard) return null;

  const card = gameState.currentIdeologyCard;
  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const isCurrentPlayer = currentPlayer.id === playerId;
  const canChoose = isMyTurn && isCurrentPlayer;

  const handleChoose = (choice: 'A' | 'B') => {
    const chosen = choice === 'A' ? card.choiceA : card.choiceB;
    // Show reveal immediately
    setReveal({
      choice,
      ideologue: chosen.ideologue,
      resources: chosen.resources,
      text: chosen.text,
    });
    // Send to server after a brief moment so reveal is visible
    setTimeout(() => {
      chooseIdeology(choice);
    }, 3000);
  };

  return (
    <div style={styles.panel}>
      <div style={styles.header}>
        <span style={styles.tag}>IDEOLOGY CARD</span>
      </div>

      {!isCurrentPlayer && (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: currentPlayer.color }} />
          {currentPlayer.name} is choosing...
        </div>
      )}

      {card.context && (
        <div style={styles.context}>{card.context}</div>
      )}

      <p style={styles.question}>{card.question}</p>

      <ChoiceButton choice="A" label={card.choiceA.text} onClick={() => handleChoose('A')} enabled={canChoose} />
      <ChoiceButton choice="B" label={card.choiceB.text} onClick={() => handleChoose('B')} enabled={canChoose} />

      {canChoose && (
        <p style={{ textAlign: 'center', fontSize: 10, color: 'var(--text-muted)', marginTop: 2, fontStyle: 'italic' }}>
          Choose based on your stance — the outcome will be revealed after.
        </p>
      )}

      {!canChoose && (
        <p style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
          {!isCurrentPlayer ? `Waiting for ${currentPlayer.name}...` : 'Waiting...'}
        </p>
      )}
    </div>
  );
}

function ChoiceButton({
  choice, label, onClick, enabled,
}: {
  choice: 'A' | 'B'; label: string;
  onClick: () => void; enabled: boolean;
}) {
  const [hovered, setHovered] = React.useState(false);

  return (
    <button
      onClick={onClick}
      disabled={!enabled}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        width: '100%',
        padding: '10px 12px',
        borderRadius: 8,
        border: `1px solid ${hovered && enabled ? 'var(--gold)' : 'var(--border)'}`,
        background: hovered && enabled ? 'rgba(201,168,76,0.08)' : 'var(--bg-tertiary)',
        cursor: enabled ? 'pointer' : 'default',
        textAlign: 'left',
        transition: 'all 0.2s',
        opacity: enabled ? 1 : 0.6,
        marginBottom: 6,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 16, color: 'var(--gold)' }}>{choice}</span>
      </div>
      <p style={{ color: 'var(--text-primary)', fontSize: 13, lineHeight: 1.4, margin: 0 }}>{label}</p>
    </button>
  );
}

const styles: Record<string, React.CSSProperties> = {
  panel: {
    background: 'var(--bg-secondary)',
    border: '1px solid var(--gold)',
    borderRadius: 10,
    padding: '14px',
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    boxShadow: '0 0 20px rgba(201,168,76,0.15)',
  },
  header: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
  },
  tag: {
    fontSize: 10, fontWeight: 700, color: 'var(--gold-dim)',
    textTransform: 'uppercase', letterSpacing: '0.2em',
  },
  context: {
    fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic',
    borderLeft: '2px solid var(--border)', paddingLeft: 8,
  },
  question: {
    fontFamily: 'var(--font-serif)',
    fontSize: 15, fontWeight: 700, lineHeight: 1.35,
    color: 'var(--text-primary)', margin: '4px 0 8px',
  },
};
