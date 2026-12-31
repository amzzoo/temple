// 静山寺 · 径山寺（南宋）僧堂里的两位（#785）：年长的一位巡堂，到圣僧的空座前问讯；年轻的侍者提着汤缾，一位一位点茶。只算数，不碰 three；画在 bhikkhu.js、bhikkhu-tang.js。
// 依据《禅苑清规》（1103，X63n1245）：巡堂「從首座位巡堂一匝。却到聖僧前問訊畢」；叉手「叉手當胷握右手在上」；行步「不得急行大步及拖鞋踏地作聲」；点茶「次如湯缾袞盞橐辨」「次乃行茶澆湯」「澆湯三五椀」。衣：偏衫、裙、鞋袜、七条。见 docs/sutra/figures/scene-people.md 第 12 节。
// 走哪一圈、点几盏、几秒是设计；七条的黑褐色是推。点茶在南边一列，巡堂走北边一圈，正中进堂的路空着。照挂钟算，各人看到的一样。
import { ease, wholeSteps } from './bhikkhu-motion.js';
import { chain, still, stand, turn, walk, with_ } from './bhikkhu-play.js';
import { blend, clasped, folded, greet, place, teaPose } from './bhikkhu-acts.js';
import { DAN, DANS, HEARTH, SAINT, SEAT, SENG } from '../shared/jingshansong.js';

export const MONKS = [
  { kind: 'tang', size: 1, face: { old: 1, width: -.5, long: .7 }, tone: [.90, .82, .78], robe: [.17, .36, .66], skirt: [.55, .70, .95] },   // 巡堂
  { kind: 'tang', size: .965, face: { young: 1, width: .7, long: -1 }, tone: [1.02, .99, .97], robe: [.30, .48, .78], skirt: [.70, .84, 1.08] }, // 点茶
];
export const THINGS = ['flask', 'stream', 'cups'], FLAT = true;
const H = Math.PI / 2, Y = SENG.y, height = () => Y, change = (a, b, k) => { const o = { ...b }; for (const s of ['armL', 'armR']) o[s] = blend(a[s], b[s], k); return o; };

// ---- 巡堂：圣僧座前 → 往北那条走道 → 北头 → 往西 → 从炉和圣僧中间回来 → 座前问讯 ----
const [, , b, e] = SENG.rows, FRONT = { x: SAINT.x + SAINT.half + 1.15, z: SENG.z }, EAST = (b + DAN.deep + e - DAN.deep) / 2, NORTH = (DANS[0].z0 + DANS[6].z1) / 2, WEST = (HEARTH.x + HEARTH.r + SAINT.x - SAINT.half) / 2, SOUTH = SENG.z + 2.15;
const round = walk([[FRONT.x, FRONT.z - .3], [FRONT.x + .9, FRONT.z - 1.9], [EAST, FRONT.z - 3.6], [EAST, NORTH], [WEST, NORTH], [WEST, SOUTH], [FRONT.x + .7, SOUTH], [FRONT.x + .5, FRONT.z + .05], [FRONT.x, FRONT.z]], .46, { round: .8, bowed: .24, height }), away = round.start.yaw, back = round.end.yaw;
const bowing = with_(stand(round.end, -H, 15), (p, t) => { const k = ease(.6, 2.8, t) * (1 - ease(11.4, 13.8, t)), bow = ease(4.4, 6.8, t) * (1 - ease(8.2, 10.6, t)), low = folded(p); return k <= 0 ? low : k >= 1 ? greet(clasped(p), bow) : change(low, clasped(p), k); });
const from = { x: round.start.x, z: round.start.z, y: Y }, gap = Math.hypot(from.x - round.end.x, from.z - round.end.z), step = walk([[round.end.x, round.end.z], [from.x, from.z]], .3, { height, step: wholeSteps(gap, .3) });
const rounds = chain([bowing, ...[turn(round.end, -H, step.start.yaw, 3.6), step.part, turn(from, step.end.yaw, away, 2), round.part, turn(round.end, back, -H, 2.4)].map((p) => with_(p, (q) => folded(q)))]);

// ---- 点茶：南边朝东的那一列，从里头一位一位过来，点五位，再走回去 ----
const row = DANS[9], EDGE = row.x1, ROW = EDGE - .125, STAND = EDGE + .35, seat = (i) => row.z0 + (i + .5) * SEAT, SERVE = [5, 4, 3, 2, 1], parts = [];
const hold = (p, tilt = 0, flow = 0) => with_(p, (q, t, n) => { const v = (f) => (typeof f === 'function' ? f(t, n) : f); return teaPose(q, v(tilt), v(flow)); });
let at = { x: STAND, z: seat(SERVE[0]), y: Y }; const home = at;
SERVE.forEach((i, k) => {
  parts.push(hold(stand(at, -H, 7.4), (t) => ease(.4, 2.2, t) * (1 - ease(5.2, 7, t)), (t) => ease(2.2, 2.5, t) * (1 - ease(4.7, 5.0, t))));
  if (k === SERVE.length - 1) return; parts.push(hold(turn(at, -H, -Math.PI, 2.2)));
  const l = walk([[STAND, at.z], [STAND, seat(SERVE[k + 1])]], .34, { step: SEAT / 3, height, swing: 0 }); parts.push(hold(l.part)); at = l.end; parts.push(hold(turn(at, l.end.yaw, l.end.yaw + H, 2.2)));
});
{ const l = walk([[STAND, at.z], [STAND, home.z]], .42, { height, swing: 0 }); parts.push(hold(turn(at, H * 3, H * 4, 2.4)), hold(l.part), hold(turn(l.end, 0, -H, 2.4))); }
const serving = chain(parts), CUPS = still(ROW, Y + DAN.h, (row.z0 + row.z1) / 2);
export const CUP = { x: ROW, y: Y + DAN.h, seats: SERVE.map(seat) };

export const TIMES = { rounds: rounds.whole, serving: serving.whole };
export function play(t) {
  const a = rounds.at(t % rounds.whole), c = serving.at((t + 6) % serving.whole);
  return { monks: [a, c], things: [Object.assign([...place(c.pose, c.pose.hold.flask)], { who: 1 }), Object.assign([...place(c.pose, c.pose.hold.stream)], { who: 1 }), CUPS] };
}
