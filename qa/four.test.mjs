import { test } from "node:test";
import assert from "node:assert/strict";
import { start, play, winning, choose } from "../src/lib/four.mjs";
test("four directions and row boundaries", () => {
  for (const cells of [
    [0, 1, 2, 3],
    [3, 10, 17, 24],
    [1, 9, 17, 25],
    [6, 12, 18, 24],
    [5, 6, 7, 8],
  ]) {
    const board = start().board;
    cells.forEach((i) => (board[i] = 0));
    assert.deepEqual(winning(board), cells[0] === 5 ? [] : cells);
  }
});
test("full columns and finished rounds are frozen", () => {
  const full = [1, 1, 1, 1, 1, 1].reduce(playMove, start());
  function playMove(g, c) {
    return play(g, c);
  }
  assert.equal(play(full, 1), full);
  const won = [0, 2, 0, 2, 0, 2, 0].reduce(playMove, start());
  assert.equal(play(won, 1), won);
  assert.deepEqual(won.scores, [1, 0]);
  assert.equal(start(2).currentTurn, 1);
});
test("computer takes a win and blocks a loss", () => {
  for (const level of ["Standard", "Expert"])
    for (const side of [0, 1]) {
      const board = start().board;
      board.fill(side, 35, 38);
      assert.equal(choose(board, level), 3);
    }
});
