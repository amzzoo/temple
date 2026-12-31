// 静山寺 · 佛光寺的两位比丘（#785）：一位在东大殿前的阶上扫地，一位在高台北边经行。只算数，不碰 three；画在 bhikkhu.js、bhikkhu-tang.js，动作在 bhikkhu-motion.js、bhikkhu-acts.js。
// 佛光寺本寺僧人的日课没有查到。扫地：《行事钞》布萨日「掃塔僧院」；《敕修百丈清规》（元）「僧堂前灑掃」。经行：「若經行，應直行，不遲疾」（行事钞下引十诵）。见 docs/sutra/figures/scene-people.md 第 3、11 节。
// 扫阶的走法、叉手经行、几秒一轮是设计。阶只占南边一半，中间和北边留给访客；两位隔着十来米。照挂钟算，各人看到的一样。
import { ease, walkPose } from './bhikkhu-motion.js';
import { along, chain, near, stand, turn, walk, with_ } from './bhikkhu-play.js';
import { I3, folded, place, put, sweepPose } from './bhikkhu-acts.js';
import { FLOOR, HALL, TOP, elevation } from '../shared/foguang.js';

export const MONKS = [ // 同一个模型：高矮、肤色、衣色、脸的宽窄各差一点
  { kind: 'tang', size: .965, face: { width: .7, long: -.6 }, tone: [.86, .80, .76], robe: [1.08, .98, .86], skirt: [1.12, 1.06, .98] }, // 扫阶
  { kind: 'tang', size: 1.02, face: { width: -.5, long: .6 }, tone: [1, .98, .96], robe: [.80, .74, .74], skirt: [.88, .88, .92] },       // 经行
];
export const THINGS = ['broom', 'leaves'], FLAT = false;

// ---- 扫阶：从最上一级往下，一级扫一趟，扫到台上，再提着帚走回去 ----
const EDGE = HALL.x - HALL.hx - HALL.out, DEEP = .35, STAIRS = [0, 1, 2, 3].map((i) => EDGE - DEEP * i - .16), GROUND = STAIRS[3] - DEEP * 1.5; // 每一级踏面的中间，靠里 3 厘米（foguang-hall.js 画的）：脚尖不伸出去
const level = (i) => (i < 4 ? FLOOR - HALL.base / HALL.steps * (i + .5) : TOP), marks = [...STAIRS, GROUND]; // 一级一级的高：踏面中间是平的，两级之间才变
export function tread(x) { let i = 0; while (i < 4 && x < marks[i + 1] + 1e-9) i++; if (i >= 4) return TOP; if (x >= marks[0]) return level(0); const k = (marks[i] - x) / (marks[i] - marks[i + 1]); return level(i) + (level(i + 1) - level(i)) * ease(.3, .7, k); }
const Z0 = .25, Z1 = 1.45, FALL = 1.9, H = Math.PI / 2, UPPER = [-.06, .42], LOWER = [-.42, .06]; // UPPER：面朝北，低的在左手；LOWER：面朝南，低的在右手
const broom = (p, u, work, span) => sweepPose(p, u, work, span), held = (part, span) => with_(part, (p) => broom(p, 0, 0, span)), line = (from, yaw, long) => ({ length: long, at: (d) => { const x = from.x + Math.sin(yaw) * d, z = from.z + Math.cos(yaw) * d; return { x, z, yaw, y: tread(x) }; } });
const parts = []; let at = { x: marks[0], z: Z1, y: level(0) }, facing = Math.PI;
const go = (yaw, long, speed, step) => { const l = along(line(at, yaw, long), speed, { step, swing: 0 }); parts.push(held(l.part)); at = l.end; }, face = (yaw, s = 2.6) => { const to = near(facing, yaw); parts.push(held(turn(at, facing, to, s))); facing = to; };
for (let i = 0; i < 4; i++) {
  const l = line(at, facing, Z1 - Z0), n = Math.round(l.length / .26), step = l.length / n, span = i % 2 ? LOWER : UPPER, still = (d) => walkPose(l.at, d, l.length, { step, swing: 0 });
  parts.push([1.6, (t, s) => ({ pose: broom(still(0), 0, t / s, span), seen: 1 })], [(n + .8) * FALL, (t) => ({ pose: broom(walkPose(l.at, t / FALL * step, l.length, { step, swing: 0, t }), t / FALL, 1, span), seen: 1 })], [1.6, (t, s) => ({ pose: broom(still(l.length + step), .8, 1 - t / s, span), seen: 1 })]);
  at = l.at(l.length); face(-H); go(-H, marks[i] - marks[i + 1], .30, DEEP); if (i < 3) face(i % 2 ? Math.PI : 0);
}
face(H, 4.4); { const l = line(at, H, STAIRS[0] - GROUND), short = (d) => .08 * ease(.18, .45, d) * (1 - ease(l.length - .30, l.length - .06, d)), up = along({ length: l.length, at: (d) => { const p = l.at(d); return { ...p, x: p.x - short(d) }; } }, .34, { step: DEEP, swing: 0 }); parts.push(held(up.part)); at = up.end; } // 往上走，脚落得靠外一点，脚尖不碰上一级
 face(Math.PI);
const sweeping = chain(parts);
const PILE = place({ x: GROUND - .1, y: TOP, z: 3.05, yaw: .7 }, put(I3, [0, 0, 0]));

// ---- 经行：高台北边一条直线，走到头站一站，向右转身，走回来 ----
const LINE = 37.55, A = -4.6, C = -13.4, pace = (from, to) => walk([[LINE, from], [LINE, to]], .40, { height: elevation, bowed: .28 }), out = pace(A, C), home = pace(C, A);
const pacing = chain([out.part, stand(out.end, Math.PI, 3), turn(out.end, Math.PI, 0, 5, true), stand(out.end, 0, 1.5), home.part, stand(home.end, 0, 3), turn(home.end, 0, -Math.PI, 5, true), stand(home.end, -Math.PI, 1.5)].map((p) => with_(p, (q) => folded(q))));

export const TIMES = { sweeping: sweeping.whole, pacing: pacing.whole };
export function play(t) {
  const a = sweeping.at(t % sweeping.whole), b = pacing.at((t + 20) % pacing.whole);
  return { monks: [a, b], things: [Object.assign([...place(a.pose, a.pose.hold.broom)], { who: 0 }), PILE] };
}
