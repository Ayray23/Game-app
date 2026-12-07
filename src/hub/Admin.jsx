import React, { useState, useEffect, useCallback } from 'react';
export default function Admin({ hub, run, health }) {
  const [data, set] = useState(null);
  const refresh = useCallback(
    () => run(async () => set(await hub.call('admin:overview'))),
    [run, hub.call],
  );
  useEffect(() => {
    refresh();
  }, [refresh]);
  const apply = (message, event, args) => {
    if (window.confirm(message))
      run(async () => {
        await hub.call('admin:' + event, args);
        await refresh();
      });
  };
  return (
    <>
      <h1>Administration</h1>
      {health && (
        <section>
          <h2>Server health</h2>
          {Object.entries(health).map(([k, v]) => (
            <span key={k}>
              {k} <b>{v}</b> ·{' '}
            </span>
          ))}
        </section>
      )}
      {data && (
        <>
          <section>
            <h2>Platform</h2>
            <p>{data.matches} active SDK matches</p>
            <button
              onClick={() =>
                apply('Change maintenance mode?', 'maintenance', {
                  enabled: !data.maintenance,
                })
              }
            >
              {data.maintenance ? 'End' : 'Start'} maintenance
            </button>
          </section>
          <section>
            <h2>Game availability</h2>
            {data.games.map((g) => (
              <div className="party-row" key={g.id}>
                {g.name}
                <button
                  onClick={() =>
                    apply('Change catalog and queue availability?', 'game', {
                      id: g.id,
                      enabled: !g.available,
                    })
                  }
                >
                  {g.available ? 'Disable' : 'Enable'}
                </button>
              </div>
            ))}
          </section>
          <section>
            <h2>Players</h2>
            {data.users.map((p) => (
              <div className="party-row" key={p.uid}>
                <b>{p.name}</b>
                <span>{p.status}</span>
                {p.role !== 'admin' &&
                  ['active', 'suspended', 'banned']
                    .filter((s) => s !== p.status)
                    .map((status) => (
                      <button
                        key={status}
                        onClick={() =>
                          apply(
                            'Set this player to ' + status + '?',
                            'account',
                            { target: p.uid, status },
                          )
                        }
                      >
                        {status}
                      </button>
                    ))}
              </div>
            ))}
          </section>
          {data.next && (
            <button
              onClick={() =>
                run(async () => {
                  const more = await hub.call('admin:overview', {
                    cursor: data.next,
                  });
                  set({ ...more, users: [...data.users, ...more.users] });
                })
              }
            >
              Load more players
            </button>
          )}
          <section>
            <h2>Party moderation</h2>
            {data.rooms.length === 0 && <p>No active parties.</p>}
            {data.rooms.map((r) => (
              <div className="party-row" key={r.id}>
                <b>{r.name}</b>
                <button
                  onClick={() =>
                    apply('Clear party chat?', 'moderate', { id: r.id })
                  }
                >
                  Clear chat
                </button>
                <button
                  onClick={() =>
                    apply('Close this party?', 'closeRoom', { id: r.id })
                  }
                >
                  Close party
                </button>
              </div>
            ))}
          </section>
          <section>
            <h2>Player reports</h2>
            {!data.reports.length && <p>No open reports.</p>}
            {data.reports.map((r) => (
              <p key={r.id}>
                {r.reason}{' '}
                <button
                  onClick={() =>
                    apply('Resolve report?', 'resolve', { id: r.id })
                  }
                >
                  Resolve
                </button>
              </p>
            ))}
          </section>
          <section>
            <h2>Audit log</h2>
            {!data.audit.length && <p>No recorded actions.</p>}
            {data.audit.map((r, i) => (
              <p key={i}>
                {new Date(r.at).toLocaleString()} · {r.operation} · {r.target}
              </p>
            ))}
          </section>
        </>
      )}
    </>
  );
}
