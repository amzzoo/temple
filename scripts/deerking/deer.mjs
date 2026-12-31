// 静山寺 · 九色鹿的身体。朝 +x 站，y 向上，单位米；肩高 1.25 米，抬头约 2 米，角尖约 2.5 米（驮得动一个人；身量是设计，经文没有写）。
// 体型取恒河平原的白斑鹿（花鹿的一种，身上本来就有一排排斑点），脖子和腿照莫高 257 窟的剪影拉长；角往后掠、分小叉，也照那幅画。依据见 docs/sutra/places/deerking.md。
import { V, I, mul, rot, about, apply, cone, ball, cut, mirror, field } from './sdf.mjs';

// 关节（站立时）。L 是 z > 0 的一侧
export const J = {
  hip: [-.52, 1.06, 0], loin: [-.18, 1.12, 0], chest: [.22, 1.08, 0], neck: [.50, 1.12, 0], neck2: [.64, 1.36, 0], neck3: [.725, 1.60, 0], head: [.785, 1.80, 0], tail: [-.755, 1.14, 0],
  armL: [.43, .88, .115], elbowL: [.355, .70, .115], kneeL: [.405, .385, .10], fetL: [.395, .105, .095], thighL: [-.52, 1.00, .10], stifleL: [-.415, .73, .135], hockL: [-.70, .455, .105], fetHL: [-.655, .11, .10],
  earL: [.765, 1.885, .06],
};
for (const k of Object.keys(J)) if (/L$/.test(k)) J[k.replace(/L$/, 'R')] = [J[k][0], J[k][1], -J[k][2]];
const TREE = [['hip', null], ['loin', 'hip'], ['chest', 'loin'], ['neck', 'chest'], ['neck2', 'neck'], ['neck3', 'neck2'], ['head', 'neck3'], ['tail', 'hip'], ...['L', 'R'].flatMap((s) => [['ear' + s, 'head'], ['arm' + s, 'chest'], ['elbow' + s, 'arm' + s], ['knee' + s, 'elbow' + s], ['fet' + s, 'knee' + s], ['thigh' + s, 'hip'], ['stifle' + s, 'thigh' + s], ['hock' + s, 'stifle' + s], ['fetH' + s, 'hock' + s]])];
export const PARENT = Object.fromEntries(TREE);

