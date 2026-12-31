// 静山寺 · 忉利天天人的动作（#785）：只算数，不碰 three。骨架、走路、合掌借比丘的（bhikkhu-motion.js、bhikkhu-acts.js），天人的更慢、更少。
// 依据见 docs/sutra/figures/trayastrimsa-devas.md 第 2 节：右绕礼敬、持花供养、游园、取乐器弹奏。秒数、幅度都是设计。天人不喘气、不眨眼。
// 单位是模型的米（身高约 1.75）；放进场景再整个放大。
import { ANKLE, ease, grounded, mul, route, rx, ry, rz, turnPose, walkPose, wholeSteps, createRig, BONES } from './bhikkhu-motion.js';
import { I3, blend, grip, joined, palms, place, put } from './bhikkhu-acts.js';

const { abs, sin, cos, PI, hypot, atan2, min, max } = Math, mix = (a, b, t) => a + (b - a) * t;
export const PACE = .36;                         // 走多快（模型的米每秒；放大 3.75 倍后约 1.35 米每秒）
export const STRIDE = .30;                       // 一步多长
const calm = (at, yaw, t) => { const p = turnPose({ x: at.x, y: at.y ?? 0, z: at.z }, yaw, yaw, 0, { bowed: .20, t: 0 }), w = sin(t * .42); return { ...p, sway: .010 * w, pelvis: [0, 0, .012 * w], spine: mul(rx(.02), rz(-.008 * w)), swing: [.03 * sin(t * .5), .02 * sin(t * .37 + 1)] }; };
const bow = (p, k) => ({ ...p, pelvis: [(p.pelvis?.[0] ?? 0) + .16 * k, p.pelvis?.[1] ?? 0, p.pelvis?.[2] ?? 0], fore: (p.fore ?? 0) - .05 * k, spine: mul(p.spine, rx(.13 * k)), chest: mul(p.chest, rx(.13 * k)), head: mul(p.head, rx(.12 * k)) });
const lean = (k) => .42 * k;                      // 欠身时胸口一共转了多少：手跟着胸口走
const carried = (goal, k) => { const a = lean(k), y = goal[1] - .96, z = goal[2]; return [goal[0], .96 + y * cos(a) - z * sin(a), z * cos(a) + y * sin(a) - .05 * k]; };
const both = (p, make) => ({ ...p, armL: make(1), armR: make(-1) });
const press = (p, k = 0) => both({ ...p, spread: .12 }, (m) => { const o = palms(m, 0); return { ...o, goal: carried(o.goal, k), hand: mul(rx(lean(k)), o.hand), fing: rz(-m * .13), tip: rz(-m * .10) }; });

// 捧花盘：两手托着盘，在胸前；up：举到眉间
export const TRAY = [0, 1.105, .345];
export function trayPose(p, up = 0, k = 0) {
  const y = TRAY[1] + .20 * up, z = TRAY[2] + .015 * up;
  const o = both(p, (m) => { const hand = mul(rx(lean(k)), ry(-m * .35), rx(-PI / 2 - .12), ry(m * PI / 2 * .92)); return { goal: carried([m * .118, y - .030, z - .075], k), hand, pole: [m * .8, -.7, -.15], fing: rz(-m * .22), tip: rz(-m * .30), thumb: I3 }; });
  return { ...o, hold: put(rx(lean(k) * .8), carried([0, y, z], k)) };
}
// 弹琵琶：横抱在身前，颈往左上斜，面板朝外；左手按着颈，右手一下一下慢慢拨【乐器：经只有「諸音樂樹……或彈或擊」，挑琵琶、怎么抱是设计】
const HOLD = mul(rx(-.10), rz(-.98)), AT = [-.035, 1.115, .262], on = ([x, y, z]) => [0, 1, 2].map((r) => HOLD[r * 3] * x + HOLD[r * 3 + 1] * y + HOLD[r * 3 + 2] * z + AT[r]); // 琴上的一点 → 人的坐标
export function lutePose(p, t) {
  const beat = 3.2, n = Math.floor(t / beat), u = t / beat - n, pull = ease(.05, .20, u) * (1 - ease(.34, .70, u)), fret = (k) => [.31, .35, .27, .33, .29, .36][((k % 6) + 6) % 6], f = mix(fret(n), fret(n + 1), ease(.72, 1, u));
  const right = { goal: on([-.088 + .020 * pull, -.070 - .055 * pull, .075]), hand: mul(ry(.45 + .10 * pull), rz(-1.02 - .10 * pull), rx(PI + .12), ry(-PI / 2 * .9)), pole: [-.9, -.35, -.1], fing: rz(.34 + .22 * pull), tip: rz(.44 + .20 * pull), thumb: rz(.12) };
  const left = { goal: on([.055, f, -.055]), hand: mul(ry(-.35), rz(.50), rx(PI), ry(PI * .5)), pole: [.8, -.7, -.1], fing: rz(-.72), tip: rz(-.95), thumb: rz(-.18) };
  return { ...p, armL: left, armR: right, head: mul(p.head, ry(.16), rx(.06)), hold: put(HOLD, AT) };
}
// 缓步：左手在腰前拈着披帛，右手轻轻垂着、随步子动一点
const ease_ = (p, t) => ({ ...p, armL: { goal: [.085, 1.02 + .006 * sin(t * .5), .235], hand: mul(ry(-.75), rx(-1.35), ry(.55)), pole: [.8, -.6, -.35], fing: rz(-.30), tip: rz(-.45), thumb: rz(-.12) }, armR: { goal: [-.262, .93, .085 + .035 * (p.pelvis?.[1] ?? 0) / .07], hand: mul(rx(-.28), rz(-.10)), pole: [-.6, -.3, -.8], fing: rz(.18), tip: rz(.28), thumb: rz(.06) } });

