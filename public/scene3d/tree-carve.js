// 静山寺 · 七宝行树的高精度形体（#783）：只算数字，不碰画面，放在 worker 里算。材质在 tree-material.js，装起来在 tree-hero.js。
// 一种树一份形体，同时画的几棵共用；金树银叶还是银树金叶由材质照配对染，不另做形体。叶、花、果各一小片几何，摆很多次；都是真的形状，不用镂空的图。
// 三种外形照场景里现在那几棵（换时不跳）：row 忉利天（traya-plants.js 的 CLUMPS）、grove 兜率天（tushita-nature.js 的 tree）、tala 须弥山的多罗树（scripts/sumeru-kit.py 的 tala）。
// 根脊、接缝的金圈、錾的卷草、叶的样子经文没有写，是设计。长阿含的网和铃在栏楯上，不在树上，所以树上没有。
import { Profile, Shape, TAU, add, circle, clamp, cross, maps, mix, mul, smooth, sub, unit } from './carve-kit.js';

const { cos, sin, sqrt, hypot, round, max, min, abs, PI } = Math;
export const LAYERS = ['grain', 'scroll', 'diaper'];
const cast = { c: 0xffffff, k: 'metal' }, chased = (map, rep = 1) => ({ c: 0xffffff, k: 'metal', map, rep }), worn = { c: 0xffffff, k: 'bright' };

// ---------- 三种树的骨架：主干走哪里、多粗；几团叶在哪里、多大；枝从哪里起 ----------
const ROW = [[0, 4.7, 0, .95], [.95, 3.7, .2, .9], [-.75, 3.95, .7, .85], [-.35, 3.4, -.95, .9], [.55, 4.1, -.75, .75], [-1.05, 3.15, -.1, .7], [.2, 3.2, 1.05, .75]];
const GROVE = [-.1302, .8446, 2.3353, 2.8921, 4.1299, 5.1616]; // 六根大枝朝哪里
export const FORMS = {
  row: {
    trunk: [[0, 0, 0, .27], [.05, .7, .02, .17], [-.04, 1.9, .05, .14], [.05, 3, 0, .1], [0, 4.4, 0, .035]], flare: .22, ridges: 6, seams: [.62, 1.5, 2.3], flat: .66, reach: 1.09, leaf: .25, face: .5,
    clumps: ROW, limbs: ROW.slice(1).map(([x, y, z], i) => [[0, y - 1.7 + i * .06, 0, .09], [x * .62, y - .75, z * .62, .06], [x, y - .3, z, .028]]),
  },
  grove: {
    trunk: [[0, -.4, 0, .92], [.25, 3.2, .1, .55], [-.15, 6.2, .2, .48], [.1, 9, 0, .26], [0, 12, 0, .1]], flare: .01, ridges: 7, seams: [2.15, 3.45, 4.8], flat: .62, reach: 1.2, leaf: .78, face: .8,
    clumps: [[0, 12.4, 0, 3.7], ...GROVE.map((a, i) => (i % 2 ? [cos(a) * 4.4, 9, sin(a) * 4.4, 2.9] : [cos(a) * 3.3, 11, sin(a) * 3.3, 2.7]))],
    limbs: GROVE.map((a, i) => { const d = i % 2 ? 4.4 : 3.3, h = i % 2 ? 9 : 11; return [[0, 5.2 + i * .35, .1, .3], [cos(a) * d * .45, h - 2.2, sin(a) * d * .45, .2], [cos(a) * d * .92, h - .8, sin(a) * d * .92, .085]]; }),
  },
  tala: { crown: [[8, 0, -.55, 1.0, 1.35], [8, .12, -.12, 1.15, 1.45], [7, .2, .35, 1.0, 1.35], [5, .25, .85, .8, 1.2]] },
};
const COUNT = { // 一棵画多少：叶、花、果，和小枝几根
  row: [{ twigs: 112, leaves: 1930, flowers: 32, fruits: 20 }, { twigs: 58, leaves: 1290, flowers: 14, fruits: 10 }],
  grove: [{ twigs: 126, leaves: 1930, flowers: 32, fruits: 20 }, { twigs: 60, leaves: 1290, flowers: 14, fruits: 10 }],
};

