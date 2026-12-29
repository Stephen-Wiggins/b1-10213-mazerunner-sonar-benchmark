import { stream } from "./maze_gen";
import { open } from "./mission";
import { disc, line, halo, sprite, type Ctx } from "./paint";
import type { Run } from "./player_nav";
export const ocean = true;
export function landscape(
  c: Ctx,
  s: Run,
  _img: HTMLImageElement,
  border: number,
) {
  const { w, h, cfg, floor } = s.world,
    r = stream(cfg.seed ^ 43);
  const water = (x: number, y: number) =>
    x >= 0 && x < w && y >= 0 && y < h && floor[x + w * y];
  const edge2 = (x: number, y: number) =>
    water(x, y - 1) || water(x, y + 1) || water(x - 1, y) || water(x + 1, y);

  // Rounded reef silhouettes stop at the map boundary. Beyond it the
  // open water, distant shoals and rising bubbles keep their parallax.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (water(x, y)) continue;
      c.fillStyle = "#03296555";
      c.beginPath();
      c.roundRect(x - 0.025, y + 0.04, 1.05, 1.01, 0.32);
      c.fill();
      c.fillStyle = "#162970";
      c.beginPath();
      c.roundRect(x + 0.035, y + 0.04, 0.93, 0.92, 0.23);
      c.fill();
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (water(x, y)) continue;
      const i = Math.floor(r() * 3) + (r() < 0.27 && edge2(x, y) ? 3 : 0);
      const z = 1.06 + r() * 0.12;
      sprite(
        c,
        i,
        x + 0.5,
        y + 0.46,
        z,
        z * (0.91 + r() * 0.11),
        r() < 0.5,
        ["", "hue-rotate(7deg)", "brightness(.92)", "hue-rotate(-9deg)"][
          Math.floor(r() * 4)
        ],
      );
      if (i < 3 && r() < 0.11)
        sprite(c, 7, x + 0.24, y + 0.65, 0.49, 0.51, r() > 0.5);
    }
  for (const [u, v, k] of [
    [-0.68, 1.18, 0.61],
    [2.94, -0.67, 0.5],
    [5.66, -0.93, 0.36],
    [w + 0.67, h - 1.66, 0.71],
    [-1.36, 4.84, 0.39],
  ]) {
    sprite(c, 8, u, v, k, k * 1.08);
  }
}
export function pins(c: Ctx, s: Run) {
  const { w, gates, exit } = s.world;
  // Minimap markers only for water the sonar has actually charted.
  for (const k in gates) {
    const p = Number(k);
    if (!s.fog[p]) continue;
    disc(
      c,
      (p % w) + 0.5,
      Math.floor(p / w) + 0.5,
      0.6,
      open(s.world, p, s.mode + 1) ? "#41ffcc" : "#ff6045",
    );
  }
  if (s.fog[exit])
    disc(c, (exit % w) + 0.5, Math.floor(exit / w) + 0.5, 0.75, "#e8d98a");
  s.salvage.forEach((p, i) => {
    if (!s.fog[p]) return;
    const x = (p % w) + 0.5,
      y = Math.floor(p / w) + 0.5;
    c.save();
    c.translate(x, y);
    c.rotate(Math.PI / 4);
    c.fillStyle = s.collected[i] ? "#6d5c38" : "#d8b26a";
    c.fillRect(-0.3, -0.3, 0.6, 0.6);
    c.restore();
  });
}

