import React, { useCallback, useEffect, useState } from 'react';

export default function Players({ hub, run }) {
  const [players, setPlayers] = useState([]);
  const [query, setQuery] = useState('');
  const [sent, setSent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const refresh = useCallback(async (term = '') => {
    setLoading(true);
    try {
      setLoadError('');
      const rows = await hub.call('social:discover', { query: term.trim() });
      setPlayers(Array.isArray(rows) ? rows : []);
    } catch (error) {
      setLoadError(error?.message || 'Could not load players. Please try again.');
      throw error;
    } finally {
      setLoading(false);
    }
  }, [hub.call]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const rows = await hub.call('social:discover', { query: '' });
        if (active) { setLoadError(''); setPlayers(Array.isArray(rows) ? rows : []); }
      } catch (error) {
        if (active) setLoadError(error?.message || 'Could not load players. Please try again.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load().catch(() => {});
    const changed = () => load().catch(() => {});
    hub.socket.on('social:changed', changed);
    return () => { active = false; hub.socket.off('social:changed', changed); };
  }, [hub.call, hub.socket]);

  const request = (uid) => run(async () => {
    await hub.call('social:change', { target: uid, verb: 'request' });
    setSent((items) => [...items, uid]);
  });

  return (
    <section className="party-player-directory">
      <p className="party-eyebrow">THE GAMEHUB COMMUNITY</p>
      <h1>Meet other players 👋</h1>
      <p>Find someone new to play with. Send a friend request to connect.</p>
      <form onSubmit={(event) => { event.preventDefault(); run(() => refresh(query)); }}>
        <label>Search player names
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Type a username…" maxLength={24} />
        </label>
        <button type="submit">Find players</button>
      </form>
      {loading && <p role="status">Looking for players…</p>}
      {loadError && <p role="alert">{loadError} <button type="button" onClick={() => run(() => refresh(query))}>Try again</button></p>}
      {!loading && players.length === 0 && <p className="party-empty">No players found yet. Try another name or come back soon!</p>}
      <div className="party-player-grid">
        {players.map((player) => (
          <article className="party-player-card" key={player.uid}>
            <div className="party-player-avatar" aria-hidden="true">{player.handle?.slice(0, 1)?.toUpperCase() || '🎮'}</div>
            <div className="party-player-info">
              <strong>{player.handle}</strong>
              <span className={player.presenceVisible ? (player.online ? 'party-player-online' : 'party-player-offline') : 'party-player-offline'}>{!player.presenceVisible ? '◌ Presence hidden' : player.online ? '● Online now' : '○ Offline'}</span>
            </div>
            <button type="button" disabled={sent.includes(player.uid)} onClick={() => request(player.uid)}>{sent.includes(player.uid) ? 'Request sent ✓' : 'Add friend'}</button>
          </article>
        ))}
      </div>
      <p className="party-safety-note">🔒 You can only chat or call after a friend request is accepted. You can block or report someone from Friends.</p>
    </section>
  );
}