let seed = 1; export const reseed = (n) => { seed = n; }; // 昼度树（day-carve.js）也用这几样
export const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; export const span = (a, b) => a + (b - a) * rnd();
// 经过每个点的顺滑的线，[x, y, z, 半径]
export const flow = (P, t) => { const s = clamp(t) * (P.length - 1), i = min(P.length - 2, Math.floor(s)), f = s - i, at = (k) => P[clamp(k, 0, P.length - 1)], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return b.map((_, k) => (k === 3 ? mix(b[3], c[3], f) : .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3))); };
const line = (P, n) => Array.from({ length: n + 1 }, (_, i) => flow(P, i / n));
export const limb = (m, P, n, sides, ink, ao) => { const L = line(P, n); m.tube(L.map((p) => p.slice(0, 3)), L.map((p) => p[3]), ink, sides, { ao }); };
// 一圈箍：两道细线夹一道鼓出来的，朝 d
function collar(m, p, d, r, h, n, low) {
  const y = unit(d), x = unit(cross(y, abs(y[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), P = low ? new Profile(r * .96, -h, worn).to(r * 1.2, 0).to(r * .96, h) : new Profile(r * .96, -h, worn).to(r * 1.1, -h * .9).to(r * 1.1, -h * .62).bow(0, h * 1.24, r * .13, 3).to(r * 1.1, h * .9).to(r * .96, h);
  m.at({ o: p, x, y, z: cross(x, y) }, () => m.sweep(P, circle(n)));
}

// ---------- 一片叶：根在原点，往 +y 长 1，宽 WIDE，面朝 +z；中脉处折起来，尖往下弯。uv = (横着多远 −1…1, 从根到尖) ----------
export const WIDE = .62, LEAF = { hero: [.3, 1, .68, .62], mid: [.36, 1, .68, .5] }; // 叶边：在 v1 处宽 w1、v2 处宽 w2，根和尖收成一点。着色器照同样的边画叶缘
function leaf(low) {
  const m = new Shape(), [v1, w1, v2, w2] = low ? LEAF.mid : LEAF.hero, id = [], put = (u, v) => m.v([u * WIDE / 2, v, .16 * WIDE * abs(u) + .1 * sin(v * PI) - .3 * v ** 2.4], [-u * .45, .62 * v - .2, 1], u, v, cast); // 两半往上翘一点
  const row = (v, w) => [-w, 0, w].map((u) => put(u, v)), O = put(0, 0), A = row(v1, w1), E = put(0, 1); m.tri(O, A[1], A[0]).tri(O, A[2], A[1]);
  if (low) m.tri(A[0], A[1], E).tri(A[1], A[2], E); else { const B = row(v2, w2); for (const k of [0, 1]) m.tri(A[k], A[k + 1], B[k + 1]).tri(A[k], B[k + 1], B[k]); m.tri(B[0], B[1], E).tri(B[1], B[2], E); }
  return m;
}
// 一朵花：三重瓣，里面一颗蕊。根在原点，朝 +y 开，半径约 1。uv 的 u 加 4：第几重
function flower(low) {
  const m = new Shape(), rings = low ? [[6, 1, .2, .30], [5, .62, .75, .24]] : [[7, 1, .12, .27], [7, .8, .62, .25], [5, .52, 1.05, .2]];
  rings.forEach(([n, L, up, w], k) => { for (let i = 0; i < n; i++) {
    const a = (i + k * .5) / n * TAU, d = [cos(a), 0, sin(a)], s = [-sin(a), 0, cos(a)], at = (u, v) => { const r = L * (.1 + .9 * v * cos(up * (1 - .35 * v))), y = L * v * sin(up) + .12 * k - .12 * v * v * (k ? .5 : 1.4) + abs(u) * .07; return m.v(add(mul(d, r), add(mul(s, u * w * 1.9), [0, y, 0])), add([0, 1, 0], d, -up), u + 4 * (k + 1), v, cast, mix(.5, 1, v)); };
    if (low) { const q = [at(0, 0), at(-.5, .55), at(0, 1), at(.5, .55)]; m.tri(q[0], q[1], q[2]).tri(q[0], q[2], q[3]); continue; }
    const o = at(0, 0), A = [-.5, 0, .5].map((u) => at(u, .52)), e = at(0, 1); m.tri(o, A[0], A[1]).tri(o, A[1], A[2]).tri(A[0], e, A[1]).tri(A[1], e, A[2]);
  } });
  m.at({ o: [0, .22, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => m.ball(.17, worn, low ? 5 : 8, low ? 2 : 3, { half: true })); return m;
}
// 果：挂着的一颗，上面有蒂；七道浅棱，往 −y 垂
function fruit(low, squat = false) {
  const m = new Shape(), n = low ? 6 : 12, k = low ? 4 : 5, S = squat ? [.9, 1.0] : [.62, 1.1];
  m.sheet(n, k, (u, v) => { const a = u * TAU, b = v * PI, r = sin(b) ** .85 * S[0] * (1 - .16 * v) * (low ? 1 : 1 + .04 * cos(a * 6)), y = -.28 - S[1] * (1 - cos(b)) / 2 * 1.5; return { p: [cos(a) * r, y, sin(a) * r], n: unit([cos(a) * sin(b), cos(b) * .8, sin(a) * sin(b)]), uv: [u + 20, v], ao: mix(.55, 1, smooth(0, .3, v)) }; }, { ink: worn, wrap: true, flip: true });
  const c = low ? 4 : 6; for (let i = 0; i < c; i++) { const a = i / c * TAU, P = (r, y, t) => [cos(a + t) * r, y, sin(a + t) * r], q = [P(.05, -.2, 0), P(.3, -.24, .42), P(.56, -.42, 0), P(.3, -.24, -.42)].map((p) => m.v(p, [p[0], 1, p[2]], 16, .5, cast)); m.tri(q[0], q[1], q[2]).tri(q[0], q[2], q[3]); } // 蒂
  if (!low) m.tube([[0, 0, 0], [.02, -.25, 0]], [.035, .05], cast, 4); return m;
}
// 多罗树的一片扇叶：柄从 −z 来，瓣往 +z 张开，一瓣一瓣折着；r = 1。uv 的 u：谷 −1、脊 1，加 10
function fan(low) {
  const m = new Shape(), n = low ? 12 : 26, H = .52, at = (a, k) => [sin(a * 1.75) * .78 * k, (-H * abs(a) ** 1.6 * .8 - H * .35 * cos(a * 1.5)) * k ** 1.5, .06 + (.36 + .62 * cos(a * 1.45)) * k];
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { // 一瓣两半：外边是谷，中间是脊
    const a0 = -1 + 2 * (i + .5 + s * .5) / n, a1 = -1 + 2 * (i + .5) / n, up = (p, k, v) => add(p, [0, 1, 0], v * .06 * k ** .8), K = low ? [0, .82] : [0, .5, .84], g = K.map((k) => [up(at(a0, k), k, -1), up(at(a1, k), k, 1)]), tip = at(a1, 1.03);
    const nn = unit(cross(sub(g.at(-1)[0], g.at(-1)[1]), sub(tip, g.at(-1)[1]))), N = nn[1] < 0 ? mul(nn, -1) : nn, id = g.map((q, j) => q.map((p, e) => m.v(p, N, 10 + (e ? 1 : -1), K[j], cast, mix(.55, 1, K[j]) * (e ? 1 : .75)))), T = m.v(tip, N, 11, 1, cast);
    for (let j = 0; j + 1 < id.length; j++) { if (j) m.tri(id[j][0], id[j][1], id[j + 1][1]); m.tri(id[j][0], id[j + 1][1], id[j + 1][0]); } m.tri(id.at(-1)[0], id.at(-1)[1], T);
  }
  m.tube([[0, -.02, -.74], [0, .0, -.35], [0, -.01, .1]], [.05, .034, .03], worn, low ? 3 : 6, { flat: .6 }); return m;
}

// 摆在哪里：根的位置 o、往哪里长 y、面朝哪里 z、多大 s；mark = 朝树冠外的方向、有多暗；kin = 哪一枝的（众宝树一枝一种）
export class Crowd {
  constructor() { this.m = []; this.mark = []; this.kin = []; }
  put(o, y, z, s, out, ao, kin) { y = unit(y); const x = unit(cross(y, z)), n = cross(x, y); this.m.push(...mul(x, s), 0, ...mul(y, s), 0, ...mul(n, s), 0, ...o, 1); this.mark.push(...unit(out).map((v) => round(v * 127)), round(clamp(ao) * 127)); this.kin.push(kin); }
  done() { return { at: new Float32Array(this.m), mark: Int8Array.from(this.mark), kin: Uint8Array.from(this.kin) }; }
}

function spread(form, low) { // 有枝有团的两种
  const F = FORMS[form], C = COUNT[form][+low], wood = new Shape(), leaves = new Crowd(), flowers = new Crowd(), fruits = new Crowd(), big = F.leaf / .25, N = (a, b) => (low ? b : a), top = F.trunk.at(-1)[1], y0 = F.trunk[0][1];
  // ---------- 干：几道根脊从土里起来，慢慢扭着往上、越来越浅；三道箍，箍和箍之间錾一段卷草 ----------
  const path = (t) => flow(F.trunk, t), at = (y) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const c = (a + b) / 2; path(c)[1] < y ? a = c : b = c; } return (a + b) / 2; };
  const cuts = [0, ...F.seams.map(at), at(top * .72), 1], sides = N(42, 16), rows = N([10, 6, 6, 5, 2], [4, 2, 2, 2, 1]);
  const skin = (a, t) => { const p = path(t), h = (p[1] - y0) / big, k = .5 + .5 * cos(F.ridges * (a + h * .16)), deep = mix(.34, .10, smooth(0, 1.1, h)) * (1 - smooth(2, 3.6, h)), foot = F.flare * big * Math.exp(-h / .13); return [p, p[3] * (1 - deep * (1 - k ** .8)) + foot * k * k, mix(1 - deep * 1.9, 1, k)]; };
  wood.tag('trunk', () => { for (let c = 0; c + 1 < cuts.length; c++) {
    const lace = c === 1 || c === 2, turns = (c === 1 ? 2 : 1) * (form === 'grove' ? 2 : 1), len = path(cuts[c + 1])[1] - path(cuts[c])[1], girth = path(cuts[c])[3] * TAU;
    wood.sheet(sides, rows[c], (u, v) => { const t = mix(cuts[c], cuts[c + 1], c ? v : v ** 1.6), a = u * TAU, [p, r, ao] = skin(a, t); return { p: [p[0] + cos(a) * r, p[1], p[2] + sin(a) * r], uv: lace ? [v * len / girth * turns * 1.0, u * turns] : [p[1] * (form === 'grove' ? 1 : 1.6), u * (form === 'grove' ? 3 : 1)], ao: ao * (c > 2 ? .8 : 1) }; }, { ink: lace ? chased('scroll') : cast, wrap: true, flip: false });
  } });
  wood.tag('seams', () => { for (const [i, y] of F.seams.entries()) { const [p, r] = skin(0, at(y)), q = path(at(y) + .01); collar(wood, p.slice(0, 3), sub(q, p).slice(0, 3), r * 1.02, .035 * big * (i ? 1 : 1.25), N(24, 14), low); } });
  // ---------- 枝：从干上斜着起，到半路往上弯，托着一团叶；起的地方一圈箍 ----------
  const inside = (p, but) => F.clumps.some(([x, y, z, r], i) => i !== but && hypot((p[0] - x) / r, (p[1] - y) / (r * F.flat), (p[2] - z) / r) < .74), hearts = [];
  wood.tag('limbs', () => {
    F.limbs.forEach((L) => { const P = L.map((q) => [...q]); P[0][0] += path(at(P[0][1]))[0]; P[0][2] += path(at(P[0][1]))[2]; P.splice(1, 0, flow(P, .11)); P[0][3] *= .4; limb(wood, P, N(8, 4), N(9, 5), cast, .85); const p = flow(P, .4), q = flow(P, .44); collar(wood, p.slice(0, 3), sub(q, p).slice(0, 3), p[3] * 1.04, .026 * big, N(9, 5), true); });
    F.clumps.forEach(([x, y, z, r], i) => { const end = i ? F.limbs[i - 1].at(-1) : [...path(1).slice(0, 3), F.trunk.at(-1)[3]], n = low ? 3 : i ? 5 : 7, tips = []; for (let j = 0; j < n; j++) { const a = j / n * TAU + i * 1.3, up = (j % 2 ? .3 : -.12) * r, e = [x + cos(a) * r * .5, y + up, z + sin(a) * r * .5]; limb(wood, [[...end.slice(0, 3), end[3] * .95], [mix(end[0], e[0], .5), mix(end[1], e[1], .35), mix(end[2], e[2], .5), end[3] * .7], [...e, .011 * big]], N(3, 2), N(5, 3), cast, .7); tips.push(e); } tips.push([x, y + r * .15, z]); hearts.push(tips); });
  });
  // ---------- 小枝：伸到这一团的外面；叶在枝的外半段两边错着长，枝头三片；朝天的枝头开花，底下的挂果 ----------
  const share = F.clumps.reduce((s, c) => s + c[3] ** 2, 0), twigs = [];
  F.clumps.forEach(([x, y, z, r], i) => { const n = round(C.twigs * 1.32 * r * r / share); for (let j = 0; j < n; j++) { const h = 1 - (j + .5) / n * 1.86, q = sqrt(1 - h * h), a = j * 2.39996 + i, d = [cos(a) * q, h, sin(a) * q], k = F.reach * span(.8, .92), e = [x + d[0] * r * k, y + d[1] * r * k * F.flat, z + d[2] * r * k]; if (!inside(e, i)) twigs.push({ i, d, e, r }); } });
  const per = C.leaves / twigs.length; let owed = 0;
  wood.tag('twigs', () => twigs.forEach(({ i, d, e, r }, w) => {
    const root = hearts[i].reduce((a, b) => (hypot(...sub(b, e)) < hypot(...sub(a, e)) ? b : a)), mid = add(mul(add(root, e), .5), [0, r * .1, 0]), P = [[...root, .012 * big], [...mid, .009 * big], [...e, .004 * big]], out = unit([d[0], d[1] / F.flat * .8 + .15, d[2]]), kin = w % 7, shade = mix(.62, 1, smooth(-.9, .5, d[1]));
    limb(wood, P, N(3, 1), 3, cast, .65); owed += per; const n = Math.floor(owed); owed -= n;
    for (let k = 0; k < n; k++) {
      const end = k > n - 4, t = end ? .97 : .3 + .66 * k / max(1, n - 4), p = flow(P, t).slice(0, 3), way = unit(sub(flow(P, min(1, t + .05)), flow(P, t - .05)).slice(0, 3)), side = unit(cross(way, out)), lift = cross(side, way), a = end ? (k - n + 2) * .95 : (k & 1 ? 1 : -1) * span(.9, 1.35) , b = k * 1.9 + span(-.4, .4);
      let y = add(add(mul(way, cos(a)), side, sin(a)), lift, .38 * sin(b)); y = add(y, [0, 1, 0], -.22); const z = add(add(mul(out, F.face), [0, 1, 0], .45), [span(-1, 1), span(-1, 1), span(-1, 1)], .42), s = F.leaf * span(.8, 1.16) * (low ? 1.36 : 1);
      leaves.put(add(p, y, F.leaf * .04), y, z, s, out, shade * mix(.5, 1, smooth(.3, .95, t)) * span(.88, 1), kin);
    }
  }));
  const pick = (list, n) => Array.from({ length: min(n, list.length) }, (_, k) => list[Math.floor((k + .5) / min(n, list.length) * list.length)]), up = twigs.map((q, w) => ({ ...q, w })).filter((q) => q.d[1] > -.35), down = twigs.map((q, w) => ({ ...q, w })).filter((q) => q.d[1] < .25);
  for (const { d, e, w } of pick(up, C.flowers)) { const out = unit([d[0], d[1] + .35, d[2]]); flowers.put(add(e, out, F.leaf * .24), out, cross(out, [.3, .2, .9]), F.leaf * span(.72, .92) * (low ? 1.15 : 1), out, 1, w % 7); }
  for (const { d, e, r, w } of pick(down, C.fruits)) { const p = add(e, [d[0] * -.12 * r, -.05 * r, d[2] * -.12 * r]); fruits.put(p, [span(-.12, .12), 1, span(-.12, .12)], [sin(w), 0, cos(w)], F.leaf * span(.34, .46), [d[0], -.4, d[2]], .8, w % 7); }
  return { wood, leaf: leaf(low), flower: flower(low), fruit: fruit(low), crowds: { leaf: leaves, flower: flowers, fruit: fruits } };
}

function tala(low) { // 多罗树：干一节一节，扇叶照现在那棵的二十八片；叶底下一圈果，垂下五串花
  const wood = new Shape(), leaves = new Crowd(), flowers = new Crowd(), fruits = new Crowd(), N = (a, b) => (low ? b : a), n = N(30, 12);
  const P = new Profile(.34, 0, chased('diaper', 2)); P.to(.30, .12).to(.26, .3); for (let i = 0; i < 9; i++) { const y = .5 + i * .62, r = .205 - i * .007; P.to(r, y, chased('diaper', 2)); if (low) P.to(r + .03, y + .06, worn).to(r - .012, y + .12); else P.to(r + .022, y + .012, worn).bow(0, .06, .012, 3).to(r + .004, y + .095).to(r - .006, y + .11); } P.to(.15, 6.3, chased('diaper', 2)).to(.02, 6.42, cast);
  wood.tag('trunk', () => { const rings = circle(n); wood.sweep(P, rings, { uv: 1, turns: 2 }); });
  if (!low) wood.tag('feet', () => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, d = [cos(a), 0, sin(a)]; wood.tube([[d[0] * .22, .34, d[2] * .22], [d[0] * .30, .14, d[2] * .30], [d[0] * .335, 0, d[2] * .335]], [.02, .045, .05], cast, 6); } });
  let i = 0; FORMS.tala.crown.forEach(([cnt, y, tilt, stalk, r], lay) => { for (let j = 0; j < cnt; j++, i++) {
    const a = TAU * (j + lay * .37) / cnt, t = tilt + .16 * sin(j * 5.1 + lay), o = [sin(a), 0, cos(a)], Z = add(mul(o, cos(t)), [0, 1, 0], sin(t)), Y = add(mul(o, -sin(t)), [0, 1, 0], cos(t)), at = add(add([0, 6.1 + y, 0], Z, stalk), Y, .03);
    leaves.put(at, Y, Z, r, add(Z, [0, .4, 0]), mix(.6, 1, smooth(-.6, .5, tilt)), i % 7); // y 朝叶面、z 往外
  } });
  wood.tag('sheath', () => { for (let j = 0; j < N(16, 6); j++) { const a = j * 2.4, y = 5.75 + .55 * j / N(16, 6), d = [cos(a), 0, sin(a)]; wood.tube([add([0, y, 0], d, .13), add([0, y + .12, 0], d, .24), add([0, y + .3, 0], d, .27)], [.06, .05, .012], cast, N(6, 3), { ao: .7 }); } }); // 旧叶柄的根
  for (let j = 0; j < N(11, 6); j++) { const a = j * TAU / N(11, 6) + .3; fruits.put([.36 * cos(a), 5.98 - .15 * (j % 2), .36 * sin(a)], [cos(a) * -.35, 1, sin(a) * -.35], [sin(a), 0, -cos(a)], .19, [cos(a), -.2, sin(a)], .85, j % 7); }
  wood.tag('spikes', () => { for (let j = 0; j < 5; j++) { const a = j * TAU / 5 + .9, d = [cos(a), 0, sin(a)], P = [[...add([0, 6.05, 0], d, .1), .028], [...add([0, 6.0, 0], d, .62), .022], [...add([0, 5.5, 0], d, .92), .016], [...add([0, 4.95, 0], d, .98), .006]]; limb(wood, P, N(8, 3), N(5, 3), cast, .8); const m = N(9, 4); for (let k = 0; k < m; k++) { const p = flow(P, .42 + .56 * k / m).slice(0, 3), b = k * 2.4 + j, q = unit([cos(b), -.25, sin(b)]); flowers.put(add(p, q, .02), q, [0, 1, .1], span(.1, .13) * (low ? 1.3 : 1), add(d, q), .9, j); } } });
  return { wood, leaf: fan(low), flower: flower(low), fruit: fruit(low, true), crowds: { leaf: leaves, flower: flowers, fruit: fruits } };
}

export function carve(low = false, form = 'row', size = low ? 256 : 512) { // size：花纹一张多大
  seed = 19; const made = form === 'tala' ? tala(low) : spread(form, low), out = { form, low, parts: {}, crowds: {}, map: maps(size, LAYERS), stats: { ...made.wood.stats } }; let faces = made.wood.faces;
  out.parts.wood = made.wood.done(); for (const k of ['leaf', 'flower', 'fruit']) { const n = made.crowds[k].kin.length; out.parts[k] = made[k].done(); out.crowds[k] = made.crowds[k].done(); out.stats[k] = `${n} × ${made[k].faces}`; faces += n * made[k].faces; }
  out.stats.faces = faces; return out;
}
