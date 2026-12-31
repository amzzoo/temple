// 静山寺 · 成年比丘做的事（#785）：扫地、坐着洗足。走路、转身在 bhikkhu-motion.js。只算数，不碰 three。
// 次序和器物照经律（docs/sutra/figures/scene-people.md 第 4 节）：洗足「右手持瓶倒水、左手搓脚」，拭足先左后右（《行事钞》引律）；扫地「應順風掃」（四分律 49）。秒数、弯多少是设计。
// 每个动作回传姿势，手里的东西放在 pose.hold：{ 名字: 3×4 }（自己的方向里，脚下是原点；放进世界由 place 做）。
import { rx, ry, rz, mul, slerp, ease, grounded, ANKLE, SIDE } from './bhikkhu-motion.js';
const { sin, cos, PI, hypot, max, min, floor } = Math, mix = (a, b, t) => a + (b - a) * t, lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), app = (m, v) => [0, 3, 6].map((r) => m[r] * v[0] + m[r + 1] * v[1] + m[r + 2] * v[2]);
export const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const put = (m, p) => [m[0], m[1], m[2], p[0], m[3], m[4], m[5], p[1], m[6], m[7], m[8], p[2]];       // 3×3 和位置 → 3×4
export const upright = (axis, face = [0, 0, 1]) => { const y = unit(axis), x = unit(cross(y, face)), z = cross(x, y); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; }; // y 沿着 axis，z 尽量朝 face
// 把自己方向里的 3×4 放进世界
export function place(p, m) { const t = ry(p.yaw), r = mul(t, [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]), v = app(t, [m[3], m[7], m[11]]); return put(r, [v[0] + p.x, v[1] + p.y, v[2] + p.z]); }

// 手：m 左 1 右 -1。fist：四指合起来握住；grip：握着 point 那里的一根棍，thumb 是拇指那头朝哪边，elbow 是手肘在哪边
export const fist = (m, k = 1) => ({ fing: rz(-m * 1.22 * k), tip: rz(-m * 1.45 * k), thumb: mul(rz(-m * .55 * k), rx(.35 * k)) });
export function grip(m, point, thumb, elbow, k = 1) {
  const z = unit(thumb), y = unit(add(elbow, z, -dot(elbow, z))), x = cross(y, z), hand = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
  return { goal: add(point, app(hand, [-m * .026, -.086, .004]), -1), hand, ...fist(m, k) };
}
export const blend = (a, b, k) => (k <= 0 ? a : k >= 1 ? b : { goal: lerp(a.goal, b.goal, k), hand: slerp(a.hand, b.hand, k), pole: lerp(a.pole ?? [0, -.6, -.6], b.pole ?? [0, -.6, -.6], k), fing: slerp(a.fing ?? I3, b.fing ?? I3, k), tip: slerp(a.tip ?? I3, b.tip ?? I3, k), thumb: slerp(a.thumb ?? I3, b.thumb ?? I3, k) });
const loose = (m) => ({ fing: rz(-m * .16), tip: rz(-m * .30), thumb: rz(-m * .08) });

// 扫地：走着的姿势（步子小）加上上身和扫帚。turn：扫了几下（一下 = 扫过去再收回来）；work：0 提着帚，1 在扫
// span：帚从哪边扫到哪边（右负左正，米）；阶上只往低的那一边扫
export function sweepPose(p, turn, work = 1, span = [-.40, .40]) {
  const c = turn - floor(turn), go = ease(0, .5, c), back = ease(.52, 1, c), x = mix(span[0], span[1], go - back), up = c > .5 ? .06 * sin(PI * (c - .5) * 2) : 0, k = ease(0, 1, work);
  const tip = lerp([-.34, .26, .46], [x - .11, .015 + up, .78 - .40 * x * x], k), top = lerp([-.235, 1.12, .02], [.05 + .18 * x, 1.05, .20], k), axis = unit(add(top, tip, -1)), at = (d) => add(tip, axis, d);
  const lean = mix(0, 1, k), twist = -x * k; // 往左扫，肩跟着转
  const right = grip(-1, at(mix(.80, .96, k)), axis, [-.25, .35, -1]), left = blend({ goal: [.225, .865, .03], hand: mul(rx(-.10), rz(.05)), pole: [.5, -.3, -.8], ...loose(1) }, grip(1, at(1.27), axis, [.55, .1, -1]), k);
  right.pole = [-.7, -.5, -.6]; left.pole ??= [.8, -.45, -.5];
  return { ...p, fore: (p.fore ?? 0) - .06 * lean, drop: (p.drop ?? 0) + .055 * lean, pelvis: [(p.pelvis?.[0] ?? 0) + .20 * lean, (p.pelvis?.[1] ?? 0) * (1 - .5 * lean) - .10 * twist, p.pelvis?.[2] ?? 0], spine: mul(p.spine ?? I3, ry(-.20 * twist), rx(.21 * lean)), chest: mul(p.chest ?? I3, ry(-.42 * twist), rx(.24 * lean)), neck: mul(ry(.12 * twist), rx(.10)), head: mul(ry(.12 * twist), rx(.12 + .06 * lean)), armR: right, armL: left, hold: { broom: put(upright(axis), tip) } };
}

