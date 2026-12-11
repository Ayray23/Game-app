import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { computerMove, winningLine } from '../lib/xo';
import './xo.css';

const emptyBoard = () => Array(9).fill(null);

function Solo() {
  const [board, setBoard] = useState(emptyBoard);
  const [difficulty, setDifficulty] = useState('expert');
  const [round, setRound] = useState(1);
  const line = winningLine(board);
  const winner = line && board[line[0]];
  const finished = Boolean(line) || board.every(Boolean);
  const thinking = !finished && board.filter(m => m === 'X').length > board.filter(m => m === 'O').length;
  useEffect(() => {
    if (!thinking) return;
    const timer = setTimeout(() => {
      const i = computerMove(board, difficulty);
      if (i !== null) setBoard(board.map((v,j) => j === i ? 'O' : v));
    }, 320);
    return () => clearTimeout(timer);
  }, [board, difficulty, thinking]);
  function reset() {
    setBoard(emptyBoard());
    setRound(n => n+1);
  }
  const status = winner === 'X' ? 'You win!' : winner === 'O' ? 'Computer wins' : finished ? 'Draw game' : thinking ? 'Computer is thinking…' : 'Your move';
  return <main className="game-shell xo"><section className="xo-panel">
    <Link className="back-link" to="/tictactoe">← Game modes</Link>
    <h1>X and O</h1>
    <div className="xo-players"><span><b>X</b> You</span><span><b>O</b> Computer</span></div>
    <div className="xo-status"><strong role="status">{status}</strong><span>Round {round}</span></div>
    <div className="xo-board" role="group" aria-label="X and O board">{board.map((mark,i) =>
      <button key={i} aria-label={`Row ${1+Math.floor(i/3)}, column ${1+i%3}: ${mark || 'empty'}`}
        className={`${mark || ''} ${line?.includes(i) ? 'won' : ''}`} disabled={Boolean(mark) || finished || thinking}
        onClick={() => setBoard(board.map((v,j) => j === i ? 'X' : v))}>{mark}</button>)}</div>
    <div className="xo-controls"><label>Difficulty <select value={difficulty} onChange={e => {setDifficulty(e.target.value);reset();}}>
      <option value="casual">Casual</option><option value="expert">Expert</option></select></label>
      <button className="primary-btn" onClick={reset}>New round</button></div>
  </section></main>;
}
export default function Tictactoe() {
  const [params] = useSearchParams();
  if (params.get('mode') === 'solo') return <Solo />;
  return <main className="game-shell xo"><section className="xo-panel">
    <Link className="back-link" to="/">← Back to hub</Link>
    <h1>X and O</h1><p>Get three in a row across, down, or diagonally.</p>
    <nav aria-label="Game modes" className="xo-modes">{[
      ['?mode=solo','Play the computer','Choose casual or expert difficulty.'],
      ['/tictactoelocal','Play on one device','Take turns with someone beside you.'],
      ['/tictactoeonline','Play online','Create a room or enter a friend’s code.'],
    ].map(([path,title,description]) => <Link key={path} to={path}><span><strong>{title}</strong><small>{description}</small></span><span aria-hidden="true">→</span></Link>)}</nav>
  </section></main>;
}