// 姿势：每根骨头绕自己的关节转几度 [上下 rz（往前上为正）, 左右 ry, 侧倾 rx]；root 是整只搬动。
// put：蹄、膝要落在哪里 [x, y]（球节离地 .105，跪着的膝离地 .04），腿的角度由 settleLeg 解出来，不会悬空也不会插进地里
export const POSES = {
  stand: { neck: [4], head: [-4, 10], neck2: [0, 6], earL: [0, 14], tail: [8], put: { fetL: [.44, .105], fetR: [.30, .105], fetHL: [-.60, .11], fetHR: [-.80, .11] } },
  // 低头喝水：前腿一前一后分开，肩沉下去，嘴到蹄子前面低一点的水面
  drink: { root: { at: [0, -.095, 0], rot: [0, 0, -9] }, chest: [-7], neck: [-78], neck2: [-24], neck3: [0], head: [32], earL: [12], earR: [-6, -14], tail: [10], put: { fetL: [.66, .075], fetR: [.24, .105], fetHL: [-.56, .11], fetHR: [-.80, .11] } },
  // 长跪：两只前膝落地、前蹄折在后面，后腿屈着，抬头对着王说话
  kneel: { root: { at: [0, -.30, 0], rot: [0, 0, -14] }, chest: [2], neck: [16], neck2: [6], neck3: [0], head: [4], armL: [30], elbowL: [-20], kneeL: [-94], armR: [30], elbowR: [-20], kneeR: [-92], thighL: [42], stifleL: [-54], hockL: [36], thighR: [30], stifleR: [-48], hockR: [44], earL: [-6, 10], earR: [-6, -10], tail: [-14], put: { kneeL: [.52, .042], fetL: [.25, .05], kneeR: [.40, .042], fetR: [.13, .05], fetHL: [-.52, .11], fetHR: [-.70, .11] } },
  // 熟卧：四腿收在身下，脖子放低往一边弯，下巴搁在前面的地上
  sleep: { root: { at: [0, -.79, 0], rot: [6, 0, 0] }, chest: [-2, 6], neck: [-69, 8], neck2: [-15, 0], neck3: [4, 0], head: [74, 0, 0], armL: [40], elbowL: [-60], kneeL: [-120], armR: [40], elbowR: [-60], kneeR: [-120], thighL: [74], stifleL: [-104], hockL: [88], thighR: [74], stifleR: [-104], hockR: [88], earL: [-18, 16], earR: [-18, -16], tail: [-22], put: { kneeL: [.62, .05], fetL: [.34, .05], kneeR: [.70, .05], fetR: [.42, .05], hockL: [-.62, .07], fetHL: [-.28, .06], hockR: [-.56, .07], fetHR: [-.22, .06] } },
  // 驮着人在水里走：身子前高后低，腿一前一后
  wade: { root: { at: [0, 0, 0], rot: [0, 0, 6] }, neck: [2], neck2: [4], head: [-12], armL: [34], elbowL: [-10], kneeL: [-46], earL: [-24], earR: [-24], tail: [30], put: { kneeL: [.62, .56], fetL: [.56, .30], fetR: [.22, .105], fetHL: [-.86, .12], fetHR: [-.48, .12] } },
};
const chain = { L: ['armL', 'elbowL', 'kneeL', 'fetL'], R: ['armR', 'elbowR', 'kneeR', 'fetR'], HL: ['thighL', 'stifleL', 'hockL', 'fetHL'], HR: ['thighR', 'stifleR', 'hockR', 'fetHR'] };
function settleLeg(pose, root, names, put) { // 一格一格试角度，离目标和自然的弯度都近的留下
  const a = names.slice(0, 3).map((n) => pose[n]?.[0] || 0), from = a.slice(); const err = (q) => { let B = root, e = 0; names.forEach((n, i) => { const at = apply(B, J[n]); if (put[n]) e += (at[0] - put[n][0]) ** 2 + (at[1] - put[n][1]) ** 2; if (i < 3) B = mul(B, about(J[n], rot(0, 0, q[i]))); }); return e + q.reduce((s, v, i) => s + ((v - from[i]) / 100) ** 2 * 2e-4, 0); };
  let best = err(a); for (let step = 16; step > .1; step *= .6) for (let n = 0; n < 40; n++) { let better = false; for (let i = 0; i < 3; i++) for (let j = i; j < 3; j++) for (const [u, v] of [[1, 0], [-1, 0], [1, -1], [-1, 1], [1, 1], [-1, -1]]) { const q = a.slice(); q[i] += u * step; if (j !== i) q[j] += v * step; const e = err(q); if (e < best - 1e-9) { best = e; a.splice(0, 3, ...q); better = true; } } if (!better) break; }
  return { turns: a, off: Math.sqrt(best) };
}
export function bones(input) {
  const pose = { ...input }, build = () => { const B = {}, r = pose.root, base = r ? mul({ r: I.r, t: r.at }, about(J.hip, rot(...r.rot))) : I; for (const [name, up] of TREE) { const [z = 0, y = 0, x = 0] = pose[name] || []; B[name] = mul(up ? B[up] : base, about(J[name], rot(x, y, z))); } return B; };
  if (pose.put) { const B = build(); for (const [k, names] of Object.entries(chain)) { const root = k[0] === 'H' ? B.hip : B.chest, { turns } = settleLeg(pose, root, names, pose.put); names.slice(0, 3).forEach((n, i) => { pose[n] = [turns[i], ...(pose[n] || []).slice(1)]; });
    const flat = names.slice(0, 3).reduce((M, n, i) => mul(M, about(J[n], rot(0, 0, turns[i]))), root), z = Math.atan2(flat.r[3], flat.r[0]) * 180 / Math.PI, down = pose.put[names[3]]?.[1] > .07 && pose.put[names[3]][1] < .13; pose[names[3]] = [down ? -z : pose[names[3]]?.[0] ?? -12]; } } // 踩着地的蹄子放平
  return build();
}
// 一条粗细渐变的管子：穿过几个点，[骨头, 点, 粗]，中间补圆，接头不起节
const G = 4; const tube = (pts, k = .012, first = k) => { const out = [], at = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))], cr = (a, b, c, d, f) => .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3); for (let i = 0; i < pts.length - 1; i++) { const q = (f) => [0, 1, 2].map((e) => cr(at(i - 1)[1][e], at(i)[1][e], at(i + 1)[1][e], at(i + 2)[1][e], f)), r = (f) => cr(at(i - 1)[2], at(i)[2], at(i + 1)[2], at(i + 2)[2], f); for (let j = 0; j < G; j++) out.push(cone(pts[i][0], q(j / G), q((j + 1) / G), r(j / G), r((j + 1) / G), i || j ? k : first)); } return out; };

