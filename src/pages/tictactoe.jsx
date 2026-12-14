import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { computerMove } from '../lib/xo';
import './xo.css';

import { useRounds } from './useRounds';

function Solo() {
  const { board, score, round, line, winner, finished, move, newRound, resetScore } =
    useRounds('ticTacToeSoloScore');
  const [difficulty, setDifficulty] = useState('expert');
  const thinking = !finished && board.filter(m => m === 'X').length > board.filter(m => m === 'O').length;
  useEffect(() => {
    if (!thinking) return;
    const timer = setTimeout(() => {
      const i = computerMove(board, difficulty);
      if (i !== null) move(i, 'O');
    }, 320);
    return () => clearTimeout(timer);
  }, [board, difficulty, thinking, move]);
  const status = winner === 'X' ? 'You win!' : winner === 'O' ? 'Computer wins' : finished ? 'Draw game' : thinking ? 'Computer is thinking…' : 'Your move';
  return <main className="game-shell xo"><section className="xo-panel">
    <Link className="back-link" to="/tictactoe">← Game modes</Link>
    <h1>X and O</h1>
    <div className="xo-players"><span><b>X</b> You</span><strong aria-label="Score">{score.X} – {score.O}</strong><span>Computer <b>O</b></span></div>
    <div className="xo-status"><strong role="status">{status}</strong><span>{finished ? 'Next round in 3s' : 'Round '+round}</span></div>
    <div className="xo-board" role="group" aria-label="X and O board">{board.map((mark,i) =>
      <button key={i} aria-label={`Row ${1+Math.floor(i/3)}, column ${1+i%3}: ${mark || 'empty'}`}
        className={`${mark || ''} ${line?.includes(i) ? 'won' : ''}`} disabled={Boolean(mark) || finished || thinking}
        onClick={() => move(i, 'X')}>{mark}</button>)}</div>
    <div className="xo-tally"><span>Draws {score.draws}</span>
      <button className="back-link" disabled={!Object.values(score).some(Boolean)} onClick={() => {
        if (window.confirm('Reset your scores and draws?')) resetScore();
      }}>Reset scores</button></div>
    <div className="xo-controls"><label>Difficulty <select value={difficulty} onChange={e => {setDifficulty(e.target.value);newRound();}}>
      <option value="casual">Casual</option><option value="expert">Expert</option></select></label>
      <button className="primary-btn" onClick={newRound}>{finished ? "Play now" : "New round"}</button></div>
  </section></main>;
}
export default function Tictactoe() {
  const [params] = useSearchParams();
  if (params.get('mode') === 'solo') return <Solo />;
  const modes = [
    ['/tictactoeonline','Online','Create a room, invite a friend or join with a code.','M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M9 17a5 5 0 0 1 6 0M12 20h.1'],
    ['/tictactoelocal','Offline · Two players','Take turns on the same device.','M7 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM1 21v-2a6 5 0 0 1 12 0v2M16 5a4 4 0 0 1 0 7M17 15q6 0 6 6'],
    ['?mode=solo','Play the computer','Play solo on Casual or Expert.','M12 3v4M5 7h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V9q0-2 2-2ZM8 12v2M16 12v2M1 13h2M21 13h2'],
  ];
  return <main className="game-shell xo xo-picker"><section className="xo-panel">
    <Link className="back-link" to="/">← Back to hub</Link>
    <h1>X and O</h1><p>Choose how you want to play.</p>
    <nav aria-label="Game modes" className="xo-modes">
      {modes.map(([path,title,description,icon]) => <Link key={path} to={path}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d={icon}/></svg>
        <span><strong>{title}</strong><small>{description}</small></span>
        <span aria-hidden="true">→</span>
      </Link>)}
    </nav>
  </section></main>;
}
