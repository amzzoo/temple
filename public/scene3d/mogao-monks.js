// 静山寺 · 莫高窟的两位（#785）：年长的一位捧着灯盏进第 45 窟，放在龛前，合掌，退出来；年轻的一位在崖下扫沙。只算数，不碰 three；画在 bhikkhu.js、bhikkhu-tang.js。
// 点灯：敦煌文书《十二月八日夜社人遍窟燃灯分配窟龛名数》，僧人道真安排各窟点灯，在十世纪，比这一段崖面画的唐代晚，只当旁证。扫沙没有查到，是设计。衣照唐式七条，木兰赤褐。见 docs/sutra/figures/scene-people.md 第 17、18 节。
// 灯架放在哪里、怎么走、几秒一轮是设计。照挂钟算，各人看到的一样。
import { ease, walkPose } from './bhikkhu-motion.js';
import { along, back, chain, near, stand, still, turn, walk, with_ } from './bhikkhu-play.js';
import { blend, clasped, folded, greet, lampPose, place, sweepPose } from './bhikkhu-acts.js';
import { C45, elevation } from '../shared/mogao.js';

export const MONKS = [
  { kind: 'tang', size: 1, face: { old: 1, width: -.2, long: .3 }, tone: [.92, .84, .80], robe: [.95, 1.10, 1.15], skirt: [1, .95, .90] },        // 供灯
  { kind: 'tang', size: .97, face: { young: 1, width: .3, long: -.5 }, tone: [.96, .90, .86], robe: [1.18, 1.12, .96], skirt: [1.12, 1.06, .96] }, // 扫沙
];
export const THINGS = ['lamp', 'lamp', 'stand', 'broom'], FLAT = false;
const H = Math.PI / 2, height = elevation, change = (a, b, k) => { const o = { ...b }; for (const s of ['armL', 'armR']) o[s] = blend(a[s], b[s], k); return o; };

// ---- 供灯：崖下的灯架 → 上阶、进窟 → 龛前 → 出来 ----
const S = C45.steps, DEEP = (S.x1 - C45.edge) / S.n, LANE = C45.z + .34; // 踏步一级多深；走在正中偏北一点
export const RACK = { x: -42.35, z: 21.9 }, NICHE = { x: C45.back - .115, y: C45.y + .62, z: LANE };                    // 灯架；龛沿上放灯的地方
const TAKE = { x: RACK.x, z: RACK.z - .50, y: height(RACK.x, RACK.z - .50) }, FOOT = S.x1 + DEEP * 2, GIVE = FOOT - DEEP * 36, REAR = GIVE + DEEP * 2;
// 踏步：每一步踩在一级的正中；两级的正中之间才升高
const tread = (x) => { const k = (S.x1 - x) / DEEP + .5, i = Math.floor(k); const y = (n) => C45.y / S.n * Math.max(0, Math.min(S.n, n)); return y(i) + (y(i + 1) - y(i)) * ease(0, 1, k - i); }, level = (x) => (x < S.x1 + DEEP && x > C45.edge - DEEP ? tread(x) : height(x, LANE));
const lane = (a, b, short) => { const s = Math.sign(b - a); return { length: Math.abs(b - a), at: (d) => { const x = a + s * d; return { x: x + short * ease(S.x1 + .5, S.x1 + .1, x) * ease(C45.edge - .5, C45.edge - .1, x), z: LANE, yaw: s * H, y: level(x) }; } }; }; // short：往上走，脚落得靠外一点，脚尖不碰上一级；往下走，脚跟不碰
const come = walk([[TAKE.x, TAKE.z], [FOOT + 1.3, LANE], [FOOT, LANE]], .42, { round: .9, height, bowed: .22, swing: 0 }), enter = along(lane(FOOT, GIVE, .06), .42, { step: DEEP, bowed: .22, swing: 0 }), leave = along(lane(REAR, FOOT, .055), .42, { step: DEEP, bowed: .22 }), home = walk([[FOOT, LANE], [FOOT + .6, LANE], [TAKE.x + .1, TAKE.z - .8], [TAKE.x, TAKE.z]], .44, { round: .5, height, bowed: .22 });
const lit = (p, hold = 1, dip = 0, ...where) => with_(p, (q, t, n) => { const v = (f) => (typeof f === 'function' ? f(t, n) : f); return lampPose(q, v(hold), v(dip), ...where); });
const give = { x: GIVE, z: LANE, y: C45.y }, rear = { ...give, x: REAR }, retreat = along(back(give, -H, REAR - GIVE, () => C45.y), .22, { step: DEEP, bowed: .2, swing: 0 }), PUT = 4.2;
const prayer = with_(stand(rear, -H, 16), (p, t) => { const k = ease(.4, 2.6, t) * (1 - ease(12.6, 14.8, t)), bow = ease(4.6, 7, t) * (1 - ease(8.8, 11.4, t)), low = folded(p, ease(12.6, 14.8, t)); return k <= 0 ? low : k >= 1 ? greet(clasped(p), bow) : change(low, clasped(p), k); });
const first = [lit(stand(TAKE, 0, 5.6), (t) => ease(.4, 2.4, t), (t) => ease(.4, 2.4, t) * (1 - ease(3.2, 5.4, t))), lit(turn(TAKE, 0, come.start.yaw, 3.4)), lit(come.part), lit(enter.part)], TOOK = 2.5, REACH = first.reduce((n, [s]) => n + s, 0);
const set = lit(stand(give, -H, 8), (t) => 1 - ease(PUT + .3, PUT + 3.2, t), (t) => ease(.4, PUT - .4, t) * (1 - ease(PUT + .3, PUT + 3.2, t)), .613, .515);
const lamping = chain([...first, set, retreat.part, prayer, ...[turn(rear, -H, -H * 3, 5, true), leave.part, home.part, turn(TAKE, home.end.yaw, 0, 3)].map((p) => with_(p, (q) => folded(q))), with_(stand(TAKE, 0, 3), (q, t) => folded(q, 1 - ease(.3, 2.6, t)))]);

