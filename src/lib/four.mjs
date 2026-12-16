const order = [3, 2, 4, 1, 5, 0, 6];
const lines = [];
for (let i = 0; i < 42; i++)
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
    [1, 1],
    [-1, 1],
  ]) {
    const x = (i % 7) + 3 * dx,
      y = Math.floor(i / 7) + 3 * dy;
    if (x >= 0 && x < 7 && y < 6)
      lines.push([0, 1, 2, 3].map((k) => i + k * (dx + 7 * dy)));
  }
export function winning(board) {
  return (
    lines.find(
      (line) =>
        board[line[0]] != null &&
        line.every((i) => board[i] === board[line[0]]),
    ) || []
  );
}
export function drop(board, col, side) {
  if (!Number.isInteger(col) || col < 0 || col > 6 || board[col] !== null)
    return null;
  let i = 35 + col;
  while (board[i] !== null) i -= 7;
  const next = board.slice();
  next[i] = side;
  return { board: next, last: i };
}
export function start(round = 1, scores = [0, 0]) {
  return {
    board: Array(42).fill(null),
    currentTurn: (round - 1) % 2,
    round,
    scores,
    status: "playing",
    winner: null,
    draw: false,
  };
}
export function play(game, col) {
  if (game.status !== "playing") return game;
  const side = game.currentTurn,
    move = drop(game.board, col, side);
  if (!move) return game;
  const win = winning(move.board).length > 0,
    draw = !win && !move.board.includes(null);
  return {
    ...game,
    ...move,
    currentTurn: 1 - side,
    status: win || draw ? "finished" : "playing",
    winner: win ? side : null,
    draw,
    scores: game.scores.map((v, i) => v + Number(win && side === i)),
  };
}
function evaluate(board) {
  let score = 0;
  for (const line of lines) {
    let a = 0,
      b = 0;
    for (const i of line) {
      if (board[i] === 1) a++;
      if (board[i] === 0) b++;
    }
    if (!b) score += [0, 1, 9, 60][a];
    if (!a) score -= [0, 1, 9, 60][b];
  }
  return score;
}
function search(board, side, depth, alpha, beta) {
  if (winning(board).length) return (side === 0 ? 1 : -1) * (10000 + depth);
  if (!board.includes(null)) return 0;
  if (!depth) return evaluate(board);
  let best = side ? -Infinity : Infinity;
  for (const col of order) {
    const next = drop(board, col, side);
    if (!next) continue;
    const value = search(next.board, 1 - side, depth - 1, alpha, beta);
    if (side) {
      best = Math.max(best, value);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, value);
      beta = Math.min(beta, best);
    }
    if (alpha >= beta) break;
  }
  return best;
}
export function choose(board, level) {
  const legal = order.filter((c) => board[c] === null);
  if (level === "Easy") return legal[Math.floor(Math.random() * legal.length)];
  let score = -Infinity,
    pick;
  for (const col of legal) {
    const value = search(
      drop(board, col, 1).board,
      0,
      level === "Expert" ? 5 : 2,
      score,
      Infinity,
    );
    if (value > score) {
      pick = col;
      score = value;
    }
  }
  return pick;
}
