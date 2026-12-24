import {useMarket} from "../Market";
import { useCue } from "./useCue";
import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Online } from "./connectfour";
import { findSeat } from "../lib/seatSession";
import {
  pockets,
  rack,
  simulate,
  place,
  computer,
  targets,
} from "../lib/pool.mjs";
import { view, color } from "../lib/poolView";
import { storageKey } from "../lib/playerApi";
import "./pool.css";
function Stage({
  hero = false,
  pool,
  rolling,
  angle = 0,
  onStrike,
  placing,
  nudge,
  round,
  top = false,
  show = true,
  cue,
  onPoint,
  muted,
}) {
  const {wallet}=useMarket();
  const gold=wallet?.equipped.pool==="gold",blue=wallet?.equipped.felt==="mint";
  const canvas = useRef(),
    renderer = useRef(),
    audio = useRef(),
    soundOn = useRef(),
    current = useRef();
  soundOn.current = !muted;
  const fired = useRef(false);
  const sent = useRef(null);
  const { meter, handlers } = useCue({
    renderer,
    canvas,
    ball: cue || pool.balls[0],
    angle,
    onPoint,
    onStrike: onStrike
      ? (p) => {
          fired.current = true;
          sent.current = performance.now();
          onStrike(p);
        }
      : null,
    placing,
    nudge,
    turnKey: round + ":" + pool.seq,
  });
  const power = meter?.power || 0;
  useEffect(() => {
    if (!rolling) {
      fired.current = false;
      sent.current = null;
    }
  }, [pool.seq, round, rolling]);

  useEffect(() => {
    const target = canvas.current;
    renderer.current = view(target,{gold,blue});
    const resize = new ResizeObserver(() =>
      renderer.current.draw(current.current),
    );
    resize.observe(target);
    return () => {
      resize.disconnect();
      renderer.current.dispose();
      audio.current?.close();
      audio.current = null;
    };
  }, [gold,blue]);
  useEffect(() => {
    const positions = pool.balls.slice();
    if (cue) positions[0] = cue;
    const props = { positions, angle, power, show, top, reset: pool.seq === 0 };
    const draw = (frame) => {
      current.current = frame;
      renderer.current.draw(frame);
    };
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (hero) {
      let frame,
        last = -100;
      const orbit = (t) => {
        if (t - last > 40) {
          draw({ ...props, hero: t / 1000, show: false });
          last = t;
        }
        if (!reduce) frame = requestAnimationFrame(orbit);
      };
      orbit(0);
      return () => cancelAnimationFrame(frame);
    }
    if (!rolling) {
      draw({ ...props, pull: power ? 1 : 0, pulling: true });
      return;
    }
    const { frames, events } = simulate(pool, rolling.shot, true);
    const drops = [];
    frames.forEach((frame, i) => {
      if (!i) return;
      frame.forEach((p, n) => {
        const prev = frames[i - 1][n];
        if (!p && prev) {
          const dest = pockets.find(
            (h) => Math.hypot(h[0] - prev[0], h[1] - prev[1]) < 6,
          );
          if (dest) drops.push({ n, prev, dest, at: i / 60 });
        }
      });
    });
    const own = fired.current && performance.now() - sent.current < 3500;
    const start = performance.now() - (rolling.elapsed || 0) - (own ? 150 : 0);
    let raf,
      cursor = 0,
      hit = false;
    function tick(now) {
      const ms = Math.max(0, now - start);
      const shot = rolling.shot;
      if (ms < 200) {
        draw({
          ...props,
          angle: shot.angle,
          power: shot.power,
          show: true,
          pull: ms < 150 ? ms / 150 : (200 - ms) / 50,
          positions: pool.hand ? [shot.cue, ...pool.balls.slice(1)] : positions,
        });
      } else {
        if (!hit) {
          hit = true;
          tone("hit", 0.85);
        }
        const sec = (ms - 200) / 1000,
          i = Math.min(frames.length - 1, Math.floor(sec * 60));
        while (cursor < events.length && events[cursor][0] <= sec) {
          const [at, type, v] = events[cursor++];
          if (sec - at < 0.05) tone(type, v);
        }
        const scene = frames[i].slice();
        for (const { n, prev, dest, at } of drops) {
          const f = (sec - at) * 6;
          if (f >= 0 && f < 1)
            scene[n] = [
              prev[0] + (dest[0] - prev[0]) * f,
              prev[1] + (dest[1] - prev[1]) * f,
              f * f,
            ];
        }
        const zoom =
          pool.seq || reduce || top
            ? 0
            : Math.sin(Math.PI * Math.min(1, sec / 1.45)) ** 2;
        draw({ ...props, positions: scene, show: false, reset: false, zoom });
        if (i === frames.length - 1) return;
      }
      raf = requestAnimationFrame(tick);
    }
    function tone(type, v) {
      const ctx = audio.current;
      if (!ctx || !soundOn.current) return;
      const o = ctx.createOscillator(),
        gain = ctx.createGain(),
        t = ctx.currentTime;
      o.type = "triangle";
      o.frequency.value = type === "hit" ? 1050 : type === "pot" ? 200 : 380;
      o.frequency.exponentialRampToValueAtTime(85, t + 0.055);
      gain.gain.value = v * 0.13;
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        t + (type === "pot" ? 0.19 : 0.065),
      );
      o.connect(gain);
      gain.connect(ctx.destination);
      o.start();
      o.stop(t + 0.2);
    }
    tick(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [hero, pool, angle, power, rolling, top, show, cue,gold,blue]);
  useEffect(() => {
    const enable = () => {
      if (window.AudioContext && !audio.current) {
        audio.current = new AudioContext();
        audio.current.resume().catch(() => {});
      }
    };
    window.addEventListener("pointerdown", enable, { once: true });
    return () => window.removeEventListener("pointerdown", enable);
  }, []);
  return (
    <>
      <canvas
        ref={canvas}
        tabIndex={onPoint ? 0 : -1}
        aria-label="Pool table. Aim on the felt, pull the cue back and release. Keyboard: arrows to aim, hold and release Space to shoot."
        {...handlers}
      />
      {meter && (
        <div
          className="cueMeter"
          style={{ left: meter.x, top: meter.y }}
          role="meter"
          aria-label="Shot power"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(meter.power * 100)}
        >
          <b>
            {meter.power ? Math.round(meter.power * 100) + "%" : "Pull back"}
          </b>
          <div>
            <i style={{ width: meter.power * 100 + "%" }} />
          </div>
        </div>
      )}
    </>
  );
}
function Table({ game, names, enabled, label, strike, children }) {
  const { pool: g, rolling, round, status } = game;
  const [angle, aim] = useState(0),
    options = useRef(),
    [spin, setSpin] = useState(0),
    [top, camera] = useState(false),
    [cue, put] = useState(null),
    [placing, position] = useState(false),
    [muted, mute] = useState(false),
    [hint, warn] = useState("");
  const can = enabled && !rolling && status === "playing";
  useEffect(() => {
    put(null);
    position(g.hand);
    warn("");
    setSpin(0);

    const [x, y] = g.balls[0],
      p = g.balls[targets(g)[0]];
    aim(!g.seq || !p ? 0 : Math.atan2(p[1] - y, p[0] - x));
  }, [g.seq, round, status]);
  function point(p, down) {
    if (placing) {
      if (!down) return;
      if (!place(g.balls, p)) return warn("Choose an empty spot on the felt");
      put(p);
      position(false);
      warn("");
      return;
    }
    const [x, y] = cue || g.balls[0];
    if (Math.hypot(p[1] - y, p[0] - x) > 0.6)
      aim(Math.atan2(p[1] - y, p[0] - x));
  }
  const turn = g.turn;
  const nudge = (n) => aim((a) => Math.atan2(Math.sin(a + n), Math.cos(a + n)));
  return (
    <section className="poolTable">
      <div className="poolHud">
        {names.map((name, i) => (
          <div key={i} className={turn === i ? "atTable" : ""}>
            <strong>{game.scores[i] || 0}</strong>
            <div>
              <b>{name}</b>
              <small>
                {g.groups[i] || "Open table"}{" "}
                {g.groups[i] &&
                  Array.from(
                    { length: 7 },
                    (_, k) => k + (g.groups[i] === "Solids" ? 1 : 9),
                  ).map(
                    (id) =>
                      g.balls[id] && (
                        <i key={id} style={{ background: color(id) }} />
                      ),
                  )}
              </small>
            </div>
          </div>
        ))}
      </div>
      <div className="poolStatus" role="status">
        {status === "finished"
          ? names[game.winner] + " wins · " + g.note
          : rolling
            ? "Shot in motion"
            : status === "waiting"
              ? label
              : hint ||
                [
                  label,
                  placing && can ? "Tap felt to place white" : g.note,
                  targets(g)[0] === 8 ? "On the eight" : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
      </div>
      <div className="poolScene">
        <Stage
          pool={g}
          rolling={rolling}
          show={can && !placing}
          angle={angle}
          round={round}
          nudge={nudge}
          placing={placing}
          onStrike={
            can && !placing
              ? (power) =>
                  strike({ angle, power, spin, cue: cue || g.balls[0] })
              : null
          }
          cue={cue}
          top={top}
          muted={muted}
          onPoint={can ? point : null}
        />
      </div>
      <div className="cueBar">
        <span>
          {can
            ? placing
              ? "Tap a clear spot to place the white ball"
              : "Aim on the felt · Pull the cue back · Release"
            : "8-Ball Pool"}
        </span>
        <button
          aria-label="Table settings"
          onClick={() => options.current.showModal()}
        >
          Settings
        </button>
      </div>
      <dialog className="poolRules cueOptions" ref={options}>
        <h2>Table settings</h2>
        <button onClick={() => camera(!top)} disabled={!!rolling}>
          {top ? "3D view" : "Overhead"}
        </button>
        <button onClick={() => mute(!muted)}>
          {muted ? "Unmute FX" : "Mute FX"}
        </button>
        {can && g.hand && (
          <button
            onClick={() => {
              options.current.close();
              position(!placing);
              warn("");
            }}
          >
            {placing ? "Use spot" : "Reposition"}
          </button>
        )}
        <label>
          Spin · {spin === 0 ? "Centre" : spin > 0 ? "Follow" : "Draw"}
          <input
            aria-label="Spin"
            type="range"
            min="-1"
            max="1"
            step=".1"
            value={spin}
            disabled={!can}
            onChange={(e) => setSpin(+e.target.value)}
          />
        </label>
        <button onClick={() => options.current.close()}>Done</button>
      </dialog>
      {children}
    </section>
  );
}
function Local({ cpu }) {
  const key = storageKey(cpu ? "poolCPU" : "poolPair");
  const [game, set] = useState(() => {
    let scores = [0, 0];
    try {
      const a = JSON.parse(localStorage.getItem(key));
      if (
        Array.isArray(a) &&
        a.length === 2 &&
        a.every((n) => Number.isSafeInteger(n) && n >= 0)
      )
        scores = a;
    } catch { /* optional feature unavailable */ }
    return { scores, pool: rack(), round: 1, status: "playing" };
  });
  const bot = cpu && game.pool.turn === 1;
  const names = cpu ? ["You", "Computer"] : ["Player 1", "Player 2"];
  function strike(shot) {
    set((old) => (old.rolling ? old : { ...old, rolling: { shot } }));
  }
  useEffect(() => {
    let timer;
    if (game.rolling) {
      const { duration, state } = simulate(game.pool, game.rolling.shot);
      timer = setTimeout(() => {
        const scores = game.scores.slice(),
          winner = state.winner;
        if (winner !== null) {
          scores[winner]++;
          try {
            localStorage.setItem(key, JSON.stringify(scores));
          } catch { /* optional feature unavailable */ }
        }
        set({
          ...game,
          rolling: null,
          pool: state,
          winner,
          scores,
          status: winner === null ? "playing" : "finished",
        });
      }, duration + 230);
    } else if (game.status === "finished")
      timer = setTimeout(
        () =>
          set({
            ...game,
            status: "playing",
            pool: rack(game.round % 2),
            round: game.round + 1,
          }),
        4500,
      );
    else if (bot) timer = setTimeout(() => strike(computer(game.pool)), 1050);
    return () => clearTimeout(timer);
  }, [game, bot, key]);
  return (
    <Table
      game={game}
      names={names}
      label={bot ? "Thinking…" : cpu ? "Your turn" : names[game.pool.turn]}
      enabled={!bot}
      strike={strike}
    />
  );
}
const demo = rack();
export default function Pool() {
  const [params, change] = useSearchParams(),
    [mode, select] = useState(() => (findSeat("pool") ? "online" : "")),
    rules = useRef();
  const initial = params.get("room")?.trim().toUpperCase() || "",
    active = initial ? "online" : mode;
  return (
    <main className={"four pool " + (active ? "inGame" : "")}>
      <nav>
        {active ? (
          <button
            onClick={() => {
              select("");
              change({}, { replace: true });
            }}
          >
            ← Modes
          </button>
        ) : (
          <Link to="/">← GameHub</Link>
        )}
        <strong>8-Ball Pool</strong>
        <button onClick={() => rules.current.showModal()}>How to play</button>
      </nav>
      {!active ? (
        <div className="poolIntro">
          <div>
            <small>GAMEHUB{'\u3000'} /{'\u3000'} CUE SPORTS</small>
            <h1>
              8-Ball <em>Pool</em>
            </h1>
            <p>Pick a table. Take the break.</p>
            {["online", "local", "cpu"].map((id, i) => (
              <button key={id} onClick={() => select(id)}>
                <span>
                  {["Online", "Pass and play", "Play computer"][i]}
                  <small>
                    {
                      [
                        "Create a room or join friends",
                        "Two players on one device",
                        "Practise against the house",
                      ][i]
                    }
                  </small>
                </span>
                →
              </button>
            ))}
          </div>
          <div className="poolDemo">
            <Stage hero pool={demo} />
          </div>
        </div>
      ) : active === "online" ? (
        <Online initial={initial} key={initial} Table={Table} />
      ) : (
        <Local cpu={active === "cpu"} />
      )}
      <dialog ref={rules} className="poolRules">
        <h2>House rules</h2>
        <p>
          Tap or drag on the felt to aim. Slide the stick sideways for fine
          adjustments. Grab the cue stick or white ball and pull straight back.
          The gauge shows your power. Release to shoot, or slide forward to zero
          to cancel.
        </p>
        <p>
          Use Settings for spin, camera and sound. On a keyboard, focus the
          table and use the arrows to aim. Hold Shift for fine adjustments. Hold
          Space to build power, release to shoot or press Escape to cancel.
        </p>
        <p>
          Your first legal pot assigns solids (1–7) or stripes (9–15), including
          on the break. Sink one of yours to keep shooting. Clear your group,
          then sink the 8 in any pocket to win.
        </p>
        <p>
          Hit your group first. A scratch, miss, wrong first contact or no rail
          after contact without a pot gives your opponent ball in hand. Tap a
          clear spot to place the white ball.
        </p>
        <p>
          An early 8 or a foul while sinking it loses the rack. On the break the
          8 is re-spotted. The next rack starts automatically.
        </p>
        <button onClick={() => rules.current.close()}>Got it</button>
      </dialog>
    </main>
  );
}
