import { finished, next, states, type Maze } from "./mission";
// The search operates on (tile, mission state). Fog is intentionally absent.
// A predecessor key stores the mode as well as the tile, including stationary turns.
export function solve(m: Maze, pos: number, mode: number) {
  const key = pos * states + mode,
    total = m.floor.length * states;
  const pred = new Int32Array(total).fill(-1),
    queue = new Int32Array(total);
  pred[key] = key;
  queue[0] = key;
  let tail = 1;
  const moves = [...m.offsets, 0];
  for (let head = 0; head < tail; head++) {
    const u = queue[head],
      p = Math.floor(u / states),
      t = u % states;
    if (finished(m, p, t)) {
      const steps: number[] = [];
      for (let v = u; v !== key; v = pred[v])
        steps.push(Math.floor(v / states) - Math.floor(pred[v] / states));
      return preferHold(m, pos, mode, steps.reverse());
    }
    for (const d of moves) {
      const s = next(m, p, t, d);
      if (!s) continue;
      const v = s.pos * states + s.mode;
      if (pred[v] === -1) {
        pred[v] = u;
        queue[tail++] = v;
      }
    }
  }
  throw Error("Disconnected mission");
}
import { preferHold } from "./tide";
