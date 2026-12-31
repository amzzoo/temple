// 静山寺 · 四色莲花和化乐天宝莲的高精度形体（#783）：只算数字，不碰画面，放在 worker 里算。材质 lotus-material.js，装起来 lotus-hero.js。
// 四种花、莲蓬、荷叶各一份形体，摆很多次。一朵花同一张网、三个样子：苞、半开、盛开，着色器照 open（0…1）在中间算，所以苞、半开、盛开、慢慢开合都是同一份。
// 花名、颜色照经（长阿含十八、起世六）；「葉細陿長」（慧琳卷三，优钵罗）；瓣数、瓣形、莲蓬、荷叶的样子是设计。
// 单位：盛开时花半径 1（宝莲是米）。原点在花托底；茎从原点往下，长短和弯由着色器照每一朵算。
import { TAU, clamp, cross, mix, smooth, unit } from './carve-kit.js';
import { reseed, rnd, span } from './tree-carve.js';

const { cos, sin, sqrt, abs, PI, max, min, hypot } = Math, RAD = PI / 180;
export const KINDS = ['utpala', 'padma', 'kumuda', 'pundarika'], NAMES = ['優缽羅', '缽頭摩', '俱物頭', '分陀利'], PARTS = [...KINDS, 'pod', 'leaf'];
// 顶点上的记号（aKind.x）：瓣、萼、蕊丝、蕊头、花托的边、花托的面、茎、叶、莲子、金、宝珠
export const T = { petal: 0, sepal: 1, thread: 2, anther: 3, cone: 4, crown: 5, stalk: 6, leaf: 7, seed: 8, gold: 9, pearl: 10, stone: 11 };

// ---------- 网：三个样子（盛开、半开、苞）一起往下写，三角形只有一份 ----------
export class Net {
  constructor(states = 3) { this.S = states; this.p = Array.from({ length: states }, () => []); this.n = this.p.map(() => []); this.uv = []; this.k = []; this.i = []; }
  // f(u, v, 哪个样子) → 点；u 横、v 纵，都是 0…1。正面朝 du × dv；flip 反过来
  grid(nu, nv, f, uv, kind, flip = false) {
    const w = nu + 1, base = this.uv.length / 2, G = this.p.map((_, s) => { const g = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) g.push(f(i / nu, j / nv, s)); return g; }), at = (g, i, j) => g[clamp(j, 0, nv) * w + clamp(i, 0, nu)];
    const ring = hypot(...at(G[0], 0, nv >> 1).map((v, k) => v - at(G[0], nu, nv >> 1)[k])) < 1e-6; // 一圈接起来的：接缝两边的法线要一样
    G.forEach((g, s) => { for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const q = at(g, i, j), side = (jj) => { const a = ring && i === 0 ? at(g, nu - 1, jj) : at(g, i - 1, jj), b = ring && i === nu ? at(g, 1, jj) : at(g, i + 1, jj); return b.map((v, k) => v - a[k]); }; let du = side(j); if (hypot(...du) < 1e-7) du = side(j ? j - 1 : 1);
      const lo = at(g, i, j - 1), hi = at(g, i, j + 1); let n = cross(du, hi.map((v, k) => v - lo[k])); if (flip) n = n.map((v) => -v); this.p[s].push(...q); this.n[s].push(...unit(n));
    } });
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { this.uv.push(...uv(i / nu, j / nv)); this.k.push(...kind(i / nu, j / nv)); }
    const same = (a, b) => G[0][a].every((v, k) => abs(v - G[0][b][k]) < 1e-7), put = (a, b, c) => { if (same(a, b) || same(b, c) || same(a, c)) return; this.i.push(base + a, base + (flip ? c : b), base + (flip ? b : c)); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; put(a, d, c); put(a, b, d); } return this;
  }
  lathe(n, rows, type, { at = [0, 0, 0], ao = 1, r = 0, wave = null } = {}) { return this.grid(n, rows.length - 1, (u, v) => { const [R, y] = rows[Math.round(v * (rows.length - 1))], a = u * TAU, q = wave ? wave(a, v) : 1; return [at[0] + cos(a) * R * q, at[1] + y, at[2] + sin(a) * R * q]; }, (u, v) => [u, v], () => [type, r, ao, 0], true); }
  get faces() { return this.i.length / 3; }
  done() {
    const s16 = (a) => Int16Array.from(a, (v) => Math.round(v * 32767)), [open, half = open, bud = open] = this.p, [a, b = a, c = a] = this.n, out = { position: new Float32Array(open), normal: s16(a), uv: new Float32Array(this.uv), kind: Uint8Array.from(this.k, (v, i) => (i % 4 ? Math.round(clamp(v) * 255) : v)), index: new Uint16Array(this.i) };
    return this.S > 1 ? Object.assign(out, { half: new Float32Array(half), bud: new Float32Array(bud), half_n: s16(b), bud_n: s16(c) }) : out;
  }
}

