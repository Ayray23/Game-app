import {VIP,Gifts} from "../Market";
import React, { useState, useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { io } from "socket.io-client";
import { getNetworkProfile } from "../lib/networkProfile";
import { createReliableMoveSender } from "../lib/reliableMove";
import { createMatchSession, findSeat, moveStore } from "../lib/seatSession";
import { SeatNotice, HoldNotice } from "../component/MatchNotices";
import { useAuth } from "../context/AuthContext";
import VoiceChat from "../component/VoiceChat";
import InviteFriend from "../hub/InviteFriend";
import QuickMatch from "../hub/QuickMatch";
import { storageKey, write } from "../lib/playerApi";
import { choose, play, start, winning } from "../lib/four.mjs";
import "./onlineArena.css";
import "./four.css";
import GameLobbyArt from "../component/GameLobbyArt";
import GameHubLoader from "../component/GameHubLoader";
const endpoint = import.meta.env.DEV
  ? "http://localhost:5000"
  : import.meta.env.VITE_SOCKET_URL ||
    "https://game-server-1-sxiw.onrender.com";
function Board({ game, move, enabled }) {
  const line = winning(game.board);
  return (
    <div className="fourGrid" data-side={game.currentTurn}>
      {Array.from({ length: 7 }, (_, c) => (
        <button
          key={c}
          aria-label={"Drop in column " + (c + 1)}
          disabled={!enabled || game.board[c] !== null}
          onClick={() => move(c)}
        >
          {Array.from({ length: 6 }, (_, row) => {
            const i = row * 7 + c;
            return (
              <i
                key={i}
                data-disc={game.board[i]}
                className={
                  (line.includes(i) ? "gold " : "") +
                  (i === game.last ? "recent" : "")
                }
              />
            );
          })}
        </button>
      ))}
    </div>
  );
}
function Arena({ game, move, enabled, names, label, children }) {
  return (
    <section className="fourArena">
      <div className="fourScore">
        {[0, 1].map((i) => (
          <div
            key={i}
            className={
              game.currentTurn === i && game.status === "playing"
                ? "active"
                : ""
            }
          >
            <i data-disc={i} />
            <span>{names[i]}</span>
            <strong>{game.scores[i] || 0}</strong>
          </div>
        ))}
      </div>
      <div className="fourTurn" role="status">
        Round {game.round} ·{" "}
        {game.status === "finished"
          ? (game.draw ? "Draw" : names[game.winner] + " won!") +
            " · Next round shortly"
          : label}
      </div>
      <Board
        game={game}
        move={move}
        enabled={enabled && game.status === "playing"}
      />
      {children}
    </section>
  );
}
function saved(key) {
  try {
    const a = JSON.parse(localStorage.getItem(storageKey(key)));
    if (
      Array.isArray(a) &&
      a.length === 2 &&
      a.every((n) => Number.isSafeInteger(n) && n >= 0)
    )
      return a;
  } catch { /* optional feature unavailable */ }
  return [0, 0];
}
function Local({ solo, level }) {
  const key = solo ? "fourSolo" : "fourLocal";
  const [game, set] = useState(() => start(1, saved(key)));
  const [error, warn] = useState("");
  const bot = solo && game.currentTurn === 1;
  useEffect(() => {
    if (game.status === "finished") {
      try {
        write(key, game.scores);
      } catch {
        warn("Storage unavailable. Scores are in memory only.");
      }
      const timer = setTimeout(
        () => set(start(game.round + 1, game.scores)),
        4000,
      );
      return () => clearTimeout(timer);
    }
    if (bot) {
      const timer = setTimeout(
        () => set(play(game, choose(game.board, level))),
        480,
      );
      return () => clearTimeout(timer);
    }
  }, [game, bot, key, level]);
  const names = solo ? ["You", level + " CPU"] : ["Coral", "Gold"];
  return (
    <Arena
      game={game}
      names={names}
      enabled={!bot}
      move={(c) => set((g) => (solo && g.currentTurn === 1 ? g : play(g, c)))}
      label={
        bot
          ? "Thinking…"
          : solo
            ? "Your turn"
            : names[game.currentTurn] + " to play"
      }
    >
      <div>
        {error || "Connect four horizontally, vertically or diagonally."}
      </div>
      <button
        onClick={() => {
          if (window.confirm("Clear these scores and restart?")) {
            set(start());
            try {
              write(key, [0, 0]);
            } catch {
              warn("Could not save reset.");
            }
          }
        }}
      >
        Reset series
      </button>
    </Arena>
  );
}
export function Online({ initial, Table }) {
 const [vip,setVip]=useState(false);
 const kind=Table?"pool":"connect4";
 const Surface=Table||Arena;
  const { user, profile } = useAuth();
  const [socket] = useState(() =>
    io(endpoint, { autoConnect: false, forceNew: true, reconnectionDelay: getNetworkProfile().reconnectDelay, reconnectionDelayMax: 15000, timeout: getNetworkProfile().requestTimeoutMs }),
  );
  const [name, setName] = useState(
    profile?.username || user?.displayName || "",
  );
  const [room, code] = useState(initial);
  const [game, set] = useState(null),
    [error, warn] = useState(""),
    [ready, online] = useState(false),
    [busy, wait] = useState(false),
    [moveStatus, setMoveStatus] = useState(""),
    [seatNotice, setSeatNotice] = useState(null);
  const session = useRef(null);
  const [messages, chat] = useState([]),
    [open, toggle] = useState(false),
    [text, type] = useState(""),
    [copied, copy] = useState("");
  const log = useRef(),
    pending = useRef(),
    moveSender = useRef(null);
  useEffect(() => {
    let live = true;
    moveSender.current = createReliableMoveSender(socket, {
      timeoutMs: getNetworkProfile().requestTimeoutMs,
      store: moveStore(kind),
      joinEvents: ["roomCreated", "roomJoined"],
      onStatus: ({ state, detail }) => {
        if (!live) return;
        if (state === "confirmed") setMoveStatus("");
        else if (state === "rejected") {
          setMoveStatus("");
          warn(detail === "NOT_IN_ROOM" ? "Your room session ended. Please rejoin." : "That move was not accepted. The board has been refreshed.");
        } else setMoveStatus(state === "sending" ? "Sending move…" : "Waiting for the server to confirm your move…");
      },
    });
    const clear = () => {
      clearTimeout(pending.current);
      wait(false);
    };
    const seat = createMatchSession(socket, {
      kind,
      wantedRoom: initial,
      getToken: (force) => user?.getIdToken(force),
      onNotice: (next) => {
        if (!live) return;
        if (next === "taken") { moveSender.current?.release(); setMoveStatus(""); }
        setSeatNotice(next);
      },
    });
    session.current = seat;
    const exit = (reason) => {
      clear();
      seat.leave();
      if (moveSender.current?.clear()) reason += " Your last move could not be delivered.";
      setMoveStatus("");
      set(null);
      chat([]);
      type("");
      toggle(false);
      copy("");
      warn(reason);
    };
    socket.on("connect", () => {
      online(true);
      warn("");
    });
    socket.on("connect_error", () => warn("Connection unavailable. Retrying…"));
    socket.on("disconnect", () => {
      online(false);
      clear();
      if (!seat.hasSeat()) exit("Connection lost. Rejoin the room.");
    });
    socket.on("seatExpired", () => exit("Room expired. Please rejoin."));
    socket.on("game-state", (g) => {
      clear();
      set(g);
      warn("");
    });
    socket.on("errorMessage", (msg) => {
      clear();
      warn(msg);
      if (msg.includes("timed out")) exit(msg);
    });
    socket.on("playerLeft", () => {
      chat([]);
      type("");
      if (!seat.hasSeat()) exit("Opponent left the match.");
    });
    socket.on("roomHistory", chat);
    socket.on("chat-message", (m) => chat((old) => [...old.slice(-49), m]));
    socket.connect();
    return () => {
      live = false;
      moveSender.current?.clear();
      moveSender.current?.dispose();
      moveSender.current = null;
      clearTimeout(pending.current);
      // Leaving on purpose frees the seat; a refresh or closure never runs this.
      seat.leave();
      seat.dispose();
      socket.off();
      socket.disconnect();
    };
  }, [socket, user, kind, initial]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, open]);
  function enter(create) {
    if (!name.trim()) return warn("Choose a display name.");
    if (!create && !/^[A-Z0-9]{4,8}$/.test(room.trim()))
      return warn("Enter a valid room code.");
    wait(true);
    warn("");
    pending.current = setTimeout(() => {
      wait(false);
      warn("Room request timed out. Try again.");
    }, getNetworkProfile().requestTimeoutMs);
    socket.emit(create ? "createRoom" : "joinRoom", {
      roomId: create
        ? crypto.randomUUID().slice(0, 6).toUpperCase()
        : room.trim(),
      name: name.trim(),
      game: kind,vip,
    });
  }
  if (!game)
    return (
      <form
        className="fourPanel"
        onSubmit={(e) => {
          e.preventDefault();
          enter(false);
        }}
      >
        <h2>{initial ? "Join a friend" : "Play online"}</h2>
        <label>
          Display name
          <input
            placeholder="Your name"
            value={name}
            maxLength={20}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {!initial&&<VIP value={vip} change={setVip}/>}
        <QuickMatch game={kind} user={user} />
        {!initial && (
          <button
            className="bright"
            type="button"
            disabled={!ready || busy}
            onClick={() => enter(true)}
          >
            Create room
          </button>
        )}
        <label>
          Room code
          <input
            value={room}
            maxLength={8}
            placeholder="Enter code"
            onChange={(e) => code(e.target.value.toUpperCase())}
          />
        </label>
        <button disabled={!ready || busy}>Join room</button>
        <SeatNotice notice={seatNotice} onTakeOver={() => session.current?.takeOver()} onFresh={() => { session.current?.startFresh(); setSeatNotice(null); }} />
        <small role="status">
          {error || (!ready ? "Connecting…" : busy ? "Opening room…" : "")}
        </small>
      </form>
    );
  const { roomId, players, currentTurn, status } = game;
  const me = players.find((p) => p.id === socket.id)?.slot;
  const mine = me === currentTurn;
  const link = location.origin + (Table?"/pool?room=":"/connect-four?room=") + roomId;
  const names = [0, 1].map(
    (i) => (players[i]?.name || "Waiting…") + (i === me ? " (you)" : ""),
  );
  function send(e) {
    e.preventDefault();
    if (!socket.connected || !text.trim()) return;
    socket.emit("chat-message", { roomId, text: text.trim() });
    type("");
  }
  return (
    <div className="fourOnline">
      <Surface
        strike={Table?shot=>{moveSender.current?.send("game-action",{roomId,action:"strike",payload:{...shot,round:game.round,seq:game.pool.seq}})}:undefined}
        game={game}
        names={names}
        label={
          !ready
            ? "Reconnecting…"
            : status === "waiting"
              ? "Waiting for a friend"
              : mine
                ? "Your turn"
                : "Opponent’s turn"
        }
        enabled={ready && mine && !moveStatus}
        move={(col) => {
          moveSender.current?.send("game-action", {
            roomId,
            action: "drop",
            payload: {
              col,
              round: game.round,
              ply: game.board.filter((v) => v !== null).length,
            },
          });
        }}
      >
        <div className="fourTools">
          <b>{game.vip?"VIP · ":""}Room {roomId}</b>
          {status === "waiting" && (
            <>
              <InviteFriend roomId={roomId} game={kind} />
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    copy("Link copied");
                  } catch {
                    copy(link);
                  }
                }}
              >
                Copy link
              </button>
              <small>{copied}</small>
            </>
          )}
        </div>
        {status !== "waiting" && ready && (
          <VoiceChat socket={socket} roomId={roomId} players={players} />
        )}
        <SeatNotice notice={seatNotice} onTakeOver={() => session.current?.takeOver()} onFresh={() => { session.current?.startFresh(); setSeatNotice(null); }} />
        <HoldNotice ms={players.find((p) => p.id !== socket.id)?.awayMs ?? null} />
        {moveStatus && <small role="status">{moveStatus}</small>}
        {error && <small role="alert">{error}</small>}
      </Surface>
      <button className="fourFloat" onClick={() => toggle(true)}>
        Chat · {messages.length}
      </button>
      <aside className={"fourChat " + (open ? "shown" : "")}>
        <header>
          Match chat{players.length===2&&<Gifts socket={socket} roomId={roomId}/>}<button onClick={() => toggle(false)}>Close</button>
        </header>
        <div ref={log} role="log">
          {messages.map((m) => (
            <p key={m.id}>
              <b>{m.name}</b> {m.text}
            </p>
          ))}
        </div>
        <form onSubmit={send}>
          <input
            aria-label="Message"
            placeholder="Message…"
            value={text}
            maxLength={300}
            onChange={(e) => type(e.target.value)}
          />
          <button disabled={!ready}>Send</button>
        </form>
      </aside>
    </div>
  );
}
export default function ConnectFour() {
  const [params, change] = useSearchParams();
  const initial = params.get("room")?.trim().toUpperCase() || "";
  const [mode, select] = useState(() => ["local", "solo", "computer"].includes(params.get("mode")) ? params.get("mode") : findSeat("connect4") ? "online" : ""),
    [level, pick] = useState(() => ["Easy", "Standard", "Expert"].includes(params.get("level")) ? params.get("level") : "Standard");
  const { loading } = useAuth();
  const view = initial ? "online" : mode;
  return (
    <main className="four">
      <nav>
        {view ? (
          <button
            onClick={() => {
              change({}, { replace: true });
              select("");
            }}
          >
            ← Modes
          </button>
        ) : (
          <Link to="/">← GameHub</Link>
        )}
        <strong>Connect Four</strong>
      </nav>
      {loading ? (
        <GameHubLoader game="connect4" />
      ) : !view ? (
        <section className="poolIntro fourIntro">
          <div className="fourIntro-copy">
            <small className="fourIntro-kicker">GAMEHUB / CLASSIC STRATEGY</small>
            <h1>Connect <em>Four</em></h1>
            <p>Drop a disc. Line up four in any direction. Outsmart your opponent.</p>
            {[
              ["online", "Online", "Invite a friend or join a room"],
              ["local", "Pass and play", "Two players on this device"],
              ["computer", "Play computer", "Choose your difficulty"],
            ].map(([id, title, desc]) => (
              <button className="fourMode" key={id} onClick={() => select(id)}>
                <span>{title}<small>{desc}</small></span><b>→</b>
              </button>
            ))}
          </div>
          <GameLobbyArt type="connect4" />
        </section>
      ) : view === "computer" ? (
        <section className="fourPanel">
          <h2>Choose your opponent</h2>
          {["Easy", "Standard", "Expert"].map((l, i) => (
            <button
              key={l}
              className="fourMode"
              onClick={() => {
                pick(l);
                select("solo");
              }}
            >
              {l}
              <small>
                {
                  [
                    "Relaxed practice",
                    "Blocks threats and sets traps",
                    "Plans six moves ahead",
                  ][i]
                }
              </small>
            </button>
          ))}
        </section>
      ) : view === "online" ? (
        <Online key={initial} initial={initial} />
      ) : (
        <Local solo={view === "solo"} level={level} />
      )}
    </main>
  );
}
