// 静山寺 · 画得慢了怎么让步（#783）：量每一格隔多久。先降高精度件（hero.js），仍慢才降画面分辨率（realm.js）。文字、按钮是网页的，不受影响。
// 毫秒照一秒 60 格写。网站平常一秒只画 30 格（静坐 10 格），一格本来就隔 33 毫秒，所以比的时候照那时的格数放大：24 → 48，18 → 36。
export const PACE = { slow: 24, calm: 18, wait: 3000, back: 20000, ladder: [1, .92, .85] }; // 平均慢过 slow 满 wait 毫秒降一级；连着 back 毫秒、中间那个都快过 calm 才升一级（看中间的：偶尔抖一下不妨碍升回），一次进场最多升一次
const HITCH = 250; // 停顿一下不算慢：一格最多当这么久

// 访客自己动过画质设定（effects.js 存的）就不替他们改
export const chosen = (store) => { try { return !!(store ?? globalThis.localStorage)?.getItem('js_effects_v1'); } catch { return false; } };

// fps：现在一秒打算画几格；ease()：先降一件高精度的，有得降就回传 true；scale(k)：分辨率改成平常的几倍；fixed：访客自己选过，一样都不动
export function createPace({ fps = () => 60, ease = () => false, scale = null, fixed = false } = {}) {
  const near = [], span = []; let last = null, rate = 0, sum = 0, from = Infinity, good = 0, level = 0, raised = false, known = 0;
  const wipe = () => { span.length = 0; sum = good = 0; };
  const see = (dt) => { if (dt > 0 && dt < HITCH) { near.push(dt); if (near.length > 90) near.shift(); } };
  const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
  const mean = () => span.reduce((a, d) => a + Math.min(d, HITCH), 0) / span.length;
  return {
    see, clear() { known = this.slow() || known; near.length = 0; },
    slow: () => (near.length < 40 ? 0 : middle(near)), // 最近每一格隔了几毫秒（中间的那个）
    get usual() { return known || 1000 / (rate || 30); }, // 平常一格隔几毫秒：量到过就用量到的，没有就照网站一秒 30 格
    get scale() { return PACE.ladder[level]; },
    // 每画一格叫一次。ok：场景到齐了、看得见这一页。刚进场、切回来、格数改了，以后的 wait 毫秒都不算
    tick(tms, ok = true) {
      const dt = last === null ? 0 : tms - last, hz = fps(); last = tms; see(dt);
      if (!ok || dt <= 0 || dt > 1000 || hz !== rate) { if (hz !== rate) known = near.length = 0; rate = hz; from = tms + PACE.wait; wipe(); return; }
      if (!scale || fixed || tms < from) return;
      span.push(dt); sum += dt; while (sum - span[0] >= PACE.wait) sum -= span.shift(); if (sum < PACE.wait) return;
      const usual = 60 / hz, now = mean();
      if (now > PACE.slow * usual) {
        if (ease()) { from = tms + PACE.wait; wipe(); return; } // 换下来要一会儿
        if (level < PACE.ladder.length - 1) scale(PACE.ladder[++level]); wipe(); return;
      }
      if (!level || raised) return;
      good = middle(span) < PACE.calm * usual ? good + dt : 0;
      if (good >= PACE.back) { raised = true; scale(PACE.ladder[--level]); wipe(); }
    },
  };
}