// ---------- 一片瓣：从花托边上起，先往外、再往上收。E 是一路上仰多少度（根 → 尖），三个样子各一对 ----------
// tip：[从哪里开始收, 收得多急, 尖还是圆（1 尖、2 圆）, 瓣尖留多宽]；cup：盛开时两边往里拢多少
const width = (v, [m, k, j, blunt = 0], foot) => (foot + (1 - foot) * smooth(0, .5, v)) * (v <= m ? 1 : mix(blunt, 1, max(0, 1 - ((v - m) / (1 - m)) ** k) ** (1 / j)));
function run(L, r0, y0, [a, b], n, pow = 1.15) { const out = [[r0, y0, a]], M = 12; let r = r0, y = y0; for (let j = 1; j <= n; j++) { for (let q = 0; q < M; q++) { const e = (a + (b - a) * ((j - 1 + (q + .5) / M) / n) ** pow) * RAD; r += cos(e) * L / n / M; y += sin(e) * L / n / M; } out.push([r, y, a + (b - a) * (j / n) ** pow]); } return out; }
const solve = (f, lo, hi, want) => { const up = f(hi) > f(lo); for (let i = 0; i < 30; i++) { const c = (lo + hi) / 2; (f(c) < want) === up ? lo = c : hi = c; } return (lo + hi) / 2; };
export function petal(m, { a, L, w, r0, y0, E, tip, foot = .34, cup, type = T.petal, ring = 0, nu, nv, wave = .01, ao = 1, top = 0 }) {
  const id = rnd(), ph = rnd() * TAU, lean = span(-1, 1) * .05, d = [cos(a), 0, sin(a)], s = [-sin(a), 0, cos(a)], low = type === T.sepal ? 47.5 : 52, shut = E[2] ?? [low, solve((q) => run(L, r0, y0, [low, q], 9)[9][0], 90, 175, .012 + top)], M = nv * 4, way = [E[0], E[1], shut].map((e) => run(L, r0, y0, e, M)), blunt = tip[3] ?? 0;
  m.grid(nu, nv, (u, v, k) => {
    const x = u * 2 - 1; v = 1 - (1 - v) ** 1.3; v *= 1 - blunt * .22 * x * x * v ** 4; const f = min(M - 1e-6, v * M), j = Math.floor(f), [r, y, deg] = way[k][j].map((q, c) => mix(q, way[k][j + 1][c], f - j)), e = deg * RAD, half = w * width(v, tip, foot) * x, bend = mix(cup / w, 1 / max(r, w * .42), [0, .45, .92][k]) * mix(1, .8, v), q = clamp(half * bend, -2.6, 2.6), side = abs(bend) < 1e-4 ? half : sin(q) / bend, up = (abs(bend) < 1e-4 ? 0 : (1 - cos(q)) / bend) + wave * L * x * x * sin(v * 7 + ph + x * 2) * [1, .5, 0][k] - .012 * L * (1 - x * x) * smooth(.1, .5, v) * [1, .6, 0][k];
    const o = r - sin(e) * up, h = y + cos(e) * up, z = side + lean * L * v * v * [1, .5, 0][k]; return [d[0] * o + s[0] * z, h, d[2] * o + s[2] * z];
  }, (u, v) => [u * 2 - 1, 1 - (1 - v) ** 1.3], (u, v) => [type, ring, ao * mix(.34, 1, smooth(0, .45, v)), id]); return way[0][M];
}

