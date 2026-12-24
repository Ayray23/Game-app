import { createRequestIds } from '../lib/requestIds';
import React, { useEffect, useState } from 'react';
const messageIds = createRequestIds();

export default function Groups({ hub, run, user, friends }) {
  const { socket, call } = hub;
  const [list, setList] = useState([]),
    [id, select] = useState(''),
    [rows, setRows] = useState([]),
    [draft, setDraft] = useState('');
  useEffect(() => {
    let revision = 0;
    const refresh = () =>
      run(async () => {
        const current = ++revision;
        const groups = await call('group:list');
        if (current !== revision) return;
        setList(groups);
        if (!groups.some((g) => g.id === id)) {
          select('');
          setRows([]);
          return;
        }
        const messages = await call('group:history', { id });
        if (current === revision) setRows(messages);
      });
    refresh();
    socket.on('group:changed', refresh);
    return () => {
      revision++;
      socket.off('group:changed', refresh);
    };
  }, [socket, call, id, run]);
  function create(e) {
    e.preventDefault();
    const form = e.currentTarget,
      values = new FormData(form);
    run(async () => {
      const created = await call('group:create', {
        name: values.get('name'),
        members: values.getAll('players'),
      });
      form.reset();
      setRows([]);
      select(created);
    });
  }
  function send(e) {
    e.preventDefault();
    run(async () => {
      const key = id + ':' + draft;
      await call('group:send', { id, text: draft, requestId: messageIds.for(key) });
      messageIds.done(key);
      setDraft('');
    });
  }
  return (
    <section>
      <h2>Group conversations</h2>
      {friends.length >= 2 && (
        <details>
          <summary>Create a group</summary>
          <form onSubmit={create}>
            <label>
              Name
              <input name="name" required maxLength={48} />
            </label>
            <fieldset>
              <legend>Select 2–7 friends</legend>
              {friends.map((f) => (
                <label key={f.target}>
                  <input type="checkbox" name="players" value={f.target} />
                  {f.handle}
                </label>
              ))}
            </fieldset>
            <button>Create group</button>
          </form>
        </details>
      )}
      {!list.length && <p>No groups yet.</p>}
      {list.map((g) => (
        <button
          key={g.id}
          aria-pressed={g.id === id}
          onClick={() => {
            if (id !== g.id) {
              setRows([]);
              select(g.id);
              setDraft('');
            }
          }}
        >
          {g.name}
        </button>
      ))}
      {id && (
        <>
          <h3>{list.find((g) => g.id === id)?.name}</h3>
          {rows.map((m) => (
            <p key={m.id}>
              <b>
                {m.uid === user.uid
                  ? 'You'
                  : friends.find((f) => f.target === m.uid)?.handle ||
                    'Group member'}
              </b>{' '}
              · {new Date(m.at).toLocaleTimeString()}
              <br />
              {m.text}
            </p>
          ))}
          <form onSubmit={send}>
            <label>
              Group message
              <input
                value={draft}
                required
                maxLength={1000}
                onChange={(e) => setDraft(e.target.value)}
              />
            </label>
            <button>Send to group</button>
          </form>
          <button onClick={() => run(() => call('group:leave', { id }))}>
            Leave group
          </button>
        </>
      )}
    </section>
  );
}
