import React from 'react';
import { Link } from 'react-router-dom';
import { Rules } from './ArenaBoard';
import Difficulty from './Difficulty';
import GameLobbyArt from '../component/GameLobbyArt';

const icons = {
  online:
    'M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M9 17a5 5 0 0 1 6 0M12 20h.1',
  local:
    'M8 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21v-2a6 5 0 0 1 12 0v2M16 5a4 4 0 0 1 0 7M17 15q5 0 5 6',
  survival:
    'M12 2c1 6 8 7 8 13a8 8 0 0 1-16 0q0-4 4-7l1 5q4-4 3-11ZM12 16q6 6 0 6t0-6Z',
  cup: 'M6 3h12v6a6 6 0 0 1-12 0ZM6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 15v6M8 21h8',
  ranks: 'M3 21v-9h6v9m0 0V4h6v17m0 0V9h6v12H3',
  history: 'M3 12a9 9 0 1 0 2-6L3 8m0-5v5h5m4-1v5l3 2',
  locker: 'M9 4H5L1 9l4 3 1-1v10h12V11l1 1 4-3-4-5h-4a3 3 0 0 1-6 0Z',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  find: 'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
};
function Icon({ id }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[id]} />
    </svg>
  );
}
function Bot({ level }) {
  return (
    <svg className="bot-art" aria-hidden="true" viewBox="0 0 210 152">
      <defs>
        <linearGradient id="shell" x2=".25" y2="1">
          <stop stopColor="white" />
          <stop offset=".55" stopColor="#cccfff" />
          <stop offset="1" stopColor="#7972d2" />
        </linearGradient>
        <linearGradient id="glass" x2=".25" y2="1">
          <stop stopColor="#393562" />
          <stop offset="1" stopColor="#090929" />
        </linearGradient>
      </defs>
      <g transform="rotate(9 108 80)">
        <path d="M101 38V15" stroke="#cbc7ff" strokeWidth="6" />
        <circle cx="101" cy="13" r="8" fill="#a8ffde" />
        <rect x="23" y="61" width="162" height="42" rx="14" fill="#8880ef" />
        <rect
          x="36"
          y="31"
          width="134"
          height="98"
          rx="39"
          fill="url(#shell)"
          stroke="#eeeaff"
          strokeWidth="2"
        />
        <rect
          x="46"
          y="47"
          width="113"
          height="66"
          rx="29"
          fill="url(#glass)"
          stroke="#7773da"
          strokeWidth="3"
        />
        <g fill="#85ffe0">
          <rect x="70" y="66" width="12" height="22" rx="6" />
          <rect x="122" y="66" width="12" height="22" rx="6" />
        </g>
        <path
          d={
            level < 3
              ? 'M92 88q10 14 20 0'
              : level === 5
                ? 'M92 90q5-5 10 0t10 0'
                : 'M96 91h12'
          }
          stroke="#85ffe0"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
        {level >= 3 && level < 5 && (
          <path
            d="m65 61 22 8m30 0 22-8"
            stroke="#bab3ff"
            strokeWidth="6"
            strokeLinecap="round"
          />
        )}
      </g>
      <path d="m184 22 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" fill="#d5fffa" />
      <path
        d="M14 36h16m-8-8v16M178 117h12m-6-6v12"
        stroke="#beaaff"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
export default function MatchMenu({ mode, setMode, level, setLevel }) {
  return (
    <main className="match-menu">
      <div className="match-wrap">
        <header>
          <Link to="/">← Back to hub</Link>
          <nav>
            {[
              ['ranks', 'Rankings'],
              ['history', 'Replays'],
              ['locker', 'Locker'],
            ].map(([key, label]) => (
              <Link key={key} to={'?mode=' + key}>
                <Icon id={key} />
                {label}
              </Link>
            ))}
          </nav>
        </header>
        <div className="match-heading">
          <h1>
            <span>X</span> and <span>O</span>
          </h1>
          <Rules mode={mode} setMode={setMode} />
        </div>
        <div className="match-columns">
          <nav className="match-ways" aria-label="Game modes">
            <h2>Play with friends</h2>
            {[
              [
                'online',
                'Online',
                'Host, join or watch a room',
                '/tictactoeonline?',
              ],
              [
                'local',
                'Offline · Two players',
                'Take turns on one device',
                '?mode=local&',
              ],
            ].map(([id, title, text, path]) => (
              <Link
                key={id}
                className={'ax-choice way ' + id}
                to={path + 'rules=' + mode}
              >
                <i>
                  <Icon id={id} />
                </i>
                <div>
                  <strong>{title}</strong>
                  <small>{text}</small>
                </div>
                <Icon id="arrow" />
              </Link>
            ))}
            <Link className="match-find" to="/hub?game=ttt">
              <Icon id="find" />
              Find an opponent
            </Link>
            <h2>Challenges</h2>
            <div className="match-challenges">
              <Link to={'?mode=survival&rules=' + mode}>
                <Icon id="survival" />
                Survival
              </Link>
              <Link to={'?mode=cup&rules=' + mode}>
                <Icon id="cup" />
                Knockout cup
              </Link>
            </div>
          </nav>
          <section className="match-solo">
            <div className="bot-hero">
              <div>
                <small>SOLO</small>
                <h2>
                  Play the <br />
                  computer
                </h2>
              </div>
              <GameLobbyArt type="ttt" />
            </div>
            <Difficulty level={level} setLevel={setLevel} />
            <Link
              className="ax-choice start-solo"
              to={'?mode=solo&rules=' + mode}
            >
              Play the computer <Icon id="arrow" />
            </Link>
          </section>
        </div>
      </div>
    </main>
  );
}