// ---------- 四种花。每一圈：[几片, 长, 半宽, 盛开的 E, 半开的 E] ----------
// 优钵罗：细长尖瓣，张开像一颗星；钵头摩：又宽又大的瓣，一只敞口的碗；俱物头：圆头的短瓣往里收，圆圆一团；分陀利：一层压一层，瓣最多，开到最满（「處中盛時名分陀利」）
const FORMS = {
  utpala: { tip: [.30, 1.35, 1], foot: .42, cup: .5, wave: .010, rings: [[4, 1.0, .150, [12, 34], [38, 74], T.sepal], [8, 1.0, .150, [22, 46], [44, 78]], [8, .92, .150, [38, 62], [54, 84]], [6, .78, .125, [50, 74], [64, 92]]], grid: [[6, 8], [2, 6]], heart: { cone: 0, threads: 64, long: .34, lift: [62, 88] } },
  padma: { tip: [.52, 2.1, 1.12], foot: .30, cup: .62, wave: .014, rings: [[5, .96, .335, [-4, 44], [30, 92]], [6, 1.0, .355, [10, 62], [40, 96]], [6, .92, .335, [22, 70], [50, 100]], [5, .76, .27, [34, 78], [60, 106]]], grid: [[6, 8], [4, 4]], heart: { cone: .2, threads: 96, long: .25, lift: [28, 66] } },
  kumuda: { tip: [.58, 2.4, 1.7, .30], foot: .46, cup: .8, wave: .006, rings: [[5, .84, .28, [-2, 74], [40, 108]], [7, .84, .285, [12, 88], [48, 112]], [7, .78, .265, [24, 88], [56, 116]], [6, .66, .225, [32, 78], [66, 118]], [4, .5, .18, [40, 70], [74, 122]]], grid: [[8, 6], [2, 5]], heart: { cone: 0, threads: 48, long: .36, lift: [52, 88] } },
  pundarika: { tip: [.42, 1.7, 1.05], foot: .36, cup: .55, wave: .010, rings: [[10, 1.0, .215, [-14, 8], [26, 70]], [12, .97, .215, [2, 30], [36, 80]], [12, .87, .195, [17, 48], [46, 88]], [11, .73, .165, [27, 58], [56, 94]], [9, .56, .13, [36, 66], [66, 98]]], grid: [[4, 6], [2, 4]], heart: { cone: .13, threads: 60, long: .23, lift: [40, 80] } },
};
function heart(m, { cone, threads, long, lift }, low, r0) { // 花心：莲蓬（或一小片花盘）、一圈蕊，合着的时候蕊收在里面
  const n = low ? 6 : 14, R = cone || .09, H = cone ? cone * 1.05 : .05; m.lathe(n, [[R * .52, 0], [R * .7, H * .5], [R, H * .96], [R * .985, H]], T.cone, { ao: .8 }).lathe(n, [[R * .985, H], [.0001, H * 1.05]], T.crown);
  const N = low ? Math.round(threads * .22) : threads; for (let i = 0; i < N; i++) {
    const a = i * 2.39996, q = (i + .5) / N, r = (R * .8 + .03) * (cone ? 1 : .55 + .6 * sqrt(q)), y = cone ? .02 + H * .28 * (i % 3) / 2 : .02, l = long * span(.82, 1.12), d = [cos(a), 0, sin(a)], s = [-sin(a), 0, cos(a)], id = rnd(), thin = .009 * (low ? 2 : 1), fat = .017 * (low ? 1.7 : 1), E = [mix(lift[0], lift[1], (i % 5) / 4) + span(-6, 6), 74, 86];
    const at = (t, x, k) => { const e = (E[k] + 14 * t) * RAD, c = l * t, z = [1, .8, .4][k]; return [d[0] * (r * z + cos(e) * c) + s[0] * x, y + sin(e) * c, d[2] * (r * z + cos(e) * c) + s[2] * x]; };
    m.grid(1, 1, (u, v, k) => at(v * .72, (u - .5) * 2 * thin, k), (u, v) => [u, v], (u, v) => [T.thread, q, mix(.35, .9, v), id]);
    if (low) m.grid(1, 1, (u, v, k) => at(.7 + v * .3, (u - .5) * 2 * fat * (1 - v), k), (u, v) => [u, v], () => [T.anther, q, 1, id]);
    else m.grid(3, 2, (u, v, k) => { const p = at(.68 + .32 * v, 0, k), b = u * TAU, w = v === .5 ? fat : .0001; return [p[0] + (s[0] * cos(b) + d[0] * sin(b)) * w, p[1] + sin(b) * w * .3, p[2] + (s[2] * cos(b) + d[2] * sin(b)) * w]; }, (u, v) => [u, v], () => [T.anther, q, 1, id], true);
  }
}
const stalk = (m, low) => m.grid(low ? 3 : 6, low ? 3 : 6, (u, v) => { const a = u * TAU; return [cos(a), -v, sin(a)]; }, (u, v) => [u, v], () => [T.stalk, 0, 1, 0]); // 茎：真正的位置在着色器里（长短、弯、粗细）
export function flower(kind, low = false) {
  reseed(31 + KINDS.indexOf(kind)); const F = FORMS[kind], m = new Net(), [nu, nv] = F.grid[+low], cone = F.heart.cone || .09; let reach = 0;
  F.rings.forEach(([n, L, w, open, half, type = T.petal], r) => { const q = r / (F.rings.length - 1), base = mix(cone * .62 + .02, cone * .5, q); for (let i = 0; i < n; i++) {
    const a = (i + (r % 2 ? .5 : 0)) / n * TAU + r * .37 + span(-.05, .05), jog = span(-3.5, 3.5), end = petal(m, { a, L: L * span(.96, 1.03), w: w * span(.95, 1.05), r0: base, y0: .012 * r, E: [open.map((e) => e + jog + (i % 2 ? 2.5 : 0)), half.map((e) => e + jog * .6)], tip: F.tip, foot: F.foot, cup: F.cup, type, ring: q, nu, nv, wave: F.wave, ao: mix(1, .72, q * .6), top: (F.rings.length - 1 - r) * .012 + (type === T.sepal ? .03 : 0) }); reach = max(reach, end[0]);
  } });
  let top = 0; for (let i = 0; i < m.p[0].length; i += 3) top = max(top, hypot(m.p[0][i], m.p[0][i + 2])); const k = 1 / top; m.p.forEach((a) => a.forEach((v, i) => { a[i] = v * k; })); // 盛开正好半径 1
  heart(m, F.heart, low, 0); stalk(m, low); return m;
}

