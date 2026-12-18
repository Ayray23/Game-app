import { Link } from 'react-router-dom';
import { invitedRoom, invitePath } from './xoInvite';
import React, { useState, useEffect, useRef } from 'react';
import Groups from './Groups';
import { sendEmailVerification } from 'firebase/auth';
import { useAuth } from '../context/AuthContext';
const defaults = {
  handle: '',
  photo: '',
  discoverable: true,
  showPresence: true,
  status: 'available',
};
export function Profile({ hub, run }) {
  const { user, logout } = useAuth();
  const [profile, set] = useState(defaults),
    [saved, notice] = useState('');
  useEffect(() => {
    let active = true;
    run(async () => {
      const p = await hub.call('profile:get');
      if (active && p) set(p);
    });
    return () => {
      active = false;
    };
  }, [hub.call, run]);
  const change = (key, value) => {
    set((p) => ({ ...p, [key]: value }));
    notice('');
  };
  return (
    <>
      <h1>Player profile</h1>
      <section>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await hub.call('profile:save', profile);
              notice('Profile saved');
            });
          }}
        >
          {profile.photo && (
            <img
              src={profile.photo}
              alt="Player portrait"
              width="64"
              height="64"
              referrerPolicy="no-referrer"
            />
          )}
          <label>
            Unique username
            <input
              required
              pattern="[A-Za-z0-9_]{3,24}"
              value={profile.handle}
              onChange={(e) => change('handle', e.target.value)}
            />
          </label>
          <label>
            Profile photo URL
            <input
              type="url"
              value={profile.photo}
              onChange={(e) => change('photo', e.target.value)}
            />
          </label>
          <label>
            Status
            <select
              value={profile.status}
              onChange={(e) => change('status', e.target.value)}
            >
              {['available', 'busy', 'away', 'in-match'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={profile.discoverable}
              onChange={(e) => change('discoverable', e.target.checked)}
            />{' '}
            Allow player searches
          </label>
          <label>
            <input
              type="checkbox"
              checked={profile.showPresence}
              onChange={(e) => change('showPresence', e.target.checked)}
            />{' '}
            Show when I am online
          </label>
          <button>Save profile</button>
          <span role="status">{saved}</span>
        </form>
      </section>
      <section>
        <h2>Account settings</h2>
        {!user.emailVerified && (
          <button
            onClick={() =>
              run(async () => {
                await sendEmailVerification(user);
                notice('Verification email sent');
              })
            }
          >
            Send verification email
          </button>
        )}
        <button onClick={() => run(logout)}>Sign out</button>
        <button
          onClick={() => {
            const confirmation = window.prompt(
              'This permanently deletes your login, profile and private conversations. Shared match records remain. Type DELETE to confirm.',
            );
            if (confirmation === 'DELETE')
              run(async () => {
                await hub.call('account:delete', { confirmation });
                await logout();
              });
          }}
        >
          Delete account
        </button>
      </section>
    </>
  );
}
export function Community({ hub, run, user, tab }) {
  const [people, setPeople] = useState([]),
    [results, setResults] = useState([]),
    [query, setQuery] = useState('');
  const [target, select] = useState(''),
    [messages, setMessages] = useState([]),
    [draft, setDraft] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');
  const [searchError, setSearchError] = useState('');
  const [sendingTo, setSendingTo] = useState('');
  useEffect(() => {
    let active = true,
      revision = 0;
    const refresh = () =>
      run(async () => {
        const gen = ++revision;
        const rows = await hub.call('social:list');
        if (!active || gen !== revision) return;
        setPeople(rows);
        if (
          target &&
          rows.some((r) => r.target === target && r.state === 'friends')
        ) {
          const history = await hub.call('dm:history', { target });
          if (active && gen === revision) setMessages(history);
        } else if (active) {
          select('');
          setMessages([]);
        }
      });
    refresh();
    hub.socket.on('social:changed', refresh);
    return () => {
      active = false;
      hub.socket.off('social:changed', refresh);
    };
  }, [hub.call, hub.socket, target, run]);
  const change = (target, verb) =>
    run(async () => {
      await hub.call('social:change', { target, verb });
      setResults([]);
    });
  const [typing, setTyping] = useState(false),
    lastType = useRef(0);
  useEffect(() => {
    let timer;
    const handler = ({ uid }) => {
      if (uid === target) {
        setTyping(true);
        clearTimeout(timer);
        timer = setTimeout(() => setTyping(false), 2500);
      }
    };
    hub.socket.on('dm:typing', handler);
    return () => {
      clearTimeout(timer);
      setTyping(false);
      hub.socket.off('dm:typing', handler);
    };
  }, [hub.socket, target]);
  const [outgoing, setOutgoing] = useState('');
  useEffect(() => {
    const clear = () => setOutgoing('');
    hub.socket.on('call:ended', clear);
    hub.socket.on('call:accepted', clear);
    return () => {
      hub.socket.off('call:ended', clear);
      hub.socket.off('call:accepted', clear);
    };
  }, [hub.socket]);
  const visible = people.filter((p) =>
    tab === 'Notifications'
      ? (p.incoming && p.state === 'pending') || p.unread
      : tab === 'Messages'
        ? p.state === 'friends'
        : true,
  );
  return (
    <>
      <h1>{tab}</h1>
      {outgoing && (
        <button
          onClick={() => run(() => hub.call('call:end', { id: outgoing }))}
        >
          Cancel outgoing call
        </button>
      )}
      {tab === 'Friends' && (
        <section>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const term = query.trim();
              if (!term) {
                setSearchError('Enter a username to search.');
                setSearchMessage('');
                setResults([]);
                return;
              }
              setSearching(true);
              setSearchError('');
              setSearchMessage('');
              setResults([]);
              try {
                const matches = await hub.call('social:search', { query: term });
                setResults(Array.isArray(matches) ? matches : []);
                setSearchMessage(matches?.length
                  ? `Found ${matches.length} player${matches.length === 1 ? '' : 's'}.`
                  : `No players found for “${term}”. Check the spelling or try another username.`);
              } catch (error) {
                setSearchError(error?.message || 'Search failed. Check your connection and try again.');
              } finally {
                setSearching(false);
              }
            }}
          >
            <label>
              Find a player by username
              <input
                required
                value={query}
                maxLength={24}
                autoComplete="off"
                placeholder="Enter a player's username"
                onChange={(e) => { setQuery(e.target.value); setSearchMessage(''); setSearchError(''); }}
              />
            </label>
            <button type="submit" disabled={searching}>{searching ? 'Searching…' : 'Search players'}</button>
          </form>
          {searching && <p role="status" aria-live="polite">Searching GameHub players…</p>}
          {searchError && <p role="alert">{searchError}</p>}
          {!searching && searchMessage && <p role="status" aria-live="polite">{searchMessage}</p>}
          {results.map((p) => (
            <div className="party-row" key={p.uid}>
              <b>{p.handle}</b>
              <button disabled={sendingTo === p.uid} onClick={async () => {
                setSendingTo(p.uid);
                setSearchError('');
                setSearchMessage('');
                try {
                  await hub.call('social:change', { target: p.uid, verb: 'request' });
                  setSearchMessage(`Friend request sent to ${p.handle}.`);
                  setResults((current) => current.filter((person) => person.uid !== p.uid));
                } catch (error) {
                  setSearchError(error?.message || 'Could not send the friend request. Please try again.');
                } finally {
                  setSendingTo('');
                }
              }}>
                {sendingTo === p.uid ? 'Sending…' : 'Add friend'}
              </button>
            </div>
          ))}
        </section>
      )}
      <section>
        {visible.length === 0 && (
          <p>
            {tab === 'Notifications'
              ? 'You’re all caught up.'
              : tab === 'Messages'
                ? 'Add a friend to start a conversation.'
                : 'Your friends and requests will appear here.'}
          </p>
        )}
        {visible.map((p) => (
          <div className="party-row" key={p.target}>
            <b>{p.handle}</b>
            <small>
              {p.lastSeen
                ? 'Last seen ' + new Date(p.lastSeen).toLocaleString()
                : p.presence || (p.blocked ? 'Blocked' : p.state)}
            </small>
            {p.state === 'pending' &&
              (p.incoming ? ['accept', 'decline'] : ['cancel']).map((v) => (
                <button key={v} onClick={() => change(p.target, v)}>
                  {v}
                </button>
              ))}
            {p.state === 'friends' && (
              <>
                <button
                  onClick={() =>
                    run(async () =>
                      setOutgoing(
                        await hub.call('call:start', { target: p.target }),
                      ),
                    )
                  }
                >
                  Call
                </button>
                <button
                  onClick={() => {
                    setMessages([]);
                    select(p.target);
                  }}
                >
                  Message {p.unread || ''}
                </button>
                {hub.room && (
                  <button
                    onClick={() =>
                      run(() =>
                        hub.call('dm:send', {
                          target: p.target,
                          invite: true,
                          requestId: crypto.randomUUID(),
                        }),
                      )
                    }
                  >
                    Invite
                  </button>
                )}
                {tab === 'Friends' && (
                  <button onClick={() => change(p.target, 'remove')}>
                    Remove friend
                  </button>
                )}
              </>
            )}
            {tab === 'Friends' && (
              <button
                onClick={() => {
                  const reason = window.prompt('Describe what happened');
                  if (reason)
                    run(() =>
                      hub.call('report:create', { target: p.target, reason }),
                    );
                }}
              >
                Report
              </button>
            )}
            {tab === 'Friends' && (
              <button
                onClick={() =>
                  change(p.target, p.blocked ? 'unblock' : 'block')
                }
              >
                {p.blocked ? 'Unblock' : 'Block'}
              </button>
            )}
          </div>
        ))}
      </section>
      {tab === 'Messages' && (
        <Groups
          hub={hub}
          user={user}
          run={run}
          friends={people.filter((p) => p.state === 'friends')}
        />
      )}
      {target && (
        <section>
          <h2>Chat with {people.find((p) => p.target === target)?.handle}</h2>
          <button onClick={() => select('')}>Close conversation</button>
          {messages.map((m) => (
            <p key={m.id}>
              <b>
                {m.uid === user.uid
                  ? 'You'
                  : people.find((p) => p.target === target)?.handle}
              </b>{' '}
              · {new Date(m.at).toLocaleTimeString()}
              <br />
              {m.text}{' '}
              {m.uid !== user.uid && invitedRoom(m.text) && (
                <Link className="primary-btn" style={{display:"inline-block",margin:"6px 0"}} to={invitePath(m.text.startsWith('Join my 8-Ball Pool')?'pool':m.text.startsWith('Join my Connect Four')?'connect4':'ttt') + invitedRoom(m.text)}>Join game</Link>
              )}
              {m.uid === user.uid && (
                <>
                  <small>{m.read ? 'Read' : 'Sent'}</small>{' '}
                  <button
                    onClick={() =>
                      run(() => hub.call('dm:delete', { target, id: m.id }))
                    }
                  >
                    Delete
                  </button>
                </>
              )}
            </p>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                await hub.call('dm:send', {
                  target,
                  text: draft,
                  requestId: crypto.randomUUID(),
                });
                setDraft('');
              });
            }}
          >
            {typing && <small role="status">Typing…</small>}
            <label>
              Message
              <input
                required
                maxLength={1000}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (Date.now() - lastType.current > 2000) {
                    lastType.current = Date.now();
                    run(() => hub.call('dm:typing', { target }));
                  }
                }}
              />
            </label>
            <button>Send</button>
          </form>
        </section>
      )}
    </>
  );
}