// Two sliding candy-striped shutters. Openings track the same phase as the HUD.
function casing(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
  c.strokeStyle = "#112052";
  c.lineWidth = 0.026;
  c.stroke();
}
function drawGate(c: Ctx, letter: string, allowed: boolean, gap: number) {
  const lamp = allowed ? "#46ff94" : "#ff4258";
  for (const sign of [1, -1]) {
    c.save();
    c.scale(1, sign);
    casing(
      c,
      -0.226,
      gap,
      0.452,
      0.476 - gap,
      0.04,
      allowed ? "#13aa92" : "#ff5254",
    );
    c.save();
    c.clip();
    for (let k = 0; k < 4; k++)
      line(
        c,
        [-0.28 + k * 0.2, gap + 0.016, -0.18 + k * 0.2, gap + 0.15],
        "#fff8c4",
        0.077,
      );
    c.restore();
    casing(c, -0.37, 0.357, 0.74, 0.202, 0.075, "#3961b7");
    line(c, [-0.285, 0.398, 0.285, 0.398], "#9fefff", 0.035);
    for (const x of [-0.278, 0.278]) {
      disc(c, x, 0.468, 0.052, "#0f204d");
      disc(c, x, 0.462, 0.03, "#d5fbff");
    }
    c.restore();
  }
  for (const side of [-1, 1]) {
    const u = side * 0.245;
    casing(c, u - 0.049, -0.37, 0.098, 0.74, 0.04, "#ffb312");
    line(c, [u - 0.014, -0.326, u - 0.014, 0.321], "#fff59d", 0.022);
    // Big signal lamps: red or green readable at a glance, even shrunk
    // to one cell in the survey.
    disc(c, u, -0.305, 0.152, "#112052");
    disc(c, u, -0.31, 0.118, lamp);
    disc(c, u - 0.035, -0.355, 0.038, "#fff");
  }
  casing(c, -0.138, -0.595, 0.276, 0.276, 0.082, "#112052");
  c.fillStyle = "white";
  c.font = "900 .207px sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(letter, 0, -0.436);
  if (!allowed) {
    disc(c, 0, 0, 0.195, "#112052");
    disc(c, 0, 0, 0.16, lamp);
    line(c, [-0.085, 0, 0.085, 0], "#fff", 0.062);
  }
}

