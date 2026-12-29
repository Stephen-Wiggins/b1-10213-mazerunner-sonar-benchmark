import "./style.css";
import { Run, findPath } from "./player_nav";
import { spec, type Options } from "./maze_gen";
import { $, audio } from "./controls";
import { view, update, block, guide, victory, extra } from "./panel";
import { makeView, toggle, hit, markPing } from "./paint";
import { salvageKind } from "./salvage";
$("app").innerHTML = view;
document.querySelector("article")!.innerHTML = guide;
const board = $<HTMLCanvasElement>("board"),
  draw = makeView(board),
  play = audio();
const input = (id: string) => $<HTMLInputElement>(id),
  modal = (id: string) => $<HTMLDialogElement>(id);
const busy = () => !!document.querySelector("dialog[open]");
let s: Run;
Object.defineProperty(window, "mazeProbe", {
  get: () => Object.freeze(s.snapshot()),
});
for (const k of ["steps", "opt"]) {
  $(k).insertAdjacentHTML(
    "afterend",
    '<svg aria-hidden="true" viewBox="0 0 84 5"><path d="M2 2.5H82"/><path id="g-' +
      k +
      '" d="M2 2.5H82" pathLength="100"/></svg>',
  );
}
const unit = extra ? "回合" : "步";
function refresh(msg = "") {
  const { cfg, w } = s.world;
  const first = s.route[0];
  const arrow =
    first === 1
      ? "向右 →"
      : first === -1
        ? "向左 ←"
        : first === w
          ? "向下 ↓"
          : first === -w
            ? "向上 ↑"
            : "原地等待";
  $("steps").textContent = String(s.history.length);
  $("opt").textContent = String(s.optimum);
  $("seen").textContent =
    Math.floor((100 * s.fog.filter(Boolean).length) / s.fog.length) + "%";
  input("radius").style.setProperty(
    "--progress",
    (100 * (s.radius - 2)) / 7 + "%",
  );
  $("value").textContent = s.radius + " 格";
  $("identity").textContent =
    cfg.algorithm +
    "  /  " +
    cfg.width +
    " × " +
    cfg.height +
    "  /  #" +
    cfg.seed;
  $("hint").setAttribute("aria-pressed", String(s.hint));
  for (const [k, value] of Object.entries({
    steps: (100 * s.history.length) / s.optimum,
    opt: 100 * (1 - s.route.length / s.optimum),
  })) {
    $("g-" + k).setAttribute(
      "stroke-dasharray",
      Math.max(0, Math.min(100, value)) + " 100",
    );
  }
  $("note").classList.toggle("warn", !!msg || s.hint);
  const status = update(s);
  $("salvageText").textContent =
    "样本 " + s.collectedCount + "/" + s.salvage.length;
  $("salvageDots").innerHTML = s.collected
    .map((got) => '<i class="' + (got ? "got" : "") + '"></i>')
    .join("");
  const cooling = s.pingCooldown;
  $("pingLabel").textContent = cooling ? "声呐 ·" + cooling : "声呐";
  $("ping").classList.toggle("cooling", cooling > 0);
  $("ping").setAttribute(
    "aria-label",
    cooling
      ? "声呐冷却中，再移动 " + cooling + " 步"
      : "声呐扫描，不耗回合",
  );
  for (const id of ["hint", "step", "ping", ...(extra ? ["wait"] : [])])
    $<HTMLButtonElement>(id).disabled = s.won;
  $("note").textContent = s.won
    ? "已完成 · 比最优多 " + (s.history.length - s.optimum) + " " + unit
    : msg ||
      (s.hint
        ? "建议" + arrow + "　还需 " + s.route.length + " " + unit
        : status);
  draw(s, performance.now());
}
let auto = 0;
function cancel() {
  clearTimeout(auto);
}
function start(cfg: Options) {
  cancel();
  document.querySelectorAll("dialog").forEach((d) => d.close());
  s = new Run(cfg);
  input("radius").value = String(s.radius);
  refresh();
}
function advance(d: number, msg = "") {
  cancel();
  if (s.won || busy()) return;
  const mode = s.mode;
  const heldBefore = s.collectedCount;
  if (!s.step(d)) {
    refresh(block(s, d));
    play(100);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      board.animate(
        [
          { translate: "0" },
          { translate: "-3px" },
          { translate: "3px" },
          { translate: "0" },
        ],
        { duration: 145 },
      );
    return;
  }
  const picked = s.collectedCount > heldBefore;
  play(
    s.won
      ? 1100
      : picked
        ? 1320
        : extra
          ? d === 0
            ? 340
            : 510
          : mode === s.mode
            ? 280
            : 840,
  );
  refresh(
    picked && !s.won
      ? "回收" +
        salvageKind(s.collected.lastIndexOf(true)) +
        " · 样本 " +
        s.collectedCount +
        "/" +
        s.salvage.length
      : msg ||
          (!extra && s.mode !== mode
            ? "萤火入队 · " + [1, 2, 4].filter((i) => i & s.mode).length + " / 3"
            : ""),
  );
  if (!matchMedia("(prefers-reduced-motion:reduce)").matches)
    $("steps").animate(
      [
        { transform: "translateY(-2px)", opacity: 0.66 },
        { transform: "translateY(0)", opacity: 1 },
      ],
      { duration: 210 },
    );
  if (s.won) {
    const count = s.history.length;
    $("rank").textContent =
      count === s.optimum ? "PERFECT ROUTE" : "MISSION COMPLETE";
    $("congrats").textContent = victory;
    $("result").textContent =
      "实际 " +
      count +
      " " +
      unit +
      " · 最优 " +
      s.optimum +
      " " +
      unit +
      " · 多用 " +
      (count - s.optimum) +
      " " +
      unit;
    const over = count - s.optimum,
      routeGrade = over === 0 ? "S" : over <= 4 ? "A" : over <= 10 ? "B" : "C",
      held = s.collectedCount,
      total = s.salvage.length,
      salvageGrade =
        held === total
          ? "S"
          : held >= total - 1
            ? "A"
            : held >= Math.ceil(total / 2)
              ? "B"
              : held > 0
                ? "C"
                : "—";
    $("salvageResult").textContent =
      "航线评级 " +
      routeGrade +
      " · 回收评级 " +
      salvageGrade +
      "（样本 " +
      held +
      "/" +
      total +
      "）";
    modal("victory").showModal();
  }
}
$("chart").onclick = () => {
  cancel();
  toggle();
  refresh();
};
const restart = () => start(s.world.cfg);
function shuffle() {
  let seed = crypto.getRandomValues(new Uint32Array(1))[0];
  if (seed === s.world.cfg.seed) seed = (seed + 1) >>> 0;
  start({ ...s.world.cfg, seed });
}
$("restart").onclick = $("again").onclick = restart;
$("shuffle").onclick = $("more").onclick = shuffle;
$("hint").onclick = () => {
  s.hint = !s.hint;
  refresh();
};
$("step").onclick = () => advance(s.route[0]);
function sonar() {
  if (s.won || busy()) return;
  if (!s.ping()) {
    refresh("声呐冷却中 · 再移动 " + s.pingCooldown + " 步充能");
    return;
  }
  markPing(s.pos, s.world.w);
  play(990);
  refresh("声呐扩散 · 附近样本与潮闸显形");
}
$("ping").onclick = sonar;
if (extra) $("wait").onclick = () => advance(0);
input("radius").onpointerup = () => input("radius").blur();
input("radius").oninput = (e) => {
  s.scan(Number((e.target as HTMLInputElement).value));
  refresh();
};
$("options").onclick = () => {
  for (const [k, v] of Object.entries(s.world.cfg))
    if (k !== "radius") input(k).value = String(v);
  modal("settings").showModal();
};
$("help").onclick = () => modal("helpBox").showModal();
document
  .querySelectorAll<HTMLElement>("[data-close]")
  .forEach((b) => (b.onclick = () => b.closest("dialog")!.close()));
