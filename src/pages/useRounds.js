import { useCallback, useEffect, useState } from 'react';
import { winningLine } from '../lib/xo';

const emptyBoard = () => Array(9).fill(null);
const emptyScore = () => ({ X: 0, O: 0, draws: 0 });
function readScore(keyName) {
  const score = emptyScore();
  try {
    const stored = JSON.parse(localStorage.getItem(keyName));
    for (const key of Object.keys(score)) {
      if (Number.isSafeInteger(stored?.[key]) && stored[key] >= 0) score[key] = stored[key];
    }
  } catch { /* Keep the game playable when storage is unavailable. */ }
  return score;
}

export function useRounds(keyName, paused = false) {
  const [board, setBoard] = useState(emptyBoard);
  const [score, setScore] = useState(() => readScore(keyName));
  const [round, setRound] = useState(1);
  const line = winningLine(board);
  const winner = line && board[line[0]];
  const finished = Boolean(winner) || board.every(Boolean);

  const move = useCallback((index, mark) => {
    if (finished || paused || board[index]) return;
    const next = board.map((cell, i) => i === index ? mark : cell);
    setBoard(next);
    const result = winningLine(next) ? mark : next.every(Boolean) ? 'draws' : null;
    if (result) setScore(prev => ({ ...prev, [result]: prev[result] + 1 }));
    return result;
  }, [board, finished, paused]);

  const newRound = useCallback(() => {
    setBoard(emptyBoard());
    setRound(n => n + 1);
  }, []);

  useEffect(() => {
    if (!finished || paused) return;
    const timer = setTimeout(newRound, 3000);
    return () => clearTimeout(timer);
  }, [finished, paused, newRound]);

  useEffect(() => {
    try { localStorage.setItem(keyName, JSON.stringify(score)); }
    catch { /* Scores still work for this visit. */ }
  }, [keyName, score]);

  return { board, score, round, line, winner, finished, move, newRound,
    resetScore: () => setScore(emptyScore()) };
}
