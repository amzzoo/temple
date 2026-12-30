// 静山寺 · 他化自在天的建筑（paranirmita-scene.js 用）：摩尼宝藏殿、坡上四种宝殿（长殿、方阁、圆殿、重阁）、宝妙光明殿、鬘柱、莲座、送过来的宝物。都在程序里拼，不下载。
// 经文只写了「摩尼寶藏殿」「寶妙光明殿」这些名字，没有写样子，全部是设计；样式是印度佛教石窟、佛塔的零件（支提窗、拱堂、斗托、覆莲、叠涩檐、覆钵相轮）。尺寸只从 shared/paranirmita.js 读。
import { HALL, KINDS, POST, THRONE } from '../shared/paranirmita.js';
import { TAU, rgb } from './yama-forms.js';
import { Form, arch, chaitya, corbel, spire, turned, lotus, GOLD, PEARL, WHITE, METAL, GEM, CARVED, SOFT } from './tushita-forms.js';

const { PI, sin, cos, hypot, min } = Math;
// 暖白玉、金做骨，紫磨金和绀青做里子，莲红只点几处（设计）
export const INDIGO = 0x2c3b78, MAGA = 0xb97a5e, ROOF = 0xd6ab92, GLOW = 0xffdca6, CRIMSON = 0xa23a4c, IVORY = 0xf6ecd9, SAFFRON = 0xe3a14a, MIST = 0xa9b2cc;
const TILE = .56, SKIRT = .572, JALI = .53, AZURE = 0x8198c6, CREAM = 0xecd9bd, TUCK = .42, FOOT = cos(TUCK);

// 一片浮雕的瓣：从 (x, y) 往 a 的方向伸出去 L，半宽 w，中间鼓起 lift
function kite(f, x, y, z, a, L, w, lift, lo, hi, s = GEM) {
  const c = cos(a), d = sin(a), P = (u, v, h = 0) => [x + c * u - d * v, y + d * u + c * v, z + h], A = rgb(lo, .86), B = rgb(hi), b = P(0, 0), r = P(L * .55, -w), l = P(L * .55, w), t = P(L, 0), m = P(L * .55, 0, lift);
  f.tri(b, r, m, A, B, B, s); f.tri(r, t, m, B, B, B, s); f.tri(t, l, m, B, B, B, s); return f.tri(l, b, m, B, A, B, s);
}
// 两条拱线正中平均摆 n 个点 [x, y]；只摆在圆的一段，不摆到直的脚上
function along(a, b, n) {
  const mid = a.map(([x, y], i) => [(x + b[i][0]) / 2, (y + b[i][1]) / 2]).slice(1, -1), L = [0]; for (let i = 1; i < mid.length; i++) L.push(L[i - 1] + hypot(mid[i][0] - mid[i - 1][0], mid[i][1] - mid[i - 1][1]));
  return Array.from({ length: n }, (_, k) => { const s = (k + .5) / n * L.at(-1); let i = 1; while (L[i] < s) i++; const t = (s - L[i - 1]) / (L[i] - L[i - 1]), p = mid[i - 1], q = mid[i]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; });
}
const outward = (p, cy) => Math.atan2(p[1] - cy, p[0]);

