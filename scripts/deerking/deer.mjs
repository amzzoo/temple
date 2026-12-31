// 静山寺 · 九色鹿的身体。朝 +x 站，y 向上，单位米；肩高 1.25 米，抬头约 2 米，角尖约 2.5 米（驮得动一个人；身量是设计，经文没有写）。
// 体型取恒河平原的白斑鹿（花鹿的一种，身上本来就有一排排斑点），脖子和腿照莫高 257 窟的剪影拉长；角往后掠、分小叉，也照那幅画。依据见 docs/sutra/places/deerking.md。
import { V, I, mul, rot, about, apply, cone, ball, cut, leaf, mirror, field, turn as turn3 } from './sdf.mjs';

// 关节（站立时）。L 是 z > 0 的一侧
const H0 = [.785, 1.80, 0], BIG = 1.10, HEAD = [.780, 1.895, 0]; // 头的形体先在 H0 旁边写，再放大搬到脖子上
export const offHead = (q) => [H0[0] + (q[0] - HEAD[0]) / BIG, H0[1] + (q[1] - HEAD[1]) / BIG, q[2] / BIG];
export const onHead = (q) => V.add(HEAD, V.mul(V.sub(q, H0), BIG));
export const J = {
  hip: [-.50, 1.07, 0], loin: [-.18, 1.12, 0], chest: [.22, 1.08, 0], neck: [.44, 1.12, 0], neck2: [.665, 1.37, 0], neck3: [.705, 1.63, 0], head: HEAD, tail: [-.735, 1.15, 0],
  armL: [.40, .90, .105], elbowL: [.330, .735, .108], kneeL: [.385, .405, .098], fetL: [.375, .115, .094], thighL: [-.50, 1.00, .095], stifleL: [-.385, .775, .128], hockL: [-.690, .500, .102], fetHL: [-.645, .12, .098],
  earL: onHead([.762, 1.878, .052]),
};
for (const k of Object.keys(J)) if (/L$/.test(k)) J[k.replace(/L$/, 'R')] = [J[k][0], J[k][1], -J[k][2]];
const TREE = [['hip', null], ['loin', 'hip'], ['chest', 'loin'], ['neck', 'chest'], ['neck2', 'neck'], ['neck3', 'neck2'], ['head', 'neck3'], ['tail', 'hip'], ...['L', 'R'].flatMap((s) => [['ear' + s, 'head'], ['arm' + s, 'chest'], ['elbow' + s, 'arm' + s], ['knee' + s, 'elbow' + s], ['fet' + s, 'knee' + s], ['thigh' + s, 'hip'], ['stifle' + s, 'thigh' + s], ['hock' + s, 'stifle' + s], ['fetH' + s, 'hock' + s]])];
export { TREE };
export const PARENT = Object.fromEntries(TREE);

