import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url)),
  strict = process.argv.includes("--strict");
const read = (p) => fs.readFileSync(root + p, "utf8"),
  json = (p) => JSON.parse(read(p));
const sha = (p) =>
  createHash("sha256")
    .update(fs.readFileSync(root + p))
    .digest("hex");
const doc = read("PROVENANCE_AND_LICENSE.md"),
  reg = json("04_rubric/manifest.json");
const spec = json("02_inputs/spec_10213_mazerunner_vis.json");
assert.equal(spec.scene, "迷宫寻路");
assert.equal(spec.project, "MazeRunner Vision #10213");
assert.equal(spec.mission, reg.mission);
assert(read("01_prompt/prompt.md").includes("迷宫寻路"));
for (const term of ["MIT", "CC0-1.0", "AI 模型训练", "评测", "改写"])
  assert(doc.includes(term));
const entries = read("02_inputs/SHA256SUMS").trim().split("\n");
assert.equal(entries.length, 6);
for (const row of entries) {
  const [h, f] = row.split("  ");
  assert.equal(sha("02_inputs/" + f), h, f);
}
const other = new Set(reg.prior.flatMap((r) => r.sha256));
for (const [f, d] of Object.entries(reg.unique)) {
  assert.equal(sha(f), d, f);
  assert(!other.has(d), "Duplicate " + f);
}
const lock = json("03_solution/package-lock.json");
for (const [k, v] of Object.entries(lock.packages))
  if (k) {
    assert(v.integrity && v.resolved.startsWith("https://registry.npmjs.org/"));
    assert(["MIT", "Apache-2.0", "ISC", "BSD-3-Clause"].includes(v.license), k);
  }
if (strict) {
  assert(reg.prior.length >= 3);
  for (const f of [
    "README.md",
    "SETUP_ENV.md",
    "LICENSE",
    "licenses/CC0-1.0.txt",
    "04_rubric/RUBRIC.md",
    "04_rubric/rubric.json",
    "03_solution/src/maze_gen.ts",
    "03_solution/src/bfs_oracle.ts",
    "03_solution/src/fog_vision.ts",
    "03_solution/src/player_nav.ts",
  ])
    assert(read(f).trim().length > 30, f);
  for (const f of Object.keys(reg.unique).filter((k) =>
    /\.(ts|md|json|svg)$/.test(k),
  ))
    assert(
      !/\/Users\/|\/home\/|Authorization:\s*Bearer|-----BEGIN .*PRIVATE KEY|sk-[a-zA-Z0-9]{20,}/.test(
        read(f),
      ),
      f,
    );
  const html = read(json("03_solution/package.json").name + ".html");
  assert(
    html.includes("data:image/png;base64,") &&
      !/(?:src|href)=["']https?:|\/Users\//.test(html),
  );
}
const summary = {
  project: spec.project,
  strict,
  ok: true,
  inputs: entries.length,
  uniqueFiles: Object.keys(reg.unique).length,
  comparedProjects: reg.prior.map((r) => r.order),
  referenceHashes: other.size,
};
fs.writeFileSync(
  root + "04_rubric/provenance_report.json",
  JSON.stringify(summary, null, 2) + "\n",
);
console.log("PASS", summary);
