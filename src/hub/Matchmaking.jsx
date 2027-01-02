import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
export default function Matchmaking({ hub, run }) {
  const [games, setGames] = useState([]),
    [game, setGame] = useState(''),
    [mode, setMode] = useState('casual'),
    [waiting, setWaiting] = useState(false),
    [offer, setOffer] = useState(null),
    [accepted, setAccepted] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    run(async () => {
      const list = (await hub.call('game:list')).filter(
        (g) => g.available && g.matchmaking,
      );
      setGames(list);
      setGame(list.find(g=>g.id===new URLSearchParams(location.search).get('game'))?.id || list[0]?.id || '');
    });
    const offered = (p) => {
        setOffer(p);
        setAccepted(false);
      },
      ended = () => {
        setWaiting(false);
        setOffer(null);
        setAccepted(false);
      },
      start = (m) => {
        if (m.path?.startsWith('/') && !m.path.startsWith('//'))
          navigate(
            m.path +
              (m.roomId
                ? '?room=' + encodeURIComponent(m.roomId)
                : '?session=' + encodeURIComponent(m.id)),
          );
      };
    // The server drops queue tickets on disconnect, so stop claiming to search.
    const dropped = () => ended();
    hub.socket.on('disconnect', dropped);
    hub.socket.on('match:offer', offered);
    hub.socket.on('match:end', ended);
    hub.socket.on('match:start', start);
    return () => {
      hub.socket.off('disconnect', dropped);
      hub.socket.off('match:offer', offered);
      hub.socket.off('match:end', ended);
      hub.socket.off('match:start', start);
    };
  }, [hub.socket, hub.call, run, navigate]);
  return (
    <section>
      <h2>Quick Play</h2>
      {!games.length ? (
        <p>No games are taking queue entries.</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await hub.call('match:queue', { game, mode });
              setWaiting(true);
            });
          }}
        >
          <label>
            Game
            <select
              disabled={waiting}
              value={game}
              onChange={(e) => setGame(e.target.value)}
            >
              {games.map((g) => (
                <option value={g.id} key={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Mode
            <select
              disabled={waiting}
              value={mode}
              onChange={(e) => setMode(e.target.value)}
            >
              <option value="casual">Casual</option>
              <option value="ranked">Ranked</option>
            </select>
          </label>
          {!waiting && !offer && <button>Find match</button>}
        </form>
      )}
      {offer && !accepted && (
        <button
          onClick={() =>
            run(async () => {
              await hub.call('match:accept', { id: offer.id });
              setAccepted(true);
            })
          }
        >
          Accept match
        </button>
      )}
      {(waiting || offer) && (
        <>
          <p role="status">
            {accepted
              ? 'Waiting for the other player…'
              : offer
                ? 'Match offered for 20 seconds.'
                : 'Searching for a player…'}
          </p>
          <button onClick={() => run(() => hub.call('match:cancel'))}>
            Cancel matchmaking
          </button>
        </>
      )}
    </section>
  );
}
