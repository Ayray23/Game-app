import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { winningLine } from '../lib/xo';
import { sounds } from '../lib/audio';
import './xo.css';
import './localArena.css';

const emptyBoard = () => Array(9).fill(null);
const emptyScore = () => ({ X: 0, O: 0, draws: 0 });
function readScore() {
  const score = emptyScore();
  try {
    const stored = JSON.parse(localStorage.getItem('ticTacToeScore'));
    for (const key of Object.keys(score)) {
      if (Number.isSafeInteger(stored?.[key]) && stored[key] >= 0) score[key] = stored[key];
    }
  } catch { /* Keep the game playable when storage is unavailable. */ }
  return score;
}

export default function TictactoeLocal() {
  const [board, setBoard] = useState(emptyBoard);
  const [score, setScore] = useState(readScore);
  const [round, setRound] = useState(1);
  const [confirm, setConfirm] = useState(null);
  const moves = board.filter(Boolean).length;
  const turn = moves % 2 === 0 ? 'X' : 'O';
  const line = winningLine(board);
  const winner = line && board[line[0]];
  const finished = Boolean(winner) || moves === 9;

  useEffect(() => {
    try { localStorage.setItem('ticTacToeScore', JSON.stringify(score)); }
    catch { /* Scores still work for this visit. */ }
  }, [score]);

  function play(index) {
    if (confirm || finished || board[index]) return;
    const next = board.map((mark, i) => i === index ? turn : mark);
    setBoard(next);
    const result = winningLine(next) ? turn : next.every(Boolean) ? 'draws' : null;
    if (result) {
      setScore(previous => ({ ...previous, [result]: previous[result] + 1 }));
      if (result === 'draws') sounds.draw(); else sounds.win();
    } else sounds.move();
  }
  function newRound() {
    setRound(n => n + 1);
    setBoard(emptyBoard());
    setConfirm(null);
  }
  return <main className="game-shell xo arena"><section className="xo-panel">
    <Link className="back-link" to="/tictactoe">← Game modes</Link>
    <h1>X and O</h1>
    <p className="arena-intro">Two players, one device. Tap an empty square to play.</p>
    <div className="arena-scores" aria-label="Local scoreboard">
      {[['X','Player X'],['draws','Draws'],['O','Player O']].map(([key,label]) =>
        <div key={key} data-mark={key}><span>{label}</span><strong>{score[key]}</strong></div>)}
    </div>
    <div className="xo-status"><strong role="status">{winner ? 'Player '+winner+' wins!' : finished ? 'It’s a draw' : 'Player '+turn+'’s turn'}</strong><span>Round {round}</span></div>
    <div className="xo-board" role="group" aria-label="Local X and O board">
      {board.map((mark,i) => <button key={i} type="button" className={[mark, line?.includes(i) && 'won'].filter(Boolean).join(' ')}
        aria-label={`Row ${Math.floor(i/3)+1}, column ${i%3+1}: ${mark || 'empty'}`}
        disabled={Boolean(mark) || finished || Boolean(confirm)} onClick={() => play(i)}>{mark}</button>)}
    </div>
    {confirm ? <div className="arena-confirm">
      <p role="status">{confirm === 'round' ? 'Start over and clear this board?' : 'Reset both players’ scores and draws?'}</p>
      <div className="xo-controls"><button className="secondary-btn" onClick={() => setConfirm(null)}>Cancel</button>
        <button className="primary-btn" onClick={() => {
          if (confirm === 'round') newRound(); else {setScore(emptyScore());setConfirm(null);}
        }}>Confirm reset</button></div>
    </div> : <div className="xo-controls">
      <button className="primary-btn" disabled={!moves} onClick={() => finished ? newRound() : setConfirm('round')}>{finished ? 'Play again' : 'Restart round'}</button>
      <button className="secondary-btn" disabled={!Object.values(score).some(Boolean)} onClick={() => setConfirm('scores')}>Reset scores</button>
    </div>}
  </section></main>;
}