const legs = () => mirror([
  // 前腿：肩胛、上臂、前臂的肌肉、膝、管骨、球节、蹄
  ball('chest', [.40, .985, .115], [.13, .235, .075], .06, { rot: [0, 0, -14] }), ...tube([['armL', J.armL, .088], ['elbowL', J.elbowL, .070], ['elbowL', [.390, .53, .107], .043], ['elbowL', [.402, .445, .102], .033], ['kneeL', J.kneeL, .0335], ['kneeL', [.400, .31, .098], .0255], ['kneeL', [.397, .19, .096], .0215], ['fetL', J.fetL, .0265], ['fetL', [.428, .045, .095], .024]], .010, .07), ball('kneeL', [.386, .112, .095], [.024, .026, .022], .02),
  // 后腿：大腿、胫、飞节（后面突出的一点）、管骨
  ball('hip', [-.50, .98, .10], [.20, .20, .10], .08), ball('thighL', [-.50, .87, .118], [.155, .215, .082], .07, { rot: [0, 0, 24] }), ...tube([['thighL', [-.46, .82, .125], .10], ['stifleL', J.stifleL, .074], ['stifleL', [-.545, .605, .12], .052], ['stifleL', [-.64, .51, .112], .034], ['hockL', J.hockL, .0325], ['hockL', [-.690, .36, .103], .0265], ['hockL', [-.673, .22, .101], .0232], ['fetHL', J.fetHL, .0275], ['fetHL', [-.618, .045, .10], .025]], .010, .07),
  cone('stifleL', [-.60, .60, .116], [-.722, .475, .105], .016, .021, .03), ball('hockL', [-.664, .115, .10], [.025, .027, .023], .02),
]);
const body = () => [
  ball('chest', [.20, 1.005, 0], [.40, .255, .185], .1, { rot: [0, 0, 4] }), ball('chest', [.40, 1.10, 0], [.21, .165, .115], .1), ball('chest', [.46, .95, 0], [.155, .20, .135], .08), // 胸廓、鬐甲、前胸
  cone('loin', [.05, 1.03, 0], [-.36, 1.055, 0], .212, .188, .12), ball('hip', [-.50, 1.07, 0], [.255, .178, .168], .1, { rot: [0, 0, -8] }), ball('loin', [-.12, .955, 0], [.30, .165, .150], .1, { rot: [0, 0, -7] }), // 腰、臀、收上去的肚子
  ...tube([['neck', [.42, 1.075, 0], .176], ['neck', [.535, 1.20, 0], .142], ['neck2', J.neck2, .112], ['neck2', [.690, 1.49, 0], .092], ['neck3', J.neck3, .082], ['head', [.782, 1.785, 0], .074]], .012, .10), cone('neck', [.50, .98, 0], [.655, 1.25, 0], .115, .074, .1), // 脖子下粗上细，喉前一道弧
  cone('tail', J.tail, [-.845, 1.02, 0], .040, .034, .04, { flat: .6, fn: [1, .8, 0] }), cone('tail', [-.845, 1.02, 0], [-.865, .905, 0], .034, .012, .03, { flat: .6, fn: [1, .2, 0] }),
];
const head = () => [
  ball('head', [.800, 1.838, 0], [.100, .078, .067], .05, { rot: [0, 0, -18] }), ball('head', [.815, 1.795, 0], [.072, .062, .052], .04), cone('head', [.862, 1.822, 0], [1.012, 1.733, 0], .058, .034, .04), cone('head', [1.012, 1.733, 0], [1.056, 1.708, 0], .0345, .0325, .03), // 颅、腮、鼻梁、鼻头
  cone('head', [.842, 1.772, 0], [1.030, 1.682, 0], .036, .021, .022), cone('head', [1.012, 1.692, 0], [1.045, 1.6765, 0], .0175, .0155, .012), // 下颌
  ...mirror([ball('head', [.872, 1.853, .046], [.036, .024, .018], .02, { rot: [0, 16, -26] }), cone('head', [.868, 1.812, .034], [.930, 1.782, .024], .024, .015, .03), // 眉骨、颧
    cut(ball('head', [.878, 1.835, .0635], [.0225, .0135, .0150], .006, { rot: [0, 18, -24] })), cut(ball('head', [1.072, 1.722, .0165], [.0085, .0055, .0075], .006, { rot: [0, 40, -40] })),
    cone('head', [.853, 1.843, .0525], [.879, 1.8515, .0555], .0052, .0078, .006), cone('head', [.879, 1.8515, .0555], [.904, 1.8275, .0450], .0078, .0040, .006), cone('head', [.855, 1.838, .0525], [.880, 1.8205, .0520], .0032, .0042, .005), cone('head', [.880, 1.8205, .0520], [.903, 1.8235, .0440], .0042, .003, .005), // 上下眼睑
    cone('head', [.782, 1.900, .034], [.780, 1.930, .042], .0205, .0175, .018)]), // 角的根
];
// 耳朵：一片叶子，往外往后张，里面挖成勺
const ears = () => mirror([ball('earL', [.728, 1.935, .138], [.045, .120, .0195], .03, { rot: [-54, 24, 22] }), cone('earL', J.earL, [.752, 1.900, .086], .024, .023, .03), cut(ball('earL', [.757, 1.940, .141], [.031, .099, .0150], .010, { rot: [-54, 24, 22] }))]);
const hoofs = () => mirror([...[-1, 1].map((s) => cone('fetL', [.426, .048, .095 + s * .013], [.460, .020, .095 + s * .0155], .0215, .0195, .006)), ...[-1, 1].map((s) => cone('fetHL', [-.620, .048, .10 + s * .013], [-.586, .020, .10 + s * .0155], .0215, .0195, .006))]);

