import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Without stretch, the empty grid dots inherit the flex centring and collapse to zero height.
test('the Connect Four home card stretches its dots so they are visible', () => {
  const css = readFileSync(new URL('../src/hub/HomeRedesign.css', import.meta.url), 'utf8');
  assert.match(css, /\.gh-connect-visual\{[^}]*align-items:stretch/);
});
