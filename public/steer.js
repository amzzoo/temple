// 静山寺 · WASD / 方向键走路（持续操控，#10、#27）。纯函数，测试直接用。
// 不另外加协议：按下、转向、放开时各送一个普通的 move（到这个方向上走得到的最远点 / 停在原地），
// 服务器和各个画面本来就照 WALK_SPEED 从此刻的位置走过去（航位推算，ARCHITECTURE §3.2 的做法），所以流量和点地面走一样。
import { WORLD, FLY_UP } from './shared/rules.js';
import { clearPath, walkable, glide, flownAt, groundAt, topAt } from './shared/room.js';

// 键 → 方向（相对镜头）：前 / 后 / 左 / 右
export const STEER_KEYS = {
  KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r',
};

// 按着的键 + 镜头的 yaw → 地上要走的方向（单位向量），没有方向（没按、或前后相抵）就是 null。
// yaw = 0 时镜头在南边、看向北（-z），所以"前"是 (-sin yaw, -cos yaw)，"右"是 (cos yaw, -sin yaw)。
export function steerDir(held, yaw) {
  let f = 0, r = 0;
  for (const code of held) { const k = STEER_KEYS[code]; if (k === 'f') f++; else if (k === 'b') f--; else if (k === 'r') r++; else if (k === 'l') r--; }
  f = Math.sign(f); r = Math.sign(r);
  if (!f && !r) return null;
  const x = -Math.sin(yaw) * f + Math.cos(yaw) * r, z = -Math.cos(yaw) * f - Math.sin(yaw) * r;
  const n = Math.hypot(x, z);
  return { x: x / n, z: z / n };
}

// 从 from 往 dir 直走，碰到障碍或可走范围的边以前，最远能到哪里（最多 maxD 米，每 step 米试一次）。
// 回传的点到公分（和协议一样）；一步都走不了就是 null。
export function farthest(from, dir, maxD = 12, step = 0.25) {
  let best = null;
  for (let d = step; d <= maxD + 1e-9; d += step) {
    const p = { x: Math.round((from.x + dir.x * d) * 100) / 100, z: Math.round((from.z + dir.z * d) * 100) / 100 };
    if (!walkable(p.x, p.z) || !clearPath(from, p)) break;
    best = p;
  }
  return best;
}