// 姿势：每根骨头绕自己的关节转几度 [上下 rz（往前上为正）, 左右 ry, 侧倾 rx]；root 是整只搬动。
// put：蹄、膝要落在哪里 [x, y]（球节离地 .105，跪着的膝离地 .04），腿的角度由 settleLeg 解出来，不会悬空也不会插进地里
export const POSES = {
  stand: { neck: [2], head: [-3, 8], neck2: [0, 5], earL: [0, 14], tail: [6], put: { fetL: [.43, .115], fetR: [.29, .115], fetHL: [-.57, .12], fetHR: [-.77, .12] } },
  // 低头喝水：前腿一前一后分开，肩沉下去，嘴到蹄子前面低一点的水面
  drink: { root: { at: [0, -.03, 0], rot: [0, 0, -4] }, chest: [-6], neck: [-80], neck2: [-34], neck3: [-8], head: [52], earL: [12], earR: [-6, -14], tail: [8], put: { fetL: [.53, .115], fetR: [.37, .115], fetHL: [-.55, .12], fetHR: [-.75, .12] } },
  // 长跪：两只前膝落地、前蹄折在后面，后腿屈着，抬头对着王说话
  kneel: { root: { at: [0, -.17, 0], rot: [0, 0, -14.5] }, chest: [0], neck: [20], neck2: [4], neck3: [-2], head: [2], armL: [30], elbowL: [-20], kneeL: [-94], armR: [30], elbowR: [-20], kneeR: [-92], thighL: [42], stifleL: [-54], hockL: [36], thighR: [30], stifleR: [-48], hockR: [44], earL: [-6, 10], earR: [-6, -10], tail: [-10], put: { kneeL: [.50, .036], fetL: [.21, .05], kneeR: [.38, .036], fetR: [.09, .05], fetHL: [-.46, .12], fetHR: [-.70, .12] } },
  // 熟卧：四腿收在身下，脖子放低往一边弯，下巴搁在前面的地上
  sleep: { root: { at: [0, -.77, 0], rot: [5, 0, 0] }, chest: [-2, 6], neck: [-62, 24], neck2: [-24, 22], neck3: [-2, 14], head: [80, 8, 0], armL: [40], elbowL: [-60], kneeL: [-120], armR: [40], elbowR: [-60], kneeR: [-120], thighL: [74], stifleL: [-104], hockL: [88], thighR: [74], stifleR: [-104], hockR: [88], earL: [-18, 16], earR: [-18, -16], tail: [-18], put: { kneeL: [.60, .045], fetL: [.31, .05], kneeR: [.68, .045], fetR: [.39, .05], hockL: [-.62, .07], fetHL: [-.25, .06], hockR: [-.56, .07], fetHR: [-.19, .06] } },
  // 驮着人在水里走：身子前高后低，腿一前一后
  wade: { root: { at: [0, 0, 0], rot: [0, 0, 6] }, neck: [0], neck2: [3], head: [-10], armL: [34], elbowL: [-10], kneeL: [-46], earL: [-24], earR: [-24], tail: [24], put: { kneeL: [.60, .58], fetL: [.54, .31], fetR: [.20, .115], fetHL: [-.84, .13], fetHR: [-.46, .13] } },
};
export const chain = { L: ['armL', 'elbowL', 'kneeL', 'fetL'], R: ['armR', 'elbowR', 'kneeR', 'fetR'], HL: ['thighL', 'stifleL', 'hockL', 'fetHL'], HR: ['thighR', 'stifleR', 'hockR', 'fetHR'] };
export function settleLeg(pose, root, names, put) { // 一格一格试角度，离目标和自然的弯度都近的留下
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
const G = 7; const tube = (pts, k = .0015, first = k) => { const out = [], at = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))], cr = (a, b, c, d, f) => .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3); for (let i = 0; i < pts.length - 1; i++) { const q = (f) => [0, 1, 2].map((e) => cr(at(i - 1)[1][e], at(i)[1][e], at(i + 1)[1][e], at(i + 2)[1][e], f)), r = (f) => cr(at(i - 1)[2], at(i)[2], at(i + 1)[2], at(i + 2)[2], f); for (let j = 0; j < G; j++) out.push(cone(pts[i][0], q(j / G), q((j + 1) / G), r(j / G), r((j + 1) / G), i || j ? k : first)); } return out; };