// ---------- 莲蓬：花瓣落尽，倒着的钟；平顶上一个个小窝，窝里一粒莲子；底下还挂着几根干的蕊 ----------
export function pod(low = false) {
  reseed(41); const m = new Net(1), n = low ? 8 : 20, rib = (a, v) => 1 + .022 * sin(a * 13) * v; m.lathe(n, low ? [[.05, 0], [.2, .22], [.34, .40], [.30, .43]] : [[.045, 0], [.09, .06], [.17, .17], [.26, .29], [.335, .385], [.345, .415], [.315, .435]], T.cone, { wave: rib, ao: .95 }).lathe(n, low ? [[.30, .43], [.0001, .445]] : [[.315, .435], [.18, .452], [.0001, .455]], T.crown, { wave: rib });
  const seeds = [[0, 1], [.125, 6], [.245, low ? 7 : 11]]; for (const [r, c] of seeds) for (let i = 0; i < (low && r === .125 ? 4 : c); i++) { const a = i / c * TAU + r * 9, id = rnd(), s = .036; m.grid(low ? 3 : 6, low ? 1 : 2, (u, v) => { const b = u * TAU, q = v * PI / 2; return [cos(a) * r + cos(b) * cos(q) * s, .436 + (r < .2 ? .014 : 0) + sin(q) * s * .85, sin(a) * r + sin(b) * cos(q) * s]; }, (u, v) => [u, v], () => [T.seed, 0, 1, id], true); }
  for (let i = 0; i < (low ? 6 : 22); i++) { const a = i * 2.4, e = span(-50, 5) * RAD, l = span(.10, .17), id = rnd(); m.grid(1, 1, (u, v) => { const r = .06 + cos(e) * l * v, x = (u - .5) * .02 * (1 - v * .6); return [cos(a) * r - sin(a) * x, .03 + sin(e) * l * v, sin(a) * r + cos(a) * x]; }, (u, v) => [u, v], () => [T.thread, 1, .6, id]); }
  stalk(m, low); return m;
}

