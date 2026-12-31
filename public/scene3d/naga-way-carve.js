// 静山寺 · 龙宫主路两边的幢幡、大殿里一排排的座和座前的几，高精度形体（#783 第 20、21 件）。只有数字，worker 里算；装起来在 naga-way-hero.js。
// 幢幡：「則建幢幡」；座：「所坐師子座，各各嚴麗」「敷諸坐具」（佛说海龙王经，出处见 docs/sutra/places/naga.md）。样子、嵌什么宝是设计。
// 外形、颜色、次序照原来那几件（naga-kit 的 banner、meal，naga-parts.js 的 seatRow），只加细雕。
import { Profile, TAU, circle, mix, smooth } from './carve-kit.js';
import { Raw, face, stud } from './native-carve.js';

const { sin, cos, abs, max, min, PI } = Math;
export const SCROLL = [472, 96], DRAGON = [304, 160], GEMS = [112, 64]; // naga-forms.js 的 BANDS（那个模组要 three，worker 里不载）；test/hero-way.test.js 对着
export const TONE = { banner: [1, 1], row: [1, 1], seat: [1, 1], meal: [1, 1] }; // 整件乘多少（细、中），和原来的平均色对上：hero-tone.mjs 量
const C = { gold: 0xe8a03c, bright: 0xf1ba50, deep: 0xab6926, silver: 0xd5e0e8, lapis: 0x16459c, shell: 0xf3ead8, pearl: 0xfff2dc, coral: 0xd23a34, jade: 0xb9d8c8, crystal: 0xbfe6ee, agate: 0x8e2f3a, navy: 0x0b2358, aqua: 0x3fa6b0, rose: 0xf0a0a0, silk: 0xbc3850, wood: 0x503126, leafy: 0x89c038, fruit: 0xe96976 };
const G = [1, 1, 0], M = { gold: G, bright: G, deep: G, silver: [.85, 1, 0], lapis: [0, 1, .06], shell: [0, .5, .02], pearl: [0, .8, .35], coral: [0, .5, .04], jade: [0, .5, .02], crystal: [0, 1, .2], agate: [0, .8, .03], navy: [0, 1, .04], aqua: [0, .7, .04], rose: [0, .5, .03], silk: [0, .35, .04], wood: [0, .6, 0], leafy: [0, .5, .02], fruit: [0, .5, .04] };
const ink = (key, lift = 1, band) => ({ c: C[key], m: M[key], lift, ...(band && { band }) }), up = (x, y, z) => ({ o: [x, y, z], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }), raw = (k, low) => new Raw([0, 1, .06], TONE[k][+low]);
const hang = (a, r, y, down) => { const c = cos(a), s = sin(a), k = cos(down), q = sin(down); return { o: [c * r, y, s * r], x: [-s, 0, c], y: [c * k, -q, s * k], z: [c * q, k, s * q] }; }; // 覆莲：瓣往外、往下铺
const drop = (m, x, y, z, s, key, low) => m.at(up(x, y, z), () => m.sweep(new Profile(0, -1.1 * s, ink(key, 1.1)).bow(.14 * s, s, .3 * s, 3).to(.26 * s, .1 * s, ink('bright')).to(0, .32 * s), circle(low ? 4 : 7))); // 水滴形的宝，金盖
const beads = (m, P, n, r, low, big = 'coral') => { for (let i = 0; i < n; i++) { const p = P((i + .5) / n), b = i % 4 === 2; m.at(up(...p), () => m.ball(r * (b ? 1.35 : 1), b ? ink(big, 1.05) : ink('pearl'), low ? 4 : 6, low ? 2 : 3)); } };
const flower = (m, f, r, jewel, n, low, petal = 'bright') => m.at(f, () => { if (!low) for (let i = 0; i < n; i++) { const a = i / n * TAU; m.at({ o: [cos(a) * r * .32, .006, sin(a) * r * .32], x: [-sin(a), 0, cos(a)], y: [cos(a), .1, sin(a)], z: [-cos(a) * .1, 1, -sin(a) * .1] }, () => m.petal({ w: r * PI / n * .6, L: r * .68, belly: r * .1, curl: r * .05, cup: .2, ink: ink(petal), nu: 2, nv: 4 })); } m.gem({ rx: r * .4, h: r * .3, c: C[jewel], n: low ? 6 : 8, dome: low ? 1 : 2, gold: ink('bright') }); });

