import './ExitDialog.css';

export default function ExitDialog({ show, onCancel, onConfirm }) {
  return (
    <div className={`exit-dialog ${show ? 'show' : ''}`}>
      <div className="exit-dialog-content">
        <h2>Leave Game?</h2>
        <p>Are you sure you want to exit? Your progress will be lost.</p>
        <div className="exit-dialog-buttons">
          <button className="dialog-btn dialog-btn-cancel" onClick={onCancel}>Cancel</button>
          <button className="dialog-btn dialog-btn-confirm" onClick={onConfirm}>Exit</button>
        </div>
      </div>
    </div>
  );
}
