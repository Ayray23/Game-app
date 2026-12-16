import { invitePath } from './xoInvite';
import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useHub } from './useHub';
function Listen({ user }) {
  const { socket } = useHub(user);
  const [code, setCode] = useState('');
  useEffect(() => {
    const incoming = ({ code, game }) => {
      if (/^[A-Z0-9]{6}$/.test(code)) setCode({code,game});
    };
    socket?.on('xo:invite', incoming);
    return () => socket?.off('xo:invite', incoming);
  }, [socket]);
  return code ? (
    <aside
      role="status"
      style={{
        position: 'fixed',
        bottom: 18,
        left: '50%',
        transform: 'translateX(-50%)',
        background: '#12243b',
        color: 'white',
        padding: 16,
        borderRadius: 16,
        zIndex: 110,
        width: 'min(94vw,360px)',
        boxShadow: '0 4px 30px #0008',
      }}
    >
      <b>A friend invited you to {code.game==='pool'?'8-Ball Pool':code.game==='connect4'?'Connect Four':'X and O'} · {code.code}</b>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: 10,
        }}
      >
        <Link className="primary-btn" to={invitePath(code.game)+code.code}>
          Accept
        </Link>
        <button className="secondary-btn" onClick={() => setCode('')}>
          Decline
        </button>
      </div>
    </aside>
  ) : null;
}
export default function XoAlerts() {
  const { user } = useAuth(),
    { pathname, search } = useLocation();
  // Active matches retain focus. Invitations remain available in Messages.
  return user &&
    (pathname === '/' || (pathname === '/tictactoe' && !search)) ? (
    <Listen user={user} key={user.uid} />
  ) : null;
}
