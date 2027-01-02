import React, { lazy, useEffect, useMemo, useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useHub } from './useHub';
import { openSession } from './gameSdk';
import GameHubLoader from '../component/GameHubLoader';
const modules = import.meta.glob('../games/*/entry.jsx');
function Player({ id, sessionId, user }) {
  const { socket, call, status, error } = useHub(user),
    [available, setAvailable] = useState(null);
  const Scene = useMemo(() => {
    const entry = modules['../games/' + id + '/entry.jsx'];
    return entry ? lazy(entry) : null;
  }, [id]);
  useEffect(() => {
    let active = true;
    if (status === 'Connected')
      call('game:list')
        .then((list) => {
          if (active)
            setAvailable(list.some((g) => g.id === id && g.available));
        })
        .catch(() => {
          if (active) setAvailable(false);
        });
    return () => {
      active = false;
    };
  }, [id, status, call]);
  const platform = useMemo(
    () => ({
      user,
      sessionId,
      call,
      socket,
      openSession: (handlers) =>
        openSession({ ...handlers, call, socket, id: sessionId }),
    }),
    [user, sessionId, call, socket],
  );
  return (
    <>
      {error && <p className="gamehost-error" role="alert">{error}</p>}
      {!Scene || available === false ? (
        <main className="gamehost-unavailable"><h1>Game unavailable</h1></main>
      ) : available ? (
        <Scene platform={platform} />
      ) : (
        <GameHubLoader game={id} />
      )}
    </>
  );
}
export default function GameHost() {
  const { gameId } = useParams(),
    [params] = useSearchParams(),
    { user, loading } = useAuth();
  if (loading) return <GameHubLoader label="Loading your account" />;
  if (!user)
    return (
      <Navigate
        to="/login"
        state={{ from: window.location.pathname + window.location.search }}
        replace
      />
    );
  return (
    <Player
      key={gameId + user.uid}
      id={gameId}
      sessionId={params.get('session')}
      user={user}
    />
  );
}
