import { open, type Maze } from "./mission";
// DFS and Prim both produce a tree. Cancel opposite edge pairs to recover its
// simple channel, then spend the minimum delay immediately before each shutter.
// Earliest arrival is dominant because every tile permits waiting.
export function preferHold(
  m: Maze,
  start: number,
  phase: number,
  plan: number[],
) {
  const channel: number[] = [];
  for (const d of plan) {
    if (!d) continue;
    if (channel.at(-1) === -d) channel.pop();
    else channel.push(d);
  }
  const out: number[] = [];
  let p = start;
  for (const d of channel) {
    while (!open(m, p + d, phase + out.length + 1)) out.push(0);
    out.push(d);
    p += d;
  }
  if (out.length !== plan.length)
    throw Error("Tide schedule disagrees with BFS");
  return out;
}
