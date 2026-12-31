// 静山寺 · 兜率天八色琉璃渠和涌水的宝花的高精度形体（#783 第 13 件）：只算数字，不碰画面，放在 worker 里算。材质 canal-material.js，装起来 canal-hero.js。
// 「時諸園中有八色瑠璃渠，一一渠有五百億寶珠而用合成」「一一渠中有八味水，八色具足」「其水上湧游梁棟間，於四門外化生四花，水出華中如寶花流」（上生经，T0452；见 docs/sutra/places/tushita.md 三）。
// 八色照窥基（注疏，见 tushita-light.js 的 EIGHT）；渠沿的线脚、莲瓣、珠怎么排、花的样子，经文没有写，是设计。
// 渠：一段长 8 米、摆很多次；x 横着、z 顺着水流 0…1、y 高，着色器照这一段两头的位置和方向弯过去，段和段接得上。渠越往外越窄（shared/tushita.js 的渠是照角度量宽的，挡路的圈也是），多宽由着色器照离塔心多远算：|x| 不到 HALF 的是水，跟着收窄；过了 HALF 的是渠沿，只移过去，不变形。
import { Shape, TAU, circle, Profile, mix, smooth } from './carve-kit.js';
import { Net, T as MARK, petal } from './lotus-carve.js';
import { reseed, rnd, span } from './tree-carve.js';

const { cos, sin, PI, min, max, sqrt } = Math, RAD = PI / 180;
export const LONG = 8, HALF = 2.42, OUTER = 3.24, WATER = .19, HIGH = .52; // 半宽到水边、到渠沿外脚；水面、渠沿多高
const glass = { c: 0xffffff, k: 'stone' }, gold = { c: 0xffffff, k: 'bright' }, leaf = { c: 0xffffff, k: 'inlay' }, pearl = { c: 0xffffff, k: 'pearl' }, sea = { c: 0xffffff, k: 'glow' };
// 嵌的宝：青、绿、红、金、紫、白……一渠里八色都有
export const JEWELS = [0x2f62c8, 0x1f9a86, 0xc22f3c, 0xe2a02c, 0x7a4fc0, 0xe06a4a, 0x4fb4d8, 0xf0ece6].map((c) => ({ c, k: 'gem' }));

