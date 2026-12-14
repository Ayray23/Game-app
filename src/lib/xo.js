const lines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
export function winningLine(board) {
  return lines.find(
    ([a, b, c]) => board[a] && board[a] === board[b] && board[b] === board[c],
  );
}
const order = [4, 0, 2, 6, 8, 1, 3, 5, 7];
function withMove(board, index, mark) {
  const next = [...board];
  next[index] = mark;
  return next;
}
function score(board, mark, depth) {
  const line = winningLine(board);
  if (line) return board[line[0]] === 'O' ? 10 - depth : depth - 10;
  const moves = order.filter((i) => !board[i]);
  if (!moves.length) return 0;
  const values = moves.map((i) =>
    score(withMove(board, i, mark), mark === 'O' ? 'X' : 'O', depth + 1),
  );
  return mark === 'O' ? Math.max(...values) : Math.min(...values);
}
export function computerMove(board, difficulty, personality) {
  const moves = order.filter((i) => !board[i]);
  if (!moves.length || winningLine(board)) return null;
  if (difficulty === 'casual')
    return moves[Math.floor(Math.random() * moves.length)];
  // Prefer different openings only among moves with the same minimax score.
  if (personality === 'Attacker')
    moves.sort(
      (a, b) => Number(b !== 4 && b % 2 === 0) - Number(a !== 4 && a % 2 === 0),
    );
  if (personality === 'Defender') moves.sort((a, b) => (b % 2) - (a % 2));
  let best = -Infinity,
    choice = moves[0];
  for (const i of moves) {
    const value = score(withMove(board, i, 'O'), 'X', 0);
    if (value > best) {
      best = value;
      choice = i;
    }
  }
  return choice;
}