// ---------- 层层往里收的大圆拱：rings = [[半宽, 拱顶高, 正面的 z]…]，从外到里。每一圈换一种宝，圈上一瓣一瓣的莲、一颗一颗的珠；光从最里面出来，越里面越亮 ----------
const SKIN = [[IVORY, GEM, 'petal'], [INDIGO, GEM, 'bead'], [GOLD, METAL, 'petal'], [MAGA, GEM, 'petal'], [IVORY, GEM, 'bead'], [GOLD, METAL, null], [INDIGO, GEM, 'bead'], [IVORY, GEM, 'petal']];
export function portal(fin, rings, y1, { n = 8, fine = true, skin = 0 } = {}) {
  const f = new Form(fin), A = rings.map(([h, top]) => arch(h, 0, y1, top, n, TUCK)), last = rings.length - 1;
  for (let i = 0; i < last; i++) {
    const [hex, s, how] = SKIN[(i + skin) % SKIN.length], z = rings[i][2], back = rings[i + 1][2] - .05, k = .92 + .16 * i / last, w = rings[i][0] - rings[i + 1][0], c = rgb(hex, k), d = rgb(hex === INDIGO ? MAGA : hex, k), o = A[i], a = A[i + 1];
    for (let j = 0; j + 1 < o.length; j++) { f.quad([...a[j], z], [...a[j + 1], z], [...o[j + 1], z], [...o[j], z], c, c, s); f.quad([...a[j], back], [...a[j + 1], back], [...a[j + 1], z], [...a[j], z], d, d, s); } // 圈的正面、往里的一圈面
    if (!fine) continue;
    const g = a.map(([x, y], j) => [x + (o[j][0] - x) * .11, y + (o[j][1] - y) * .11]), G = rgb(GOLD, k); // 圈边一线金
    for (let j = 0; j + 1 < o.length; j++) { f.quad([...a[j], z + .16], [...a[j + 1], z + .16], [...g[j + 1], z + .16], [...g[j], z + .16], G, G, METAL); f.quad([...a[j], z], [...a[j + 1], z], [...a[j + 1], z + .16], [...a[j], z + .16], G, G, METAL); }
    const L = PI * (rings[i][0] + rings[i + 1][0]) / 2 * 1.25, cy = Math.max(y1, rings[i][1] - rings[i][0] * 1.04);
    if (how === 'petal') for (const p of along(a, o, Math.round(L / (w * 1.02)))) { const u = outward(p, cy); kite(f, p[0] - cos(u) * w * .36, p[1] - sin(u) * w * .36, z + .02, u, w * .84, w * .42, w * .13, hex === IVORY ? 0xe2b8a4 : hex === GOLD ? 0xa86a34 : SAFFRON, hex === IVORY ? WHITE : hex === GOLD ? 0xf3c469 : GLOW, hex === GOLD ? METAL : GEM); }
    else if (how) along(a, o, Math.round(L / (w * 1.15))).forEach((p, j) => { const r = w * (j % 2 ? .2 : .27); f.gem(p[0], p[1], z + .1, r, r * 1.12, j % 2 ? GOLD : [CRIMSON, IVORY, MIST][(j >> 1) % 3], j % 2 ? METAL : GEM); });
  }
  f.arches = A; return f;
}
// 筒拱的顶：沿着拱从 z0 到 z1；一道一道的金筋
function barrel(f, pts, z0, z1, hex, ribs, { inside = false, k = 1, s = GEM } = {}) {
  const c = rgb(hex, k), g = rgb(GOLD, k), N = pts.length - 1;
  for (let j = 0; j < N; j++) { const a = pts[j], b = pts[j + 1]; if (inside) f.quad([...a, z0], [...b, z0], [...b, z1], [...a, z1], c, c, s); else f.quad([...a, z1], [...b, z1], [...b, z0], [...a, z0], c, c, s); }
  const e = inside ? -.45 : .4, out = pts.map(([x, y], i) => { const l = hypot(x, y - pts[1][1]) || 1; return i && i < N ? [x + x / l * e, y + Math.max(0, y - pts[1][1]) / l * e] : [x + Math.sign(x) * e, y]; }), w = .32;
  for (let i = 0; i < ribs; i++) { const z = z0 + (z1 - z0) * (i + .5) / ribs; for (let j = 0; j < N; j++) { const a = pts[j], b = pts[j + 1], p = out[j], q = out[j + 1], [u, v] = inside ? [-w, w] : [w, -w]; f.quad([...p, z + u], [...q, z + u], [...q, z + v], [...p, z + v], g, g, METAL); for (const t of [-1, 1]) f.quad([...(t > 0 ? a : b), z + t * w], [...(t > 0 ? b : a), z + t * w], [...(t > 0 ? q : p), z + t * w], [...(t > 0 ? p : q), z + t * w], g, g, METAL); } }
  return f;
}
// 一座小宝殿：方台、四面支提窗亮着、檐、覆钵、相轮。h 是半宽；高大约 4.6 倍
export function shrine(m, x, y, z, h, fine = true) {
  const sq = (r, a, b, hex, s = GEM, k = 1) => m.box(x - h * r, y + h * a, z - h * r, x + h * r, y + h * b, z + h * r, hex, s, k);
  sq(1.08, 0, .22, INDIGO); sq(1.14, .22, .32, GOLD, METAL); sq(.86, .32, 1.5, IVORY, GEM, .95); sq(1.02, 1.5, 1.6, GOLD, METAL); sq(1.14, 1.6, 1.76, IVORY); sq(1.2, 1.76, 1.84, GOLD, METAL); sq(.68, 1.84, 2.36, MAGA); sq(.8, 2.36, 2.46, GOLD, METAL);
  for (let k = 0; k < 4; k++) m.join(chaitya(m.fin, h * .5, 0, h * .55, h * 1.36, GLOW, { n: fine ? 5 : 3, deep: -.03, proud: h * .24, s: JALI, k: .98, k2: 1.12, bead: fine }), { x: x + sin(k * PI / 2) * h * .87, y: y + h * .34, z: z + cos(k * PI / 2) * h * .87, turn: k * PI / 2 });
  m.lathe(x, y + h * 2.44, z, [[h * .6, 0, PEARL, .84], [h * .74, h * .3, PEARL, .94], [h * .7, h * .62, IVORY], [h * .48, h * .94, IVORY], [h * .2, h * 1.08, IVORY]], fine ? 12 : 7, GEM); return spire(m, x, y + h * 3.46, z, h * .25, fine ? 4 : 0, fine ? 7 : 5);
}
// 檐：一级一级挑出来，中间一道鼓的，开一排小支提窗。只做朝 +z 的一边；z 墙面、w 半宽、h 总高
function eave(f, w, y, z, h, out, { small = 0, corbels = 0, fine = true } = {}) {
  const band = (a, b, o, hex, s = GEM) => f.step(-w - o, y + h * a, w + o, y + h * b, z + o, hex, s, z - .4);
  for (let i = 0; i < corbels; i++) corbel(f, (i - (corbels - 1) / 2) * 2 * w / corbels, y - h * .2, z, h * .32, h * .42, out * .62, fine ? 3 : 2);
  band(0, .1, out * .3, GOLD, METAL); band(.1, .3, out * .55, IVORY); band(.3, .38, out * .78, GOLD, METAL); band(.38, .72, out, MAGA); band(.72, .82, out * 1.06, GOLD, METAL); band(.82, 1, out * .6, IVORY);
  for (let i = 0; i < small; i++) f.join(chaitya(f.fin, h * .2, 0, h * .1, h * .36, i % 2 ? GLOW : IVORY, { n: 3, deep: -.02, proud: .24, s: GEM, k: 1, k2: 1.1, bead: false }), { x: (i - (small - 1) / 2) * 2 * w / small, y: y + h * .38, z: z + out });
  return f;
}
// 壁柱：覆莲、柱身、仰莲
function pilaster(f, x, z, h, r, n) {
  f.lathe(x, 0, z, [[r * 1.6, 0, INDIGO], [r * 1.6, h * .05, INDIGO], [r * 1.7, h * .055, GOLD], [r * 1.7, h * .075, GOLD]], n, GEM); turned(f, x, h * .075, z, r, r * 1.6, h * .07, n, IVORY, 2);
  return f.lathe(x, 0, z, [[r, h * .13, GOLD], [r, h * .17, GOLD], [r * .94, h * .17, IVORY, .9], [r * .86, h * .48, IVORY], [r * 1.08, h * .49, GOLD], [r * 1.08, h * .53, GOLD], [r * .86, h * .54, MAGA], [r * .82, h * .84, MAGA], [r * 1.02, h * .85, GOLD], [r * 1.02, h * .88, GOLD], [r * .9, h * .885, IVORY, .9], [r * 1.6, h * .96, IVORY], [r * 1.7, h * .965, GOLD], [r * 1.7, h, GOLD]], n, GEM);
}
// 一枝莲插在宝瓶里，莲心一颗亮的珠
const vase = (f, x, y, z, k, n = 7) => lotus(f.lathe(x, y, z, [[k * .34, 0, GOLD], [k * .4, k * .1, GOLD], [k * .2, k * .24, GOLD], [k * .62, k * .8, GOLD], [k * .5, k * 1.2, GOLD], [k * .22, k * 1.5, GOLD], [k * .34, k * 1.7, GOLD]], n, METAL), x, y + k * 1.7, z, k * 1.15, 0xc9566a, 0xfff0e4, 7).bead(x, y + k * 2.45, z, k * .3, 0xfff0cc, GEM, 1.35, 6);
const turnedRow = (f, x, y, z, w, n) => { for (let i = 0; i < n; i++) f.petal(PI / 2, { x: x + (i - (n - 1) / 2) * w / n, y, z: z - .8, r0: .05, r1: .9, y0: 1.3, y1: .02, w: w / n * .54, cup: 0, out: .3, tip: .2, lo: IVORY, hi: IVORY, k1: .84, s: GEM, nv: 3 }); return f; };

