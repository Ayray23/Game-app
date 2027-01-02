import React, { useEffect, useState } from 'react';

export function SeatNotice({ notice, onTakeOver, onFresh }) {
  if (notice === 'conflict') return (
    <div className="match-notice" role="alert">
      <span>This match is open in another tab or device.</span>
      <button type="button" onClick={onTakeOver}>Play here instead</button>
      <button type="button" onClick={onFresh}>Leave it there</button>
    </div>
  );
  if (notice === 'taken') return (
    <div className="match-notice" role="alert">
      <span>This match moved to another tab or device.</span>
      <button type="button" onClick={onTakeOver}>Bring it back here</button>
    </div>
  );
  if (notice === 'restarting') return (
    <div className="match-notice" role="alert">The server is restarting. The unfinished round will not be recorded.</div>
  );
  return null;
}

/** Counts down the seat hold while the opponent is disconnected. */
export function HoldNotice({ ms }) {
  const [left, setLeft] = useState(ms);
  useEffect(() => {
    setLeft(ms);
    if (ms == null) return;
    const end = Date.now() + ms;
    const timer = setInterval(() => setLeft(Math.max(0, end - Date.now())), 1000);
    return () => clearInterval(timer);
  }, [ms]);
  if (ms == null) return null;
  return (
    <div className="match-notice" role="status">
      Opponent disconnected. Their seat is held for {Math.ceil((left ?? ms) / 1000)}s.
    </div>
  );
}
