// 静山寺 · 祇园里四位比丘什么时候在哪里、做什么（#785）。只算数，不碰 three；画在 bhikkhu.js，动作在 bhikkhu-motion.js、bhikkhu-acts.js。
// 依据见 docs/sutra/figures/scene-people.md 第 4 节：著衣持鉢、飯食訖、洗足（金刚经）；扫地順風掃（四分律 49）；經行「直去直來唯遵一路」（寄归传 3）。
// 走哪条线、几秒一轮是设计：避开堂前的正中和阶道中间，不碰墙和树（test/jeta-monks.test.js 逐秒查）。照挂钟算，各人看到的一样。
import { STEP, ease, route, turnPose, walkPose, wholeSteps } from './bhikkhu-motion.js';
import { SEAT, WASH, I3, place, put, sweepPose, washPose } from './bhikkhu-acts.js';
import { PATH, elevation } from '../shared/jeta.js';

const PI = Math.PI, height = (x, z) => elevation(x, z), H = PI / 2;
// 三张脸和一张中间的；木兰色为主，夹土黄（四分律 16；配色是设计）
export const MONKS = [
  { kind: 'open', face: { old: 1, age: 1 }, tone: [.300, .160, .092], robe: [.235, .088, .042], skirt: [.150, .056, .030] },                       // 经行：六十多岁
  { kind: 'work', face: { young: 1, age: 0 }, tone: [.300, .148, .080], robe: [.265, .120, .042], skirt: [.190, .070, .034] },                      // 扫地：三十多岁
  { kind: 'cover', face: { age: .55, brow: 1 }, tone: [.225, .106, .056], robe: [.215, .076, .036], skirt: [.140, .050, .027] },                    // 托钵归来：五十岁
  { kind: 'work', face: { young: -.55, old: .45, age: .75, brow: .6 }, tone: [.270, .134, .074], robe: [.200, .078, .044], skirt: [.165, .062, .036] }, // 洗足：近六十岁
];
export const THINGS = ['broom', 'leaves', 'bowl', 'ewer', 'towel', 'stream', 'stool', 'stone'];

// 一段一段接起来：[几秒, (秒) => 画面]；cycle 秒数加起来是一轮
const chain = (parts) => { const whole = parts.reduce((n, [s]) => n + s, 0); return { whole, at: (t) => { for (const [s, f] of parts) { if (t < s) return f(t, s); t -= s; } const [s, f] = parts.at(-1); return f(s, s); } }; };
// 走一条路：step、速度；gone 开头结尾淡入淡出几米
function walk(points, speed, { bowed = .24, round = .6, fadeIn = 0, fadeOut = 0, swing = 1 } = {}) {
  const r = route(points, { round, height }), step = wholeSteps(r.length, STEP), time = (r.length + step * .8) / speed;
  return { ...r, start: r.at(0), end: r.at(r.length), part: [time, (t) => { const g = t * speed, d = Math.min(g, r.length); return { pose: walkPose(r.at, g, r.length, { step, bowed, t, swing }), seen: Math.min(fadeIn ? ease(0, fadeIn, d) : 1, fadeOut ? ease(0, fadeOut, r.length - d) : 1) }; }] };
}
const near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)); // 转最少的那一边
const turn = (at, a, b, s, more = {}) => [s, (t) => ({ pose: turnPose({ x: at.x, z: at.z, y: at.y }, a, near(a, b), t / s, { t }), seen: 1, ...more })];

// ---- 经行：地上的经行道，直去直来，两头站一站 ----
const go = walk([[PATH.x0 + 1.6, PATH.z], [PATH.x1 - 1.6, PATH.z]], .66), back = walk([[PATH.x1 - 1.6, PATH.z], [PATH.x0 + 1.6, PATH.z]], .66);
const stand = (at, yaw, s) => [s, (t) => ({ pose: turnPose({ x: at.x, z: at.z, y: at.y }, yaw, yaw, 0, { t }), seen: 1 })];
const pacing = chain([go.part, stand(go.end, H, 2), turn(go.end, H, H * 3 - .001, 4.6), stand(go.end, H * 3 - .001, 1), back.part, stand(back.end, -H, 2), turn(back.end, -H, H - .001, 4.6), stand(back.end, H - .001, 1)]);