// ---------- 摩尼宝藏殿：四面一样。原点在殿心的台面 ----------
const RINGS = [[18.4, 35.6, 44.4], [16.3, 32.0, 43.0], [14.1, 28.2, 41.6], [11.9, 24.4, 40.2], [9.7, 20.6, 38.8], [7.6, 17.0, 37.4]];
// 往上几重：[半宽, 底, 高, 拱的半宽, 拱顶, 拱的 z, 两边各几个窗]
const STOREYS = [[25, 23.4, 14, 11.5, 50.5, 29.5, 2], [17.6, 37.4, 11, 8.2, 60, 21, 1]];
export function hallFace(fin, low) { // 朝 +z 的一面：大圆拱、两边的墙
  const f = new Form(fin), n = low ? 7 : 13, big = portal(fin, RINGS, 9, { n }), A = big.arches; f.join(big);
  // 拱圈外沿：金边、一圈往外的莲瓣，像背后的光；顶上宝瓶相轮
  const o = arch(19.4, 0, 9, 36.9, n, TUCK), cy = 36.9 - 19.4 * 1.04; f.frame(A[0], o, 43.2, 45, GOLD);
  for (const p of along(o, o, low ? 17 : 27)) kite(f, p[0], p[1], 44.2, outward(p, cy), 3.1, 1.12, .45, MAGA, 0xffe9c0);
  spire(f, 0, 38.6, 43.6, 1.5, low ? 0 : 4, low ? 6 : 10); lotus(f, 0, 37.4, 44, 2.3, 0xc9566a, 0xfff0e4, low ? 7 : 10);
  // 拱里两边一级一级的宝台，台上供着莲：这一段走不进去
  RINGS.slice(1).forEach(([h, , z], i) => { for (const s of [-1, 1]) { const x = s * (h + RINGS[i][0]) * FOOT / 2, w = (RINGS[i][0] - h) * FOOT / 2 + .5, e = (4 - i) * .02; f.box(x - w, 0, z - .6, x + w, 1.5, 45.2 - e, INDIGO, CARVED).box(x - w, 1.5, z - .6, x + w, 1.8, 45.35 - e, GOLD); if (i % 2 === 0 || i === 3) vase(f, x, 1.8, 44, i ? 1.05 : 1.3, low ? 5 : 7); } });
  barrel(f, A.at(-1), 21.2, 37.4, 0xf7dcb4, low ? 3 : 6, { inside: true }); // 门道：里面一道一道的金筋
  barrel(f, arch(18.9, 15, 17.4, 36.2, n, .1), 20, 44, ROOF, low ? 2 : 5, { s: TILE }); // 外面的筒拱顶
  for (const s of [-1, 1]) { // 拱两边的墩：两根壁柱、两座小宝殿
    const x0 = min(s * 16.5, s * 20.8), x1 = Math.max(s * 16.5, s * 20.8), slab = (e, y0, y1, z, hex, m = METAL) => f.box(min(s * 17.4, s * e), y0, 33.8, Math.max(s * 17.4, s * e), y1, z, hex, m);
    f.box(x0, 0, 34, x1, 15.2, 42.7, IVORY, CARVED); slab(21.4, 15.2, 15.8, 43.8, GOLD); slab(21.9, 15.8, 17, 44.2, IVORY, GEM); slab(22.1, 17, 17.5, 44.4, GOLD); shrine(f, s * 20.4, 17.5, 41, 1.9, !low); if (!low) shrine(f, s * 20.4, 17.5, 36.6, 1.5, false);
    f.join(chaitya(fin, 2.7, 0, 4.6, 10.6, GLOW, { n: low ? 4 : 7, deep: -.03, proud: .5, s: JALI, k: .9, k2: 1.16, bead: !low }), { x: s * 20.8, y: 2, z: 39.4, turn: s * PI / 2 }); f.box(min(s * 20.5, s * 21.2), 0, 34, Math.max(s * 20.5, s * 21.2), 1.7, 43.2, INDIGO, GEM);
    pilaster(f, s * 20.1, 44, 15.2, .95, low ? 7 : 10); if (!low) pilaster(f, s * 21, 35.4, 15.2, .8, 8);
  }
  for (const s of [-1, 1]) { // 殿身：绀青的台脚、刻莲的白玉墙、一座大龛
    const a = s < 0 ? -34 : 20, b = s < 0 ? -20 : 34, x = s * 27.6; f.block(a, 0, b, 1.8, 35.2, INDIGO, CARVED, 33.6).block(a, 1.8, b, 2.2, 35.4, GOLD, METAL, 33.6).block(a, 2.2, b, 19, 34, IVORY, CARVED, 33);
    f.join(portal(fin, [[4.9, 15.6, 1.2], [4.2, 14.4, 1.0], [3.5, 13.2, .7], [2.8, 12, .3]], 6, { n: low ? 4 : 6, fine: !low, skin: 1 }), { x, y: 2.4, z: 34 }); f.niche(arch(2.9, 2.4, 8.4, 14.5, low ? 4 : 6, TUCK).map(([u, y]) => [u + x, y]), 34.14, GLOW, JALI, .84, 1.2); vase(f, x, 2.4, 34.9, 1.7, low ? 5 : 8);
    pilaster(f, s * 33.2, 34.5, 19, .95, low ? 7 : 10); if (!low) turnedRow(f, s * 27.4, 2.2, 34.9, 12, 7);
  }
  eave(f, 34, 19, 34, 4.4, 2.2, { small: low ? 0 : 17, corbels: low ? 8 : 16, fine: !low });
  // 往上几重：每一重中间一座拱，一重比一重小，叠上去还是同一座拱（设计：层层无尽）
  for (const [half, y, h, gate, top, z, bays] of STOREYS) {
    f.block(-half, y, half, y + h * .1, half + .5, INDIGO, GEM, half - .5).block(-half, y + h * .1, half, y + h * .74, half, IVORY, CARVED, half - 1); eave(f, half, y + h * .74, half, h * .26, 1.5, { small: low ? 0 : bays * 2 + 3, corbels: low ? 0 : bays * 2 + 2, fine: false });
    const d = z - half, m = low ? 5 : 9, R = [0, 1, 2, 3, 4].map((i) => [gate * (1 - i * .16), (top - y) * (1 - i * .135), z - i * d * .2]); f.join(portal(fin, R, h * .3, { n: m, fine: !low, skin: 3 }), { y }); f.niche(arch(gate * .36, y, y + h * .3, y + (top - y) * .46, m, TUCK), z - d * .8 - .1, 0xffe6bc, GEM, 1.04, 1.2);
    const rim = arch(gate * 1.06, y, y + h * .3, top + gate * .07, m, TUCK); f.frame(arch(gate, y, y + h * .3, top, m, TUCK), rim, z - 1, z + .4, GOLD); barrel(f, rim, half - 3, z, MAGA, 0); for (const p of along(rim, rim, low ? 11 : 19)) kite(f, p[0], p[1], z + .1, outward(p, top - gate), gate * .17, gate * .09, .3, MAGA, 0xffe9c0);
    spire(f, 0, top + gate * .14, z - .6, gate * .085, low ? 0 : 3, 6);
    for (const s of [-1, 1]) for (let i = 0; i < bays; i++) { const w = (half - gate) / bays; f.join(chaitya(fin, min(w * .3, h * .2), h * .14, h * .34, h * .66, GLOW, { n: low ? 4 : 6, deep: -.03, proud: .4, s: JALI, k: 1, k2: 1.12, bead: !low }), { x: s * (gate + (i + .5) * w), y, z: half }); }
  }
  return f;
}
export function hallCrown(fin, low) { // 顶上：覆钵、相轮、宝珠；四角的小宝殿
  const m = new Form(fin), seg = low ? 28 : 56, T0 = 48.4, k1 = low ? 12 : 20;
  m.box(-34.4, 22.6, -34.4, 34.4, 23.4, 34.4, IVORY, GEM).box(-25.4, 36.8, -25.4, 25.4, 37.4, 25.4, IVORY, GEM).box(-18, 47.8, -18, 18, 48.4, 18, IVORY, GEM);
  for (const [r, y, s] of [[29.4, 23.4, 4.5], [21.4, 37.4, 3.3], [14.6, 48.4, 2.3]]) for (const a of [-1, 1]) for (const b of [-1, 1]) shrine(m, a * r, y, b * r, s, !low);
  m.lathe(0, T0, 0, [[13.6, 0, INDIGO], [13.6, 1.2, INDIGO], [13.9, 1.2, GOLD], [13.9, 1.7, GOLD], [12.4, 1.7, IVORY, .9], [12.4, 5.4, IVORY], [13.2, 5.5, GOLD], [13.2, 6, GOLD], [13.8, 6.1, MAGA], [13.8, 7, MAGA], [13.2, 7.1, GOLD], [12.2, 7.6, IVORY]], seg, GEM);
  for (let k = 0; k < k1; k++) { const t = (k + .5) / k1 * TAU; m.join(chaitya(fin, low ? 1.5 : 1.15, 1.9, 3, 5.2, GLOW, { n: 5, deep: -.03, proud: .4, s: GEM, k: 1, k2: 1.14, bead: false }), { x: cos(t) * 12.35, y: T0, z: sin(t) * 12.35, turn: PI / 2 - t }); }
  m.bloom(low ? 20 : 32, { y: T0 + 7.2, r0: 11.4, r1: 14.4, y0: 0, y1: 2.6, w: low ? 2 : 1.35, cup: .1, out: .6, tip: .2, lo: 0xd9a08c, hi: 0xfffaf0, s: GEM, nv: 3 });
  m.lathe(0, T0, 0, [[12, 7.4], [12.9, 9.6, PEARL, .92], [13, 11.8, PEARL, .96], [12.3, 14.4, IVORY], [10.6, 17, IVORY], [8, 19.2, IVORY], [4.6, 20.8, IVORY], [3.6, 21.1, IVORY]], seg, GEM).lathe(0, T0, 0, [[13, 11.2, GOLD], [13.3, 11.4, GOLD], [13.3, 12.2, GOLD], [12.9, 12.5, GOLD]], seg, METAL);
  m.bloom(low ? 10 : 16, { y: T0 + 20.6, r0: 2.4, r1: 6.8, y0: 1.3, y1: -1.1, w: 1.3, cup: -.1, out: .4, lo: 0xd9a08c, hi: 0xfffaf0, s: GEM, nv: 3 });
  m.box(-2.9, 69.4, -2.9, 2.9, 71.6, 2.9, IVORY, GEM).box(-3.5, 71.4, -3.5, 3.5, 72.1, 3.5, GOLD); return spire(m, 0, 72, 0, 2.35, low ? 5 : 9, low ? 9 : 14);
}
// 殿里：圆厅的墙、一圈龛、一层一层莲瓣的藻井，正中倒垂一朵莲、一颗摩尼
export function hallRoom(fin, low) {
  const m = new Form(fin), R = HALL.room, y1 = 17.6, d = 7.6, a0 = Math.asin((d + .5) / R), n = low ? 8 : 16, WALL = 0xf3dfc2;
  const rows = [[R - .7, 0, INDIGO, .9], [R - .7, 1.4, INDIGO], [R - .8, 1.4, GOLD], [R - .8, 1.8, GOLD], [R, 1.8, WALL, .94], [R, 14.6, WALL], [R - .5, 14.8, GOLD], [R - .5, 15.3, GOLD], [R - .9, 15.4, MAGA], [R - .9, 16.8, MAGA], [R - 1.3, 16.9, GOLD], [R - 1.3, y1, GOLD]];
  for (let q = 0; q < 4; q++) for (let i = 0; i < n; i++) { const da = (PI / 2 - 2 * a0) / n, t = q * PI / 2 + a0 + da * i, u = t + da, P = (r, h, a) => [cos(a) * r, h, sin(a) * r]; for (let j = 1; j < rows.length; j++) { const [r0, h0, x0, k0 = 1] = rows[j - 1], [r1, h1, x1, k = 1] = rows[j], hi = rgb(x1, k), lo = x0 === x1 ? rgb(x0, k0) : hi; m.quad(P(r0, h0, u), P(r0, h0, t), P(r1, h1, t), P(r1, h1, u), lo, hi, x1 === GOLD ? METAL : GEM); } }
  for (let q = 0; q < 4; q++) { // 门洞里面的一圈、龛
    const f = new Form(fin), a = arch(d, 0, 9, 17, low ? 7 : 13, TUCK), W = 8.7, z = -21.35, c = rgb(WALL), N = a.length - 1, L = (j) => [j === 0 ? -W : j === N ? W : a[j][0] / d * W, j === 0 || j === N ? 0 : y1];
    for (let i = 0; i < N; i++) f.quad([...a[i], z], [...L(i), z], [...L(i + 1), z], [...a[i + 1], z], c, c, GEM);
    f.frame(a.map(([x, y]) => [-x, y]), a.map(([x, y], i) => [-x * 1.09, y + (i && i < N ? .7 : 0)]), z - .2, z + .35, GOLD); m.join(f, { turn: q * PI / 2 });
    for (const t of low ? [0] : [-.32, 0, .32]) { const b = q * PI / 2 + PI / 4 + t, g = portal(fin, [[2.9, 11, .7], [2.3, 9.8, .5], [1.8, 8.8, .1]], 4, { n: 5, fine: !low, skin: 3 }); g.niche(arch(1.85, 0, 4, 8.9, 5, TUCK), .06, 0xffe0a8, JALI, .8, 1.2); vase(g, 0, 0, .9, .95, 6); m.join(g, { x: sin(b) * (R - .15), y: 2.6, z: cos(b) * (R - .15), turn: b + PI }); }
  }
  const seg = low ? 24 : 48, p = { cup: -.1, s: GEM, nu: 2, nv: 3, out: -.4 };
  m.lathe(0, 0, 0, [[.001, 22.3, 0xffe9c4, 1.12], [4.4, 22.2, 0xffe9c4, 1.1], [4.6, 21.8, GOLD], [5.3, 21.7, GOLD], [5.5, 22, INDIGO], [11.4, 21.3, INDIGO], [11.6, 20.9, GOLD], [12.4, 20.7, GOLD], [12.6, 21, MAGA], [17.4, 19.6, MAGA], [17.6, 19.2, GOLD], [18.4, 19, GOLD], [18.6, 19.2, WALL, .9], [R - 1.3, 17.7, WALL, .95]], seg, GEM);
  m.bloom(low ? 12 : 20, { ...p, y: 21.9, r0: 5.6, r1: 11, y0: .1, y1: -.9, w: 1.35, lo: 0xe2a08e, hi: 0xfff2dc }).bloom(low ? 16 : 28, { ...p, y: 20.9, r0: 12.6, r1: 17.2, y0: .1, y1: -1.4, w: 1.5, lo: 0xe8c08e, hi: 0xfff2dc }).bloom(low ? 20 : 36, { ...p, y: 19.1, r0: 18.6, r1: 21.5, y0: .1, y1: -1.3, w: 1.6, lo: 0xe2a08e, hi: 0xfff2dc });
  // 十方的「上」：倒垂的莲，莲心是摩尼
  m.bloom(12, { ...p, y: 21.4, r0: .8, r1: 4.6, y0: .2, y1: -1.8, w: 1.15, lo: 0xc9566a, hi: 0xfff0e4 }).bloom(8, { ...p, y: 21, r0: .5, r1: 2.6, y0: 0, y1: -3.4, w: .95, lo: 0xd77a80, hi: 0xfff4ea }, .5).lathe(0, 17.8, 0, [[.05, 3.4, GOLD], [.12, .9, GOLD], [.5, .7, GOLD], [.62, .2, GOLD]], 8, METAL);
  return m.bead(0, 16.6, 0, 1.35, 0xfff4d8, GEM, 1.4, low ? 8 : 14);
}

