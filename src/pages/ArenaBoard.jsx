import React, { useState, useEffect } from 'react';
import { legal, other, modes } from '../lib/arena.mjs';
import './arena.css';
import {read} from '../lib/arenaRecords'
export function Clock({ end, onExpire }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!end) return;
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= end) {
        clearInterval(timer);
        onExpire?.();
      }
    }, 100);
    return () => clearInterval(timer);
  }, [end, onExpire]);
  return end ? (
    <b className="ax-clock">
      {Math.max(0, Math.min(5, Math.ceil((end - now) / 1000)))}s
    </b>
  ) : null;
}
export function Rules({ mode, setMode }) {
  return (
    <div className="ax-rule">
      <label>
        Rules{' '}
        <select value={mode} onChange={(e) => setMode(e.target.value)}>
          {Object.entries(modes).map(([key, [name]]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <small>{modes[mode][1]}</small>
    </div>
  );
}
export default function Board({
  s,
  move,
  disabled = false,
  hint,
  theme = read('theme', 'night'),
  marks = read('marks', 'XO'),
}) {
  const [action, setAction] = useState('place'),
    [from, setFrom] = useState(null);
  const power = s.mode === 'power' && move && !s.result;
  const ultimate = s.mode === 'ultimate';
  const canUse = power && !s.used[s.turn] && !disabled;
  const n = s.mode === 'infinity' ? 9 : 3;
  const start = s.line[0],
    last = s.line.at(-1);
  const center = (i) => [
    (((i % n) + 0.5) * 100) / n,
    ((Math.floor(i / n) + 0.5) * 100) / n,
  ];
  const glyph =
    marks === 'Shapes'
      ? ['◆', '●']
      : marks === 'Stars'
        ? ['✦', '☾']
        : ['X', 'O'];
  function cell(v, i) {
    const gone = s.queues[v]?.length === 3 && s.queues[v][0] === i;
    const valid =
      action === 'swap'
        ? canUse && v === (from === null ? s.turn : other(s.turn))
        : legal(s, i);
    const win = s.line.includes(ultimate ? Math.floor(i / 9) : i);
    return (
      <button
        key={i}
        disabled={!move || disabled || !valid || !!s.result}
        aria-label={'Square ' + (i + 1) + ', ' + (v || 'empty')}
        className={[
          'cell',
          v?.toLowerCase(),
          win ? 'won' : '',
          gone ? 'fading' : '',
          from === i || hint === i ? 'suggest' : '',
        ].join(' ')}
        onClick={() => {
          if (action === 'swap' && from === null) {
            setFrom(i);
            return;
          }
          move(i, action, from);
          setFrom(null);
          setAction('place');
        }}
      >
        {v === 'X' ? glyph[0] : v === 'O' ? glyph[1] : v ? '■' : ''}
      </button>
    );
  }
  return (
    <>
      <div className="ax-surface">
        <div data-theme={theme} className={'ax-board ' + s.mode}>
          {ultimate
            ? s.won.map((v, m) => (
                <div
                  key={m}
                  className={
                    'ax-mini ' +
                    (s.target === m ? 'forced' : '') +
                    ' ' +
                    (s.line.includes(m) ? 'won' : '')
                  }
                >
                  {v ? (
                    <b>{v}</b>
                  ) : (
                    s.board
                      .slice(m * 9, m * 9 + 9)
                      .map((a, j) => cell(a, m * 9 + j))
                  )}
                </div>
              ))
            : s.board.map(cell)}
          {s.line.length > 0 && (
            <svg className="ax-stroke" aria-hidden="true" viewBox="0 0 100 100">
              <line
                x1={center(start)[0]}
                y1={center(start)[1]}
                x2={center(last)[0]}
                y2={center(last)[1]}
                pathLength="1"
              />
            </svg>
          )}
        </div>
      </div>
      {power && (
        <div className="ax-power">
          {['place', 'block', 'swap'].map((a) => (
            <button
              key={a}
              disabled={a !== 'place' && !canUse}
              aria-pressed={action === a}
              onClick={() => {
                setAction(a);
                setFrom(null);
              }}
            >
              {a}
            </button>
          ))}
          {action === 'swap' && (
            <small>Pick {from === null ? s.turn : other(s.turn)}</small>
          )}
        </div>
      )}
    </>
  );
}