// 坐在小凳上洗足。t：坐下以后第几秒；sit：坐下多少（0 站 1 坐）。凳子在身后，洗的那只脚伸到前面的石上
export const SEAT = Object.freeze({ back: -.40, height: .30, stone: .25, step: .165, ewer: [-.36, 0, .04], towel: [.208, .198, -.40] }); // 凳、石、水瓶、巾摆在哪里（自己的方向里）
export const WASH = 84; // 坐着洗好要几秒
export function washPose(at, sit, t, breath = 0) {
  const s = ease(0, 1, sit), b = (a, z, d = 1.4) => ease(a, a + d, t) * (1 - ease(z - d, z, t)); // a 到 z 这一段
  const pick = 5, L0 = 7, L1 = 25, R1 = 43, down = 46, wipe = 48, W1 = 58, W2 = 68, end = 72;
  const ext = [max(b(L0 - 1, L1, 1.6), b(wipe + 1, W1, 1.4)), max(b(L1, R1, 1.6), b(W1, W2, 1.4))]; // 左、右脚伸出去多少
  const foot = (f) => { const m = f ? -1 : 1, e = ext[f], move = sin(PI * e); return grounded({ x: 0, z: 0, y: 0, yaw: 0 }, 0, 0) && { world: [at.x, at.y, at.z].map((v, i) => v + app(ry(at.yaw), [m * mix(SIDE + .025 * s, .055, e), ANKLE + e * SEAT.step + move * .05, mix(0, SEAT.stone - .02, e)])[i]), yaw: at.yaw + m * mix(.09, .03, e), pitch: -.10 * e }; };
  const pour = b(L0, R1, 1.2), hold = b(pick, down, 1.2), rub = max(pour, b(wipe + 1.6, W2, 1)), side = ease(L1 - .5, L1 + 1.2, t) * (1 - ease(R1 - .5, R1 + 1.2, t)) + ease(W1 - .5, W1 + 1, t) * (1 - ease(W2, W2 + 1.2, t)); // side：0 洗左脚 1 洗右脚
  const cloth = b(wipe - .6, W2 + 2, .8), stoop = b(pick - 2.6, W2 + 1.6, 2.4) * s, fx = mix(.055, -.055, side), rise = sin(PI * s) * .55;
  const stroke = sin(t * (cloth > .5 ? 3.0 : 3.9)), foothold = [fx + .035 * cos(t * 1.95) + .02, .122 + SEAT.step + .012 * stroke, SEAT.stone + .035 + .055 * stroke];
  // 手：平常放在膝上
  const knee = (m) => ({ goal: lerp([m * .225, .865, .03], [m * .155, .555, -.125], s), hand: mul(ry(m * .15), rx(mix(-.10, -1.32, s)), ry(-m * mix(0, 1.25, s))), pole: [m * .8, -.3, -.6], ...loose(m) });
  const flat = (m, p) => ({ goal: add(p, [m * .035, .095, -.075]), hand: mul(rx(-.75), ry(-m * 1.25), rz(-m * .12)), pole: [m * .9, .1, -.5], fing: rz(-m * .45), tip: rz(-m * .55), thumb: rz(-m * .2) });
  // 水瓶：在地上 → 提起来 → 斜着倒
  const rest = SEAT.ewer, over = [fx - .115, (.34 + SEAT.step) + .008 * sin(t * 1.3), SEAT.stone - .01], lift = ease(pick, pick + 2, t) * (1 - ease(down - 2, down, t)), up = [rest[0], .46, .14], pos = lift < .5 ? lerp(rest, up, ease(0, 1, lift * 2)) : lerp(up, over, ease(0, 1, lift * 2 - 1)), tilt = pour * lift;
  const jar = mul(ry(-.15), rz(-1.18 * tilt * 1)), ewer = put(jar, pos), handle = add(pos, app(jar, [-.012, .235, 0])), rightJar = grip(-1, handle, app(jar, [0, 1, 0]), [-.55, .55, -.75], .82); rightJar.pole = [-.9, .1, -.4];
  const take = b(pick - 1.3, down + 1.2, 1.3), reachL = max(b(L0 - .4, R1 + .3, 1.2), cloth), right = blend(blend(knee(-1), rightJar, take), flat(-1, add(foothold, [-.06, .01, .02])), b(wipe + .6, W2 + .4, 1) * .999), left = blend(knee(1), flat(1, foothold), reachL * rub ** .5);
  const palm = left.goal, held = ease(0, 1, cloth), towel = put(mul(ry(.3 * held), rx(.25 * stroke * held), rz(-PI / 2 * (1 - held))), lerp(SEAT.towel, add(foothold, [0, .012, -.01]), held)); // 不用的时候搭在凳沿上垂下来
  const spout = add(pos, app(jar, [.105, .205, 0])), flow = ease(.80, .97, pour) * ease(.8, 1, lift), foothill = [fx, .10 + SEAT.step, SEAT.stone + .04], fall = add(foothill, spout, -1); void palm;
  return { ...at, y: at.y, sway: 0, drop: mix(.016, .93 - SEAT.height - .105, s), fore: mix(0, SEAT.back + .015, s), pelvis: [rise * .6 + .16 * stoop, 0, 0], spine: mul(rx(.03 + .05 * s + rise * .4 + .44 * stoop), ry(-.05 * (side * 2 - 1) * stoop)), chest: rx(.03 + .06 * s + .36 * stoop + .006 * sin(breath * 1.6)), neck: rx(.12 + .02 * stoop), head: rx(.16 - .06 * stoop), armR: s < .02 ? knee(-1) : right, armL: left, footL: foot(0), footR: foot(1), swing: [0, 0], cloth: mix(.82, .92, s),
    hold: { ewer, towel, stream: put(flow > .01 ? mul(upright(fall, [1, 0, 0]), [flow, 0, 0, 0, hypot(...fall), 0, 0, 0, flow]) : [0, 0, 0, 0, 0, 0, 0, 0, 0], spout) } };
}

