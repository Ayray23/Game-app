import React from 'react';

export default function GameHubLoader() {
  return (
    <main className="gamehub-loader" role="status" aria-label="GameHub is loading">
      <div className="gamehub-loading-scene" aria-hidden="true">
        <div className="gh-loading-orbit"><i /><i /><i /></div>
        <div className="gh-loading-puck" />
        <div className="gh-loading-paddle gh-loading-left" />
        <div className="gh-loading-paddle gh-loading-right" />
        <div className="gh-loading-line" />
      </div>
      <div className="gamehub-loading-wordmark"><b>GAMEHUB</b><span>Getting the game ready</span></div>
    </main>
  );
}
