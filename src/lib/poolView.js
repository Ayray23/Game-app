import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { R, pockets } from "./pool.mjs";
import { getNetworkProfile } from "./networkProfile.js";
const colors = [
  "#fff8eb",
  "#ffbc14",
  "#135acc",
  "#e62938",
  "#7532a4",
  "#ff6815",
  "#008262",
  "#94243b",
  "#11131d",
];
export const color = (i) => colors[i > 8 ? i - 8 : i];
function texture(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function skin(n) {
  return texture(512, 256, (c) => {
    c.fillStyle = n > 8 ? color(0) : color(n);
    c.fillRect(0, 0, 512, 256);
    if (n > 8) {
      c.fillStyle = color(n);
      c.fillRect(0, 70, 512, 116);
    }
    if (n)
      for (const x of [128, 384]) {
        c.fillStyle = "#fffbed";
        c.beginPath();
        c.arc(x, 128, 38, 0, 7);
        c.fill();
        c.fillStyle = "#121621";
        c.font = "900 49px Arial";
        c.textAlign = "center";
        c.fillText(n, x, 145);
        if (n === 6 || n === 9) c.fillRect(x - 10, 150, 20, 3);
      }
  });
}
function guide(balls, angle) {
  const [x, y] = balls[0],
    dx = Math.cos(angle),
    dy = Math.sin(angle);
  let length = Math.min(
      ((dx > 0 ? 1 : -1) * (50 - R) - x) / dx,
      dy ? ((dy > 0 ? 1 : -1) * (25 - R) - y) / dy : Infinity,
    ),
    hit;
  for (const p of balls.slice(1))
    if (p) {
      const a = p[0] - x,
        b = p[1] - y,
        t = dx * a + dy * b,
        d = 4 * R * R - (a * dy - b * dx) ** 2;
      if (d >= 0 && t > 0 && t - Math.sqrt(d) < length) {
        length = Math.max(0, t - Math.sqrt(d));
        hit = p;
      }
    }
  const q = [x + dx * length, y + dy * length];
  return [q, hit && hit.map((n, i) => n + (n - q[i]) * 3)];
}
export function view(canvas,{gold,blue}={}) {
  const network = getNetworkProfile();
  const lowPower = network.saveData || ["constrained", "limited"].includes(network.tier) ||
    (navigator.deviceMemory && navigator.deviceMemory <= 4) ||
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  const gl = canvas.getContext("webgl2", { antialias: !lowPower, alpha: true });
  if (!gl) return flat(canvas, lowPower, { gold, blue });
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: !lowPower,
  });
  renderer.setPixelRatio(Math.min(lowPower ? 1 : 1.5, devicePixelRatio || 1));
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-65, 65, 38, -38, 0.1, 600);
  scene.add(new T.HemisphereLight(0xfff7ef, 0x937f89, 1.68));
  for (const [x, y, z, p] of [
    [-33, 85, -30, 2.05],
    [45, 32, 54, 0.72],
  ]) {
    const light = new T.DirectionalLight(0xffffff, p);
    light.position.set(x, y, z);
    scene.add(light);
  }
  function mesh(geometry, material, x, y, z, parent = scene) {
    const m = new T.Mesh(
      geometry,
      material.isMaterial
        ? material
        : new T.MeshPhongMaterial({ color: material, shininess: 46 }),
    );
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  const box = (x, y, z, w, h, d, mat, r = 0.4) =>
    mesh(new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z);
  const disk = (x, y, z, r, h, col) =>
    mesh(new T.CylinderGeometry(r, r, h, lowPower ? 20 : 48), col, x, y, z);
  const wood = new T.MeshPhongMaterial({
    map: texture(lowPower ? 512 : 1024, lowPower ? 128 : 256, (c, w, h) => {
      c.fillStyle = "#52291f";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < (lowPower ? 500 : 2400); i++) {
        c.fillStyle = i % 2 ? "#f5aa6521" : "#140d181f";
        c.fillRect(
          Math.random() * w,
          Math.random() * h,
          Math.random() * 500,
          0.6,
        );
      }
    }),
  });
  const felt = new T.MeshLambertMaterial({
    map: texture(lowPower ? 768 : 1536, lowPower ? 384 : 768, (c, w, h) => {
      const grad = c.createRadialGradient(
        w * 0.45,
        h * 0.48,
        0,
        w * 0.5,
        h * 0.5,
        w * 0.6,
      );
      grad.addColorStop(0, blue?"#3476be":"#178b75");
      grad.addColorStop(0.7, blue?"#113568":"#086554");
      grad.addColorStop(1, blue?"#07162e":"#032d2d");
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < (lowPower ? 30000 : 220000); i++) {
        c.fillStyle = i % 2 ? "#e0ffe411" : "#00192815";
        c.fillRect(Math.random() * w, Math.random() * h, 1.6, 1);
      }
      c.fillStyle = "#ebffe53b";
      c.fillRect(w / 4, 0, 1, h);
      for (const x of [0.25, 0.74]) {
        c.beginPath();
        c.arc(w * x, h / 2, 5, 0, 7);
        c.fill();
      }
    }),
  });
  box(0, -4, 0, 113, 5, 63, 0x171823, 2);
  box(0, -2.6, 0, 112.6, 0.55, 62.6, 0xd39952);
  box(0, -0.8, 0, 112, 3.7, 62, wood, 1.6);
  box(0, 1, 0, 101, 0.35, 51, felt, 0.1);
  const base = 1.18,
    cy = base + R;
  const brass = 0xdba964;
  for (const s of [-1, 1]) {
    for (const t of [-1, 1])
      box(t * 25, 1.75, s * 26, 43.6, 2, 2.45, 0x075246, 0.36);
    box(s * 51, 1.75, 0, 2.45, 2, 43.4, 0x075246, 0.36);
    for (const t of [-1, 1]) box(t * 25, 1.13, s * 30, 43, 0.2, 0.18, brass);
    box(s * 55, 1.13, 0, 0.17, 0.2, 43, brass);
    for (const k of [-3, -2, -1, 1, 2, 3])
      box(
        12.5 * k,
        1.18,
        s * 28.65,
        0.68,
        0.16,
        0.68,
        0xffedbc,
        0.04,
      ).rotation.y = 0.785;
    for (const k of [-1, 0, 1])
      box(
        s * 53.4,
        1.18,
        k * 12.5,
        0.68,
        0.16,
        0.68,
        0xffedbc,
        0.04,
      ).rotation.y = 0.785;
  }
  for (const [x, z] of pockets) {
    disk(x, 1.26, z, 3.85, 0.28, brass);
    disk(x, 1.46, z, 3.56, 0.32, 0x16161c);
    disk(x, 1.65, z, 3.02, 0.15, new T.MeshBasicMaterial({ color: 0x04060b }));
  }
  const shadow = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: texture(128, 128, (c) => {
      const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, "#000e");
      grad.addColorStop(0.5, "#0008");
      grad.addColorStop(1, "#0000");
      c.fillStyle = grad;
      c.fillRect(0, 0, 128, 128);
    }),
  });
  const sphere = new T.SphereGeometry(R, lowPower ? 20 : 36, lowPower ? 14 : 24);
  const balls = Array.from({ length: 16 }, (_, i) => {
    const m = mesh(
      sphere,
      new T.MeshPhongMaterial({
        map: skin(i),
        specular: 0xffffff,
        shininess: 74,
      }),
      0,
      cy,
      0,
    );
    m.rotation.x = -1.04;
    const shade = mesh(new T.PlaneGeometry(5, 5), shadow, 0, base + 0.05, 0);
    shade.rotation.x = -Math.PI / 2;
    return { m, shade };
  });
  const cue = new T.Group();
  scene.add(cue);
  for (const [start, end, r1, r2, c] of [
    [0, 0.38, 0.27, 0.27, 0x4097cb],
    [0.38, 1.5, 0.27, 0.29, 0xffffe2],
    [1.5, 25, 0.29, 0.51, gold?0xffda28:0xf1bc77],
    [25, 26, 0.52, 0.52, brass],
    [26, 45, 0.52, 0.72, gold?0xcf9020:0x181823],
    [32, 33, 0.61, 0.62, brass],
    [34, 34.4, 0.64, 0.64, brass],
  ]) {
    const part = mesh(
      new T.CylinderGeometry(r1, r2, end - start, 24),
      c,
      -(start + end) / 2,
      0,
      0,
      cue,
    );
    part.rotation.z = -Math.PI / 2;
  }
  const aim = new T.Group();
  scene.add(aim);
  const ghost = mesh(
    new T.RingGeometry(R - 0.11, R, 48),
    new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }),
    0,
    cy,
    0,
    aim,
  );
  ghost.rotation.x = -Math.PI / 2;
  const lines = [0xffffff, 0xffd078].map((c) => {
    const l = new T.Line(
      new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
      new T.LineDashedMaterial({
        color: c,
        dashSize: 1,
        gapSize: 0.65,
        transparent: true,
        opacity: 0.87,
      }),
    );
    l.frustumCulled = false;
    aim.add(l);
    return l;
  });
  function line(i, a, b) {
    const l = lines[i];
    l.visible = !!b;
    if (!b) return;
    const pos = l.geometry.attributes.position;
    pos.setXYZ(0, a[0], cy, a[1]);
    pos.setXYZ(1, b[0], cy, b[1]);
    pos.needsUpdate = true;
    l.computeLineDistances();
  }
  const cinema = new T.PerspectiveCamera(34, 1, 0.1, 600);
  let width,
    height,
    tilt = -1,
    lastRender = 0;
  function draw({
    positions,
    angle,
    power,
    show,
    top,
    pulling = false,
    pull = 0,
    reset = false,
    hero = null,
    zoom = 0,
  }) {
    const now = performance.now();
    if (lowPower && now - lastRender < 1000 / 30) return;
    lastRender = now;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (width !== w || height !== h || tilt !== top) {
      width = w;
      height = h;
      tilt = top;
      renderer.setSize(w, h, false);
      const vertical = h > w,
        ratio = w / h,
        scale =
          Math.max(
            (vertical ? 69 : 119) / ratio,
            vertical ? 119 : top ? 69 : 62,
          ) / 2;
      camera.left = -scale * ratio;
      camera.right = scale * ratio;
      camera.top = scale;
      camera.bottom = -scale;
      camera.position.set(
        vertical && !top ? -100 : 0,
        top ? 200 : 170,
        !vertical && !top ? 100 : 0,
      );
      camera.up.set(vertical ? 1 : 0, 0, vertical ? 0 : -1);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    balls.forEach(({ m, shade }, i) => {
      const p = positions[i];
      if (!p) {
        m.visible = shade.visible = false;
        return;
      }
      if (m.visible && !reset) {
        const x = p[0] - m.position.x,
          z = p[1] - m.position.z,
          d = Math.hypot(x, z);
        if (d > 0.0001 && d < 6)
          m.rotateOnWorldAxis(new T.Vector3(z / d, 0, -x / d), d / R);
      } else m.rotation.set(-1.04, 0, 0);
      m.visible = shade.visible = true;
      m.scale.setScalar(1 - (p[2] || 0) * 0.8);
      m.position.set(p[0], cy - (p[2] || 0) * 1.3, p[1]);
      shade.position.set(p[0] + 0.32, base + 0.05, p[1] + 0.38);
    });
    cue.visible = show && !!positions[0];
    aim.visible = cue.visible && (pulling || pull === 0);
    if (cue.visible) {
      const [x, y] = positions[0],
        gap = R + 0.45 + pull * power * 9;
      cue.position.set(
        x - gap * Math.cos(angle),
        cy,
        y - gap * Math.sin(angle),
      );
      cue.rotation.order = "YXZ";
      cue.rotation.y = -angle;
      cue.rotation.z = -0.075;
      const [q, end] = guide(positions, angle);
      line(0, positions[0], q);
      line(1, q, end);
      ghost.position.set(q[0], cy, q[1]);
    }
    if (hero !== null) {
      cinema.aspect = w / h;
      cinema.position.set(
        -19 + Math.sin(hero * 0.32) * 6,
        16 + Math.cos(hero * 0.4) * 2,
        26,
      );
      cinema.lookAt(26, 2, 0);
      cinema.fov = 32 + Math.max(0, 2 - w / h) * 5;
      cinema.updateProjectionMatrix();
      renderer.render(scene, cinema);
    } else {
      camera.zoom = 1 + 0.39 * zoom;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }
  }
  return {
    draw,
    screen(x, z, rise = 0) {
      const v = new T.Vector3(x, cy + rise, z).project(camera);
      return [((v.x + 1) * width) / 2, ((1 - v.y) * height) / 2];
    },
    point(x, y) {
      const ray = new T.Raycaster();
      ray.setFromCamera(
        new T.Vector2((2 * x) / width - 1, 1 - (2 * y) / height),
        camera,
      );
      const p = ray.ray.intersectPlane(
        new T.Plane(new T.Vector3(0, 1, 0), -cy),
        new T.Vector3(),
      );
      return [p.x, p.z];
    },
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      renderer.dispose();
    },
  };
}
// Lightweight overhead renderer for browsers without WebGL2.
function flat(canvas, lowPower = false, { gold, blue } = {}) {
  const c = canvas.getContext("2d");
  const pixelRatio = lowPower ? 1 : 2;
  let scale, vertical, w, h;
  return {
    dispose() {},
    screen(x, y) {
      return vertical
        ? [w / 2 + y * scale, h / 2 - x * scale]
        : [w / 2 + x * scale, h / 2 + y * scale];
    },
    point(x, y) {
      x = (x - w / 2) / scale;
      y = (y - h / 2) / scale;
      return vertical ? [-y, x] : [x, y];
    },
    draw({ positions, angle, show, pull = 0, power = 0 }) {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      vertical = h > w;
      scale = Math.min(w / (vertical ? 68 : 118), h / (vertical ? 118 : 68));
      canvas.width = w * pixelRatio;
      canvas.height = h * pixelRatio;
      c.translate((w * pixelRatio) / 2, (h * pixelRatio) / 2);
      c.scale(scale * pixelRatio, scale * pixelRatio);
      if (vertical) c.rotate(-Math.PI / 2);
      c.fillStyle = "#704130";
      c.fillRect(-55, -30, 110, 60);
      c.fillStyle = blue?"#154e8c":"#0b7961";
      c.fillRect(-50, -25, 100, 50);
      function circle(x, y, r, col) {
        c.fillStyle = col;
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
      }
      pockets.forEach(([x, y]) => circle(x, y, 3, "#03070a"));
      if (show && positions[0]) {
        const [x, y] = positions[0],
          [q] = guide(positions, angle);
        c.strokeStyle = "white";
        c.lineWidth = 0.15;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(...q);
        c.stroke();
        c.strokeStyle = gold?"#ffda28":"#ffce88";
        c.lineWidth = 0.65;
        c.beginPath();
        const gap = R + 0.45 + 9 * pull * power;
        c.moveTo(x - gap * Math.cos(angle), y - gap * Math.sin(angle));
        c.lineTo(
          x - (45 + gap) * Math.cos(angle),
          y - (45 + gap) * Math.sin(angle),
        );
        c.stroke();
      }
      positions.forEach((p, i) => {
        if (!p) return;
        circle(...p, R, color(i));
        if (i > 8) {
          circle(...p, R, "white");
          c.fillStyle = color(i);
          c.fillRect(p[0] - R, p[1] - 0.68, R * 2, 1.36);
        }
        if (i) {
          circle(...p, 0.78, "white");
          c.fillStyle = "black";
          c.font = "bold 1.15px Arial";
          c.textAlign = "center";
          c.fillText(i, p[0], p[1] + 0.4);
        }
      });
    },
  };
}
