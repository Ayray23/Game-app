import { createPortal } from "react-dom";
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import "./market.css";
const api =
  (
    import.meta.env.VITE_SOCKET_URL ||
    (import.meta.env.DEV
      ? "http://localhost:5000"
      : "https://game-server-1-sxiw.onrender.com")
  ).replace(/\/$/, "") + "/market";
const Context = createContext(null);
export const useMarket = () => useContext(Context);
export function MarketProvider({ children }) {
  const { user } = useAuth();
  const [data, set] = useState(null),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const lock = useRef(false),
    seq = useRef(0);
  async function run(action = "view", payload = {}) {
    if (lock.current) throw Error("Please wait for the last action");
    const n = ++seq.current;
    if (!["view", "summary"].includes(action)) {
      wait(true);
      lock.current = true;
    }
    try {
      const opts = user
        ? {
            method: "POST",
            headers: {
              Authorization: "Bearer " + (await user.getIdToken()),
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              requestId: crypto.randomUUID(),
              ...payload,
              action,
            }),
          }
        : {};
      const response = await fetch(api, {
        ...opts,
        redirect: "error",
        signal: AbortSignal.timeout(50000),
      });
      const value = await response.json();
      if (!response.ok) throw Error(value.error || "Store unavailable");
      if (n === seq.current) {
        if (value.catalog) set(value);
        warn("");
      }
      return value;
    } catch (e) {
      if (n === seq.current) warn(e.message);
      throw e;
    } finally {
      if (!["view", "summary"].includes(action)) {
        lock.current = false;
        wait(false);
      }
    }
  }
  useEffect(() => {
    const refresh = async () => {
      if (!user || lock.current) return;
      try {
        await run(location.pathname === "/store" ? "view" : "summary");
        await run("welcome:sync");
      } catch {
        // The wallet remains usable if inbox provisioning is temporarily unavailable.
      }
    };
    refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      seq.current++;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [user?.uid]);
  const wallet = data?.wallet,
    e = wallet?.equipped || {};
  const avatar = data?.catalog.find((x) => x.id === e.avatar)?.icon;
  return (
    <Context.Provider value={{ ...data, avatar, busy, error, run, user }}>
      <div style={{ display: "contents" }} data-xo={e.xo} data-four={e.four}>
        {children}
      </div>
    </Context.Provider>
  );
}
export function VIP({ value, change }) {
  const { wallet } = useMarket();
  if (!wallet?.premium) return null;
  return (
    <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <input
        type="checkbox"
        style={{ width: "auto" }}
        checked={value}
        onChange={(e) => change(e.target.checked)}
      />
      VIP · unlisted, code only
    </label>
  );
}
export function Gifts({ socket, roomId }) {
  const { catalog = [], wallet, user, run, busy } = useMarket();
  const dialog = useRef(),
    giftId = useRef();
  const [pick, choose] = useState(null),
    [notice, tell] = useState(""),
    [event, show] = useState(null);
  useEffect(() => {
    let timer;
    function gift(data) {
      if (data.roomId !== roomId) return;
      show(data);
      clearTimeout(timer);
      timer = setTimeout(() => show(null), 3200);
    }
    socket.on("market-gift", gift);
    return () => {
      socket.off("market-gift", gift);
      clearTimeout(timer);
    };
  }, [socket, roomId]);
  if (!user) return null;
  return (
    <>
      <button
        type="button"
        className="giftOpen"
        onClick={() => {
          choose(null);
          tell("");
          dialog.current.showModal();
        }}
      >
        🎁 Gift
      </button>
      {createPortal(
        <dialog ref={dialog} className="giftPicker">
          <h3>Gift your opponent</h3>
          <p>{wallet?.balance || 0} coins · Collectibles only</p>
          <div>
            {catalog
              .filter((i) => i.type === "gift")
              .map((i) => (
                <button
                  type="button"
                  key={i.id}
                  disabled={busy || wallet?.balance < i.cost}
                  aria-pressed={pick === i}
                  onClick={() => {
                    giftId.current = crypto.randomUUID();
                    choose(i);
                  }}
                >
                  {i.icon} {i.name} · {i.cost}
                </button>
              ))}
          </div>
          {notice && <p role="alert">{notice}</p>}
          {pick && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                try {
                  await run("gift", {
                    requestId: giftId.current,
                    id: pick.id,
                    roomId,
                    socketId: socket.id,
                  });
                  dialog.current.close();
                } catch (e) {
                  tell(e.message);
                }
              }}
            >
              Send {pick.name} for {pick.cost} coins
            </button>
          )}
          <button type="button" onClick={() => dialog.current.close()}>
            Close
          </button>
        </dialog>,
        document.body,
      )}
      {event &&
        createPortal(
          <div role="status" className="giftFlight">
            <strong>{event.icon}</strong>
            {event.from} sent a {event.name}
          </div>,
          document.body,
        )}
    </>
  );
}
const date = (t) =>
  new Date(t).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const cash = (n) => "₦" + n.toLocaleString("en-NG");