// ---- 扫地：讲堂前面靠东的空地。风从西来，朝东扫；扫完一行提着帚走回去 ----
export const SWEPT = [[12.2, -12.2], [18.2, -13.7]]; const FALL = 2; // 扫一下几秒
const rows = [-12.2, -13.7].map((z, i, all) => {
  const [x0, x1] = [SWEPT[0][0], SWEPT[1][0]], line = route([[x0, z], [x1, z]], { height }), n = Math.round(line.length / .26), step = line.length / n, home = walk([[x1, z], [x0, all[1 - i]]], .72), yaw = home.start.yaw, end = home.end;
  const broom = (p, swept, work) => { const pose = sweepPose(p, swept, work); return { pose, seen: 1 }; }, still = (d) => walkPose(line.at, d ? line.length + step : 0, line.length, { step, swing: 0 }), held = ([s, f]) => [s, (t) => { const o = f(t); return broom(o.pose, 0, 0); }];
  return [[1.6, (t, s) => broom(still(0), 0, t / s)], [(n + .8) * FALL, (t) => broom(walkPose(line.at, t / FALL * step, line.length, { step, swing: 0, t }), t / FALL, 1)], [1.6, (t, s) => broom(still(1), .8, 1 - t / s)], held(turn(line.at(line.length), H, yaw, 3.4)), held(home.part), held(turn(end, near(H, yaw), H, 3.4))];
});
const sweeping = chain(rows.flat());
const PILE = place({ x: 19.0, y: 0, z: -12.9, yaw: .4 }, put(I3, [0, 0, 0]));

// ---- 托钵归来：从城那边来，过桥进门，靠阶道的北边走，进食堂 ----
export const HOME = [[57.2, -12.4], [53.6, -4.6], [49.4, 1.35], [37, 1.35], [34, -1.4], [31, -2.9], [-4.4, -2.9], [-6.9, -6], [-6.9, -29.2], [-8, -31.2], [-8, -34.4]];
const alms = walk(HOME, .82, { bowed: .30, round: .9, fadeIn: 1.6, fadeOut: 1.3 });
const BOWL = put(I3, [0, 1.085, .335]);           // 捧在两手中间（站姿里）

// ---- 饭后洗足：从食堂出来，坐在小凳上洗，再回去 ----
const SPOT = { x: -4.5, z: -28.0, y: 0, yaw: -.42 };
const out = walk([[-8, -34.4], [-7.7, -31], [-6.4, -28.6], [SPOT.x, SPOT.z]], .74, { fadeIn: 1.2 }), away = walk([[SPOT.x, SPOT.z], [-6.6, -28.8], [-7.7, -31], [-8, -34.4]], .74, { fadeOut: 1.2 });
const REST = 26, sits = (sit, t, breath = t) => { const pose = washPose(SPOT, sit, t, breath); return { pose, seen: 1, sit: sit * .8 }; };
const washing = chain([out.part, turn(SPOT, out.end.yaw, SPOT.yaw, 3.6), [2.8, (t, s) => sits(t / s, 0)], [WASH, (t) => sits(1, t)], [REST, (t) => sits(1, 0, t)], [2.8, (t, s) => sits(1 - t / s, 0)], turn(SPOT, SPOT.yaw, away.start.yaw, 3.6), away.part]);
const LAID = washPose(SPOT, 1, 0).hold, IDLE = Object.fromEntries(['ewer', 'towel', 'stream'].map((k) => [k, place(SPOT, LAID[k])])), STOOL = place(SPOT, put(I3, [0, 0, SEAT.back])), STONE = place(SPOT, put(I3, [0, 0, SEAT.stone]));

export const ROUND = 260, AFTER = 24;              // 托钵、洗足一轮几秒；进了食堂多久以后有人出来洗足
export const TIMES = { pacing: pacing.whole, sweeping: sweeping.whole, alms: alms.part[0], washing: washing.whole };
const HIDDEN = { x: HOME[0][0], z: HOME[0][1], yaw: 0 };
export function play(t) {
  const u = t % ROUND, v = (u - alms.part[0] - AFTER + ROUND * 2) % ROUND, a = pacing.at(t % pacing.whole), b = sweeping.at(t % sweeping.whole), c = u < alms.part[0] ? alms.part[1](u) : { pose: { ...turnPose({ ...HIDDEN, y: 0 }, 0, 0, 0) }, seen: 0 }, d = v < washing.whole ? washing.at(v) : { pose: { ...turnPose(SPOT, 0, 0, 0) }, seen: 0 };
  c.pose.armL = c.pose.armR = {}; const h = d.pose.hold, on = (m, who, bone) => (m ? Object.assign([...m], { who, bone }) : null);
  return { monks: [a, b, c, d], things: [on(place(b.pose, b.pose.hold.broom), 1), PILE, on(BOWL, 2, 'chest'), ...['ewer', 'towel', 'stream'].map((k) => (h ? place(d.pose, h[k]) : IDLE[k])), STOOL, STONE] };
}
