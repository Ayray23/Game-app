import React, { useState } from 'react';
import { events } from './useHub';
import { createRequestIds } from '../lib/requestIds';
const chatIds = createRequestIds();
export default function Rooms({ hub, user, run }) {
  const { room, rooms, call } = hub;
  const [name, setName] = useState(''),
    [code, setCode] = useState(''),
    [capacity, setCapacity] = useState(4),
    [secret, setSecret] = useState(false);
  const [spectator, setSpectator] = useState(false),
    [search, setSearch] = useState(''),
    [message, setMessage] = useState('');
  if (room) {
    const me = room.members.find((m) => m.uid === user.uid);
    return (
      <>
        <h1>{room.name}</h1>
        <p>
          {room.private ? 'Private' : 'Public'} party · Invite code{' '}
          <strong>{room.code}</strong>
        </p>
        <section>
          <h2>Players</h2>
          {room.members.map((m) => (
            <div className="party-row" key={m.uid}>
              <b>
                {m.label}
                {m.uid === user.uid ? ' (you)' : ''}
              </b>
              <span>
                {m.uid === room.host ? 'Host · ' : ''}
                {m.spectator ? 'Spectating' : m.ready ? 'Ready' : 'Waiting'}
              </span>
              {room.host === user.uid && m.uid !== user.uid && (
                <button
                  onClick={() => run(() => call('hub:kick', { target: m.uid }))}
                >
                  Remove
                </button>
              )}
            </div>
          ))}
          <div className="party-actions">
            {me && !me.spectator && (
              <button
                onClick={() =>
                  run(() => call(events.ready, { ready: !me.ready }))
                }
              >
                {me.ready ? 'Cancel ready' : 'Ready up'}
              </button>
            )}
            {room.host === user.uid && (
              <button
                onClick={() =>
                  run(() => call('hub:lock', { locked: !room.locked }))
                }
              >
                {room.locked ? 'Unlock' : 'Lock'} party
              </button>
            )}
            <button onClick={() => run(() => call(events.leave))}>
              Leave party
            </button>
          </div>
        </section>
        <section>
          <h2>Party chat</h2>
          <div aria-live="polite">
            {room.messages.length ? (
              room.messages.map((m) => (
                <p key={m.id}>
                  <b>{m.label}</b>{' '}
                  <small>{new Date(m.at).toLocaleTimeString()}</small>
                  <br />
                  {m.text}
                </p>
              ))
            ) : (
              <p>Start the conversation.</p>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                const key = room.id + ':' + message;
                await call(events.chat, { text: message, requestId: chatIds.for(key) });
                chatIds.done(key);
                setMessage('');
              });
            }}
          >
            <label>
              Message
              <input
                required
                maxLength={500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
            <button>Send</button>
          </form>
        </section>
      </>
    );
  }
  return (
    <>
      <h1>Party lobby</h1>
      <p>Gather your friends before you play.</p>
      <div className="party-grid">
        <section>
          <h2>Create a party</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(() =>
                call(events.create, { name, capacity, private: secret }),
              );
            }}
          >
            <label>
              Party name
              <input
                maxLength={48}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Player limit
              <input
                type="number"
                min="2"
                max="16"
                required
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={secret}
                onChange={(e) => setSecret(e.target.checked)}
              />{' '}
              Private party
            </label>
            <button>Create party</button>
          </form>
        </section>
        <section>
          <h2>Join with a code</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(() => call(events.join, { code, spectator }));
            }}
          >
            <label>
              Invitation code
              <input
                required
                value={code}
                maxLength={12}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={spectator}
                onChange={(e) => setSpectator(e.target.checked)}
              />{' '}
              Join as spectator
            </label>
            <button>Join party</button>
          </form>
        </section>
      </div>
      <section>
        <h2>Public parties</h2>
        <label>
          Search parties
          <input value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        {rooms
          .filter((r) => r.name.toLowerCase().includes(search.toLowerCase()))
          .map((r) => (
            <div className="party-row" key={r.id}>
              <b>{r.name}</b>
              <span>{r.count} members</span>
              <button
                disabled={r.locked}
                onClick={() =>
                  run(() => call(events.join, { id: r.id, spectator }))
                }
              >
                {r.locked ? 'Locked' : 'Join'}
              </button>
            </div>
          ))}
        {!rooms.some((r) =>
          r.name.toLowerCase().includes(search.toLowerCase()),
        ) && <p>No matching public parties.</p>}
      </section>
    </>
  );
}
