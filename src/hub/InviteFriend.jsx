import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useHub } from './useHub';
import { invitation } from './xoInvite';

function Friends({user, roomId, game}) {
  const {status, call, error, socket} = useHub(user);
  const [friends, setFriends] = useState(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState('');
  const [sent, setSent] = useState([]);
  const ids = useRef(new Map());
  useEffect(() => {
    if (status !== 'Connected') return;
    let current = 0;
    async function refresh() {
      const revision = ++current;
      try {
        const rows = await call('social:list');
        if (revision === current) setFriends(rows.filter(f => f.state === 'friends' && !f.blocked));
      } catch (e) {
        if (revision === current) setProblem(e.message);
      }
    }
    refresh();
    socket.on('social:changed', refresh);
    return () => { current++; socket.off('social:changed', refresh); };
  }, [status, call, socket]);

  async function send(target) {
    setProblem('');
    setBusy(target);
    try {
      if (!ids.current.has(target)) ids.current.set(target, crypto.randomUUID());
      await call('dm:send', {target, text: invitation(roomId, game), requestId: ids.current.get(target)});
      setSent(previous => [...previous, target]);
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy('');
    }
  }

  return <>
    <p>Room {roomId} · Your friend can join from GameHub Messages while this room is open.</p>
    {(error || problem) && <p role="alert">{error || problem}</p>}
    {status !== 'Connected' ? <p>{status}</p> : !friends ? !problem && <p>Loading friends…</p> :
      !friends.length ? <p>Add a friend in GameHub → Friends first.</p> :
      friends.map(({target,handle}) => <div className="invite-row" key={target}>
        <strong>{handle}</strong>
        <button disabled={!!busy || sent.includes(target)} onClick={() => send(target)}>
          {sent.includes(target) ? 'Sent ✓' : busy === target ? 'Sending…' : 'Send invite'}
        </button>
      </div>)}
  </>;
}

export default function InviteFriend({roomId, game}) {
  const {user, loading} = useAuth();
  const dialog = useRef(null);
  return <>
    <button className="invite-primary" onClick={() => dialog.current.showModal()}>Invite a friend</button>
    <dialog className="friend-picker" ref={dialog} aria-label="Invite a friend">
      <div className="invite-row"><strong>Invite a friend</strong>
        <button onClick={() => dialog.current.close()}>Close</button>
      </div>
      {loading ? 'Loading account…' : user ? <Friends key={user.uid} user={user} roomId={roomId} game={game}/> :
        <p>Sign in to GameHub before creating a room to invite friends. You can still share this room as a guest.</p>}
    </dialog>
  </>;
}
