import React, { useCallback, useEffect, useState } from 'react';

const GAMES = [
  { id: 'all', label: 'All games' },
  { id: 'ttt', label: 'X and O' },
  { id: 'connect4', label: 'Connect Four' },
  { id: 'pool', label: '8-Ball Pool' },
];

export default function Leaderboard({ hub, run }) {
  const [game, setGame] = useState('all');
  const [scope, setScope] = useState('global');
  const [leaders, setLeaders] = useState([]);
  const [myRank, setMyRank] = useState(null);
  const [loading, setLoading] = useState(false);
  const [updated, setUpdated] = useState('');

  const refresh = useCallback(() => run(async () => {
    setLoading(true);
    try {
      if (game === 'all') {
        setScope('global');
        setLeaders(await hub.call('leaderboard:global'));
        setMyRank(null);
      } else {
        const [board, mine] = await Promise.all([
          hub.call(scope === 'friends' ? 'season:friends' : 'season:leaderboard', { game }),
          hub.call('season:me', { game }),
        ]);
        setLeaders(board.leaders || []);
        setMyRank(mine);
      }
      setUpdated(new Date().toLocaleTimeString());
    } finally {
      setLoading(false);
    }
  }), [game, scope, hub.call, run]);

  useEffect(() => { refresh(); }, [refresh]);

  return (
    <section className="party-leaderboard">
      <div className="leaderboard-toolbar">
        <label>
          Game
          <select value={game} onChange={e => setGame(e.target.value)}>
            {GAMES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        {game !== 'all' && (
          <div className="leaderboard-scopes" aria-label="Leaderboard type">
            <button aria-pressed={scope === 'global'} onClick={() => setScope('global')}>Global</button>
            <button aria-pressed={scope === 'friends'} onClick={() => setScope('friends')}>Friends</button>
          </div>
        )}
        <button onClick={refresh} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
      </div>
      {myRank && (
        <div className="leaderboard-my-rank">
          <span>Your {myRank.rank ? 'rank' : 'standing'}</span>
          <strong>{myRank.rank ? '#' + myRank.rank : 'Not ranked yet'}</strong>
          <span>{myRank.points || 0} points · {myRank.wins || 0} wins</span>
        </div>
      )}
      {loading && !leaders.length ? <p role="status">Loading leaderboard…</p> :
        leaders.length ? (
          <div className="leaderboard-list">
            {leaders.map((player, index) => (
              <div className={'leaderboard-row' + (player.you ? ' is-you' : '')} key={(player.handle || 'player') + '-' + index}>
                <span className="leaderboard-rank">#{index + 1}</span>
                <span className="leaderboard-avatar">{(player.handle || 'P').slice(0, 1).toUpperCase()}</span>
                <strong>{player.handle || 'Player'}{player.you ? ' · You' : ''}</strong>
                <span>{player.points || 0} pts</span>
                <small>{player.wins || 0}W · {player.losses || 0}L · {player.draws || 0}D</small>
              </div>
            ))}
          </div>
        ) : (
          <div className="party-empty">
            {game === 'all'
              ? 'No completed matches have been recorded yet.'
              : scope === 'friends'
                ? 'No ranked results from you or your friends this season yet.'
                : 'No ranked results for this game this season yet. Play a ranked match to appear here.'}
          </div>
        )}
      {updated && <small className="leaderboard-updated">Updated {updated}</small>}
    </section>
  );
}
