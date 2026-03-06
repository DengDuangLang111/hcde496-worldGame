import { useState } from 'react';
import { AVAILABLE_AVATARS } from '../../utils/constants';
import './AvatarSelection.css';

export default function AvatarSelection({ onConfirm }) {
  const [selected, setSelected] = useState(null);

  return (
    <div className="avatar-selection-screen">
      <div className="avatar-selection-content">
        <h1>Choose Your Avatar</h1>
        <p>Select an avatar that represents you in the VR space</p>

        <div className="avatar-grid">
          {AVAILABLE_AVATARS.map((avatar, i) => (
            <div
              key={i}
              className={`avatar-option ${selected === i ? 'selected' : ''}`}
              onClick={() => setSelected(i)}
            >
              <div className="avatar-emoji">{avatar.emoji}</div>
              <div className="avatar-label">{avatar.label}</div>
            </div>
          ))}
        </div>

        <button
          className={`confirm-avatar-btn ${selected !== null ? 'enabled' : ''}`}
          onClick={() => selected !== null && onConfirm(AVAILABLE_AVATARS[selected].emoji)}
        >
          Confirm Selection
        </button>
        <p className="selection-hint">Select an avatar above to continue</p>
      </div>
    </div>
  );
}