// ---------- 座：两层莲瓣、上面平的，空着。r 是台脚的半径 ----------
export function seat(fin, r, h, n, low) {
  const m = new Form(fin), sg = low ? 16 : 28;
  m.lathe(0, 0, 0, [[r, 0, INDIGO], [r, h * .13, INDIGO], [r * 1.03, h * .13, GOLD], [r * 1.03, h * .2, GOLD], [r * .74, h * .22, IVORY, .9], [r * .66, h * .46, IVORY], [r * .8, h * .5, GOLD], [r * .8, h * .56, GOLD], [r * .62, h * .58, MAGA]], sg, GEM); turned(m, 0, h * .2, 0, r * .7, r * .99, h * .24, n, IVORY, 3);
  m.bloom(n, { y: h * .52, r0: r * .5, r1: r * 1.02, y0: 0, y1: h * .4, w: r * 3.1 / n, cup: .2, out: r * .08, lo: 0xc9566a, hi: 0xfff0e4 }).bloom(n, { y: h * .54, r0: r * .48, r1: r * .88, y0: 0, y1: h * .5, w: r * 2.8 / n, cup: .2, out: r * .07, lo: 0xd98a88, hi: WHITE }, .5);
  return m.lathe(0, 0, 0, [[r * .74, h * .56, GOLD], [r * .76, h * .93, 0xffe6b8], [r * .72, h * .98, 0xfff0d2], [.001, h, 0xfff0d2]], sg, GEM);
}
export const throne = (fin, low) => { const r = THRONE.r, m = seat(fin, r, 5.4, low ? 14 : 22, low); for (let i = 0; i < 8; i++) { const t = (i + .5) / 8 * TAU; m.bead(cos(t) * r * .68, 1.9, sin(t) * r * .68, .42, i % 2 ? CRIMSON : 0xfff0cc, GEM, i % 2 ? 1 : 1.25, 6); } return m; };

