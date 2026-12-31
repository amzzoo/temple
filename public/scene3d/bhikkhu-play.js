// 静山寺 · 把比丘的动作接成一轮（#785）：一段一段的时间、走一条路、转身、站着。各处共用（jeta-monks.js、sanchi-monks.js……）。只算数，不碰 three。
// 一段是 [几秒, (第几秒, 共几秒) => { pose, seen 0–1, sit }]
import { STEP, ease, route, turnPose, walkPose, wholeSteps } from './bhikkhu-motion.js';
import { put, I3 } from './bhikkhu-acts.js';

export const chain = (parts) => { const whole = parts.reduce((n, [s]) => n + s, 0); return { whole, at: (t) => { for (const [s, f] of parts) { if (t < s) return f(t, s); t -= s; } const [s, f] = parts.at(-1); return f(s, s); } }; };
export const near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)); // 转最少的那一边
export const spot = (p) => ({ x: p.x, z: p.z, y: p.y ?? 0 });
// 沿着 r（{ length, at(d) }）走；fadeIn、fadeOut：开头结尾几米里淡入淡出
export function along(r, speed, { bowed = .24, fadeIn = 0, fadeOut = 0, swing = 1, step = wholeSteps(r.length, STEP) } = {}) {
  const time = (r.length + step * .8) / speed;
  return { ...r, step, start: r.at(0), end: r.at(r.length), part: [time, (t) => { const g = t * speed, d = Math.min(g, r.length); return { pose: walkPose(r.at, g, r.length, { step, bowed, t, swing }), seen: Math.min(fadeIn ? ease(0, fadeIn, d) : 1, fadeOut ? ease(0, fadeOut, r.length - d) : 1) }; }] };
}
export const walk = (points, speed, { round = .6, height, ...more } = {}) => along(route(points, { round, height }), speed, more);
export const turn = (at, a, b, s, whole = false) => [s, (t) => ({ pose: turnPose(spot(at), a, whole ? b : near(a, b), t / s, { t }), seen: 1 })];
export const stand = (at, yaw, s) => [s, (t) => ({ pose: turnPose(spot(at), yaw, yaw, 0, { t }), seen: 1 })];
// 一段里每一格的姿势再改一改（手里拿着东西、合着掌）
export const with_ = ([s, f], change) => [s, (t, n) => { const o = f(t, n); return { ...o, pose: change(o.pose, t, n) }; }];
export const back = (at, yaw, long, height = () => 0) => { const c = Math.cos(yaw), s = Math.sin(yaw); return { length: long, at: (d) => { const x = at.x - s * d, z = at.z - c * d; return { x, z, yaw, y: height(x, z) }; } }; }; // 面朝前，倒退着走
export const still = (x, y, z) => put(I3, [x, y, z]);
