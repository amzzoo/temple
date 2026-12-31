// 静山寺 · 泰国森林道场清晨的三位比丘：经行、打水、洗钵（#785）。只算数，不碰 three；画在 bhikkhu.js。
// 依据见 docs/sutra/figures/scene-people.md 第 6 节、docs/sutra/places/thai-forest.md：经行道约 18 米、井边打水、缸分饮水、洗脚、洗钵（传记）；扫落叶是下午四点的事，清晨不做。
// 不像任何一位真实的法师，也不放老者（thai-forest.md 第五节）。衣的样子、路线、秒数、绳和桶的形制是设计。照挂钟算，各人看到的一样。
import { ease } from './bhikkhu-motion.js';
import { BENCH, POT, POUR, RINSE, WELLSIDE, carryPose, lerp, line, place, pourPose, pullPose, rinsePose } from './bhikkhu-acts.js';
import { chain, stand, still, turn, walk as go_, with_ } from './bhikkhu-play.js';
import { KUTIS, WELL } from '../shared/thaiforest.js';

// 他们走的扫净的沙地全是平的，高 0（测试里对着地图查）；地图的 land 一次十几微秒，不必每格问几十回
const H = Math.PI / 2, height = () => 0, walk = (p, v, more) => go_(p, v, { height, ...more }), on = (x, z, yaw) => ({ x, z, y: height(x, z), yaw });
const dyed = { robe: [.255, .125, .036], skirt: [.185, .088, .028] };             // 菠萝蜜木染的黄褐
export const FLAT = true;
export const MONKS = [
  { kind: 'open', face: { age: .7, brow: .2 }, tone: [.275, .150, .086], ...dyed },
  { kind: 'work', face: { young: 1, age: 0 }, tone: [.265, .138, .075], robe: [.240, .112, .034], skirt: [.200, .092, .030] },
  { kind: 'work', face: { young: .5, age: .3, brow: 1 }, tone: [.230, .116, .064], robe: [.225, .108, .036], skirt: [.170, .080, .027] },
];
export const THINGS = ['bucket', 'rope', 'tail', 'pour', 'pot', 'bowl', 'ladle', 'towel', 'stool', 'rope', 'bail'];

// ---- 经行：第一间茅篷旁边，东西向 18 米，两头停两秒再转身 ----
const [px, pz] = KUTIS[0].path, west = [px - 8.4, pz], east = [px + 8.4, pz], go = walk([west, east], .62), back = walk([east, west], .62);
const pacing = chain([go.part, stand(go.end, H, 2), turn(go.end, H, H * 3 - .001, 4.6, true), stand(go.end, H * 3 - .001, 1), back.part, stand(back.end, -H, 2), turn(back.end, -H, H - .001, 4.6, true), stand(back.end, H - .001, 1)]);

