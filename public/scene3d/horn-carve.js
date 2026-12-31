// 静山寺 · 夜摩天角峰的高精度形体（#783 第 15 件）：「七寶為節。節如臂釧。彼七寶節。有勝光明。狀如豎臂」「又其頭上。七節枸欄。周匝而有」（正法念处经卷四十）。只有数字，worker 里算；装起来在 native-hero.js。
// 外形、七节的次序和颜色、箍在哪里、七重枸栏都和原来的（yama-forms.js 的 horn）一样；箍刻成臂钏：拧绳的边、联珠、嵌宝、垂下的珠串。高过 NEAR 的只留原来那样的份量。
import { Profile, TAU, circle, facets, mix } from './carve-kit.js';
import { Raw, face, stud } from './native-carve.js';

const { sin, cos, PI } = Math;
export const SEVEN = [0xe0a436, 0xc6d2e0, 0x1f5ca8, 0x1b7c72, 0xeadfce, 0x98343c, 0x8fcfe0], NEAR = [27, 7]; // SEVEN 同 yama-forms.js；这个高度以下刻细的：细档、中档
const [GOLD, SILVER, LAPIS, TEAL, SHELL, RUBY, DIAMOND] = SEVEN, metal = (c) => c === GOLD || c === SILVER, ink = (c, lift = 1) => ({ c, s: metal(c) ? 1 : .5, lift }), g = ink(GOLD), up = (y, x = 0, z = 0) => ({ o: [x, y, z], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] });
export const TONE = [0.83, 0.795]; // 整件乘多少（细、中），和原来的平均色对上：hero-tone.mjs 量
export const S = 52 / 18, BODY = 16.3 * .74 * S, SEG = BODY / 7, wide = (t) => 4.6 * (.98 - .4 * t + .16 * sin(t * PI * 1.15)); // 同原来的 horn：高 52 米，身子七节

