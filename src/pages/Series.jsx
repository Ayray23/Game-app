import {storageKey} from '../lib/playerApi';
import Difficulty from './Difficulty';
import { read, save, record } from '../lib/arenaRecords';
import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import Board, { Clock } from './ArenaBoard';
import { fresh, play, modes, other } from '../lib/arena.mjs';
import { levels, advise, review, describe } from '../lib/strategy';
import { sounds } from '../lib/audio';

export function Replay({ game }) {
  const [step, setStep] = useState(0);
  const notes = React.useMemo(() => review(game.frames), [game]);
  return (
    <>
      <strong>
        {game.names.join(' vs ')} · {modes[game.frames[0].mode][0]}
      </strong>
      <Board s={game.frames[step]} />
      <label>
        Move {step} / {game.frames.length - 1}{' '}
        <input
          type="range"
          min="0"
          max={game.frames.length - 1}
          value={step}
          onChange={(e) => setStep(Number(e.target.value))}
        />
      </label>
      <div className="ax-row">
        <button disabled={!step} onClick={() => setStep(step - 1)}>
          Previous
        </button>
        <button
          disabled={step === game.frames.length - 1}
          onClick={() => setStep(step + 1)}
        >
          Next
        </button>
      </div>
      <b>Match review</b>
      {notes.length ? (
        notes.map((t) => <small key={t}>{t}</small>)
      ) : (
        <small>No missed one-move wins found.</small>
      )}
    </>
  );
}
function initialScore(key) {
  try {
    return read(key,null) || { X: 0, O: 0, draws: 0 };
  } catch {
    return { X: 0, O: 0, draws: 0 };
  }
}
export default function Series({ kind, mode, contestants = [] }) {
  const cup = kind === 'cup',
    survival = kind === 'survival',
    solo = kind === 'solo' || survival;
  const key =
    (solo ? 'ticTacToeSoloScore' : 'ticTacToeScore') +
    (mode === 'classic' ? '' : mode);
  const [players, setPlayers] = useState(contestants),
    [advanced, setAdvanced] = useState([]);
  const [score, setScore] = useState(() =>
    cup || survival ? { X: 0, O: 0, draws: 0 } : initialScore(key),
  );
  const draft = !cup && !survival && mode!=='blitz' ? storageKey('round:'+key) : null;
  const [frames, setFrames] = useState(() => {
    if(draft)try{
      const saved=JSON.parse(localStorage.getItem(draft));
      if(Array.isArray(saved)&&saved.at(-1)?.mode===mode&&!saved.at(-1).result)return saved;
    }catch{ /* Start fresh if this browser cannot restore the board. */ }
    return [fresh(mode)]
  }),
    [round, setRound] = useState(1);
  const [level, setLevel] = useState(() => read('level', 3)),
    [style, setStyle] = useState(() => read('style', 'Balanced'));
  const [hint, setHint] = useState(null),
    [paused, pause] = useState(false);
  const [deadline, setDeadline] = useState(() => Date.now() + 5000);
  const [training, setTraining] = useState(false);
  const dialog = useRef(null);
  const stage = useRef(null);
  const s = frames.at(-1),
    end = s.result,
    computer = solo && s.turn === 'O',
    lost = survival && end === 'O';
  const effective = survival
    ? Math.min(4, score.X)
    : level === 5
      ? Math.min(4, Math.max(0, 2 + score.X - score.O))
      : level;
  const names = cup
    ? players.slice(0, 2)
    : solo
      ? [read('avatar', '🦊') + ' You', 'Computer']
      : ['Player X', 'Player O'];
  const final =
    cup && players.length === 2 && !advanced.length && end && end !== 'draw';
  const champ = final ? names[end === 'X' ? 0 : 1] : null;
  const details = () => {
    if (mode === 'blitz' && !end) return;
    pause(true);
    dialog.current.showModal();
  };
  function saveDraft(list){
    if(!draft)return;
    try{
      if(!list||list.at(-1).result)localStorage.removeItem(draft);
      else localStorage.setItem(draft,JSON.stringify(list.map((f,i)=>i===list.length-1?f:{...f,seen:undefined})));
    }catch{ /* Saves remain optional for private browsers. */ }
  }
  function commit(next) {
    if (!next || end || paused) return;
    const list = [...frames, next];
    saveDraft(list);
    setFrames(list);
    setHint(null);
    setDeadline(Date.now() + 5000);
    if (read('sound', true))
      sounds[
        next.result ? (next.result === 'draw' ? 'draw' : 'win') : 'move'
      ]();
    if (read('vibrate', false)) navigator.vibrate?.(next.result ? 90 : 18);
    if (!next.result) return;
    const k = next.result === 'draw' ? 'draws' : next.result;
    const total = { ...score, [k]: score[k] + 1 };
    setScore(total);
    if (!cup && !survival)
      try {
        save(key,total);
      } catch {
        /* session only */
      }
    if (survival) save('survival', Math.max(total.X, read('survival', 0)));
    record(list, names, 'X', kind);
  }
  function nextRound() {
    if (cup && end && end !== 'draw') {
      const winners = [...advanced, names[end === 'X' ? 0 : 1]];
      if (players.length === 2) {
        setPlayers(winners);
        setAdvanced([]);
      } else {
        setPlayers(players.slice(2));
        setAdvanced(winners);
      }
      setScore({ X: 0, O: 0, draws: 0 });
    }
    saveDraft(null);
    setFrames([fresh(mode)]);
    setRound((n) => n + 1);
    setHint(null);
    setDeadline(Date.now() + 5000);
  }
  function choose(...args) {
    if (mode === 'blitz' && Date.now() >= deadline)
      return commit({ ...s, result: other(s.turn) });
    commit(play(s, ...args));
  }
  const actions = useRef();
  useEffect(() => {
    actions.current = { nextRound, choose };
  });
  useEffect(() => {
    if (paused || lost || champ) return;
    if (end) {
      const timer = setTimeout(() => actions.current.nextRound(), 3000);
      return () => clearTimeout(timer);
    }
    if (computer) {
      const timer = setTimeout(() => {
        const choice = advise(s, effective, style);
        if (choice) actions.current.choose(...choice);
      }, 380);
      return () => clearTimeout(timer);
    }
  }, [s, end, computer, effective, style, paused, lost, champ]);
  const label = champ
    ? champ + ' wins the cup!'
    : lost
      ? 'Run over · ' + score.X + ' wins'
      : end === 'draw'
        ? 'Draw'
        : end
          ? names[end === 'X' ? 0 : 1] + ' won'
          : computer
            ? 'Computer is thinking…'
            : solo
              ? 'Your move'
              : names[s.turn === 'X' ? 0 : 1] + ' to move';
  return (
    <main className="ax-shell" ref={stage}>
      <section className="ax-panel">
        <div className="ax-row">
          <Link to="/tictactoe">← Modes</Link>
          <strong>{modes[mode][0]}</strong>
          {document.fullscreenEnabled && (
            <button
              aria-label="Toggle fullscreen"
              onClick={() =>
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : stage.current.requestFullscreen().catch(() => {})
              }
            >
              ⛶
            </button>
          )}
          <small>Round {round}</small>
        </div>
        <div className="ax-score">
          <span>{names[0]} · X</span>
          <strong>
            {score.X} – {score.O}
          </strong>
          <span>O · {names[1]}</span>
        </div>
        <div className="ax-row">
          <small>
            {cup
              ? 'Cup · ' + (players.length + advanced.length) + ' left'
              : solo
                ? levels[effective] + ' · ' + style
                : 'Same device'}
          </small>
          <small>Draws {score.draws}</small>
        </div>
        <div className="ax-row">
          <b role="status">{label}</b>
          {end ? (
            !lost && !champ && <small>Next round in 3s</small>
          ) : mode === 'blitz' ? (
            <Clock
              end={deadline}
              onExpire={() => commit({ ...s, result: other(s.turn) })}
            />
          ) : (
            <small>{s.turn} to play</small>
          )}
        </div>
        <Board
          key={round + '-' + s.moves}
          s={s}
          disabled={!!end || computer || paused}
          move={choose}
          hint={hint?.[0]}
        />
        {hint && <small>Try {describe(hint)}</small>}
        {training && !end && !computer && (
          <small>
            Training ·{' '}
            {s.moves === 0
              ? 'Start near the centre.'
              : s.mode === 'ultimate'
                ? 'Check which board your move will send your opponent to.'
                : s.mode === 'vanishing'
                  ? 'The dashed mark disappears on its owner’s fourth move.'
                  : 'Check for an immediate win or a threat. Tap Hint to highlight a move.'}
          </small>
        )}
        <div className="ax-row">
          {end && <button onClick={details}>Review</button>}
          {!end && !cup && !survival && mode !== 'blitz' && (
            <button disabled={computer} onClick={() => setHint(advise(s))}>
              Hint
            </button>
          )}
          {!end && mode !== 'blitz' && (
            <button onClick={details}>{cup ? 'Bracket' : 'Options'}</button>
          )}
          {champ || lost ? (
            <Link to="/tictactoe">Finish</Link>
          ) : end ? (
            <button className="ax-primary" onClick={nextRound}>
              Play now
            </button>
          ) : (
            !cup &&
            !survival && (
              <button
                onClick={() => {
                  if (!s.moves || confirm('Restart this round?')) nextRound();
                }}
              >
                Restart round
              </button>
            )
          )}
          {!cup && !survival && (
            <button
              onClick={() => {
                if (confirm('Reset scores and draws?')) {
                  setScore({ X: 0, O: 0, draws: 0 });
                  try {
                    save(key,{X:0,O:0,draws:0});
                  } catch {
                    /* optional */
                  }
                }
              }}
            >
              Reset scores
            </button>
          )}
        </div>
        <dialog className="ax-dialog" ref={dialog} onClose={() => pause(false)}>
          <div>
            <button onClick={() => dialog.current.close()}>Back to game</button>
            {paused && end ? (
              <Replay game={{ frames, names }} />
            ) : (
              <>
                <strong>{modes[mode][0]}</strong>
                <small>{modes[mode][1]}</small>
                {cup && (
                  <>
                    <b>Current bracket</b>
                    {players.map((n, i) =>
                      i % 2 ? null : (
                        <span key={i}>
                          {n} vs {players[i + 1]}
                        </span>
                      ),
                    )}
                    <small>
                      Advanced · {advanced.join(', ') || 'None yet'}
                    </small>
                  </>
                )}
                {solo && !survival && (
                  <>
                    <Difficulty level={level} setLevel={setLevel} />
                    <label>
                      Personality{' '}
                      <select
                        value={style}
                        onChange={(e) => {
                          setStyle(e.target.value);
                          save('style', e.target.value);
                        }}
                      >
                        {['Balanced', 'Attacker', 'Defender'].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
                {!cup && !survival && (
                  <label>
                    <input
                      type="checkbox"
                      checked={training}
                      onChange={(e) => setTraining(e.target.checked)}
                    />{' '}
                    Training tips
                  </label>
                )}
              </>
            )}
          </div>
        </dialog>
      </section>
    </main>
  );
}