// ---- 打水：绳搭在井上的横竿，拉上来，提到敞口的缸边倒进去 ----
const TILT = .22, C = Math.cos(TILT), S = Math.sin(TILT), side = (u, v) => on(WELL.x + u * C + v * S, WELL.z - u * S + v * C, TILT); // 井架转了 .22（thaiforest-huts.js）
export const AT_WELL = side(-.34, -WELLSIDE.z), TUB = on(7.05, 6.35, 0);
const TO = Math.atan2(TUB.x - AT_WELL.x, TUB.z - AT_WELL.z), AT_TUB = on(TUB.x - Math.sin(TO) * .62, TUB.z - Math.cos(TO) * .62, TO), n = WELLSIDE.strokes, pull = n * WELLSIDE.pull;
const out = walk([[AT_WELL.x, AT_WELL.z], [AT_TUB.x, AT_TUB.z]], .52), home = walk([[AT_TUB.x, AT_TUB.z], [AT_WELL.x, AT_WELL.z]], .56), hold = (p, t) => carryPose(p, 1, .05 * Math.sin(t * 3.4)), here = (s) => stand(AT_WELL, TILT, s);
// 提到缸边倒水那一段先不做（2026-12-31：真画面里前臂穿过桶身，姿势还在改）：拉上来，再放回去。改好了把 POURING 改成 true
export const POURING = false;
const drawing = chain([
  with_(here(1.6), (p, t, s) => pullPose(p, n, t / s)), with_(here(pull), (p, t, s) => pullPose(p, n * (1 - t / s))), with_(here(2.4), (p) => pullPose(p, 0)), with_(here(pull + 1), (p, t, s) => pullPose(p, n * t / s)),
  ...(!POURING ? [] : [with_(here(1), (p, t, s) => { const a = pullPose(p, n, 1, WELLSIDE.near * ease(0, 1, t / s)), b = carryPose(p, 0); return mixed(a, b, t / s, a.hold); }), with_(here(2.2), (p, t, s) => carryPose(p, t / s)), with_(turn(AT_WELL, TILT, out.start.yaw, 3.4), hold), with_(out.part, hold), with_(turn(AT_TUB, out.end.yaw, TO, 1), hold),
  with_(stand(AT_TUB, TO, POUR), (p, t) => pourPose(p, t)), with_(turn(AT_TUB, TO, home.start.yaw, 3.8), hold), with_(home.part, hold), with_(turn(AT_WELL, home.end.yaw, TILT, 1), hold), with_(here(2.2), (p, t, s) => carryPose(p, 1 - t / s)), with_(here(1), (p, t, s) => { const a = carryPose(p, 0), b = pullPose(p, n, 1, WELLSIDE.near * (1 - ease(0, 1, t / s))); return mixed(a, b, t / s, b.hold); })]), with_(here(5), (p, t, s) => pullPose(p, n, 1 - ease(0, .3, t / s))),
]);
// 两个姿势之间换手；身子也慢慢换
function mixed(a, b, k, holding) {
  const u = ease(0, 1, k), m3 = (p, q) => p.map((v, i) => v + (q[i] - v) * u), o = { ...a, hold: holding, fore: a.fore + (b.fore - a.fore) * u, drop: a.drop + (b.drop - a.drop) * u, pelvis: lerp(a.pelvis, b.pelvis, u), spine: tidy(m3(a.spine, b.spine)), chest: tidy(m3(a.chest, b.chest)), neck: a.neck, head: tidy(m3(a.head, b.head)) };
  for (const s of ['armL', 'armR']) o[s] = { ...a[s], goal: lerp(a[s].goal, b[s].goal, u), hand: tidy(m3(a[s].hand, b[s].hand)), pole: lerp(a[s].pole, b[s].pole, u), fing: tidy(m3(a[s].fing, b[s].fing)), tip: tidy(m3(a[s].tip, b[s].tip)), thumb: tidy(m3(a[s].thumb, b[s].thumb)) }; if (holding.rope) { const up = [0, WELLSIDE.y, WELLSIDE.z]; const at = add3(o.armL.goal, [.026, .06, .06]); o.hold = { ...holding, rope: line(up, at), slack: line(at, [at[0], .02, at[2] + .02]) }; } return o;
}
const add3 = (a, b) => a.map((v, i) => v + b[i]);
function tidy(m) { // 差得不多的两个转动平均以后，修回正的
  const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, x = unit([m[0], m[3], m[6]]), y0 = [m[1], m[4], m[7]], d = x[0] * y0[0] + x[1] * y0[1] + x[2] * y0[2], y = unit(y0.map((v, i) => v - x[i] * d)), z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}

// ---- 洗钵：坐矮凳，在同一口缸的另一边 ----
const YAW = 1.8, SQUAT = on(TUB.x - (POT[0] * Math.cos(YAW) + POT[2] * Math.sin(YAW)), TUB.z - (-POT[0] * Math.sin(YAW) + POT[2] * Math.cos(YAW)), YAW);
export const TIMES = { pacing: pacing.whole, drawing: drawing.whole, rinse: RINSE };
const REST = [still(0, WELLSIDE.y, WELLSIDE.z)].map((m) => { m[5] = -(WELLSIDE.y - 1.0); return place(AT_WELL, m); })[0], POTAT = place(TUB, still(0, 0, 0)), NONE = null;
export function play(t) {
  const b = drawing.at(t % drawing.whole), h = b.pose.hold ?? {}, c = rinsePose(SQUAT, t % RINSE, t), at = (o, m) => (m ? place(o, m) : NONE);
  return { monks: [pacing.at(t % pacing.whole), b, { pose: c, seen: 1, sit: .9 }], things: [at(b.pose, h.bucket), h.rope ? at(b.pose, h.rope) : REST, at(b.pose, h.tail), at(b.pose, h.stream), POTAT, at(c, c.hold.bowl), at(c, c.hold.ladle), at(c, c.hold.towel), at(c, BENCH), at(b.pose, h.slack), at(b.pose, h.bail ?? h.bucket)] };
}
