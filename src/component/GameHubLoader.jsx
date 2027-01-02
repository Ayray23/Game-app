import React from 'react';

export default function GameHubLoader({ label = 'Getting things ready' }) {
  return (
    <main className="gamehub-loader" role="status" aria-live="polite">
      <div className="gamehub-loader-card">
        <div className="gamehub-loader-mark" aria-hidden="true">G</div>
        <div className="gamehub-loader-copy">
          <strong>GAMEHUB</strong>
          <span>{label}</span>
        </div>
        <div className="gamehub-loader-track" aria-hidden="true"><i /></div>
        <small>Good games are worth the wait.</small>
      </div>
    </main>
  );
}
