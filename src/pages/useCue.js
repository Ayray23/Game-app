import { useEffect, useRef, useState } from "react";

// Measure in screen pixels, including the raised end of the 3D cue.
export function useCue({
  renderer,
  canvas,
  ball,
  angle,
  onPoint,
  onStrike,
  placing,
  turnKey,
  nudge,
}) {
  const active = useRef(null);
  const [meter, setMeter] = useState(null);
  function cancel() {
    active.current = null;
    setMeter(null);
  }
  useEffect(() => {
    cancel();
    const key = (e) => {
      if (e.key === "Escape") cancel();
    };
    window.addEventListener("blur", cancel);
    window.addEventListener("resize", cancel);
    window.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", cancel);
    return () => {
      window.removeEventListener("blur", cancel);
      window.removeEventListener("resize", cancel);
      window.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", cancel);
    };
  }, [turnKey, !!onStrike]);
  function coords(e) {
    const r = canvas.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  function grip() {
    const [x, y] = renderer.current.screen(...ball);
    const [tx, ty] = renderer.current.screen(
      ball[0] - Math.cos(angle) * 45,
      ball[1] - Math.sin(angle) * 45,
      3.38,
    );
    const length = Math.hypot(tx - x, ty - y);
    return { x, y, length, dx: (tx - x) / length, dy: (ty - y) / length };
  }
  function charge(g, power) {
    g.power = power;
    const w = canvas.current.clientWidth,
      h = canvas.current.clientHeight;
    setMeter({
      power,
      x: Math.max(73, Math.min(w - 73, g.x)),
      y: g.y > 83 ? g.y - 58 : Math.min(h - 26, g.y + 58),
    });
  }
  function down(e) {
    if (!onPoint || !e.isPrimary || e.button !== 0 || active.current) return;
    const [a, b] = coords(e);
    if (placing) {
      onPoint(renderer.current.point(a, b), true);
      return;
    }
    const g = grip();
    const along = (a - g.x) * g.dx + (b - g.y) * g.dy;
    const side = Math.abs((a - g.x) * g.dy - (b - g.y) * g.dx);
    const pad = e.pointerType === "touch" ? 24 : 15;
    const pull = along >= -pad * 0.65 && along <= g.length + pad && side < pad;
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = canvas.current.getBoundingClientRect();
    const room = Math.min(
      g.dx > 0
        ? (r.right - e.clientX) / g.dx
        : (e.clientX - r.left) / -g.dx || Infinity,
      g.dy > 0
        ? (r.bottom - e.clientY) / g.dy
        : (e.clientY - r.top) / -g.dy || Infinity,
    );
    active.current = {
      ...g,
      id: e.pointerId,
      pull,
      a,
      b,
      power: 0,
      range: Math.max(
        22,
        Math.min(145, r.width * 0.29, r.height * 0.29, room * 0.83),
      ),
    };
    if (pull) charge(active.current, 0);
    else onPoint(renderer.current.point(a, b), true);
  }
  function move(e) {
    const g = active.current;
    if (!g || g.id !== e.pointerId || !onPoint) return;
    const [x, y] = coords(e);
    if (!g.pull) {
      onPoint(renderer.current.point(x, y), false);
      return;
    }
    const distance = (x - g.a) * g.dx + (y - g.b) * g.dy;
    // A lateral drag adjusts aim only before the backswing begins.
    const across = (y - g.b) * g.dx - (x - g.a) * g.dy;
    if (
      !g.locked &&
      Math.abs(across) > 4 &&
      Math.abs(across) > Math.max(0, distance)
    ) {
      nudge(across * 0.0015);
      g.a = x;
      g.b = y;
      return;
    }
    if (distance > 6) g.locked = true;
    const power = Math.min(1, Math.max(0, (distance - 5) / g.range));
    charge(g, power < 0.05 ? 0 : power);
  }
  function up(e) {
    const g = active.current;
    if (!g || e.pointerId !== g.id) return;
    if (g.pull) move(e);
    cancel();
    if (g.power >= 0.05 && onStrike) onStrike(g.power);
  }
  function keyDown(e) {
    if (!onStrike || placing || (e.repeat && e.code === "Space")) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (active.current) return;
      const g = (active.current = {
        ...grip(),
        key: true,
        start: performance.now(),
      });
      function update() {
        if (active.current !== g) return;
        charge(g, Math.min(1, (performance.now() - g.start) / 1200));
        if (g.power < 1) requestAnimationFrame(update);
      }
      update();
    } else if (
      !active.current &&
      ["ArrowLeft", "ArrowRight"].includes(e.code)
    ) {
      e.preventDefault();
      nudge((e.shiftKey ? 0.003 : 0.025) * (e.code === "ArrowLeft" ? -1 : 1));
    }
  }
  function keyUp(e) {
    const g = active.current;
    if (e.code !== "Space" || !g?.key) return;
    cancel();
    if (g.power >= 0.05 && onStrike) onStrike(g.power);
  }
  function abort(e) {
    if (active.current?.id === e.pointerId) cancel();
  }
  return {
    meter,
    handlers: {
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: up,
      onPointerCancel: abort,
      onLostPointerCapture: abort,
      onBlur: cancel,
      onKeyDown: keyDown,
      onKeyUp: keyUp,
    },
  };
}