$("params").onsubmit = (e) => {
  e.preventDefault();
  start({
    ...s.world.cfg,
    seed: +input("seed").value,
    algorithm: input("algorithm").value,
    width: +input("width").value,
    height: +input("height").value,
  });
};
const dirs = () => ({ up: -s.world.w, left: -1, down: s.world.w, right: 1 });
window.addEventListener("keydown", (e) => {
  if (busy() || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (
    e.target === input("radius") &&
    k.startsWith("arrow") &&
    e.target instanceof HTMLElement &&
    e.target.matches(":focus-visible")
  )
    return;
  const index = [
    "arrowup",
    "arrowleft",
    "arrowdown",
    "arrowright",
    "w",
    "a",
    "s",
    "d",
  ].indexOf(k);
  if (index >= 0) {
    e.preventDefault();
    advance(Object.values(dirs())[index % 4]);
    return;
  }
  if (k === " " && extra && !s.won) {
    e.preventDefault();
    advance(0);
    return;
  }
  if (e.repeat) return;
  if (k === "m") $("chart").click();
  if (k === "h") $("hint").click();
  if (k === "n") $("step").click();
  if (k === "p") sonar();
  if (k === "r") restart();
});
let timer = 0;
function stop() {
  clearTimeout(timer);
}
for (const name of ["up", "left", "down", "right"] as (keyof ReturnType<
  typeof dirs
>)[]) {
  const el = $(name);
  el.onpointerdown = (e) => {
    if (e.button !== 0) return;
    stop();
    el.setPointerCapture(e.pointerId);
    let first = true;
    const move = () => {
      if (busy()) return;
      advance(dirs()[name]);
      timer = window.setTimeout(move, first ? 350 : 132);
      first = false;
    };
    move();
  };
  el.onlostpointercapture = stop;
  el.onclick = (e) => {
    if (!e.detail) advance(dirs()[name]);
  };
}
window.addEventListener("blur", stop);
let point: number[] = [];
board.onpointerdown = (e) => {
  cancel();
  point = [e.clientX, e.clientY];
  board.setPointerCapture(e.pointerId);
};
board.onpointerup = (e) => {
  const dx = e.clientX - point[0],
    dy = e.clientY - point[1],
    { w, h } = s.world;
  const b = board.getBoundingClientRect();
  if (Math.hypot(dx, dy) > 12)
    advance(Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : w * Math.sign(dy));
  else {
    const p = hit(e.clientX - b.left, e.clientY - b.top);
    if (p === s.pos && extra) {
      advance(0);
      return;
    }
    // Click any charted, reachable cell: BFS along explored water only.
    // A closed tide gate on the way inserts real wait turns in front of
    // the gate; the tide clock is never skipped.
    const path =
      p >= 0 && p < w * h ? findPath(s, p) : null;
    if (!path) {
      refresh(
        p < 0 || p >= w * h || !s.world.floor[p]
          ? "前方有暗礁，请点通路格"
          : !s.fog[p]
            ? "该处尚未探索 · 先靠近声呐扫描"
            : "该处暂时无法到达",
      );
      return;
    }
    const queue = [...path.steps];
    const go = () => {
      if (s.won || busy() || !queue.length) return;
      const d = queue.shift()!;
      let waitsLeft = 0;
      while (queue[waitsLeft] === 0) waitsLeft++;
      advance(
        d,
        d === 0
          ? waitsLeft
            ? "潮闸关闭 · 还需等待 " + waitsLeft + " 回合（自动等待）"
            : "潮闸开启 · 继续前进"
          : "",
      );
      if (!s.won && queue.length) auto = window.setTimeout(go, 185);
    };
    go();
  }
};
start(spec);
window.addEventListener("resize", () => draw(s, performance.now()));
window.addEventListener("blur", cancel);
document
  .querySelectorAll("button:not(#ping)")
  .forEach((b) => b.addEventListener("pointerdown", cancel));
let last = 0;
function frame(t: number) {
  if (!busy() && t - last > 15) {
    draw(s, t);
    last = t;
  }
  requestAnimationFrame(frame);
}
if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
  requestAnimationFrame(frame);