const thin = (list, f, fn = [0, 0, 1]) => list.map((p) => ({ ...p, flat: f, fn }));
const legs = () => mirror([
  // 前腿：肩胛、上臂、前臂的肌肉、腕（骨节方，前面平）、管骨和后面的筋、球节、悬蹄
  ball('chest', [.385, 1.00, .100], [.115, .225, .062], .07, { rot: [0, 0, -16] }), ball('armL', [.375, .87, .106], [.080, .125, .048], .08, { rot: [0, 0, -30] }),
  ...tube([['armL', J.armL, .072], ['elbowL', J.elbowL, .062], ['elbowL', [.352, .63, .106], .046], ['elbowL', [.374, .52, .102], .0305], ['elbowL', [.382, .455, .100], .0262], ['kneeL', J.kneeL, .0285], ['kneeL', [.381, .350, .097], .0225], ['kneeL', [.380, .23, .095], .0165], ['kneeL', [.377, .155, .094], .0180], ['fetL', J.fetL, .0228], ['fetL', [.392, .074, .094], .0178], ['fetL', [.403, .045, .094], .0205]], .0015, .06),
  ball('kneeL', [.397, .412, .098], [.0205, .034, .0265], .012), ball('kneeL', [.362, .425, .098], [.013, .020, .015], .012), cone('kneeL', [.363, .385, .097], [.358, .165, .094], .0088, .0088, .008), ball('fetL', [.353, .108, .094], [.017, .020, .019], .012), ...[-1, 1].map((s) => cone('fetL', [.346, .098, .094 + s * .010], [.342, .076, .094 + s * .012], .0068, .0045, .006)),
  // 后腿：大腿、胫、飞节（后面突出的一点，筋和骨之间收进去）、管骨
  ball('hip', [-.49, .985, .088], [.185, .195, .088], .09), ball('thighL', [-.468, .865, .106], [.135, .195, .072], .07, { rot: [0, 0, 22] }), ball('stifleL', [-.372, .772, .122], [.040, .050, .038], .05),
  ...tube([['thighL', [-.44, .84, .115], .090], ['stifleL', J.stifleL, .066], ['stifleL', [-.485, .672, .120], .0500], ['stifleL', [-.595, .578, .108], .0300], ['hockL', J.hockL, .0272], ['hockL', [-.684, .430, .101], .0235], ['hockL', [-.668, .29, .099], .0180], ['hockL', [-.652, .175, .098], .0188], ['fetHL', J.fetHL, .0238], ['fetHL', [-.626, .076, .098], .0185], ['fetHL', [-.614, .045, .098], .0212]], .0015, .06),
  cone('stifleL', [-.560, .665, .112], [-.724, .533, .103], .013, .0125, .022), ball('hockL', [-.722, .528, .102], [.0165, .022, .017], .012), cone('hockL', [-.716, .500, .101], [-.688, .20, .098], .0095, .0088, .008), ball('fetHL', [-.667, .114, .098], [.017, .020, .019], .012), ...[-1, 1].map((s) => cone('fetHL', [-.674, .104, .098 + s * .010], [-.679, .082, .098 + s * .012], .0068, .0045, .006)),
]);
const body = () => [
  ball('chest', [.205, 1.000, 0], [.350, .262, .172], .1, { rot: [0, 0, 7] }), ball('chest', [.345, 1.135, 0], [.205, .140, .088], .1, { rot: [0, 0, -8] }), ball('chest', [.445, .935, 0], [.125, .170, .112], .08, { rot: [0, 0, 10] }), // 深的胸廓、鬐甲、前胸
  ...thin([cone('loin', [.08, 1.055, 0], [-.34, 1.085, 0], .192, .150, .12)], .92), ball('loin', [-.10, 1.005, 0], [.27, .165, .142], .1, { rot: [0, 0, -13] }), ball('hip', [-.485, 1.085, 0], [.235, .158, .150], .1, { rot: [0, 0, 10] }), // 腰、收上去的肚子、往后斜下去的臀
  ...thin(tube([['chest', [.33, 1.055, 0], .190], ['neck', J.neck, .172], ['neck', [.575, 1.235, 0], .137], ['neck2', J.neck2, .110], ['neck2', [.700, 1.500, 0], .091], ['neck3', J.neck3, .080], ['neck3', [.722, 1.765, 0], .073], ['head', [.775, 1.880, 0], .066]], .002, .10), .80), cone('neck', [.50, .99, 0], [.690, 1.30, 0], .100, .058, .1), // 脖子：根宽，往前上、立直、再往前，侧面比正面宽
  ...thin(tube([['tail', [-.690, 1.150, 0], .030], ['tail', [-.748, 1.115, 0], .034], ['tail', [-.782, 1.035, 0], .036], ['tail', [-.796, .950, 0], .027], ['tail', [-.800, .880, 0], .006]], .0015, .05), .55, [1, .3, 0]),
];
const EYES = [[.874, 1.8360, .0432], [.874, 1.8360, -.0432]], LID = [0, 20, -20];
const head = () => [
  ball('head', [.797, 1.840, 0], [.096, .072, .061], .05, { rot: [0, 0, -16] }), ball('head', [.808, 1.792, 0], [.066, .058, .043], .04, { rot: [0, 0, -20] }), // 颅、腮
  cone('head', [.860, 1.822, 0], [.955, 1.765, 0], .050, .0335, .05), cone('head', [.955, 1.765, 0], [1.030, 1.722, 0], .0325, .0272, .03), ball('head', [1.045, 1.7125, 0], [.0275, .0235, .0285], .018, { rot: [0, 0, -32] }), // 鼻梁中间略凹、鼻头
  cone('head', [.840, 1.768, 0], [1.012, 1.690, 0], .032, .0165, .022), ball('head', [1.026, 1.6865, 0], [.018, .0115, .0150], .010, { rot: [0, 0, -24] }), // 下颌、下唇
  ...mirror([ball('head', [.868, 1.862, .040], [.036, .017, .019], .022, { rot: [0, 18, -24] }), cone('head', [.868, 1.806, .034], [.948, 1.768, .021], .020, .011, .03), // 眉骨、颧
    ball('head', EYES[0], .0262, .010), cut(ball('head', V.add(EYES[0], [.0045, .0004, .0205]), [.0205, .0158, .0170], .0035, { rot: LID })), cut(cone('head', [.895, 1.827, .0515], [.905, 1.820, .0485], .0028, .0012, .006)), // 眼睑：包着眼球的一层，杏仁形的开口，前眼角拉长
    cut(ball('head', [1.066, 1.7205, .0158], [.0088, .0050, .0070], .005, { rot: [0, 42, -40] })), cut(cone('head', [1.050, 1.6990, .024], [.985, 1.7215, .0335], .0016, .0010, .003)), // 鼻孔、口缝
    cone('head', [.782, 1.896, .033], [.779, 1.924, .040], .0195, .0165, .018)]), // 角的根
];
// 耳朵：一片薄的叶子，根收成筒，往外往后张，里面挖成勺，边薄
const EAR = (() => { const u = V.unit([-.20, .30, .93]), n = V.unit(V.sub([.80, .10, .28], V.mul(u, V.dot([.80, .10, .28], u)))); return { u, n, w: V.cross(n, u) }; })(); // 长的方向、勺口朝的方向（前、外）、宽的方向
const ears = () => mirror([leaf('earL', [.768, 1.884, .054], EAR, { long: .215, wide: .054, thick: .0062, cup: .030, k: .016 }), cone('earL', [.780, 1.868, .036], [.766, 1.893, .066], .019, .0165, .03)]);
const hoofs = () => mirror([...[-1, 1].map((s) => cone('fetL', [.401, .044, .094 + s * .0115], [.440, .0165, .094 + s * .0135], .0195, .0140, .006)), ...[-1, 1].map((s) => cone('fetHL', [-.616, .044, .098 + s * .0115], [-.577, .0165, .098 + s * .0135], .0195, .0140, .006))]);

