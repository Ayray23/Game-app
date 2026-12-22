import test from 'node:test';
import assert from 'node:assert/strict';
import { getProgression } from '../src/lib/progression.js';

test('a new player starts at level one with the first-match goal', () => {
  const value = getProgression();
  assert.equal(value.level, 1);
  assert.equal(value.points, 0);
  assert.equal(value.unlockedCount, 0);
  assert.equal(value.nextMilestone.id, 'first-match');
  assert.equal(value.nextMilestone.remaining, 1);
  assert.equal(value.levelProgress, 0);
});

test('milestones unlock from completed matches and wins', () => {
  const value = getProgression({ totalGames: 10, wins: 5, points: 15 });
  assert.equal(value.level, 2);
  assert.equal(value.levelProgress, 0);
  assert.equal(value.unlockedCount, 4);
  assert.equal(value.nextMilestone.id, 'ten-wins');
  assert.equal(value.nextMilestone.remaining, 5);
});

test('level progress uses lifetime match points without negative values', () => {
  const value = getProgression({ points: 20, totalGames: 7, wins: 4 });
  assert.equal(value.level, 2);
  assert.equal(value.levelPoints, 5);
  assert.equal(value.pointsToNextLevel, 10);
  assert.equal(value.levelProgress, 5 / 15);
});

test('all current milestones have a clear completed state', () => {
  const value = getProgression({ totalGames: 30, wins: 30, points: 120 });
  assert.equal(value.nextMilestone, null);
  assert.equal(value.unlockedCount, value.milestones.length);
});

test('every milestone unlocks exactly at its threshold, not one before', () => {
  for (const item of getProgression().milestones) {
    const at = (value) => getProgression({ [item.metric]: value }).milestones.find((m) => m.id === item.id).unlocked;
    assert.equal(at(item.target - 1), false, item.id);
    assert.equal(at(item.target), true, item.id);
  }
});

test('missing or damaged statistics fall back to zero', () => {
  for (const bad of [undefined, null, '', 'abc', NaN, -4]) {
    const value = getProgression({ points: bad, wins: bad, totalGames: bad });
    assert.equal(value.level, 1);
    assert.equal(value.unlockedCount, 0);
  }
});