// 角：主干往后掠再往上翻，眉叉朝前，后面两小叉；整支一条顺的弧
const beam = (t) => { const p = [[.780, 1.928, .041], [.690, 2.070, .110], [.545, 2.235, .185], [.475, 2.420, .205], [.500, 2.600, .165]], n = p.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, g = (k) => p[Math.max(0, Math.min(n, k))]; return [0, 1, 2].map((a) => { const [q, r, s, u] = [g(i - 1)[a], g(i)[a], g(i + 1)[a], g(i + 2)[a]]; return .5 * (2 * r + (s - q) * f + (2 * q - 5 * r + 4 * s - u) * f * f + (3 * r - q - 3 * s + u) * f ** 3); }); };
const curve = (a, b, c, ra, rb, n = 6) => Array.from({ length: n }, (_, i) => { const q = (t) => [0, 1, 2].map((k) => a[k] * (1 - t) ** 2 + 2 * b[k] * t * (1 - t) + c[k] * t * t), r = (t) => ra + (rb - ra) * t ** .8; return cone('head', q(i / n), q((i + 1) / n), r(i / n), r((i + 1) / n), i ? .0015 : .006); });
export const antlers = () => mirror([
  ...Array.from({ length: 18 }, (_, i) => { const r = (t) => .0158 * (1 - t) ** .7 + .0036; return cone('head', beam(i / 18), beam((i + 1) / 18), r(i / 18), r((i + 1) / 18), .0015); }), ball('head', [.779, 1.934, .043], [.026, .0085, .025], .006, { rot: [18, 0, 12] }),
  ...curve(beam(.10), [.800, 2.035, .085], [.872, 2.150, .105], .0105, .0030), ...curve(beam(.50), [.500, 2.300, .240], [.395, 2.330, .285], .0092, .0028), ...curve(beam(.74), [.440, 2.480, .215], [.372, 2.560, .235], .0076, .0026),
]);
const EYES = [[.8775, 1.8345, .0440], [.8775, 1.8345, -.0440]];
const BIG = 1.13, big = (list) => list.map((p) => { const f = (q) => V.add(J.head, V.mul(V.sub(q, J.head), BIG)); return p.kind ? { ...p, c: f(p.c), rad: p.rad.map((v) => v * BIG) } : { ...p, a: f(p.a), b: f(p.b), ra: p.ra * BIG, rb: p.rb * BIG }; }); // 头略大一点，神情看得清
export const eyes = EYES.map((q) => V.add(J.head, V.mul(V.sub(q, J.head), BIG))), EYE = .0172 * BIG;
export const parts = { coat: () => [...body(), ...legs(), ...big([...head(), ...ears()])], hoof: hoofs, horn: () => big(antlers()) };
export const deer = (pose, part) => field(parts[part](), bones(POSES[pose]));
