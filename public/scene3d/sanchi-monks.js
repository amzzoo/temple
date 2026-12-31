// 静山寺 · 桑奇大塔的三位比丘：两位合掌右绕，一位供花、礼塔（#785）。只算数，不碰 three；画在 bhikkhu.js。
// 依据见 docs/sutra/figures/scene-people.md 第 5 节：「不應故左遶行」（四分律 50）、「右繞三匝」（寄归传 3）、「聽四邊作欄楯安華香著上」（四分律 52）、「叩頭三禮」（寄归传 4）；不点灯。
// 礼塔时袒右肩（舍利弗问经）。公元一世纪当地的僧衣没查到实物依据：衣的样子、路线、秒数都是设计。照挂钟算，各人看到的一样。
import { ease } from './bhikkhu-motion.js';
import { BOW, bowPose, joined, offerPose, place } from './bhikkhu-acts.js';
import { along, back, chain, near, stand, still, turn, walk, with_ } from './bhikkhu-play.js';
import { STAIR, elevation, railAt } from '../shared/sanchi.js';

const PI = Math.PI, height = (x, z) => elevation(x, z), smooth = (a, b, v) => ease(a, b, v);
export const MONKS = [
  { kind: 'open', face: { old: 1, age: 1 }, tone: [.285, .150, .084], robe: [.215, .080, .040], skirt: [.140, .052, .030] },
  { kind: 'open', face: { young: 1, age: 0 }, tone: [.290, .142, .076], robe: [.255, .118, .046], skirt: [.180, .072, .036] },
  { kind: 'open', face: { age: .55, brow: 1 }, tone: [.225, .106, .056], robe: [.190, .074, .044], skirt: [.130, .050, .030] },
];
export const THINGS = ['garland', 'garland', 'stool', 'basket'];

// ---- 右绕：塔在右手，角度越来越小；南面让出双阶梯，走到外边 ----
const radius = (a) => { const d = Math.abs(a - STAIR.a - 2 * PI * Math.round((a - STAIR.a) / (2 * PI))); return 21.95 + 2.35 * smooth(.98, .66, d); };
const N = 1440, START = 1.95, far = [0]; const on = (i) => { const a = START - i / N * 2 * PI, r = radius(a); return [r * Math.sin(a), r * Math.cos(a)]; };
for (let i = 1; i <= N; i++) { const [x, z] = on(i), [u, v] = on(i - 1); far.push(far[i - 1] + Math.hypot(x - u, z - v)); }
export const LAP = far[N];
const lap = (d) => { const k = Math.floor(d / LAP), q = d - k * LAP; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (far[m] <= q) lo = m; else hi = m; } return on(lo + (q - far[lo]) / (far[hi] - far[lo])); };
const circle = { length: LAP * 3, at: (d) => { const [x, z] = lap(d), a = lap(d - .3), b = lap(d + .3); return { x, z, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), y: height(x, z) }; } };
const round = along(circle, .64, { bowed: .20 }), here = round.start, face = Math.atan2(-here.x, -here.z), join = (p) => joined(p);
const circling = chain([with_(round.part, join), with_(turn(here, here.yaw, face, 3), join), [9, (t) => { const q = joined(stand(here, face, 9)[1](t).pose), low = ease(2, 4, t) * (1 - ease(5.4, 7.4, t)); return { pose: { ...q, pelvis: [.34 * low, 0, 0], fore: -.05 * low, spine: [...q.spine], head: q.head }, seen: 1 }; }], with_(turn(here, face, here.yaw, 3), join)]);

// ---- 供花、礼塔：石栏外面，南门的东边，两根柱子的正中间；花鬘搭在中间那根横木上 ----
const A = .4372, polar = (r) => ({ x: r * Math.sin(A), z: r * Math.cos(A), y: height(r * Math.sin(A), r * Math.cos(A)) }), RAIL = railAt(A), HANG = RAIL + .72, KNEEL = HANG + 1.3, IN = A + PI;
export const CASE = { x: 16.6, z: 32.2 };                      // 花篮放在哪里（矮凳上）
const way = Math.atan2(polar(HANG).x - CASE.x, polar(HANG).z - CASE.z), FROM = { x: CASE.x - .56 * Math.sin(way + PI), z: CASE.z - .56 * Math.cos(way + PI) }; FROM.y = height(FROM.x, FROM.z); // 站在篮子靠塔的一边，回身去拿
const carry = (hold, up, out, dip) => (p, t, s) => offerPose(p, hold(t, s), up?.(t, s) ?? 0, out?.(t, s) ?? 0, dip?.(t, s) ?? 0), one = () => 1, go = (t, s) => t / s, gone = (t, s) => 1 - t / s, E = (f) => (t, s) => ease(0, 1, f(t, s));
const to = walk([[FROM.x, FROM.z], [polar(KNEEL + 1.4).x, polar(KNEEL + 1.4).z], [polar(HANG).x, polar(HANG).z]], .6, { height }), off = along(back(polar(HANG), IN, KNEEL - HANG, height), .34, { step: (KNEEL - HANG) / 4, swing: 0 }), K = polar(KNEEL), leave = walk([[K.x, K.z], [K.x + 1.2, K.z + 1.6], [FROM.x, FROM.z]], .66, { height }), basket = way + PI;
const hands = (f) => (p, t, s) => joined(p, f(t, s));
const offering = chain([
  with_(stand(FROM, basket, 2.4), carry(go, null, null, E(go))), with_(stand(FROM, basket, 2.6), carry(one, null, null, E(gone))), with_(turn(FROM, basket, to.start.yaw, 4), carry(one)), with_(to.part, carry(one)), with_(turn(polar(HANG), to.end.yaw, IN, 1.2), carry(one)),
  with_(stand(polar(HANG), IN, 2.6), carry(one, E(go))), with_(stand(polar(HANG), IN, 2.2), carry(one, one)), with_(stand(polar(HANG), IN, 2.4), carry(one, one, E(go))), with_(stand(polar(HANG), IN, 2.4), (p, t, s) => { const o = offerPose(p, 1 - t / s, 1, 1 - ease(0, 1, t / s)); delete o.hold; return o; }),
  off.part, with_(stand(K, IN, 1.8), hands(go)), ...[0, 1, 2].map(() => [BOW, (t) => ({ pose: { ...bowPose({ ...K, yaw: IN }, t) }, seen: 1, sit: ease(1, 4.5, t) * (1 - ease(8.6, 12, t)) * 1.2, mid: .46 * ease(.6, 3.4, t) * (1 - ease(9.4, 12.2, t)) })]), with_(stand(K, IN, 5), hands(one)), with_(stand(K, IN, 1.8), hands(gone)), turn(K, IN, leave.start.yaw, 4), leave.part, turn(leave.end, leave.end.yaw, basket, 2.4), stand(FROM, basket, 14),
]);
const HUNG = place({ ...polar(HANG), yaw: IN }, still(0, 1.585, .585)), SEAT = place({ ...CASE, y: height(CASE.x, CASE.z), yaw: way }, still(0, 0, 0)), CASKET = place({ ...CASE, y: height(CASE.x, CASE.z), yaw: way }, still(0, .30, 0));
export const TIMES = { circling: circling.whole, offering: offering.whole };
export function play(t) {
  const c = offering.at(t % offering.whole), g = c.pose.hold?.garland;
  return { monks: [circling.at(t % circling.whole), circling.at((t + circling.whole * .5) % circling.whole), c], things: [g ? Object.assign(place(c.pose, g), { who: 2 }) : null, HUNG, SEAT, CASKET] };
}
