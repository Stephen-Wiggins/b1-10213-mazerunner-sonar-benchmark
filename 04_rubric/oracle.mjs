import assert from "node:assert/strict";
// Independent reference, deliberately imports no game modules.
export function path(s, a, b) {
  const work = [a],
    parent = new Map([[a, a]]);
  for (const p of work) {
    if (p === b) break;
    for (const q of [p - s.w, p + s.w, p - 1, p + 1])
      if (s.floor[q] && !parent.has(q)) {
        parent.set(q, p);
        work.push(q);
      }
  }
  assert(parent.has(b), "exit unreachable");
  const out = [];
  for (let q = b; q !== a; q = parent.get(q)) out.unshift(q);
  return out;
}
export function baseline(s) {
  if (s.marks) {
    assert.equal(new Set(s.marks).size, 3);
    // Any successful walk encounters one of six possible first-visit orders.
    return Math.min(
      ...[
        [0, 1, 2],
        [0, 2, 1],
        [1, 0, 2],
        [1, 2, 0],
        [2, 0, 1],
        [2, 1, 0],
      ].map((order) => {
        let a = s.start,
          total = 0;
        for (const b of [...order.map((i) => s.marks[i]), s.exit]) {
          total += path(s, a, b).length;
          a = b;
        }
        return total;
      }),
    );
  }
  // On the perfect maze every detour can be replaced by waiting before the next gate.
  const trunk = path(s, s.start, s.exit);
  assert.equal(Object.keys(s.gates).length, 4);
  assert.equal(trunk.filter((p) => p in s.gates).length, 4);
  let t = 0;
  for (const p of trunk) {
    t++;
    if (p in s.gates)
      while (![s.gates[p], (s.gates[p] + 1) % 4].includes(t % 4)) t++;
  }
  return t;
}
export function validate(s) {
  assert.equal(s.steps, 0);
  assert.equal(s.mode, 0);
  assert.equal(s.pos, s.w + 1);
  assert.equal(s.exit, s.w * s.h - s.w - 2);
  assert.equal(s.optimum, baseline(s));
  assert.equal(s.route.length, s.optimum);
  let p = s.start,
    t = 0;
  const visited = new Set([p]);
  for (const d of s.route) {
    assert([1, -1, s.w, -s.w, ...(s.gates ? [0] : [])].includes(d));
    t++;
    p += d;
    assert.equal(s.floor[p], 1);
    visited.add(p);
    if (d && s.gates && p in s.gates)
      assert([s.gates[p], (s.gates[p] + 1) % 4].includes(t % 4));
  }
  if (s.marks) for (const p of s.marks) assert(visited.has(p));
  assert.equal(p, s.exit);
}
