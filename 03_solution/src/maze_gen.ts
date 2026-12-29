import spec from "../../02_inputs/spec_10213_mazerunner_vis.json";
export { spec };
export interface Options {
  width: number;
  height: number;
  seed: number;
  algorithm: string;
  radius: number;
}
export function clampOdd(n: number, limits: number[]) {
  return Math.min(limits[1], Math.max(limits[0], Math.trunc(n) || 0)) | 1;
}
export function config(o: Options) {
  return {
    width: clampOdd(o.width, spec.limits.width),
    height: clampOdd(o.height, spec.limits.height),
    seed: o.seed >>> 0,
    algorithm: o.algorithm === "DFS" ? "DFS" : "Prim",
    radius: Math.max(2, Math.min(9, Math.round(o.radius) || 2)),
  };
}
export function stream(seed: number) {
  let n = seed | 0;
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let h = Math.imul(n ^ (n >>> 15), n | 1);
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
  };
}
// A frontier contains uncarved two-cell edges. Odd dimensions keep both endpoints in rooms.
export function carve(o: Options) {
  const cfg = config(o),
    { width: w, height: h, seed, algorithm } = cfg;
  const floor = Array<number>(w * h).fill(0),
    start = w + 1,
    exit = w * h - w - 2,
    rnd = stream(seed);
  const offsets = [1, -1, w, -w];
  function choices(p: number) {
    return offsets
      .map((d) => p + 2 * d)
      .filter(
        (q) =>
          q > w &&
          q < (h - 1) * w &&
          q % w > 0 &&
          q % w < w - 1 &&
          Math.abs((q % w) - (p % w)) <= 2 &&
          !floor[q],
      );
  }
  floor[start] = 1;
  if (algorithm === "DFS") {
    const stack = [start];
    while (stack.length) {
      const p = stack.at(-1)!,
        next = choices(p);
      if (!next.length) {
        stack.pop();
        continue;
      }
      const q = next[Math.floor(rnd() * next.length)];
      floor[(p + q) / 2] = floor[q] = 1;
      stack.push(q);
    }
  } else {
    const edges: number[][] = [];
    function add(p: number) {
      for (const q of choices(p)) edges.push([p, q]);
    }
    add(start);
    while (edges.length) {
      const [p, q] = edges.splice(Math.floor(rnd() * edges.length), 1)[0];
      if (floor[q]) continue;
      floor[q] = floor[(p + q) / 2] = 1;
      add(q);
    }
  }
  return { cfg, w, h, floor, start, exit, offsets, rnd };
}
export type Base = ReturnType<typeof carve>;
export function distances(b: Base, p: number) {
  const queue = [p],
    dist = b.floor.map(() => -1);
  dist[p] = 0;
  for (const a of queue)
    for (const d of b.offsets)
      if (b.floor[a + d] && dist[a + d] < 0) {
        queue.push(a + d);
        dist[a + d] = dist[a] + 1;
      }
  return dist;
}
