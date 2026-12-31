// 静山寺 · 维摩丈室怎么变大（《不思议品》）。只算数，不碰 three；画面、测试用同一份。t 是走到床前以后的第几秒。
// 不晕的办法（设计）：1 镜头一点都不动，地、床、人都不动，动的只有墙和天花；2 墙退开照对数走，每一刻变大的比例一样，从人眼看几乎停在原处；
// 3 东墙的窗跟着墙一起放大，看过去一直差不多大，眼睛有地方停；4 师子座从窗里来，先远后近，落地前慢下来；近处四座从头顶十几米高的地方慢慢绕过去才落下，不朝人脸上飞。
// 中、远的座在顶点着色器里摆（FLIGHT，和这里的 flight 同一条式子，要一起改），CPU 每格只算近处的十来座。
import { FACE, FLOOR, ROOM, VAST, SEATS, TRIGGER, seatAt } from '../shared/vimalakirti.js';

const { min, max, exp, log, hypot, abs, sin, cos, tan, atan2, PI } = Math, clamp = (v) => min(1, max(0, v)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); }, smoother = (v) => { const t = clamp(v); return t * t * t * (t * (t * 6 - 15) + 10); };
export const COUNT = SEATS.rows * SEATS.side * 2;
export const TIME = Object.freeze({ light: 0, open: 1, wide: 6.4, fly: 5.4, last: 20.3, rise: 21, sit: 28.5, devi: 29 }); // 金光起、墙开始退、退完、第一张座起飞、最后一张落地、两位菩萨变大升座、坐定、天女现身
export const WINDOW = Object.freeze({ y: 2.36, z: .56, h: .46 });              // 小室的窗：正中离地多高、半宽、半高；和墙一起放大
const log_ = (a, b, k) => a * exp(log(b / a) * k);
// 室在第 t 秒多大。reach：人已经走到哪里（{x,z}），墙一定在人外面两米以上
export function room(t, reach = null) {
  const k = smoother((t - TIME.open) / (TIME.wide - TIME.open)), o = { k, long: log_(ROOM.long, VAST.long, k), half: log_(ROOM.half, VAST.half, k), high: log_(ROOM.high, VAST.high, k) };
  if (reach && t > 0) { o.long = max(o.long, min(VAST.long, reach.x + 2)); o.half = max(o.half, min(VAST.half, abs(reach.z) + 2)); }
  o.wy = WINDOW.y * o.high / ROOM.high; o.wh = WINDOW.h * o.high / ROOM.high; o.wz = WINDOW.z * o.half / ROOM.half; return o;
}
export const wants = (p) => p.x > 0 && (p.x > TRIGGER.x || abs(p.z) > TRIGGER.side);
// 变大以后的地：近处平，五十五米以外慢慢高起来，像一只很浅的盘，后面的座才看得见（设计）。小的时候就在墙外面，墙退开才露出来
const DISH = [.00026, 55, 1050];
export const dish = (x, z) => FLOOR + DISH[0] * max(0, min(DISH[2], hypot(x, z)) - DISH[1]) ** 2;

