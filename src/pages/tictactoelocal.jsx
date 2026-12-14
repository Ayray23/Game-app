import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRounds } from './useRounds';
import { sounds } from '../lib/audio';
import './xo.css';
import './localArena.css';

export default function TictactoeLocal() {
  const [confirm, setConfirm] = useState(null);
  const { board, score, round, line, winner, finished, move, newRound, resetScore } =
    useRounds('ticTacToeScore', Boolean(confirm));
  const moves = board.filter(Boolean).length;
  const turn = moves % 2 === 0 ? 'X' : 'O';
  function play(index) {
    const result = move(index, turn);
    if (result === 'draws') sounds.draw();
    else if (result) sounds.win();
    else sounds.move();
  }
  return <main className="game-shell xo arena"><section className="xo-panel">
    <Link className="back-link" to="/tictactoe">← Game modes</Link>
    <h1>X and O</h1>
    <p className="arena-intro">Two players, one device. Tap an empty square to play.</p>
    <div className="arena-scores" aria-label="Local scoreboard">
      {[['X','Player X'],['draws','Draws'],['O','Player O']].map(([key,label]) =>
        <div key={key} data-mark={key}><span>{label}</span><strong>{score[key]}</strong></div>)}
    </div>
    <div className="xo-status"><strong role="status">{winner ? 'Player '+winner+' wins!' : finished ? 'It’s a draw' : 'Player '+turn+'’s turn'}</strong><span>{finished ? 'Next round in 3s' : 'Round '+round}</span></div>
    <div className="xo-board" role="group" aria-label="Local X and O board">
      {board.map((mark,i) => <button key={i} type="button" className={[mark, line?.includes(i) && 'won'].filter(Boolean).join(' ')}
        aria-label={`Row ${Math.floor(i/3)+1}, column ${i%3+1}: ${mark || 'empty'}`}
        disabled={Boolean(mark) || finished || Boolean(confirm)} onClick={() => play(i)}>{mark}</button>)}
    </div>
    {confirm ? <div className="arena-confirm">
      <p role="status">{confirm === 'round' ? 'Start over and clear this board?' : 'Reset both players’ scores and draws?'}</p>
      <div className="xo-controls"><button className="secondary-btn" onClick={() => setConfirm(null)}>Cancel</button>
        <button className="primary-btn" onClick={() => {
          if (confirm === 'round') newRound(); else resetScore();
          setConfirm(null);
        }}>Confirm reset</button></div>
    </div> : <div className="xo-controls">
      <button className="primary-btn" disabled={!moves} onClick={() => finished ? newRound() : setConfirm('round')}>{finished ? 'Play now' : 'Restart round'}</button>
      <button className="secondary-btn" disabled={!Object.values(score).some(Boolean)} onClick={() => setConfirm('scores')}>Reset scores</button>
    </div>}
  </section></main>;
}
