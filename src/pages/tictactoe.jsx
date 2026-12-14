import {read, save} from '../lib/arenaRecords'
import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { modes, division } from '../lib/arena.mjs';
import Series, { Replay } from './Series';
import { Rules } from './ArenaBoard';
import { useAuth } from '../context/AuthContext';
import { useHub } from '../hub/useHub';
import { levels } from '../lib/strategy';
import './xo.css';

function Ladder({ user }) {
  const { status, call, error } = useHub(user);
  const [friends, toggle] = useState(false),
    [data, set] = useState(null),
    [failure, fail] = useState('');
  useEffect(() => {
    if (status !== 'Connected') return;
    let active = true;
    set(null);
    fail('');
    Promise.all(
      ['season:me', friends ? 'season:friends' : 'season:leaderboard'].map(
        (event) => call(event, { game: 'ttt' }),
      ),
    )
      .then((x) => {
        if (active) set(x);
      })
      .catch((e) => {
        if (active) fail(e.message);
      });
    return () => {
      active = false;
    };
  }, [status, call, friends]);
  return (
    <>
      <div className="ax-row">
        <h2>Ranked season</h2>
        <button onClick={() => toggle(!friends)}>
          {friends ? 'Show global' : 'Show friends'}
        </button>
      </div>
      {error || failure ? (
        <p role="alert">{error || failure}</p>
      ) : !data ? (
        <p>{status} · Loading standings…</p>
      ) : (
        <>
          <b>
            {data[0].season} · {division(data[0].points)} · {data[0].points} pts
          </b>
          <small>
            {data[0].rank ? 'Global rank #' + data[0].rank : 'Unranked'} ·
            Quarterly season · 3 points per ranked win
          </small>
          <strong>{friends ? 'Friends' : 'Global top 20'}</strong>
          {!data[1].leaders.length ? (
            <p>No entries this season yet.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Tier</th>
                  <th>W / L / D</th>
                  <th>Pts</th>
                </tr>
              </thead>
              <tbody>
                {data[1].leaders.map((p, i) => (
                  <tr key={i}>
                    <td>{p.you ? 'You' : p.handle}</td>
                    <td>{division(p.points)}</td>
                    <td>
                      {p.wins} / {p.losses} / {p.draws}
                    </td>
                    <td>{p.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
      <Link to="/hub?game=ttt">Find a ranked or casual opponent →</Link>
    </>
  );
}
function Locker() {
  const [prefs, set] = useState({}),
    stats = read('stats', { wins: 0, best: 0, games: 0, streak: 0 });
  const change = (k, v) => {
    save(k, v);
    set({ ...prefs, [k]: v });
  };
  const field = (k, title, choices) => (
    <label className="ax-row">
      {title}
      <select
        value={prefs[k] ?? read(k, choices[0])}
        onChange={(e) => change(k, e.target.value)}
      >
        {choices.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <h2>Your locker</h2>
      <small>On this device · Offline two-player wins count for X.</small>
      <div className="ax-score">
        <span>{stats.wins} wins</span>
        <b>{stats.streak} streak</b>
        <span>Best {stats.best}</span>
      </div>
      <strong>Survival record · {read('survival', 0)} wins</strong>
      {[
        [stats.games >= 1, 'First round · Berry board'],
        [stats.wins >= 3, 'Three wins · Shapes'],
        [stats.best >= 3, 'Three straight · Forest board'],
        [stats.games >= 10, 'Ten rounds · Stars'],
      ].map(([ok, title]) => (
        <small key={title}>
          {ok ? '✓ Unlocked' : 'Locked'} · {title}
        </small>
      ))}
      {field('theme', 'Board', [
        'night',
        ...(stats.games ? ['berry'] : []),
        ...(stats.best >= 3 ? ['forest'] : []),
      ])}
      {field('marks', 'Marks', [
        'XO',
        ...(stats.wins >= 3 ? ['Shapes'] : []),
        ...(stats.games >= 10 ? ['Stars'] : []),
      ])}
      {field('avatar', 'Solo avatar', ['🦊', '🐼', '🐯', '🦁', '🦉', '🐙'])}
      {['sound', 'vibrate'].map((k) => (
        <label key={k}>
          <input
            type="checkbox"
            style={{ width: 'auto' }}
            checked={prefs[k] ?? read(k, k === 'sound')}
            onChange={(e) => change(k, e.target.checked)}
          />{' '}
          {k === 'sound' ? 'Game sounds' : 'Vibration on supported devices'}
        </label>
      ))}
      <button
        onClick={() =>
          document.fullscreenElement
            ? document.exitFullscreen()
            : document.documentElement
                .requestFullscreen?.()
                .catch(() => alert('Fullscreen unavailable'))
        }
        disabled={!document.fullscreenEnabled}
      >
        Toggle fullscreen
      </button>
    </>
  );
}
export default function Tictactoe() {
  const [params] = useSearchParams(),
    kind = params.get('mode'),
    raw = params.get('rules');
  const [mode, setMode] = useState('classic'),
    [names, setNames] = useState(''),
    [bracket, start] = useState(null),
    [replay, setReplay] = useState(null);
  const [level, setLevel] = useState(() => read('level', 3));
  const { user } = useAuth();
  const rules = Object.hasOwn(modes, raw) ? raw : 'classic';
  const entries = names
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);
  if (['solo', 'survival', 'local'].includes(kind))
    return <Series key={kind + rules} kind={kind} mode={rules} />;
  if (kind === 'cup' && bracket)
    return <Series kind="cup" mode={rules} contestants={bracket} />;
  const home = '/tictactoe';
  return (
    <main className="ax-menu">
      <section>
        {kind ? (
          <Link
            to={home}
            onClick={() => {
              start(null);
              setReplay(null);
            }}
          >
            ← Game modes
          </Link>
        ) : (
          <Link to="/">← Back to hub</Link>
        )}
        {kind === 'cup' ? (
          <>
            <h1>Knockout cup</h1>
            <strong>{modes[rules][0]} · One device</strong>
            <label>
              Enter 4 or 8 different player names, one per line
              <textarea
                rows={8}
                value={names}
                onChange={(e) => setNames(e.target.value)}
                maxLength={200}
              />
            </label>
            <small>
              Players face off in order. Winners advance, draws replay.
            </small>
            <button
              className="ax-primary"
              disabled={
                ![4, 8].includes(entries.length) ||
                new Set(entries).size !== entries.length ||
                entries.some((x) => x.length > 20)
              }
              onClick={() => start(entries)}
            >
              Start tournament
            </button>
          </>
        ) : kind === 'locker' ? (
          <Locker />
        ) : kind === 'ranks' ? (
          user ? (
            <Ladder user={user} />
          ) : (
            <Link to="/login" state={{ from: home + '?mode=ranks' }}>
              Sign in to see the rankings →
            </Link>
          )
        ) : kind === 'history' ? (
          <>
            <h2>Recent games</h2>
            {replay ? (
              <>
                <Replay key={replay.at} game={replay} />
                <button onClick={() => setReplay(null)}>All games</button>
              </>
            ) : (
              <>
                <small>
                  Last 15 completed rounds on this device. Select a game for
                  analysis.
                </small>
                {read('history', []).map((game) => {
                  const last = game.frames.at(-1);
                  return (
                    <button key={game.at} onClick={() => setReplay(game)}>
                      {game.names.join(' vs ')} · {modes[last.mode][0]} ·{' '}
                      {last.result === 'draw' ? 'Draw' : last.result + ' won'}
                      <br />
                      <small>{new Date(game.at).toLocaleString()}</small>
                    </button>
                  );
                })}
              </>
            )}
          </>
        ) : (
          <>
            <h1>X and O</h1>
            <Rules mode={mode} setMode={setMode} />
            <nav className="ax-links" aria-label="Game modes">
              {[
                ['/tictactoeonline?', 'Online', 'Host, join or watch a room'],
                [
                  '?mode=local&',
                  'Offline · Two players',
                  'Take turns on one device',
                ],
                [
                  '?mode=solo&',
                  'Play the computer',
                  'Practice with hints or challenge the AI',
                ],
              ].map(([url, title, desc]) => (
                <Link
                  className="ax-choice"
                  key={url}
                  to={url + 'rules=' + mode}
                >
                  <strong>{title}</strong>
                  <small>{desc}</small>
                </Link>
              ))}
            </nav>
            <label className="ax-row">
              Computer difficulty
              <select
                value={level}
                onChange={(e) => {
                  setLevel(+e.target.value);
                  save('level', +e.target.value);
                }}
              >
                {levels.map((x, i) => (
                  <option key={x} value={i}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
            <div className="ax-row">
              <Link to={'?mode=survival&rules=' + mode}>Survival</Link>
              <Link to={'?mode=cup&rules=' + mode}>Knockout cup</Link>
              <Link to="/hub?game=ttt">Find opponent</Link>
            </div>
            <div className="ax-row">
              <Link to="?mode=ranks">Rankings</Link>
              <Link to="?mode=history">Replays</Link>
              <Link to="?mode=locker">Locker & records</Link>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