// ---------- 坡上的宝殿：四种，原点在台脚上面，朝 +z 是正面，正对大殿 ----------
// 檐口垂的璎珞：一弯一弯的珠串，弯和弯之间垂一颗宝。朝 +z 的一条，从 -w 到 w
function fringe(f, w, y, z, n, k, fine) {
  const g = rgb(GOLD, 1.12), s = 2 * w / n;
  for (let i = 0; i < n; i++) {
    const x = -w + i * s; if (!fine) { f.tri([x, y, z], [x + s / 2, y - k, z], [x + s, y, z], g, g, g, METAL); continue; }
    const P = (t, e) => [x + s * t, y - k * 3.2 * t * (1 - t) - e, z]; for (let j = 0; j < 3; j++) f.quad(P(j / 3, .2), P((j + 1) / 3, .2), P((j + 1) / 3, 0), P(j / 3, 0), g, g, METAL);
    f.gem(x + s / 2, y - k * .8 - .5, z + .05, .15, .34, [CRIMSON, 0xfff0cc, 0x4a66b0][i % 3]); f.gem(x, y - .42, z + .05, .1, .42, GOLD, METAL);
  }
  return f;
}
// 屋脊上的宝瓶，瓶口一颗亮珠
const finial = (f, x, y, z, k, fine) => fine ? f.lathe(x, y, z, [[k * .55, 0, GOLD], [k * .28, k * .3, GOLD], [k * .66, k * .85, GOLD], [k * .5, k * 1.25, GOLD], [k * .16, k * 1.55, GOLD]], 5, METAL).bead(x, y + k * 1.85, z, k * .3, 0xfff0cc, GEM, 1.35, 4) : f.lathe(x, y, z, [[k * .6, k * .2, GOLD], [.001, k * 2.1, 0xfff0cc, 1.1]], 4, METAL);
// 檐角上的小亭：里面亮着
const kiosk = (f, x, y, z, k) => f.lathe(x, y, z, [[k, k * .25, GOLD], [k * .62, k * .3, GLOW, 1.05], [k * .62, k * 1.3, GLOW, 1.12], [k * 1.15, k * 1.45, GOLD], [k * .92, k * 1.8, PEARL, .94], [k * .8, k * 2.4, PEARL], [k * .2, k * 2.9, GOLD], [.001, k * 3.8, GOLD]], 5, GEM);
// 一扇支提窗：里面亮着透格，一道金边；一座小龛：绀青的底，里面一朵莲
const opening = (f, x, y, z, hw, H, lit, n = 3) => { const a = arch(hw, y, y + H * .5, y + H, n, TUCK), o = arch(hw * 1.24, y, y + H * .5, y + H * 1.13, n, TUCK), M = (l) => l.map(([u, v]) => [u + x, v]); f.niche(M(a), z + .04, lit ? GLOW : INDIGO, lit ? JALI : GEM, 1, 1.12); const A = M(a), O = M(o), g = rgb(GOLD); for (let i = 0; i + 1 < A.length; i++) { f.quad([...A[i], z + .4], [...A[i + 1], z + .4], [...O[i + 1], z + .4], [...O[i], z + .4], g, g, METAL); f.quad([...A[i], z], [...A[i + 1], z], [...A[i + 1], z + .4], [...A[i], z + .4], g, g, METAL); }
  if (!lit) { for (const t of [.35, .95, PI / 2, PI - .95, PI - .35]) kite(f, x, y + H * .2, z + .2, t, hw * .9, hw * .24, .12, 0xc9566a, 0xfff0e4); f.gem(x, y + H * .62, z + .24, hw * .16, hw * .2, 0xfff0cc); } return f; };
