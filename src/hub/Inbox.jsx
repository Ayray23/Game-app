import React, { useEffect, useState } from 'react';
import { useMarket } from '../Market';

const prettyDate = (value) => new Date(value).toLocaleString();

export default function Inbox({ hub, user }) {
  const { run: marketRun, wallet, busy } = useMarket();
  const [items, setItems] = useState([]);
  const [welcome, setWelcome] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (hub.status !== 'Connected') return;
    let active = true;
    const refresh = async () => {
      try {
        const result = await marketRun('welcome:sync');
        const rows = await hub.call('notifications:list', {});
        if (!active) return;
        setWelcome(result.welcome || null);
        setItems(rows);
        setError('');
      } catch (e) {
        if (active) setError(e.message || 'Could not load your inbox.');
      } finally {
        if (active) setLoading(false);
      }
    };
    refresh();
    hub.socket.on('notifications:changed', refresh);
    return () => {
      active = false;
      hub.socket.off('notifications:changed', refresh);
    };
  }, [hub.status, hub.socket, hub.call, user?.uid]);

  async function claimWelcome() {
    setError('');
    try {
      const result = await marketRun('welcome:claim');
      setWelcome(result.welcome || { eligible: false, claimed: true, newlyClaimed: true, amount: 100 });
      const rows = await hub.call('notifications:list', {});
      setItems(rows);
    } catch (e) {
      setError(e.message || 'Could not claim your welcome reward.');
    }
  }

  const rewardNotice = items.some((item) => item.type === 'reward' && item.ref === 'welcome-100');

  return (
    <>
      <h1>In-game inbox</h1>
      <p>Rewards and important GameHub notifications appear here.</p>
      {error && <p role="alert">{error}</p>}
      {welcome?.eligible && (
        <section className="party-inbox-reward">
          <small>WELCOME GIFT · ONE TIME ONLY</small>
          <h2>🎁 100 free coins</h2>
          <p>Your welcome gift is ready. Claim it once and use the coins in the GameHub store for looks, gifts and other in-game items.</p>
          <button disabled={busy} onClick={claimWelcome}>
            {busy ? 'Claiming…' : 'Claim 100 coins'}
          </button>
        </section>
      )}
      {welcome?.newlyClaimed && (
        <section className="party-inbox-reward" role="status">
          <small>REWARD CLAIMED</small>
          <h2>✨ 100 coins added to your wallet</h2>
          <p>Your new balance is {wallet?.balance ?? 'updating'} coins. Enjoy your games!</p>
        </section>
      )}
      {welcome?.claimed && !welcome?.legacy && !welcome?.newlyClaimed && (
        <section className="party-inbox-reward" role="status">
          <small>WELCOME GIFT</small>
          <h2>100 coins already claimed</h2>
          <p>This one-time reward has already been added to your account.</p>
        </section>
      )}
      {loading ? (
        <p role="status">Checking your inbox…</p>
      ) : items.length ? (
        <section>
          {items.map((item) => (
            <div className="party-row" key={item.id}>
              <div>
                <b>{item.type === 'reward' ? '🎁 Welcome reward' : item.type.replace(/[-_]/g, ' ')}</b>
                <small>{prettyDate(item.at)}{item.readAt ? ' · Read' : ' · New'}</small>
              </div>
              {item.type === 'reward' && item.ref === 'welcome-100' && welcome?.eligible
                ? <span>100 coins ready to claim</span>
                : item.type === 'reward' && item.ref === 'welcome-100'
                  ? <span>Reward processed</span>
                  : null}
            </div>
          ))}
        </section>
      ) : (
        !welcome?.eligible && <section><p>Your inbox is clear. New rewards and notifications will appear here.</p></section>
      )}
      <p><a href="/store">Open GameHub Store</a> · Wallet: {wallet?.balance ?? 0} coins</p>
    </>
  );
}