// ---- 扫沙：窟檐北边的崖脚，从南往北扫一条，转身扫回来，一共四条 ----
const EAST = -42.6, GAP = .62, Z0 = 11.6, Z1 = 5.2, FALL = 1.9, broom = (p, n, w = 1) => sweepPose(p, n, w), strips = []; let pos = { x: EAST, z: Z0 }, yaw = Math.PI;
for (let i = 0; i < 4; i++) {
  const from = { ...pos }, sgn = Math.cos(yaw), len = Z0 - Z1, line = { length: len, at: (d) => { const z = from.z + sgn * d; return { x: from.x, z, yaw: sgn < 0 ? Math.PI : 0, y: height(from.x, z) }; } }, n = Math.round(len / .27), s = len / n;
  strips.push([1.6, (t, w) => ({ pose: broom(walkPose(line.at, 0, len, { step: s, swing: 0 }), 0, t / w), seen: 1 })], [(n + .8) * FALL, (t) => ({ pose: broom(walkPose(line.at, t / FALL * s, len, { step: s, swing: 0, t }), t / FALL), seen: 1 })], [1.6, (t, w) => ({ pose: broom(walkPose(line.at, len + s, len, { step: s, swing: 0 }), .8, 1 - t / w), seen: 1 })]);
  const end = line.at(len), next = i === 3 ? { x: EAST, z: end.z } : { x: end.x - GAP, z: end.z }, aim = next.x < end.x ? -H : H, held = (p) => with_(p, (q) => broom(q, 0, 0)), l = walk([[end.x, end.z], [next.x, next.z]], .36, { height, swing: 0, step: Math.abs(next.x - end.x) / Math.round(Math.abs(next.x - end.x) / .31) });
  const face = near(yaw, aim), other = Math.cos(yaw) < 0 ? 0 : Math.PI; strips.push(held(turn(end, yaw, face, 2.6)), held(l.part), held(turn(l.end, face, near(face, other), 2.6))); pos = { x: next.x, z: next.z }; yaw = near(face, other);
}
const sweeping = chain(strips);

export const TIMES = { lamping: lamping.whole, sweeping: sweeping.whole };
const RACKED = still(RACK.x, height(RACK.x, RACK.z), RACK.z), SET = still(NICHE.x, NICHE.y, NICHE.z);
export function play(t) {
  const u = t % lamping.whole, a = lamping.at(u), b = sweeping.at((t + 9) % sweeping.whole), held = u > TOOK && u < REACH + PUT; // 手里的灯放下以后，就是龛沿上那一盏；下一轮再放一盏在同一个地方
  return { monks: [a, b], things: [held && a.pose.hold?.lamp ? Object.assign([...place(a.pose, a.pose.hold.lamp)], { who: 0 }) : null, SET, RACKED, Object.assign([...place(b.pose, b.pose.hold.broom)], { who: 1 })] };
}
