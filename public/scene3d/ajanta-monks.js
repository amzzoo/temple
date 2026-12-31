// 静山寺 · 阿旃陀的两位比丘（#785）：年轻的一位在第 19 窟塔前供灯、礼拜；年长的一位在第 16、17 窟之间的平台上经行。只算数，不碰 three；画在 bhikkhu.js。
// 「然燈時當先然照舍利及形像前燈，禮拜已」（僧祇律 35）；「直去直來，唯遵一路」（寄归传 3）；供养时袒右肩（舍利弗问经）。五世纪末本地的日课没有查到。见 docs/sutra/figures/scene-people.md 第 16 节。
// 灯架放在哪里、怎么走、几秒一轮是设计。照挂钟算，各人看到的一样。
import { ease } from './bhikkhu-motion.js';
import { BOW, bowPose, clasped, joined, lampPose, place } from './bhikkhu-acts.js';
import { along, back, chain, near, stand, still, turn, walk, with_ } from './bhikkhu-play.js';
import { C19, STUPA, TERRACE, at } from '../shared/ajanta.js';

export const MONKS = [
  { kind: 'open', face: { south: 1, young: .8, width: .2, long: -.3 }, tone: [.232, .118, .066], robe: [.250, .108, .042], skirt: [.180, .070, .034] },   // 供灯
  { kind: 'open', face: { south: 1, old: .85, width: .3, long: 0 }, tone: [.190, .094, .052], robe: [.200, .074, .038], skirt: [.130, .048, .028] },        // 经行
];
export const THINGS = ['lamp', 'lamp', 'stand'], FLAT = true;
const H = Math.PI / 2, W = -H, cave = (u, d) => { const [x, z] = at(C19, u, d); return { x, z, y: TERRACE }; }, height = () => TERRACE;

// ---- 供灯：门里左手的灯架 → 塔前 → 退三步，三拜 → 回灯架 ----
export const RACK = cave(-1.05, 3.4), SET = cave(.5, STUPA.d - 1.27);  // 龛前石台上，莲座的旁边
const TAKE = { ...cave(-1.05, 3.9) }, LOW = .612, FAR = .515, GIVE = { ...SET, x: SET.x + FAR }, BACK = 1.35, REAR = { ...GIVE, x: GIVE.x + BACK };
const come = walk([[TAKE.x, TAKE.z], [TAKE.x - 1.2, TAKE.z - .1], [GIVE.x + 1.3, GIVE.z], [GIVE.x, GIVE.z]], .44, { round: .55, bowed: .22, swing: 0, height }), away = along(back(GIVE, W, BACK, height), .28, { step: BACK / 4, bowed: .2, swing: 0 }), home = walk([[REAR.x, REAR.z], [REAR.x + .9, REAR.z + .1], [TAKE.x, TAKE.z]], .5, { round: .4, height });
const lit = (p, hold = 1, dip = 0, ...where) => with_(p, (q, t, n) => { const v = (f) => (typeof f === 'function' ? f(t, n) : f); return lampPose(q, v(hold), v(dip), ...where); }), PUT = 4.4, hands = (p, f) => with_(p, (q, t, s) => joined(q, f(t, s)));
const first = [lit(stand(TAKE, H, 5.6), (t) => ease(.4, 2.4, t), (t) => ease(.4, 2.4, t) * (1 - ease(3.2, 5.4, t))), lit(turn(TAKE, H, near(H, come.start.yaw), 4.6)), lit(come.part), lit(turn(GIVE, come.end.yaw, W, 1.2))], TOOK = 2.5, REACH = first.reduce((n, [s]) => n + s, 0);
const bows = [0, 1, 2].map(() => [BOW, (t) => ({ pose: bowPose({ ...REAR, yaw: W }, t), seen: 1, sit: ease(1, 4.5, t) * (1 - ease(8.6, 12, t)) * 1.2, mid: .46 * ease(.6, 3.4, t) * (1 - ease(9.4, 12.2, t)) })]);
const lamping = chain([...first, lit(stand(GIVE, W, 8.4), (t) => 1 - ease(PUT + .3, PUT + 3.2, t), (t) => ease(.4, PUT - .4, t) * (1 - ease(PUT + .3, PUT + 3.2, t)), LOW, FAR), away.part, hands(stand(REAR, W, 1.8), (t, s) => t / s), ...bows, hands(stand(REAR, W, 6), () => 1), hands(stand(REAR, W, 1.8), (t, s) => 1 - t / s), turn(REAR, W, near(W, home.start.yaw), 4.6), home.part, turn(TAKE, home.end.yaw, H, 3), stand(TAKE, H, 3)]);

// ---- 经行：两座僧房之间的崖脚前，来回直走 ----
const Z = -27.3, A = -11.6, B = -2.6, pace = (a, b) => walk([[a, Z], [b, Z]], .40, { height, bowed: .30, swing: 0 }), east = pace(A, B), west = pace(B, A);
const pacing = chain([east.part, stand(east.end, H, 3), turn(east.end, H, -H, 5.4, true), west.part, stand(west.end, -H, 3), turn(west.end, -H, -H * 3, 5.4, true)].map((p) => with_(p, (q) => clasped(q))));

export const TIMES = { lamping: lamping.whole, pacing: pacing.whole };
const RACKED = still(RACK.x, TERRACE, RACK.z), LAID = still(SET.x, TERRACE + LOW, SET.z);
export function play(t) {
  const u = t % lamping.whole, a = lamping.at(u), held = u > TOOK && u < REACH + PUT; // 手里的灯放下以后，就是塔前那一盏
  return { monks: [a, pacing.at((t + 5) % pacing.whole)], things: [held && a.pose.hold?.lamp ? Object.assign([...place(a.pose, a.pose.hold.lamp)], { who: 0 }) : null, LAID, RACKED] };
}
