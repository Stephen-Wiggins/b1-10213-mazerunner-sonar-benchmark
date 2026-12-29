import { $, icon, button, pad, dialogs } from "./controls";
import type { Run } from "./player_nav";
import { open } from "./mission";
export const title = "深潜信标",
  victory = "已接通信标",
  extra = "wait";
export const view = `<canvas id="board" aria-label="迷宫，可点击通路、滑动或使用方向键"></canvas>
<header><div class="brand"><small>ABYSSAL RELAY</small><h1>${title.slice(0, 2)}<span>${title.slice(2)}</span></h1></div>
<div class="readings"><div>已用回合<strong id="steps"></strong></div><div>最优回合<strong id="opt"></strong></div></div>
<nav>${button("restart", "重新开始", "restart", true)}${button("sound", "音效", "silent", true)}${button("options", "地图设置", "options", true)}${button("help", "玩法指南", "help", true)}</nav></header>
<div class="tide"><div class="tele"><span class="pulse"></span><b id="target">前方潮闸</b><span class="phaseWrap"><i>潮相</i><span id="phase"></span></span></div><small id="tideNote">穿过潮闸 · 抵达信标</small></div><div id="depth"></div>
<button id="chart" title="切换全图 M" aria-label="切换全图"><canvas id="map"></canvas><span>${icon("chart")}<i id="mapTitle">全图</i> <strong id="seen"></strong></span><span class="legend" aria-hidden="true"><i class="lg-you"></i>你<i class="lg-gate"></i>潮闸<i class="lg-exit"></i>信标<i class="lg-sample"></i>样本</span></button>
<aside><p id="note" role="status"></p>
<div id="salvage" aria-label="可选样本回收进度"><span id="salvageDots" aria-hidden="true"></span><b id="salvageText">样本 0/5</b></div>
<div class="action">${button("wait", "等待")}<button id="ping" title="声呐扫描 P · 不耗回合" aria-label="声呐扫描，不耗回合">${icon("sonar")}<span id="pingLabel">声呐</span></button>${button("hint", "提示")}${button("step", "单步")}</div>
<label class="range">声呐<input id="radius" aria-label="视野半径" type="range" min="2" max="9"><output id="value"></output></label>
</aside>
<div class="pad">${pad}</div>${dialogs}`;
export const guide =
  "<p>驾驶黄色潜艇，穿越四道潮闸，抵达右下角金色信标。潮闸每四回合开放两次。字母对应前方目标闸。面板下方直接写明：现在开放还是关闭、还等几回合可通行；01–04 小色条只是潮相参考，白框是下一回合。闸门绿灯开启可进入，红灯关闭要等待。全图和小地图只显示已探索的水域，未探索的潮闸、信标和样本不会提前露出来；提示箭头只指下一步。</p><p>空格或点击等待可原地度过一回合。离开闸门无需等候。撞墙、撞闸不耗回合。点击任意已探索的通路格，潜艇会沿路自动潜航；途中遇上关闭的潮闸会在闸前停下等够回合再穿过，不会绕过潮汐。把鼠标停在目标格上可预览路线和等待回合。</p><p>死胡同里散落着可选的样本罐与黑匣子碎片，绕路回收只影响结算的回收评级，不改变最优航程。按 P 或点声呐可发出一次扫描，扩散环会短暂照亮附近的样本与潮闸；扫描不耗回合，每移动六步充能一次。</p>";
/** Turns to hold position before stepping into gate cell `gate` opens. */
export function gateWaitTurns(s: Run, gate: number, movesAway = 1) {
  let wait = 0;
  while (!open(s.world, gate, s.mode + movesAway + wait)) wait++;
  return wait;
}
export function update(s: Run) {
  $("depth").textContent =
    "DEPTH  /  " + (1080 + Math.floor(s.pos / s.world.w) * 8) + " m";
  let gate = s.pos,
    found = false,
    movesAway = 0;
  for (const d of s.route) {
    if (!d) continue;
    gate += d;
    movesAway++;
    if (s.world.gates[gate] !== undefined) {
      found = true;
      break;
    }
  }
  const rank = Object.keys(s.world.gates).indexOf(String(gate)) + 1;
  $("target").textContent = found
    ? "前方潮闸 " + String.fromCharCode(64 + rank)
    : "前方无潮闸";
  $("phase").innerHTML = [0, 1, 2, 3]
    .map(
      (i) =>
        `<b class="${!found ? "off" : open(s.world, gate, i) ? "free" : "shut"} ${i === (s.mode + 1) % 4 ? "on" : ""}">0${i + 1}</b>`,
    )
    .join("");
  const letter = String.fromCharCode(64 + rank);
  const note = $("tideNote");
  if (found) {
    // Plain words first: open or shut, how many turns to wait, whether
    // you can go through. The 01-04 chips stay as small print; nobody
    // should have to decode a highlighted number to play.
    const wait = gateWaitTurns(s, gate, movesAway);
    note.textContent =
      movesAway <= 1
        ? wait > 0
          ? "潮闸 " + letter + " 关闭中 · 还等 " + wait + " 回合可通行"
          : "潮闸 " + letter + " 开放中 · 现在可以穿过"
        : wait > 0
          ? "距潮闸 " +
            letter +
            " 还有 " +
            movesAway +
            " 步 · 抵达时关闭，还需等 " +
            wait +
            " 回合"
          : "距潮闸 " +
            letter +
            " 还有 " +
            movesAway +
            " 步 · 抵达时开放，可直接通行";
    note.classList.toggle("warn", wait > 0);
  } else {
    note.textContent = "已过全部潮闸 · 前往金色信标";
    note.classList.remove("warn");
  }
  const near = s.world.offsets.find(
    (d) => s.world.gates[s.pos + d] !== undefined,
  );
  if (near !== undefined) {
    const wait = gateWaitTurns(s, s.pos + near);
    return wait === 0
      ? "绿灯 · 下步可以穿闸"
      : "红灯 · 还需等待 " + wait + " 回合（空格等待）";
  }
  return s.history.length
    ? "最短剩余航程 " + s.route.length + " 回合"
    : "方向键潜航 · 空格等待";
}
export function block(s: Run, d: number) {
  if (!s.world.floor[s.pos + d]) return "前方有暗礁，请调整航向";
  const wait = gateWaitTurns(s, s.pos + d);
  return "潮闸关闭 · 还需等待 " + wait + " 回合，按空格等待";
}