// ---- 一轮一轮：每一段 [几秒, (t, 共几秒) => pose]，头尾接得上 ----
const chain = (parts) => { const whole = parts.reduce((n, [s]) => n + s, 0); return { whole, at: (t) => { t = ((t % whole) + whole) % whole; for (const [s, f] of parts) { if (t < s) return f(t, s); t -= s; } const [s, f] = parts.at(-1); return f(s, s); } }; };
const near = (a, b) => a + atan2(sin(b - a), cos(b - a));
// 裙长及地：脚跟少提、脚少抬，鞋才留在裙里（比丘的步子收成几成）
const glide = (f, y) => { const { pitch, yaw, world: w } = f, pz = pitch > 0 ? .128 : -.040, c = cos(pitch), s = sin(pitch), az = ANKLE * s - pz * c + pz, ay = ANKLE * c + pz * s, q = { x: w[0] - sin(yaw) * az, y, z: w[2] - cos(yaw) * az, yaw }; return grounded(q, pitch * .35, (w[1] - ay - y) * .4); };
const walk = (r, pace = PACE) => { const step = wholeSteps(r.length, STRIDE); return [(r.length + step * .8) / pace, (t) => { const p = walkPose(r.at, t * pace, r.length, { step, bowed: .20, swing: .5, t: 0 }); return { ...p, footL: glide(p.footL, p.y), footR: glide(p.footR, p.y) }; }]; };
const turning = (at, a, b, s) => [s, (t) => turnPose({ x: at.x, y: at.y ?? 0, z: at.z }, a, near(a, b), t / s, { bowed: .20, t: 0 })];
const then = ([s, f], g) => [s, (t, n) => g(f(t, n), t, n)];