// ---------- 幢幡 ----------
// 高 6.13（场景里放大 1.6 倍）；幡面朝 +z，挂在杆前面
function banner(low) {
  const m = raw('banner', low), g = ink('bright'), n = low ? 8 : 18;
  m.at({ o: [0, 0, 0], x: [.47, 0, 0], y: [0, .86, 0], z: [0, 0, .47] }, () => m.tag('foot', () => { // 脚：原来是一块方墩，占的地方一样大
    m.sweep(new Profile(.48, 0, ink('deep')).to(.5, .03).to(.5, .07).to(.45, .1, ink('lapis', .7)).to(.45, .19).to(.49, .21, g).to(.49, .25).to(.42, .29).to(.2, .32).to(.14, .36), circle(low ? 12 : 24));
    for (const [k, r0, y0, L, lean, key, t] of [[10, .2, .34, .26, 1.0, 'shell', 0], [10, .16, .36, .27, .62, 'coral', .5], [8, .11, .38, .26, .3, 'shell', 0]]) for (let i = 0; i < k; i++) m.at(face((i + t) / k * TAU, r0, y0, 1, lean), () => m.petal({ w: .088, L, curl: .05, cup: .3, belly: .035, ink: ink(key), rim: g, nu: low ? 2 : 4, nv: low ? 2 : 4 }));
    if (!low) for (let i = 0; i < 12; i++) m.at(stud(i / 12 * TAU, .45, .145), () => (i % 2 ? m.ball(.02, ink('pearl'), 5, 2) : m.gem({ rx: .045, ry: .032, h: .025, c: C[['coral', 'aqua', 'crystal'][i / 2 % 3]], n: 6, dome: 1, gold: g })));
  }));
  m.tag('pole', () => {
    const P = new Profile(.1, .28, g).to(.075, .42).to(.062, .5).to(.075, .54).to(.06, .58); for (const y of [1.05, 1.55]) P.to(.055, y - .07).to(.078, y - .06).to(.09, y - .03).to(.078, y, ink('coral')).to(.078, y + .05).to(.09, y + .08, g).to(.078, y + .11).to(.055, y + .12); m.sweep(P.to(.05, 4.95), circle(low ? 6 : 12));
    if (!low) for (let k = 0; k < 2; k++) m.tube(Array.from({ length: 19 }, (_, i) => { const t = i / 18, a = k * PI + t * TAU * 1.5; return [cos(a) * .058, mix(.62, .97, t), sin(a) * .058]; }), [.011], ink('coral'), 4); // 杆脚绕着的金线
  });
  // 幡：三节，一节一幅，节和节之间一道嵌宝的金板；面上顺着织一条龙（浮雕贴图的 dragon），两边金绦，水里轻轻鼓着
  // 左右、前后的弯照原来那一幅，换的时候轮廓不跳
  const W = .4, top = 4.82, cut = [4.82, 3.85, 2.88, 1.92], cx = (y) => .125 * cos((y - 4.2) / 1.46 * PI), z = (x, y) => .152 + .1 * cos((y - 2.74) / 1.12 * PI) + .02 * cos(x * 4) + .009 * sin(x * 24 + y * 1.6) * smooth(4.8, 4, y), slope = (x, y) => (z(x, y + .02) - z(x, y - .02)) / .04;
  m.tag('cloth', () => { for (let i = 0; i < 3; i++) { const y0 = cut[i] - .05, y1 = cut[i + 1] + .05, nx = low ? 2 : 8, ny = low ? 3 : 7; for (const s of [-1, 1]) {
    m.sheet(nx, ny, (u, v) => { const x = mix(-W + .055, W - .055, u) * s, y = mix(y0, y1, v); return { p: [cx(y) + x, y, z(x, y) + s * .006], n: [-(z(x + .01, y) - z(x - .01, y)) / .02 * s, -slope(x, y) * s, s], uv: [(top - y) / (2 * W * 1024 / 160), .06 + .88 * (s > 0 ? u : 1 - u)], ao: .85 + .15 * cos(x * 24 + y * 1.6) }; }, { ink: ink('silk', 1.2, DRAGON) });
    for (const e of [-1, 1]) m.sheet(1, ny, (u, v) => { const x = e * mix(W - .06, W + .01, u), y = mix(y0, y1, v); return { p: [cx(y) + x, y, z(x, y) + s * .012], n: [0, -slope(x, y) * s, s] }; }, { ink: g }); } } });
  m.tag('bars', () => cut.forEach((y, i) => { const h = i === 0 || i === 3 ? .045 : .056, c = z(0, y), o = cx(y), q = low ? [[.6, 1], [-.6, 1], [-.6, -1], [.6, -1]] : [[1, .5], [.6, 1], [-.6, 1], [-1, .5], [-1, -.5], [-.6, -1], [.6, -1], [1, -.5]]; m.sheet(q.length, 1, (u, v) => { const [a, b] = q[Math.round(u * q.length) % q.length]; return { p: [o + mix(-W - .04, W + .04, v), y + b * h, c + a * .034], n: [0, b, a] }; }, { ink: g, wrap: true });
    for (const s of low ? [1] : [-1, 1]) for (let k = 0; k < 5; k++) { if (low && k % 2) continue; m.at({ o: [o + (k - 2) * .165, y, c + s * .034], x: [s, 0, 0], y: [0, 0, s], z: [0, -1, 0] }, () => (k % 2 ? m.ball(.02, ink('pearl'), 6, 3) : m.gem({ rx: .044, ry: .03, h: .024, c: C[['lapis', 'aqua', 'lapis'][k / 2]], n: 8, dome: low ? 1 : 2, gold: ink('gold') }))); }
    for (const s of [-1, 1]) m.at(up(o + s * (W + .05), y, c), () => m.ball(.032, ink('coral', 1.05), low ? 5 : 7, low ? 3 : 4)); }));
  m.tag('bells', () => { for (const s of [-1, 1]) { const x = s * .53, y0 = 4.95; if (!low) beads(m, (t) => [x, y0 - t * .5, .03], 10, .017, low); else m.tube([[x, y0, .03], [x, 4.43, .03]], [.012], ink('pearl'), 3); // 横杆两头的两口金铃，地方照原来的
    m.at(up(x, 4.2, .03), () => { m.sweep(new Profile(.066, .01, g).to(.082, 0).to(.085, .015).to(.07, .035).to(.062, .07, ink('coral')).to(.06, .09).to(.056, .1, g).to(.045, .17).to(.02, .215).to(.018, .24).to(0, .26), circle(low ? 6 : 12)); m.at(up(0, -.025, 0), () => m.ball(.022, ink('coral'), 6, 3)); }); } });
  // 幡尾：五片尖的，尖上各一颗水滴、一把流苏
  m.tag('tail', () => { for (let i = 0; i < 5; i++) { const x = cx(cut[3]) + (i - 2) * .163, y = cut[3] - .035, L = i % 2 ? .13 : .18, c = z(x - cx(cut[3]), y); for (const s of [-1, 1]) m.at({ o: [x, y, c + s * .005], x: [s, 0, 0], y: [0, -1, 0], z: [0, 0, s] }, () => m.sheet(low ? 1 : 2, low ? 1 : 4, (u, v) => { const a = u * 2 - 1, w = .076 * (1 - v ** 2); return { p: [a * w, L * v, .012 * (1 - a * a)], n: [a * .3, 0, 1], ink: !low && (v > .8) ? g : ink(i % 2 ? 'lapis' : 'silk', 1.1) }; }, { ink: ink(i % 2 ? 'lapis' : 'silk', 1.1) })); drop(m, x, y - L - .03, c, .028, ['aqua', 'crystal', 'coral', 'crystal', 'aqua'][i], low); } });
  // 宝盖：扁圆的一顶，顶上叠莲，檐下一圈垂幔、珠串
  const oval = (y) => ({ o: [0, y, .03], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, .5] }), at = (a, r) => [cos(a) * r, sin(a) * r * .5 + .03];
  m.tag('canopy', () => {
    m.at(oval(0), () => m.sweep(new Profile(.5, 4.93, ink('silk')).to(.54, 4.94, g).to(.6, 4.96).to(.61, 5.0).to(.58, 5.03).to(.55, 5.05, ink('lapis', .7)).to(.53, 5.13).to(.56, 5.15, g).to(.56, 5.18).to(.4, 5.25, ink('coral', .95)).to(.24, 5.36).to(.13, 5.42, g), circle(low ? 14 : 28)).sheet(low ? 14 : 20, 1, (u, v) => ({ p: [cos(u * TAU) * .5 * (1 - v), 4.93, sin(u * TAU) * .5 * (1 - v)], n: [0, -1, 0] }), { ink: ink('silk', .8) }));
    const k = low ? 10 : 16; for (let i = 0; i < k; i++) { const a = (i + .5) / k * TAU, [x, d] = at(a, .565), w = .565 * TAU / k * .5 * (abs(sin(a)) * .9 + .55), tx = -sin(a), tz = cos(a) * .5, l = Math.hypot(tx, tz); m.at({ o: [x, 4.95, d], x: [tx / l, 0, tz / l], y: [0, -1, 0], z: [-tz / l, 0, tx / l].map((e) => -e) }, () => m.petal({ w, L: .17, curl: .02, belly: .02, cup: .15, ink: ink(['silk', 'aqua', 'bright'][i % 3], 1.05), rim: g, nu: low ? 2 : 4, nv: low ? 2 : 3 })); if (!low) { const [x1, d1] = at(i / k * TAU, .55); m.at({ o: [x1, 5.09, d1], x: [-sin(i / k * TAU), 0, cos(i / k * TAU)], y: [cos(i / k * TAU), 0, sin(i / k * TAU)], z: [0, -1, 0] }, () => m.ball(.022, ink(i % 2 ? 'pearl' : 'coral'), 6, 3)); } }
    const s = low ? 6 : 10; for (let i = 0; i < s; i++) { const a = (i + .5) / s * TAU, [x, d] = at(a, .5), L = .2 + .07 * (i % 2); beads(m, (t) => [x, 4.93 - t * L, d], low ? 3 : 6, .018, low); drop(m, x, 4.93 - L - .03, d, .03, i % 2 ? 'aqua' : 'coral', low); }
  });
  m.tag('finial', () => {
    m.sweep(new Profile(.13, 5.4, g).to(.17, 5.44).to(.12, 5.48).to(.14, 5.54), circle(n)); for (const [k, r0, y0, L, lean, key, t] of [[9, .1, 5.5, .22, .95, 'coral', 0], [8, .08, 5.53, .22, .45, 'shell', .5]]) for (let i = 0; i < k; i++) m.at(face((i + t) / k * TAU, r0, y0, 1, lean), () => m.petal({ w: .062, L, curl: .05, cup: .3, belly: .03, ink: ink(key), rim: g, nu: low ? 2 : 4, nv: low ? 2 : 4 }));
    m.at(up(0, 5.8, 0), () => m.ball(.14, ink('pearl', 1), low ? 8 : 12, low ? 5 : 8)); if (low) m.sweep(new Profile(.04, 5.92, g).to(0, 6.13), circle(4)); else for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + PI / 4; m.tube([[.12, 5.62], [.18, 5.74], [.17, 5.88], [.08, 6.0], [.02, 6.13]].map(([r, y]) => [cos(a) * r, y, sin(a) * r]), [.018, .024, .022, .016, .003], g, 5); }
  });
  banner.stats = m.stats; return m;
}

