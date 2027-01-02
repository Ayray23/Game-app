import { Link } from 'react-router-dom';
import { invitedRoom, invitePath } from './xoInvite';
import React, { useState, useEffect, useRef } from 'react';
import Groups from './Groups';
import { createRequestIds } from '../lib/requestIds';
import { sendEmailVerification } from 'firebase/auth';
import { useAuth } from '../context/AuthContext';

const messageIds = createRequestIds();

const defaults = { handle: '', photo: '', discoverable: true, showPresence: true, status: 'available' };

export function Profile({ hub, run }) {
  const { user, logout } = useAuth();
  const [profile, set] = useState(defaults);
  const [saved, notice] = useState('');
  useEffect(() => {
    let active = true;
    run(async () => {
      const p = await hub.call('profile:get');
      if (active && p) set(p);
    });
    return () => { active = false; };
  }, [hub.call, run]);
  const change = (key, value) => { set((p) => ({ ...p, [key]: value })); notice(''); };
  return (
    <>
      <h1>Player profile</h1>
      <section>
        <form onSubmit={(e) => { e.preventDefault(); run(async () => { await hub.call('profile:save', profile); notice('Profile saved'); }); }}>
          {profile.photo && <img src={profile.photo} alt="Player portrait" width="64" height="64" referrerPolicy="no-referrer" />}
          <label>Unique username<input required pattern="[A-Za-z0-9_]{3,24}" value={profile.handle} onChange={(e) => change('handle', e.target.value)} /></label>
          <label>Profile photo URL<input type="url" value={profile.photo} onChange={(e) => change('photo', e.target.value)} /></label>
          <label>Status<select value={profile.status} onChange={(e) => change('status', e.target.value)}>{['available', 'busy', 'away', 'in-match'].map((v) => <option key={v}>{v}</option>)}</select></label>
          <label><input type="checkbox" checked={profile.discoverable} onChange={(e) => change('discoverable', e.target.checked)} /> Allow player searches</label>
          <label><input type="checkbox" checked={profile.showPresence} onChange={(e) => change('showPresence', e.target.checked)} /> Show when I am online</label>
          <button>Save profile</button><span role="status">{saved}</span>
        </form>
      </section>
      <section>
        <h2>Account settings</h2>
        {!user.emailVerified && <button onClick={() => run(async () => { await sendEmailVerification(user); notice('Verification email sent'); })}>Send verification email</button>}
        <button onClick={() => run(logout)}>Sign out</button>
        <button onClick={() => { const confirmation = window.prompt('This permanently deletes your login, profile and private conversations. Shared match records remain. Type DELETE to confirm.'); if (confirmation === 'DELETE') run(async () => { await hub.call('account:delete', { confirmation }); await logout(); }); }}>Delete account</button>
      </section>
    </>
  );
}