export default function Market() {
  const {
    user,
    catalog,
    wallet: w,
    history = [],
    mode,
    run,
    error,
    busy,
    sandbox,
    report,
  } = useMarket();
  const [tab, open] = useState("Looks"),
    [msg, tell] = useState(""),
    [order, select] = useState(null);
  const dialog = useRef(),
    pendingKey = "paystack:" + user?.uid;
  const [pending, remember] = useState(
    () =>
      new URLSearchParams(location.search).get("reference") ||
      localStorage.getItem(pendingKey),
  );
  async function act(action, id) {
    tell("");
    try {
      const result = await run(action, { id, reference: pending });
      if (action === "checkout") {
        const url = new URL(result.url);
        if (url.origin !== "https://checkout.paystack.com")
          throw Error("Invalid checkout");
        localStorage.setItem(pendingKey, result.reference);
        location.assign(url.href);
        return;
      }
      if (action === "verify") {
        localStorage.removeItem(pendingKey);
        remember(null);
        window.history.replaceState(null, "", "/store");
      }
      tell(
        {
          daily: "Bonus claimed",
          buy: "Purchase complete",
          verify: "Payment verified",
          equip: "Updated your look",
        }[action],
      );
    } catch (e) {
      tell(e.message);
    }
  }
  useEffect(() => {
    if (user && pending && /^gh-[a-f0-9-]{36}$/.test(pending)) act("verify");
    else run().catch(() => {});
  }, [user?.uid]);
  function confirm(item, action) {
    select({ item, action });
    dialog.current.showModal();
  }
  const premium = w?.premium;
  return (
    <main className="market">
      <div>
        <nav>
          <Link to="/">← GameHub</Link>
          <strong>
            ✦{'\u3000'}{w ? w.balance.toLocaleString() + " coins" : "Store"}
          </strong>
        </nav>
        <section className="marketHero">
          <div>
            <small>GAMEHUB{'\u3000'} /{'\u3000'} STORE</small>
            <h1>Make it yours.</h1>
            <p>
              {premium
                ? "★ Premium through " + date(w.until)
                : "Style your games. Collect gifts. Keep every match fair."}
            </p>
          </div>
          {!user ? (
            <Link to="/login" state={{ from: "/store" + location.search }}>
              Sign in to shop
            </Link>
          ) : (
            w && (
              <button
                disabled={!w.canClaim || busy}
                onClick={() => act("daily")}
              >
                {!w.canClaim
                  ? "Bonus claimed today"
                  : "Claim " + (premium ? 40 : 20) + " daily coins"}
              </button>
            )
          )}
        </section>
        <div className="marketTabs">
          {["Looks", "Premium", "Coins", "Gifts", "History"].map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => {
                open(t);
                tell("");
              }}
            >
              {t}
            </button>
          ))}
        </div>
        {pending && user && (
          <button disabled={busy} onClick={() => act("verify")}>
            Check pending payment
          </button>
        )}
        {mode === "test" && (
          <p>
            Paystack test mode · Separate test balance {sandbox?.balance || 0} ·
            No live purchases
          </p>
        )}
        {(msg || error) && (
          <p className="marketNotice" role="status">
            {msg || error}
          </p>
        )}
        {!catalog && (
          <p>
            {error ? (
              <button onClick={() => run().catch(() => {})}>Retry</button>
            ) : (
              "Opening store…"
            )}
          </p>
        )}
        {tab === "Premium" && (
          <p>
            All looks while active, a profile badge, unlisted rooms and double
            daily coins. Each pass adds time. No automatic renewal.
          </p>
        )}
        {tab === "Coins" && mode === "off" && (
          <p>Paid checkout is offline. Claim daily coins to shop now.</p>
        )}
        {tab === "Gifts" && (
          <p>
            Send gifts from match chat when both players are signed in. You keep
            received gifts in this collection.
          </p>
        )}
        {tab === "History" && (
          <section>
            {!history.length && <p>No wallet activity yet.</p>}
            {history.map((h, i) => (
              <div className="receipt" key={i}>
                <span>
                  {h.title}
                  <small>
                    {date(h.at)} {h.ngn ? cash(h.ngn) : ""}
                  </small>
                </span>
                <b>
                  {h.delta > 0 ? "+" : ""}
                  {h.delta} coins
                </b>
              </div>
            ))}
            {report?.map((r) => (
              <p key={r.mode}>
                Admin · {r.mode} · {r.payments} verified payments ·{" "}
                {cash(r.gross)} gross
              </p>
            ))}
          </section>
        )}
        <div className="marketGrid">
          {catalog
            ?.filter(
              (i) =>
                i.type ===
                {
                  Looks: "skin",
                  Premium: "pass",
                  Coins: "pack",
                  Gifts: "gift",
                }[tab],
            )
            .map((i) => {
              const owned = w?.owned.includes(i.id),
                on = w?.equipped[i.slot] === i.id;
              return (
                <article key={i.id}>
                  <div className={"marketArt art-" + i.id}>
                    {i.icon || (i.days ? "♛" : "◉")}
                  </div>
                  <h2>{i.name}</h2>
                  {i.type === "gift" ? (
                    <small>
                      {i.cost} coins · Received {w?.gifts[i.id] || 0}
                    </small>
                  ) : (
                    <>
                      {i.cost &&
                        (i.slot && (owned || premium) ? (
                          <button
                            disabled={busy}
                            onClick={() => act("equip", i.id)}
                          >
                            {on ? "Unequip" : "Equip"}
                            {owned ? "" : " · Premium"}
                          </button>
                        ) : (
                          <button
                            disabled={!w || busy || w.balance < i.cost}
                            onClick={() => confirm(i, "buy")}
                          >
                            {i.cost} coins
                          </button>
                        ))}
                      {i.ngn && (
                        <button
                          disabled={!w || busy || mode === "off"}
                          onClick={() => confirm(i, "checkout")}
                        >
                          {mode === "test" ? "Test · " : ""}
                          {cash(i.ngn)}
                        </button>
                      )}
                    </>
                  )}
                </article>
              );
            })}
        </div>
        <footer>
          Coins and gifts have no cash value. No transfers or withdrawals. Daily
          bonuses reset at midnight in Lagos.
        </footer>
        <dialog className="giftPicker" ref={dialog}>
          {order && (
            <>
              <h3>{order.item.name}</h3>
              <p>
                {order.action === "buy"
                  ? "Spend " + order.item.cost + " coins?"
                  : (mode === "test"
                      ? "Test checkout for "
                      : "One-time payment of ") +
                    cash(order.item.ngn) +
                    " via Paystack?"}
              </p>
              <button onClick={() => dialog.current.close()}>Cancel</button>
              <button
                disabled={busy}
                onClick={() => {
                  dialog.current.close();
                  act(order.action, order.item.id);
                }}
              >
                Confirm
              </button>
            </>
          )}
        </dialog>
      </div>
    </main>
  );
}