const hash = (n) => { const s = sin(n * 12.9898 + 4.1414) * 43758.5453; return s - Math.floor(s); };
const list = new Float32Array(COUNT * 7); // x、y、z、几时起飞、飞几秒、从窗的哪里出来（两个 -1～1）
for (let r = 0, i = 0; r < SEATS.rows; r++) for (let c = 0; c < SEATS.side * 2; c++, i++) {
  const p = seatAt(r, c), d = hypot(p.x, p.z), u = clamp((d - 26) / 1820), long = 6 - 1.8 * u, land = 13.6 - 3.4 * u ** .5 + (hash(i) - .5) * .7; // 远的先落，近的后落
  list.set([p.x, dish(p.x, p.z), p.z, land - long, long, hash(i + .3) * 1.6 - .8, hash(i + .7) * 1.6 - .8], i * 7);
}
export const seats = list, turnOf = (i) => atan2(FACE.x - list[i * 7], FACE.z - list[i * 7 + 2]);
// 近处四座：绕过人的头顶。每座经过的地方 [第几成, x, y, z]，z 照左右翻
const S = SEATS.side, idx = (r, c) => r * S * 2 + c;
export const LOOPS = new Map([[1, 1, 13.4], [1, 0, 15], [-1, 1, 18.7], [-1, 0, 20.3]].map(([s, c, land]) => {
  const i = idx(0, s > 0 ? S + c : S - 1 - c), o = i * 7, x = list[o], z = list[o + 2], long = 10, a = c * 3; list[o + 3] = land - long; list[o + 4] = long; // 一座接一座，先右后左，同一边的隔一秒多
  return [i, [[0, 900, 380, -s * 90], [.15, 230, 92, -s * (64 + a)], [.30, 62, 36, -s * (40 + a)], [.49, 10, 21, -s * (13 + a)], [.62, 4.5, 18.4, s * (1 + a * .5)], [.79, 12 + (x - 26) * .5, 13, s * (13 + a)], [1, x, list[o + 1], z]]];
}));
function loop(way, u, out) { // 照时间隔开的 Hermite：经过每一点时速度连着，最后停下
  let k = 1; while (k < way.length - 1 && u > way[k][0]) k++; const a = way[k - 1], b = way[k], w = b[0] - a[0], t = (u - a[0]) / w, h = t * t * (3 - 2 * t), h1 = t * (1 - t) ** 2 * w, h2 = t * t * (t - 1) * w;
  const slope = (j, n) => (j === 0 ? (way[1][n] - way[0][n]) / way[1][0] : j === way.length - 1 ? 0 : (way[j + 1][n] - way[j - 1][n]) / (way[j + 1][0] - way[j - 1][0])); for (let n = 1; n < 4; n++) out[n - 1] = mix(a[n], b[n], h) + slope(k - 1, n) * h1 + slope(k, n) * h2;
}
// 第 i 张座在第 t 秒：写进 out（x、y、z、看不看得到）；还没起飞的不画。照人眼看过去的方向和远近来走：方向匀匀地转，远近照对数，所以大近大远都不会突然加快
const EYE = [2, FLOOR + 1.5, 0], LIFT = .16; // 人大约站在哪里；半路上比直路高多少（弧度）
export function flight(i, t, now, out) {
  const o = i * 7, u = (t - list[o + 3]) / list[o + 4]; if (u <= 0) { out[3] = 0; return out; }
  const x = list[o], y = list[o + 1], z = list[o + 2]; out[3] = 1; if (u >= 1) { out[0] = x; out[1] = y; out[2] = z; return out; }
  const way = LOOPS.get(i); if (way) { loop(way, u, out); if (out[0] > now.long - 6) { out[3] = 0; return out; } out[0] = min(out[0], now.long - 4); out[2] = max(-now.half + 4, min(now.half - 4, out[2])); return out; }
  const ax = now.long - 2 - EYE[0], ay = FLOOR + now.wy + list[o + 6] * now.wh - EYE[1], az = list[o + 5] * now.wz, bx = x - EYE[0], by = y - EYE[1], bz = z, p = hypot(ax, az), q = hypot(bx, bz), e = smooth(u);
  const turn = mix(atan2(az, ax), atan2(bz, bx), e), rise = mix(atan2(ay, p), atan2(by, q), e) + (.04 + LIFT * 30 / (30 + q * .1)) * sin(PI * e) ** 2, far = min(p * exp(log(q / p) * e), (now.long - 4 - EYE[0]) / cos(turn), (now.half - 2) / (abs(sin(turn)) + 1e-6)); // 不出墙
  out[0] = EYE[0] + cos(turn) * far; out[1] = EYE[1] + tan(rise) * far; out[2] = sin(turn) * far; return out;
}
const f = (v) => (Number.isInteger(v) ? v + '.' : String(v));
// room：长、半宽、窗高；win：窗半宽、半高、第几秒。seat：x、y、z、朝向；fly：几时起飞、飞几秒、从窗的哪里出来
export const FLIGHT = `uniform vec3 uRoom, uWin; attribute vec4 seat, fly;
vec4 flight(){ float u=(uWin.z-fly.x)/fly.y; if(u<=0.) return vec4(0.); if(u>=1.) return vec4(seat.xyz,1.);
  vec3 eye=vec3(${EYE.map(f).join(',')}), a=vec3(uRoom.x-2.,${f(FLOOR)}+uRoom.z+fly.w*uWin.y,fly.z*uWin.x)-eye, b=seat.xyz-eye; float p=length(a.xz), q=length(b.xz), e=u*u*(3.-2.*u), s=sin(3.14159265*e);
  float turn=mix(atan(a.z,a.x),atan(b.z,b.x),e), rise=mix(atan(a.y,p),atan(b.y,q),e)+(.04+${f(LIFT)}*30./(30.+q*.1))*s*s, far=min(min(p*exp(log(q/p)*e),(uRoom.x-4.-eye.x)/cos(turn)),(uRoom.y-2.)/(abs(sin(turn))+1e-6));
  return vec4(eye.x+cos(turn)*far,eye.y+tan(rise)*far,sin(turn)*far,1.); }`;
export const DISH_GLSL = `float dish(vec2 p){ float d=max(0.,min(${f(DISH[2])},length(p))-${f(DISH[1])}); return ${f(FLOOR)}+${DISH[0]}*d*d; }`;

// ---- 花（《观众生品》）：从天女手里撒出来，顺着气流飘。kind 0 飘到地上、1 碰到菩萨滑下去、2 粘在大弟子衣上 ----
export const ROUND = 22;                          // 几秒一轮：飘的、滑的，落地以后慢慢隐去，再从手里出来；粘住的不再动
// 滑下去时离身子的中心多远（照天衣的轮廓：肩、腰、裙边），高度从脚底算
export const outline = (y) => (y > 1.1 ? mix(.19, .25, clamp((y - 1.1) / .25)) : mix(.40, .19, smooth(y / 1.1)));
