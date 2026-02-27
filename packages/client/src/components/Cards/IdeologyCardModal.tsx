import React from 'react';
import { useGame } from '../../context/GameContext';
import { IDEOLOGUE_ICONS, IDEOLOGUE_COLORS, RESOURCE_ICONS } from '@shasn/shared';
import type { Resources, IdeologyCardChoice } from '@shasn/shared';

function ResourceDisplay({ resources }: { resources: Partial<Resources> }) {
  const entries = Object.entries(resources).filter(([, v]) => v && v > 0);
  if (entries.length === 0) return null;
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
      {entries.map(([key, val]) => (
        <span key={key} style={{
          display: 'inline-flex', alignItems: 'center', gap: 3,
          padding: '3px 8px', borderRadius: 12,
          background: 'rgba(255,255,255,0.08)',
          fontSize: 13, fontWeight: 700,
          color: 'var(--text-primary)',
        }}>
          {RESOURCE_ICONS[key]} {val}
        </span>
      ))}
    </div>
  );
}

function ChoiceButton({
  choice,
  label,
  ideologue,
  resources,
  onClick,
  isMyTurn,
}: {
  choice: 'A' | 'B';
  label: string;
  ideologue: string;
  resources: Partial<Resources>;
  onClick: () => void;
  isMyTurn: boolean;
}) {
  const [hovered, setHovered] = React.useState(false);
  const color = IDEOLOGUE_COLORS[ideologue] ?? '#aaa';
  const icon = IDEOLOGUE_ICONS[ideologue] ?? '?';

  return (
    <button
      onClick={onClick}
      disabled={!isMyTurn}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        width: '100%',
        padding: '16px',
        borderRadius: 10,
        border: `2px solid ${hovered && isMyTurn ? color : 'var(--border)'}`,
        background: hovered && isMyTurn ? `${color}12` : 'var(--bg-tertiary)',
        cursor: isMyTurn ? 'pointer' : 'default',
        textAlign: 'left',
        transition: 'all 0.2s',
        opacity: isMyTurn ? 1 : 0.6,
        boxShadow: hovered && isMyTurn ? `0 0 12px ${color}40` : 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <span style={{
          fontFamily: 'var(--font-display)',
          fontSize: 20,
          color: 'var(--gold)',
          letterSpacing: '0.1em',
        }}>
          {choice}
        </span>
        <span style={{
          fontSize: 11, fontWeight: 700,
          color,
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          display: 'flex', alignItems: 'center', gap: 4,
        }}>
          {icon} {ideologue}
        </span>
      </div>

      <p style={{ color: 'var(--text-primary)', fontSize: 14, lineHeight: 1.5 }}>
        {label}
      </p>

      <ResourceDisplay resources={resources} />
    </button>
  );
}

export function IdeologyCardModal() {
  const { gameState, isMyTurn, chooseIdeology, playerId } = useGame();

  if (!gameState?.currentIdeologyCard) return null;

  const card = gameState.currentIdeologyCard;
  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const isCurrentPlayer = currentPlayer.id === playerId;

  return (
    <div className="modal-overlay">
      <div className="modal" style={{ maxWidth: 580 }}>
        {/* Header */}
        <div style={{ marginBottom: 20 }}>
          <div style={{
            fontSize: 11, fontWeight: 700, color: 'var(--gold-dim)',
            textTransform: 'uppercase', letterSpacing: '0.2em', marginBottom: 8,
          }}>
            Ideology Card
          </div>
          {!isCurrentPlayer && (
            <div style={{
              fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12,
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: currentPlayer.color }} />
              {currentPlayer.name} is choosing...
            </div>
          )}
          {card.context && (
            <div style={{
              fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic',
              borderLeft: '3px solid var(--border)', paddingLeft: 10, marginBottom: 12,
            }}>
              {card.context}
            </div>
          )}
          <p style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 18,
            fontWeight: 700,
            lineHeight: 1.4,
            color: 'var(--text-primary)',
          }}>
            {card.question}
          </p>
        </div>

        {/* Choices */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <ChoiceButton
            choice="A"
            label={card.choiceA.text}
            ideologue={card.choiceA.ideologue}
            resources={card.choiceA.resources}
            onClick={() => chooseIdeology('A')}
            isMyTurn={isMyTurn && isCurrentPlayer}
          />
          <ChoiceButton
            choice="B"
            label={card.choiceB.text}
            ideologue={card.choiceB.ideologue}
            resources={card.choiceB.resources}
            onClick={() => chooseIdeology('B')}
            isMyTurn={isMyTurn && isCurrentPlayer}
          />
        </div>

        {!isCurrentPlayer && (
          <p style={{ marginTop: 16, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
            Waiting for {currentPlayer.name} to choose...
          </p>
        )}
        {isCurrentPlayer && !isMyTurn && (
          <p style={{ marginTop: 16, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
            An AI is thinking...
          </p>
        )}
      </div>
    </div>
  );
}
