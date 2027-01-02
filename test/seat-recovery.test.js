import test from 'node:test';
import assert from 'node:assert/strict';
import { saveSeat, findSeat, clearSeat, moveStore, createMatchSession } from '../src/lib/seatSession.js';
import { createReliableMoveSender } from '../src/lib/reliableMove.js';
import { createRequestIds } from '../src/lib/requestIds.js';
import { getNetworkProfile } from '../src/lib/networkProfile.js';

const area = () => {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
    key: (i) => [...map.keys()][i],
    get length() { return map.size; },
    clear: () => map.clear(),
  };
};
globalThis.localStorage = area();
globalThis.sessionStorage = area();
const reset = () => { localStorage.clear(); sessionStorage.clear(); };

class FakeSocket {
  connected = false;
  listeners = {};
  calls = [];
  connects = 0;
  on(event, fn) { (this.listeners[event] ||= []).push(fn); }
  off(event, fn) { this.listeners[event] = (this.listeners[event] || []).filter((x) => x !== fn); }
  fire(event, value) { for (const fn of this.listeners[event] || []) fn(value); }
  connect() { this.connects += 1; }
  disconnect() {}
  timeout() {
    return { emitWithAck: async (event, payload) => { this.calls.push({ event, payload }); return { ok: true }; } };
  }
  payload() { return new Promise((resolve) => this.auth(resolve)); }
}
const tick = () => new Promise((resolve) => globalThis.setImmediate(resolve));

test('a seat survives a refresh, and a closed tab, but not for another room', () => {
  reset();
  saveSeat('ttt', 'key-a', 'ROOM1');
  assert.equal(findSeat('ttt').seat, 'key-a');
  sessionStorage.clear(); // tab closed
  assert.equal(findSeat('ttt').seat, 'key-a');
  assert.equal(findSeat('ttt', 'OTHER'), null);
  assert.equal(findSeat('pool'), null);
});

test('two players on one device keep their own seats across a refresh', () => {
  reset();
  saveSeat('ttt', 'key-a', 'ROOM1');
  const tabA = sessionStorage;
  globalThis.sessionStorage = area();
  saveSeat('ttt', 'key-b', 'ROOM1');
  clearSeat('ttt', 'ROOM1', 'key-a'); // A leaving must not remove B
  assert.equal(findSeat('ttt', 'ROOM1').seat, 'key-b');
  globalThis.sessionStorage = tabA;
});

test('an unsent move is replayed with its original ID after a refresh, once', async () => {
  reset();
  const before = new FakeSocket();
  const first = createReliableMoveSender(before, { store: moveStore('ttt'), joinEvents: ['roomJoined'] });
  before.fire('roomJoined', { roomId: 'ROOM1', slot: 0 });
  const id = first.send('make-move', { roomId: 'ROOM1', index: 4 });
  first.dispose(); // page closed before the socket ever connected

  const after = new FakeSocket();
  after.connected = true;
  createReliableMoveSender(after, { store: moveStore('ttt'), joinEvents: ['roomJoined'] });
  after.fire('connect');
  await tick();
  assert.equal(after.calls.length, 0, 'nothing is sent before the seat is confirmed');
  after.fire('roomJoined', { roomId: 'ROOM1', slot: 1 });
  await tick();
  assert.equal(after.calls.length, 0, 'the other player on this device must not send it');
  after.fire('roomJoined', { roomId: 'ROOM1', slot: 0 });
  await tick();
  assert.equal(after.calls.length, 1);
  assert.equal(after.calls[0].payload.moveId, id);
  assert.deepEqual(moveStore('ttt').list('ROOM1', 0), []);
});

test('a tab whose seat was taken does not reconnect or erase the new owner', async () => {
  reset();
  saveSeat('ttt', 'key-a', 'ROOM1');
  const socket = new FakeSocket();
  const notices = [];
  const session = createMatchSession(socket, { kind: 'ttt', getToken: async () => null, onNotice: (n) => notices.push(n) });
  saveSeat('ttt', 'key-new', 'ROOM1'); // issued to the other tab
  socket.fire('seatTaken');
  socket.fire('disconnect', 'io server disconnect');
  assert.equal(socket.connects, 0);
  assert.equal(session.hasSeat(), true);
  session.takeOver();
  assert.equal(socket.connects, 1);
  const sent = await socket.payload();
  assert.equal(sent.seat, 'key-new');
  assert.equal(sent.takeover, true);
  socket.fire('seatTaken');
  session.leave();
  assert.equal(findSeat('ttt', 'ROOM1').seat, 'key-new');
  assert.deepEqual(notices, ['taken', 'taken']);
});

test('a conflicting tab can start fresh without touching the live seat', async () => {
  reset();
  saveSeat('ttt', 'key-a', 'ROOM1');
  const socket = new FakeSocket();
  const session = createMatchSession(socket, { kind: 'ttt', getToken: async () => null });
  socket.fire('seatConflict');
  session.startFresh();
  assert.equal(session.hasSeat(), false);
  assert.equal(localStorage.getItem('gamehub_seat_ttt_ROOM1') !== null, true);
});

test('a rejected token is force-refreshed once', async () => {
  reset();
  const socket = new FakeSocket();
  const forced = [];
  createMatchSession(socket, { kind: 'ttt', getToken: async (force) => { forced.push(force); return 't'; } });
  await socket.payload();
  socket.fire('connect_error', new Error('AUTH_INVALID'));
  socket.fire('connect_error', new Error('AUTH_INVALID'));
  assert.equal(socket.connects, 1);
  await socket.payload();
  assert.deepEqual(forced, [false, true]);
});

test('retrying the same message reuses its request ID until it succeeds', () => {
  let n = 0;
  const ids = createRequestIds(() => 'id-' + ++n);
  assert.equal(ids.for('a:hello'), 'id-1');
  assert.equal(ids.for('a:hello'), 'id-1');
  ids.done('a:hello');
  assert.equal(ids.for('a:hello'), 'id-2');
});

test('voice relay stays available where the browser reports no network quality', () => {
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } });
  assert.equal(getNetworkProfile().voiceRelayAllowed, true);
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true, connection: { effectiveType: '2g' } } });
  assert.equal(getNetworkProfile().voiceRelayAllowed, false);
});
