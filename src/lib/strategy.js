import { play, legal, other } from './arena.mjs';
import { computerMove } from './xo';
export const levels = [
  'Beginner',
  'Amateur',
  'Professional',
  'Expert',
  'Legendary',
  'Adaptive',
];
function choices(s) {
  const moves = [];
  s.board.forEach((v, i) => {
    if (legal(s, i)) moves.push([i]);
    if (s.mode === 'power' && !s.used[s.turn] && v === other(s.turn))
      s.board.forEach((a, j) => {
        if (a === s.turn) moves.push([i, 'swap', j]);
      });
  });
  return moves;
}
export function advise(s, level = 4, style = 'Balanced') {
  const opts = choices(s),
    pick = () => opts[Math.floor(Math.random() * opts.length)];
  if (!opts.length) return null;
  if (Math.random() < [0.88, 0.55, 0.23, 0.06, 0][level]) return pick();
  if (!s.moves && ['classic', 'blitz'].includes(s.mode))
    return [style === 'Attacker' ? 0 : 4];
  if (['classic', 'blitz'].includes(s.mode) && level >= 3) {
    const b =
      s.turn === 'O' ? s.board : s.board.map((v) => (v ? other(v) : null));
    return [computerMove(b, 'expert', style)];
  }
  let max = -Infinity,
    best;
  const foe = other(s.turn);
  for (const m of opts) {
    const [i] = m,
      n = play(s, ...m);
    if (n.result === s.turn) return m;
    let value = Math.random() * 0.3;
    if (n.result === foe) value -= 500;
    const rival = play({ ...s, turn: foe }, i);
    if (rival?.result === foe) value += 100;
    if (s.mode === 'ultimate' && n.won[Math.floor(i / 9)] === s.turn)
      value += 25;
    const size = s.mode === 'infinity' ? 9 : 3;
    if (i % (size * size) === (size * size - 1) / 2) value += 2;
    for (const d of [1, size, size + 1, size - 1])
      for (const sign of [-1, 1]) {
        for (let j = 1; j < (size === 9 ? 5 : 3); j++) {
          const k = i + d * j * sign;
          if (
            Math.abs((k % size) - (i % size)) > j ||
            !s.board[k] ||
            s.board[k] === '#'
          )
            break;
          value +=
            s.board[k] === s.turn
              ? style === 'Attacker'
                ? 3
                : 1
              : style === 'Defender'
                ? 3
                : 1;
        }
      }
    if (
      level >= 3 &&
      s.board.length === 9 &&
      choices(n).some((a) => play(n, ...a)?.result === foe)
    )
      value -= 150;
    if (value > max) {
      max = value;
      best = m;
    }
  }
  return best;
}
export function review(frames) {
  const notes = [];
  for (let j = 0; j < frames.length - 1; j++) {
    const s = frames[j],
      n = frames[j + 1];
    if (n.result === s.turn || s.result) continue;
    const win = choices(s).find((a) => play(s, ...a)?.result === s.turn);
    if (win)
      notes.push(
        'Move ' +
          (j + 1) +
          ' · ' +
          s.turn +
          ' could win with ' +
          describe(win) +
          '.',
      );
    else if (
      !n.result &&
      choices(n).some((a) => play(n, ...a)?.result === n.turn)
    )
      notes.push(
        'Move ' + (j + 1) + ' left an immediate win for ' + n.turn + '.',
      );
  }
  return notes;
}
export const describe = ([i, a, from]) =>
  a === 'swap' ? 'swap ' + (from + 1) + ' and ' + (i + 1) : 'square ' + (i + 1);
