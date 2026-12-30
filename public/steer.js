// 静山寺 · WASD / 方向键走路（持续操控，#10、#27）。纯函数，测试直接用。
// 不另外加协议：按下、转向、放开时各送一个普通的 move（到这个方向上走得到的最远点 / 停在原地），
// 服务器和各个画面本来就照 WALK_SPEED 从此刻的位置走过去（航位推算，ARCHITECTURE §3.2 的做法），所以流量和点地面走一样。
import { WORLD } from './shared/rules.js';
import { clearPath, walkable, flyPath, flyLand } from './shared/room.js';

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

// ---------- 飞（#713）：落脚的地方 ----------
const cm = (v) => Math.round(v * 100) / 100;
// 在尽头的入口带子里或边上（再留 1.5 米）
const byEdge = (p, w) => Object.values(w.objects).some((o) => o.edge && Math.abs(p.x - o.x) < o.hw + 1.5 && Math.abs(p.z - o.z) < o.hd + 1.5);
// 从 from 往 dir（单位向量）最远能落脚的地方（最多 maxD 米）；中间隔着墙、池、云海都没关系，但不会飞出活动范围（flyBounds）。没有就是 null。
// edges：可不可以落在尽头的入口里（按着键往前飞可以，和走路一样；点天空不行，不会不小心换了地方）
export function flySpot(from, dir, maxD, { w = WORLD, edges = false } = {}) {
  const reach = Math.max(...w.walk.map(([x, z]) => Math.hypot(x - from.x, z - from.z)));
  for (let d = Math.min(maxD, Math.floor(reach) + 1); d >= 1; d -= 0.5) {
    const p = { x: cm(from.x + dir.x * d), z: cm(from.z + dir.z * d) };
    if (flyPath(from, p, w) && (edges || !byEdge(p, w))) return p;
  }
  return null;
}
// 想飞到 want：能站就落在那里；不能站（屋顶、墙、池里）就落在旁边 8 米内最近的地方；再不行（点到地图外面）就是那个方向最远能落脚的地方
export function flyTarget(from, want, w = WORLD) {
  const at = { x: cm(want.x), z: cm(want.z) };
  if (flyPath(from, at, w)) return at;
  for (let r = 0.5; r <= 8; r += 0.5) for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, p = { x: cm(want.x + Math.cos(a) * r), z: cm(want.z + Math.sin(a) * r) };
    if (flyPath(from, p, w) && !byEdge(p, w)) return p;
  }
  const d = Math.hypot(want.x - from.x, want.z - from.z);
  return (d && flySpot(from, { x: (want.x - from.x) / d, z: (want.z - from.z) / d }, d, { w })) || flyLand(from, want, w);
}
