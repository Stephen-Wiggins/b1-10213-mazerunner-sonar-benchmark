import type { Maze } from "./mission";
// 0 = uncharted, 1 = remembered, 2 = inside current light / sonar disc.
export function illuminate(
  m: Maze,
  at: number,
  old: number[],
  radius: number,
): number[] {
  return m.floor.map((_, i) =>
    Math.hypot(
      (i % m.w) - (at % m.w),
      Math.floor(i / m.w) - Math.floor(at / m.w),
    ) <= radius
      ? 2
      : old[i]
        ? 1
        : 0,
  );
}
