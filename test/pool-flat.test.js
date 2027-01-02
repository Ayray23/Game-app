import test from 'node:test';
import assert from 'node:assert/strict';
import { view } from '../src/lib/poolView.js';

test('the table renders on browsers without WebGL2', () => {
  const context = new Proxy({}, { get: (target, key) => target[key] ?? (() => {}), set: () => true });
  const canvas = { clientWidth: 600, clientHeight: 300, getContext: (kind) => (kind === 'webgl2' ? null : context) };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } });
  const table = view(canvas);
  assert.doesNotThrow(() => table.draw({ positions: [[0, 0]], angle: 0, show: false }));
});