// 右绕（右肩朝着中心，从上往下看是顺时针）：n 段弧，每段走完转身朝中心合掌欠身，再接着绕
export function circling({ x, z, r, from = 0, stops = 3, height = () => 0 }) {
  const parts = [], arc = PI * 2 / stops, long = arc * r;
  for (let i = 0; i < stops; i++) {
    const a0 = from + i * arc, at = (d) => { const a = a0 + d / r, px = x + sin(a) * r, pz = z - cos(a) * r; return { x: px, z: pz, y: height(px, pz), yaw: atan2(cos(a), sin(a)) }; }, end = at(long), face = atan2(x - end.x, z - end.z), next = end.yaw;
    parts.push(then(walk({ length: long, at }), (p) => press(p)), then(turning(end, end.yaw, face, 4.5), (p) => press(p)),
      [13, (t, s) => { const k = ease(2, 5.5, t) * (1 - ease(7.5, 11, t)); return press(bow(calm(end, near(end.yaw, face), 0), k), k); }], then(turning(end, near(end.yaw, face), next, 4.5), (p) => press(p)));
  }
  return chain(parts);
}
// 持花供养：站着，花盘慢慢举到眉间、欠身、放回胸前
export function offering(at, yaw) { const s = 26; return chain([[s, (t) => { const up = ease(3, 8, t) * (1 - ease(15, 21, t)), k = ease(8, 11.5, t) * (1 - ease(12.5, 16, t)) * .7, w = 2 * PI / s; return trayPose(bow(calm(at, yaw, t * w / .42), k), up, k); }]]); }
// 游园：一条路慢慢走过去，停下看一看，转身走回来
export function strolling(points, { height = () => 0, rest = 9 } = {}) {
  const go = route(points, { round: .5, height }), home = route([...points].reverse(), { round: .5, height }), a = go.at(go.length), b = home.at(home.length), look = (at, yaw) => [rest, (t, s) => { const k = sin(PI * t / s) ** 2, p = calm(at, yaw, 0); return ease_({ ...p, head: mul(ry(.30 * k), p.head), neck: mul(ry(.16 * k), p.neck) }, 0); }];
  const soft = (part) => then(part, (p) => ease_(p, 0)); return chain([soft(walk(go)), look(a, a.yaw), soft(turning(a, a.yaw, home.at(0).yaw, 6)), soft(walk(home)), look(b, near(home.at(0).yaw, b.yaw)), soft(turning(b, b.yaw, go.at(0).yaw, 6))]);
}
export function playing(at, yaw) { const s = 38.4; return chain([[s, (t) => lutePose(calm(at, yaw, t * 2 * PI / s / .42), t)]]); }

