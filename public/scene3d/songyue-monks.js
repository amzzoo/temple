// 静山寺 · 嵩岳寺（北魏）的两位僧人（#785）：年长的一位合掌右绕十五层塔，从塔北的甬道上翻过去，回到月台前躬身；年轻的一位在山路边扫地。只算数，不碰 three；画在 bhikkhu.js、bhikkhu-tang.js。
// 右绕：寄归传 3；「應順風掃」（四分律 49）；剃发见《魏书·释老志》，偏衫「自魏始」（僧史略，后代追述）。本寺的日课没有查到。衣用唐式比丘那一身改颜色，北魏的裁法没有实物，是设计。见 docs/sutra/figures/scene-people.md 第 17 节。
// 走哪条线、扫哪一片、几秒一轮是设计。照挂钟算，各人看到的一样。
import { ease, walkPose } from './bhikkhu-motion.js';
import { along, chain, near, stand, turn, walk, with_ } from './bhikkhu-play.js';
import { clasped, greet, place, sweepPose } from './bhikkhu-acts.js';
import { CAUSEWAY, elevation, land } from '../shared/songyue.js';

export const MONKS = [
  { kind: 'tang', size: 1.01, face: { old: .85, width: .35, long: 0 }, tone: [.94, .86, .80], robe: [.52, .62, .80], skirt: [.92, .98, 1.10] },        // 绕塔
  { kind: 'tang', size: .98, face: { young: .8, width: -.5, long: .4 }, tone: [.98, .92, .88], robe: [.72, .86, 1.02], skirt: [1.05, 1.10, 1.15] },     // 扫地
];
export const THINGS = ['broom'], FLAT = false;
const H = Math.PI / 2, C = CAUSEWAY, height = (x, z) => elevation(x, z) - (Math.abs(x) < C.half + C.run && z < 0 ? 0 : .032); // 画出来的土面比共享地图低三厘米

// ---- 右绕：塔在右手。塔北有甬道，走两旁的小阶翻过去 ----
const Z = C.cross, FOOT = C.half + C.run, T = C.run / C.steps, GROUND = land(FOOT, Z), n = C.steps, STOP = { x: 0, z: 12.7, y: height(0, 12.7) };
const y = (i) => (i <= 0 ? GROUND : i > n ? C.y : GROUND + (C.y - GROUND) / n * (i - .5)), tread = (x) => { const k = (FOOT - Math.abs(x)) / T + .5, i = Math.floor(k); return y(i) + (y(i + 1) - y(i)) * ease(0, 1, k - i); };
const OUT = FOOT + T * 2, IN = C.half - T * 2, stairs = (a, b, short) => along({ length: b - a, at: (d) => { const x = a + d; return { x: x + short * ease(FOOT + .5, FOOT + .1, Math.abs(x)) * ease(C.half - .5, C.half - .1, Math.abs(x)), z: Z, yaw: H, y: Math.abs(x) < FOOT + T && Math.abs(x) > C.half - T ? tread(x) : height(x, Z) }; } }, .42, { step: T, bowed: .22, swing: 0 });
const over = [stairs(-OUT, -IN, -.095), walk([[-IN, Z], [IN, Z]], .46, { height, bowed: .22, swing: 0 }), stairs(IN, OUT, .10)];
const west = walk([[STOP.x, STOP.z], [-3.4, 11.3], [-6.6, 6], [-8.6, .8], [-8.3, -5], [-7.2, Z], [-OUT - .9, Z], [-OUT, Z]], .54, { round: 1.2, height, bowed: .20 }), east = walk([[OUT, Z], [OUT + .9, Z], [7.2, Z], [8.3, -5], [8.6, .8], [6.6, 6], [3.4, 11.3], [STOP.x, STOP.z]], .54, { round: 1.2, height, bowed: .20 });
const circling = chain([with_(stand(STOP, Math.PI, 13), (p, t) => greet(clasped(p), ease(2.4, 5, t) * (1 - ease(7.4, 10.4, t)))), ...[turn(STOP, Math.PI, near(Math.PI, west.start.yaw), 3), west.part, ...over.map((o) => o.part), east.part, turn(STOP, east.end.yaw, near(east.end.yaw, Math.PI), 3)].map((p) => with_(p, (q) => clasped(q)))]);

// ---- 扫地：塔前路东，从北往南一条，转身扫回来，一共四条 ----
const X0 = 5.4, GAP = .62, Z0 = 13.2, Z1 = 17.7, FALL = 1.9, broom = (p, k, w = 1) => sweepPose(p, k, w), strips = []; let pos = { x: X0, z: Z0 }, yaw = 0;
for (let i = 0; i < 4; i++) {
  const from = { ...pos }, sgn = Math.cos(yaw), len = Z1 - Z0, line = { length: len, at: (d) => { const z = from.z + sgn * d; return { x: from.x, z, yaw: sgn < 0 ? Math.PI : 0, y: height(from.x, z) }; } }, m = Math.round(len / .27), s = len / m;
  strips.push([1.6, (t, w) => ({ pose: broom(walkPose(line.at, 0, len, { step: s, swing: 0 }), 0, t / w), seen: 1 })], [(m + .8) * FALL, (t) => ({ pose: broom(walkPose(line.at, t / FALL * s, len, { step: s, swing: 0, t }), t / FALL), seen: 1 })], [1.6, (t, w) => ({ pose: broom(walkPose(line.at, len + s, len, { step: s, swing: 0 }), .8, 1 - t / w), seen: 1 })]);
  const end = line.at(len), next = { x: i === 3 ? X0 : end.x - GAP, z: end.z }, aim = next.x < end.x ? -H : H, held = (p) => with_(p, (q) => broom(q, 0, 0)), l = walk([[end.x, end.z], [next.x, next.z]], .36, { height, swing: 0, step: Math.abs(next.x - end.x) / Math.round(Math.abs(next.x - end.x) / .31) });
  const face = near(yaw, aim), other = Math.cos(yaw) < 0 ? 0 : Math.PI; strips.push(held(turn(end, yaw, face, 2.6)), held(l.part), held(turn(l.end, face, near(face, other), 2.6))); pos = { x: next.x, z: next.z }; yaw = near(face, other);
}
const sweeping = chain(strips);

export const TIMES = { circling: circling.whole, sweeping: sweeping.whole };
export function play(t) { const a = circling.at((t + 4) % circling.whole), b = sweeping.at((t + 9) % sweeping.whole); return { monks: [a, b], things: [Object.assign([...place(b.pose, b.pose.hold.broom)], { who: 1 })] }; }
