import { findPath, type Run } from "./player_nav";
import { landscape, animate, ocean, type PingSweep } from "./art";
import { PING_RADIUS } from "./salvage";
// Compressed derivatives of the 02_inputs originals (same artwork,
// palette-quantized PNG; backgrounds downsampled to 1280px wide) so the
// single-file build stays small. The inputs themselves are untouched.
import atlasUrl from "./assets/sprites.png";
import groundUrl from "./assets/ground.png";
export type Ctx = CanvasRenderingContext2D;
const atlas = new Image(),
  ground = new Image();
// Keep the cel outlines and the native antialiasing on the artwork.
const sprites = document.createElement("canvas");
function initSheet() {
  sprites.width = atlas.width;
  sprites.height = atlas.height;
  sprites.getContext("2d")!.drawImage(atlas, 0, 0);
}
atlas.src = atlasUrl;
ground.src = groundUrl;
const tintCache = new Map<string, HTMLCanvasElement>();
export function sprite(
  c: Ctx,
  i: number,
  x: number,
  y: number,
  w: number,
  h = w,
  mirror = false,
  filter = "",
) {
  const n = ocean ? 3 : 4,
    u = atlas.width / n;
  c.save();
  c.translate(x, y);
  if (mirror) c.scale(-1, 1);
  if (filter) {
    // Cache each tinted variant once; per-draw ctx.filter is far too slow
    // in software rendering when a whole reef is plated from sprites.
    const key = i + "|" + filter;
    let tile = tintCache.get(key);
    if (!tile) {
      tile = document.createElement("canvas");
      tile.width = tile.height = 288;
      const tc = tile.getContext("2d")!;
      tc.filter = filter;
      tc.drawImage(
        sprites,
        u * (i % n) + 1,
        [0, 400, 803][Math.floor(i / n)] + 1,
        u - 2,
        [399, 401, 449][Math.floor(i / n)],
        0,
        0,
        288,
        288,
      );
      tintCache.set(key, tile);
    }
    c.drawImage(tile, -w / 2, -h / 2, w, h);
  } else
    c.drawImage(
      sprites,
      u * (i % n) + 1,
      [0, 400, 803][Math.floor(i / n)] + 1,
      u - 2,
      [399, 401, 449][Math.floor(i / n)],
      -w / 2,
      -h / 2,
      w,
      h,
    );
  c.restore();
}
export function disc(
  c: Ctx,
  x: number,
  y: number,
  r: number,
  color: string,
  ry = r,
  rot = 0,
) {
  c.beginPath();
  c.ellipse(x, y, r, ry, rot, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
export function halo(c: Ctx, x: number, y: number, r: number, color: string) {
  const f = c.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, color);
  f.addColorStop(1, "transparent");
  c.fillStyle = f;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
export function line(c: Ctx, pts: number[], color: string, width: number) {
  c.beginPath();
  c.lineCap = "round";
  c.lineJoin = "round";
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
let survey = false,
  ox = 0,
  oy = 0,
  size = 1,
  columns = 1;
export function toggle() {
  survey = !survey;
  document.body.classList.toggle("wide", survey);
  document.getElementById("mapTitle")!.textContent = survey ? "返回" : "全图";
}
export function hit(x: number, y: number) {
  const a = Math.floor((x - ox) / size),
    b = Math.floor((y - oy) / size);
  return a < 0 || a >= columns || b < 0 ? -1 : b * columns + a;
}
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
// Sonar ping sweep: purely visual, lives outside the run state so it
// can never touch turns, tide phase or the optimum.
let pingCell = -1,
  pingWidth = 1,
  pingStart = -1e9;
export function markPing(cell: number, width: number) {
  pingCell = cell;
  pingWidth = width;
  pingStart = performance.now();
}
function pingSweep(ms: number): PingSweep | null {
  const age = (ms - pingStart) / 1000;
  if (pingCell < 0 || age < 0 || age > 1.7) return null;
  const k = age / 1.7;
  return {
    x: (pingCell % pingWidth) + 0.5,
    y: Math.floor(pingCell / pingWidth) + 0.5,
    radius: 0.4 + k * PING_RADIUS,
    alpha: Math.sin(Math.PI * Math.min(1, k * 1.15)),
  };
}
function overview(c: Ctx, s: Run) {
  const m = s.world;
  // Chart paper, not a flat void: depth gradient, dotted graticule and a
  // faint diagonal hatch over uncharted water so the explored shape reads
  // against textured fog instead of a blank slab.
  const grad = c.createLinearGradient(0, 0, 0, m.h);
  grad.addColorStop(0, "#0d3468");
  grad.addColorStop(0.55, "#092754");
  grad.addColorStop(1, "#061c40");
  c.fillStyle = grad;
  c.fillRect(0, 0, m.w, m.h);
  c.save();
  c.strokeStyle = "#9fd8ff14";
  c.lineWidth = 0.09;
  c.beginPath();
  for (let d = -m.h; d < m.w; d += 1.6) {
    c.moveTo(d, 0);
    c.lineTo(d + m.h, m.h);
  }
  c.stroke();
  c.restore();
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++)
      if (!s.fog[x + m.w * y])
        disc(c, x + 0.5, y + 0.5, 0.055, "#bfe6ff2e");
  // Explored reef first (muted), then charted channels on top with a
  // per-cell shade wobble and a light rim, so the route shape has relief.
  for (let i = 0; i < m.floor.length; i++) {
    if (!s.fog[i]) continue;
    const x = i % m.w,
      y = Math.floor(i / m.w);
    if (!m.floor[i]) {
      c.fillStyle = s.fog[i] === 2 ? "#2a4d8f" : "#1d3866";
      c.fillRect(x, y, 1.03, 1.03);
    }
  }
  for (let i = 0; i < m.floor.length; i++) {
    if (!m.floor[i] || !s.fog[i]) continue;
    const x = i % m.w,
      y = Math.floor(i / m.w),
      wob = ((i * 2654435761) >>> 8) % 3;
    c.fillStyle =
      s.fog[i] === 2
        ? ["#79f7ff", "#6cecf7", "#8afaff"][wob]
        : ["#488ab9", "#407fb0", "#5296c2"][wob];
    c.fillRect(x, y, 1.03, 1.03);
    c.fillStyle = "#ffffff38";
    c.fillRect(x, y, 1.03, 0.14);
  }
  const x = (p: number) => (p % m.w) + 0.5,
    y = (p: number) => Math.floor(p / m.w) + 0.5;
  for (const p of s.history)
    disc(c, x(p), y(p), 0.19, ocean ? "#d8a95c" : "#ff9661");
  pins(c, s);
  for (const [r, color] of [
    [1.06, "#110e18"],
    [0.84, "#ffe825"],
    [0.45, "#fff"],
  ] as const)
    disc(c, x(s.pos), y(s.pos), r, color);
  // Compass rose in the chart corner.
  const cx = m.w - 2.05,
    cy = 2.55;
  disc(c, cx, cy, 1.62, "#04183ad9");
  c.strokeStyle = "#9fd8ff88";
  c.lineWidth = 0.09;
  c.beginPath();
  c.arc(cx, cy, 1.62, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = "#ffe156";
  c.beginPath();
  c.moveTo(cx, cy - 1.38);
  c.lineTo(cx + 0.36, cy + 0.15);
  c.lineTo(cx - 0.36, cy + 0.15);
  c.closePath();
  c.fill();
  c.fillStyle = "#bfe6ff";
  c.beginPath();
  c.moveTo(cx, cy + 1.38);
  c.lineTo(cx + 0.36, cy - 0.15);
  c.lineTo(cx - 0.36, cy - 0.15);
  c.closePath();
  c.fill();
  c.fillStyle = "#fffdf2";
  c.font = "900 0.95px sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("N", cx, cy - 2.0);
}
import { pins } from "./art";
export function makeView(board: HTMLCanvasElement) {
  const c = board.getContext("2d")!,
    map = document.getElementById("map") as HTMLCanvasElement;
  const layer = document.createElement("canvas"),
    b = layer.getContext("2d")!;
  const shade = document.createElement("canvas"),
    fog = shade.getContext("2d")!;
  let last: Run | undefined,
    count = -1,
    tag = "",
    changed = 0,
    facing = 1,
    dx = 0,
    dy = 0,
    touch = 0,
    mode = 0,
    ready = false;
  let latest: Run;
  let camOx: number | null = null,
    camOy: number | null = null;
  const ripples: { x: number; y: number; start: number }[] = [];
  const bursts: { x: number; y: number; start: number }[] = [];
  let prevCollected: boolean[] = [];
  let abyssCache: HTMLCanvasElement | undefined;

  let cursor = -1;
  let hoverKey = "";
  let hoverPath: ReturnType<typeof findPath> = null;
  board.onpointermove = (e) => {
    if (e.pointerType !== "mouse" || e.buttons || !ready) return;
    const rect = board.getBoundingClientRect();
    const tile = hit(e.clientX - rect.left, e.clientY - rect.top);
    if (tile !== cursor) {
      cursor = tile;
      if (reduced) render(latest, performance.now());
    }
  };
  board.onpointerleave = () => {
    cursor = -1;
    if (reduced) render(latest, performance.now());
  };
  Promise.all([atlas.decode(), ground.decode()]).then(() => {
    initSheet();
    ready = true;
    render(latest, performance.now());
    document.body.dataset.ready = "true";
  });
  function render(s: Run, ms: number) {
    latest = s;
    if (!ready) return;
    const m = s.world,
      { w, h } = m,
      W = board.clientWidth,
      H = board.clientHeight,
      mobile = W < 680;
    const dpr = Math.min(2, devicePixelRatio, 2100 / W);
    if (
      board.width !== Math.round(W * dpr) ||
      board.height !== Math.round(H * dpr)
    ) {
      board.width = Math.round(W * dpr);
      board.height = Math.round(H * dpr);
    }
    const scale = window.innerWidth < 700 ? 82 : 132,
      border = 5;
    if (s !== last) {
      if (last && survey) toggle();
      last = s;
      cursor = -1;
      count = 0;
      tag = "";
      mode = 0;
      facing = 1;
      dx = 0;
      dy = 0;
      changed = -1e4;
      touch = -1e4;
      camOx = camOy = null;
      ripples.length = bursts.length = 0;
      prevCollected = s.collected.map(() => false);
      pingCell = -1;
      layer.width = (w + border * 2) * scale;
      layer.height = (h + border * 2) * scale;
      b.setTransform(scale, 0, 0, scale, border * scale, border * scale);
      landscape(b, s, ground, border);
      map.width = w * 12;
      map.height = h * 12;
      shade.width = w;
      shade.height = h;
    }
    if (count !== s.history.length) {
      cursor = -1;
      const d = s.pos - s.history.at(-1)!;
      dx = Math.abs(d) === 1 ? d : 0;
      dy = Math.abs(d) > 1 ? d / w : 0;
      if (dx) facing = dx;
      if (!ocean && mode !== s.mode) touch = ms;
      mode = s.mode;
      count = s.history.length;
      changed = ms;
      const prev = s.history.at(-1);
      if (prev !== undefined && !reduced)
        ripples.push({
          x: (prev % w) + 0.5,
          y: Math.floor(prev / w) + 0.5,
          start: ms,
        });
      s.collected.forEach((got, i) => {
        if (got && !prevCollected[i] && !reduced)
          bursts.push({
            x: (s.salvage[i] % w) + 0.5,
            y: Math.floor(s.salvage[i] / w) + 0.5,
            start: ms,
          });
      });
      prevCollected = [...s.collected];
    }
    const key = count + "-" + s.radius;
    if (tag !== key) {
      tag = key;
      const a = map.getContext("2d")!;
      a.setTransform(12, 0, 0, 12, 0, 0);
      overview(a, s);
      fog.clearRect(0, 0, w, h);
      for (let i = 0; i < m.floor.length; i++) {
        fog.fillStyle = [
          // Uncharted water is nearly opaque: the survey must never leak
          // terrain, gates, the beacon or samples through the fog.
          ocean ? "#041e52f6" : "#031326f6",
          ocean ? "#07276061" : "#03172e6b",
          "transparent",
        ][s.fog[i]];
        fog.fillRect(i % w, Math.floor(i / w), 1, 1);
      }
    }
    const t = reduced ? 0 : ms / 1000,
      progress = reduced
        ? 1
        : Math.max(0, Math.min(1, (ms - changed) / (ocean ? 195 : 165)));
    const a = (1 - progress) ** 2,
      px = (s.pos % w) + 0.5 - a * dx,
      py = Math.floor(s.pos / w) + 0.5 - a * dy;
    const top = mobile ? 130 : innerWidth < 991 ? 130 : 111,
      bottom = mobile ? 250 : 150;
    size = survey
      ? Math.min((W - 20) / w, (H - top - bottom) / h)
      : Math.max(
          W / 21,
          H / 16,
          Math.min(
            W / (mobile ? 4.8 : ocean ? 8.5 : 10.8),
            H / (ocean ? 5.4 : 6.3),
          ),
        );
    columns = w;
    const clamp = (n: number, min: number, max: number) =>
      Math.min(max, Math.max(n, min));
    ox = survey
      ? (W - w * size) / 2
      : clamp(
          W * 0.5 - px * size,
          W * (mobile ? 0.84 : 0.77) - (w - 1.5) * size,
          W * (mobile ? 0.29 : ocean ? 0.33 : 0.258) - 1.5 * size,
        );
    oy = survey
      ? top + (H - top - bottom - h * size) / 2
      : clamp(
          H * (mobile ? 0.44 : 0.48) - py * size,
          H * (mobile ? 0.65 : 0.69) - (h - 1.5) * size,
          H * (mobile ? 0.27 : ocean ? 0.36 : 0.337) - 1.5 * size,
        );
    if (reduced || survey || camOx === null || camOy === null) {
      camOx = ox;
      camOy = oy;
    } else {
      camOx += (ox - camOx) * 0.14;
      camOy += (oy - camOy) * 0.14;
      if (Math.abs(ox - camOx) < 0.5) camOx = ox;
      if (Math.abs(oy - camOy) < 0.5) camOy = oy;
    }
    ox = camOx;
    oy = camOy;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = ocean ? "#020d1a" : "#03191e";
    c.fillRect(0, 0, W, H);
    if (ocean) {
      const q = Math.max(W / ground.width, H / ground.height) * 1.15;
      if (!abyssCache) {
        abyssCache = document.createElement("canvas");
        abyssCache.width = Math.round(ground.width / 2);
        abyssCache.height = Math.round(ground.height / 2);
        const ac = abyssCache.getContext("2d")!;
        ac.drawImage(ground, 0, 0, abyssCache.width, abyssCache.height);
      }
      c.drawImage(
        abyssCache,
        (W - ground.width * q) * (0.25 + (0.5 * px) / w),
        (H - ground.height * q) * (0.25 + (0.5 * py) / h),
        ground.width * q,
        ground.height * q,
      );
    }
    if (!ocean && survey) {
      const q = Math.max(W / ground.width, H / ground.height);
      c.drawImage(ground, 0, 0, ground.width * q, ground.height * q);
    }
    c.save();
    c.translate(ox, oy);
    c.scale(size, size);
    if (survey) {
      c.save();
      c.fillStyle = "#03141d96";
      c.fillRect(-100, -100, 200, 200);
      c.beginPath();
      c.rect(0, 0, w, h);
      c.clip();
    }
    c.drawImage(layer, -border, -border, w + border * 2, h + border * 2);
    // Soft transitional fog, using a downsampled visibility texture.
    // The survey uses full-strength fog: it charts only explored water,
    // exactly like the minimap. A crisp per-cell pass on top stops the
    // smoothed texture from bleeding terrain shapes into the unknown.
    c.save();
    c.imageSmoothingEnabled = true;
    c.globalAlpha = survey ? 1 : 0.86;
    c.drawImage(shade, 0, 0, w, h);
    c.restore();
    if (survey) {
      for (let i = 0; i < m.floor.length; i++) {
        if (s.fog[i]) continue;
        const x = i % w,
          y = Math.floor(i / w);
        c.fillStyle = (x + y) % 2 ? "#06204ef8" : "#072757f8";
        c.fillRect(x, y, 1.02, 1.02);
        disc(c, x + 0.5, y + 0.5, 0.045, "#bfe6ff1f");
      }
    }
    for (const p of new Set(s.history))
      disc(
        c,
        (p % w) + 0.5,
        Math.floor(p / w) + 0.5,
        0.03,
        ocean ? "#e8dd9a66" : "#ffda81bd",
      );
    if (s.hint && s.route.length) {
      // Next step only. The hint never threads a dotted line through
      // uncharted water; it just points at the immediate move (or says
      // to wait when the optimal next turn is holding position).
      const d = s.route[0],
        X = (s.pos % w) + 0.5,
        Y = Math.floor(s.pos / w) + 0.5;
      if (!d) {
        c.save();
        c.strokeStyle = "#e3d194";
        c.lineWidth = 0.045;
        c.beginPath();
        c.arc(X, Y, 0.52 + 0.05 * Math.sin(t * 4), 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = "#02141fd9";
        c.beginPath();
        c.roundRect(X - 0.34, Y - 1.02, 0.68, 0.34, 0.09);
        c.fill();
        c.fillStyle = "#ffe9a8";
        c.font = "700 .22px sans-serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("等一回合", X, Y - 0.84);
        c.restore();
      } else {
        const nx = ((s.pos + d) % w) + 0.5,
          ny = Math.floor((s.pos + d) / w) + 0.5,
          ang = Math.atan2(ny - Y, nx - X);
        for (let j = 1; j <= 3; j++)
          disc(
            c,
            X + ((nx - X) * j) / 4,
            Y + ((ny - Y) * j) / 4,
            0.05 + 0.018 * Math.cos(t * 6 - j * 1.57),
            "#e3d194e0",
          );
        c.save();
        c.translate(nx, ny);
        c.rotate(ang);
        c.fillStyle = "#ffe156";
        c.strokeStyle = "#101c50";
        c.lineWidth = 0.035;
        c.beginPath();
        c.moveTo(0.3, 0);
        c.lineTo(-0.14, 0.2);
        c.lineTo(-0.05, 0);
        c.lineTo(-0.14, -0.2);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }
    }
    // Hover preview: the exact click-to-move route through charted water,
    // including any wait a closed tide gate will force on the way.
    if (!s.won && cursor >= 0 && cursor < w * h && cursor !== s.pos) {
      const key = cursor + ":" + s.pos + ":" + s.mode + ":" + count;
      if (key !== hoverKey) {
        hoverKey = key;
        hoverPath = findPath(s, cursor);
      }
      const path = hoverPath;
      if (path) {
        let from = s.pos;
        for (const cell of path.cells) {
          const X0 = (from % w) + 0.5,
            Y0 = Math.floor(from / w) + 0.5,
            X1 = (cell % w) + 0.5,
            Y1 = Math.floor(cell / w) + 0.5;
          for (let j = 1; j <= 3; j++)
            disc(
              c,
              X0 + ((X1 - X0) * j) / 3,
              Y0 + ((Y1 - Y0) * j) / 3,
              0.04,
              "#a8d8c4a6",
            );
          from = cell;
        }
        const X = (cursor % w) + 0.5,
          Y = Math.floor(cursor / w) + 0.5;
        c.strokeStyle = "#8fc4ae";
        c.lineWidth = 0.028;
        c.beginPath();
        c.ellipse(X, Y, 0.27, 0.18, 0, 0, Math.PI * 2);
        c.stroke();
        const label =
          path.steps.length +
          " 回合" +
          (path.waitTurns ? " · 含等待 " + path.waitTurns : "");
        c.font = "600 .17px sans-serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        const tw = c.measureText(label).width + 0.16;
        c.fillStyle = "#02141fd9";
        c.beginPath();
        c.roundRect(X - tw / 2, Y - 0.62, tw, 0.27, 0.06);
        c.fill();
        c.strokeStyle = path.waitTurns ? "#d89a5c99" : "#5da89473";
        c.lineWidth = 0.014;
        c.stroke();
        c.fillStyle = path.waitTurns ? "#e8cba3" : "#cfe4da";
        c.fillText(label, X, Y - 0.48);
        if (path.gateWait) {
          const gx = (path.gateWait.cell % w) + 0.5,
            gy = Math.floor(path.gateWait.cell / w) + 0.5,
            waitLabel = "等 " + path.gateWait.turns + " 回合";
          const ww = c.measureText(waitLabel).width + 0.16;
          c.fillStyle = "#1d0f06e0";
          c.beginPath();
          c.roundRect(gx - ww / 2, gy + 0.34, ww, 0.27, 0.06);
          c.fill();
          c.strokeStyle = "#ff8a5c99";
          c.stroke();
          c.fillStyle = "#ffc4a3";
          c.fillText(waitLabel, gx, gy + 0.48);
        }
      }
    }
    const sweep = survey ? null : pingSweep(ms);
    animate(
      c,
      s,
      px,
      py,
      t,
      progress,
      facing,
      dx,
      dy,
      (ms - touch) / 1000,
      survey,
      sweep,
    );
    // Movement ripples and salvage bursts, in world space.
    for (let i = ripples.length - 1; i >= 0; i--) {
      const age = (ms - ripples[i].start) / 1000;
      if (age > 0.75) {
        ripples.splice(i, 1);
        continue;
      }
      c.save();
      c.globalAlpha = 0.34 * (1 - age / 0.75);
      c.strokeStyle = "#a8d8c4";
      c.lineWidth = 0.016;
      c.beginPath();
      c.ellipse(
        ripples[i].x,
        ripples[i].y + 0.08,
        0.16 + age * 0.55,
        0.07 + age * 0.22,
        0,
        0,
        Math.PI * 2,
      );
      c.stroke();
      c.restore();
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const age = (ms - bursts[i].start) / 1000;
      if (age > 0.95) {
        bursts.splice(i, 1);
        continue;
      }
      c.save();
      c.globalCompositeOperation = "screen";
      for (let k = 0; k < 22; k++) {
        const a = (k / 22) * Math.PI * 2 + (k % 3) * 0.35,
          dist = age * (0.35 + (k % 5) * 0.11);
        c.globalAlpha = 0.75 * (1 - age / 0.95);
        disc(
          c,
          bursts[i].x + Math.cos(a) * dist,
          bursts[i].y - 0.1 + Math.sin(a) * dist * 0.7 - age * age * 0.35,
          0.014 + (k % 4) * 0.009,
          k % 3 ? "#e0b56a" : "#8fc4ae",
        );
      }
      c.restore();
    }
    // Ping rings plus a faint tick on the ring toward the next gate.
    if (sweep) {
      c.save();
      c.globalCompositeOperation = "screen";
      for (const [scale, width, alpha] of [
        [1, 0.02, 0.55],
        [0.72, 0.012, 0.32],
        [0.45, 0.009, 0.2],
      ] as const) {
        c.globalAlpha = alpha * sweep.alpha;
        c.strokeStyle = "#8fc4ae";
        c.lineWidth = width;
        c.beginPath();
        c.arc(sweep.x, sweep.y, sweep.radius * scale, 0, Math.PI * 2);
        c.stroke();
      }
      let gate = s.pos,
        found = false;
      for (const d of s.route) {
        if (!d) continue;
        gate += d;
        if (s.world.gates[gate] !== undefined) {
          found = true;
          break;
        }
      }
      if (found) {
        const gx = (gate % w) + 0.5,
          gy = Math.floor(gate / w) + 0.5,
          a = Math.atan2(gy - sweep.y, gx - sweep.x),
          tx = sweep.x + Math.cos(a) * sweep.radius,
          ty = sweep.y + Math.sin(a) * sweep.radius;
        c.globalAlpha = 0.85 * sweep.alpha;
        c.strokeStyle = "#e0b56a";
        c.lineWidth = 0.03;
        c.beginPath();
        c.moveTo(tx - Math.cos(a - 0.5) * 0.16, ty - Math.sin(a - 0.5) * 0.16);
        c.lineTo(tx, ty);
        c.lineTo(tx - Math.cos(a + 0.5) * 0.16, ty - Math.sin(a + 0.5) * 0.16);
        c.stroke();
      }
      c.restore();
    }
    if (survey) {
      c.restore();
      c.strokeStyle = ocean ? "#7fb8a899" : "#ffe8a1aa";
      c.lineWidth = 0.04;
      c.strokeRect(0, 0, w, h);
      c.strokeStyle = "#e8dd9a";
      c.lineWidth = 0.065;
      c.beginPath();
      c.arc(px, py, 0.69 + 0.06 * Math.sin(t * 3), 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
    // Marine snow in three parallax depths over the whole frame.
    {
      const hash = (i: number) => {
        const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
        return v - Math.floor(v);
      };
      const layers = [
        { n: 90, size: 0.9, alpha: 0.1, fall: 4, par: 0.12 },
        { n: 55, size: 1.4, alpha: 0.11, fall: 8, par: 0.3 },
        { n: 24, size: 1.9, alpha: 0.055, fall: 14, par: 0.55 },
      ];
      c.save();
      layers.forEach((layer, li) => {
        for (let i = 0; i < layer.n; i++) {
          const seedI = li * 1000 + i,
            x =
              (hash(seedI) * (W + 60) -
                30 +
                Math.sin(t * 0.3 + i * 1.7) * 9 -
                px * size * layer.par) %
              (W + 60),
            y =
              (hash(seedI + 500) * (H + 40) +
                t * layer.fall -
                py * size * layer.par * 0.6) %
              (H + 40);
          c.globalAlpha = layer.alpha * (0.5 + hash(seedI + 900));
          disc(
            c,
            x < -30 ? x + W + 60 : x,
            y < -20 ? y + H + 40 : y,
            layer.size * (0.6 + hash(seedI + 300) * 0.9),
            "#d6e6de",
          );
        }
      });
      c.restore();
      // Slow fog banks at depth, GRIS-quiet rather than theatrical.
      c.save();
      for (let i = 0; i < 3; i++) {
        const fy = H * (0.24 + i * 0.27) + Math.sin(t * 0.11 + i * 2.1) * 16,
          fx = W * (0.5 + 0.34 * Math.sin(t * 0.07 + i * 2.6));
        const bank = c.createRadialGradient(fx, fy, 0, fx, fy, W * 0.42);
        bank.addColorStop(0, "rgba(94,140,152,0.075)");
        bank.addColorStop(1, "rgba(94,140,152,0)");
        c.fillStyle = bank;
        c.fillRect(0, fy - H * 0.22, W, H * 0.44);
      }
      c.restore();
    }
  }
  return render;
}