// 一面墙：一格支提窗、一格供着莲的小龛，中间壁柱；上面斗托、檐、小支提窗、璎珞，再上面一片瓦坡。朝 +z，D 离中心多远；skip 正中留给大拱
function side(f, W, y, h, D, n, { out = 1.4, rise = 1.7, inset = 1.6, roof = ROOF, hex = IVORY, skip = false, fine = true, up = true } = {}) {
  const e = h * .2, H = h - e, s = 2 * W / n, mid = (n - 1) / 2; f.block(-W, y, W, y + H, D, hex, fine ? CARVED : GEM, D - .6);
  for (let i = 0; i < n; i++) {
    const x = -W + s * (i + .5), hw = min(s * .3, H * .27), shrineBay = (i + (n > 3 ? 0 : 1)) % 2 === 1; if (skip && i === mid) continue;
    if (!fine) { f.niche(arch(hw, y + H * .12, y + H * .5, y + H * .86, 3, TUCK).map(([u, v]) => [u + x, v]), D + .06, shrineBay ? INDIGO : GLOW, shrineBay ? GEM : JALI, 1, 1.1); continue; }
    opening(f, x, y + H * .12, D, hw, H * .7, !shrineBay);
  }
  if (fine) for (let i = 0; i <= n; i++) { const x = -W + s * i, r = min(.42, s * .09); f.block(x - r, y, x + r, y + H, D + .34, MAGA, GEM, D).block(x - r * 1.5, y + H * .84, x + r * 1.5, y + H * .92, D + .46, GOLD, METAL, D); }
  if (fine) { eave(f, W, y + H, D, e, out, { corbels: n + 1, fine: false }); for (let i = 0; i <= n; i++) { const c = (i - n / 2) * 2 * W / (n + 1), b = y + H + e * .36, A = (k, u) => arch(e * .3 * k, b, b + e * .2, b + e * u, 2, TUCK).map(([p, q]) => [p + c, q]); f.niche(A(1.3, .56), D + out + .06, GOLD, METAL).niche(A(.8, .44), D + out + .1, i % 2 ? INDIGO : GLOW, GEM, 1, 1.15); } } else f.step(-W - out, y + H + e * .25, W + out, y + h, D + out, MAGA, GEM, D - .3);
  fringe(f, W + out, y + H + e * .3, D + out + .12, fine ? Math.round((W + out) / 1.35) : n * 2 - 1, e * (fine ? .85 : .32), fine); // 粗的垂得短：垂长了，三角压在窗上，窗头看着像尖拱
  if (up) { const c = rgb(roof), a = W + out * .8, b = W - inset, q = (u, r) => [u, y + h + (r ? rise : 0), r ? D - inset : D + out * .8]; f.quad(q(-a, 0), q(a, 0), q(b, 1), q(-b, 1), c, c, fine ? SKIRT : GEM); if (fine) for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, w = .13, o = .12, P = (v, r) => { const [x, Y, Z] = q(r ? t * b + v : t * a + v, r); return [x, Y + o, Z + o]; }, g = rgb(GOLD); f.quad(P(-w, 0), P(w, 0), P(w, 1), P(-w, 1), g, g, METAL); } }
  return f;
}
// 四面一圈：hx、hz 半宽
function storey(m, hx, hz, y, h, nx, nz, o = {}) { for (let k = 0; k < 4; k++) if (k !== 2 || !o.outer) m.join(side(new Form(m.fin), k % 2 ? hz : hx, y, h, k % 2 ? hx : hz, k % 2 ? nz : nx, { ...o, skip: o.skip === true || (o.skip === 'ends' && k % 2 === 0) }), { turn: k * PI / 2 }); return m; }
// 台脚：往坡里埋一段
const plinth = (m, w, d, fine) => m.box(-w - .5, -4.6, -d - 1.2, w + .5, -.3, d + 1.2, IVORY, fine ? CARVED : GEM).box(-w - .7, -.3, -d - 1.4, w + .7, 0, d + 1.4, GOLD).box(-w, 0, -d - .8, w, 1.6, d + .8, INDIGO, GEM).box(-w - .2, 1.6, -d - 1, w + .2, 2, d + 1, GOLD);
// 筒拱顶：一段一段换颜色，中间镶一道金带；脊上一排宝瓶
function vault(m, pts, z0, z1, hues, n, fine) {
  const N = fine ? n : 1, L = (z1 - z0) / N; for (let i = 0; i < N; i++) barrel(m, pts, z0 + i * L, z0 + (i + 1) * L, hues[i % hues.length], 0, { s: TILE }); if (fine) for (let i = 0; i <= N; i++) barrel(m, pts, z0 + i * L - .34, z0 + i * L + .34, GOLD, 1, { s: METAL });
  const top = pts[pts.length >> 1][1]; m.box(-.3, top - .3, z0, .3, top + .35, z1, GOLD, METAL); for (let i = 0; i < (fine ? n + 1 : 3); i++) finial(m, 0, top + .3, z0 + .5 + (z1 - z0 - 1) * i / (fine ? n : 2), i % 2 ? .75 : 1, fine); return m;
}
// 长殿：前后两座大拱，中间高、两边低，像石窟里的支提堂
function longHall(fin, fine) {
  const m = new Form(fin), { w, d } = KINDS.hall, n = fine ? 8 : 4, R = [[w * .94, 21.4, d], [w * .8, 18.9, d - .8], [w * .66, 16.4, d - 1.6], [w * .52, 13.8, d - 2.4], [w * .38, 11, d - 3.2]]; plinth(m, w, d, fine);
  const o = arch(w * .99, 0, 6, 22.2, n, TUCK), up = o.map(([x, y]) => [x, y + 2]), gable = (rings, turn, detail) => { const p = portal(fin, rings, 6, { n, fine: detail }); m.join(p.frame(p.arches[0], o, d - 1, d + .5, GOLD).niche(p.arches.at(-1), rings.at(-1)[2] - .8, 0xffe2b0, JALI, .9, 1.24), { y: 2, turn }); };
  gable(R, 0, fine); gable(R.slice(0, fine ? 4 : 3).map(([h, t], i) => [h, t, d - i * .5]), PI, false);
  for (const s of [0, PI]) { const f = new Form(fin); for (const [x, y] of along(up, up, fine ? 17 : 7)) kite(f, x, y, d + .1, Math.atan2(y - 14, x), 1.7, fine ? .66 : 1.3, .25, MAGA, 0xffe9c0); finial(f, 0, 24.4, d - .2, 1.25, fine); if (fine && !s) for (const e of [-1, 1]) { vase(f, e * w * .72, 2, d + .6, .8, 6); pilaster(f, e * w * .95, d + .7, 12, .6, 7); } m.join(f, { turn: s }); }
  for (const s of [-1, 1]) { const f = side(new Form(fin), d - 1.1, 2, 8.4, w - .9, 5, { fine, out: 1.2, rise: 2.4, inset: 1.7 }); // 两边的偏殿，上面一排高窗
    f.block(-d + 1.1, 12.6, d - 1.1, 15.4, 6.9, CREAM, GEM, 6); if (fine) for (let i = 0; i < 6; i++) opening(f, (i - 2.5) * 3.4, 12.9, 6.9, .72, 2.1, true, 3); f.step(-d + 1, 15.2, d - 1, 15.8, 7.7, GOLD, METAL, 6.6); if (fine) fringe(f, d - 1.1, 15.2, 7.75, 14, .9, true); m.join(f, { turn: s * PI / 2 }); }
  return vault(m, arch(7.1, 15.6, 17, 23.2, fine ? 7 : 4, .1), -d + 1, d - 1, [ROOF, CREAM], 5, fine);
}
// 方阁：两重方檐，四面各一座拱门，上面覆钵相轮，檐角立小亭
function squareHall(fin, fine, outer) {
  const m = new Form(fin), { w } = KINDS.square; plinth(m, w, w - .6, fine); storey(m, w - 1.1, w - 1.1, 2, 10, 3, 3, { fine, outer, skip: true, rise: 1.8, inset: 1.5, roof: AZURE }); storey(m, w - 3.2, w - 3.2, 13.6, 6.6, 3, 3, { fine, outer, rise: 1.6, inset: 1.5, out: 1.2, roof: AZURE });
  for (let k = 0; k < 4; k++) { if (outer && k === 2) continue; const full = fine && k === 0, f = portal(fin, fine ? [[3.1, 10.2, 1.6], [2.55, 9.3, 1.2], [2, 8.3, .7], [1.5, 7.2, .2]] : [[3.1, 10.2, 1.6], [1.9, 8.2, .9]], 4, { n: fine ? 6 : 3, fine: full, skin: k % 2 ? 0 : 1 }); const o = arch(3.5, 0, 4, 10.9, fine ? 6 : 3, TUCK); (fine ? f.frame(f.arches[0], o, .2, 1.9, GOLD) : f).niche(f.arches.at(-1), fine ? .1 : .8, 0xffe2b0, JALI, .95, 1.22); if (fine) for (const p of along(o, o, 11)) kite(f, p[0], p[1], 1.5, outward(p, 7), 1.1, .5, .18, MAGA, 0xffe9c0); if (full) vase(f, 0, 0, 1, .6, 5); finial(f, 0, 10.9, 1.2, .8, fine); m.join(f, { y: 2, x: sin(k * PI / 2) * (w - 1.1), z: cos(k * PI / 2) * (w - 1.1), turn: k * PI / 2 }); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) if (fine) { kiosk(m, a * (w - 1.5), 12.1, b * (w - 1.5), .95); kiosk(m, a * (w - 3.6), 20.3, b * (w - 3.6), .7); } else finial(m, a * (w - 1.3), 12.1, b * (w - 1.3), 1.4, false);
  const sg = fine ? 24 : 8; m.lathe(0, 20.4, 0, [[4.6, 0, INDIGO], [4.6, .8, INDIGO], [4.8, .8, GOLD], [4.8, 1.2, GOLD], [4, 1.3, IVORY, .9], [4, 2.8, IVORY], [4.7, 3, GOLD], [4.7, 3.4, GOLD], [4.5, 4.4, PEARL, .92], [4.6, 5.4, PEARL], [4, 7.2, IVORY], [2.6, 8.7, IVORY], [1, 9.4, IVORY]], sg, GEM);
  if (fine) { m.bloom(18, { y: 23.6, r0: 3.9, r1: 5.4, y0: 0, y1: 1.3, w: .8, cup: .1, out: .3, tip: .2, lo: 0xd9a08c, hi: 0xfffaf0, s: GEM, nv: 2 }); for (let k = 0; k < 8; k++) m.join(opening(new Form(fin), 0, 0, 0, .55, 1.15, true, 3), { x: sin(k * PI / 4) * 4, y: 21.75, z: cos(k * PI / 4) * 4, turn: k * PI / 4 }); }
  return spire(m, 0, 29.6, 0, .8, fine ? 3 : 0, fine ? 7 : 5);
}
// 圆殿：一圈柱，里面一圈透格窗；檐口一圈璎珞、一圈宝瓶，覆钵上八道金筋
function roundHall(fin, fine) {
  const m = new Form(fin), r = KINDS.round.w, n = 12, sg = fine ? 28 : 10, ringOf = (k, R, y, make) => { for (let i = 0; i < k; i++) { const t = (i + .5) / k * TAU; m.join(make(i), { x: cos(t) * R, y, z: sin(t) * R, turn: PI / 2 - t }); } };
  m.lathe(0, 0, 0, [[r + .4, -4.6, IVORY, .9], [r + .4, -.3, IVORY], [r + .6, -.3, GOLD], [r + .6, 0, GOLD], [r, 0, INDIGO], [r, 1.5, INDIGO], [r + .25, 1.5, GOLD], [r + .25, 2, GOLD], [r * .6, 2, IVORY], [r * .6, 12, fine ? IVORY : 0xffe0ae, fine ? 1 : 1.04]], sg, GEM);
  if (fine) { for (let i = 0; i < n; i++) { const t = (i + .5) / n * TAU, f = new Form(fin), h = r * .84 * sin(PI / n), a = arch(h * .8, 9.6, 9.8, 12, 3, .2); m.lathe(cos(t) * r * .84, 2, sin(t) * r * .84, [[.62, 0, IVORY], [.42, .8, IVORY], [.36, 7.4, MAGA], [.8, 9.4, GOLD], [.8, 9.8, GOLD]], 6, GEM); f.frame(a, [[-h, 9.6], ...a.slice(1, -1).map(([x]) => [x / .8, 12.6]), [h, 9.6]], -.3, .3, IVORY, GEM); m.join(f, { x: cos(t + PI / n) * r * .82, z: sin(t + PI / n) * r * .82, turn: PI / 2 - t - PI / n }); }
    ringOf(8, r * .59, 2.6, (i) => opening(new Form(fin), 0, 0, 0, 1.05, 6.8, i % 2 === 1, 4)); }
  m.lathe(0, 0, 0, [[r * .8, 12.4, GOLD], [r * 1.02, 12.6, GOLD], [r * 1.02, 13.1, GOLD], [r * 1.16, 13.1, AZURE, .9], [r * 1.18, 13.9, AZURE], [r * 1.2, 14, GOLD], [r * 1.18, 14.5, GOLD], [r * .8, 15.6, IVORY], [r * .74, 15.8, IVORY, .9], [r * .74, 18.6, IVORY], [r * .9, 18.8, GOLD], [r * .9, 19.4, GOLD], [r * .7, 20, AZURE], [r * .78, 21.2, PEARL, .92], [r * .8, 23, PEARL], [r * .7, 25.2, IVORY], [r * .48, 27, IVORY], [r * .2, 27.9, IVORY]], sg, GEM);
  if (!fine) ringOf(6, r * .62, 2, () => new Form(fin).niche(arch(1.7, 1, 4.5, 8.4, 3, TUCK), 0, INDIGO, GEM, 1, 1.15)); // 远看也有一圈窗
  const e = fine ? 14 : 8; ringOf(e, r * 1.2, 13.2, () => fringe(new Form(fin), r * 1.2 * Math.tan(PI / e), 0, 0, fine ? 3 : 1, fine ? 1.1 : 1.5, fine));
  if (fine) { ringOf(14, r * 1.06, 14.6, (i) => finial(new Form(fin), 0, 0, 0, i % 2 ? .45 : .62, true)); ringOf(10, r * .735, 15.9, () => opening(new Form(fin), 0, 0, 0, .95, 2.4, true, 4)); m.bloom(20, { y: 19.4, r0: r * .66, r1: r * .92, y0: 0, y1: 1.5, w: .95, cup: .1, out: .3, tip: .2, lo: 0xd9a08c, hi: 0xfffaf0, s: GEM, nv: 2 });
    const g = rgb(GOLD), C = [[.8, 21.2], [.82, 23], [.72, 25.2], [.5, 27], [.22, 27.9]]; for (let k = 0; k < 12; k++) { const t = k / 12 * TAU, P = ([q, y], v) => [cos(t) * (r * q + .06) - sin(t) * v, y + .06, sin(t) * (r * q + .06) + cos(t) * v]; for (let j = 0; j < 4; j++) m.quad(P(C[j], .14), P(C[j], -.14), P(C[j + 1], -.14), P(C[j + 1], .14), g, g, METAL); } }
  return spire(m, 0, 27.6, 0, 1.15, fine ? 4 : 0, fine ? 8 : 5);
}
// 重阁：三重往上收，顶上横着一座筒拱，两头是支提拱，脊上一排宝瓶
function storiedHall(fin, fine, outer) {
  const m = new Form(fin), { w, d } = KINDS.storied, o = { fine, outer, roof: ROOF, rise: 1.5, inset: 1.4 }; plinth(m, w, d, fine);
  storey(m, w - 1.1, d - 1.1, 2, 8.6, fine ? 5 : 3, fine ? 3 : 2, { ...o, skip: 'ends' }); storey(m, w - 2.6, d - 2.6, 11.9, 6.8, fine ? 5 : 3, fine ? 3 : 1, { ...o, out: 1.2 }); storey(m, w - 4, d - 4, 20, 6, 3, fine ? 3 : 1, { ...o, out: 1.1, rise: 1, inset: .5 });
  for (const s of outer ? [0] : [0, PI]) { const f = portal(fin, fine ? [[2.3, 9.6, 1.9], [1.85, 8.8, 1.4], [1.4, 7.8, .8]] : [[2.3, 9.6, 1.9], [1.5, 8, .8]], 4, { n: fine ? 6 : 3, fine: fine && !s, skin: 1 }), a = arch(2.65, 0, 4, 10.2, fine ? 6 : 3, TUCK); (fine ? f.frame(f.arches[0], a, .2, 2.2, GOLD) : f).niche(f.arches.at(-1), .5, 0xffe2b0, JALI, .95, 1.22); if (fine) for (const p of along(a, a, 11)) kite(f, p[0], p[1], 1.8, outward(p, 7), .95, .42, .16, MAGA, 0xffe9c0); finial(f, 0, 10.2, 1.4, .75, fine); m.join(f, { y: 2, z: cos(s) * (d - 1.1), turn: s }); }
  if (fine) for (const a of [-1, 1]) for (const b of [-1, 1]) { kiosk(m, a * (w - 1.5), 10.7, b * (d - 1.5), .85); kiosk(m, a * (w - 3), 18.8, b * (d - 3), .7); }
  const f = new Form(fin), P = arch(3.9, 26.6, 28, 33, fine ? 7 : 4, .35), L = w - 3.4; f.box(-3.6, 26, -L + .2, 3.6, 27, L - .2, INDIGO, GEM); vault(f, P, -L, L, [AZURE, CREAM], 4, fine);
  for (const s of [0, PI]) { const g = new Form(fin), i = P.map(([x, y]) => [x * .74, 27 + (y - 27) * .78]); g.frame(i, P, L - .3, L + .3, GOLD).niche(i, L + .02, GLOW, JALI, 1, 1.15); f.join(g, { turn: s }); if (fine) f.join(fringe(new Form(fin), L, 26.9, 4, 10, .8, true), { turn: PI / 2 + s }); }
  for (const s of [-1, 1]) f.join(chaitya(fin, 1.6, 0, 1.6, 4.2, GLOW, { n: fine ? 5 : 3, deep: -.02, proud: 1.2, s: JALI, k: 1, k2: 1.16, bead: fine }), { x: s * 3.5, y: 27, turn: s * PI / 2 });
  return m.join(f, { turn: PI / 2 });
}
// outer：最外面一重，背面看不到，不做
export const SHRINE_FORMS = { hall: longHall, square: squareHall, round: roundHall, storied: storiedHall };
// ---------- 宝妙光明殿：一座自己会走的宝殿（经：空中、地上、水里三处都能走，不摇不动）。原点在莲台底 ----------
export function gliding(fin, fine) {
  const m = new Form(fin), sg = fine ? 24 : 10, n = fine ? 16 : 8;
  m.bloom(n, { y: 3.2, r0: 2.4, r1: 7.6, y0: -2.6, y1: .2, w: fine ? 1.6 : 3.1, cup: .2, out: .9, lo: 0xb84a60, hi: 0xffeee0, s: GEM, nv: fine ? 4 : 2 }); if (fine) m.bloom(n, { y: 3.3, r0: 2, r1: 6.4, y0: -1.8, y1: .9, w: 1.4, cup: .2, out: .7, lo: 0xd98a88, hi: WHITE, s: GEM, nv: 3 }, .5);
  m.lathe(0, 0, 0, [[.05, -.2, GOLD], [1.2, .4, GOLD], [2.6, 1.6, GOLD], [5.6, 3.2, GOLD], [6, 4, IVORY], [6.2, 4, GOLD], [6.2, 4.5, GOLD], [3.4, 4.5, IVORY], [3.4, 10.4, 0xffe2b0, 1.14]], sg, GEM);
  if (fine) for (let i = 0; i < 8; i++) { const t = (i + .5) / 8 * TAU; m.lathe(cos(t) * 5.1, 4.5, sin(t) * 5.1, [[.45, 0, GOLD], [.28, .6, IVORY], [.26, 4.6, IVORY], [.7, 5.9, GOLD]], 6, GEM); }
  m.lathe(0, 0, 0, [[4.6, 10.3, GOLD], [6.3, 10.6, GOLD], [6.3, 11, GOLD], [7.4, 10.9, MAGA, .9], [7.5, 11.5, MAGA], [7.6, 11.6, GOLD], [7.4, 12, GOLD], [4.8, 13.2, IVORY], [4.4, 13.4, IVORY, .9], [4.4, 15.4, 0xffe6bc, 1.08], [5.5, 15.6, GOLD], [5.5, 16.1, GOLD], [4.3, 16.6, MAGA], [4.8, 17.7, PEARL, .94], [4.7, 19, PEARL], [3.8, 20.6, IVORY], [2.2, 21.7, IVORY], [1, 22, IVORY]], sg, GEM);
  for (let k = 0; k < 4; k++) m.join(fine ? chaitya(fin, 1.7, 0, 1.6, 4.4, GLOW, { n: 6, deep: -.02, proud: .7, s: GEM, k: 1, k2: 1.16 }) : opening(new Form(fin), 0, 0, .3, 1.7, 4.2, true), { x: sin(k * PI / 2) * 6.6, y: 11.6, z: cos(k * PI / 2) * 6.6, turn: k * PI / 2 });
  return spire(m, 0, 21.9, 0, .8, fine ? 4 : 0, fine ? 8 : 5);
}
// ---------- 鬘柱和垂鬘（经：种种妙鬘，鬘光胜过宝光） ----------
export function post(fin, low) {
  const m = new Form(fin), r = POST.r, H = POST.high, n = low ? 7 : 10;
  m.lathe(0, 0, 0, [[r * 1.4, 0, INDIGO], [r * 1.4, .7, INDIGO], [r * 1.48, .7, GOLD], [r * 1.48, 1, GOLD]], n, GEM); turned(m, 0, 1, 0, r * .8, r * 1.35, .8, n, IVORY, 2);
  m.lathe(0, 0, 0, [[r * .84, 1.7, GOLD], [r * .84, 2.2, GOLD], [r * .74, 2.2, IVORY, .92], [r * .7, 9, IVORY], [r * .86, 9.1, GOLD], [r * .86, 9.7, GOLD], [r * .68, 9.8, MAGA], [r * .62, H - 3.4, MAGA], [r * .8, H - 3.3, GOLD], [r * .8, H - 2.8, GOLD], [r * .6, H - 2.6, IVORY]], n, GEM);
  return lotus(m, 0, H - 2.8, 0, 2.5, 0xb84a60, 0xffeee0, low ? 7 : 10, GEM).bead(0, H + .2, 0, .72, 0xfff0cc, GEM, 1.4, low ? 6 : 9);
}
// 一段垂鬘：x 从 -.5 到 .5 倍 span，y 往下垂；一朵一朵的花穿起来，三条流苏
export function swag(fin, span, low) {
  const m = new Form(fin), n = low ? 14 : 30, sag = 5.2, P = (t) => [(t - .5) * span, -sag * (1 - (2 * t - 1) ** 2)], hues = [0xfff2dc, SAFFRON, 0xc2475c, 0xfff2dc, 0xf0c0a8];
  for (let i = 0; i < n; i++) { const [x, y] = P((i + .5) / n), k = .46 + .2 * sin(PI * (i + .5) / n), c = hues[i % 5]; m.bloom(low ? 4 : 5, { x, y, z: 0, r0: .04, r1: k, y0: -.1, y1: .22, w: k * .62, cup: .3, out: .05, lo: c, hi: c, k0: .8, nu: 1, nv: 2 }, (i % 3) / 3).bead(x, y - .12, 0, .19, i % 2 ? GOLD : 0xffe3a6, i % 2 ? METAL : GEM, 1.05, 4); }
  for (const t of [.2, .5, .8]) { const [x, y] = P(t); for (let i = 0; i < (low ? 2 : 4); i++) m.bead(x, y - .75 - i * .62, 0, .24 - i * .03, hues[(i + 2) % 5], SOFT, 1, 5); m.lathe(x, y - (low ? 2.6 : 3.7), 0, [[.02, 0, GOLD], [.3, .1, GOLD], [.2, .5, GOLD], [.04, .85, GOLD]], 5, METAL); }
  return m;
}
// 七宝翅蜂（经：鬘上的蜂，翅是七宝，常出歌声）。翅膀照每一只自己的颜色染，在材质里拍
export function bee(fin) {
  const m = new Form(fin).bead(0, 0, .16, .1, 0x5a3b26, GEM, 1, 5).bead(0, -.02, -.06, .15, GOLD, METAL, 1, 5), a = rgb(WHITE, 1.02);
  for (const s of [-1, 1]) for (const [z, l] of [[.06, .52], [-.1, .36]]) { const P = [[s * .05, .1, z], [s * l, .16, z + .16], [s * l * 1.06, .16, z - .06], [s * l * .5, .1, z - .16]]; m.tri(P[0], P[1], P[2], a, a, a, SOFT + 2); m.tri(P[0], P[2], P[3], a, a, a, SOFT + 2); }
  return m;
}

