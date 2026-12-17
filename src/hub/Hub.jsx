import { invitePath } from './xoInvite';
import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useHub } from './useHub';
import Matchmaking from './Matchmaking';
import Admin from './Admin';
import Voice from './Voice';
import Rooms from './Rooms';
import { Profile, Community } from './Community';
import Leaderboard from './Leaderboard';
import Inbox from './Inbox';
import Players from './Players';
import './hub.css';
function Workspace({ user }) {
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const hub = useHub(user),
    [tab, setTab] = useState(['Messages', 'Friends', 'Players', 'Inbox', 'Leaderboard'].includes(requestedTab) ? requestedTab : 'Lobby'),
    [games, setGames] = useState([]),
    [health, setHealth] = useState(null);
  const [invite,setInvite]=useState(null);
  useEffect(()=>{
    function incoming({code,game}){if(/^[A-Z0-9]{6}$/.test(code))setInvite({code,game})}
    hub.socket?.on('xo:invite',incoming);
    return ()=>hub.socket?.off('xo:invite',incoming);
  },[hub.socket]);
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (hub.status !== 'Connected') return;
    hub.call('profile:get').catch(() => {
      // Profile provisioning is retried when the player opens their profile.
    });
  }, [hub.status, hub.call]);
  useEffect(() => {
    if (hub.status !== 'Connected') return;
    let revision = 0;
    const refresh = async () => {
      const current = ++revision;
      try {
        const rows = await hub.call('social:list');
        if (current === revision)
          setUnread(
            rows.reduce(
              (count, p) =>
                count +
                (p.unread || 0) +
                Number(p.incoming && p.state === 'pending'),
              0,
            ),
          );
      } catch {
        /* Recheck when connection recovers. */
      }
    };
    refresh();
    hub.socket.on('social:changed', refresh);
    return () => {
      revision++;
      hub.socket.off('social:changed', refresh);
    };
  }, [hub.status, hub.call, hub.socket]);
  const setError = hub.setError;
  const run = useCallback(
    async (fn) => {
      try {
        setError('');
        await fn();
      } catch (e) {
        setError(e.message);
      }
    },
    [setError],
  );
  useEffect(() => {
    if (hub.status !== 'Connected') return;
    if (tab === 'Library')
      run(async () => setGames(await hub.call('game:list')));
    if (tab === 'Administration' && hub.admin)
      run(async () => setHealth(await hub.call('hub:health')));
  }, [tab, hub.admin, hub.status, hub.call, run]);
  return (
    <main className="party-shell">
      <aside>
        <Link className="party-brand" to="/">
          ⌁ GameHub
        </Link>
        <nav aria-label="Player workspace">
          {[
            'Lobby',
            'Library',
            'Players',
            'Friends',
            'Messages',
            'Notifications',
            'Inbox',
            'Leaderboard',
            'Profile',
            ...(hub.admin ? ['Administration'] : []),
          ].map((item) => (
            <button
              aria-current={tab === item ? 'page' : undefined}
              key={item}
              onClick={() => setTab(item)}
            >
              {item}
              {item === 'Notifications' && unread > 0
                ? ' (' + unread + ')'
                : ''}
            </button>
          ))}
        </nav>
        <Link to="/">Back to dashboard</Link>
      </aside>
      <article>
        {invite&&<section role="status"><b>A friend invited you to {invite.game==='pool'?'8-Ball Pool':invite.game==='connect4'?'Connect Four':'X and O'} · {invite.code}</b>{' '}
        <Link to={invitePath(invite.game)+invite.code}>Accept</Link>{' '}
        <button onClick={()=>setInvite(null)}>Decline</button></section>}
        <header>
          <span
            className={
              'party-status ' + (hub.status === 'Connected' ? 'online' : '')
            }
          >
            {hub.status}
          </span>
          {hub.latency !== null && <small>{hub.latency} ms</small>}
        </header>
        {hub.error && (
          <p role="alert">
            {hub.error}{' '}
            <button onClick={() => hub.setError('')} aria-label="Dismiss error">
              ×
            </button>
          </p>
        )}
        {hub.status !== 'Connected' ? (
          <section>
            <h1>Player workspace</h1>
            <p role="status">
              {hub.status === 'Connecting'
                ? 'Connecting to the lobby…'
                : 'Connection interrupted.'}
            </p>
            {hub.status === 'Disconnected' && (
              <button onClick={() => hub.socket?.connect()}>Reconnect</button>
            )}
          </section>
        ) : (
          <>
            <div hidden={tab !== 'Lobby'}>
              <Matchmaking hub={hub} run={run} />
              <section className="party-welcome">
                <p className="party-eyebrow">PLAY TOGETHER</p>
                <h1>Find your fun crew!</h1>
                <p>Meet players, make friends and jump into a game.</p>
                <div className="party-actions">
                  <button className="party-big-button party-players-button" onClick={() => setTab('Players')}>🌟 Find Players</button>
                  <button className="party-big-button party-friends-button" onClick={() => setTab('Friends')}>💛 My Friends</button>
                </div>
              </section>
            </div>
            <Voice hub={hub} run={run} />
            {tab === 'Lobby' && <Rooms hub={hub} user={user} run={run} />}
            {tab === 'Inbox' && <Inbox hub={hub} user={user} />}
            {tab === 'Players' && <Players hub={hub} run={run} />}
            {['Friends', 'Messages', 'Notifications'].includes(tab) && (
              <Community hub={hub} user={user} run={run} tab={tab} />
            )}
            {tab === 'Leaderboard' && <Leaderboard hub={hub} run={run} />}
            {tab === 'Profile' && <Profile hub={hub} run={run} />}
            {tab === 'Library' && (
              <>
                <h1>Game library</h1>
                <div className="party-grid">
                  {games.map((g) => (
                    <section key={g.id}>
                      <small>{g.category}</small>
                      <h2>{g.name}</h2>
                      <p>{g.multiplayer ? 'Multiplayer' : 'Solo'}</p>
                      {g.available && <Link to={g.id === 'ttt' ? '/tictactoe' : g.path}>Play {g.name} →</Link>}
                    </section>
                  ))}
                </div>
              </>
            )}
            {tab === 'Administration' && hub.admin && (
              <Admin hub={hub} run={run} health={health} />
            )}
          </>
        )}
      </article>
    </main>
  );
}
export default function Hub() {
  const { user, loading } = useAuth();
  if (loading) return <main role="status">Loading your account…</main>;
  return user ? (
    <Workspace key={user.uid} user={user} />
  ) : (
    <Navigate to="/login" state={{ from: '/hub' }} replace />
  );
}