// ---------- 座 ----------
// 一座：莲台、束腰、靠背的框。原点在莲台正中、台面上；朝 +x。五座共用一份，坐垫、靠背上的莲一座一色，在 row 里
const ARCH = (t, k = 0) => [-.82, .62 + sin(t) * (.952 + k), cos(t) * (.56 + k)];
function seat(low) {
  const m = raw('seat', low), g = ink('gold', .66), n = low ? 14 : 24;
  m.tag('dais', () => {
    m.sweep(new Profile(.78, 0, g).to(.8, .015).to(.8, .05).to(.77, .07).to(.72, .1).to(.575, .16).to(.57, .165, ink('navy', 1.2)).to(.565, .31).to(.62, .33, g).to(.6, .37).to(.8, .465).to(.9, .475, ink('shell')).to(.92, .497).to(.905, .515, g).to(.89, .52).to(.7, .52), circle(n));
    for (const [k, r0, y0, L, lean, key, w, t] of [[14, .57, .175, .2, .32, 'gold', .12, 0], [14, .62, .345, .31, 1.12, 'shell', .135, 0], [14, .6, .35, .29, .98, 'aqua', .12, .5]]) for (let i = 0; i < k; i++) { const f = key === 'gold', a = (i + t) / k * TAU; m.at(f ? hang(a, r0, y0, lean) : face(a, r0, y0, 1, lean), () => m.petal({ w, L, curl: f ? -.01 : .04, cup: f ? .1 : .25, belly: f ? .02 : .03, ink: ink(key), rim: f ? null : g, nu: low || key !== 'shell' ? 2 : 4, nv: low ? 2 : f ? 4 : 3 })); }
    const c = low ? 7 : 14; for (let i = 0; i < c; i++) { const a = i / c * TAU; m.at(stud(a, .568, .24), () => (i % 2 ? m.sheet(5, 1, (u, v) => ({ p: [cos(u * TAU) * .014, 0, 0].map((q, j) => (j === 1 ? .012 + .014 * sin(u * TAU) : j === 2 ? mix(-.07, .07, v) : q)), n: [cos(u * TAU), sin(u * TAU), 0] }), { ink: g, wrap: true }) : m.gem({ rx: .06, ry: .04, h: .032, c: C[['coral', 'crystal', 'aqua', 'jade'][i / 2 % 4]], n: low ? 6 : 8, dome: 1, gold: g }))); }
    if (!low) for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; m.at(up(cos(a) * .885, .524, sin(a) * .885), () => m.ball(.017, ink(i % 5 ? 'pearl' : 'coral'), 5, 2)); }
  });
  m.tag('back', () => {
    const N = low ? 12 : 20, path = (k, d = 0) => [[-.82 + d, .02, .5 + k], [-.82 + d, .36, .54 + k], ...Array.from({ length: N + 1 }, (_, i) => { const p = ARCH(i / N * PI, k); return [p[0] + d, p[1], p[2]]; }), [-.82 + d, .36, -.54 - k], [-.82 + d, .02, -.5 - k]]; m.tube(path(0), [.052], g, low ? 4 : 7); if (!low) { m.tube(path(-.062, .022), [.012], ink('coral'), 3); m.tube(path(-.13, .012), [.009], g, 3); }
    const q = Array.from({ length: N + 1 }, (_, i) => ARCH(i / N * PI, -.02)); for (const s of [-1, 1]) { const c = m.v([-.82 + s * .012, .86, 0], [s, 0, 0], 0, 0, ink('navy', 1.6)), id = [[0, .1, .52], ...q, [0, .1, -.52]].map((p) => m.v([-.82 + s * .012, p[1], p[2]], [s, 0, 0], 0, 0, ink('navy', 1.6), .8)); for (let i = 0; i < id.length; i++) m.tri(c, id[i], id[(i + 1) % id.length]); }
    const k = low ? 5 : 11; for (let i = 0; i < k; i++) { const p = ARCH((i + .5) / k * PI, .012); m.at({ o: [-.775, p[1], p[2]], x: [0, 0, 1], y: [1, 0, 0], z: [0, 1, 0] }, () => (i % 2 ? m.ball(.02, ink('pearl'), low ? 4 : 6, 3) : m.gem({ rx: .04, ry: .03, h: .022, c: C[['coral', 'aqua', 'crystal'][i / 2 % 3]], n: 8, dome: 1, gold: g }))); }
    m.at(up(-.82, 1.6, 0), () => m.ball(.055, ink('pearl'), low ? 6 : 10, low ? 4 : 6)); for (const s of [-1, 1]) if (!low) { m.tube([[-.82, 1.585, s * .05], [-.82, 1.63, s * .09], [-.82, 1.6, s * .15], [-.82, 1.54, s * .19]], [.02, .018, .014, .004], g, 5); }
    if (!low) for (const s of [-1, 1]) for (const [y0, y1, z0, z1] of [[.72, 1.02, .16, .4], [.84, 1.24, .13, .3]]) m.tube([[-.803, y0, s * z0 * .4], [-.8, mix(y0, y1, .4), s * mix(z0, z1, .8)], [-.803, y1, s * z1], [-.8, y1 + .04, s * (z1 - .06)], [-.803, y1 - .01, s * (z1 - .09)]], [.011, .012, .01, .008, .003], g, 3); // 莲两边的卷草
    for (const s of [-1, 1]) m.at(up(-.82, 0, s * .51), () => m.sweep(new Profile(.075, 0, g).to(.075, .05).to(.055, .08), circle(low ? 5 : 10)));
  });
  seat.stats = m.stats; return m;
}
// 一排的台，和一座一色的坐垫、莲。high：外排，台高一级
export const HUES = { high: ['coral', 'aqua', 'lapis', 'jade', 'agate'], low: ['aqua', 'rose', 'jade', 'coral', 'lapis'] }, MARKS = ['aqua', 'gold', 'coral', 'crystal', 'gold'], TOP = { high: .62, low: .26 }, HD = 5.8, GAP = 2.3; // 同 seatRow；test/hero-way.test.js 对着
function row(kind, low) {
  const m = raw('row', low), g = ink('gold', kind === 'high' ? .48 : .58), Y = TOP[kind], X = 1.38, high = kind === 'high', navy = ink('navy', 1.3);
  m.tag('plinth', () => {
    const wall = (y0, y1, x, d, k, w = 0) => { for (const s of [-1, 1]) { m.sheet(low ? 1 : 8, 1, (u, v) => ({ p: [s * x, mix(y0, y1, v), mix(-d, d, u) * -s], n: [s, 0, 0], uv: [u * w * d / x, v] }), { ink: k }); m.sheet(low ? 1 : 2, 1, (u, v) => ({ p: [mix(-x, x, u) * s, mix(y0, y1, v), s * d], n: [0, 0, s], uv: [u * w, v] }), { ink: k }); } }; // w：花纹在短边重复几次
    const lid = (y, x0, x1, d0, d1, k) => { for (const s of [-1, 1]) { m.sheet(1, 1, (u, v) => ({ p: [s * mix(x0, x1, u), y, mix(-d1, d1, v)], n: [0, 1, 0] }), { ink: k }); m.sheet(1, 1, (u, v) => ({ p: [mix(-x0, x0, u), y, s * mix(d0, d1, v)], n: [0, 1, 0] }), { ink: k }); } }; // 一圈回字
    const f = Y - .06, foot = high ? .07 : .035; wall(0, foot, X, HD, g); lid(foot, X - .02, X, HD - .02, HD, g); const mid = high ? .2 : f - foot, b0 = foot + (f - foot - mid) / 2; wall(b0, b0 + mid, X - .02, HD - .02, ink('navy', 1.3, SCROLL), Math.max(.125, Math.round(2 * X / (mid * 1024 / 96) * 8) / 8)); if (high) { wall(foot, b0, X - .02, HD - .02, navy); wall(b0 + mid, f, X - .02, HD - .02, navy); }
    for (const [y0, y1, o] of [[f, f + .015, .02], [f + .015, Y - .012, .025], [Y - .012, Y, .015]]) wall(y0, y1, X - .005 + o, HD - .005 + o, g);
    const E = [[X + .015, HD + .015], [X - .035, HD - .035], [X - .1, HD - .1], [X - .125, HD - .125]]; lid(Y, E[1][0], E[0][0], E[1][1], E[0][1], g); lid(Y, E[2][0], E[1][0], E[2][1], E[1][1], ink('lapis', 1.2)); lid(Y, E[3][0], E[2][0], E[3][1], E[2][1], ink('silver', .85)); // 面：金地，边上一道琉璃、一线银
    const under = (x, z) => { const q = z - Math.round(max(-2, min(2, z / GAP))) * GAP, d = Math.hypot(x + .35, q), e = Math.hypot(max(0, abs(x - .98) - .1), max(0, abs(q) - .3)); return (1 - .62 * smooth(1.25, .72, d)) * (1 - .35 * smooth(.22, 0, e)); }; // 座下、几下的暗影
    m.sheet(low ? 5 : 9, low ? 25 : 45, (u, v) => { const x = mix(-E[3][0], E[3][0], u), z = mix(-E[3][1], E[3][1], v); return { p: [x, Y, z], n: [0, 1, 0], ao: under(x, z) }; }, { ink: g });
    if (low) return;
    for (const s of [-1, 1]) for (let i = 0; i < 40; i++) { const z = ((i + .5) / 40 * 2 - 1) * HD; m.at({ o: [s * (X + .012), f + .03, z], x: [0, 0, s], y: [s, 0, 0], z: [0, 1, 0] }, () => (i % 2 ? m.ball(.014, ink('pearl'), 5, 2) : m.sweep(new Profile(.028, 0, ink(['coral', 'aqua', 'crystal', 'jade'][i / 2 % 4])).to(.018, .012).to(0, .014), circle(6)))); } // 台边一线七宝
  });
  for (let i = 0; i < 5; i++) { const z = (i - 2) * GAP, hue = HUES[kind][i], mark = MARKS[i]; m.at(up(-.35, Y, z), () => {
    // 坐垫：八瓣绗缝，鼓着，边上一圈金绳，面上一圈金绣，中间一朵小花
    m.tag('cushion', () => {
      const R = .845, nu = low ? 16 : 32, vs = low ? [0, .3, .62, 1] : [0, .12, .25, .4, .56, .76, 1], S = [[.8, .505], [.845, .54], [.84, .58], [.775, .625], [.66, .655], [.5, .672], [.32, .68], [.14, .678], [0, .67]], prof = (v) => { const q = v * 8, k = min(7, q | 0), t = q - k; return [mix(S[k][0], S[k + 1][0], t), mix(S[k][1], S[k + 1][1], t)]; };
      m.sheet(nu, vs.length - 1, (u, v0) => { const v = vs[Math.round(v0 * (vs.length - 1))], [r, y] = prof(v), a = u * TAU, seam = abs(cos(a * 4)) ** 14 * smooth(.12, .3, v) * smooth(1, .8, v), k = 1 - .012 * abs(cos(a * 4)) ** 8; return { p: [cos(a) * r * k, y - .022 * seam, sin(a) * r * k], ao: mix(.62, 1, smooth(0, .3, v)) * (1 - .35 * seam) }; }, { ink: ink(hue), wrap: true });
      const ring = (r, y, w, N) => m.sheet(N, 3, (u, v) => { const a = u * TAU, b = v * TAU; return { p: [cos(a) * (r + cos(b) * w), y + sin(b) * w, sin(a) * (r + cos(b) * w)] }; }, { ink: g, wrap: true }); ring(R + .002, .562, .014, low ? 16 : 28); if (low) return;
      for (const [r0, r1] of [[.575, .61]]) m.sheet(32, 1, (u, v) => { const a = u * TAU, r = mix(r1, r0, v), t = (r - .5) / (.66 - .5); return { p: [cos(a) * r, mix(.672, .655, t) + .006 - .022 * abs(cos(a * 4)) ** 14, sin(a) * r], n: [0, 1, 0] }; }, { ink: g, wrap: true });
      flower(m, up(0, .672, 0), .17, i % 2 ? 'coral' : 'crystal', 8, false); for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU; m.at({ o: [cos(a) * .29, .684, sin(a) * .29], x: [-sin(a), 0, cos(a)], y: [cos(a), -.02, sin(a)], z: [.02 * cos(a), 1, .02 * sin(a)] }, () => m.petal({ w: .05, L: .22, belly: .004, cup: .02, ink: ink('gold', .95), nu: 2, nv: 3 })); }
    });
    // 靠背上的莲：两重，一座一色，金边
    m.tag('mark', () => { const o = [-.8, .86, 0], k = ink(mark, mark === 'gold' ? 1 : .95), rim = mark === 'gold' ? ink('shell') : g; for (let j = 0; j < 7; j++) { const t = j / 6 * PI, L = .4 * Math.hypot(cos(t), sin(t) * 1.35); const d = [cos(t), sin(t) * 1.35], l = Math.hypot(...d), ly = d[1] / l, lz = d[0] / l, b = (j % 2 ? .004 : .014); m.at({ o: [o[0] + b, o[1] + ly * .06, lz * .06], x: [0, -lz, ly], y: [.05, ly, lz], z: [1, 0, 0] }, () => m.petal({ w: .088, L: L - .05, belly: .03, cup: .12, ink: k, rim, nu: low ? 2 : 4, nv: low ? 2 : 4, edge: .8 })); }
      if (!low) for (let j = 0; j < 5; j++) { const t = (j + .5) / 5 * PI, l = Math.hypot(cos(t), sin(t) * 1.2), ly = sin(t) * 1.2 / l, lz = cos(t) / l; m.at({ o: [o[0] + .034, o[1] + .02, lz * .02], x: [0, -lz, ly], y: [.12, ly, lz], z: [1, 0, 0] }, () => m.petal({ w: .055, L: .21, belly: .02, cup: .15, ink: k, rim, nu: 4, nv: 3, edge: .8 })); }
      m.at({ o: [o[0] + .045, o[1] + .03, 0], x: [0, 0, 1], y: [1, 0, 0], z: [0, 1, 0] }, () => m.gem({ rx: .045, h: .035, c: C[mark === 'coral' ? 'crystal' : 'coral'], n: low ? 6 : 8, dome: low ? 1 : 2, gold: g })); });
  }); }
  row.stats = m.stats; return m;
}
// ---------- 座前的几 ----------
// 长 .76，托着三样：一碟赤果、一碗、一碟青果。朝向、大小同原来那件
function meal(low) {
  const m = raw('meal', low), wood = ink('deep'), dark = ink('wood', .9), g = ink('bright'), n = low ? 8 : 14;
  m.tag('table', () => {
    m.block(-.375, .165, -.175, .375, .197, .175, wood, { b: .008 }); if (low) { for (const s of [-1, 1]) m.block(s * .29 - .02, 0, -.15, s * .29 + .02, .165, .15, dark, { b: .004 }); return; }
    for (const s of [-1, 1]) { m.sheet(1, 1, (u, v) => ({ p: [mix(-.36, .36, u), .199, s * mix(.158, .166, v)], n: [0, 1, 0] }), { ink: g }).sheet(1, 1, (u, v) => ({ p: [s * mix(.352, .36, u), .199, mix(-.166, .166, v)], n: [0, 1, 0] }), { ink: g }); // 面上一线金
      m.tube([[-.37, .15, s * .15], [-.2, .135, s * .152], [0, .15, s * .154], [.2, .135, s * .152], [.37, .15, s * .15]], [.014], g, 4); // 牙子
      for (const t of [-1, 1]) m.tube([[s * .32, .165, t * .14], [s * .335, .12, t * .15], [s * .315, .06, t * .145], [s * .3, .025, t * .14], [s * .33, .012, t * .15]], [.026, .024, .015, .013, .017], dark, 6).at(up(s * .336, .12, t * .152), () => m.ball(.014, ink('bright'), 6, 4)); }
  });
  m.tag('food', () => {
    const dish = (x) => m.at(up(x, .197, 0), () => m.sweep(new Profile(.04, 0, g).to(.045, .012).to(.035, .02).to(.075, .04).to(.1, .062).to(.104, .066).to(.098, .068).to(.07, .05).to(0, .042), circle(n))); dish(-.245); dish(.245);
    const pile = (x, key, r) => { for (const [k, R, y] of low ? [[4, .045, .27], [1, 0, .305]] : [[6, .058, .268], [3, .03, .296], [1, 0, .322]]) for (let i = 0; i < k; i++) { const a = i / k * TAU + y * 9; m.at(up(x + cos(a) * R, y, sin(a) * R), () => { m.ball(r, ink(key, .92 + .16 * (i % 2)), low ? 5 : 6, low ? 3 : 4); }); } }; pile(-.245, 'fruit', .024); pile(.245, 'leafy', .024);
    m.at(up(0, .197, 0), () => m.sweep(new Profile(.05, 0, ink('navy', 1.6)).to(.05, .012).to(.075, .03).to(.1, .066).to(.108, .096).to(.112, .1, g).to(.108, .104).to(.1, .1).to(.094, .092, ink('crystal')).to(.06, .122).to(.02, .138).to(0, .14), circle(n))); if (!low) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; m.at(face(a, .078, .232, 1, .55), () => m.petal({ w: .02, L: .05, belly: .006, cup: .1, ink: g, nu: 2, nv: 3 })); } // 碗边一圈金莲瓣
    if (!low) m.tube([[-.12, .203, .13], [.05, .205, .128], [.11, .21, .127]], [.005, .005, .016], g, 5, { flat: .5 }); // 匙
  });
  meal.stats = m.stats; return m;
}
export const carve = (low = false) => ({ banner: banner(low).bare(0) });
export const seats = (low = false) => ({ high: row('high', low).bare(0), low: row('low', low).bare(0), seat: seat(low).bare(0), meal: meal(low).bare(0) });
seats.stats = () => ({ row: row.stats, seat: seat.stats, meal: meal.stats }); carve.stats = () => banner.stats;
