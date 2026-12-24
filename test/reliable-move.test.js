import test from 'node:test';
import assert from 'node:assert/strict';
import { createReliableMoveSender } from '../src/lib/reliableMove.js';

class FakeSocket {
  connected = false;
  listeners = new Map();
  calls = [];
  replies = [];

  on(event, callback) {
    const set = this.listeners.get(event) || new Set();
    set.add(callback);
    this.listeners.set(event, set);
    return this;
  }
  off(event, callback) {
    this.listeners.get(event)?.delete(callback);
    return this;
  }
  trigger(event) {
    for (const callback of this.listeners.get(event) || []) callback();
  }
  timeout() {
    return {
      emitWithAck: (event, payload) => {
        this.calls.push({ event, payload });
        const reply = this.replies.shift() || Promise.resolve({ ok: true, moveId: payload.moveId });
        return Promise.resolve(reply);
      },
    };
  }
}

const tick = () => new Promise((resolve) => globalThis.setImmediate(resolve));

test('a move waits offline and is sent after the socket reconnects', async () => {
  const socket = new FakeSocket();
  const statuses = [];
  const sender = createReliableMoveSender(socket, { onStatus: (value) => statuses.push(value.state) });
  const moveId = sender.send('game-action', { roomId: 'ROOM1', action: 'drop', payload: { col: 2 } });

  assert.equal(socket.calls.length, 0);
  socket.connected = true;
  socket.trigger('connect');
  await tick();

  assert.equal(socket.calls.length, 1);
  assert.equal(socket.calls[0].payload.moveId, moveId);
  assert.ok(statuses.includes('confirmed'));
  sender.dispose();
});

test('a lost acknowledgement retries the exact same move identifier', async () => {
  const socket = new FakeSocket();
  socket.connected = true;
  socket.replies.push(Promise.reject(new Error('acknowledgement lost')));
  const sender = createReliableMoveSender(socket);
  const moveId = sender.send('make-move', { roomId: 'ROOM2', index: 4 });
  await tick();

  socket.connected = false;
  socket.trigger('disconnect');
  socket.connected = true;
  socket.trigger('connect');
  await tick();

  assert.equal(socket.calls.length, 2);
  assert.equal(socket.calls[0].payload.moveId, moveId);
  assert.equal(socket.calls[1].payload.moveId, moveId);
  sender.dispose();
});

test('a server rejection is surfaced and is not retried', async () => {
  const socket = new FakeSocket();
  socket.connected = true;
  socket.replies.push(Promise.resolve({ ok: false, error: 'MOVE_REJECTED' }));
  const statuses = [];
  const sender = createReliableMoveSender(socket, { onStatus: (value) => statuses.push(value.state) });
  sender.send('make-move', { roomId: 'ROOM3', index: 1 });
  await tick();

  assert.equal(socket.calls.length, 1);
  assert.ok(statuses.includes('rejected'));
  sender.dispose();
});

test('a move is still retried after several lost acknowledgements while connected', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const socket = new FakeSocket();
  socket.connected = true;
  for (let i = 0; i < 4; i += 1) socket.replies.push({ then: (_, reject) => reject(new Error('lost')) });
  const statuses = [];
  const sender = createReliableMoveSender(socket, { onStatus: (value) => statuses.push(value.state) });
  sender.send('make-move', { roomId: 'ROOM4', index: 2 });
  for (let i = 0; i < 6; i += 1) { await tick(); t.mock.timers.tick(5000); }
  await tick();
  assert.equal(socket.calls.length, 5);
  assert.equal(statuses.at(-1), 'confirmed');
  sender.dispose();
});
