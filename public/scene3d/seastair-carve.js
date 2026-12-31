// 静山寺 · 龙宫入海宝阶的高精度形体（#783 第 17 件）：「便從海邊化作三寶階金銀、琉璃，下至其宮甚微妙好」，两边「七寶為欄楯」。只有数字，worker 里算；装起来在 seastair-hero.js。
// 一段 3.2 米、六级、三道。阶身是整条的一件，留着不动，这里只贴上去：级边的圆唇、唇下垂的莲瓣、级面上嵌的宝相花，高出级面不到 2 厘米，走的地方不变；栏楯是整间换的（naga-land.js 的 rail）。
import { Profile, TAU, circle, mix } from './carve-kit.js';
import { Raw } from './native-carve.js';

const { sin, cos, PI } = Math;
export const SCROLL = [472, 96]; // naga-forms.js 的 BANDS.scroll（那个模组要 three，worker 里不载）；test/hero-last.test.js 对着
// 金、琉璃、别的各乘多少（[细, 中]），红绿蓝都和原来的平均色对上：hero-tone.mjs 量。三种宝混在一起，只乘一个数会偏金
export const TUNE = { gold: [0.854, 0.862], lapis: [0.989, 1.321], rest: [0.908, 0.977] };
export const LONG = 3.2, DROP = 1.1, STEPS = 6, LIFT = .018; // 一段多长、降多少（上面那一段的斜度；下面那一段照比例）、几级、最多高出级面多少
const C = { gold: 0xe8a03c, silver: 0xd5e0e8, lapis: 0x16459c, shell: 0xf3ead8, pearl: 0xfff2dc, coral: 0xd23a34, jade: 0xb9d8c8, crystal: 0xbfe6ee, agate: 0x8e2f3a, navy: 0x0b2358 };
const M = { gold: [1, 1, 0], silver: [.85, 1, 0], lapis: [0, 1, .06], shell: [0, .5, .02], pearl: [0, .8, .55], coral: [0, .5, .04], jade: [0, .5, .02], crystal: [0, 1, .3], agate: [0, .8, .03], navy: [0, 1, .04] };
const seven = ['coral', 'lapis', 'crystal', 'jade', 'agate', 'silver', 'gold']; // 七宝：嵌的次序是设计
const kit = (k, low) => (key, lift = 1, band) => ({ c: C[key], m: [M[key][0], M[key][1] + k, M[key][2]], lift: lift * (TUNE[key] ?? TUNE.rest)[+low], ...(band && { band }) }); // k：打网点的规矩，同 naga-land.js 的 solidly
const up = (x, y, z) => ({ o: [x, y, z], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] });