// ---------- 荷叶：三个样子（出水的、浮在水面的、卷着还没展开的）。uv 是平铺开来的位置，叶脉、水珠照它画 ----------
export function leaf(low = false) {
  const m = new Net(), n = low ? 14 : 38, rows = low ? [0, .55, .9, 1] : [0, .2, .45, .68, .85, .95, 1], rim = (a) => 1 + .022 * sin(a * 5 + 1) + .016 * sin(a * 9 + .4);
  m.grid(n, rows.length - 1, (u, v, k) => {
    const r = rows[Math.round(v * (rows.length - 1))], slit = [.004, .13, .02][k] * smooth(.05, .5, r), a = slit + u * (TAU - 2 * slit), R = r * rim(a), x = cos(a) * R, z = sin(a) * R;
    if (k === 0) { const wave = .10 * sin(a * 3 + 1.1) + .055 * sin(a * 5 + 2.7) + .03 * sin(a * 11), c = smooth(.8, 1, r); return [x * (1 - .10 * r * r - .05 * c), .24 * r * r + wave * r ** 2.4 + c * .05 * sin(a * 2 + .5) - c * .05, z * (1 - .10 * r * r - .05 * c)]; } // 浅碗，边上起伏、有的翻下去
    if (k === 1) { const c = smooth(.82, 1, r); return [x, .008 * sin(a * 4 + r * 5) * r + c * (.055 + .03 * sin(a * 6)), z]; } // 浮叶：一道缺口，边往上卷
    const q = abs(x) * 7.2, c = (.055 + .009 * q) * (.30 + .70 * sqrt(max(0, 1 - z * z))), sgn = x < 0 ? -1 : 1; return [sgn * (.066 - cos(q) * c * .9), (z + 1.02) * .94, sin(q) * c]; // 还没展开：两边往里卷成一支，尖朝上
  }, (u, v) => { const r = rows[Math.round(v * (rows.length - 1))], a = u * TAU; return [cos(a) * r, sin(a) * r]; }, (u, v) => { const r = rows[Math.round(v * (rows.length - 1))]; return [T.leaf, r, 1, u]; });
  stalk(m, low); return m;
}