export function carve(low = false) {
  const m = new Raw(null, TONE[+low]), top = NEAR[+low];
  m.sweep(new Profile(4.6 * 1.02, -1.4 * S, ink(DIAMOND)).to(4.6 * .98, 0), circle(low ? 20 : 40));
  for (let i = 0; i < 7; i++) {
    const y = i * SEG, hex = [LAPIS, SHELL, RUBY, TEAL, SILVER, GOLD, DIAMOND][i], a = wide(i / 7), b = wide((i + 1) / 7), fine = y < top, other = SEVEN[(i + 5) % 7] === hex ? GOLD : SEVEN[(i + 5) % 7], q = b * 1.06, h = y + SEG;
    // 一节：竖着一道道鼓起来的瓣，像握紧的手臂；瓣和瓣之间一线金
    const lobes = 16, R = (v) => (a + (b - a) * v) * (.96 + .1 * sin(v * PI));
    m.tag('body', () => m.sheet(fine ? lobes * (low ? 3 : 5) : 24, fine ? 10 : 5, (u, v) => { const w = fine ? Math.abs(sin(u * lobes * PI)) : 1, r = R(v) * (1 - .035 * (1 - w ** .5)), t = u * TAU; return { p: [cos(t) * r, y + v * SEG, sin(t) * r], ao: mix(.55, 1, Math.min(1, w * 1.6)) * mix(.6, 1, Math.min(1, v * 3)), tint: mix(.74, 1, Math.min(1, v * 1.4)) }; }, { ink: ink(hex), wrap: true }));
    // 上下莲瓣
    m.tag('petals', () => { for (const [n, r0, y0, out, L, c, rim, dir] of [[16, a * 1.0, y + .12, a * .09, SEG * .31, other, GOLD, 1], [16, b * 1.0, h - .5, b * .14, SEG * .25, GOLD, SHELL, -1]]) for (let k = 0; k < n; k++) {
      const t = (k + .5) / n * TAU, w = PI * r0 / n * 1.05, f = face(t, r0, y0, 1, Math.atan2(out, L)); if (dir < 0) { f.y = [f.y[0], -f.y[1], f.y[2]]; f.x = f.x.map((v) => -v); f.z = [f.z[0], -f.z[1], f.z[2]]; }
      m.at(f, () => m.petal({ w, L: L * 1.04, curl: .12, cup: .16, belly: .14, ink: ink(c), rim: ink(rim), nu: fine && !low ? 4 : 2, nv: fine ? low ? 4 : 6 : 3 }));
    } });
    // 臂钏：中间一道鼓起的带，嵌一圈宝；两边拧绳；再外面联珠
    m.tag('bangle', () => {
      const d = (v) => q * v, P = new Profile(d(.94), h - .69, g); if (fine) P.to(d(1.05), h - .56).bow(d(.05), .2, .05, 2).to(d(1.08), h - .33).bow(d(.0), .66, .16, low ? 2 : 4).to(d(1.1), h + .36).bow(d(-.05), .2, .05, 2).to(d(.94), h + .69); else P.to(d(1.1), h - .49).to(d(1.14), h).to(d(1.1), h + .49).to(d(.94), h + .69);
      m.sweep(P, circle(low ? 22 : fine ? 40 : 24));
      if (fine) for (const [e, r] of [[-.42, 1.105], [.42, 1.105]]) { const n = low ? 24 : 64, turns = 40; m.sheet(n, low ? 3 : 5, (u, v) => { const t = u * TAU, z = v * TAU, k = .115 * (1 + (low ? 0 : .22 * cos(z + u * TAU * turns * .5) * (Math.round(u * n) % 2 ? 1 : -1))), rr = d(r) + cos(z) * k; return { p: [cos(t) * rr, h + e + sin(z) * k, sin(t) * rr], ao: low ? 1 : .75 + .25 * cos(z) }; }, { ink: g, wrap: true }); } // 拧绳
      for (let k = 0; k < 12; k++) { const t = k / 12 * TAU, c = SEVEN[(i + k) % 7]; if (fine) m.at(stud(t, d(1.108), h), () => m.gem({ rx: k % 2 ? .27 : .5, ry: k % 2 ? .27 : .25, h: .3, c, n: low ? 6 : 12, dome: low ? 1 : 3, gold: g, k: 'gem' })); else m.at(up(h, cos(t) * d(1.14), sin(t) * d(1.14)), () => m.ball(.26, ink(c, 1.15), 5, 2)); }
      if (!fine || low) return;
      for (let k = 0; k < 12; k++) for (const z of [-.2, .2]) { const t = (k + .5) / 12 * TAU; m.at(stud(t, d(1.115), h + z * .7), () => m.ball(.11, ink(SHELL, 1.05), i < 1 ? 6 : 5, i < 1 ? 4 : 2)); }
      for (let k = 0; k < 12; k++) { // 垂下的珠串，正中一颗水滴
        const t0 = k / 12 * TAU, n = 7; for (let j = 0; j < n; j++) { const v = (j + .5) / n, t = t0 + v * TAU / 12, dip = .62 + .85 * sin(v * PI), r = R(1 - dip / SEG) + b * .16 * Math.max(0, 1 - dip / 1.5) + .12; m.at(up(h - dip, cos(t) * r, sin(t) * r), () => m.ball(j === 3 ? .13 : .095, ink(j === 3 ? SEVEN[(i + k + 3) % 7] : SHELL, 1.08), i < 1 ? 6 : 5, i < 1 ? 4 : 2)); }
        if (i < 2) m.tube(Array.from({ length: 6 }, (_, j) => { const v = j / 5, t = t0 + v * TAU / 12, dip = .62 + .85 * sin(v * PI), r = R(1 - dip / SEG) + b * .16 * Math.max(0, 1 - dip / 1.5) + .12; return [cos(t) * r, h - dip, sin(t) * r]; }), [.028], g, 3); // 穿珠的金线
        const t = t0 + TAU / 24, r = R(1 - 1.9 / SEG) + .14; m.at(up(h - 2.05, cos(t) * r, sin(t) * r), () => m.sweep(new Profile(0, -.3, ink(SEVEN[(i + k) % 7], 1.1)).bow(.04, .42, .11, 3).to(.05, .16, g).to(0, .3), circle(6)));
      }
    });
  }
  // 头上：莲台，七重枸栏，次序照经文；顶上一颗金刚宝
  const tier = (16.3 * S - BODY) / 7, n = low ? 28 : 48; m.tag('crown', () => {
    m.sweep(new Profile(wide(1), BODY, g).bow(3.1 * S - wide(1), 1.44, -.5, 4).to(3.1 * S, BODY + 1.79).to(0, BODY + 1.85, ink(SHELL)), circle(n));
    for (let k = 0; k < 20; k++) m.at(face(k / 20 * TAU, 8.3, BODY + 1.35, 1, 1.12), () => m.petal({ w: 1.36, L: 2.0, curl: .3, cup: .22, belly: .16, ink: ink(RUBY), rim: ink(0xd99a92), nu: 2, nv: low ? 3 : 5 }));
    SEVEN.forEach((hex, i) => {
      const q = (2.95 - i * .34) * S, y = BODY + .62 * S + i * tier * .92, H = tier * .62, c = ink(hex); if (i) m.sweep(new Profile(q - .5 * S, y - .1 * S - tier * .7, c).to(q + .1 * S, y - .1 * S).to(q + .1 * S, y).to(0, y + .01, ink(SHELL)), circle(n));
      for (const [f, w] of [[.12, .1], [.46, .12], [1, .2]]) m.sweep(new Profile(q + w, y + H * f - w, c).to(q + w, y + H * f + w).to(q - w, y + H * f + w).to(q - w, y + H * f - w).to(q + w, y + H * f - w), circle(low ? 16 : 32));
      const posts = 14 - i; for (let k = 0; k < posts; k++) {
        const t = k / posts * TAU; m.at(up(y, cos(t) * q, sin(t) * q), () => { m.sweep(new Profile(.26, 0, c).to(.26, .3).to(.17, .42).to(.17, H * .9).to(.32, H + .12, g).to(.32, H + .3), circle(low ? 5 : 8)); m.at(up(H + .62), () => m.ball(.34, ink(hex === DIAMOND ? RUBY : DIAMOND, 1.12), low ? 5 : 8, low ? 2 : 4)); });
        if (!low) for (let j = 1; j < 4; j++) { const s = t + j / 4 * TAU / posts; m.at(up(y, cos(s) * q, sin(s) * q), () => m.sweep(new Profile(.07, 0, c).to(.12, H * .28).to(.07, H * .5).to(.07, H), circle(4))); }
      }
    });
    const y = 16.4 * S; m.at(up(y), () => { m.sweep(new Profile(.3 * S, 0, g).to(.42 * S, .18 * S), circle(12)); m.sweep(new Profile(.3 * S, .02 * S, ink(DIAMOND, 1.25)).to(.55 * S, .4 * S).to(.42 * S, .85 * S, ink(DIAMOND, 1.35)).to(0, 1.5 * S, ink(DIAMOND, 1.5)), facets(10), { sharp: 2 }); });
    if (!low) for (let k = 0; k < 6; k++) { const t = k / 6 * TAU; m.tube([[.5, 0], [1.75, .7], [1.78, 1.5], [1.35, 2.4]].map(([r, h]) => [cos(t) * r, y + h, sin(t) * r]), [.09, .1, .08, .03], g, 5); }
  });
  carve.stats = m.stats; return { horn: m.bare(2, .7) };
}
