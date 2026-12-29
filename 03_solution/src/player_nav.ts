import { type Options } from "./maze_gen";
import { solve } from "./bfs_oracle";
import { create, finished, next, open } from "./mission";
import { illuminate } from "./fog_vision";
import { pickSalvage, PING_COOLDOWN_MOVES } from "./salvage";
export class Run {
  world;
  pos;
  mode = 0;
  history: number[] = [];
  fog;
  route;
  optimum;
  hint = false;
  won = false;
  radius;
  /** Optional dead-end salvage; never part of the mandatory route. */
  salvage: number[];
  collected: boolean[];
  /** Move count at which the sonar ping is ready again. */
  pingReadyAt = 0;
  constructor(options: Options) {
    const m = (this.world = create(options));
    this.pos = m.start;
    this.radius = m.cfg.radius;
    this.fog = illuminate(m, this.pos, [], this.radius);
    this.route = solve(m, this.pos, 0);
    this.optimum = this.route.length;
    this.salvage = pickSalvage(m);
    this.collected = this.salvage.map(() => false);
  }
  /** Real moves only; waiting turns do not recharge the ping. */
  get moves() {
    let n = 0;
    for (let i = 0; i < this.history.length; i++)
      if ((this.history[i + 1] ?? this.pos) !== this.history[i]) n++;
    return n;
  }
  get collectedCount() {
    return this.collected.filter(Boolean).length;
  }
  get pingCooldown() {
    return Math.max(0, this.pingReadyAt - this.moves);
  }
  /**
   * Sonar ping: pure information. It spends no turn, advances no tide
   * phase, reveals no fog memory and cannot change the optimum; it
   * only recharges over the next few real moves.
   */
  ping() {
    if (this.won || this.pingCooldown > 0) return false;
    this.pingReadyAt = this.moves + PING_COOLDOWN_MOVES;
    return true;
  }
  scan(r: number) {
    this.radius = Math.min(9, Math.max(2, r | 0));
    this.fog = illuminate(this.world, this.pos, this.fog, this.radius);
  }
  step(d: number) {
    if (this.won) return false;
    const s = next(this.world, this.pos, this.mode, d);
    if (!s) return false;
    this.history.push(this.pos);
    this.pos = s.pos;
    const found = this.salvage.indexOf(this.pos);
    if (found >= 0) this.collected[found] = true;
    this.mode = s.mode;
    this.scan(this.radius);
    this.route = solve(this.world, this.pos, this.mode);
    this.won = finished(this.world, this.pos, this.mode);
    return true;
  }
  snapshot() {
    const { floor, w, h, start, exit, cfg, gates } = this.world;
    return structuredClone({
      floor,
      w,
      h,
      start,
      exit,
      cfg,
      gates,
      pos: this.pos,
      mode: this.mode,
      steps: this.history.length,
      fog: this.fog,
      radius: this.radius,
      route: this.route,
      optimum: this.optimum,
      hint: this.hint,
      won: this.won,
      salvage: this.salvage,
      collected: this.collected,
      pingReadyAt: this.pingReadyAt,
      moves: this.moves,
    });
  }
}

export interface ClickPath {
  /** Deltas to execute in order; 0 = wait one turn in front of a closed gate. */
  steps: number[];
  /** Cells visited, starting cell excluded, target included. */
  cells: number[];
  /** Total waiting turns inserted before closed gates. */
  waitTurns: number;
  /** First gate that forces a wait, with its wait length. */
  gateWait?: { cell: number; turns: number };
}
/**
 * BFS over explored (fog > 0) floor cells only, so click-to-move can never
 * route through uncharted water. Tide gates stay honest: entering a gate
 * cell is scheduled at an open phase by inserting real wait turns (0) in
 * front of it, exactly as manual play would spend them.
 */
export function findPath(s: Run, target: number): ClickPath | null {
  const { w, h, floor } = s.world;
  if (
    target < 0 ||
    target >= w * h ||
    target === s.pos ||
    !floor[target] ||
    !s.fog[target]
  )
    return null;
  const prev = new Map<number, number>([[s.pos, -1]]);
  const queue = [s.pos];
  for (let head = 0; head < queue.length; head++) {
    const p = queue[head];
    if (p === target) break;
    const x = p % w;
    for (const d of s.world.offsets) {
      const q = p + d;
      if (q < 0 || q >= w * h || prev.has(q) || !floor[q] || !s.fog[q])
        continue;
      if (Math.abs(d) === 1 && Math.floor(q / w) !== Math.floor(p / w))
        continue;
      if (Math.abs(d) === 1 && Math.abs((q % w) - x) !== 1) continue;
      prev.set(q, p);
      queue.push(q);
    }
  }
  if (!prev.has(target)) return null;
  const cells: number[] = [];
  for (let p = target; p !== s.pos; p = prev.get(p)!) cells.push(p);
  cells.reverse();
  const steps: number[] = [];
  let at = s.pos,
    waitTurns = 0,
    gateWait: ClickPath["gateWait"];
  for (const cell of cells) {
    let waits = 0;
    while (!open(s.world, cell, s.mode + steps.length + waits + 1)) waits++;
    if (waits && !gateWait) gateWait = { cell, turns: waits };
    waitTurns += waits;
    for (let i = 0; i < waits; i++) steps.push(0);
    steps.push(cell - at);
    at = cell;
  }
  return { steps, cells, waitTurns, gateWait };
}