// 角：主干往后外张开、到半高再收回来往上，像一把琴；眉叉朝前，三个小叉都从弧的外边顺着长出来
const beam = (t) => { const p = [[.779, 1.920, .040], [.706, 2.012, .112], [.578, 2.140, .212], [.484, 2.312, .262], [.478, 2.500, .236], [.545, 2.670, .150]], n = p.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, g = (k) => (k < 0 ? V.sub(V.mul(p[0], 2), p[1]) : k > n ? V.sub(V.mul(p[n], 2), p[n - 1]) : p[k]); return [0, 1, 2].map((a) => { const [q, r, s, u] = [g(i - 1)[a], g(i)[a], g(i + 1)[a], g(i + 2)[a]]; return .5 * (2 * r + (s - q) * f + (2 * q - 5 * r + 4 * s - u) * f * f + (3 * r - q - 3 * s + u) * f ** 3); }); };
const curve = (a, b, c, ra, rb, n = 8) => Array.from({ length: n }, (_, i) => { const q = (t) => [0, 1, 2].map((k) => a[k] * (1 - t) ** 2 + 2 * b[k] * t * (1 - t) + c[k] * t * t), r = (t) => ra + (rb - ra) * t ** .85; return cone('head', q(i / n), q((i + 1) / n), r(i / n), r((i + 1) / n), i ? .0015 : .014); });
export const antlers = () => mirror([
  ...Array.from({ length: 36 }, (_, i) => { const r = (t) => (.0205 * (1 - t) ** .72 + .0030) * (1 + .055 * Math.sin(t * 61) * (1 - t) + .10 * [.07, .42, .64, .82].reduce((s, k) => s + Math.exp(-(((t - k) / .022) ** 2)), 0)); return cone('head', beam(i / 36), beam((i + 1) / 36), r(i / 36), r((i + 1) / 36), .0020); }), // 主干：根粗梢细，一节一节微微鼓，分叉的地方有个结
  ball('head', [.778, 1.929, .0425], [.0262, .0080, .0254], .006, { rot: [18, 0, 12] }), ...Array.from({ length: 11 }, (_, i) => { const a = i / 11 * 2 * Math.PI, q = turn3(rot(18, 0, 12), [.0225 * Math.cos(a), .001 * (i % 3), .0218 * Math.sin(a)]); return ball('head', [.778 + q[0], 1.930 + q[1], .0425 + q[2]], [.0074, .0070, .0074], .005); }), // 角盘：根上一圈珠
  ...[.045, .095, .145, .20, .265, .34, .50, .57].map((t, i) => { const b = beam(t), a = i * 2.4 + .5, r = .0215 * (1 - t) ** .72; return ball('head', [b[0] + r * Math.cos(a), b[1], b[2] + r * Math.sin(a)], .0066 * (1 - .5 * t), .007); }), // 主干下半的小节瘤
  ...curve(beam(.07), [.835, 1.985, .098], [.872, 2.165, .090], .0150, .0028), ...curve(beam(.42), [.500, 2.200, .290], [.428, 2.355, .292], .0128, .0026), ...curve(beam(.64), [.440, 2.450, .292], [.392, 2.590, .240], .0102, .0023), ...curve(beam(.82), [.555, 2.600, .240], [.612, 2.735, .212], .0076, .0020),
]);
const big = (list) => list.map((p) => (p.kind ? { ...p, c: onHead(p.c), rad: p.rad.map((v) => v * BIG) } : { ...p, a: onHead(p.a), b: onHead(p.b), ra: p.ra * BIG, rb: p.rb * BIG, k: p.k * BIG }));
export const eyes = EYES.map(onHead), EYE = .0242 * BIG;
// 睫毛：上眼睑边上一排往前往下弯的细毛，做成窄三角。回传 [根, 中, 尖] 的点
export const lashes = () => [1, -1].flatMap((s) => Array.from({ length: 15 }, (_, i) => { const a = (24 + i * 9) * Math.PI / 180, R = rot(...LID), t = i / 14, out = (r, up, o) => { const q = turn3(R, [-Math.cos(a) * r, Math.sin(a) * up, o]); return onHead([EYES[0][0] + q[0] + .0065, EYES[0][1] + q[1], s * (EYES[0][2] + q[2])]); }, l = .95 + .65 * Math.sin(Math.PI * (1 - t) * .8); return [out(.0200, .0148, .0185), out(.0222, .0170, .0185 + .0055 * l), out(.0245, .0186 + .003 * l, .0185 + .0090 * l)]; }));
export const parts = { coat: () => [...body(), ...legs(), ...big([...head(), ...ears()])], hoof: hoofs, horn: () => big(antlers()) };
export const deer = (pose, part) => field(parts[part](), pose ? bones(POSES[pose]) : {});