export function Community({ hub, run, user, tab }) {
  const [people, setPeople] = useState([]);
  const [results, setResults] = useState([]);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchFeedback, setSearchFeedback] = useState('');
  const [searchError, setSearchError] = useState(false);
  const [sendingTo, setSendingTo] = useState('');
  const [target, select] = useState('');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const lastType = useRef(0);
  const [outgoing, setOutgoing] = useState('');

  useEffect(() => {
    let active = true;
    let revision = 0;
    const refresh = () => run(async () => {
      const gen = ++revision;
      const rows = await hub.call('social:list');
      if (!active || gen !== revision) return;
      setPeople(rows);
      if (target && rows.some((r) => r.target === target && r.state === 'friends')) {
        const history = await hub.call('dm:history', { target });
        if (active && gen === revision) setMessages(history);
      } else if (active) { select(''); setMessages([]); }
    });
    refresh();
    hub.socket.on('social:changed', refresh);
    return () => { active = false; hub.socket.off('social:changed', refresh); };
  }, [hub.call, hub.socket, target, run]);

  useEffect(() => {
    let timer;
    const handler = ({ uid }) => {
      if (uid === target) { setTyping(true); clearTimeout(timer); timer = setTimeout(() => setTyping(false), 2500); }
    };
    hub.socket.on('dm:typing', handler);
    return () => { clearTimeout(timer); setTyping(false); hub.socket.off('dm:typing', handler); };
  }, [hub.socket, target]);

  useEffect(() => {
    const clear = () => setOutgoing('');
    hub.socket.on('call:ended', clear);
    hub.socket.on('call:accepted', clear);
    return () => { hub.socket.off('call:ended', clear); hub.socket.off('call:accepted', clear); };
  }, [hub.socket]);

  const search = async (e) => {
    e.preventDefault();
    const term = query.trim();
    if (!term) { setSearchFeedback('Enter a username to search.'); setSearchError(true); return; }
    setSearching(true);
    setResults([]);
    setSearchError(false);
    setSearchFeedback('Searching for players…');
    try {
      const rows = await hub.call('social:search', { query: term });
      const found = Array.isArray(rows) ? rows : [];
      setResults(found);
      setSearchError(false);
      setSearchFeedback(found.length
        ? `Found ${found.length} player${found.length === 1 ? '' : 's'} matching “${term}”.`
        : `No players found for “${term}”. Check the spelling or try another username.`);
    } catch (error) {
      setSearchError(true);
      setSearchFeedback(error?.message || 'Search failed. Check your connection and try again.');
    } finally {
      setSearching(false);
    }
  };

  const change = async (playerUid, verb) => {
    if (verb === 'request') {
      setSendingTo(playerUid);
      setSearchFeedback('Sending friend request…');
      setSearchError(false);
      try {
        await hub.call('social:change', { target: playerUid, verb });
        setResults((current) => current.filter((p) => p.uid !== playerUid));
        setSearchFeedback('Friend request sent successfully.');
      } catch (error) {
        setSearchError(true);
        setSearchFeedback(error?.message || 'Could not send friend request. Please try again.');
      } finally {
        setSendingTo('');
      }
      return;
    }
    await run(async () => { await hub.call('social:change', { target: playerUid, verb }); });
  };

  const visible = people.filter((p) =>
    tab === 'Notifications'
      ? (p.incoming && p.state === 'pending') || p.unread
      : tab === 'Messages' ? p.state === 'friends' : true
  );

  return (
    <>
      <h1>{tab}</h1>
      {outgoing && <button onClick={() => run(() => hub.call('call:end', { id: outgoing }))}>Cancel outgoing call</button>}
      {tab === 'Friends' && (
        <section>
          <form onSubmit={search}>
            <label>Find a player by username
              <input required maxLength={24} autoComplete="off" value={query} placeholder="Enter username…" onChange={(e) => { setQuery(e.target.value); setSearchFeedback(''); setSearchError(false); setResults([]); }} />
            </label>
            <button type="submit" disabled={searching || !query.trim()}>{searching ? 'Searching…' : 'Search'}</button>
          </form>
          {searchFeedback && <p role={searchError ? 'alert' : 'status'} aria-live="polite">{searchFeedback}</p>}
          {results.map((p) => (
            <div className="party-row" key={p.uid}>
              {p.handle}
              <button disabled={sendingTo === p.uid} onClick={() => change(p.uid, 'request')}>{sendingTo === p.uid ? 'Sending…' : 'Send request'}</button>
              <button onClick={() => change(p.uid, 'block')}>Block</button>
            </div>
          ))}
        </section>
      )}
      <section>
        {visible.length === 0 && <p>{tab === 'Notifications' ? 'You’re all caught up.' : tab === 'Messages' ? 'Add a friend to start a conversation.' : 'Your friends and requests will appear here.'}</p>}
        {visible.map((p) => (
          <div className="party-row" key={p.target}>
            <b>{p.handle}</b>
            <small>{p.lastSeen ? 'Last seen ' + new Date(p.lastSeen).toLocaleString() : p.presence || (p.blocked ? 'Blocked' : p.state)}</small>
            {p.state === 'pending' && (p.incoming ? ['accept', 'decline'] : ['cancel']).map((v) => <button key={v} onClick={() => change(p.target, v)}>{v}</button>)}
            {p.state === 'friends' && <>
              <button onClick={() => run(async () => setOutgoing(await hub.call('call:start', { target: p.target })))}>Call</button>
              <button onClick={() => { setMessages([]); select(p.target); }}>Message {p.unread || ''}</button>
              {hub.room && <button onClick={() => run(() => hub.call('dm:send', { target: p.target, invite: true, requestId: crypto.randomUUID() }))}>Invite</button>}
              {tab === 'Friends' && <button onClick={() => change(p.target, 'remove')}>Remove friend</button>}
            </>}
            {tab === 'Friends' && <button onClick={() => { const reason = window.prompt('Describe what happened'); if (reason) run(() => hub.call('report:create', { target: p.target, reason })); }}>Report</button>}
            {tab === 'Friends' && <button onClick={() => change(p.target, p.blocked ? 'unblock' : 'block')}>{p.blocked ? 'Unblock' : 'Block'}</button>}
          </div>
        ))}
      </section>
      {tab === 'Messages' && <Groups hub={hub} user={user} run={run} friends={people.filter((p) => p.state === 'friends')} />}
      {target && <>
        <section>
          <h2>Chat with {people.find((p) => p.target === target)?.handle}</h2>
          <button onClick={() => select('')}>Close conversation</button>
          {messages.map((m) => <p key={m.id}>
            <b>{m.uid === user.uid ? 'You' : people.find((p) => p.target === target)?.handle}</b> · {new Date(m.at).toLocaleTimeString()}<br />{m.text}{' '}
            {m.uid !== user.uid && invitedRoom(m.text) && <Link className="primary-btn" style={{ display: 'inline-block', margin: '6px 0' }} to={invitePath(m.text.startsWith('Join my 8-Ball Pool') ? 'pool' : m.text.startsWith('Join my Connect Four') ? 'connect4' : 'ttt') + invitedRoom(m.text)}>Join game</Link>}
            {m.uid === user.uid && <><small>{m.read ? 'Read' : 'Sent'}</small>{' '}<button onClick={() => run(() => hub.call('dm:delete', { target, id: m.id }))}>Delete</button></>}
          </p>)}
          <form onSubmit={(e) => { e.preventDefault(); run(async () => { const key = target + ':' + draft; await hub.call('dm:send', { target, text: draft, requestId: messageIds.for(key) }); messageIds.done(key); setDraft(''); }); }}>
            {typing && <small role="status">Typing…</small>}
            <label>Message<input required maxLength={1000} value={draft} onChange={(e) => { setDraft(e.target.value); if (Date.now() - lastType.current > 2000) { lastType.current = Date.now(); run(() => hub.call('dm:typing', { target })); } }} /></label>
            <button>Send</button>
          </form>
        </section>
      </>}
    </>
  );
}
