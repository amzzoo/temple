// 静山寺 · 兜率天四角宝柱的高精度形体（#783 第 14 件）：「持宮四角有四寶柱，一一寶柱有百千樓閣，梵摩尼珠以為絞絡」（上生经）。只有数字，worker 里算；装起来在 native-hero.js。
// 外形、高低、小阁和珠串在哪里都和原来的（tushita-forms.js 的 pillar、kiosk、strings）一样；分三份：柱身、小阁（原来各转各的角度）、珠串。y 过了 NEAR 米只留原来那样的份量：站在地上看不清。
import { Profile, TAU, circle, facets, mix } from './carve-kit.js';
import { Raw, face, hem, stud } from './native-carve.js';

const { sin, cos, PI, max } = Math;
export const TONE = [1.055, 1.055]; // 整件乘多少（细、中），和原来的平均色对上：hero-tone.mjs 量
export const HEX = { GOLD: 0xdca845, PEARL: 0xf1e9da, LAPIS: 0x34558f, ROSE: 0xeccac2, CORAL: 0xb5584a, JADE: 0x8fb0a2, GLASS: 0xa5c0d0, WHITE: 0xffffff };
const g = { c: HEX.GOLD }, stone = (c, lift = 1, s = .5) => ({ c, s, lift }), pearl = stone(HEX.PEARL), lapis = stone(HEX.LAPIS), glow = stone(0xfbe8c4, 1.2), bead = stone(0xf3efe4, 1.08);
const BODY = [HEX.PEARL, 0xdfe8ec, 0xf1e6cd], SETS = [HEX.CORAL, HEX.LAPIS, HEX.JADE, HEX.GLASS], ROOF = [0xf4eee2, 0xb9cddb, 0xeee7d6, 0xc6d8cf, 0xe8d3a0, 0xccd3e4, 0xf4eee2];
export const NEAR = [33, 14]; // 这个高度以下刻细的：细档、中档

