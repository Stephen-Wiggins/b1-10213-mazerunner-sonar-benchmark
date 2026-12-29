import { carve, distances, spec, type Options } from "./maze_gen";
export const states = spec.period;
export function create(options: Options) {
  const b = carve(options),
    dist = distances(b, b.exit);
  const channel = [b.start];
  while (channel.at(-1) !== b.exit) {
    const p = channel.at(-1)!;
    channel.push(p + b.offsets.find((d) => dist[p + d] === dist[p] - 1)!);
  }
  // A tree has a unique trunk. Put gates on separated edges and offset their tide windows.
  const gates: Record<number, number> = {};
  for (let i = 1; i <= spec.locks; i++) {
    const k = Math.floor(((channel.length - 1) * i) / (spec.locks + 1)) | 1;
    gates[channel[k]] =
      i === 1 ? (k + 1) % states : Math.floor(b.rnd() * states);
  }
  return { ...b, gates };
}
export type Maze = ReturnType<typeof create>;
export function open(m: Maze, p: number, t: number) {
  return (
    m.gates[p] === undefined ||
    (t - m.gates[p] + states) % states < spec.openFor
  );
}
// A gate tests the arrival phase. Holding position is legal even when the shutter is closed.
export function next(m: Maze, at: number, phase: number, d: number) {
  const pos = at + d,
    mode = (phase + 1) % states;
  if (
    d !== 0 &&
    (!m.offsets.includes(d) || !m.floor[pos] || !open(m, pos, mode))
  )
    return null;
  return { pos, mode };
}
export function finished(m: Maze, pos: number, _phase: number) {
  return pos === m.exit;
}
