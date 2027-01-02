import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useHub } from './useHub';
import './quick-match.css';

export default function QuickMatch({ game, user }) {
  const hub = useHub(user);
  const navigate = useNavigate();
  const [available, setAvailable] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [offer, setOffer] = useState(null);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (hub.status !== 'Connected') return;
    let active = true;
    hub.call('game:list')
      .then((games) => active && setAvailable(!!games.find((item) => item.id === game && item.available && item.matchmaking)))
      .catch(() => active && setAvailable(false));
    return () => { active = false; };
  }, [hub.status, hub.call, game]);

  useEffect(() => {
    const offered = (item) => { if (item.game === game) { setOffer(item); setAccepted(false); setWaiting(true); } };
    const started = (item) => {
      if (item.game !== game) return;
      const target = item.path + (item.roomId ? '?room=' + encodeURIComponent(item.roomId) : '?session=' + encodeURIComponent(item.id));
      navigate(target);
    };
    const ended = (item) => { if (!item?.game || item.game === game) { setWaiting(false); setOffer(null); setAccepted(false); } };
    hub.socket?.on('match:offer', offered);
    hub.socket?.on('match:start', started);
    hub.socket?.on('match:end', ended);
    return () => {
      hub.socket?.off('match:offer', offered);
      hub.socket?.off('match:start', started);
      hub.socket?.off('match:end', ended);
    };
  }, [hub.socket, game, navigate]);

  if (!available) return null;
  async function find() {
    setError(''); setWaiting(true);
    try { await hub.call('match:queue', { game, mode: 'casual' }); }
    catch (e) { setWaiting(false); setError(e.message || 'Could not start matchmaking.'); }
  }
  async function accept() {
    try { await hub.call('match:accept', { id: offer.id }); setAccepted(true); }
    catch (e) { setError(e.message || 'This match offer has expired.'); setOffer(null); setWaiting(false); }
  }
  async function cancel() {
    try { await hub.call('match:cancel'); }
    catch (e) { setError(e.message || 'Could not cancel matchmaking.'); }
    setWaiting(false); setOffer(null); setAccepted(false);
  }
  return (
    <section className="quick-match" aria-label="Quick matchmaking">
      {!waiting ? (
        <button type="button" className="quick-match-start" onClick={find}>
          <span><b>Quick match</b><small>Find an opponent automatically</small></span><i>↗</i>
        </button>
      ) : (
        <div className="quick-match-wait" role="status">
          <span>{accepted ? 'Waiting for the other player…' : offer ? 'Opponent found! Accept to play.' : 'Finding an opponent…'}</span>
          <div>{offer && !accepted && <button type="button" onClick={accept}>Accept match</button>}<button type="button" className="quick-match-cancel" onClick={cancel}>Cancel</button></div>
        </div>
      )}
      {error && <small className="quick-match-error" role="alert">{error}</small>}
    </section>
  );
}
