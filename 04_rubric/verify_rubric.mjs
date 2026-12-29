import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { baseline, path as shortest, validate } from "./oracle.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(root + "03_solution/package.json");
const { chromium } = require("playwright");
const vite = await import(
  pathToFileURL(
    require
      .resolve("vite/package.json")
      .replace(/package.json$/, "dist/node/index.js"),
  )
);
const spec = require(root + "02_inputs/spec_10213_mazerunner_vis.json");
const cli = process.argv,
  offline = cli.includes("--offline"),
  strict = cli.includes("--strict");
const output = cli.includes("--report")
  ? cli[cli.indexOf("--report") + 1]
  : root + "04_rubric/" + (offline ? "offline" : "rubric") + "_report.json";
const report = {
  project: spec.project,
  mode: offline ? "file" : "preview",
  strict,
  passed: false,
  tests: [],
  errors: [],
  samples: [],
};
const rubric = require(root + "04_rubric/rubric.json");
const record = (code, details) => {
  assert(rubric.some((r) => r.id === code));
  report.tests.push({ code, passed: true, details });
  console.log("PASS", code, details);
};
const shots = root + "04_rubric/screenshots/";
fs.mkdirSync(shots, { recursive: true });
let browser, server;
try {
  const config = { headless: true };
  if (process.env.CHROME_PATH) config.executablePath = process.env.CHROME_PATH;
  else if (!fs.existsSync(chromium.executablePath())) config.channel = "chrome";
  try {
    browser = await chromium.launch(config);
  } catch {
    browser = await chromium.launch({ headless: true, channel: "chrome" });
  }
  let url;
  if (offline)
    url = pathToFileURL(
      root + require(root + "03_solution/package.json").name + ".html",
    ).href;
  else {
    server = await vite.preview({
      root: root + "03_solution",
      logLevel: "error",
      preview: { host: "127.0.0.1", port: 4173, strictPort: false },
    });
    url = server.resolvedUrls.local[0];
  }
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(7500);
  const state = () => page.evaluate(() => window.mazeProbe);
  const click = (id) => page.locator("#" + id).click();
  const shot = async (name) => {
    if (!offline)
      await page.screenshot({ path: shots + name + ".png", fullPage: true });
  };
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") report.errors.push(m.text().slice(0, 150));
  });
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.protocol === "file:" || u.hostname === "127.0.0.1")
      return route.continue();
    report.errors.push("External request");
    return route.abort();
  });
  await page.goto(url);
  await page.waitForFunction(
    () => !!window.mazeProbe && document.body.dataset.ready === "true",
  );
  const init = await state();
  const fixed = require(root + "02_inputs/baseline.json");
  assert.deepEqual(
    init.floor,
    fixed.grid
      .join("")
      .split("")
      .map((x) => Number(x === ".")),
  );
  assert.deepEqual(init.marks ?? init.gates, fixed.marks ?? fixed.gates);
  assert.equal(
    init.route
      .map((d) =>
        d === 0 ? "." : d === 1 ? "R" : d === -1 ? "L" : d > 0 ? "D" : "U",
      )
      .join(""),
    fixed.solution,
  );
  validate(init);
  assert.equal(init.optimum, 48);
  assert.equal(init.cfg.seed, spec.seed);
  assert.equal(init.cfg.algorithm, spec.algorithm);
  assert.equal(init.w, spec.width);
  assert.equal(init.h, spec.height);
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(
      () =>
        Math.abs(
          document.getElementById("board").width /
            document.getElementById("board").height -
            innerWidth / innerHeight,
        ) < 0.01,
    );
    const visual = await page.evaluate(async () => {
      const bg = getComputedStyle(
        document.getElementById("victory"),
        "::before",
      ).backgroundImage.match(/url\("([^"]+)"\)/);
      if (!bg) throw Error("Artwork missing");
      const im = new Image();
      im.src = bg[1];
      await im.decode();
      const rect = (s) => document.querySelector(s).getBoundingClientRect();
      const board = document.querySelector("canvas"),
        aside = rect("#chart"),
        b = rect("canvas");
      const ctx = board.getContext("2d"),
        pixels = ctx.getImageData(0, 0, board.width, board.height).data;
      const colors = new Set();
      for (let i = 0; i < pixels.length; i += 508)
        colors.add(pixels[i] * 65536 + pixels[i + 1] * 256 + pixels[i + 2]);
      const all = [
        ...document.querySelectorAll(
          "header button,header strong,.brand,aside button,.range,#note,#chart,.pad button,.quest,.tide",
        ),
      ];
      const boxes = all.map((n) => n.getBoundingClientRect());
      const clean = all.every((n, i) => {
        const r = boxes[i];
        return (
          r.width > 0 &&
          r.left >= 0 &&
          r.right <= innerWidth + 0.5 &&
          r.top >= 0 &&
          r.bottom <= innerHeight + 1 &&
          n.scrollWidth <= n.clientWidth + 1 &&
          boxes
            .slice(i + 1)
            .every(
              (t) =>
                t.bottom <= r.top + 0.5 ||
                t.top >= r.bottom - 0.5 ||
                t.right <= r.left + 0.5 ||
                t.left >= r.right - 0.5,
            )
        );
      });
      return {
        clean,
        colors: colors.size,
        bg: im.width,
        board: [b.x, b.y, b.width, b.height].map(Math.round),
        panel: [aside.x, aside.y, aside.width, aside.height].map(Math.round),
        noScroll:
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight + 1,
        ratio: Math.abs(b.width / b.height - board.width / board.height),
      };
    });
    await shot(width + "-start");
    assert(
      visual.clean &&
        visual.noScroll &&
        visual.ratio < 0.01 &&
        visual.colors > 150 &&
        visual.bg >= 1200,
      JSON.stringify(visual),
    );
    if (width > 900) {
      const plan = rubric.find((r) => r.id === "V1").rects[width];
      for (const key of ["board", "panel"])
        visual[key].forEach((v, i) =>
          assert(
            Math.abs(v - plan[key][i]) <= 12,
            key + " disagrees with blueprint " + JSON.stringify(visual),
          ),
        );
    }
    record("V1", { width, height, ...visual });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.keyboard.press("ArrowUp");
  assert.deepEqual(await state(), init);
  const dir = (d) =>
    d === 1
      ? "ArrowRight"
      : d === -1
        ? "ArrowLeft"
        : d === init.w
          ? "ArrowDown"
          : d === -init.w
            ? "ArrowUp"
            : "Space";
  await page.keyboard.press(dir(init.route[0]));
  assert.equal((await state()).steps, 1);
  await page.keyboard.press(dir(-init.route[0]));
  assert.equal((await state()).steps, 2);
  assert.equal((await state()).pos, init.start);
  await click("restart");
  assert.deepEqual(await state(), init);
  await click("hint");
  assert.equal((await state()).hint, true);
  await click("step");
  assert.equal((await state()).pos, init.start + init.route[0]);
  await click("restart");
  assert.deepEqual(await state(), init);
  await click(dir(init.route[0]).replace("Arrow", "").toLowerCase());
  assert.equal((await state()).steps, 1);
  await click("restart");
  const p = init.start + init.route[0];
  const tile = Math.min(
    1280 / (init.marks ? 10.8 : 8.5),
    720 / (init.marks ? 6.3 : 5.4),
  );
  const rect = {
    x: 1280 * (init.marks ? 0.258 : 0.33) - tile * 1.5,
    y: 720 * (init.marks ? 0.337 : 0.36) - tile * 1.5,
    width: tile * init.w,
    height: tile * init.h,
  };
  await page.mouse.click(
    rect.x + (rect.width * ((p % init.w) + 0.5)) / init.w,
    rect.y + (rect.height * (Math.floor(p / init.w) + 0.5)) / init.h,
  );
  assert.equal((await state()).pos, p);
  await click("restart");
  await click("chart");
  assert(await page.locator("body.wide").count());
  assert.deepEqual(await state(), init);
  await shot("survey");
  await page.keyboard.press("m");
  assert(!(await page.locator("body.wide").count()));
  const q = init.start + 3 * init.route[0];
  await page.mouse.click(
    rect.x + tile * ((q % init.w) + 0.5),
    rect.y + tile * (Math.floor(q / init.w) + 0.5),
  );
  await page.waitForFunction(() => window.mazeProbe.steps === 3);
  assert.equal((await state()).pos, q);
  await click("restart");
  await click("sound");
  await click("sound");
  await click("help");
  await page.keyboard.press("Escape");
  record(
    "F1",
    "Wall, keyboard, D-pad, adjacent tile, 3-tile walk, wide view, step, sound and restart",
  );
  await page.focus("#radius");
  await page.keyboard.press("End");
  const lit = await state();
  assert.equal(lit.radius, 9);
  assert.deepEqual(lit.route, init.route);
  await page.keyboard.press("Home");
  const dim = await state();
  assert.equal(dim.radius, 2);
  assert(dim.fog.includes(1));
  assert.deepEqual(dim.route, init.route);
  assert.deepEqual(dim.fog.map(Boolean), lit.fog.map(Boolean));
  await click("restart");
  assert.deepEqual(await state(), init);
  record("F2", "Fog memory and oracle independence");
  // Run keyboard events in short batches. The probe is read only, never used for teleportation.
  async function walk(ds) {
    for (let i = 0; i < ds.length; i += 12) {
      const keys = ds.slice(i, i + 12).map(dir);
      await page.evaluate((keys) => {
        for (const key of keys)
          window.dispatchEvent(
            new KeyboardEvent("keydown", { key: key === "Space" ? " " : key }),
          );
      }, keys);
    }
  }
  if (init.marks) {
    const direct = shortest(init, init.start, init.exit);
    assert(init.marks.some((p) => !direct.includes(p)));
    await walk(direct.map((p, i) => p - (i ? direct[i - 1] : init.start)));
    const early = await state();
    assert.equal(early.pos, init.exit);
    assert(!early.won && early.route.length > 0);
    await shot("locked");
    await click("restart");
  } else {
    const i = init.route.indexOf(0);
    assert(i > 0);
    await walk(init.route.slice(0, i));
    const before = await state();
    await page.keyboard.press(dir(init.route.slice(i).find(Boolean)));
    assert.deepEqual(await state(), before);
    await shot("locked");
    await page.keyboard.press("Space");
    const after = await state();
    assert.equal(after.pos, before.pos);
    assert.equal(after.steps, before.steps + 1);
    assert.equal(after.mode, (before.mode + 1) % 4);
    await click("restart");
  }
  record(
    "F3",
    init.marks
      ? "Door locked without all three"
      : "Closed gate refused, wait consumed one turn",
  );
  await click("hint");
  const mid = Math.floor(init.optimum / 2);
  await walk(init.route.slice(0, mid));
  const halfway = await state();
  assert.equal(halfway.route.length, init.optimum - mid);
  assert.notDeepEqual(halfway.fog, init.fog);
  assert.equal(await page.innerText("#steps"), String(mid));
  await shot("mid");
  await click("chart");
  await shot("route");
  await click("chart");
  await walk(init.route.slice(mid));
  const end = await state();
  assert(
    end.won &&
      end.pos === end.exit &&
      end.steps === init.optimum &&
      end.route.length === 0,
  );
  assert(await page.isVisible("#victory"));
  assert((await page.innerText("#result")).includes("多用 0"));
  await shot("finish");
  await click("review");
  assert(await page.isDisabled("#step"));
  await page.keyboard.press("ArrowLeft");
  assert.deepEqual(await state(), end);
  await click("restart");
  assert.deepEqual(await state(), init);
  // Extra round trips preserve position and (on sonar) the four-phase clock.
  const detour = init.gates ? [0, 0, 0, 0] : [init.route[0], -init.route[0]];
  await walk([...detour, ...init.route]);
  const late = await state();
  assert(late.won && late.steps === init.optimum + detour.length);
  assert(
    (await page.innerText("#result")).includes("多用 " + detour.length + " "),
  );
  await click("again");
  assert.deepEqual(await state(), init);
  record("Q1", {
    independent: baseline(init),
    actual: end.steps,
    detour: late.steps,
    waits: init.route.filter((n) => !n).length,
  });
  await click("options");
  await click("shuffle");
  const shuffled = await state();
  assert.notEqual(shuffled.cfg.seed, spec.seed);
  assert.notDeepEqual(shuffled.floor, init.floor);
  validate(shuffled);
  await page.keyboard.press("ArrowLeft");
  assert.deepEqual(await state(), shuffled);
  await click("restart");
  assert.deepEqual(await state(), shuffled);
  for (const algorithm of ["Prim", "DFS"])
    for (const [i, v] of spec.cases.entries()) {
      await click("options");
      await page.selectOption("#algorithm", algorithm);
      for (const name of ["seed", "width", "height"])
        await page.fill("#" + name, String(v[name]));
      await click("apply");
      const sample = await state();
      validate(sample);
      assert.equal(sample.cfg.algorithm, algorithm);
      assert.equal(sample.cfg.seed, v.seed);
      assert.deepEqual(
        [sample.w, sample.h],
        [
          [17, 15],
          [35, 23],
          [15, 13],
        ][i],
      );
      report.samples.push({
        algorithm,
        seed: v.seed,
        width: sample.w,
        height: sample.h,
        optimal: sample.optimum,
      });
      await click("step");
      await click("restart");
      assert.deepEqual(await state(), sample);
    }
  record(
    "Q2",
    "Random, 6 boundary/algorithm combinations, deterministic restart",
  );
  assert.deepEqual(report.errors, []);
  record("F4", "No external requests, console or page errors");
  if (strict)
    for (const { id } of rubric)
      assert(
        report.tests.some((t) => t.code === id),
        "Missing " + id,
      );

  report.passed = true;
} finally {
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  await browser?.close();
  if (server) await server.close();
}