// ---- 天子、听法的天众、龙宫（第二批） ----
// 说话的一手：右手在胸前慢慢抬、放；左手在腰前。k 0 垂着 1 抬起
const telling = (p, k) => { const o = ease_(p, 0), up = { goal: [-.150, 1.150 + .035 * k, .300 + .02 * k], hand: mul(ry(.40), rz(.20), rx(PI + .55 - .25 * k), ry(.5)), pole: [-.8, -.7, -.2], fing: rz(.20), tip: rz(.35), thumb: rz(.30) }; return { ...o, armR: blend(o.armR, up, k) }; };
// 两位相对论法：「於中唯論微妙細密善語深義」（起世6）。一位说（右手抬起），另一位合掌听、微微点头；半轮以后换过来。second：第二位
export function discoursing(at, yaw, second = false) {
  const s = 48, h = s / 2; return chain([[s, (t0) => { const t = second ? (t0 + h) % s : t0, w = 2 * PI / s, p = calm(at, yaw, t0 * w * 3 / .42), say = ease(1.5, 4.5, t) * (1 - ease(h - 5, h - 2, t)), beat = say * (.5 + .5 * sin(t * 2 * PI / 6 - 1.2)), hear = ease(h - 1, h + 2.5, t) * (1 - ease(s - 3.5, s, t)), nod = hear * (sin(PI * ease(h + 8, h + 12, t)) + sin(PI * ease(h + 16, h + 20, t))) * .5;
    const a = telling(p, say), q = press(bow(p, nod * .35), nod * .35), arm = (n) => blend(a[n], q[n], hear); return { ...a, spine: mul(p.spine, rx(.13 * .35 * nod)), chest: mul(p.chest, rx(.13 * .35 * nod)), pelvis: bow(p, nod * .35).pelvis, head: mul(p.head, rx(.05 * say + .16 * nod), ry(.06 * beat)), armL: arm('armL'), armR: { ...arm('armR'), goal: arm('armR').goal.map((v, i) => v + [0, .02, .015][i] * beat) }, spread: .03 + .09 * hear }; }]]);
}
// 立着合掌听法，隔一会儿慢慢欠身：「以清淨心合掌聽受」一类的立姿；秒数是设计
export function listening(at, yaw, { whole = 34 } = {}) { return chain([[whole, (t) => { const k = ease(8, 12, t) * (1 - ease(15, 20, t)) * .75; return press(bow(calm(at, yaw, t * 2 * PI / whole / .42), k), k); }]]); }
// 坐在花座上听：两腿垂下，合掌；一轮里放下手、按在膝上一会儿。SEAT 是花座多高（deva-props.js 的 LOTUS）
const SIT = .43, LAP = .50, both_ = (m, k) => ({ goal: [m * .125, LAP + .125, .235], hand: mul(ry(m * .12), rx(-1.42), ry(-m * 1.30)), pole: [m * .9, -.2, -.5], fing: rz(-m * .12), tip: rz(-m * .22), thumb: rz(-m * .05), k });
export function seated(at, yaw, { whole = 46 } = {}) {
  const foot = (m) => { const x = m * .105, z = .385; return grounded({ x: at.x + cos(yaw) * x + sin(yaw) * z, y: at.y ?? 0, z: at.z - sin(yaw) * x + cos(yaw) * z, yaw: yaw + m * .10 }, 0); }, L = foot(1), R = foot(-1);
  return chain([[whole, (t) => { const w = sin(t * 2 * PI / whole), join = 1 - ease(20, 24, t) * (1 - ease(whole - 7, whole - 3, t)), nod = sin(PI * ease(8, 15, t)) * .8, down = .955 - SIT - .095, hands = (m) => { const o = palms(m, 0), q = { ...o, goal: [o.goal[0], o.goal[1] - down, o.goal[2] - .005 + .05 * nod], fing: rz(-m * .13), tip: rz(-m * .10) }; return blend(both_(m), q, join); };
    return { x: at.x, y: at.y ?? 0, z: at.z, yaw, sway: .004 * w, drop: down, fore: 0, pelvis: [-.02, 0, .006 * w], spine: rx(.03 + .06 * nod), chest: rx(.02 + .07 * nod), neck: rx(.08 + .06 * nod), head: rx(.10 + .10 * nod), armL: hands(1), armR: hands(-1), footL: L, footR: R, swing: [.02 * w, 0], cloth: .97, fall: 1, seated: true, spread: .16, hold: put(I3, [0, 0, -.02]) }; }]]);
}
// 右手提着珠璎珞、左手在腰前，立着一心看着座、眼不眨：「各以右手執珠瓔珞，一心視佛，目未曾眴，禮佛而立」（海龙王经3）。隔一会儿把珠璎捧高一点、欠身
export function pearls(at, yaw, { whole = 36 } = {}) {
  return chain([[whole, (t) => { const up = ease(6, 11, t) * (1 - ease(20, 26, t)), k = ease(11, 14, t) * (1 - ease(16, 20, t)) * .5, p = bow(calm(at, yaw, t * 2 * PI / whole / .42), k), o = ease_(p, 0), point = carried([-.135, 1.115 + .16 * up, .315 + .03 * up], k), w = .035 * sin(t * 2 * PI / whole * 7 + 1);
    return { ...o, armR: { ...grip(-1, point, [.12, .25, 1], [-.35, -1, -.15], .9), pole: [-.75, -.7, -.2] }, hold: put(mul(rx(w), rz(w * .6)), [point[0], point[1] - .012, point[2] + .01]) }; }]]);
}
// 两手捧着食器或澡瓶走过去，到座前欠身奉上，再走回来：「手自斟酌」「飲食畢訖，行澡水竟」（海龙王经3）
const serve = (p, up = 0, k = 0) => { const o = trayPose(p, up, k); o.hold = put(rx(lean(k) * .35), [o.hold[3], o.hold[7] - .016, o.hold[11]]); return o; };
export function serving(points, face, { height = () => 0 } = {}) {
  const go = route(points, { round: .4, height }), home = route([...points].reverse(), { round: .4, height }), a = go.at(go.length), b = home.at(home.length), y0 = near(a.yaw, face), y1 = near(y0, home.at(0).yaw), soft = (part) => then(part, (p) => serve(p));
  return chain([soft(walk(go)), soft(turning(a, a.yaw, y0, 4)), [14, (t) => { const k = ease(1.5, 5, t) * (1 - ease(8.5, 12.5, t)); return serve(bow(calm(a, y0, 0), k * .8), .35 * k, k * .8); }], soft(turning(a, y0, y1, 4)), soft(walk(home)), [7, () => serve(calm(b, near(y1, b.yaw), 0))], soft(turning(b, near(y1, b.yaw), near(near(y1, b.yaw), go.at(0).yaw), 5))]);
}

