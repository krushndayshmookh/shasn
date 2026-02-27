import React from 'react';
import { useGame } from '../../context/GameContext';
import { IDEOLOGUE_ICONS, IDEOLOGUE_COLORS, RESOURCE_ICONS } from '@shasn/shared';
import type { Resources } from '@shasn/shared';

function ResourceDisplay({ resources }: { resources: Partial<Resources> }) {
  const entries = Object.entries(resources).filter(([, v]) => v && v > 0);
  if (entries.length === 0) return null;
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
      {entries.map(([key, val]) => (
        <span key={key} style={{
          display: 'inline-flex', alignItems: 'center', gap: 3,
          padding: '2px 6px', borderRadius: 10,
          background: 'rgba(255,255,255,0.08)',
          fontSize: 12, fontWeight: 700,
          color: 'var(--text-primary)',
        }}>
          {RESOURCE_ICONS[key]} {val}
        </span>
      ))}
    </div>
  );
}

export function IdeologyCardPanel() {
  const { gameState, isMyTurn, chooseIdeology, playerId } = useGame();

  if (!gameState?.currentIdeologyCard) return null;

  const card = gameState.currentIdeologyCard;
  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const isCurrentPlayer = currentPlayer.id === playerId;
  const canChoose = isMyTurn && isCurrentPlayer;

  return (
    <div style={styles.panel}>
      {/* Header */}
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

      {/* Choice A */}
      <ChoiceButton
        choice="A"
        label={card.choiceA.text}
        ideologue={card.choiceA.ideologue}
        resources={card.choiceA.resources}
        onClick={() => chooseIdeology('A')}
        enabled={canChoose}
      />

      {/* Choice B */}
      <ChoiceButton
        choice="B"
        label={card.choiceB.text}
        ideologue={card.choiceB.ideologue}
        resources={card.choiceB.resources}
        onClick={() => chooseIdeology('B')}
        enabled={canChoose}
      />

      {!canChoose && (
        <p style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
          {!isCurrentPlayer ? `Waiting for ${currentPlayer.name}...` : 'Waiting...'}
        </p>
      )}
    </div>
  );
}

function ChoiceButton({
  choice, label, ideologue, resources, onClick, enabled,
}: {
  choice: 'A' | 'B'; label: string; ideologue: string;
  resources: Partial<Resources>; onClick: () => void; enabled: boolean;
}) {
  const [hovered, setHovered] = React.useState(false);
  const color = IDEOLOGUE_COLORS[ideologue] ?? '#aaa';
  const icon = IDEOLOGUE_ICONS[ideologue] ?? '?';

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
        border: `1px solid ${hovered && enabled ? color : 'var(--border)'}`,
        background: hovered && enabled ? `${color}12` : 'var(--bg-tertiary)',
        cursor: enabled ? 'pointer' : 'default',
        textAlign: 'left',
        transition: 'all 0.2s',
        opacity: enabled ? 1 : 0.6,
        marginBottom: 6,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 16, color: 'var(--gold)' }}>{choice}</span>
        <span style={{ fontSize: 10, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.08em', display: 'flex', alignItems: 'center', gap: 3 }}>
          {icon} {ideologue}
        </span>
      </div>
      <p style={{ color: 'var(--text-primary)', fontSize: 13, lineHeight: 1.4, margin: 0 }}>{label}</p>
      <ResourceDisplay resources={resources} />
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