function steps(low) {
  const m = new Raw(), ink = kit(8, low), t = LONG / STEPS, r = DROP / STEPS, lanes = [[-7.35, -3.35, 'lapis', 1.35, 8], [-2.55, 2.55, 'gold', .96, 10], [3.35, 7.35, 'silver', .92, 8]];
  for (let i = 0; i < STEPS; i++) { const y = -(i + .5) * r, z = -(i + 1) * t; for (const [x0, x1, key, k, n] of lanes) {
    const own = ink(key, k * (i % 2 ? .94 : 1)), edge = ink('gold', key === 'gold' ? .72 : .9), face = ink(key, k * .72), rim = key === 'silver' ? ink('lapis', 1.2) : ink('silver', key === 'gold' ? .9 : .75), w = (x1 - x0) / n;
    // 级边：圆唇，往外 3 厘米；唇上一线嵌边
    const lip = [[.045, .009], [.03, .014], [.0, .016], [-.022, .006], [-.03, -.012], [-.022, -.03], [0, -.036]], rows = low ? [0, 2, 4, 6] : [0, 1, 2, 3, 4, 5, 6];
    m.tag('lip', () => m.sheet(1, rows.length - 1, (u, v) => { const [d, h] = lip[rows[Math.round(v * (rows.length - 1))]]; return { p: [mix(x1, x0, u), y + h, z + d], ink: d < 0 ? face : edge }; }, { ink: edge }));
    if (!low) m.tag('line', () => { for (const d of [.15]) m.sheet(1, 1, (u, v) => ({ p: [mix(x0, x1, u), y + .01, z + d + .018 * (1 - v)], n: [0, 1, 0] }), { ink: rim }); });
    for (let j = 0; j < n; j++) { const x = x0 + (j + .5) * w;
      // 唇下一瓣一瓣垂着的莲
      const petals = low ? 1 : 2; for (let q = 0; q < petals; q++) { const c = x + (q - (petals - 1) / 2) * w / petals, half = w / petals * .47; m.tag('petals', () => m.sheet(low ? 1 : 2, low ? 1 : 2, (u, v) => { const a = u * 2 - 1, W = half * (low ? 1 - .75 * v : Math.sqrt(Math.max(0, 1 - v ** 2.6)) * .98 + .02); return { p: [c - a * W, y - .034 - .115 * v, z - .008 - .02 * sin(PI * Math.min(1, v * .9 + .1)) * (1 - .6 * a * a)], n: [-.4 * a, .25 - .9 * v, -1], ao: mix(.6, 1, v) }; }, { ink: { ...own, lift: own.lift * (q % 2 ? .7 : .6) } })); }
      // 级面：一朵平嵌的宝相花，隔一格一颗宝
      if (low && (i + j) % 2) continue; const cz = z + .29, big = (i + j) % 2 === 0, jewel = seven.filter((s) => s !== key)[(i * 2 + j) % 6], np = big ? 8 : 4, R = big ? .13 : .085;
      m.tag('flower', () => { for (let p = 0; p < np; p++) { const a = p / np * TAU, b = TAU / np * .42, P = (R2, f, h) => [x + cos(a + f) * R2 * 1.25, y + h, cz + sin(a + f) * R2]; const id = [P(.03, 0, .017), P(R * .62, b, .009), P(R, 0, .008), P(R * .62, -b, .009)].map((v) => m.v(v, [0, 1, 0], 0, 0, rim, 1, p % 2 ? 1 : .9)); m.tri(id[0], id[1], id[2]).tri(id[0], id[2], id[3]); }
        m.at(up(x, y + .009, cz), () => m.sweep(big ? new Profile(.036, 0, ink(jewel, 1.05)).to(.018, LIFT - .010).to(0, LIFT - .009) : new Profile(.03, 0, ink(jewel, 1.05)).to(0, LIFT - .009), circle(low || !big ? 4 : 6))); });
    }
  } }
  return m;
}
// 栏楯一间：望柱（覆莲座、两道金箍、嵌宝、仰莲托珠），中间一块卷草的板，板上小莲托着扶手，下边一线七宝
function rail(low) {
  const m = new Raw([0, 5, .06]), ink = kit(4, low), g = ink('gold'), shell = ink('shell'), k = DROP / LONG, a = -.15, b = -LONG + .15, n = low ? 6 : 8;
  m.tag('post', () => {
    const P = new Profile(.17, -.3, shell).to(.17, .1, g).to(.185, .13).to(.17, .17).to(.125, .24, shell).to(.115, .5).to(.135, .53, g).to(.135, .58).to(.115, .61, shell).to(.115, .92).to(.19, .99, g).to(.2, 1.04).to(.12, 1.09).to(.11, 1.15); m.sweep(P, circle(n));
    m.at(up(0, 1.29, 0), () => m.ball(.155, ink('pearl'), low ? 6 : 10, low ? 4 : 6)); if (low) return;
    for (let i = 0; i < 8; i++) { const t = (i + .5) / 8 * TAU, c = cos(t), s = sin(t), F = (r, y, lean) => ({ o: [c * r, y, s * r], x: [s, 0, -c], y: [c * sin(lean), cos(lean), s * sin(lean)], z: [c * cos(lean), -sin(lean), s * cos(lean)] }); m.at(F(.118, .22, .1), () => m.petal({ w: .046, L: .15, curl: .02, cup: .2, belly: .012, ink: i % 2 ? g : ink('coral', .9), nu: 2, nv: 3 })); m.at(F(.1, 1.08, .75), () => m.petal({ w: .055, L: .15, curl: -.02, cup: .3, belly: .02, ink: i % 2 ? shell : g, nu: 2, nv: 3 })); }
    for (let i = 0; i < 4; i++) { const t = i / 4 * TAU, c = cos(t), s = sin(t); m.at({ o: [c * .117, .765, s * .117], x: [s, 0, -c], y: [c, 0, s], z: [0, -1, 0] }, () => m.gem({ rx: .035, ry: .062, h: .028, c: C.lapis, n: 8, dome: 2, gold: g })); }
  });
  m.bend((p, q) => [[p[0], p[1] + k * p[2], p[2]], [q[0], q[1], q[2] - k * q[1]]], () => {
    const L = a - b, put = (s, x, y0, y1, z0, z1, c, w = 0) => m.sheet(1, 1, (u, v) => ({ p: [s * x, mix(y0, y1, v), mix(z0, z1, u)], n: [s, 0, 0], uv: [u * w, v] }), { ink: c });
    m.tag('panel', () => {
      const bays = low ? 1 : 3; for (const s of [-1, 1]) for (let i = 0; i < bays; i++) { const z0 = a - i * L / bays - (low ? 0 : .05), z1 = a - (i + 1) * L / bays + (low ? 0 : .05); put(s, .045, .14, .74, z0, z1, ink('lapis', 1, SCROLL), (z0 - z1) / .6 * 96 / 1024); }
      const bar = (y, h, w, c, path) => m.sheet(path.length, 1, (u, v) => { const [x, q] = path[Math.round(u * path.length) % path.length]; return { p: [x * w, y + q * h, mix(a, b, v)], n: [x, q, 0] }; }, { ink: c, wrap: true });
      const six = [[1, 0], [.62, .8], [-.62, .8], [-1, 0], [-.62, -.8], [.62, -.8]], four = [[1, .7], [-1, .7], [-1, -.7], [1, -.7]];
      bar(.88, .066, .1, g, low ? four : six); bar(.11, .045, .085, shell, four); if (!low) bar(.75, .016, .062, g, four);
      if (low) return;
      for (let i = 1; i < 3; i++) m.at(up(0, 0, a - i * L / 3), () => m.sweep(new Profile(.05, .17, g).to(.032, .22, ink('jade')).to(.04, .46).to(.032, .7).to(.05, .75, g), circle(6))); // 小柱
      for (let i = 0; i < 6; i++) m.at(up(0, .76, a - (i + .5) * L / 6), () => m.sweep(new Profile(.022, 0, g).to(.03, .02, i % 2 ? shell : ink('coral')).to(.07, .07), circle(6))); // 小莲托着扶手
      for (const s of [-1, 1]) for (let i = 0; i < 7; i++) m.at({ o: [s * .086, .11, a - (i + .5) * L / 7], x: [0, 0, s], y: [s, 0, 0], z: [0, 1, 0] }, () => m.sweep(new Profile(.045, 0, ink(seven[i])).to(.026, .018).to(0, .024), circle(6))); // 七宝
    });
  });
  return m;
}
export function carve(low = false) { const s = steps(low), r = rail(low); carve.stats = { ...s.stats, ...r.stats }; return { steps: s.bare(0), rail: r.bare(0) }; }
