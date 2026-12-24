import test from 'node:test';
import assert from 'node:assert/strict';
import { drop, winning, play as playFour, start as startFour } from '../src/lib/four.mjs';
import { fresh, legal, play as playArena } from '../src/lib/arena.mjs';

test('Connect Four drops into the lowest available slot and alternates turns', () => {
  const first = drop(Array(42).fill(null), 3, 0);
  assert.ok(first);
  assert.equal(first.board[38], 0);
  const second = drop(first.board, 3, 1);
  assert.equal(second.board[31], 1);
});

test('Connect Four detects a horizontal win', () => {
  const board = Array(42).fill(null);
  [35, 36, 37, 38].forEach((index) => { board[index] = 0; });
  assert.equal(winning(board).length, 4);
});

test('Connect Four round result and score are updated from the winning move', () => {
  let game = startFour();
  for (const column of [0, 0, 1, 1, 2, 2]) game = playFour(game, column);
  game = playFour(game, 3);
  assert.equal(game.status, 'finished');
  assert.equal(game.winner, 0);
  assert.deepEqual(game.scores, [1, 0]);
});

test('Tic-Tac-Toe accepts legal moves and rejects occupied squares', () => {
  const game = fresh('classic');
  assert.equal(legal(game, 0), true);
  const next = playArena(game, 0);
  assert.equal(next.board[0], 'X');
  assert.equal(legal(next, 0), false);
  assert.equal(playArena(next, 0), null);
});

test('Tic-Tac-Toe records a completed three-in-a-row result', () => {
  let game = fresh('classic');
  for (const square of [0, 3, 1, 4, 2]) game = playArena(game, square);
  assert.equal(game.result, 'X');
  assert.deepEqual(game.line, [0, 1, 2]);
});

test('Ultimate Tic-Tac-Toe starts with nine mini boards', () => {
  const game = fresh('ultimate');
  assert.equal(game.board.length, 81);
  assert.equal(game.won.length, 9);
});