// ---- 骨架：垂下来的披帛挂在前臂上那一点，不挂在肘上 ----
const SWEEP = .012;                              // 裙边比地面还低一点点，着色器把它摊在地上：扫着地走
export function devaRig({ joints, bind, hang, hem }) {
  const rig = createRig(joints, bind), at = BONES.reduce((o, n, i) => ({ ...o, [n]: i * 12 }), {});
  const mine = { ...rig, wide: 0, solve(p, out, base = 0) {
    rig.solve(p, out, base);
    for (const [s, m] of [['L', 1], ['R', -1]]) { const d = base + at['drape' + s], q = mul(ry(p.yaw), rx(p.swing?.[0] ?? 0), rz((p.swing?.[1] ?? 0) + m * (p.spread ?? .03))); for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) out[d + r * 4 + k] = q[r * 3 + k]; } // 两尾往外让开裙
    for (const s of ['L', 'R']) { const f = base + at['fore' + s], d = base + at['drape' + s], h = hang[s]; for (let r = 0; r < 3; r++) { const o = f + r * 4, q = d + r * 4; out[q + 3] = out[o] * h[0] + out[o + 1] * h[1] + out[o + 2] * h[2] + out[o + 3] - out[q] * h[0] - out[q + 1] * h[1] - out[q + 2] * h[2]; } }
    // 裙的下半截：下摆一直是平的，左右跟着自己那只脚，前后撑到把两只脚都罩住
    const { P, J, B } = rig, low = hem ?? 0, c = cos(p.yaw), n = sin(p.yaw), local = (v) => [v[0] * c - v[2] * n, v[1], v[0] * n + v[2] * c], fl = local(P[B.footL]), fr = local(P[B.footR]), midZ = (fl[2] + fr[2]) / 2, rest = (J[B.footL][2] + J[B.footR][2]) / 2, sz = 1.24 + abs(fl[2] - fr[2]) / .32, out_ = (f) => 1.32 + .75 * abs(sin(p[f].yaw - p.yaw));
    for (const s of ['L', 'R']) {
      const sx = out_('foot' + s), w = B['skirtL' + s], f = B['foot' + s], j = J[w], q = local(P[w]), foot = s === 'L' ? fl : fr, h = j[1] - J[f][1], ky = (P[w][1] - p.y + SWEEP) / (j[1] - low), kx = -((foot[0] - q[0]) - (J[f][0] - j[0])) / h, kz = -((midZ - q[2]) - (rest - j[2]) * sz) / h, o = base + w * 12;
      const m = [sx * c, kx * c + kz * n, sz * n, 0, ky, 0, -sx * n, -kx * n + kz * c, sz * c];
      for (let r = 0; r < 3; r++) { for (let k = 0; k < 3; k++) out[o + r * 4 + k] = m[r * 3 + k]; out[o + r * 4 + 3] = P[w][r] - m[r * 3] * j[0] - m[r * 3 + 1] * j[1] - m[r * 3 + 2] * j[2]; }
    }
    mine.wide = sz - 1.24; return out;
  } };
  return mine;
}
// ---- 飘 ----  披帛、冠缯、垂条的顶点怎么动，和 deva.js 着色器里的 flow、hem 是同一条式子，要一起改。
// amount：0 挂着的地方，1 末端。越到末端越慢半拍（LAG），走动、转身时末端再拖在后面（trail：身子前一会儿在哪里，减现在）
export const LAG = 1.7, TRAIL = .9;
export const flow = (t, y, amount, seed, trail = [0, 0]) => { const a = amount * amount, s = t - LAG * a; return [a * (.060 * sin(s * .62 + y * 3.1 + seed) + .024 * sin(s * 1.17 + y * 6.3 + seed * 1.7)) + trail[0] * a * amount, a * (.055 * sin(s * .53 + y * 2.7 + seed * 2.3 + 1) + .022 * sin(s * 1.31 + y * 5.2 + seed)) + trail[1] * a * amount]; };
export const trailing = (loop, t) => { const a = loop.at(t), b = loop.at(t - TRAIL), k = .45, x = (b.x - a.x) * k, z = (b.z - a.z) * k, w = min(1, .16 / (hypot(x, z) || 1)); return [x * w, z * w]; };
export const front = (y, wide) => (.030 + .115 * max(0, wide)) * min(1, max(0, (1.05 - y) / .8)); // 垂条、裙上的珠串：步子越大越往身前让，不切进裙里
export { place, hypot, min, max, joined, blend };
