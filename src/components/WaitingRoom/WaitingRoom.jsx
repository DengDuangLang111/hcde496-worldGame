import './WaitingRoom.css';

export default function WaitingRoom({ players, isReady, onReady }) {
  const readyCount = players.filter(p => p.ready).length;
  const allReady = players.every(p => p.ready);

  return (
    <div className="waiting-room">
      <div className="waiting-content">
        <h2>Waiting Room</h2>

        <div className="player-list">
          {players.map(player => (
            <div key={player.id} className={`player-item ${player.ready ? 'ready' : ''}`}>
              <div className="player-info">
                <div
                  className="player-avatar"
                  style={{
                    background: `linear-gradient(135deg, #${player.color.toString(16).padStart(6, '0')}, #${Math.floor(player.color * 0.7).toString(16).padStart(6, '0')})`,
                  }}
                >
                  {player.avatar}
                </div>
                <span className="player-name">{player.name}</span>
              </div>
              <div className={`ready-status ${player.ready ? 'ready' : ''}`}>
                <div className={player.ready ? 'ready-indicator' : 'not-ready-indicator'} />
                {player.ready ? 'Ready' : 'Not Ready'}
              </div>
            </div>
          ))}
        </div>

        <button
          className={`ready-btn ${isReady ? 'is-ready' : ''}`}
          onClick={onReady}
        >
          {isReady ? 'Ready!' : 'Ready'}
        </button>

        <p className="waiting-status">
          {allReady
            ? 'All players ready! Starting game...'
            : `${readyCount}/${players.length} players ready`}
        </p>
      </div>
    </div>
  );
}
