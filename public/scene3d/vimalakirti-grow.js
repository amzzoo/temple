// 静山寺 · 维摩丈室怎么变大（《不思议品》）。只算数，不碰 three；画面、测试、白模图用同一份。t 是走到床前以后的第几秒。
// 不晕的办法（设计）：1 镜头一点都不动，地、床、人都不动，动的只有墙和天花；2 墙退开照对数走，每一刻变大的比例一样，从人眼看几乎停在原处；
// 3 东墙的窗跟着墙一起放大，看过去一直差不多大，眼睛有地方停；4 师子座从窗里来，先远后近，落地前慢下来，由上往下落，不朝人脸上飞。
import { FLOOR, ROOM, VAST, SEATS, TRIGGER, seatAt } from '../shared/vimalakirti.js';

const { min, max, exp, log, hypot, abs } = Math, clamp = (v) => min(1, max(0, v));
export const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); }, smoother = (v) => { const t = clamp(v); return t * t * t * (t * (t * 6 - 15) + 10); };
export const COUNT = SEATS.rows * SEATS.side * 2;
export const TIME = Object.freeze({ light: 0, open: 1, wide: 6, fly: 6, last: 12.6, devi: 15 }); // 金光起、墙开始退、退完、第一张座起飞、最后一张落地、天女现身
const WINDOW = Object.freeze({ from: [2.45, .45, .3], to: [392, 84, 84] });    // 窗：正中离地多高、半宽、半高
const log_ = (a, b, k) => a * exp(log(b / a) * k);
// 室在第 t 秒多大。reach：人已经走到哪里（{x,z}），墙一定在人外面两米以上
export function room(t, reach = null) {
  const k = smoother((t - TIME.open) / (TIME.wide - TIME.open)), o = { k, long: log_(ROOM.long, VAST.long, k), half: log_(ROOM.half, VAST.half, k), high: log_(ROOM.high, VAST.high, k) };
  if (reach && t > 0) { o.long = max(o.long, min(VAST.long, reach.x + 2)); o.half = max(o.half, min(VAST.half, abs(reach.z) + 2)); }
  [o.wy, o.wz, o.wh] = WINDOW.from.map((v, i) => log_(v, WINDOW.to[i], k)); return o;
}
export const wants = (p) => p.x > 0 && (p.x > TRIGGER.x || abs(p.z) > TRIGGER.side);
// 变大以后的地：近处平，四十五米以外慢慢高起来，像一只很浅的盘，后面的座才看得见（设计）。小的时候就在墙外面，墙退开才露出来
export const dish = (x, z) => FLOOR + .00028 * max(0, min(1050, hypot(x, z)) - 45) ** 2;

const hash = (n) => { const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453; return s - Math.floor(s); };
const list = new Float32Array(COUNT * 7); // x、y、z、几时起飞、飞几秒、从窗的哪里出来（两个 -1～1）
for (let r = 0, i = 0; r < SEATS.rows; r++) for (let c = 0; c < SEATS.side * 2; c++, i++) {
  const p = seatAt(r, c), d = hypot(p.x, p.z), u = clamp((d - 30) / 1420), long = 5.2 - 1.6 * u, land = TIME.last - .3 - 2.2 * u ** .55 + (hash(i) - .5) * .6; // 远的先落，近的最后
  list.set([p.x, dish(p.x, p.z), p.z, land - long, long, hash(i + .3) * 1.6 - .8, hash(i + .7) * 1.6 - .8], i * 7);
}
export const seats = list;
// 第 i 张座在第 t 秒：写进 out（x、y、z、看不看得到）；还没起飞的不画。照人眼看过去的方向和远近来走：方向匀匀地转，远近照对数，所以大近大远都不会突然加快
const EYE = [2, FLOOR + 1.5, 0], LIFT = .16; // 人大约站在哪里；半路上比直路高多少（弧度）
export function flight(i, t, now, out) {
  const o = i * 7, u = (t - list[o + 3]) / list[o + 4]; if (u <= 0) { out[3] = 0; return out; }
  const x = list[o], y = list[o + 1], z = list[o + 2]; out[3] = 1; if (u >= 1) { out[0] = x; out[1] = y; out[2] = z; return out; }
  const ax = now.long - 2 - EYE[0], ay = FLOOR + now.wy + list[o + 6] * now.wh - EYE[1], az = list[o + 5] * now.wz, bx = x - EYE[0], by = y - EYE[1], bz = z, p = hypot(ax, az), q = hypot(bx, bz), e = smooth(u);
  const turn = (1 - e) * Math.atan2(az, ax) + e * Math.atan2(bz, bx), rise = (1 - e) * Math.atan2(ay, p) + e * Math.atan2(by, q) + (.04 + LIFT * 30 / (30 + q * .1)) * Math.sin(Math.PI * e) ** 2, far = min(p * exp(log(q / p) * e), (now.long - 4 - EYE[0]) / Math.cos(turn), (now.half - 2) / (abs(Math.sin(turn)) + 1e-6)); // 不出墙
  out[0] = EYE[0] + Math.cos(turn) * far; out[1] = EYE[1] + Math.tan(rise) * far; out[2] = Math.sin(turn) * far; return out;
}