// ---------- 飞（#713、#788）：和魔兽一样，按着就飞、放开就停在空中 ----------
// 键 → 升降。空格也是起飞；X、C 往下（Ctrl 会和浏览器的快捷键冲突，不用）。up、down 是手机上那两个按住的钮
export const LIFT_KEYS = { Space: 1, up: 1, KeyX: -1, KeyC: -1, down: -1 };
const AHEAD = 200, NEAR_END = 14, TURNS = [15, 30, 45, 60, 75].map((d) => d * Math.PI / 180);
const cm = (v) => Math.round(v * 100) / 100;
const turn = (d, a) => ({ x: d.x * Math.cos(a) - d.z * Math.sin(a), z: d.x * Math.sin(a) + d.z * Math.cos(a) });
const far = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
// 从 from（{ x, z, h }）往 dir 飞，h 是要到的高度：前面 1 米以内就挡住的话，沿着边滑过去（偏最少的那个方向）。正对着墙（要偏 75 度以上）、滑都滑不动是 null：停在墙前
export function flyAhead(from, dir, h = from.h, sliding = false, w = WORLD) {
  const go = (d, m) => glide(from, { x: from.x + d.x * m, z: from.z + d.z * m, h }, w), run = go(dir, AHEAD);
  if (far(from, run) >= (sliding ? 4 : 1)) return { ...run, slide: false };
  for (const a of TURNS) {
    const best = [a, -a].map((s) => go(turn(dir, s), 6)).sort((p, q) => far(from, q) - far(from, p))[0];
    if (far(from, best) >= Math.max(1.5, far(from, run) / Math.cos(a) * 1.1 + .5)) return { ...best, slide: true };
  }
  return null;
}
// 按着的键 → 要送的 move。me()：自己；yaw()：镜头方向；held：按着的键；send(m)：送出去；ms()：按着不放时最快多久送一次；turned(a, b)：两个方向算不算转了弯
export function createPilot({ me, yaw, held, send, ms, turned, now = () => performance.now(), time = () => Date.now() }) {
  let was = null, aim = null, last = -1e9, retryAt = 0; // was：上一次送出时按着什么 { dir, lift, slide 正沿着边滑, took 刚从地上起来 }；aim：上一次送的
  const post = (m, t) => { aim = m; last = t; send(m); };
  function step(dirs = true) { // dirs = false：现在只能点地面走，方向键不算
    const p = me(); if (!p) return;
    const c = flownAt(p, time()), up = c.h !== undefined, floor = groundAt(c.x, c.z), t = now(), dir = dirs ? steerDir(held, yaw()) : null;
    let lift = 0; for (const k of held) lift += LIFT_KEYS[k] || 0; lift = Math.sign(lift);
    if (!up && lift <= 0) { was = null; return; } // 在地上：只有往上才是飞，别的照走路
    const took = !up || (!!was?.took && c.h - floor < FLY_UP - .1);
    if (t < retryAt) return;
    if (!dir && !lift) { // 放开了：马上停在此刻。刚从地上点了一下空格的，升到平常起飞的高度
      if (!was) return;
      was = null; return post(took ? { h: cm(floor + FLY_UP) } : {}, t);
    }
    if (was && t - last < ms()) return;
    const from = up ? c : { ...c, h: floor }, stand = walkable(c.x, c.z);
    if ((lift > 0 && from.h > topAt(c.x, c.z) - .1) || (lift < 0 && from.h - floor < 1.3 && (dir || !stand))) lift = 0; // 到顶了；到底了
    const change = !was || was.lift !== lift || !was.dir !== !dir || (dir && turned(dir, was.dir));
    if (!change && !was.slide && !(dir && far(c, { x: p.dx, z: p.dz }) < NEAR_END)) return;
    const h = lift > 0 ? topAt(c.x, c.z) : lift < 0 ? cm(floor + 1) : from.h;
    let down = false, run = dir && flyAhead(from, dir, h, was?.slide), slide = !!dir && (!run || run.slide);
    if (dir && !lift && WORLD.flyTop && (!run || run.slide || far(c, run) < AHEAD / 2)) { // 前面不能飞这么高（海边往海里飞）：低下去接着往前
      const low = Math.min(...[10, 30, 60].map((d) => topAt(c.x + dir.x * d, c.z + dir.z * d))), dive = low < from.h - .1 && flyAhead(from, dir, low, false);
      if (dive && !dive.slide && far(c, dive) > (run && !run.slide ? far(c, run) : 0) + 1) { run = dive; slide = false; down = true; }
    }
    if (lift > 0 && run?.slide) run = null; // 前面是墙、又按着升高：贴着墙直着上去，上面空了再往前
    if (lift > 0 && dir && !run && glide(from, { x: c.x, z: c.z, h }, WORLD).h - from.h < .2) { lift = 0; run = flyAhead(from, dir, from.h, true); slide = true; } // 在檐下升不上去：先平着飞出来
    const m = run ? { x: run.x, z: run.z, ...(lift ? { h } : down ? { h: run.h } : {}) } : lift > 0 ? { h } : lift < 0 ? (stand ? { x: cm(c.x), z: cm(c.z), land: true } : { h }) : {};
    const same = !change && aim && ['x', 'z', 'h'].every((k) => m[k] === aim[k] || Math.abs(m[k] - aim[k]) < 1);
    was = { dir, lift, slide, took };
    if (!same) post(m, t); // 一样的就不送：前面最远就是现在要去的地方
  }
  // 服务器说太快：等 wait 毫秒再送一次；reset：换了地图、点了别的
  return { step, busy: () => !!was || [...held].some((k) => LIFT_KEYS[k]), reset() { was = aim = null; }, retry(wait) { retryAt = now() + wait; last = -1e9; aim = null; was = { ...was, slide: true }; } };
}