/** Ping sweep handed down from the view: centre, ring radius, fade. */
export interface PingSweep {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

// Hidden collectibles surface briefly as the ping sweeps past.
function drawSalvage(c: Ctx, s: Run, t: number, ping: PingSweep | null) {
  const { w } = s.world;
  s.salvage.forEach((cell, i) => {
    const x = (cell % w) + 0.5,
      y = Math.floor(cell / w) + 0.5,
      fog = s.fog[cell];
    let reveal = 0;
    if (ping) {
      const d = Math.hypot(x - ping.x, y - ping.y);
      reveal = Math.max(0, 1 - Math.abs(d - ping.radius) / 1.1) * ping.alpha;
    }
    if (!fog && reveal <= 0.02) return;
    const got = s.collected[i];
    c.save();
    c.translate(x, y + 0.2);
    c.globalAlpha = got ? 0.32 : fog === 2 ? 1 : Math.max(0.55, reveal);
    // Grounded, not a floating sticker: a soft contact shadow and a
    // little sand-and-rock plinth the jar actually sits on.
    disc(c, 0.03, 0.2, 0.34, "#03203fb3", 0.085);
    disc(c, 0, 0.17, 0.27, "#c9a45e", 0.07);
    disc(c, 0, 0.15, 0.22, "#e3c07a", 0.058);
    disc(c, -0.18, 0.16, 0.09, "#155e8f", 0.045);
    disc(c, 0.19, 0.17, 0.07, "#124f7d", 0.04);
    disc(c, -0.07, 0.13, 0.05, "#fff3cf", 0.02);
    if (!got) {
      c.translate(0, -0.14 + 0.02 * Math.sin(t * 2 + i));
      c.rotate(0.06 * Math.sin(t + i));
      halo(c, 0, 0, 0.5, "#fff572a8");
      if (i % 2 === 0) {
        casing(c, -0.177, -0.2, 0.354, 0.411, 0.088, "#d2fffe");
        casing(c, -0.138, -0.096, 0.276, 0.265, 0.051, "#ab47f6");
        disc(c, -0.072, -0.02, 0.033, "#fff9ff");
        disc(c, 0.061, 0.082, 0.038, "#f37fee");
        casing(c, -0.193, -0.267, 0.386, 0.108, 0.036, "#ffb900");
        line(c, [-0.128, -0.233, 0.082, -0.233], "#fff89b", 0.027);
      } else {
        casing(c, -0.235, -0.16, 0.47, 0.329, 0.062, "#293e77");
        casing(c, -0.233, -0.172, 0.466, 0.145, 0.05, "#ff8c20");
        casing(c, -0.057, -0.07, 0.114, 0.118, 0.027, "#ffe558");
      }
      const edge = 0.074 + 0.023 * Math.sin(t * 4);
      line(c, [0.263, -0.28 - edge, 0.263, -0.28 + edge], "#fff", 0.029);
      line(c, [0.263 - edge, -0.28, 0.263 + edge, -0.28], "#fff", 0.029);
    }
    c.restore();
  });
}

export function animate(
  c: Ctx,
  s: Run,
  x: number,
  y: number,
  t: number,
  f: number,
  dir: number,
  dx: number,
  dy: number,
  _pick: number,
  wide: boolean,
  ping: PingSweep | null = null,
) {
  const m = s.world,
    { w, h, cfg, exit, gates } = m,
    r = stream(cfg.seed ^ 62);
  const X = (exit % w) + 0.5,
    Y = Math.floor(exit / w) + 0.5;
  // The beacon stays hidden until its water is charted; the survey and
  // the follow camera must agree with the minimap about what is known.
  if (s.fog[exit]) {
    halo(c, X, Y, 1.34, "#d8b26a99");
    for (let n = 1; n <= 3; n++) {
      c.beginPath();
      c.arc(X, Y, 0.135 * n + 0.08 * Math.sin(3 * t), 0, 7);
      c.lineWidth = 0.023;
      c.strokeStyle = "#e3d194";
      c.stroke();
    }
    disc(c, X, Y, 0.13, "#efe3ae");
  }
  for (const [i, key] of Object.keys(gates).entries()) {
    const p = Number(key),
      u = (p % w) + 0.5,
      v = Math.floor(p / w) + 0.5;
    const allowed = open(m, p, s.mode + 1);
    const prev = open(m, p, s.mode);
    const gap =
      0.035 +
      0.34 *
        (Number(allowed) +
          (s.history.length ? Number(prev) - Number(allowed) : 0) * (1 - f));
    // Uncharted gates are not drawn at all (the sonar ping may still
    // flash a halo over one nearby — that is the ping's whole job).
    if (!s.fog[p]) {
      if (ping) {
        const d = Math.hypot(u - ping.x, v - ping.y),
          touch =
            Math.max(0, 1 - Math.abs(d - ping.radius) / 1.1) * ping.alpha;
        if (touch > 0.03)
          halo(c, u, v, 0.85, allowed ? "#46c99a59" : "#d95c3d59");
      }
      continue;
    }
    c.save();
    c.translate(u, v);
    if (!m.floor[p + 1]) c.rotate(Math.PI / 2);
    // One cell, not a toy door spanning two: the whole gate, letter
    // badge included, fits inside its logical tile.
    c.scale(0.8, 0.8);
    drawGate(c, String.fromCharCode(i + 65), allowed, gap);
    // Tide current threading the shutter: slow dim eddies while shut,
    // amber and quickening the turn before it opens, a steady green
    // stream once the way is through. Pure telegraphing, no physics.
    let untilOpen = 0;
    while (!open(m, p, s.mode + 1 + untilOpen)) untilOpen++;
    const flow =
      untilOpen === 0
        ? { color: "#7fd8b8", speed: 0.55, alpha: 0.75 }
        : untilOpen === 1
          ? { color: "#e0b56a", speed: 0.38, alpha: 0.8 }
          : { color: "#c97a5a", speed: 0.14, alpha: 0.45 };
    c.save();
    c.globalCompositeOperation = "screen";
    for (let k = 0; k < 16; k++) {
      const seedK = Math.sin(p * 12.9898 + k * 78.233) * 43758.5453;
      const lane = (seedK - Math.floor(seedK) - 0.5) * 0.34,
        phase = (k / 16 + t * flow.speed + (seedK % 1)) % 1,
        along = -0.52 + phase * 1.04,
        wobble = Math.sin(t * 2.2 + k * 1.7) * 0.02;
      c.globalAlpha = flow.alpha * 0.8 * Math.sin(Math.PI * phase);
      disc(
        c,
        lane + wobble,
        along,
        0.006 + (k % 4) * 0.0035,
        flow.color,
        0.016 + (k % 3) * 0.008,
      );
    }
    c.restore();
    c.restore();
    if (ping) {
      const d = Math.hypot(u - ping.x, v - ping.y),
        touch = Math.max(0, 1 - Math.abs(d - ping.radius) / 1.1) * ping.alpha;
      if (touch > 0.03)
        halo(c, u, v, 0.85, allowed ? "#46c99a59" : "#d95c3d59");
    }
  }
  drawSalvage(c, s, t, ping);
  for (let i = 0; i < 34; i++) {
    const p = Math.floor(r() * w * h);
    // Ambient jellyfish only in charted water, and kept small, pale and
    // desaturated so nobody mistakes one for a collectible.
    if (
      m.floor[p] &&
      s.fog[p] === 2 &&
      p !== s.pos &&
      p !== exit &&
      !(p in gates) &&
      !wide
    ) {
      const u = (p % w) + 0.54 + 0.1 * Math.cos(i + t),
        v = Math.floor(p / w) + 0.52 + 0.11 * Math.sin(i + t);
      c.globalAlpha = 0.42;
      sprite(
        c,
        8,
        u,
        v,
        0.23 + 0.03 * Math.sin(i + t * 2),
        0.26,
        false,
        "saturate(.4) brightness(1.18)",
      );
      c.globalAlpha = 1;
    }
  }
  c.save();
  c.globalCompositeOperation = "screen";
  const rad = t % 3.5;
  if (!wide) {
    c.globalAlpha = 1 - rad / 3.5;
    c.beginPath();
    c.arc(x, y, 0.5 + rad * 1.14, 0, Math.PI * 2);
    c.strokeStyle = "#7fb8a84d";
    c.lineWidth = 0.009;
    c.stroke();
    c.globalAlpha = 1;
  }
  for (let i = 0; i < 380; i++) {
    const u = r() * w + 0.21 * Math.cos(0.5 * t + i),
      v = (r() * h - ((t * 0.09) % h) + h) % h;
    disc(c, u, v, 0.003 + r() * r() * 0.02, "#c8e0da4d");
  }
  // Faint caustic shimmer drifting over the channel floor.
  for (let i = 0; i < 42; i++) {
    const u = r() * w,
      v = r() * h,
      cell = Math.floor(v) * w + Math.floor(u);
    if (!m.floor[cell]) continue;
    c.globalAlpha = 0.05 + 0.035 * Math.sin(t * 0.9 + i * 2.4);
    c.beginPath();
    c.ellipse(
      u + 0.08 * Math.sin(t * 0.4 + i),
      v,
      0.16 + (i % 4) * 0.05,
      0.045,
      0.5 * Math.sin(i * 1.3),
      0,
      Math.PI * 2,
    );
    c.strokeStyle = "#bfe0d4";
    c.lineWidth = 0.012;
    c.stroke();
  }
  c.globalAlpha = 1;
  c.restore();
  const py = y + 0.024 * Math.sin(2 * t);
  // ③ Searchlight cone with real occlusion: cast a fan of rays from the
  // lamp and stop each at the first reef cell or closed tide gate, so the
  // beam never shines through solid rock or a shut red gate. An open gate
  // lets the light through. The fan endpoints form the shadow polygon.
  {
    const forward = m.floor[s.pos + dir],
      pitch = dy || (forward ? 0 : m.floor[s.pos + w] ? 1 : -1),
      tilt = pitch * (forward ? 0.47 : 1.33),
      range = forward ? 2.45 : 1.95,
      ox = x + dir * 0.4,
      oy = py + 0.06,
      aim = Math.atan2(Math.sin(tilt), dir * Math.cos(tilt)),
      half = 0.37,
      rays = 45;
    const blocked = (px: number, py2: number) => {
      const cx = Math.floor(px),
        cy = Math.floor(py2);
      if (cx < 0 || cy < 0 || cx >= w || cy >= h) return true;
      const cell = cy * w + cx;
      if (cell === s.pos) return false;
      if (!m.floor[cell]) return true;
      return gates[cell] !== undefined && !open(m, cell, s.mode + 1);
    };
    const pts: [number, number][] = [];
    for (let i = 0; i < rays; i++) {
      const a = aim - half + (2 * half * i) / (rays - 1),
        vx = Math.cos(a),
        vy = Math.sin(a);
      let dist = range;
      for (let d = 0.06; d <= range; d += 0.035)
        if (blocked(ox + vx * d, oy + vy * d)) {
          dist = Math.max(0.05, d - 0.02);
          break;
        }
      pts.push([ox + vx * dist, oy + vy * dist]);
    }
    c.save();
    c.globalCompositeOperation = "screen";
    // Bright pool where the beam strikes rock or a shut gate face.
    const hits = pts.filter(
      ([px, py2]) => Math.hypot(px - ox, py2 - oy) < range * 0.97,
    );
    if (hits.length > 6) {
      const hx = hits.reduce((a, p) => a + p[0], 0) / hits.length,
        hy = hits.reduce((a, p) => a + p[1], 0) / hits.length;
      halo(c, hx, hy, 0.42, "#e8d49a59");
      halo(c, hx, hy, 0.2, "#f2e4b280");
    }
    for (const [alpha, shrink] of [
      [0.8, 1],
      [0.85, 0.66],
    ] as const) {
      const grad = c.createRadialGradient(ox, oy, 0.04, ox, oy, range);
      grad.addColorStop(0, `rgba(242,228,178,${0.55 * alpha})`);
      grad.addColorStop(0.3, `rgba(232,214,150,${0.26 * alpha})`);
      grad.addColorStop(1, "rgba(224,200,130,0)");
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(ox, oy);
      for (const [px, py2] of pts)
        c.lineTo(ox + (px - ox) * shrink, oy + (py2 - oy) * shrink);
      c.closePath();
      c.fill();
    }
    // Dust hanging in the beam, clipped to the same shadow polygon so
    // motes never sparkle through rock the light cannot reach.
    c.beginPath();
    c.moveTo(ox, oy);
    for (const [px, py2] of pts) c.lineTo(px, py2);
    c.closePath();
    c.clip();
    for (let i = 0; i < 70; i++) {
      const seedI = Math.sin(i * 127.1 + 311.7) * 43758.5453,
        frac = seedI - Math.floor(seedI),
        seedA = Math.sin(i * 269.5 + 183.3) * 28001.8384,
        drift = (frac + t * (0.014 + (i % 5) * 0.004)) % 1,
        a = aim + (seedA - Math.floor(seedA) - 0.5) * 2 * half * 0.92,
        d = 0.15 + drift * range * 0.92;
      c.globalAlpha = 0.16 + 0.38 * (1 - drift);
      disc(
        c,
        ox + Math.cos(a) * d + 0.03 * Math.sin(t * 0.8 + i * 2.3),
        oy + Math.sin(a) * d + 0.02 * Math.cos(t * 0.6 + i * 1.9),
        0.008 + (i % 4) * 0.006,
        "#f2e4b2",
      );
    }
    c.globalAlpha = 1;
    c.restore();
  }
  c.save();
  c.translate(x, py);
  c.scale(dir, 1);
  c.rotate(
    dy * (dx ? 0 : 0.35) * Math.sin(Math.PI * f) +
      dx * 0.045 * Math.sin(Math.PI * f) +
      Math.sin(t * 1.5) * 0.032,
  );
  // Squash and stretch through each stroke of the propeller.
  const squash = Math.sin(Math.PI * f) * (dx || dy ? 1 : 0);
  c.scale(1 + squash * 0.045, 1 - squash * 0.035);
  c.globalCompositeOperation = "screen";
  halo(c, 0, 0, 1.13, "#3d8a9666");
  for (let j = 0; j < 18; j++) {
    const z = (j / 18 + t * 0.52) % 1;
    c.beginPath();
    c.arc(
      -0.43 - z * 0.66,
      -z * z * 0.43 + Math.sin(t * 3 + j * 4) * 0.09,
      0.005 + ((j * 7) % 5) * 0.008,
      0,
      7,
    );
    c.strokeStyle = "#c4e2dc99";
    c.lineWidth = 0.007;
    c.stroke();
  }
  c.globalCompositeOperation = "source-over";
  sprite(c, 6, 0, 0, 1.08, 1.03);
  c.globalCompositeOperation = "screen";
  halo(c, 0.44, 0.057, 0.38, "#e8d49ab3");
  c.restore();
}