function shaft(low) {
  const m = new Raw(null, TONE[+low]), top = NEAR[+low], N = low ? 24 : 48, ring = (y, r, n, q, ink, w = 5) => { for (let i = 0; i < n; i++) m.at(face(i / n * TAU, r, y), () => m.ball(q, ink, w, w > 5 ? 4 : 3)); };
  // 台：绀琉璃，两道线脚，中间一圈嵌宝；上面覆莲两重
  m.tag('foot', () => {
    m.sweep(new Profile(4.4, 0, lapis).to(4.4, .16).to(4.3, .22, g).to(4.3, .28).to(4.2, .32, lapis).to(4.2, .82).to(4.3, .86, g).to(4.3, .92).to(4.4, .98, lapis).to(4.4, 1.1).to(4.52, 1.12, g).bow(0, .36, .08, low ? 2 : 4).to(3.5, 1.5).to(3.3, 1.5, stone(HEX.PEARL, .9)).bow(-.3, 1.75, -.12, low ? 2 : 4).to(3.05, 3.3, g).bow(0, .46, .07, 3).to(2.6, 3.84), circle(N));
    for (let i = 0, n = low ? 16 : 32; i < n; i++) { const a = (i + .5) / n * TAU, big = i % 2; m.at(stud(a, 4.19, .57), () => m.gem({ rx: big ? .26 : .13, ry: big ? .15 : .13, h: .09, c: SETS[(i >> 1) % 4], n: low ? 6 : 10, dome: 2, gold: g, k: 'gem' })); }
    if (!low) ring(1.3, 4.58, 72, .07, bead);
    for (const [n, r, out, h, turn, ink] of [[16, 3.12, 1.2, 1.78, 0, stone(HEX.PEARL, 1.04)], [16, 3.05, 1.05, 1.5, .5, stone(HEX.ROSE, 1.02)]]) for (let i = 0; i < n; i++) { // 覆莲：从上往下翻开
      const a = (i + turn) / n * TAU, w = PI * 3.7 / n * 1.06, nu = low ? 2 : 6, nv = low ? 3 : 7;
      m.sheet(nu, nv, (a0, v0) => { const q = low ? a0 * 2 - 1 : hem(a0 * 2 - 1, .9, 2 / nu), v = v0 >= 1 ? 1 : v0 / (1 - 1 / nv) * .93, wide = w * Math.abs(sin(PI * mix(.22, 1, v ** 1.1))) ** .7, bow = sin(PI * v * .92), R = r + out * v ** 1.15 + bow * .2 - .06 * q * q * (1 - v) + (v > .9 ? .05 : 0), y = 3.26 - h * v ** 1.25 + .14 * v ** 6, t = q * wide / R; return { p: [cos(a + t) * R, y, sin(a + t) * R], ao: mix(.55, 1, v) * (1 - .25 * Math.abs(q) ** 4), ink: v0 >= 1 || !low && Math.abs(q) > .95 ? g : ink }; }, { ink, flip: true });
    }
  });
  // 柱身：十二道金棱，中间鼓起的玉面，面心嵌宝；每九米一道箍，箍下仰莲、箍上一圈珠
  m.tag('body', () => {
    for (let i = 0; i <= 9; i++) {
      const y0 = i ? 4.7 + (i - 1) * 9 + 9 : 4, y1 = i < 9 ? 4.4 + (i + 1) * 9 - .9 : 88, r = 2.5 - max(0, i) * .1, r1 = i < 9 ? 2.5 - (i + 1) * .1 : 2.4, hex = i < 9 ? BODY[(i + 1) % 3] : HEX.PEARL, fine = y0 < top;
      if (!fine) m.sweep(new Profile(r, y0, stone(hex, .92)).to(mix(r, r1, .5), (y0 + y1) / 2).to(r1, y1), low ? facets(12) : circle(24));
      else for (let k = 0; k < 12; k++) {
        const a = k / 12 * TAU, half = PI / 12 * .91, R = (v) => mix(r, r1, v); // 一片玉面
        m.sheet(4, 5, (u, v) => { const t = (u * 2 - 1) * half, q = R(v) - .07 + .1 * cos((u * 2 - 1) * 1.45); return { p: [cos(a + t) * q, mix(y0, y1, v), sin(a + t) * q], ao: mix(.62, 1, sin(PI * u) ** .6) * mix(.75, 1, sin(PI * v) ** .3) }; }, { ink: stone(hex, 1.05) });
        const b = a + PI / 12; m.sheet(3, 1, (u, v) => { const t = (u * 2 - 1), q = R(v) + .05 * (1 - t * t) + .0; return { p: [cos(b + t * PI / 12 * .11) * q, mix(y0, y1, v), sin(b + t * PI / 12 * .11) * q] }; }, { ink: g });
        for (const [h, big] of [[.18, 0], [.5, 1], [.82, 0]]) m.at(stud(a, R(h) + .015, mix(y0, y1, h)), () => m.gem({ rx: big ? .2 : .13, ry: big ? .48 : .13, h: .1, c: SETS[(k + i + (big ? 0 : 2)) % 4], n: low ? 5 : big ? 8 : 6, dome: low ? 1 : 2, gold: g }));
      }
      if (i === 9) continue; const y = 4.4 + (i + 1) * 9, q = r1; // 箍
      const P = new Profile(q, y - .9, stone(hex, .9)).to(q + .5, y - .62, g); if (fine) P.bow(0, .16, .05, 3).to(q + .44, y - .4, lapis).to(q + .44, y - .2).to(q + .5, y - .14, g).bow(0, .14, .05, 3).to(q, y + .3, stone(BODY[(i + 2) % 3], .85)); else P.to(q + .55, y - .6).to(q + .55, y).to(q, y + .3, stone(BODY[(i + 2) % 3], .85));
      m.sweep(P, circle(low ? 16 : fine ? 36 : 20));
      if (!fine) continue;
      ring(y - .3, q + .45, 24, .1, i % 2 ? stone(HEX.CORAL) : bead, low ? 4 : 6);
      for (let k = 0; k < 18; k++) m.at(face((k + .5) / 18 * TAU, q + .02, y - 1.35, 1, .42), () => m.petal({ w: .42, L: .86, curl: .16, cup: .2, belly: .06, ink: k % 2 ? stone(HEX.ROSE) : pearl, rim: g, nu: 2, nv: 4 }));
    }
    m.sweep(new Profile(2.4, 88, g).to(1.7, 88.4).to(1.5, 89, pearl).to(.9, 89.6, g).to(0, 89.7), circle(low ? 8 : 16));
    for (let k = 0; k < 8; k++) m.at(face(k / 8 * TAU, 1.4, 86, 1, .8), () => m.petal({ w: 1.25, L: 3.1, curl: .3, cup: .3, belly: .3, ink: stone(HEX.ROSE, 1.05, 0), nu: 2, nv: 4 }));
    m.at({ o: [0, 91.4, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => m.ball(1.2, stone(0xeef1f8, 1.4), 12, 6));
  });
  return m;
}

// 一座小阁：六角的台、勾栏、六根柱、亮着的龛、两重带棱的檐、宝顶、檐角的铃
function kiosk(m, tint, deep) {
  const roof = stone(tint), rib = (y0, r0, y1, r1, n) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; m.tube([[cos(a) * r0, y0 + .05, sin(a) * r0], [cos(a) * mix(r0, r1, .5), mix(y0, y1, .36), sin(a) * mix(r0, r1, .5)], [cos(a) * r1, y1, sin(a) * r1]], [.034, .028, .022], g, 3); } };
  if (!deep) { m.sweep(new Profile(.2, -.5, g).to(1.12, -.06).to(1.12, .06).to(.62, .06, stone(0xf6d9a6, 1.04)).to(.6, 1, stone(0xfbe8c4, 1.14)).to(1.38, 1.04, g).to(.95, 1.46, roof).to(.3, 2.12).to(0, 3.12, g), circle(6)); return; }
  m.sweep(new Profile(.16, -.62, g).bow(.5, .3, -.06, 2).bow(.46, .24, .05, 2, roof).to(1.16, -.06, g).to(1.16, .05).to(.4, .06, stone(0xf6d9a6)), circle(18));
  for (let i = 0; i < 12; i++) m.at(face((i + .5) / 12 * TAU, .62, -.36, 1, .95), () => m.petal({ w: .15, L: .46, curl: .06, cup: .15, belly: .04, ink: i % 2 ? pearl : stone(HEX.ROSE), nu: 2, nv: 2 }));
  m.sweep(new Profile(.56, .06, glow).to(.56, 1.0), circle(12)); // 里面亮的
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU, b = a + TAU / 12; m.at({ o: [cos(a) * .84, .05, sin(a) * .84], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => m.sweep(new Profile(.085, 0, g).to(.085, .08).to(.05, .12, pearl).to(.045, .78).to(.1, .9, g).to(.1, .97), circle(6)));
    m.at(face(b, .74, .06), () => { const A = (t, r) => [cos(t) * r, .5 + sin(t) * r * 1.15]; // 马蹄形的券，框着里面的光
      m.sheet(8, 1, (u, v) => { const t = mix(-.35, PI + .35, u), [x, y] = A(t, v ? .4 : .3); return { p: [x, y, .02 * (1 - v)], n: [0, 0, 1] }; }, { ink: g }); });
    if (i % 1 === 0) for (const h of [.2, .32]) m.at(face(b, 1.0, h), () => m.sheet(1, 1, (u, v) => ({ p: [(u - .5) * 1.1, (v - .5) * .035, 0], n: [0, 0, 1] }), { ink: pearl }));
    for (let k = -1; k <= 1; k++) m.at(face(b + k * .3, 1.02, .05), () => m.sweep(new Profile(.022, 0, pearl).to(.022, .3).to(0, .36), circle(4)));
    m.at({ o: [cos(a) * 1.33, .93, sin(a) * 1.33], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => m.sweep(new Profile(.07, -.12, g).to(.03, .0).to(0, .08), circle(5))); // 铃
  }
  m.sweep(new Profile(.6, 1.0, roof).to(1.3, 1.02).to(1.38, 1.0, g).to(1.38, 1.07).bow(-.62, .28, -.07, 3, roof).to(.74, 1.4, g).to(.68, 1.44, glow).to(.68, 1.62), circle(18)); rib(1.08, 1.36, 1.38, .76, 6);
  m.sweep(new Profile(.68, 1.6, roof).to(.94, 1.6).to(.94, 1.65, g).bow(-.62, .42, -.08, 3, roof).to(.34, 2.12, g).to(.2, 2.2).bow(0, .24, .1, 3, stone(HEX.GLASS, 1.1)).to(.07, 2.5, g).to(0, 3.12), circle(12)); rib(1.65, .93, 2.08, .33, 6);
}
function pavilions(low) {
  const m = new Raw(null, TONE[+low]); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { const a = j / 3 * TAU + i * .5, r = 3.3 - i * .1, y = 9.4 + i * 8.7; m.at(face(a, r, y, 1.75 - i * .075), () => kiosk(m, ROOF[(i + j) % 7], y < NEAR[+low])); }
  return m;
}
// 绞络：两股珠串左右交叉绕上去，一条金线穿着，大珠两边金托，中间小珠，交叉的地方垂一颗水滴
function strings(low) {
  const m = new Raw(null, TONE[+low]), n = low ? 36 : 72, at = (t, d) => { const a = d * t * TAU * 5, r = 3.9 - t * 1.1 + .25 * sin(t * TAU * 18); return [cos(a) * r, 6.06 + t * 78, sin(a) * r]; }, box = (p) => ({ o: p, x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] });
  for (const d of [1, -1]) for (let i = 0; i < n; i++) {
    const t = i / n, p = at(t, d), fine = p[1] < NEAR[+low]; m.at(box(p), () => m.ball(.36, bead, fine ? 10 : 4, fine ? 6 : 2)); if (!fine) continue;
    m.tube([0, .25, .5, .75, 1].map((q) => at((i + q) / n, d)), [.035], g, 3); for (let k = 1; k < 5; k++) m.at(box(at((i + k / 5) / n, d)), () => m.ball(k === 1 || k === 4 ? .15 : .19, k === 1 || k === 4 ? g : bead, 6, 3));
    if (i % 3 === 0) m.at(box([p[0], p[1] - .34, p[2]]), () => m.sweep(new Profile(0, -.78, stone(SETS[(i / 3) % 4], 1.1)).bow(.05, .52, .11, 3).to(.07, -.2, g).to(.04, 0), circle(6)));
  }
  return m;
}
export function carve(low = false) { const all = { shaft: shaft(low), pavilions: pavilions(low), strings: strings(low) }; return Object.fromEntries(Object.entries(all).map(([k, m]) => [k, m.bare(4, k === 'strings' ? .5 : .7)])); }
