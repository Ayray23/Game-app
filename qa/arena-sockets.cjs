const { io } = require('socket.io-client'),
  assert = require('node:assert/strict');
function next(s, event, test = () => true) {
  return new Promise((ok, no) => {
    const t = setTimeout(() => no(Error(event + ' late')), 8500);
    s.on(event, function f(x) {
      if (test(x)) {
        clearTimeout(t);
        s.off(event, f);
        ok(x);
      }
    });
  });
}
async function run(variant) {
  const [a, b, c] = Array.from({ length: 3 }, () =>
    io('http://localhost:5000', {
      forceNew: true,
      auth: { recoverSeat: true },
    }),
  );
  const roomId = require('node:crypto')
      .randomBytes(4)
      .toString('hex')
      .toUpperCase(),
    room = { roomId, game: 'ttt' };
  try {
    let seat;
    a.on('seatKey', (key) => (seat = key));
    a.emit('createRoom', { ...room, variant, name: 'A' });
    await next(a, 'roomCreated');
    c.emit('watch-room', room);
    await next(c, 'errorMessage');
    b.emit('joinRoom', { ...room, name: 'B' });
    const start = await next(a, 'game-state', (s) => s.status === 'playing');
    assert.equal(start.arena.mode, variant);
    if (variant === 'blitz') {
      const result = await next(
        a,
        'game-state',
        (s) => s.status === 'finished',
      );
      assert.equal(result.winner, 1);
      return;
    }
    const move = async (p, index, extras = {}) => {
      p.emit('make-move', { ...room, index, ...extras });
      return next(a, 'game-state', (s) => s.board[index]);
    };
    await move(a, 1);
    if (variant === 'ultimate') {
      b.emit('make-move', { ...room, index: 3 });
      assert.equal((await move(b, 10)).board[3], null);
    }
    if (variant === 'power') {
      assert.equal((await move(b, 4, { action: 'block' })).board[4], '#');
    }
    if (variant === 'infinity')
      assert.equal((await move(b, 80)).board.length, 81);
    if (variant === 'vanishing') {
      for (const [p, i] of [
        [b, 0],
        [a, 3],
        [b, 2],
        [a, 5],
        [b, 7],
        [a, 8],
      ])
        await move(p, i);
      a.auth.seat = seat;
      const resume = next(a, 'game-state', (s) => s.arena.moves === 7);
      a.io.engine.close();
      assert.equal((await resume).board[1], null);
    }
  } finally {
    for (const p of [a, b, c]) p.disconnect();
  }
}
Promise.all(
  ['classic', 'vanishing', 'ultimate', 'blitz', 'power', 'infinity'].map(run),
).then(() =>
  console.log(
    'six simultaneous matches, spectator refusal, timeout, reconnect pass',
  ),
);
