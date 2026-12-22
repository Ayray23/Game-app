import test from 'node:test';
import assert from 'node:assert/strict';
import { saveSeat, loadSeat, clearSeat, tokenAuth } from '../src/lib/seatSession.js';
import { getNetworkProfile } from '../src/lib/networkProfile.js';

const store = new Map();
globalThis.sessionStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, v),
  removeItem: (k) => store.delete(k),
};

test('a seat survives a refresh but is not reused for another room', () => {
  saveSeat('ttt', 'abc', 'ROOM1');
  assert.equal(loadSeat('ttt'), 'abc');
  assert.equal(loadSeat('ttt', 'ROOM1'), 'abc');
  assert.equal(loadSeat('ttt', 'OTHER'), null);
  assert.equal(loadSeat('pool'), null);
  clearSeat('ttt');
  assert.equal(loadSeat('ttt'), null);
});

test('each reconnect reads a fresh token and a rejected one is forced once', async () => {
  const handlers = {};
  const socket = { connects: 0, on: (e, f) => { handlers[e] = f; }, off() {}, connect() { this.connects += 1; } };
  const forced = [];
  tokenAuth(socket, async (force) => { forced.push(force); return 't' + forced.length; }, 'seat');
  const payload = () => new Promise((resolve) => socket.auth(resolve));
  assert.equal((await payload()).token, 't1');
  handlers.connect_error(new Error('AUTH_INVALID'));
  handlers.connect_error(new Error('AUTH_INVALID'));
  assert.equal(socket.connects, 1);
  assert.deepEqual(await payload(), { recoverSeat: true, token: 't2', seat: 'seat' });
  assert.deepEqual(forced, [false, true]);
});

test('voice relay stays available where the browser reports no network quality', () => {
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } });
  assert.equal(getNetworkProfile().voiceRelayAllowed, true);
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true, connection: { effectiveType: '2g' } } });
  assert.equal(getNetworkProfile().voiceRelayAllowed, false);
});