// ---- 合掌、供花、礼塔（桑奇） ----
// 两手合起来：up 0 在胸前，1 举到眉前；wide 两掌分开多少（捧着东西）
export const palms = (m, up = 0, wide = 0) => ({ goal: [m * (.017 + wide), 1.155 + .17 * up, .265 + .03 * up], hand: mul(ry(-m * wide * 3), rx(PI + .22 - .10 * up)), pole: [m * .75, -.6, -.25] });
export const hang = (m) => ({ goal: [m * .225, .865, .03], hand: mul(rx(-.10), rz(m * .05)), pole: [m * .5, -.3, -.8], ...loose(m) });
// 走着、站着的姿势，两手换成合掌
export const joined = (p, k = 1, up = 0, rest = null) => { const o = { ...p }; for (const [s, m] of [['L', 1], ['R', -1]]) if (k > 0) o['arm' + s] = blend(rest?.[s] ?? hang(m), palms(m, up), ease(0, 1, k)); o.drape = ease(0, 1, k); return o; };
// 唐式比丘的合掌：掌心、指头都贴拢
const snug = (m) => { const o = palms(m); return { ...o, goal: [m * .010, 1.150, .262], hand: mul(rz(m * .015), o.hand), fing: rz(-m * .01), tip: I3, thumb: rz(m * .25) }; };
export const clasped = (p, k = 1) => ({ ...p, armL: blend(hang(1), snug(1), ease(0, 1, k)), armR: blend(hang(-1), snug(-1), ease(0, 1, k)) });
// 问讯：合着掌躬身，k 躬多少
export const greet = (p, k) => ({ ...p, fore: (p.fore ?? 0) - .07 * k, pelvis: [(p.pelvis?.[0] ?? 0) + .24 * k, p.pelvis?.[1] ?? 0, p.pelvis?.[2] ?? 0], spine: mul(p.spine ?? I3, rx(.20 * k)), chest: mul(p.chest ?? I3, rx(.16 * k)), neck: mul(p.neck ?? I3, rx(.10 * k)) });
// 叉手当胸：左手轻握，右手覆在外面，两肘平垂；k 0 垂手 1 叉手
const across = (m) => [0, m, 0, 0, 0, 1, m, 0, 0]; // 指头横着朝另一边、手心朝胸、拇指朝上
const crossed = (m) => (m > 0 ? { goal: [.088, 1.120, .235], hand: mul(rz(-.10), ry(.12), across(1)), pole: [.8, -.55, -.2], ...fist(1, .80) } : { goal: [-.082, 1.121, .290], hand: mul(rx(-.35), rz(.08), ry(-.20), across(-1)), pole: [-.8, -.55, -.2], fing: rz(.45), tip: rz(.85), thumb: mul(rz(.25), rx(.15)) });
export const folded = (p, k = 1) => ({ ...p, armL: blend(hang(1), crossed(1), ease(0, 1, k)), armR: blend(hang(-1), crossed(-1), ease(0, 1, k)) });
// 礼塔：站着合掌 → 跪下 → 两手两肘额头着地 → 起来。「五体投地」（寄归传 4「叩頭三禮」）。t 秒，一拜 BOW 秒；up 是照地面抬起多少的高低
export const BOW = 13; const HIP = [.945, -.040, .005, -.005];
export function bowPose(at, t) {
  const part = (a, b, c, d) => ease(a, b, t) * (1 - ease(c, d, t)), k = part(.6, 3.4, 9.4, 12.2), low = part(3.5, 5.6, 7.6, 9.4), half = sin(PI * k), touch = part(3.8, 5.5, 7.6, 9.1);
  const near = (m) => { const o = palms(m, .1 * k); o.goal = add(o.goal, [0, -.43 * k - .17 * low, .45 * k + .03 * low]); return o; }; // 合着的掌跟着胸口走
  const q = (m) => blend(near(m), { goal: [m * .245, .026, .935], hand: mul(ry(-m * .22), rx(-1.60), ry(-m * 1.52)), pole: [m, -.55, -.36], fing: rz(m * .02), tip: I3, thumb: I3 }, touch);
  const lift = k * 1.32, foot = (m) => { const c = cos(at.yaw), s = sin(at.yaw); return grounded({ x: at.x + c * SIDE * m, y: at.y, z: at.z - s * SIDE * m, yaw: at.yaw + m * .06 * (1 - k) }, lift); };
  // 跪着往下：膝不离地，腰绕着膝坐到脚跟上
  const pitch = .42 * half * (1 - low) + 1.30 * low, a = mix(1.39, .44, low), hipY = .05 + .42 * sin(a), hipZ = .546 - .42 * cos(a), kneel = low > 0 ? 1 : 0, c0 = cos(pitch), s0 = sin(pitch);
  const down = kneel ? HIP[0] - (hipY - (HIP[1] * c0 - HIP[2] * s0)) : 0, fwd = kneel ? hipZ - (HIP[1] * s0 + HIP[2] * c0) - HIP[3] : 0; // HIP：腰的高、大腿根比腰低多少、前多少、腰的前后
  return { ...at, sway: 0, drop: kneel ? down : .016 + .425 * k, fore: kneel ? fwd : .47 * k * k, pelvis: [pitch, 0, 0], spine: rx(.03 + .16 * half + .27 * low), chest: rx(.03 + .10 * half + .22 * low), neck: rx(.10 + .05 * low), head: rx(.14 + .10 * low), armL: q(1), armR: q(-1), footL: foot(1), footR: foot(-1), swing: [1.42 * max(low, .55 * k * k), 0], cloth: mix(.82, .94, k), fall: mix(.62, .12, k), drape: 1 - touch };
}
// 捧着花鬘：hold 0 垂手、1 捧在胸前；up 举到眉前；out 伸出去挂多少。花鬘两头在两手里
// dip：弯下去从矮凳上的篮里拿；wide：两手离中间多远；low、reach：弯下去手到多高、多远
export function offerPose(p, hold, up = 0, out = 0, dip = 0, wide = .13, low = .58, reach = .50) {
  const o = { ...p }, y = mix(mix(1.10, 1.40, up) + .19 * out, low, dip), z = mix(mix(.34, .585, out), reach, dip), at = (m) => [m * wide, y - .03 * out, z];
  for (const [s, m] of [['L', 1], ['R', -1]]) { const h = mul(ry(-m * .25), rx(-1.75 - .25 * up), ry(m * 1.15)); o['arm' + s] = blend(hang(m), { goal: add(at(m), app(h, [-m * .02, -.09, 0]), -1), hand: h, pole: [m * .7, -.7, -.2], fing: rz(-m * .35), tip: rz(-m * .5), thumb: rz(-m * .2) }, ease(0, 1, hold)); }
  o.chest = mul(p.chest ?? I3, rx(.16 * out + .42 * dip)); o.spine = mul(p.spine ?? I3, rx(.12 * out + .56 * dip)); o.pelvis = [(p.pelvis?.[0] ?? 0) + .36 * dip, p.pelvis?.[1] ?? 0, p.pelvis?.[2] ?? 0]; o.fore = (p.fore ?? 0) - .10 * dip; o.drop = p.drop + .10 * dip; o.swing = [(p.swing?.[0] ?? 0) - .1 * dip, 0]; o.hold = { garland: put(I3, [0, y + .015, z]) }; return o;
}

