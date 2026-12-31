// 静山寺 · 兜率天的七宝大师子座和宝帐，高精度的形体（#783）。照观弥勒菩萨上生兜率天经（T0452）一句一句做：
//   「七寶大師子座，高四由旬，閻浮檀金、無量眾寶以為莊嚴」：金和白玉的座身，处处嵌宝；高低照场景（10.3 米）。
//   「座四角頭生四蓮華，一一蓮華百寶所成，一一寶出百億光明」：四角四朵，一瓣一种宝，瓣上的宝珠自己发光。
//   「化為五百億眾寶雜花，莊嚴寶帳」：檐上、网上、帐脚一朵朵各色的宝花。「寶鈴懸寶帳上」：铃挂在网结和帐脚。「以為羅網彌覆帳上」：一条条真的网索，结上有宝。
//   「各持寶華以布座上」：座面和座沿的莲瓣中间铺着花。执白拂的宝女是人，不画；座空着，不放像。
// 轮廓、尺寸、原点照 tushita-forms.js 的 throne()、tentFrame()、tentNet()、bells()；线脚、花样、嵌宝的排法是设计。檐里的三段垂弧和交叉珠网、帐底的放射纹、角莲里层直立的一圈，设计取自 Codex 的 B 版（cdef210），照这里的尺寸和材质重摆。只算数字，放在 worker 里也能跑。
import { THRONE } from '../shared/tushita.js';
import { Profile, Shape, TAU, circle, clamp, maps, mix, rect, smooth } from './carve-kit.js';

const { PI, sin, cos } = Math, HI = THRONE.height, POST = THRONE.post, TOP = THRONE.tent, EAVE = 17, SQUARE = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
// 料：阎浮檀金偏赤；白玉、淡琉璃为主，绀琉璃只在台脚（和场景同一套颜色）
const GOLD = [.74, .46, .15], PEARL = 0xf1e9da, LAPIS = 0x34558f, GLASS = 0xa5c0d0, ROSE = 0xeccac2, JADE = 0x8fb0a2, WHITE = 0xfffaf4, CORAL = 0xb5483c, BLUE = 0x3c66b0, VIOLET = 0x7f80c4, AQUA = 0x5fb4c4, AMBER = 0xe0a040, GREEN = 0x4f9478;
const GEMS = [CORAL, BLUE, WHITE, AQUA, AMBER, GREEN, VIOLET], PALE = [ROSE, WHITE, 0xd4e2ea, 0xf6e2bc, 0xcfe0d2, 0xdad6ee, 0xf0d2c8], VIVID = [0xe08a94, 0x86aede, 0xf0c070, 0xb79ae0, 0x8fc9a6]; // 宝；一瓣一种宝的淡色；铺在座上的花浓一点
const cast = { c: GOLD, rep: .8 }, worn = { k: 'bright', c: GOLD, rep: .8 }, set = (c, map, turns) => ({ k: 'inlay', c, map, fit: true, turns }), chased = (map, turns) => ({ c: GOLD, map, fit: true, turns }), leafInk = (c) => ({ k: 'inlay', c, map: 'petal' });
const SQ = rect(1, 1).map((p) => p.map((e) => ({ ...e, b: [0, 0, 0], d: e.b, s: e.s * 6 }))); // 方的一圈，线脚的 r 就是半宽
const FLAT = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, side = (k) => { const c = cos(k * PI / 2), s = sin(k * PI / 2); return { o: [0, 0, 0], x: [c, 0, -s], y: [0, 1, 0], z: [s, 0, c] }; }; // 第 k 面：+z 朝外

// 一瓣，和 tushita-forms.js 的 petal 同一条弧：从 (r0, y0) 弯到 (r1, y1)
function leaf(m, a, { x = 0, y = 0, z = 0, r0, r1, y0, y1, w, cup = .25, out = 0, tip = .5 }, nu, nv, ink, { ao = .5, back = 0 } = {}) {
  const ca = cos(a), sa = sin(a); return m.sheet(nu, nv, (g, v) => {
    const u = v > .999 ? 0 : g * 2 - 1, wide = v > .999 ? 0 : w * sin(PI * Math.min(1, .16 + .84 * v)) ** .75 * (1 - tip * v ** 6), bow = sin(PI * v) * out, r = r0 + (r1 - r0) * v + bow - cup * w * u * u * .3 - back, t = u * wide;
    return { p: [x + ca * r - sa * t, y + y0 + (y1 - y0) * v ** 1.35 - bow * .25 + cup * w * u * u * (1 - .3 * v), z + sa * r + ca * t], uv: [g, v], ao: mix(ao, 1, smooth(0, .55, v)) };
  }, { ink });
}
const bloom = (m, n, o, nu, nv, ink, turn = 0, how) => { for (let i = 0; i < n; i++) leaf(m, (i + turn) / n * TAU, o, nu, nv, typeof ink === 'function' ? ink(i) : ink, how); };
// 网结上的一颗宝：八面，法线照圆的
function knot(m, p, r, ink) { const id = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]].map((n) => m.v([p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n, 0, 0, ink)); for (const [a, b] of [[0, 2], [2, 3], [3, 5], [5, 0]]) m.tri(id[a], id[1], id[b]).tri(id[a], id[b], id[4]); }
// 宝花：n 瓣一圈，当中一粒。架子的 y 朝外；瓣是宝、瓣边是金
function flower(m, r, c, heart, n = 6, up = .28) {
  for (let i = 0; i < n; i++) { const a = i / n * TAU, d = [cos(a), 0, sin(a)], t = [-d[2], 0, d[0]], w = r * sin(PI / n) * 1.04, q = (s, k, y) => [d[0] * r * k + t[0] * s * w, y * r, d[2] * r * k + t[2] * s * w], P = [[q(0, .12, .06), [0, 1, 0], .5, 0], [q(-1, .62, up * .8), [-t[0] * .5, 1, -t[2] * .5], 0, .5], [q(1, .62, up * .8), [t[0] * .5, 1, t[2] * .5], 1, .5], [q(0, 1, up), [d[0] * .4, 1, d[2] * .4], .5, .95], [q(0, .6, up * .42), [0, 1, 0], .5, .5]], id = P.map(([p, k, u, v]) => m.v(p, k, u, v, c, v ? 1 : .55)); m.tri(id[0], id[1], id[4]).tri(id[0], id[4], id[2]).tri(id[1], id[3], id[4]).tri(id[4], id[3], id[2]); }
  knot(m, [0, r * .2, 0], r * .2, heart);
}

