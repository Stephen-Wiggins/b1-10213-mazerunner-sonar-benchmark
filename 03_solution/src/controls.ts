export const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const symbols: Record<string, string> = {
  chart: "M2 5l6-2 8 3 6-2v15l-6 2-8-3-6 2zM8 3v15M16 6v15",
  hint: "M9 18h6M10 21h4M8 15c0-3-3-3-3-7a7 7 0 0114 0c0 4-3 4-3 7z",
  restart: "M3 5v6h6M3 11a9 9 0 119 10 9 9 0 01-8-5",
  shuffle:
    "M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3l-3-3m3 3-3 3",
  help: "M22 12a10 10 0 11-20 0 10 10 0 1120 0M9 9a3 3 0 116 0c0 3-3 2-3 5m0 3v.3",
  silent: "M2 9h4l5-4v14l-5-4H2zM16 9l6 6m0-6-6 6",
  sound: "M2 9h4l5-4v14l-5-4H2zM15 8q4 4 0 8M18 5q7 7 0 14",
  options: "M3 6h4m4 0h10M3 18h10m4 0h4M7 4h4v4H7zM13 16h4v4h-4z",
  step: "M5 5v14l11-7zM19 5v14",
  wait: "M5 3h14M5 21h14M7 3q0 6 5 9-5 3-5 9m10 0q0-6-5-9 5-3 5-9",
  leaf: "M3 21Q7 13 15 9M6 16C0 3 16 7 20 2c2 11-3 20-14 14Z",
  sonar: "M21 12a9 9 0 11-9-9m5 9a5 5 0 11-5-5m0 5 8-8m-5 0h5v5",
  close: "M5 5l14 14M5 19 19 5",
  left: "M20 12H4l7-7m-7 7 7 7",
  right: "M4 12h16l-7-7m7 7-7 7",
  up: "M12 20V4l-7 7m7-7 7 7",
  down: "M12 4v16l-7-7m7 7 7-7",
};
export const icon = (k: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${symbols[k]}"/></svg>`;
export function button(id: string, label: string, k = id, small = false) {
  return `<button id="${id}" title="${label}" aria-label="${label}">${icon(k)}${small ? "" : label}</button>`;
}
export const pad = ["up", "left", "down", "right"]
  .map((k, i) => button(k, ["向上", "向左", "向下", "向右"][i], k, true))
  .join("");
export const dialogs = `
<dialog id="settings"><form id="params">
<h2>地图设置</h2><small id="identity"></small>
<label>地图种子<input id="seed" type="number" min="0" max="4294967295" required></label>
<label>生成算法<select id="algorithm"><option>DFS</option><option>Prim</option></select></label>
<div class="pair"><label>宽度<input id="width" required type="number"></label><label>高度<input id="height" required type="number"></label></div>
<p>宽 15–35，高 13–23。超出范围会自动修正，偶数向上取奇数。相同参数可以重现地图。</p>
<div class="pair"><button type="button" id="shuffle">随机换图</button><button type="button" data-close>取消</button></div><div class="apply"><button class="cta" id="apply">开始新局</button></div>
</form></dialog>
<dialog id="helpBox"><h2>玩法指南</h2><article></article>
<p>方向键、WASD 或滑动地图移动。也可以点击相邻格，或按住方向按钮连续移动。撞墙不计步。</p>
<p>M 切换全图，点击任意已探索的通路格会自动沿路潜航，遇关闭的潮闸会在闸前等够回合；鼠标停在目标格上可预览路线。H 切换提示，N 沿最短路线前进一步，R 重开。浓雾会遮住部分路口，探索后会保留记忆。提示依据完整地图计算。</p>
<p>死胡同里的样本罐与黑匣子碎片是可选回收，只影响结算评级。P 发出声呐扫描，不耗回合，短暂照亮附近样本与潮闸，每移动六步充能一次。</p><button data-close class="cta">继续探索</button></dialog>
<dialog id="victory"><small id="rank"></small><h2 id="congrats"></h2><p id="result"></p><p id="salvageResult"></p><div class="pair"><button id="again">再试一次</button><button class="cta" id="more">新地图</button></div><button data-close id="review">查看足迹</button></dialog>`;
export function audio() {
  let ctx: AudioContext | undefined,
    active = false;
  // Shape a transient and filtered noise. No samples, sequencer or music track.
  const play = (hz: number) => {
    if (!active) return;
    ctx ??= new AudioContext();
    const ac = ctx;
    if (ac.state === "suspended") void ac.resume();
    const wall = hz === 100,
      bright = hz >= 800,
      sea = true;
    const length = bright ? 0.59 : wall ? 0.19 : sea ? 0.27 : 0.105;
    const start = ac.currentTime;
    const env = ac.createGain(),
      filter = ac.createBiquadFilter();
    filter.type = wall ? "lowpass" : "bandpass";
    filter.frequency.value = wall ? 370 : sea ? 610 : 2600;
    filter.Q.value = sea ? 2 : 0.7;
    const buf = ac.createBuffer(
      1,
      Math.ceil(ac.sampleRate * length),
      ac.sampleRate,
    );
    const samples = buf.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buf;
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(wall ? 0.39 : 0.14, start + 0.009);
    env.gain.exponentialRampToValueAtTime(0.0001, start + length);
    src.connect(filter);
    filter.connect(env);
    env.connect(ac.destination);
    src.start();
    const pop = ac.createOscillator(),
      v = ac.createGain();
    const freq = bright ? 1190 : wall ? 113 : sea ? hz * 0.68 : 119;
    pop.frequency.setValueAtTime(freq, start);
    pop.frequency.exponentialRampToValueAtTime(
      freq * (bright ? 1.61 : sea && !wall ? 1.21 : 0.37),
      start + length * 0.55,
    );
    v.gain.setValueAtTime(0, start);
    v.gain.linearRampToValueAtTime(nearVolume(), start + 0.007);
    v.gain.exponentialRampToValueAtTime(0.0001, start + length);
    function nearVolume() {
      return bright ? 0.062 : wall ? 0.092 : sea ? 0.045 : 0.069;
    }
    pop.connect(v);
    v.connect(ac.destination);
    pop.start();
    pop.stop(start + length);
  };
  $("sound").onclick = () => {
    active = !active;
    $("sound").innerHTML = icon(active ? "sound" : "silent");
    $("sound").setAttribute("aria-pressed", String(active));
    $("sound").title = active ? "关闭音效" : "开启音效";
    play(650);
  };
  return play;
}