// ---- 打水、洗钵（森林道场）----
// 井：人站在井边，横竿在身前 BAR.z、高 BAR.y；绳搭在竿上，桶在井里。两手交替拉绳（thai-forest.md「drew water from the well」；形制、秒数是设计）
export const WELLSIDE = Object.freeze({ z: .95, near: .20, y: 1.60, top: .60, pull: 1.25, strokes: 4 });  // top：桶拉到多高；pull：拉一把几秒；LONG：一把拉多长
// 绳从横竿斜下来，两手都在这一条线上：高的手在 HIGH，低的手在 LOW；一把收进来的绳（LONG）就是桶升的高
const UP = [0, WELLSIDE.y, WELLSIDE.z], LOW = [0, .93, .40], HIGH = lerp(UP, LOW, .57), LONG = hypot(...add(LOW, HIGH, -1));
const lean = (p, k, turnBy = 0) => ({ ...p, pelvis: [(p.pelvis?.[0] ?? 0) + .20 * k, p.pelvis?.[1] ?? 0, p.pelvis?.[2] ?? 0], fore: (p.fore ?? 0) - .05 * k, spine: mul(p.spine ?? I3, ry(turnBy * .5), rx(.18 * k)), chest: mul(p.chest ?? I3, ry(turnBy * .5), rx(.16 * k)) });
const slack = (from, y) => line(from, [from[0], min(y, from[1] - .01), from[2] + .02]); // 收进来的绳从低的手垂下去，越收越长
export const line = (up, end) => { const v = add(end, up, -1); return put(mul(upright(v), [1, 0, 0, 0, hypot(...v), 0, 0, 0, 1]), up); }; // 一根绳从 up 拉到 end
// hither：另一只手去接时，绳把桶带近几米
// n：拉了几把（小数是正在拉的这一把）；往下放就把 n 倒过来。on：手上绳多少
export function pullPose(p, n, on = 1, hither = 0) {
  const k = floor(n), c = n - k, go = ease(.06, .94, c), back = ease(.16, .84, c), open = sin(PI * back); // 一手往下收（go），另一手松开、往上换把（back）；换手的时候两手都握着
  const arm = (s) => { const m = s ? -1 : 1, mine = ((k % 2) + 2) % 2 === s, at = mine ? lerp(HIGH, LOW, go) : add(lerp(LOW, HIGH, back), [m * .08 * open, 0, -.04 * open]); const g = grip(m, add(at, [m * .008, 0, 0]), [0, .81, .59], [m * .35, -.35, -1], mine ? 1 : 1 - .65 * open); g.pole = [m * .8, -.5, -.4]; return blend(hang(m), g, ease(0, 1, on)); };
  const o = lean(p, .85 + .25 * sin(PI * c), .10 * (k % 2 ? -1 : 1) * sin(PI * c)); o.armL = arm(0); o.armR = arm(1); o.head = mul(o.head ?? I3, rx(.12));
  const bucket = WELLSIDE.top - (WELLSIDE.strokes - k - go) * LONG, ring = [0, bucket + .40, WELLSIDE.z - hither];
  o.hold = { bucket: put(I3, [0, bucket, WELLSIDE.z - hither]), rope: line(UP, LOW), tail: line(ring, UP), slack: slack(LOW, max(.02, .62 - (k + go) * LONG)) }; return o;
}
// 提着桶：右手的提梁在 at；swing 桶晃多少。take 0–1：从井上接过来
export const HANDLE = .395, EAR = .235, SIDEWAYS = [-.262, .80, .06];
export function carryPose(p, take = 1, sway = 0) {
  let rope = null, loose_ = null;
  const at = lerp([0, WELLSIDE.top + HANDLE + .10 * ease(0, .4, take), WELLSIDE.z - WELLSIDE.near - .30 * ease(0, .5, take)], SIDEWAYS, ease(.3, 1, take)), o = lean(p, (1 - ease(.35, 1, take)) * 2.2, 0), r = grip(-1, at, [0, 0, 1], [-.1, 1, -.1], .95); r.pole = [-.7, -.2, -.7];
  o.spine = mul(o.spine, rz(.05 * ease(.5, 1, take))); o.armR = r; o.armL = hang(1); if (take < 1) { // 左手把绳送回横竿上，再放下
    const u = ease(0, .45, take), end = lerp([.20, 1.20, .52], [0, 1.0, WELLSIDE.z], ease(.25, .7, take)), up = [0, WELLSIDE.y, WELLSIDE.z], held = grip(1, lerp([.20, 1.20, .52], [.22, 1.12, .56], u), [0, .75, .62], [.35, -.35, -1], 1 - u); held.pole = [.8, -.5, -.4]; o.armL = blend(held, hang(1), ease(.35, 1, take));
    rope = line(up, end); loose_ = slack(end, mix(.02, end[1], ease(0, .45, take)));
  }
  o.hold = { ...(rope && { rope, slack: loose_ }), bucket: put(rx(sway), add(at, app(rx(sway), [0, -HANDLE, 0]))) }; return o;
}
// 倒进缸里：t 秒，一共 POUR 秒；桶从身边提到缸口，右手提梁、左手托底
export const POUR = 7;
export function pourPose(p, t) {
  const k = ease(.2, 1.9, t) * (1 - ease(5.4, POUR - .2, t)), tip = ease(2.0, 3.3, t) * (1 - ease(4.5, 5.4, t)), at = lerp(SIDEWAYS, [-.05, 1.06, .44], k).map((v, i) => v + tip * [0, .04, .06][i]), m = rx(1.62 * tip), o = lean(p, 1.75 * k), r = grip(-1, at, [0, 0, 1], [-.35, .8, -.6], .95); r.pole = [-1, .25, -.2];
  // 右手提着梁，桶绕着梁的两耳翻（EAR 离桶底多高），左手先扶桶的侧面，桶翻起来就滑到后面托着桶底；两手都在桶外
  const ear = add(at, [0, EAR - HANDLE, 0]), low = (v) => add(ear, app(m, add(v, [0, -EAR, 0]))), hand = mul(m, ry(.25), rz(-PI / 2)); o.armR = r;
  const turned = mul(rx(-1.1 + .6 * tip), rz(.12)), wall = { goal: add(low([.143, .17, -.02]), app(turned, [0, -.085, 0]), -1), hand: turned, pole: [.9, -.35, -.4], fing: rz(-.22), tip: rz(-.30), thumb: rz(-.1) }, base = { goal: add(low([.01, -.028, 0]), app(hand, [0, -.085, 0]), -1), hand, pole: [.9, -.45, -.3], fing: rz(-.10), tip: rz(-.12), thumb: rz(-.1) }, u = ease(.10, .60, tip), held = blend(wall, base, u); held.goal = add(held.goal, app(m, [.05, -.05, 0]), sin(PI * u)); o.armL = blend(hang(1), held, k);
  const lip = low([0, .262, .122]), flow = ease(.45, .8, tip) * (1 - ease(4.2, 4.8, t)); o.head = mul(o.head ?? I3, rx(.14 * k));
  o.hold = { bucket: put(m, low([0, 0, 0])), bail: put(I3, add(at, [0, -HANDLE, 0])), stream: put(flow > .02 ? [flow * 1.9, 0, 0, 0, -(lip[1] - .34), 0, 0, 0, flow * 1.9] : [0, 0, 0, 0, 0, 0, 0, 0, 0], lip) }; return o;
}
const mul_z = (m) => [m[2], m[5], m[8]];
// 坐在矮凳上洗钵：缸分饮水、洗脚、洗钵（传），矮凳是设计；勺水入钵、转着钵擦内壁、倒掉、再来一次、拭干。t 秒，一轮 RINSE 秒
export const RINSE = 66, POT = Object.freeze([-.62, 0, .14]), LADLE_AT = [-.49, .47, .24], CLOTH_AT = [POT[0] + .6 * .335, .335, POT[2] + .8 * .335]; // 巾搭在缸沿上
export const BENCH = put([1, 0, 0, 0, .80, 0, 0, 0, 1], [0, 0, -.32]);        // 矮木凳：祇园那张的八成高
export function rinsePose(at, t, breath = 0) {
  const b = (a, z, d = .9) => ease(a, a + d, t) * (1 - ease(z - d, z, t)), scoop = [2, 30], out = [23, 45], rub = max(b(9, 22), b(37, 44)), dry = b(48, 60, 1.2), tilt = max(b(out[0], out[0] + 4, 1.1), b(out[1], out[1] + 3, 1));
  let l = LADLE_AT, lt = 0, take = 0; for (const s of scoop) { const u = t - s; if (u < 0 || u > 7) continue; take = ease(0, .9, u) * (1 - ease(6, 7, u)); const dip = ease(.9, 1.7, u) * (1 - ease(1.8, 2.6, u)), over = ease(2.5, 3.5, u) * (1 - ease(5, 6, u)); l = lerp(add(LADLE_AT, [0, -.09 * dip, -.06 * dip]), [-.07, .765, .28], over); lt = ease(3.4, 4.3, u) * (1 - ease(4.8, 5.4, u)); }
  const spin = rub > 0 ? t * 1.1 : 0, bowlAt = add([.03, .605 - .02 * tilt, .25], [.05 * tilt, .02 * dry, .07 * tilt]), bowlTurn = mul(rx(.10 + 1.7 * tilt), ry(spin)), a = t * 3.1, inside = add(bowlAt, [-.02 + .045 * cos(a), .035, -.01 + .045 * sin(a)]);
  const under = { goal: add(bowlAt, app(rx(1.7 * tilt), [.088, -.012, -.058])), hand: mul(rx(1.7 * tilt), ry(.5), rx(-1.25), ry(1.35)), pole: [.9, .05, -.4], fing: rz(-.42), tip: rz(-.5), thumb: rz(-.25) };
  const knee = { goal: [-.165, .56, -.03], hand: mul(rx(-1.32), ry(1.25)), pole: [-.8, -.3, -.6], ...loose(-1) }, ladle = put(mul(rz(1.5 * lt), rx(mix(.10, -.35, take))), l), grab = grip(-1, add(l, app(rx(-.35), [0, .02, -.26])), [0, .35, .94], [-.5, .5, -.8], .95); grab.pole = [-.9, -.1, -.4];
  const wipe = { goal: add(inside, [-.045, .10, -.06]), hand: mul(rz(-.25), rx(-.55), ry(1.0)), pole: [-.9, .1, -.3], fing: rz(.35), tip: rz(.5), thumb: rz(.2) }, right = blend(blend(knee, grab, take), wipe, max(rub, dry));
  const c = cos(at.yaw), s = sin(at.yaw), foot = (m) => grounded({ x: at.x + c * .135 * m + s * .08, y: at.y, z: at.z - s * .135 * m + c * .08, yaw: at.yaw + m * .26 }, 0), bow = .06 + .05 * max(rub, dry) + .19 * take;
  return { ...at, sway: 0, drop: .93 - .24 - .105, fore: -.305, pelvis: [.10, 0, 0], spine: mul(ry(-.24 * take), rz(.10 * take), rx(.12 + bow)), chest: mul(ry(-.20 * take), rx(.10 + bow * .6 + .006 * sin(breath * 1.6))), neck: rx(.16), head: rx(.28), armL: under, armR: right, footL: foot(1), footR: foot(-1), swing: [0, 0], cloth: .94, fall: 1,
    hold: { bowl: put(bowlTurn, bowlAt), ladle, towel: put(mul(ry(-.927 * (1 - dry)), rz(-PI / 2 * (1 - dry)), rx(.3 * dry), ry(a * .2 * dry)), lerp(CLOTH_AT, add(inside, [0, .03, 0]), dry)) } };
}
// 几个姿势之间换过去：手脚一起慢慢移（两边都要是「手去够一点」的写法才换手）
export { lerp, unit, min };