export function carve(low = false, size = low ? 512 : 1024) { // size：花纹一张多大
  const base = new Shape(), body = new Shape(), tent = new Shape(), cloth = new Shape(), N = (hero, mid) => (low ? mid : hero), pearl = { k: 'pearl', c: 0xfff0d8 }, gem = (i) => ({ k: 'gem', c: GEMS[i % 7] }), lit = (i) => ({ k: 'glow', c: GEMS[i % 7] });
  // 嵌在立面上：u 横、y 高、z 离正中多远
  const stud = (m, u, y, z, o) => m.at({ o: [u, y, z], x: [1, 0, 0], y: [0, 0, 1], z: [0, -1, 0] }, () => m.gem({ gold: worn, ...o })), rose = (m, u, y, z, r, i, n = 8) => m.at({ o: [u, y, z], x: [1, 0, 0], y: [0, 0, 1], z: [0, -1, 0] }, () => flower(m, r, leafInk(PALE[i % 7]), gem(i + 1), n));

  // ---------- 台脚、覆莲、束腰、一级一级挑出来的座沿 ----------
  base.tag('tiers', () => {
    const P = new Profile(7, 0, worn).to(7, .06).to(6.985, .075).to(6.985, .56, set(LAPIS, 'scroll', 116)).to(7, .575, worn).to(7, .67).to(6.96, .7).to(6.7, .7, cast).to(6.7, .74, worn).to(6.68, .76).to(6.68, .93, chased('frieze', 100)).to(6.7, .95, worn).to(6.68, 1).to(5.6, 1, { k: 'inlay', c: PEARL, map: 'diaper', rep: .55 });
    base.sweep(P, SQ); base.sweep(new Profile(5.6, 1, cast).to(5.6, 1.92, { k: 'inlay', c: PEARL }).to(5.58, 2, worn), SQ);
    for (let k = 0; k < 4; k++) base.at(side(k), () => { const n = N(9, 5); for (let i = 0; i < n; i++) stud(base, (i - (n - 1) / 2) * 13 / n, .318, 6.982, { rx: .17, ry: .13, h: .05, c: GEMS[(i + k) % 7], n: N(8, 5), dome: N(2, 1) }); });
  });
  body.tag('tiers', () => {
    const slab = new Profile(5.58, 2, worn).to(5.3, 2, cast).to(5.3, 2.03, worn).bow(0, .14, .03, N(3, 1)).to(5.28, 2.2).to(4.4, 2.2, { c: GOLD, map: 'diaper', rep: .6 }).to(4.4, 6.6, { k: 'inlay', c: PEARL, map: 'diaper', rep: .62 });
    slab.to(4.98, 6.6, cast).to(5, 6.63, worn).to(5, 6.86).to(4.98, 6.9).to(5.46, 7.32, { k: 'inlay', c: PEARL }).to(5.5, 7.34, worn).to(5.5, 7.4).to(5.98, 7.4, { k: 'inlay', c: GLASS, map: 'frieze', rep: 1 / .48 }).to(6, 7.42, worn).to(6, 7.5).to(5.97, 7.52).to(5.97, 8.2, set(GLASS, 'scroll', 70)).to(6, 8.22, worn).to(6, 8.3).to(6.28, 8.3, cast).to(6.3, 8.33, worn).to(6.3, 8.4).to(6.28, 8.42).to(6.28, 8.76, chased('frieze', 76)).to(6.3, 8.78, worn).bow(-.04, .12, .03, N(3, 1)).to(4.2, 8.9, { c: GOLD, map: 'diaper', rep: .6 }); body.sweep(slab, SQ);
  });
  for (let k = 0; k < 4; k++) {
    const turned = side(k); base.tag('petals', () => base.at(turned, () => { for (let i = 0; i < 12; i++) { const o = { x: (i - 5.5) * 1.02, y: 1, z: 5.55, r0: 0, r1: .95, y0: 1, y1: .03, w: .56, cup: 0, out: .3, tip: .2 }; leaf(base, PI / 2, o, N(4, 2), N(4, 3), leafInk(PALE[[1, 1, 0][i % 3]]), { ao: .7 }); if (!low) base.at({ o: [o.x, 1.52, 6.27], x: [1, 0, 0], y: [0, .5, .866], z: [0, -.866, .5] }, () => knot(base, [0, 0, 0], .1, gem(i + k))); if (i < 11 && !low) leaf(base, PI / 2, { ...o, x: o.x + .51, r1: .8, w: .5, out: .24 }, 2, 3, { c: GOLD, map: 'petal' }, { ao: .4 }); } })); // 覆莲：两层，后面一层是金的
    body.tag('petals', () => body.at(turned, () => { const n = N(13, 7); for (let i = 0; i < n; i++) { const w = 5.0 / n; body.at({ o: [(i - (n - 1) / 2) * 10 / n, 6.62, 5.02], ...FLAT }, () => body.sheet(N(4, 2), 3, (g, v) => { const u = g * 2 - 1; return { p: [u * w * 1.12 * sin(PI * (.25 + .75 * v)) ** .8 * (v < 1 ? 1 : 0), .74 * v, .02 + .46 * v ** 2.2 - .05 * u * u], uv: [g, v], ao: mix(.4, 1, v) }; }, { ink: leafInk(PALE[(i % 2) * 2 + 1]) })); } })); // 仰莲，托着座沿
    body.tag('gems', () => body.at(turned, () => { for (let i = 0; i < 7; i++) { const u = (i - 3) * 1.55; if (!low) rose(body, u, 7.86, 5.985, .36, i + k, 6); stud(body, u, 7.86, 6.0, { rx: .17, h: .17, c: GEMS[(6 - i + k) % 7], n: N(8, 6), dome: N(2, 1), cut: true }); if (i < 6 && !low) body.at({ o: [u + .775, 7.86, 5.98], ...FLAT }, () => knot(body, [0, 0, 0], .11, pearl)); } }));
    // 束腰：一面三座宝龛，龛中一朵宝莲、一颗大宝；龛和龛中间金柱；四角四根大金柱
    body.tag('niches', () => body.at(turned, () => {
      const hw = .94, y0 = 2.7, y1 = 4.4, y2 = 5.5, J = N(8, 6), arch = (x) => y1 + (y2 - y1) * Math.sqrt(Math.max(0, 1 - (x / hw) ** 2)), line = [[-hw, y0, -1, 0], ...Array.from({ length: J + 1 }, (_, j) => { const a = PI - j / J * PI; return [cos(a) * hw, y1 + sin(a) * (y2 - y1), cos(a), sin(a)]; }), [hw, y0, 1, 0]], F = low ? [[0, .02], [.05, .22], [.26, 0]] : [[0, .02], [.04, .2], [.1, .13], [.17, .2], [.225, .17], [.26, 0]];
      for (let i = 0; i < 3; i++) body.at({ o: [(i - 1) * 2.75, 0, 4.4], ...FLAT }, () => {
        const c = [0x86a9d2, 0xd9a596, 0x8fbfb6][(i + k) % 3], all = line.length - 1, peak = (a) => 1 + .9 * Math.exp(-(((a - .5) / .075) ** 2));
        body.sheet(N(6, 4), N(5, 3), (u, v) => { const x = mix(-hw, hw, u), y = mix(y0, arch(x), v), d = Math.min(hw - Math.abs(x), y - y0, (arch(x) - y) * .8); return { p: [x, y, .02], n: [0, 0, 1], uv: [x, y], ao: mix(.35, .95, smooth(0, .3, d)) }; }, { ink: { k: 'inlay', c, map: 'diaper', rep: 1.35 } });
        body.sheet(all, F.length - 1, (u, v) => { const j = Math.round(u * all), q = line[j], [d, z] = F[Math.round(v * (F.length - 1))], e = d * peak((j - 1) / (all - 2)); return { p: [q[0] + q[2] * e, q[1] + q[3] * e, z], uv: [u * 7, d * 3], ao: z < .1 && z > .01 ? .55 : 1 }; }, { ink: worn, flip: true });
        body.block(-1.24, 2.42, -.02, 1.24, 2.7, .25, worn, { b: .04, skip: '-z' }); body.sheet(1, 1, (u, v) => ({ p: [mix(-1.2, 1.2, u), mix(2.47, 2.65, v), .255], n: [0, 0, 1], uv: [u * 13, v] }), { ink: { c: GOLD, map: 'frieze' } });
        body.at({ o: [0, 4.35, .03], x: [1, 0, 0], y: [0, 0, 1], z: [0, -1, 0] }, () => { for (const [n, r, w, z, ink] of [[N(8, 6), .72, .27, .0, { c: GOLD, map: 'petal' }], [N(6, 0), .5, .23, .05, leafInk(PALE[(i + k) % 7])]]) for (let j = 0; j < n; j++) { const a = (j + (z ? .5 : 0)) / n * TAU, d = [cos(a), 0, sin(a)]; body.at({ o: [d[0] * .2, z, d[2] * .2], x: [d[2], 0, -d[0]], y: d, z: [0, 1, 0] }, () => body.petal({ w, L: r - .2, belly: .05, cup: .25, curl: .04, ink, nu: 2, nv: 2 })); } body.gem({ rx: .23, h: .3, c: GEMS[(i * 2 + k) % 7], n: N(9, 6), dome: N(2, 1), gold: worn, cut: true }); });
        for (const s of low ? [] : [-1, 1]) for (let j = 0; j < 4; j++) knot(body, [s * .55, 3.42 - j * .13, .09], j === 3 ? .075 : .05, j === 3 ? lit(i + k) : pearl); // 垂下来的珠
        if (!low) knot(body, [0, 3.3, .1], .06, pearl), knot(body, [0, 3.12, .1], .1, lit(i + 3));
      });
      for (const u of [-1.375, 1.375]) { body.at({ o: [u, 0, 4.44], ...FLAT }, () => { body.sweep(new Profile(.13, 2.2, worn).to(.13, 2.42).to(.075, 2.55).to(.075, 6.1).to(.13, 6.25).to(.13, 6.6), circle(N(5, 4))); }); if (!low) for (const y of [3.2, 5.0, 5.7]) knot(body, [u, y, 4.51], .065, gem(y * 10 | 0)); }
      body.at({ o: [4.5, 0, 4.5], ...FLAT }, () => {
        const P = new Profile(.75, 2.2, worn).to(.75, 2.4).bow(-.03, .14, .04, 2).bow(-.2, .28, -.05, N(3, 1), cast).to(.52, 2.96, worn).to(.45, 3, cast).to(.44, 4.1, { ...set(PEARL, 'scroll', 2), rep: 1 }).to(.43, 5.2, { ...set(PEARL, 'scroll', 2), rep: 1 }).to(.5, 5.24, worn).to(.5, 5.38).to(.46, 5.42).bow(.3, .74, -.09, N(4, 2), cast).to(.8, 6.28, worn).to(.8, 6.42).to(.76, 6.46).to(.76, 6.6); body.sweep(P, circle(N(8, 6)));
        const n = N(8, 5); for (let j = 0; j < n; j++) { const a = j / n * TAU, d = [cos(a), 0, sin(a)]; body.at({ o: [d[0] * .47, 5.5, d[2] * .47], x: [d[2], 0, -d[0]], y: [d[0] * .28, .96, d[2] * .28], z: [d[0] * .96, -.28, d[2] * .96] }, () => body.petal({ w: .19, L: .74, belly: .0, cup: .25, curl: .09, ink: leafInk(PALE[(j + k) % 7]), nu: 2, nv: N(4, 3) })); if (!low && j % 2 === 0) knot(body, [d[0] * .52, 2.91, d[2] * .52], .05, gem(j)); }
      });
    }));
  }
  // ---------- 座面：两重大莲瓣围着，当中圆座，铺着宝花 ----------
  body.tag('seat', () => {
    const nu = N(4, 2), nv = 4; bloom(body, 20, { y: 8.7, r0: 3.2, r1: 6.3, y0: 0, y1: 1.5, w: 1.05, cup: .2, out: .5 }, nu, nv, (i) => leafInk(PALE[(i * 3) % 7]), 0, { ao: .6 }); bloom(body, 20, { y: 8.8, r0: 3.0, r1: 5.4, y0: 0, y1: HI - 8.6, w: .95, cup: .2, out: .4 }, N(3, 2), nv, (i) => leafInk(i % 2 ? WHITE : ROSE), .5, { ao: .6 });
    body.sweep(new Profile(4.6, 8.8, cast).to(4.7, HI - .8, chased('frieze', 30)).bow(-.1, .1, .03, 2, worn).to(4.1, HI - .68, cast), circle(N(36, 20)));
    const silk = (c, rep) => ({ k: 'silk', c, map: 'brocade', rep }), top = body.cushion({ R: 4.42, y: HI - .7, h: .74, n: N(48, 20), rows: N(3, 2), top: silk(0xd98f94, .62), side: silk(0x5f86bd, 1), band: { k: 'silk', c: LAPIS, map: 'scroll' }, cord: worn, swell: .07, dent: .24, seat: 1.7, rep: .62, ribbon: .62 }); // 坐垫：鼓起来，当中一个坐印（座空着）
    const n = N(20, 10); for (let i = 0; i < n; i++) { const r = 4 * Math.sqrt((i + 2.5) / (n + 2)), a = i * 2.39996, s = .34 + .16 * ((i * 7) % 5) / 4; body.at({ o: [cos(a) * r, top(r) + .015, sin(a) * r], x: [cos(i), 0, sin(i)], y: [0, 1, 0], z: [-sin(i), 0, cos(i)] }, () => flower(body, s, leafInk(VIVID[i % 5]), lit(i + 4), 5 + i % 3)); }
    for (let i = 0; i < 20; i += low ? 2 : 1) { const a = (i + .5) / 20 * TAU, d = [cos(a), 0, sin(a)]; body.at({ o: [d[0] * 5.62, 9.68, d[2] * 5.62], x: [-d[2] * .3, 0, d[0] * .3], y: [d[0] * .19, .23, d[2] * .19], z: [d[0] * .23, -.19, d[2] * .23] }, () => flower(body, 1, leafInk(PALE[(i + 2) % 7]), lit(i), 6)); } // 大瓣和大瓣中间也落着花，从下面抬头看得到
  });
  // ---------- 座四角生出来的四朵莲花 ----------
  body.tag('lotuses', () => SQUARE.forEach(([a, b], q) => {
    const x = a * 6.1, z = b * 6.1, R = 2.5, y = 10.4, up = (d, h, t) => ({ o: [x + d[0] * h, t, z + d[2] * h], x: [d[2], 0, -d[0]], y: d, z: [0, 1, 0] });
    body.at({ o: [x, 0, z], ...FLAT }, () => {
      body.sweep(new Profile(.54, 1, worn).to(.54, 1.1).to(.5, 1.14).bow(0, .12, .03, 2).to(.46, 1.3, cast).to(.45, 2.9, { ...set(JADE, 'scroll', 2), rep: 1 }).to(.43, 4.2, { ...set(JADE, 'scroll', 2), rep: 1 }).to(.42, 5.4, { ...set(JADE, 'scroll', 2), rep: 1 }).to(.44, 5.44, worn).bow(0, .24, .02, 2).to(.4, 5.76, cast).to(.38, 6.95, { ...set(JADE, 'scroll', 2), rep: 1 }).to(.36, 8.1, { ...set(JADE, 'scroll', 2), rep: 1 }).to(.34, 9.3, { ...set(JADE, 'scroll', 2), rep: 1 }).to(.37, 9.34, worn).bow(0, .16, .025, 2).to(.36, 9.54, cast).bow(.34, .86, -.08, N(4, 2), { k: 'inlay', c: JADE }), circle(N(8, 5)));
      const n = N(8, 5); for (let i = 0; i < n; i++) { const t = i / n * TAU, d = [cos(t), 0, sin(t)]; body.at({ o: [d[0] * .465, 1.24, d[2] * .465], x: [d[2], 0, -d[0]], ...{ y: [0, 1, 0], z: d } }, () => body.petal({ w: .21, L: .85, belly: .03, cup: .25, curl: .04, ink: leafInk(i % 2 ? 0x9fc4b2 : JADE), nu: 2, nv: N(4, 3) })); if (!low) knot(body, [d[0] * .42, 5.56, d[2] * .42], .062, gem(i + q)); } // 茎从台里生出来，根上包着叶，中间一道宝环
    });
    const at = { x, y, z }, nv = N(4, 3), nu = N(4, 2); // 三重瓣：一瓣一种宝
    bloom(body, 10, { ...at, r0: R * .15, r1: R, y0: 0, y1: R * .34, w: R * .30, cup: .55, out: R * .10 }, nu, nv, (i) => leafInk(PALE[(i + q) % 7]), 0, { ao: .5 }); bloom(body, 10, { ...at, r0: R * .13, r1: R * .74, y0: R * .05, y1: R * .66, w: R * .27, cup: .55, out: R * .14 }, N(3, 2), nv, (i) => leafInk(PALE[(i * 3 + q + 2) % 7]), .5, { ao: .45 }); bloom(body, N(15, 9), { ...at, r0: R * .10, r1: R * .36, y0: R * .08, y1: R * .82, w: R * N(.10, .15), cup: .5, out: R * .10 }, 2, 3, leafInk(0xfff1d6), .5, { ao: .4 });
    for (let i = 0; i < 10; i += N(1, 2)) { const t = i / 10 * TAU, d = [cos(t), 0, sin(t)]; for (const [r, h, s] of low ? [[1.75, .43, .13]] : [[1.2, .16, .11], [1.8, .42, .125]]) knot(body, [x + d[0] * r, y + h, z + d[2] * r], s, lit(i + q)); } // 一瓣上几颗宝，自己发光（「一一寶出百億光明」）
    body.at({ o: [x, 0, z], ...FLAT }, () => { body.sweep(new Profile(.1, y + .25, cast).to(.33, y + .35).bow(.15, .45, -.05, N(3, 1), worn).to(.48, y + .85).to(.4, y + .88, cast).to(0, y + .9, { k: 'inlay', c: 0xffe2a0 }), circle(N(12, 7))); body.at({ o: [0, 12.4, 0], ...FLAT }, () => body.ball(.62, { k: 'glow', c: 0xfff0d2 }, N(10, 6), N(6, 4))); });
  }));

  // ---------- 帐：四根柱、一圈檐、顶上的莲和珠 ----------
  tent.tag('posts', () => SQUARE.forEach(([a, b], q) => tent.at({ o: [a * POST, 0, b * POST], ...FLAT }, () => {
    const n = N(8, 5), vine = { ...set(PEARL, 'scroll', 2), rep: 1 }, arc = N(2, 1); tent.sweep(new Profile(.85, 0, worn).to(.85, .08).to(.835, .1).to(.835, 1.06, set(LAPIS, 'scroll', 8)).to(.85, 1.08, worn).to(.85, 1.2).to(.9, 1.2, cast).to(.9, 1.24, worn).to(.885, 1.26).to(.885, 1.53, chased('frieze', 6)).to(.9, 1.55, worn).to(.86, 1.6).to(.4, 1.6, cast), SQ);
    for (let k = 0; k < 4; k++) tent.at(side(k), () => stud(tent, 0, .58, .832, { rx: .2, ry: .24, h: .055, c: GEMS[(q + k * 2) % 7], n: N(8, 6), dome: N(2, 1) }));
    const P = new Profile(.8, 1.6, cast).bow(-.3, .7, -.1, arc).to(.52, 2.34, worn).to(.52, 2.44).to(.48, 2.48, cast).to(.475, 4.18, vine).to(.47, 5.88, vine).to(.46, 7.58, vine).to(.585, 7.7, worn).to(.6, 7.8).to(.585, 7.82).to(.585, 8.38, set(CORAL, 'scroll', 5)).to(.605, 8.4, worn).to(.6, 8.44).to(.45, 8.6, cast);
    P.to(.435, 10.25, vine).to(.425, 11.9, vine).to(.41, 13.55, vine).to(.40, 15.15, vine).to(.56, 15.3, worn).bow(0, .16, .03, 2).to(.44, 15.7, cast).to(.42, 16).bow(.58, 1.2, -.12, N(4, 2)).to(1.03, 17.24, worn).to(1.05, 17.8).to(.9, 17.84); tent.sweep(P, circle(n));
    bloom(tent, 8, { y: 1.6, r0: .55, r1: .95, y0: .8, y1: .03, w: PI * 1.5 / 2 / 8 * 1.08, cup: 0, out: .14, tip: .25 }, N(4, 2), N(4, 3), (i) => leafInk(i % 2 ? WHITE : 0xd4e2ea)); bloom(tent, 8, { y: 14.6, r0: .5, r1: 1.7, y0: 0, y1: 2, w: .55, cup: .3, out: .3 }, N(4, 2), N(4, 3), (i) => leafInk(PALE[(i + q) % 7])); // 覆莲、柱头的仰莲
    const m = N(8, 0); for (let i = 0; i < m; i++) { const t = i / m * TAU, d = [cos(t), 0, sin(t)]; knot(tent, [d[0] * .575, 8.1, d[2] * .575], .085, gem(i * 2 + q)); }
    tent.sweep(new Profile(.9, 17.6, cast).to(.9, 17.7, worn).bow(-.6, .8, -.2, N(4, 2), cast).to(.32, 18.55, worn).to(.4, 18.8).to(.3, 18.9), circle(N(8, 6))); tent.at({ o: [0, 19.4, 0], ...FLAT }, () => tent.ball(.7, { k: 'glow', c: 0xffe6bc }, N(10, 6), N(6, 4)));
  })));
  tent.tag('eaves', () => {
    tent.sweep(new Profile(-.28, EAVE, cast).to(.28, EAVE).to(.3, EAVE + .03, worn).to(.3, EAVE + .1).to(.28, EAVE + .12).to(.28, EAVE + .58, set(LAPIS, 'scroll', 200)).to(.3, EAVE + .6, worn).to(.3, EAVE + .67).to(.27, EAVE + .7).to(-.27, EAVE + .7, cast).to(-.28, EAVE + .67, worn).to(-.28, EAVE, chased('frieze', 180)), rect(POST, POST));
    for (let k = 0; k < 4; k++) tent.at(side(k), () => { for (let i = 0; i < 12; i++) { const u = -POST + (i + .5) / 6 * POST; knot(tent, [u, EAVE + .35, POST + .34], .15, gem(i + k)); if (!low || i % 4 === 1) rose(tent, u, EAVE + .35, POST + .3, .33, i + k * 2, N(6, 5)); } }); // 杂花：一朵一朵的宝花嵌在檐上
  });
  tent.tag('crown', () => {
    const t = TOP, n = N(24, 14); tent.sweep(new Profile(2.6, t - .6, cast).to(2.6, t - .56, worn).to(2.86, t - .16, { c: GOLD, map: 'frieze', rep: 2 }).to(2.9, t - .1, worn).to(2.8, t).bow(-1.2, .4, -.12, N(4, 2), cast).to(1.5, t + .5, worn).to(1.5, t + .62).bow(-.3, .58, -.1, N(3, 1), cast).to(0, t + 1.2), circle(n));
    bloom(tent, 10, { y: t + .8, r0: .8, r1: 3, y0: 0, y1: 1.8, w: .95, cup: .4, out: .4 }, N(4, 2), N(5, 4), (i) => leafInk(PALE[(i * 3) % 7])); for (let i = 0; i < N(12, 6); i++) { const a = i / N(12, 6) * TAU; knot(tent, [cos(a) * 2.84, t - .13, sin(a) * 2.84], .07, lit(i)); }
    tent.at({ o: [0, t + 3.6, 0], ...FLAT }, () => tent.ball(1.27, { k: 'glow', c: 0xffeccb }, N(14, 9), N(9, 6))); tent.sweep(new Profile(.42, t + 4.7, worn).bow(-.1, .22, .06, 2).to(.2, t + 5.1, cast).to(.26, t + 5.3, worn).to(.14, t + 5.5, cast).to(.18, t + 5.75, worn).to(.07, t + 6, cast).to(0, t + 7.7, worn), circle(N(10, 6)));
  });

  const drape = (u, v) => { const k = 1 - v, r = POST * (.17 + .83 * k); return [u * r, EAVE + .6 + (TOP - EAVE - .6) * v ** 1.25 - sin(PI * v) * 2.4 * (1 - .35 * u * u) + .8 * Math.abs(u) ** 3 * k, r]; }, hem = (u) => 2.0 + 1.2 * Math.abs(sin(u * PI * 2.5)), lobe = (u) => { const i = Math.floor(u * 10), t = u * 10 - i; return mix(hem(i / 10), hem((i + 1) / 10), t); }, skirt = (u, v) => [u * (POST + .3), EAVE - v * lobe(u), POST + .3 + .37 * sin(PI * v)];
  const faceUp = (f, u, v) => { const p = f(u, v), a = f(u + .01, v).map((c, i) => c - p[i]), b = f(u, v + .01).map((c, i) => c - p[i]), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.sqrt(n[0] ** 2 + n[1] ** 2 + n[2] ** 2) || 1, s = n[1] + n[2] * .5 < 0 ? -1 / l : 1 / l; return [p, n.map((c) => c * s)]; };
  const cord = (list, r) => { let last = null; list.forEach(([p, n], i) => { const q = list[Math.min(i + 1, list.length - 1)][0], o = list[Math.max(0, i - 1)][0], d = q.map((c, k) => c - o[k]), t = [d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]], l = Math.sqrt(t[0] ** 2 + t[1] ** 2 + t[2] ** 2) || 1, id = [-1, 1].map((s) => tent.v(p.map((c, k) => c + t[k] / l * r * s), n.map((c, k) => c * .5 + t[k] / l * s), i * .5, (s + 1) / 2, worn)); if (last) tent.tri(last[0], last[1], id[1]).tri(last[0], id[1], id[0]); last = id; }); }; // 一条：两边的法线往外撇，看上去是圆的
  // ---------- 檐里：一面三段垂弧的幔，金边，底下交叉的珠网 ----------
  tent.tag('swags', () => { const z = POST - .06, wide = (POST - .5) * 2 / 3, n = N(10, 6), sag = (t) => .3 + 1.1 * sin(PI * t); for (let k = 0; k < 4; k++) tent.at(side(k), () => { for (let j = -1; j <= 1; j++) {
    const X = (t) => (j + t - .5) * wide, pleat = (t) => .17 * Math.abs(sin(t * n * PI * .5)); tent.sheet(n * N(2, 1), 1, (u, v) => ({ p: [X(u), EAVE + .02 - v * (sag(u) + .02), z + pleat(u) * (.3 + .7 * v) * N(1, 0)], uv: [u * wide, v * sag(u)], ao: mix(.6, 1, v) * (Math.round(u * n * 2) % 2 ? .62 : 1) }), { ink: { k: 'silk', c: 0xb8434a, map: 'brocade', rep: .8 } });
    for (const [d, r, o] of [[0, .05, .21], [.13, .028, .19]]) cord(Array.from({ length: n + 1 }, (_, i) => [[X(i / n), EAVE - sag(i / n) - d, z + o], [0, 0, 1]]), r);
    if (low) { for (let i = 1; i < n; i += 2) knot(tent, [X(i / n), EAVE - sag(i / n) - .2, z + .1], .08, pearl); continue; }
    for (let i = 0; i <= n; i++) { const at = (e, d) => [[X(e / n), EAVE - sag(e / n) - d, z + .19], [0, 0, 1]], end = (e) => at(clamp(e, 0, n), .55); if (i < n) cord([at(i, .13), end(i + 1)], .017), cord([at(i + 1, .13), end(i)], .017); knot(tent, end(i)[0], .07, pearl); if (i % 2 && i < n) knot(tent, [X(i / n), EAVE - sag(i / n) - .02, z + .26], .075, gem(i + j + k)); }
  }
    for (const e of [-1.5, -.5, .5, 1.5]) { const x0 = e * wide, L = low ? 1.5 : 1.7, m = N(8, 4), f = (u, v) => { const q = u * 2 - 1, w = mix(.24, .66, v ** .7), s = v * L * (1 - .3 * Math.abs(q)); return { p: [x0 + q * w, EAVE + .02 - s, z + .13 + .12 * v ** .5 * Math.abs(sin(u * m * PI / 2)) * N(1, 0)], uv: [q * .8, s], ao: mix(.6, 1, v) * (Math.round(u * m) % 2 ? 1 : .6) }; };
      tent.sheet(m, 2, (u, v) => f(u, v * .9), { ink: { k: 'silk', c: 0x3f69ad, map: 'brocade', rep: 1.1 } }).sheet(m, 1, (u, v) => { const q = f(u, .9 + v * .1); return { ...q, uv: [u * 6, v] }; }, { ink: { k: 'silk', c: 0xe3b24a, map: 'frieze' } }); if (!low) tent.tassel([x0, EAVE + .04 - L, z + .22], .42, { k: 'silk', c: 0xb8434a }, worn), knot(tent, [x0, EAVE - .1, z + .28], .13, gem(e * 2 + k + 3)); } // 接缝上垂下来的天缯：打褶、滚金边、坠一个穗
  }); });
  // ---------- 帐底正中：一轮放射的纹，金和琉璃相间，头上一颗珠 ----------
  tent.tag('wheel', () => { const n = N(24, 12), y0 = TOP - .52, hub = 2.5, far = 5.4, under = (a, r) => { const c = Math.abs(cos(a)), s = Math.abs(sin(a)), q = r * Math.max(c, s), v = clamp((1 - q / POST) / .83); return drape(Math.min(c, s) / Math.max(c, s), v)[1] - .1; };
    tent.sweep(new Profile(0, y0 - .1, set(LAPIS, 'diaper', 1)).to(1, y0 - .1, { k: 'inlay', c: LAPIS }).to(2.3, y0 - .06, set(LAPIS, 'scroll', 9)).to(2.4, y0 - .1, worn).to(hub, y0 - .02), circle(N(24, 14))); tent.at({ o: [0, y0 - .1, 0], x: [1, 0, 0], y: [0, -1, 0], z: [0, 0, -1] }, () => { flower(tent, 1.05, leafInk(WHITE), lit(0), 8); });
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, p = [0, 1, 2, 3].map((j) => { const r = mix(hub - .05, i % 2 ? far : far - .7, j / 3); return [cos(a) * r, j ? under(a, r) : y0 - .06, sin(a) * r]; }); tent.tube(p, [.08, N(.13, .09), N(.13, .1), .07], i % 2 ? worn : { k: 'gem', c: AQUA }, N(4, 3)); knot(tent, p[3], .15, i % 2 ? pearl : lit(i)); }
  });
  // ---------- 罗网：一条条网索绕过整座帐顶、再从檐下垂一圈；结上有宝，有的开成一朵宝花 ----------
  tent.tag('net', () => { for (let k = 0; k < 4; k++) tent.at(side(k), () => {
    for (const [f, X, H] of [[drape, (v) => 10 * (1.2 - v), 11], [skirt, () => 10, 2.4]]) for (const s of [-1, 1]) for (let cell = low ? 2 : f === drape ? 1 : 1.45, c = Math.ceil((-14) / cell) + .5; c * cell < 25; c++) { // 斜着走的一条：s·x + y = c（和原来网纹的格子一样大）
      const list = [], put = (y) => { const v = y / H, x = (c * cell - y) * s, w = X(v); if (v >= -1e-6 && v <= 1.0001 && Math.abs(x) <= w + 1e-6) list.push(faceUp(f, x / w, Math.min(1, Math.max(0, v)))); };
      const ends = f === drape ? [(c * cell - 12) / 0, (12 + c * cell) / 21].filter(Number.isFinite) : [c * cell - 10, c * cell + 10], ys = [0, H, ...ends]; for (let d = Math.floor(-25 / cell) + .5; d * cell < 25; d++) { const y = (c - d) * cell / 2; ys.push(y); } // 结在另一族穿过的地方
      { const on = [...new Set(ys.map((y) => +y.toFixed(5)))].filter((y) => y >= 0 && y <= H).sort((p, q) => p - q), step = f === drape ? 2 : 1; on.forEach((y, i) => { if (i % step === 0 || i > on.length - 3 || i < 3) put(y); }); } if (list.length > 1) cord(list, .042);
      if (s > 0) for (let d = Math.floor(-25 / cell) + .5; d * cell < 25; d++) { const y = (c - d) * cell / 2, x = (c + d) * cell / 2, v = y / H, w = X(v); if (v < .02 || v > (f === drape ? .84 : .9) || Math.abs(x) > w - .02) continue; const [p, n] = faceUp(f, x / w, v), a = Math.round(c - .5), b = Math.round(d - .5), i = Math.abs(a * 3 + b * 5 + k); if ((a + b) & 1 && f === drape) continue; if (i % 14 === 0 && !low && Math.abs(x) < w * .92) { const t = [n[1], -n[0], 0], l = Math.sqrt(t[0] ** 2 + t[1] ** 2) || 1, e = t.map((q) => q / l), z = [e[1] * n[2] - e[2] * n[1], e[2] * n[0] - e[0] * n[2], e[0] * n[1] - e[1] * n[0]], dn = n.map((q) => -q); tent.at({ o: p, x: e, y: dn, z }, () => flower(tent, f === drape ? .3 : .22, leafInk(PALE[i % 7]), lit(i), 6)); } else knot(tent, p, f === drape ? .125 : .095, i % 3 ? gem(i) : pearl); }
    }
    for (const [f, v] of [[skirt, 1], [drape, 0], [drape, .87]]) { const n = f === skirt ? N(40, 20) : N(12, 6); cord(Array.from({ length: n + 1 }, (_, i) => faceUp(f, i / n * 2 - 1, v)), f === skirt ? .045 : .09); } // 上下几道金边
  }); });
  // ---------- 帐身：薄的天衣，透光（另一个材质） ----------
  cloth.tag('cloth', () => { for (let k = 0; k < 4; k++) cloth.at(side(k), () => { for (const [f, nu, nv, s] of [[drape, 10, 8, 11], [skirt, N(30, 20), 2, 2.4]]) cloth.sheet(nu, nv, (u, v) => { const [p, n] = faceUp(f, u * 2 - 1, v); return { p, n, uv: [u * 10 * (f === drape ? 1.2 - v : 1), v * s], tint: f === drape ? .8 + .2 * v : .8 }; }, { ink: { k: 'silk', c: 0xfdf3e8 } }); }); });
  // ---------- 宝铃：帐脚一圈，帐面两圈；口沿外撇，里面有舌 ----------
  tent.tag('bells', () => { const n = N(12, 8), rim = 4, one = (p, s) => { const [x, y, z] = p, h = (r, q, ink) => ({ r: r * s, y: y + q * s, ink }), rows = low ? [h(.36, -.9), h(.21, -.45), h(.03, .1)] : [h(.36, -.9), h(.27, -.72), h(.2, -.42), h(.05, -.1), h(.02, .16)], P = new Profile(rows[0].r, rows[0].y, worn); for (const q of rows.slice(1)) P.to(q.r, q.y); tent.at({ o: [x, 0, z], ...FLAT }, () => tent.sweep(P, circle(rim))); if (!low) knot(tent, [x, y - .96 * s, z], .1 * s, pearl); };
    for (let k = 0; k < 4; k++) tent.at(side(k), () => { for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; one([u * POST * .98, EAVE - hem(u), POST + .3], .9); } for (const v of [.18, .42]) for (let i = 0; i < 7; i++) one(drape((i + .5) / 3.5 - 1, v), .75); }); });

  const parts = { base, body, tent, cloth }; return { parts: Object.fromEntries(Object.entries(parts).map(([k, m]) => [k, m.done()])), map: maps(size), stats: Object.fromEntries(Object.entries(parts).flatMap(([k, m]) => [...Object.entries(m.stats).map(([n, v]) => [`${k}.${n}`, v]), [k, m.faces]])) };
}
