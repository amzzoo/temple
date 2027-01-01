// 静山寺 · 成年比丘的动作（#785）：关节怎么转。只算数，不碰 three，测试和本机预览直接用。
// 骨头的次序、站姿和 art/figures/bhikkhu/rig.py 一样（写在 .bin 的表头里）。走路按「走了多远」算：每一步落在地上的哪一点是定的，脚踩着就不动，腿再去够它，所以不滑。
const { sin, cos, sqrt, min, max, abs, floor, PI, atan2, acos } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const D = PI / 180;

// ---- 3×3 矩阵（一行一行放） ----
const I = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const rx = (a) => { const c = cos(a), s = sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
export const ry = (a) => { const c = cos(a), s = sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
export const rz = (a) => { const c = cos(a), s = sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
export const mul = (...m) => m.reduce((a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; });
const inv = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const app = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => sqrt(dot(a, a)), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const frame = (dir, pole) => { const y = unit(dir), x = unit(cross(y, pole)), z = cross(x, y); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; }; // y 沿着骨头，z 靠近 pole
function part(m, k) { // 转动取几成
  const c = clamp((m[0] + m[4] + m[8] - 1) / 2, -1, 1), a = acos(c); if (a < 1e-5) return I();
  const u = unit([m[7] - m[5], m[2] - m[6], m[3] - m[1]]), s = sin(a * k), C = cos(a * k), t = 1 - C, [x, y, z] = u;
  return [C + x * x * t, x * y * t - z * s, x * z * t + y * s, y * x * t + z * s, C + y * y * t, y * z * t - x * s, z * x * t - y * s, z * y * t + x * s, C + z * z * t];
}
export const slerp = (a, b, k) => mul(a, part(mul(inv(a), b), k));

export const BONES = Object.freeze(['pelvis', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'wristL', 'handL', 'fingL', 'tipL', 'thumbL', 'armR', 'foreR', 'wristR', 'handR', 'fingR', 'tipR', 'thumbR', 'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR', 'skirtUL', 'skirtLL', 'skirtUR', 'skirtLR', 'drapeL', 'drapeR']);
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
export const ANKLE = 0.0765, SIDE = 0.075, STEP = 0.46;     // 踝多高、脚离中线多远、一步多长（米）

// 一副骨架：joints 是站姿里的关节。solve(p) 把姿势变成每根骨的 3×4（站姿里的点 → 世界），写进 out（一行四个数，一根骨三行）
// skirt：[上半截, 下半截] 裙最多跟着腿多少。整片厚的衣（唐式）跟得少，膝弯起来不会整个往前鼓
export function createRig(joints, bind = null, skirt = null) { // bind：站直 → 站姿（表头里的），手掌朝哪边照站直的手说
  const back = (n) => { const o = B[n] * 12; return bind ? inv([bind[o], bind[o + 1], bind[o + 2], bind[o + 4], bind[o + 5], bind[o + 6], bind[o + 8], bind[o + 9], bind[o + 10]]) : I(); }, un = Object.fromEntries(['L', 'R'].flatMap((s) => ['hand', 'fing', 'tip', 'thumb'].map((n) => [n + s, back(n + s)])));
  const J = joints, R = BONES.map(I), P = BONES.map(() => [0, 0, 0]);
  const L = { thigh: len(sub(J[B.shinL], J[B.thighL])), shin: len(sub(J[B.footL], J[B.shinL])), arm: len(sub(J[B.foreL], J[B.armL])), fore: len(sub(J[B.handL], J[B.foreL])) };
  const at = (b, a) => { P[b] = add(P[a], app(R[a], sub(J[b], J[a]))); };
  const child = (n, a, r) => { const b = B[n]; at(b, B[a]); R[b] = r ? mul(R[B[a]], r) : R[B[a]]; };
  function limb(a, b, c, goal, pole, end) { // 两节骨头去够一点；pole：膝、肘朝哪边
    const u = len(sub(J[b], J[a])), v = len(sub(J[c], J[b])), d0 = sub(goal, P[a]), d = clamp(len(d0), abs(u - v) + .02, (u + v) * .9995), dir = unit(d0), side = unit(add(pole, dir, -dot(pole, dir))), k = (u * u + d * d - v * v) / (2 * u * d), h = sqrt(max(0, 1 - k * k)), mid = add(add(P[a], dir, u * k), side, u * h), tip = add(P[a], dir, d);
    const bent = sub(J[b], J[a]), low = sub(J[c], J[b]), p0 = pole0(a); // 站姿里膝、肘朝哪边
    R[a] = mul(frame(sub(mid, P[a]), side), inv(frame(bent, p0))); P[b] = mid; R[b] = mul(frame(sub(tip, mid), side), inv(frame(low, p0))); P[c] = tip; if (end) R[c] = end;
  }
  const rest = new Map(); // 站姿里膝、肘朝哪边：弯着的照弯的方向，直的照平常
  for (const [a, b, c, z] of ['L', 'R'].flatMap((s) => [[B['thigh' + s], B['shin' + s], B['foot' + s], 1], [B['arm' + s], B['fore' + s], B['hand' + s], -1]])) { const u = unit(sub(J[c], J[a])), e = sub(J[b], J[a]), q = add(e, u, -dot(e, u)); rest.set(a, len(q) > .05 ? unit(q) : [0, 0, z]); }
  const pole0 = (a) => rest.get(a);
  // 合掌：左前臂往里转了多少，垂在它下面的布就跟着转多少（drape 0–1），不然上头被拉到手腕、下头还在身边，斜斜地挂成一条
  const inward = (s, turn) => { const f = B['fore' + s], h = B['hand' + s], a = sub(J[h], J[f]), d = sub(P[h], P[f]), x = turn[0] * d[0] + turn[6] * d[2], z = turn[2] * d[0] + turn[8] * d[2]; return atan2(x, z) - atan2(a[0], a[2]); };
  function solve(p, out, base = 0) {
    const turn = ry(p.yaw), world = (v) => add([p.x, p.y, p.z], app(turn, v)), body = mul(turn, ry(p.pelvis?.[1] ?? 0), rx(p.pelvis?.[0] ?? 0), rz(p.pelvis?.[2] ?? 0));
    R[0] = body; P[0] = world(add(J[0], [p.sway ?? 0, -(p.drop ?? 0), p.fore ?? 0]));
    let low = 0; for (const n of ['L', 'R']) { const h = add(P[0], app(body, sub(J[B['thigh' + n]], J[0]))), g = p['foot' + n].world, flat = Math.hypot(h[0] - g[0], h[2] - g[2]), reach = (L.thigh + L.shin) * .997; low = max(low, h[1] - g[1] - sqrt(max(.01, reach * reach - flat * flat))); }
    P[0][1] -= low; // 腿够不到，腰就低一点
    child('spine', 'pelvis', p.spine); child('chest', 'spine', p.chest); child('neck', 'chest', p.neck); child('head', 'neck', p.head);
    for (const [s, m] of [['L', 1], ['R', -1]]) {
      const q = p['arm' + s] ?? {};
      if (q.goal) { at(B['arm' + s], B.chest); const hand = q.hand ? mul(turn, q.hand, un['hand' + s]) : null; limb(B['arm' + s], B['fore' + s], B['hand' + s], world(q.goal), app(turn, q.pole ?? [m * .5, -.6, -.6]), null); if (!hand) R[B['hand' + s]] = R[B['fore' + s]]; else R[B['hand' + s]] = hand; } else { child('arm' + s, 'chest', q.arm); child('fore' + s, 'arm' + s, q.fore); child('hand' + s, 'fore' + s, q.wrist); }
      at(B['wrist' + s], B['fore' + s]); // 前臂下半截跟着手腕转一半，只转不弯
      { const f = R[B['fore' + s]], h = R[B['hand' + s]], ax = unit(app(f, sub(J[B['hand' + s]], J[B['fore' + s]]))), rel = mul(h, inv(f)), w = atan2(dot([rel[7] - rel[5], rel[2] - rel[6], rel[3] - rel[1]], ax), 1 + rel[0] + rel[4] + rel[8]) * 2; R[B['wrist' + s]] = mul(about(ax, w * .5), f); }
      child('fing' + s, 'hand' + s, q.fing); child('tip' + s, 'fing' + s, q.tip); child('thumb' + s, 'hand' + s, q.thumb);
      if (q.hand) { const h = mul(turn, q.hand), f = mul(h, q.fing ?? I()); R[B['fing' + s]] = mul(f, un['fing' + s]); at(B['tip' + s], B['fing' + s]); R[B['tip' + s]] = mul(f, q.tip ?? I(), un['tip' + s]); R[B['thumb' + s]] = mul(h, q.thumb ?? I(), un['thumb' + s]); } // 手指也照站直的手说
      at(B['thigh' + s], 0); const f = p['foot' + s]; limb(B['thigh' + s], B['shin' + s], B['foot' + s], f.world, app(ry(mixAngle(p.yaw, f.yaw, .5)), [m * .10, 0, 1]), mul(ry(f.yaw), rx(f.pitch)));
      child('toe' + s, 'foot' + s, rx(-max(0, f.pitch) * .9));
      const hip = B['thigh' + s], U = B['skirtU' + s], W = B['skirtL' + s]; P[U] = P[hip]; R[U] = slerp(body, R[hip], skirt?.[0] ?? p.cloth ?? .82); at(W, U); R[W] = slerp(R[hip], R[B['shin' + s]], p.fall ?? .62); if (skirt) R[W] = slerp(body, R[W], skirt[1]); // fall：裙的下半截跟着小腿多少（坐着要 1，才垂到脚边）
    }
    for (const s of ['L', 'R']) { at(B['drape' + s], B['fore' + s]); R[B['drape' + s]] = mul(turn, ry(p.drape ? p.drape * inward(s, turn) : 0), rx((p.swing?.[0] ?? 0) - .08 * (p.drape ?? 0)), rz(p.swing?.[1] ?? 0)); }
    for (let i = 0; i < BONES.length; i++) { const r = R[i], j = J[i], t = P[i], o = base + i * 12; for (let k = 0; k < 3; k++) { out[o + k * 4] = r[k * 3]; out[o + k * 4 + 1] = r[k * 3 + 1]; out[o + k * 4 + 2] = r[k * 3 + 2]; out[o + k * 4 + 3] = t[k] - r[k * 3] * j[0] - r[k * 3 + 1] * j[1] - r[k * 3 + 2] * j[2]; } }
    return out;
  }
  return { solve, R, P, B, J, L };
}
const about = ([x, y, z], a) => { const c = cos(a), s = sin(a), t = 1 - c; return [c + x * x * t, x * y * t - z * s, x * z * t + y * s, y * x * t + z * s, c + y * y * t, y * z * t - x * s, z * x * t - y * s, z * y * t + x * s, c + z * z * t]; };
const mixAngle = (a, b, t) => a + atan2(sin(b - a), cos(b - a)) * t;

// ---- 走路 ----
const HOLD = .62, FIRST = .06;            // 一只脚踩在地上占一圈的几成；一开始在哪里（两脚都着地）
// 一只脚这一刻在哪里。path(d) → { x, z, yaw, y }；g 走到哪里；total 全程多长；f 0 左 1 右
export function footAt(path, g, total, f, step = STEP) {
  const c = (g / step + f) / 2 + FIRST, k = floor(c), u = c - k, m = f ? -1 : 1;
  const plant = (n) => { let d = (2 * (n + HOLD / 2 - FIRST) - f) * step; if (d < step * .6) d = 0; if (d > total - step * .45) d = total; const p = path(d); return { d, x: p.x + cos(p.yaw) * SIDE * m, z: p.z - sin(p.yaw) * SIDE * m, y: p.y ?? 0, yaw: p.yaw + m * 5 * D }; };
  const a = plant(k); let pitch = 0, lift = 0, q = a;
  if (u < HOLD) { const next = plant(k + 1); if (next.d > a.d) pitch = 27 * D * ease(HOLD - .22, HOLD, u); if (plant(k - 1).d < a.d) pitch -= 9 * D * (1 - ease(0, .09, u)); }
  else { const b = plant(k + 1), t = (u - HOLD) / (1 - HOLD), s = t * t * (3 - 2 * t), far = b.d > a.d ? 1 : 0; q = { x: mix(a.x, b.x, s), z: mix(a.z, b.z, s), y: mix(a.y, b.y, b.y < a.y ? ease(.4, 1, t) : ease(0, .5, t)), yaw: mixAngle(a.yaw, b.yaw, s) }; lift = far * .045 * sin(PI * t); pitch = far * mix(27 * D * (1 - ease(0, .55, t)), -9 * D, ease(.45, 1, t)); } // 往上先抬起来再过去，往下先过了阶沿再放
  return grounded(q, pitch, lift);
}
// 脚跟或前掌贴着地转：pitch > 0 提脚跟（绕前掌），< 0 翘脚尖（绕脚跟）。回传踝在哪里
export function grounded(q, pitch, lift = 0) {
  const pz = pitch > 0 ? .128 : -.040, py = -ANKLE, y = -py, z = -pz, c = cos(pitch), s = sin(pitch), ay = y * c - z * s, az = y * s + z * c + pz; // 从支点看踝
  return { world: [q.x + sin(q.yaw) * az, q.y + ay + lift, q.z + cos(q.yaw) * az], yaw: q.yaw, pitch };
}
// 走到 g 时整个人的姿势。at：路上这一点；head：低多少
export function walkPose(path, g, total, { step = STEP, bowed = .24, swing = 1, t = 0 } = {}) {
  const d = min(g, total), p = path(d), ph = PI * (g / step + 2 * FIRST - HOLD), go = ease(0, step, g) * (1 - ease(total, total + step * .8, g)); // ph：左脚正好在身子底下时是 0
  const w = cos(ph), s = sin(ph); // w > 0：重心在左脚
  return { ...p, y: p.y ?? 0, sway: .017 * w * go, drop: .016 + .020 * go * (.5 - .5 * cos(2 * ph)), fore: 0, pelvis: [.02 * go, 4 * D * s * go, 1.6 * D * w * go], spine: mul(ry(-3 * D * s * go), rz(-1.2 * D * w * go), rx(.02)), chest: mul(ry(-3.5 * D * s * go), rx(.02 + .006 * sin(t * 1.6))), neck: rx(bowed * .45), head: mul(ry(2 * D * s * go), rx(bowed * .55)),
    armR: { arm: mul(rx(-7 * D * s * go * swing), rz(3 * D)), fore: rx(-(12 + 5 * s * go * swing) * D), fing: rz(5 * D) }, armL: { arm: rx(1.2 * D * s * go), fore: rx(-1.5 * D * s * go) },
    footL: footAt(path, g, total, 0, step), footR: footAt(path, g, total, 1, step), swing: [(.035 * sin(ph * 1 + .6) + .02) * go, .015 * w * go] };
}
export const wholeSteps = (length, step = STEP) => length / max(1, Math.round(length / step)); // 一步微调到整段路正好走完

// 站着转身：从朝 a 转到朝 b，两脚轮着挪，u 从 0 到 1
export function turnPose(at, a, b, u, { bowed = .24, t = 0 } = {}) {
  const n = max(2, 2 * Math.ceil(abs(b - a) / 1.15)), k = clamp(u) * n, i = min(n - 1, floor(k)), v = k - i, aim = (j) => a + (b - a) * clamp((j + .5) / n) * (j < 0 ? 0 : 1);
  const foot = (f) => { const m = f ? -1 : 1, mine = i % 2 === f, last = (j) => (j < 0 ? a : j >= n - 2 ? b : aim(j + .5)), from = last(mine ? i - 2 : i - 1), to = last(i), s = v * v * (3 - 2 * v), yaw = mine ? from + (to - from) * s : from; return grounded({ x: at.x + cos(yaw) * SIDE * m, z: at.z - sin(yaw) * SIDE * m, y: at.y ?? 0, yaw: yaw + m * 5 * D }, mine ? .18 * sin(PI * v) : 0, mine ? .022 * sin(PI * v) : 0); };
  const go = ease(0, .12, u) * (1 - ease(.88, 1, u)), w = (i % 2 ? 1 : -1) * sin(PI * v), yaw = a + (b - a) * ease(0, 1, u);
  return { ...at, y: at.y ?? 0, yaw, sway: .014 * w * go, drop: .016 + .006 * go, fore: 0, pelvis: [0, 0, 1.2 * D * w * go], spine: rx(.02), chest: mul(ry(.10 * (b > a ? 1 : -1) * go), rx(.02 + .006 * sin(t * 1.6))), neck: mul(ry(.10 * (b > a ? 1 : -1) * go), rx(bowed * .45)), head: rx(bowed * .55),
    armR: { arm: rz(3 * D), fore: rx(-12 * D), fing: rz(5 * D) }, armL: {}, footL: foot(0), footR: foot(1), swing: [.02 * go, 0] };
}
// 一条路：几个点连起来，转角磨圆。length 全长；at(d) → { x, z, yaw, y }
export function route(points, { round = .6, height = () => 0 } = {}) {
  const seg = points.slice(1).map(([x, z], i) => Math.hypot(x - points[i][0], z - points[i][1])), length = seg.reduce((a, b) => a + b, 0);
  const on = (d) => { let k = 0, r = d; while (k < seg.length - 1 && r > seg[k]) r -= seg[k++]; const [a, b] = [points[k], points[k + 1]], u = r / seg[k]; return [mix(a[0], b[0], u), mix(a[1], b[1], u)]; }; // 两头往外直直地延长
  const soft = (d) => { let x = 0, z = 0; for (let i = -4; i <= 4; i++) { const p = on(d + i * round / 4); x += p[0]; z += p[1]; } return [x / 9, z / 9]; };
  return { length, at: (d) => { const [x, z] = soft(d), a = soft(d - .3), b = soft(d + .3); return { x, z, yaw: atan2(b[0] - a[0], b[1] - a[1]), y: height(x, z) }; } };
}