// ---- 点茶、供灯、看经（径山、莫高窟、桑耶）----
// 捧着的东西：站着、走着都一样。folio 梵夹横捧在胸前，朝自己斜一点；lamp 灯盏两手合捧
export function bookPose(p, k = 1, low = 0) { // 两手从下面托着两头，拇指搭在边上
  const o = offerPose(p, k, 0, 0, 0, .165), at = [0, 1.115 - .02 * low, .335], tilt = rx(.42); o.head = mul(p.head ?? I3, rx(.10 * k)); o.hold = { folio: put(tilt, at) };
  for (const [s, m] of [['L', 1], ['R', -1]]) { const h = mul(tilt, ry(-m * .30), rx(-1.62), ry(m * 1.50)); o['arm' + s] = blend(hang(m), { goal: add(add(at, app(tilt, [m * .165, -.034, -.002])), app(h, [-m * .012, -.085, 0]), -1), hand: h, pole: [m * .7, -.7, -.2], fing: rz(-m * .10), tip: rz(-m * .30), thumb: mul(rz(-m * .5), rx(-.2)) }, ease(0, 1, k)); }
  return o;
}
export function lampPose(p, hold, dip = 0, low = .648, reach = .50) { const o = offerPose(p, hold, 0, 0, dip, .048, low, reach), [, , , , , , , y, , , , z] = o.hold.garland; o.drop += .035 * dip; o.hold = { lamp: put(I3, [0, y - .002, z]) }; return o; }
// 汤缾：右手握把，左手扶着缾腹。tilt 0 提着走、1 往前倒进单边上的盏；嘴在 SPOUT。倒的时候水从嘴上落到盏里
export const FLASK = Object.freeze({ handle: [0, .165, -.098], spout: [0, .205, .150], cup: [0, .555, .475] }); // cup：盏里的茶面，照自己脚下、往前多远（单高 1 尺 6 寸，盏连托）
export function teaPose(p, tilt = 0, flow = 0) {
  const k = ease(0, 1, tilt), at = lerp([-.03, .985, .255], [-.012, .815, .238], k), m = rx(.74 * k + .02), o = { ...p }, on = (v) => add(at, app(m, v)), up = app(m, [0, 1, 0]);
  o.pelvis = [(p.pelvis?.[0] ?? 0) + .30 * k, p.pelvis?.[1] ?? 0, p.pelvis?.[2] ?? 0]; o.fore = (p.fore ?? 0) - .08 * k; o.drop = p.drop + .05 * k; o.spine = mul(p.spine ?? I3, rx(.05 + .24 * k)); o.chest = mul(p.chest ?? I3, rx(.05 + .19 * k)); o.head = mul(p.head ?? I3, rx(.14 * k));
  o.armR = grip(-1, add(on(FLASK.handle), app(m, [.012, 0, .020])), up, [-.75, .15, -.8], .92); o.armR.pole = [-.8, -.5, -.3];
  const flat = mul(ry(-.42), rx(-1.30 + .42 * k)); o.armL = { goal: add(on([.070, .085, .004]), app(flat, [-.020, -.085, 0]), -1), hand: flat, pole: [.8, -.55, -.2], fing: rz(-.32), tip: rz(-.42), thumb: rz(-.1) };
  const tip = on(FLASK.spout), fall = add(FLASK.cup, tip, -1); o.hold = { flask: put(m, at), stream: put(flow > .01 ? mul(upright(fall, [1, 0, 0]), [.55 * flow, 0, 0, 0, hypot(...fall), 0, 0, 0, .55 * flow]) : [0, 0, 0, 0, 0, 0, 0, 0, 0], tip) }; return o;
}
