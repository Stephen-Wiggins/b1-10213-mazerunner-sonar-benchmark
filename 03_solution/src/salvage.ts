import { distances } from "./maze_gen";
import type { Maze } from "./mission";

/**
 * Optional expedition layer. Salvage sits only in dead ends (degree 1,
 * never start / exit / gate), so collecting it can never change the
 * mandatory route, the tide schedule, or the 48-turn optimum. Small
 * DFS snakes can have fewer than five dead ends; those maps simply
 * carry fewer samples instead of breaking the dead-end rule.
 */
export const SALVAGE_TARGET = 5;
/** Sonar ping recharges after this many real moves (waits excluded). */
export const PING_COOLDOWN_MOVES = 6;
/** Cells the ping ring sweeps before it fades. */
export const PING_RADIUS = 5.5;

export function deadEnds(m: Maze): number[] {
  const { w, h, floor, start, exit, gates } = m;
  const out: number[] = [];
  for (let p = 0; p < w * h; p++) {
    if (!floor[p] || p === start || p === exit || gates[p] !== undefined)
      continue;
    const x = p % w,
      y = Math.floor(p / w);
    let degree = 0;
    if (x > 0 && floor[p - 1]) degree++;
    if (x < w - 1 && floor[p + 1]) degree++;
    if (y > 0 && floor[p - w]) degree++;
    if (y < h - 1 && floor[p + w]) degree++;
    if (degree === 1) out.push(p);
  }
  return out;
}

/**
 * Deterministic banded spread: candidates are sorted by maze distance
 * from the start and split into five bands along the dive, so samples
 * turn up early, midway and late instead of clustering in one corner.
 * Inside a band the winner maximises its spatial distance to the
 * samples already chosen. Ties break on cell index, so the same seed
 * always yields the same cells. Returned nearest-first.
 */
export function pickSalvage(m: Maze): number[] {
  const candidates = deadEnds(m);
  if (!candidates.length) return [];
  const fromStart = distances(m, m.start);
  const sorted = [...candidates].sort(
    (a, b) => fromStart[a] - fromStart[b] || a - b,
  );
  const target = Math.min(SALVAGE_TARGET, sorted.length);
  const chosen: number[] = [];
  const xy = (p: number) => [p % m.w, Math.floor(p / m.w)] as const;
  for (let i = 0; i < target; i++) {
    const band = sorted.slice(
      Math.floor((i * sorted.length) / target),
      Math.floor(((i + 1) * sorted.length) / target),
    );
    let best = band[0],
      bestScore = -Infinity;
    for (const p of band) {
      const [x, y] = xy(p);
      const spread = chosen.length
        ? Math.min(
            ...chosen.map((q) => {
              const [qx, qy] = xy(q);
              return Math.hypot(x - qx, y - qy);
            }),
          )
        : 0;
      // First band: the nearest sample, so one is findable early.
      const score = chosen.length ? spread * 2 - fromStart[p] * 0.02 : -fromStart[p];
      if (score > bestScore || (score === bestScore && p < best)) {
        best = p;
        bestScore = score;
      }
    }
    chosen.push(best);
  }
  return chosen.sort((a, b) => fromStart[a] - fromStart[b] || a - b);
}

/** Alternate sample canisters and black-box shards along the dive. */
export const salvageKind = (index: number) =>
  index % 2 ? "黑匣子碎片" : "样本罐";
