import { useState, useEffect, useCallback } from 'react';
import AvatarSelection from './components/AvatarSelection/AvatarSelection';
import WaitingRoom from './components/WaitingRoom/WaitingRoom';
import GameView from './components/GameView/GameView';
import { COLORS, generatePlayerName } from './utils/constants';
import './App.css';

const GAME_STATES = {
  AVATAR_SELECTION: 'avatar_selection',
  WAITING: 'waiting',
  PLAYING: 'playing',
};

export default function App() {
  const [gameState, setGameState] = useState(GAME_STATES.AVATAR_SELECTION);
  const [playerName] = useState(() => generatePlayerName());
  const [gamePlayers, setGamePlayers] = useState([]);
  const [isReady, setIsReady] = useState(false);

  // Avatar confirmed -> enter waiting room
  const handleAvatarConfirm = useCallback((emoji) => {
    const players = [
      { name: playerName, id: 1, color: COLORS[0], avatar: emoji, ready: false },
      { name: 'Alex Nova', id: 2, color: COLORS[1], avatar: '\u{1F60E}', ready: false },
      { name: 'Jordan Sky', id: 3, color: COLORS[2], avatar: '\u{1F913}', ready: false },
      { name: 'Sam Cosmos', id: 4, color: COLORS[3], avatar: '\u{1F3AE}', ready: false },
    ];
    setGamePlayers(players);
    setGameState(GAME_STATES.WAITING);
  }, [playerName]);

  // AI players auto-ready
  useEffect(() => {
    if (gameState !== GAME_STATES.WAITING) return;

    const timers = gamePlayers.slice(1).map((player, index) =>
      setTimeout(() => {
        setGamePlayers(prev =>
          prev.map(p => p.id === player.id ? { ...p, ready: true } : p)
        );
      }, (index + 1) * 1000 + Math.random() * 2000)
    );

    return () => timers.forEach(clearTimeout);
  }, [gameState]); // eslint-disable-line react-hooks/exhaustive-deps

  // Check all ready -> start game
  useEffect(() => {
    if (gameState !== GAME_STATES.WAITING) return;
    if (gamePlayers.length === 0) return;

    const allReady = gamePlayers.every(p => p.ready);
    if (allReady) {
      const timer = setTimeout(() => setGameState(GAME_STATES.PLAYING), 2000);
      return () => clearTimeout(timer);
    }
  }, [gamePlayers, gameState]);

  const handleReady = () => {
    if (isReady) return;
    setIsReady(true);
    setGamePlayers(prev =>
      prev.map(p => p.id === 1 ? { ...p, ready: true } : p)
    );
  };

  const handleExit = () => {
    window.location.reload();
  };

  return (
    <div className="app">
      {gameState === GAME_STATES.AVATAR_SELECTION && (
        <AvatarSelection onConfirm={handleAvatarConfirm} />
      )}

      {gameState === GAME_STATES.WAITING && (
        <WaitingRoom
          players={gamePlayers}
          isReady={isReady}
          onReady={handleReady}
        />
      )}

      {gameState === GAME_STATES.PLAYING && (
        <GameView
          gamePlayers={gamePlayers}
          onExit={handleExit}
        />
      )}
    </div>
  );
}
