export function read(k, fallback) {
  try {
    return JSON.parse(localStorage.getItem('xo:' + k)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function save(k, x) {
  try {
    localStorage.setItem('xo:' + k, JSON.stringify(x));
  } catch {
    /* Storage is optional. */
  }
}
export function record(frames, names, who, kind) {
  const last = frames.at(-1);
  if (!last?.result) return;
  const won = last.result === who;
  const stats = read('stats', { wins: 0, best: 0, streak: 0, games: 0 });
  stats.games++;
  stats.streak = won ? stats.streak + 1 : 0;
  if (won) stats.wins++;
  stats.best = Math.max(stats.best, stats.streak);
  save('stats', stats);
  save(
    'history',
    [{ frames, names, kind, at: Date.now() }, ...read('history', [])].slice(
      0,
      15,
    ),
  );
}