export function reach(low = false) {
  reseed(71); const m = new Shape(), L = LONG, N = low ? 8 : 16, cells = (d) => Math.round(L / d);
  for (const e of [-1, 1]) {
    // 渠沿的断面，从水里上来、过顶、到外脚。每一截：[离心, 高, 料, 新起一截]
    const P = low ? [[HALF, -.05, glass], [HALF, .40], [HALF + .02, .46, gold], [HALF + .10, .47], [HALF + .36, .47, glass], [3.05, .52], [3.13, .47, gold], [3.10, .40, glass], [3.10, .10], [3.19, .05, gold], [OUTER, 0]]
      : [[HALF, -.05, glass], [HALF, .33], [HALF - .025, .35, gold], [HALF - .03, .385], [HALF, .405], [HALF + .005, .455], [HALF + .035, .475], [HALF + .07, .47], [HALF + .085, .425, glass], [HALF + .275, .425], [HALF + .285, .475, gold], [HALF + .325, .485], [HALF + .345, .465], [HALF + .37, .478, glass], [2.90, .515], [3.02, .50], [3.05, .47, gold], [3.10, .478], [3.13, .45], [3.105, .42], [3.055, .40, glass], [3.05, .10], [3.14, .085, gold], [3.18, .055], [3.17, .04], [3.215, .03, glass], [OUTER, 0]];
    let ink = glass, from = 0, along = 0; const run = (a, b, k) => { let s = along; const row = P.slice(a, b + 1).map((p, i, all) => { if (i) s += Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]); return [p[0], p[1], s]; }); along = s; const n = row.length - 1; m.sheet(N, n, (u, v) => { const p = row[Math.round(v * n)]; return { p: [e * p[0], p[1], u], uv: [u * L, p[2]], ao: mix(.5, 1, smooth(0, .3, p[1])) }; }, { ink: k, flip: e < 0 }); };
    m.tag('curb', () => { P.forEach((p, i) => { if (!p[2]) return; if (i) run(from, i, ink); from = i; ink = p[2]; }); run(from, P.length - 1, ink);
      for (const z of [0, 1]) { const f = [0, 0, z ? 1 : -1], c = m.v([e * 2.8, .2, z], f, 0, .2, glass, .8), R = P.map((p) => m.v([e * p[0], p[1], z], f, p[0], p[1], glass, .8)); for (let i = 1; i < R.length; i++) m.tri(c, R[i - 1], R[i]); } }); // 两头封口：平桥、池边看得到
    // 珠：沿上一道槽，一颗挨一颗
    const n = low ? 20 : cells(.195), r = .088; m.tag('pearls', () => { for (let i = 0; i < n; i++) { const z = (i + .5) / n, R = low ? .15 : r; m.at({ o: [e * (HALF + .18), .425 + (low ? .03 : r * .8), z], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1 / L] }, () => m.ball(R, pearl, low ? 6 : 8, low ? 2 : 5, { half: low })); } });
    // 顶上一颗颗嵌的宝，外脸一圈覆莲瓣，瓣和瓣之间一粒小珠
    const g = low ? 7 : 16; m.tag('jewels', () => { for (let i = 0; i < g; i++) { const big = i % 2 === 0, z = (i + .5) / g, c = JEWELS[(i * 3 + (e > 0 ? 1 : 4)) % 8]; m.at({ o: [e * 2.915, .508, z], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1 / L] }, () => { if (low) m.sheet(6, 1, (u, v) => { const a = u * TAU, q = (1 - v) * .15 + .001; return { p: [cos(a) * q * .8, .01 + v * .07, sin(a) * q], uv: [u, v] }; }, { ink: c, wrap: true, flip: true }); else m.gem({ rx: big ? .085 : .058, ry: big ? .135 : .058, h: .06, c: c.c, n: big ? 12 : 8, gold, dome: 2 }); }); } });
    const w = low ? 12 : 26, half = L / w / 2; m.tag('petals', () => { for (let i = 0; i < w; i++) { const z0 = (i + .5) / w; m.sheet(low ? 1 : 4, low ? 2 : 4, (u, v) => { const x = u * 2 - 1, k = .97 * (v < .5 ? 1 : sqrt(max(0, 1 - ((v - .5) / .5) ** 2.6))), y = .398 - v * .30, o = (low ? 3.13 : 3.06) + (low ? .02 : .085) * sin(PI * min(1, v * 1.12)) * (1 - .55 * x * x) + .035 * v ** 3; return { p: [e * o, y, z0 + x * k * half / L], uv: [x, v], ao: mix(1, .7, v) * (1 - .25 * x * x) }; }, { ink: leaf, flip: e > 0 }); } });
    // 每四米一座小莲台，托一颗大珠（原来那几颗的位置、大小）
    m.tag('posts', () => { for (const z of [.25, .75]) m.at({ o: [e * 2.79, .47, z], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1 / L] }, () => {
      if (!low) m.sweep(new Profile(.27, -.02, gold).to(.27, .03).bow(-.05, .04, -.02, 2).to(.17, .10).bow(.03, .04, .015, 2).to(.12, .16), circle(16));
      const k = low ? 6 : 9; for (let j = 0; j < k; j++) { const a = j / k * TAU, d = [cos(a), sin(a)]; m.sheet(low ? 1 : 2, low ? 1 : 3, (u, v) => { const x = (u * 2 - 1) * .115 * (low ? 1 : 1.12) * (v > .99 ? 0 : sqrt(1 - .75 * v ** 3)), o = .13 + .20 * sin(v * 1.35); return { p: [d[0] * o - d[1] * x, .10 + .24 * v ** 1.4, d[1] * o + d[0] * x], uv: [u * 2 - 1, v], ao: mix(.6, 1, v) }; }, { ink: leaf }); }
      m.at({ o: [0, .33, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => m.ball(.235, { c: 0xffffff, k: 'pearl' }, low ? 7 : 14, low ? 5 : 9)); }); });
  }
  m.tag('water', () => m.sheet(low ? 2 : 4, low ? 4 : 10, (u, v) => ({ p: [mix(-1, 1, u) * (HALF + .02), WATER, v], n: [0, 1, 0], uv: [mix(-1, 1, u) * HALF, v * L] }), { ink: sea, flip: true })); return m;
}
// 远处用的：两道渠沿、水、四颗珠，一段 86 面，手机 52；断口、半圆的头和近的对得上。珠、宝石、莲瓣、金线在着色器里画（canal-material.js 的 FAR）：uv 的 v = 第几条（0 里壁、1 珠、2 宝石、3 外壁）＋横着走到哪里
export function far(end = false, low = false) {
  const m = new Shape(), P = [[HALF, 0], [HALF + .02, .46], [HALF + .36, .48], [3.13, .47], [OUTER, 0]], n = end ? low ? 6 : 8 : low ? 2 : 3;
  for (const e of end ? [1] : [-1, 1]) { for (let i = 0; i < 4; i++) m.sheet(n, 1, (u, v) => { const [r, y] = P[i + v]; return { p: end ? [cos(u * PI) * r, y, sin(u * PI) * r] : [e * r, y, u], uv: [u * (end ? 5.6 : LONG), i + .001 + v * .998], ao: v || i ? 1 : .6 }; }, { ink: glass, flip: e < 0 || end });
    if (!end) for (const z of [.25, .75]) { const c = low ? 2 : 4; m.sheet(c, 1, (i, v) => { const a = PI / (c + 1) * (i * c + .5), q = [cos(a), (v * 2 - 1) * sin(a)]; return { p: [e * 2.79 + q[0] * .01, .77 + q[1] * .01, z], n: [0, 1, 0], uv: q }; }, { ink: pearl }); } } // 一粒大珠：一小片六边（手机）、十边的面，着色器里撑开、永远朝着镜头
  m.sheet(end ? n : 1, end ? 1 : n, (u, v) => { if (!end) return { p: [mix(-1, 1, u) * HALF, WATER, v], n: [0, 1, 0], uv: [mix(-1, 1, u) * HALF, v * LONG] }; const a = u * PI, r = v * HALF; return { p: [cos(a) * r, WATER, sin(a) * r], n: [0, 1, 0], uv: [cos(a) * r, -sin(a) * r] }; }, { ink: sea, flip: !end }); return m;
}
// 渠的外头：半圆的一弯；x 横着，z 往外 0…1 = 半圆
export function bay(low = false) {
  reseed(73); const m = new Shape(), n = low ? 14 : 22, arc = (r, y, a) => [cos(a) * r, y, sin(a) * r], P = [[HALF, -.05, glass], [HALF, .33], [HALF - .03, .385, gold], [HALF + .005, .455], [HALF + .07, .47], [HALF + .085, .425, glass], [HALF + .275, .425], [HALF + .285, .475, gold], [HALF + .345, .465], [HALF + .37, .478, glass], [2.90, .515], [3.05, .47, gold], [3.13, .45], [3.105, .42], [3.055, .40, glass], [3.05, .10], [3.18, .055, gold], [3.215, .03, glass], [OUTER, 0]].filter((_, i) => !low || [0, 1, 2, 4, 9, 11, 12, 14, 15, 16, 18].includes(i)); if (low) P[1][1] = .4;
  let ink = glass, from = 0; const run = (a, b, k) => { const row = P.slice(a, b + 1), c = row.length - 1; m.sheet(n, c, (u, v) => { const p = row[Math.round(v * c)]; return { p: arc(p[0], p[1], u * PI), uv: [u * PI * p[0], a + v], ao: mix(.5, 1, smooth(0, .3, p[1])) }; }, { ink: k, flip: true }); };
  P.forEach((p, i) => { if (!p[2]) return; if (i) run(from, i, ink); from = i; ink = p[2]; }); run(from, P.length - 1, ink);
  const k = low ? 14 : 42; for (let i = 0; i < k; i++) { const a = (i + .5) / k * PI; m.at({ o: arc(HALF + .18, low ? .46 : .49, a), x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => m.ball(low ? .15 : .088, pearl, low ? 6 : 8, low ? 2 : 5, { half: low })); }
  const w = low ? 12 : 29, half = PI / w / 2; for (let i = 0; i < w; i++) { const a0 = (i + .5) / w * PI; m.sheet(low ? 1 : 4, low ? 2 : 4, (u, v) => { const x = u * 2 - 1, q = .97 * (v < .5 ? 1 : sqrt(max(0, 1 - ((v - .5) / .5) ** 2.6))), o = 3.06 + .085 * sin(PI * min(1, v * 1.12)) * (1 - .55 * x * x) + .035 * v ** 3; return { p: arc(o + (low ? .06 : 0), .398 - v * .30, a0 + x * q * half), uv: [x, v], ao: mix(1, .7, v) * (1 - .25 * x * x) }; }, { ink: leaf }); }
  if (!low) for (let i = 0; i < 15; i++) { const a = (i + .5) / 15 * PI, d = [cos(a), 0, sin(a)], big = i % 2 === 0; m.at({ o: arc(2.915, .508, a), x: d, y: [0, 1, 0], z: [-d[2], 0, d[0]] }, () => m.gem({ rx: big ? .085 : .058, ry: big ? .135 : .058, h: .06, c: JEWELS[(i * 3) % 8].c, n: big ? 12 : 8, gold, dome: 2 })); }
  m.sheet(low ? 8 : 16, 2, (u, v) => { const a = u * PI, r = v * (HALF + .02); return { p: arc(r, WATER, a), n: [0, 1, 0], uv: [cos(a) * r, -sin(a) * r] }; }, { ink: sea }); return m;
}

// ---------- 四门外的宝花：水从花心涌出来，满过金盘，从瓣和瓣之间流下去。大小、瓣尖的位置照原来那一朵（tushita-forms.js 的 gateFlower）。原点在花托，单位米 ----------
export const BLOOM = { rings: [[14, 8.6, -.6, 1.62, 1.55, .2, -30], [12, 6.9, 3.2, 1.66, 1.75, .32, 17], [10, 4.6, 5.5, 1.30, 1.80, .42, 13]], lip: 6.35, foot: 5.1 }; // [几片, 尖离心, 尖多高, 半宽, 根离心, 根多高, 弯多少度]；水从离心 lip 的地方落下，到地上收到 foot
export const FLOW = { cup: 0, runnel: 1, fall: 2, pond: 3 };
export function spring(low = false) {
  reseed(83); const m = new Net(1), [nu, nv] = low ? [4, 5] : [8, 11], lath = (n, rows, type, ao, at) => m.lathe(n, rows, type, { ao, at }), n = low ? 12 : 36; let spine = null;
  BLOOM.rings.forEach(([k, R, Y, w, r0, y0, bow], r) => {
    const way = Math.atan2(Y - y0, R - r0) / RAD, e = [way - bow, way + bow], end = (q) => { let x = 0, y = 0; for (let j = 0; j < 40; j++) { const a = mix(e[0], e[1], (j + .5) / 40) * RAD; x += cos(a) * q / 40; y += sin(a) * q / 40; } return Math.hypot(x, y); }, L = Math.hypot(R - r0, Y - y0) ** 2 / end(Math.hypot(R - r0, Y - y0));
    if (!r) spine = (q) => { let x = r0, y = y0; for (let j = 0; j < 60 && x < q; j++) { const a = mix(e[0], e[1], (j + .5) / 60) * RAD; x += cos(a) * L / 60; y += sin(a) * L / 60; } return y; };
    for (let i = 0; i < k; i++) petal(m, { a: (i + (r % 2 ? .5 : 0)) / k * TAU, L, w, r0, y0, E: [e, e, e], tip: [.46, 1.9, 1.06], foot: .42, cup: r ? .6 : .34, ring: r / 2, nu, nv, wave: low ? 0 : .008, ao: 1 - r * .05 });
  });
  // 金盘、花心一圈蕊；底下的花托：玉色的瓣一层，金箍，垂一颗珠
  lath(n, low ? [[1.3, .5], [1.95, 1.6], [2.05, 1.78], [1.8, 1.74]] : [[1.2, .4], [1.3, .7], [1.62, 1.15], [1.9, 1.5], [2.0, 1.62], [2.09, 1.70], [2.05, 1.80], [1.93, 1.82], [1.84, 1.74]], MARK.gold, 1);
  lath(n, low ? [[1.7, .35], [2.6, -.9], [1.2, -2.6]] : [[1.62, .12], [2.2, -.05], [2.62, -.55], [2.66, -1.0], [2.36, -1.6], [1.75, -2.15], [1.22, -2.5]], MARK.cone, .9); lath(n, low ? [[1.3, -2.45], [.5, -3.3], [.01, -4]] : [[1.24, -2.46], [1.36, -2.56], [1.34, -2.72], [1.1, -2.80], [.74, -3.02], [.60, -3.2], [.68, -3.28], [.62, -3.38]], MARK.gold, 1);
  if (!low) { lath(16, Array.from({ length: 9 }, (_, i) => { const a = -PI / 2 + i / 8 * PI; return [max(.001, cos(a) * .5), -3.72 + sin(a) * .5]; }), MARK.pearl, 1);
    for (let i = 0; i < 12; i++) petal(m, { a: (i + .25) / 12 * TAU, L: 3.0, w: .74, r0: 1.25, y0: -2.4, E: [[8, 62], [8, 62], [8, 62]], tip: [.45, 1.8, 1.05], foot: .55, cup: .4, type: MARK.sepal, ring: 1, nu: 4, nv: 6, wave: 0, ao: .95 }); }
  const N = low ? 18 : 84; for (let i = 0; i < N; i++) { const a = i * 2.39996, l = span(1.0, 1.5), id = rnd(), up = mix(48, 82, (i % 4) / 3), d = [cos(a), 0, sin(a)], s = [-sin(a), 0, cos(a)], at = (t, x) => { const e = (up + 12 * t) * RAD, r = 2.06 + cos(e) * l * t; return [d[0] * r + s[0] * x, 1.55 + sin(e) * l * t, d[2] * r + s[2] * x]; };
    m.grid(1, 1, (u, v) => at(v * .8, (u - .5) * .06), (u, v) => [u, v], (u, v) => [MARK.thread, .5, mix(.5, 1, v), id]); m.grid(low ? 1 : 4, low ? 1 : 2, (u, v) => { const p = at(.76 + .24 * v, 0), b = u * TAU, w = low ? (u - .5) * .2 * (1 - v) : v === .5 ? .075 : .0001; return low ? [p[0] + s[0] * w, p[1], p[2] + s[2] * w] : [p[0] + (s[0] * cos(b) + d[0] * sin(b)) * w, p[1] + sin(b) * w * .3, p[2] + (s[2] * cos(b) + d[2] * sin(b)) * w]; }, (u, v) => [u, v], () => [MARK.anther, .5, 1, id], true); }
  // 水。uv.y 是流了多久：心里 −.4，到瓣边 0，落到地 1；落下的那一截真正的高由着色器照 drop 算
  const w = new Net(1), c = low ? 12 : 32; w.lathe(c, low ? [[.001, 2.6], [1.1, 2.3], [2.0, 1.86], [2.2, 1.74]] : [[.001, 2.72], [.35, 2.66], [.75, 2.46], [1.2, 2.22], [1.6, 2.03], [1.95, 1.90], [2.13, 1.80], [2.2, 1.74]], FLOW.cup);
  const K = BLOOM.rings[0][0], on = low ? 3 : 7, off = low ? 5 : 14; for (let i = 0; i < K; i++) { const a = (i + .5) / K * TAU, id = rnd(), d = [cos(a), 0, sin(a)], s = [-sin(a), 0, cos(a)];
    w.grid(low ? 1 : 2, on, (u, v) => { const r = mix(2.3, BLOOM.lip, v), x = (u * 2 - 1) * mix(.52, .62, v); return [d[0] * r + s[0] * x, spine(r) + .34 + .12 * (1 - (u * 2 - 1) ** 2) - .22 * v ** 6, d[2] * r + s[2] * x]; }, (u, v) => [u * 2 - 1, mix(-.34, 0, v)], () => [FLOW.runnel, 0, 1, id]);
    w.grid(low ? 1 : 2, off, (u, v) => { const x = (u * 2 - 1) * mix(.62, 1.02, v), r = mix(BLOOM.lip, BLOOM.foot, v) + .34 * sin(PI * v) + .10 * (1 - (u * 2 - 1) ** 2); return [d[0] * r + s[0] * x, spine(BLOOM.lip) + .02, d[2] * r + s[2] * x]; }, (u, v) => [u * 2 - 1, v], () => [FLOW.fall, 0, 1, id]); }
  w.grid(low ? 16 : 40, 2, (u, v) => { const a = u * TAU, r = mix(5.72, 1.5, v); return [cos(a) * r, 0, sin(a) * r]; }, (u, v) => [u, mix(5.72, 1.5, v)], () => [FLOW.pond, 0, 1, 0]); return { flower: m, water: w };
}
// 顺着水流下来的小宝花（「如寶花流」）：两重瓣，当中一粒金。半径 1
export function jewel(low = false) {
  const m = new Net(1); for (const [k, L, up, w] of low ? [[5, 1, .35, .42]] : [[6, 1, .28, .36], [5, .62, .85, .3]]) for (let i = 0; i < k; i++) { const a = (i + (k === 5 ? .5 : 0)) / k * TAU, d = [cos(a), sin(a)], P = (x, v) => [d[0] * L * v * cos(up) - d[1] * x, L * v * sin(up) - .2 * v ** 3 + Math.abs(x) * .3, d[1] * L * v * cos(up) + d[0] * x]; if (low) m.grid(1, 1, (u, v) => P(v ? (u - .5) * 2 * w : 0, v ? .8 : .02), (u, v) => [u * 2 - 1, v], () => [MARK.petal, 0, 1, .5]); else m.grid(2, 2, (u, v) => P((u * 2 - 1) * w * [0.12, 1, 0][Math.round(v * 2)], [.06, .6, 1][Math.round(v * 2)]), (u, v) => [u * 2 - 1, v], (u, v) => [MARK.petal, 0, mix(.6, 1, v), .5]); }
  m.lathe(low ? 4 : 6, low ? [[.2, .1], [.001, .32]] : [[.2, .1], [.14, .26], [.001, .32]], MARK.gold); return m;
}

// 远处的渠只要这两样，几毫秒，不用进 worker
export const distant = (low = false) => ({ parts: { far: far(false, low).done(), farBay: far(true, low).done() } });
export function carve(low = false) {
  const made = { reach: reach(low), bay: bay(low) }, { flower, water } = spring(low), out = { low, parts: {}, stats: { ...made.reach.stats } }; Object.assign(made, { flower, water, jewel: jewel(low) });
  for (const [k, m] of Object.entries(made)) { out.parts[k] = m.done(); out.stats[k] = m.faces; } return out;
}
