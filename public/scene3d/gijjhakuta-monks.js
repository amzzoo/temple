// 静山寺 · 灵鹫山的两位比丘（#785）：听完法以后，年长的一位在南崖石室前经行；年轻的一位在山顶朝讲石顶礼，合掌，走开去。讲石上空着。只算数，不碰 three；画在 bhikkhu.js。
// 山阴经行见巴利《小品》破僧犍度 VII.3.9；法显记山上有坐禅的石窟；「直去直來，唯遵一路」（寄归传 3）；礼敬时袒右肩（舍利弗问经）。见 docs/sutra/figures/scene-people.md 第 15 节。
// 走石阶的哪一边、停在哪里、几秒一轮是设计。照挂钟算，各人看到的一样。
import { ease } from './bhikkhu-motion.js';
import { BOW, bowPose, clasped, joined } from './bhikkhu-acts.js';
import { along, chain, stand, turn, walk, with_ } from './bhikkhu-play.js';
import { at, elevation, path, steps } from '../shared/gijjhakuta.js';

export const MONKS = [
  { kind: 'open', face: { south: 1, old: .8, width: -.3, long: .3 }, tone: [.205, .102, .056], robe: [.215, .080, .040], skirt: [.140, .052, .030] },   // 经行
  { kind: 'open', face: { south: 1, young: .7, width: -.4 }, tone: [.240, .124, .069], robe: [.245, .104, .044], skirt: [.175, .068, .035] },           // 顶礼
];
export const THINGS = [], FLAT = false;

// ---- 经行：石室西边那一段宽石阶（一级深一米多），靠山的一侧，来回走；一级走两步，脚跟离阶沿一掌多 ----
const S = 7, SIDE = .5, A = at(S, 0, SIDE), B = at(S, 1, SIDE), N = steps[S], LONG = Math.hypot(B[0] - A[0], B[1] - A[1]), DEEP = LONG / N, RISE = (path[S + 1][2] - path[S][2]) / N, LOW = 5, HIGH = 12;
const level = (u) => { const i = Math.floor(u - 1 / 4), f = u - i; return path[S][2] + RISE * (i + .5 + ease(3 / 4, 5 / 4, f)); };       // 在第几级上（u）→ 多高
export const lane = (u) => { const k = u / N, x = A[0] + (B[0] - A[0]) * k, z = A[1] + (B[1] - A[1]) * k; return { x, z, y: level(u) }; };
const yaw = Math.atan2(B[0] - A[0], B[1] - A[1]), pace = (from, to) => { const s = Math.sign(to - from), l = Math.abs(to - from) * DEEP; return along({ length: l, at: (d) => { const u = from + s * d / DEEP; return { ...lane(u + s * (s < 0 ? .22 : .07) / DEEP * ease(0, .8, d) * ease(0, .8, l - d)), y: level(u), yaw: s > 0 ? yaw : yaw - Math.PI }; } }, .40, { step: DEEP / 2, bowed: .30, swing: 0 }); };
const up = pace(LOW, HIGH), down = pace(HIGH, LOW), top = { ...lane(HIGH - .5), ...up.end }, foot = down.end;
const pacing = chain([up.part, stand(top, yaw, 4), turn(top, yaw, yaw - Math.PI, 5.6, true), down.part, stand(foot, yaw - Math.PI, 4), turn(foot, yaw - Math.PI, yaw - Math.PI * 2, 5.6, true)].map((p) => with_(p, (q) => clasped(q))));

// ---- 顶礼：山顶平台北半边，朝西边的讲石；三拜，合掌，慢慢走到东头，看一会儿山，再回来 ----
const SEAT = { x: -17.6, z: -49.2 }, K = { x: -11.4, z: -51.4, y: 41 }, E = { x: 6.5, z: -51.2, y: 41 }, west = Math.atan2(SEAT.x - K.x, SEAT.z - K.z);
const go = walk([[K.x, K.z], [K.x + 1.5, K.z + .2], [E.x, E.z]], .58, { bowed: .24, height: () => 41 }), come = walk([[E.x, E.z], [K.x + 1.5, K.z + .2], [K.x, K.z]], .54, { bowed: .24, height: () => 41 }), hands = (f) => (p, t, s) => joined(p, f(t, s)), on = (t, s) => t / s, off = (t, s) => 1 - t / s, all = () => 1, H = Math.PI / 2;
const bowing = chain([with_(turn(K, come.end.yaw, west, 2.4), hands(on)), with_(stand(K, west, 3), hands(all)), ...[0, 1, 2].map(() => [BOW, (t) => ({ pose: bowPose({ ...K, yaw: west }, t), seen: 1, sit: ease(1, 4.5, t) * (1 - ease(8.6, 12, t)) * 1.2, mid: .46 * ease(.6, 3.4, t) * (1 - ease(9.4, 12.2, t)) })]), with_(stand(K, west, 8), hands(all)), with_(stand(K, west, 1.8), hands(off)), turn(K, west, go.start.yaw, 4.5), go.part, turn(E, go.end.yaw, H * .4, 3), stand(E, H * .4, 11), turn(E, H * .4, come.start.yaw, 4), come.part]);

export const TIMES = { pacing: pacing.whole, bowing: bowing.whole };
export function play(t) { return { monks: [pacing.at(t % pacing.whole), bowing.at((t + 4) % bowing.whole)], things: [] }; }