// ---------- 他化：别处已经做好、送到身边的宝物（设计）。原点在正中 ----------
export const lampLotus = (fin, low) => lotus(new Form(fin), 0, -.1, 0, .62, 0xc9566a, 0xfff0e4, low ? 7 : 9).bead(0, .52, 0, .15, 0xfff2cc, GEM, 1.5, low ? 6 : 10).lathe(0, -.52, 0, [[.03, 0, GOLD], [.16, .16, GOLD], [.05, .26, GOLD], [.2, .46, GOLD]], 6, METAL);
export function parasol(fin, low) { // 宝盖：没有柄，自己停在上面
  const m = new Form(fin), n = low ? 8 : 16, R = 1.75;
  m.lathe(0, 0, 0, [[R, -.05, GOLD], [R + .05, 0, GOLD], [R + .05, .1, GOLD], [R * .92, .14, CRIMSON, .9], [R * .7, .36, CRIMSON], [R * .72, .4, GOLD], [R * .72, .5, GOLD], [R * .6, .54, IVORY, .9], [R * .4, .78, IVORY], [R * .42, .82, GOLD], [R * .4, .9, GOLD], [.2, 1.08, SAFFRON]], n * 2, GEM).lathe(0, 0, 0, [[.001, .3, 0xffe2b0, 1.1], [R * .9, .02, 0xf6d3a0]], n, GEM);
  for (let i = 0; i < n; i++) { const t = i / n * TAU, x = cos(t) * R, z = sin(t) * R; m.bead(x, -.24, z, .07, i % 2 ? 0xfff0cc : GOLD, i % 2 ? GEM : METAL, 1.1, 4).lathe(x, -.62, z, [[.02, 0, GOLD], [.075, .05, GOLD], [.03, .26, GOLD]], 4, METAL); }
  return spire(m, 0, 1.04, 0, .17, low ? 0 : 3, 6);
}
export function wreath(fin, low) { // 一圈花鬘
  const m = new Form(fin), n = low ? 10 : 18, k = .17, hues = [0xfff2dc, SAFFRON, 0xc2475c];
  for (let i = 0; i < n; i++) { const t = i / n * TAU, x = cos(t) * .62, y = sin(t) * .62; m.bloom(5, { x, y, z: 0, r0: .02, r1: k, y0: -.03, y1: .06, w: k * .6, cup: .3, out: .02, lo: hues[i % 3], hi: hues[i % 3], k0: .85, nu: 1, nv: 2 }).bead(x, y + .05, 0, .045, GOLD, METAL, 1.1, 4); }
  for (let i = 0; i < 3; i++) m.bead(0, -.86 - i * .17, 0, .075 - i * .012, hues[(i + 1) % 3], SOFT, 1, 5); return m;
}
// 地上的一朵天花：两圈瓣、一点心、两片叶。瓣照每一朵自己的颜色染
export function carpetFlower(fin, low) {
  const m = new Form(fin), S = SOFT + 2, ring = (n, r, y0, y1, w, k, turn) => { for (let i = 0; i < n; i++) { const a = (i + turn) / n * TAU, c = cos(a), s = sin(a), P = (u, v, y) => [c * u - s * v, y, s * u + c * v], lo = rgb(WHITE, k * .7), hi = rgb(WHITE, k); m.tri(P(.03, 0, y0), P(r * .62, w, y1 * .8 + y0 * .2), P(r, 0, y1), lo, hi, hi, S); m.tri(P(.03, 0, y0), P(r, 0, y1), P(r * .62, -w, y1 * .8 + y0 * .2), lo, hi, hi, S); } };
  ring(low ? 5 : 6, .27, .16, .23, .11, .92, 0); if (!low) ring(4, .16, .17, .31, .085, 1, .5); m.bead(0, .2, 0, .05, 0xffcf6a, SOFT, 1, 4); const g = rgb(0x2f5a3c), h = rgb(0x5d8a4e);
  for (const a of low ? [1] : [1, 3.4]) m.tri([cos(a + .5) * .06, .02, sin(a + .5) * .06], [cos(a) * .34, .16, sin(a) * .34], [cos(a - .5) * .1, .02, sin(a - .5) * .1], g, h, g, SOFT); return m;
}