// ---------- 化乐天圆殿正中的宝莲：四圈瓣，合起来像一个苞；大小照原来那一朵（nirmanarati-forms.js 的 greatLotus）。单位米 ----------
export const GREAT = { reach: 7.3, high: 7.55, rings: [[14, 7.0, 2.1, 1.75, 1.8, 1.9, 7.0], [14, 6.0, 4.1, 1.62, 1.6, 1.4, 7.7], [12, 4.5, 6.0, 1.42, 1.4, 1.0, 8.2], [9, 2.9, 7.2, 1.12, 1.1, .6, 8.5]] }; // [几片, 开：尖离心多远, 尖多高, 半宽, 根离心多远, 合：离心, 高]
export function great(low = false) {
  reseed(47); const m = new Net(), [nu, nv] = low ? [4, 6] : [6, 9];
  GREAT.rings.forEach(([n, R, Y, w, r0, c1, h1], r) => {
    const y0 = 1.0 + r * .05, way = Math.atan2(Y - y0, R - r0) / RAD, bow = [16, 22, 20, 14][r], e0 = way - bow, e1 = way + bow, L = solve((q) => { const e = run(q, r0, y0, [e0, e1], nv)[nv]; return hypot(e[0] - r0, e[1] - y0); }, .5, 16, hypot(R - r0, Y - y0)); // 瓣尖正好落在原来那一朵的位置
    const shut = [64, solve((q) => run(L, r0, y0, [64, q], nv)[nv][0], 66, 170, c1 * .55)], half = [mix(e0, 64, .5), mix(e1, shut[1], .5)];
    for (let i = 0; i < n; i++) petal(m, { a: (i + (r % 2 ? .5 : 0)) / n * TAU, L, w, r0, y0, E: [[e0, e1], half, shut], tip: [.50, 1.9, 1.08], foot: .42, cup: .55, ring: r / 3, nu, nv, wave: low ? 0 : .006, ao: 1 - r * .06 });
  });
  const n = low ? 20 : 48, lath = (rows, type, ao) => m.lathe(n, rows, type, { ao }); // 座：两道金线夹一圈覆莲
  lath([[7.1, 0], [7.1, .42]], T.stone, .8); lath([[7.1, .42], [7.3, .48], [7.3, .74], [7.12, .8]], T.gold); lath([[7.12, .8], [5, .92], [2.4, .98], [.4, 1.0]], T.stone);
  for (let i = 0; i < (low ? 0 : 40); i++) { const a = (i + .5) / 40 * TAU, d = [cos(a), 0, sin(a)], s = [-sin(a), 0, cos(a)], w = 7.1 * sin(PI / 40) * .92, id = rnd(); m.grid(2, 3, (u, v) => { const x = (u * 2 - 1) * w * sqrt(max(0, 1 - (max(0, v - .35) / .65) ** 2.2)), o = 7.12 + .13 * sin(PI * min(1, v * 1.1)) * (1 - .5 * (u * 2 - 1) ** 2); return [d[0] * o + s[0] * x, .41 - .39 * v, d[2] * o + s[2] * x]; }, (u, v) => [u * 2 - 1, v], (u, v) => [T.sepal, .5, mix(.6, 1, v), id], true); }
  m.lathe(low ? 10 : 24, [[1.0, 1.0], [1.15, 1.5], [1.62, 2.7], [1.74, 2.95], [1.66, 3.1]], T.cone).lathe(low ? 10 : 24, [[1.66, 3.1], [.7, 3.2], [.0001, 3.2]], T.crown); // 花心
  const N = low ? 22 : 96; for (let i = 0; i < N; i++) { const a = i * 2.39996, l = span(1.5, 2.1), id = rnd(), d = [cos(a), 0, sin(a)], s = [-sin(a), 0, cos(a)], at = (t, x, k) => { const e = ([mix(40, 74, (i % 4) / 3), 78, 87][k] + 10 * t) * RAD, r = [1.32, 1.28, 1.2][k] + cos(e) * l * t; return [d[0] * r + s[0] * x, 1.2 + (i % 3) * .2 + sin(e) * l * t, d[2] * r + s[2] * x]; };
    m.grid(1, 1, (u, v, k) => at(v * .8, (u - .5) * .07, k), (u, v) => [u, v], (u, v) => [T.thread, .5, mix(.4, 1, v), id]); m.grid(low ? 1 : 4, low ? 1 : 2, (u, v, k) => { const p = at(.76 + .24 * v, 0, k), b = u * TAU, w = low ? (u - .5) * .2 * (1 - v) : v === .5 ? .085 : .0001; return low ? [p[0] + s[0] * w, p[1], p[2] + s[2] * w] : [p[0] + (s[0] * cos(b) + d[0] * sin(b)) * w, p[1] + sin(b) * w * .3, p[2] + (s[2] * cos(b) + d[2] * sin(b)) * w]; }, (u, v) => [u, v], () => [T.anther, .5, 1, id], true); }
  const a = low ? 8 : 18, b = low ? 5 : 10; m.lathe(a, Array.from({ length: b + 1 }, (_, i) => { const q = -PI / 2 + i / b * PI; return [max(.0001, cos(q) * .95), 4.15 + sin(q) * .95]; }), T.pearl); return m;
}

export function carve(low = false, set = 'four') { // set：four 四种花、莲蓬、荷叶；great 宝莲
  const made = set === 'great' ? { great: great(low) } : Object.fromEntries(PARTS.map((k) => [k, k === 'pod' ? pod(low) : k === 'leaf' ? leaf(low) : flower(k, low)])), out = { set, low, parts: {}, stats: {} };
  for (const [k, m] of Object.entries(made)) { out.parts[k] = m.done(); out.stats[k] = m.faces; } return out;
}
