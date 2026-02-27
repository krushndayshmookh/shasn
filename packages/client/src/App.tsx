import React from 'react';
import { GameProvider, useGame } from './context/GameContext';
import { HomePage } from './pages/HomePage';
import { LobbyPage } from './pages/LobbyPage';
import { GamePage } from './pages/GamePage';
import { Notifications } from './components/UI/Notifications';

function AppContent() {
  const { view } = useGame();

  return (
    <div style={{ height: '100%', position: 'relative' }}>
      {view === 'home' && <HomePage />}
      {view === 'lobby' && <LobbyPage />}
      {view === 'game' && <GamePage />}
      <Notifications />
    </div>
  );
}

export default function App() {
  return (
    <GameProvider>
      <AppContent />
    </GameProvider>
  );
}
