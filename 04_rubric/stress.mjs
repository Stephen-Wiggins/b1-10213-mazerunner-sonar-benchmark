import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import fs from "node:fs";
import { validate } from "./oracle.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(root + "03_solution/package.json");
const { createServer } = await import(
  pathToFileURL(
    require
      .resolve("vite/package.json")
      .replace(/package.json$/, "dist/node/index.js"),
  )
);
const server = await createServer({
  root: root + "03_solution",
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  appType: "custom",
  logLevel: "error",
});
try {
  const { Run } = await server.ssrLoadModule("/src/player_nav.ts");
  const { spec } = await server.ssrLoadModule("/src/maze_gen.ts");
  const initial = new Run(spec).snapshot();
  const results = [];
  for (const algorithm of ["DFS", "Prim"]) {
    let min = Infinity,
      max = 0;
    for (let i = 0; i < 128; i++) {
      const cfg = {
        algorithm,
        width: 14 + (i % 23),
        height: 12 + ((i * 7) % 13),
        seed: (spec.seed + Math.imul(i, 2654435761)) >>> 0,
        radius: 2 + (i % 8),
      };
      const run = new Run(cfg),
        s = run.snapshot();
      validate(s);
      assert.deepEqual(s, new Run(cfg).snapshot());
      for (const d of s.route) {
        assert(run.step(d));
        assert.equal(run.route.length + run.history.length, s.optimum);
      }
      assert(run.won);
      assert(!run.step(1));
      min = Math.min(min, s.optimum);
      max = Math.max(max, s.optimum);
    }
    results.push({ algorithm, cases: 128, min, max });
  }
  console.log("PASS", results);
  fs.writeFileSync(
    root + "04_rubric/stress_report.json",
    JSON.stringify({ project: spec.project, results }, null, 2) + "\n",
  );
  if (process.argv.includes("--fixture"))
    fs.writeFileSync(
      root + "02_inputs/baseline.json",
      JSON.stringify(
        {
          grid: Array.from({ length: initial.h }, (_, i) =>
            initial.floor
              .slice(i * initial.w, (i + 1) * initial.w)
              .map((v) => (v ? "." : "#"))
              .join(""),
          ),
          start: initial.start,
          exit: initial.exit,
          marks: initial.marks,
          gates: initial.gates,
          optimal: initial.optimum,
          solution: initial.route
            .map((d) =>
              d === 0
                ? "."
                : d === 1
                  ? "R"
                  : d === -1
                    ? "L"
                    : d > 0
                      ? "D"
                      : "U",
            )
            .join(""),
        },
        null,
        2,
      ) + "\n",
    );
} finally {
  await server.close();
}
