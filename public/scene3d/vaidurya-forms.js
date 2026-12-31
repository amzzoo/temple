// 静山寺 · 净琉璃世界的建筑（vaidurya-scene.js 用）：城墙、城台城楼、双阙、宫、角阁、中台高阁、日月光阁、藏经阁、廊、金绳、罗网、焰网。都在程序里拼，不下载。
// 经只列名字（城、闕、宮、閣、軒、窓、羅網、金繩界道，「皆七寶成」）；样子照唐代城阙楼阁（敦煌壁画、参考图见 docs/sutra/places/vaidurya.md），是设计。尺寸只从 shared/vaidurya.js 读。
import * as T from '../vendor/three.module.min.js';
import { CITY, GATE, QUE, TERRACE, PAVILION, PAVILION_POSTS, THRONE, HALO, PALACE, CORNER, SUN, LIBRARY, GALLERY, CORDS, RING, FAR, BASES, QUARTER, PALACES, CORNERS, MOON, WINGS, wingPost } from '../shared/vaidurya.js';
import { Form } from './tushita-forms.js';
import { TAU, rgb } from './yama-forms.js';

// kind（顶点的 shine）：0 宝石、1 金、2 窗（透光，格子在着色器里画）、3 瓦、4 自己发光的珠、5 檐下的椽
export const GEM = 0, GOLD_K = 1, PANE = 2, TILE = 3, LAMP = 4, RAFT = 5, EAVE = 6, CARVE = 7;
// 七宝（药师经只说「七寶」，没有列名；照《阿弥陀经》「金、銀、琉璃、頗梨、車𤦲、赤珠、馬瑙」取名，怎么分是设计）：柱、斗拱、脊是金；窗是银；瓦是琉璃；墙身一处一宝，见 TREASURE
export const C = { gold: 0xe9a53f, silver: 0xe3ebf2, pillar: 0xe9a53f, tile: 0x2f7fd0, deep: 0x2465b0, lapis: 0x3478cc, crystal: 0xbfe6ea, shell: 0xf6f3ec, coral: 0xd8584c, pane: 0xeafaff, pearl: 0xfff4dc };
export const TREASURE = {
  shell: { crystal: 0xf7f2e8, pane: 0xdff6fa, lapis: 0x56a5d8 }, // 车磲：城墙、廊、城楼（盖琉璃瓦）
  lapis: { crystal: 0x3f8fdc, deep: 0x1f57a6, lapis: 0x6fc0ee, pane: 0xf2fbff }, // 琉璃：双阙
  crystal: { crystal: 0x9be4e0, pane: 0xeefcff, tile: 0x36a9b4 }, // 颇梨：水绿透明
  gold: { crystal: 0xf2bf55, pane: 0xf6fdff, tile: 0xd9982e }, // 金：中台高阁，连瓦也是金色的琉璃瓦
  coral: { crystal: 0xe2604f, pane: 0xfff0dc, tile: 0xb93a30 }, // 赤珠
  agate: { crystal: 0xa274cc, pane: 0xfdf3e0, tile: 0x6b479f }, // 紫玛瑙
  pearl: { crystal: 0xfaf6ee, pane: 0xeefcff, tile: 0xe9e4d8 }, // 车磲：瓦也是白的
  sun: { shell: 0xffdca8, crystal: 0xf0843c, deep: 0xc85a26, lapis: 0xf6a24a, pane: 0xffc860, pearl: 0xffd27a }, // 赤金、红玛瑙：日阁
  moon: { gold: 0xdfe7f0, pillar: 0xf2f7fc, crystal: 0xd6e8fb, deep: 0x8fb2dc, lapis: 0xb9d4f2, pane: 0xe2f0ff, pearl: 0xe6f3ff }, // 白银、水精：月阁
};
// 换一套宝色来拼，拼完放回去
// 拼好、压好暗以后只换宝色：四座宫、四座角阁一样的形，各是一宝
export function recolor(g, from, to) {
  const out = g.clone(), c = g.attributes.color.clone(), pairs = Object.keys(TREASURE[to]).filter((k) => TREASURE[from][k] !== undefined).map((k) => [rgb(TREASURE[from][k]), rgb(TREASURE[to][k])]);
  for (let i = 0; i < c.count; i++) { const v = [c.getX(i), c.getY(i), c.getZ(i)], l = Math.hypot(...v); for (const [a, b] of pairs) { const k = (v[0] * a[0] + v[1] * a[1] + v[2] * a[2]) / (a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); if (Math.hypot(v[0] - a[0] * k, v[1] - a[1] * k, v[2] - a[2] * k) < l * .03) { c.setXYZ(i, b[0] * k, b[1] * k, b[2] * k); break; } } }
  out.setAttribute('color', c); return out;
}
export const dyed = (key, make) => { const was = { ...C }; Object.assign(C, TREASURE[key]); try { return make(); } finally { Object.assign(C, was); } };
const { PI, sin, cos, hypot, abs, max, min } = Math, V = (x, y, z) => new T.Vector3(x, y, z);

class Kit extends Form { quad(...a) { super.quad(...a); return this; } }

// ---------- 屋顶：庑殿（ridge > 0）、攒尖（ridge = 0）。hx、hz 檐口的半宽，y 檐口高，rise 起多高，over 出檐，lift 翼角翘多少 ----------
export function roof(m, { hx, hz, y, rise, ridge = 0, over = 2, lift = .7, nu = 10, nv = 5, tile = C.tile, ridges = true, owl = ridge > 0, thick = .2, soffit = true }) {
  const P = (side, u, t, dy = 0) => { // side：0 前（+z）、1 右（+x）、2 后、3 左
    const alongX = side % 2 === 0, sg = side < 2 ? 1 : -1, L0 = alongX ? hx : hz, L1 = alongX ? ridge : 0, D = alongX ? hz : hx, D1 = alongX ? 0 : ridge, c = abs(u) ** 7 * (1 - t) ** 3, k = 1 + .035 * c;
    const a = u * (L0 + (L1 - L0) * t) * k, b = sg * (D + (D1 - D) * t) * k, h = y + dy + rise * (.52 * t + .48 * t * t) + lift * abs(u) ** 3.4 * (1 - t) ** 2.2;
    return alongX ? [a, h, b] : [b, h, a];
  };
  const out = [[0, 1], [1, 0], [0, -1], [-1, 0]], hi = rgb(tile), lo = rgb(tile, .82), g = rgb(C.gold), e = .01;
  const N = (s, u, t) => { const p = P(s, u, t), a = P(s, u + (u > .9 ? -e : e), t), b = P(s, u, t + (t > .9 ? -e : e)), f = a.map((v, i) => v - p[i]), h = b.map((v, i) => v - p[i]), n = [f[1] * h[2] - f[2] * h[1], f[2] * h[0] - f[0] * h[2], f[0] * h[1] - f[1] * h[0]], l = hypot(...n) || 1, q = n[1] < 0 ? -1 : 1; return n.map((v) => v * q / l); };
  for (let s = 0; s < 4; s++) {
    const [ox, oz] = out[s], us = Array.from({ length: nu + 1 }, (_, i) => { const v = i / nu * 2 - 1; return Math.sign(v) * abs(v) ** .8; });
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const q = [[us[i], j / nv], [us[i + 1], j / nv], [us[i + 1], (j + 1) / nv], [us[i], (j + 1) / nv]].map(([u, t]) => [P(s, u, t), N(s, u, min(.98, t)), t]), f = (s === 0 || s === 3) ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const k of f) m.vert(q[k][0], q[k][1], lo.map((v, c) => v + (hi[c] - v) * q[k][2]), TILE);
    }
    for (let i = 0; i < nu; i++) { // 檐口的厚度、檐下
      const a = P(s, us[i], 0), b = P(s, us[i + 1], 0), a2 = P(s, us[i], 0, -thick), b2 = P(s, us[i + 1], 0, -thick), n = [ox, 0, oz], flip = s === 0 || s === 3;
      for (const k of flip ? [a2, b2, b, a2, b, a] : [a2, b, b2, a2, a, b]) m.vert(k, n, g, EAVE);
      if (!soffit) continue; const wall = (u) => { const w = s % 2 === 0 ? [u * (hx - over), y - .1, (s ? -1 : 1) * (hz - over)] : [(s === 1 ? 1 : -1) * (hx - over), y - .1, u * (hz - over)]; return w; }, c = wall(us[i]), d = wall(us[i + 1]), col = rgb(C.gold, .8);
      for (const k of flip ? [c, d, b2, c, b2, a2] : [c, b2, d, c, a2, b2]) m.vert(k, [ox * .3, -.95, oz * .3], col, RAFT);
    }
  }
  if (!ridges) return m;
  const r = min(.24, .06 + hz * .02);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const side = sz > 0 ? 0 : 2, pts = [], n = nv + 1; for (let i = 0; i <= n; i++) { const p = P(side, sx, i / n); pts.push(V(p[0], p[1] + r * .7, p[2])); } const d = pts[0].clone().sub(pts[1]).setY(0).normalize(); pts.unshift(pts[0].clone().addScaledVector(d, r * 3).add(V(0, r * 2.4, 0))); m.tube(pts, pts.map((_, i) => (i ? r : r * .35)), C.gold, 5, GOLD_K); }
  if (ridge > 0) {
    const top = y + rise; m.box(-ridge - .1, top - .12, -r * .9, ridge + .1, top + r * 2.6, r * .9, C.gold, GOLD_K);
    if (owl) for (const s of [-1, 1]) { const h = rise * .34 + .5, w = h * .46, pr = [[0, 0], [w * .9, 0], [w, h * .3], [w * .72, h * .74], [w * .12, h], [w * .3, h * .62], [w * .08, h * .32]]; for (const f of [-1, 1]) { const z = f * r * 1.05, q = pr.map(([a, b]) => [s * (ridge - w * .7 + a), top - .1 + b, z]); for (let i = 1; i + 1 < q.length; i++) (f * s > 0) ? m.tri(q[0], q[i], q[i + 1], g, g, g, GOLD_K) : m.tri(q[0], q[i + 1], q[i], g, g, g, GOLD_K); } const o = pr.map(([a, b]) => [s * (ridge - w * .7 + a), top - .1 + b]); for (let i = 1; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], z = r * 1.05; (s > 0) ? m.quad([...a, z], [...a, -z], [...b, -z], [...b, z], g, g, GOLD_K) : m.quad([...a, -z], [...a, z], [...b, z], [...b, -z], g, g, GOLD_K); } }
  } else m.lathe(0, y + rise - .15, 0, [[r * 3, 0, C.gold], [r * 3.4, r * 1.4, C.gold], [r * 1.4, r * 2.4, C.gold], [r * 1.1, r * 5, C.gold], [r * 2.2, r * 6, C.gold], [.02, r * 7, C.gold]], 10, GOLD_K).lathe(0, y + rise - .15 + r * 6.6, 0, [[.02, 0, C.pearl, 1.5], [r * 1.7, r * 1.5, C.pearl, 1.6], [r * 1.9, r * 2.6, C.pearl, 1.6], [r * 1.1, r * 4, C.pearl, 1.6], [.02, r * 5.6, C.pearl, 1.6]], 10, LAMP);
  return m;
}

// ---------- 斗拱：坐斗、往外两跳、横拱、小斗。朝 +z，z = 0 是柱心 ----------
function dou(m, x, y, h, out, w) {
  const a = h / 5; m.block(x - w * .28, y, x + w * .28, y + a, .3, C.gold, GOLD_K, 0);
  m.step(x - w * .13, y + a, x + w * .13, y + a * 2.2, out * .55, C.gold, GOLD_K, 0); m.step(x - w * .5, y + a * 1.5, x + w * .5, y + a * 2.4, out * .32, C.gold, GOLD_K, 0);
  if (m.fin?.low) return m.step(x - w * .55, y + a * 3, x + w * .55, y + h, out * .8, C.gold, GOLD_K, 0);
  m.step(x - w * .12, y + a * 2.8, x + w * .12, y + a * 3.8, out, C.gold, GOLD_K, 0); m.step(x - w * .62, y + a * 3.1, x + w * .62, y + a * 4, out * .72, C.gold, GOLD_K, 0);
  for (const s of [-1, 0, 1]) m.step(x + s * w * .5 - w * .12, y + a * 4, x + s * w * .5 + w * .12, y + h, out * .74, C.coral, GEM, 0); return m;
}
// 一面墙：n 间，柱、额、斗拱、间间有窗。z = 0 是柱的外皮，朝 +z；door：中间一间开门高
export function face(fin, hw, y0, y1, n, { set = 1.1, out = 1.2, r = .2, sill = .28, mid = true, pane = C.pane, wall = C.crystal, col = C.pillar, open = 0, ends = true } = {}) {
  const m = new Kit(fin), w = hw * 2 / n, top = y1 - set, h = top - y0, s0 = y0 + h * sill, s1 = top - h * .1;
  for (let i = 0; i <= n; i++) { const x = -hw + w * i; if (ends || (i && i < n)) m.lathe(x, y0, -r, [[r * 1.5, 0, C.gold], [r * 1.5, r * .7, C.gold], [r, r * 1.1, C.gold], [r, h * .5, col], [r * .94, h, col, 1.05]], 8, GOLD_K); dou(m, x, top, set, out, min(1.25, w * .34)); if (mid && i < n && w > 2.2) dou(m, x + w / 2, top + set * .2, set * .8, out, min(1, w * .28)); }
  m.block(-hw - r, top - h * .055, hw + r, top + .02, .1, C.gold, GOLD_K, -.4); // 额
  for (let i = 0; i < n; i++) {
    const a = -hw + w * i + r, b = a + w - 2 * r; if (abs(i - (n - 1) / 2) < open / 2) continue;
    m.block(a, y0, b, s0, -.12, wall, CARVE, -.4).block(a, s0 - h * .02, b, s0 + h * .02, 0, C.gold, GOLD_K, -.4); // 窗下的槛墙
    m.plate([[a, s0], [b, s0], [b, s1], [a, s1]], -.34, pane, PANE, .82, 1.08); const f = min(.12, w * .04); // 窗：退进去，四边金框，中间一根
    m.block(a, s0, a + f, s1, -.1, C.silver, GOLD_K).block(b - f, s0, b, s1, -.1, C.silver, GOLD_K).block(a, s1 - f, b, s1, -.1, C.silver, GOLD_K).block((a + b) / 2 - f / 2, s0, (a + b) / 2 + f / 2, s1, -.16, C.silver, GOLD_K).block(a, s1, b, top - h * .05, -.14, wall, GEM);
  }
  return m;
}
// 四面都有的一层：hx、hz 半宽，nx、nz 间数
export function storey(m, fin, hx, hz, y0, y1, nx, nz, o = {}) {
  m.join(face(fin, hx, y0, y1, nx, o), { z: hz }).join(face(fin, hx, y0, y1, nx, { ...o, open: o.back ?? o.open }), { z: -hz, turn: PI });
  return m.join(face(fin, hz, y0, y1, nz, { ...o, ends: false, open: o.sides ?? 0 }), { x: hx, turn: PI / 2 }).join(face(fin, hz, y0, y1, nz, { ...o, ends: false, open: o.sides ?? 0 }), { x: -hx, turn: -PI / 2 });
}
// 平坐：上一层的脚，挑出一圈（不做栏楯：经没有写）
const deck = (m, hx, hz, y, h = .7) => m.box(-hx, y, -hz, hx, y + h * .35, hz, C.gold, GOLD_K).box(-hx - .25, y + h * .35, -hz - .25, hx + .25, y + h, hz + .25, C.shell, GEM);
// 台：须弥座，上下叠涩，中间束腰
export function plinth(m, hx, hz, h, { y = 0, hex = C.shell } = {}) {
  const k = h / 1.6, put = (d, a, b, c, s) => m.box(-hx - d, y + a * h, -hz - d, hx + d, y + b * h, hz + d, c, s);
  put(.34 * k, 0, .2, C.deep, GEM); put(.2 * k, .2, .28, C.gold, GOLD_K); put(0, .28, .74, hex, GEM); put(.12 * k, .74, .82, C.gold, GOLD_K); put(.26 * k, .82, 1, hex, GEM); return m;
}

// ---------- 宫：两层，五间三间 ----------
export function palace(fin, low) {
  const m = new Kit(fin), { hx, hz, top } = PALACE, nu = low ? 6 : 12, nv = low ? 3 : 5;
  plinth(m, hx, hz, .9); storey(m, fin, hx - .7, hz - .7, .9, 6.4, 5, 3, { set: 1.15, out: 1.5 });
  roof(m, { hx: hx + 2.4, hz: hz + 2.4, y: 6.5, rise: 2.6, ridge: hx - hz + 1, over: 2.6, nu, nv: low ? 2 : 3, owl: false });
  deck(m, hx - 1.7, hz - 1.7, 8.7); storey(m, fin, hx - 2.2, hz - 2.2, 9.4, 13, 3, 3, { set: .95, out: 1.2, r: .17 });
  roof(m, { hx: hx + .5, hz: hz + .5, y: 13.1, rise: top - 14.4, ridge: hx - hz + 1.4, over: 2.4, nu, nv }); return m;
}
// ---------- 角阁：方的，三层收上去，攒尖 ----------
export function corner(fin, low) {
  const m = new Kit(fin), h = CORNER.half, nu = low ? 6 : 8, nv = low ? 2 : 4;
  plinth(m, h, h, 1.2); storey(m, fin, h - .6, h - .6, 1.2, 7.4, 3, 3, { set: 1.1, out: 1.3 }); roof(m, { hx: h + 1.7, hz: h + 1.7, y: 7.5, rise: 2, over: 2, nu, nv: 2, ridges: true });
  deck(m, h - 1.3, h - 1.3, 9); storey(m, fin, h - 1.7, h - 1.7, 9.7, 14, 3, 3, { set: .95, out: 1.1, r: .17 }); roof(m, { hx: h + .5, hz: h + .5, y: 14.1, rise: 1.8, over: 1.9, nu, nv: 2 });
  deck(m, h - 2.2, h - 2.2, 15.5, .6); storey(m, fin, h - 2.6, h - 2.6, 16.1, 19.4, 1, 1, { set: .8, out: .9, r: .16 }); return roof(m, { hx: h - .5, hz: h - .5, y: 19.5, rise: CORNER.top - 21.4, over: 1.8, nu, nv });
}
// ---------- 藏经阁：面朝西（中台）----------
export function library(fin, low) {
  const m = new Kit(fin), a = LIBRARY.hz, b = LIBRARY.hx, nu = low ? 6 : 12, f = new Kit(fin);
  plinth(f, a, b, 1.3); storey(f, fin, a - .7, b - .7, 1.3, 7.6, 5, 3, { set: 1.2, out: 1.4 }); roof(f, { hx: a + 1.6, hz: b + 1.6, y: 7.7, rise: 2.2, ridge: a - b + .6, over: 2.1, nu, nv: 2, owl: false });
  deck(f, a - 1.5, b - 1.5, 9.4); storey(f, fin, a - 2, b - 2, 10.1, 14.4, 5, 2, { set: 1, out: 1.2, r: .18 }); roof(f, { hx: a + .6, hz: b + .6, y: 14.5, rise: LIBRARY.top - 15.8, ridge: a - b + 1.4, over: 2.4, nu, nv: low ? 3 : 5 });
  return m.join(f, { turn: -PI / 2 });
}

// ---------- 中台高阁 ----------
export function terrace(fin) {
  const m = new Kit(fin), { half: h, y, stair, foot } = TERRACE; plinth(m, h - .24, h - .24, y);
  for (let k = 0; k < 4; k++) { const f = new Kit(fin), n = 10, d = (foot - h) / n; for (let i = 0; i < n; i++) f.box(-stair, 0, h - .3, stair, y * (i + 1) / n, foot - d * i, i % 2 ? C.shell : C.silver, GEM); for (const s of [-1, 1]) f.box(s * (stair + .22) - .22, 0, h, s * (stair + .22) + .22, .5, foot + .3, C.gold, GOLD_K).box(s * (stair + .22) - .2, .5, h - .2, s * (stair + .22) + .2, 1.15, (h + foot) / 2 + .4, C.lapis, GEM); m.join(f, { turn: k * PI / 2 }); }
  return m;
}
export function pavilion(fin, low) {
  const m = new Kit(fin), Y = TERRACE.y, { outer: o, inner: q, eave, top } = PAVILION, nu = low ? 8 : 16, nv = low ? 3 : 5, seg = low ? 8 : 14;
  for (const [x, z] of PAVILION_POSTS) { const r = abs(x) < q + .1 && abs(z) < q + .1 ? .5 : .42, h = eave - 2 - Y; m.lathe(x, Y, z, [[r * 1.7, 0, C.gold], [r * 1.7, .22, C.gold], [r * 1.25, .5, C.lapis], [r * 1.02, .75, C.gold], [r, 1, C.pillar], [r * .97, h * .5, C.pillar], [r * .97, h * .5 + .3, C.coral], [r * .92, h * .5 + .34, C.pillar], [r * .88, h - .5, C.pillar], [r, h - .4, C.gold], [r, h, C.gold]], seg, GOLD_K); }
  for (let k = 0; k < 4; k++) { // 额、斗拱：四面都敞开，看得见里面
    const f = new Kit(fin), z = o, y = eave - 2; f.box(-o - .5, y - 1, z - .28, o + .5, y - .25, z + .28, C.gold, GOLD_K).box(-o - .4, y - 1.9, z - .16, o + .4, y - 1.25, z + .16, C.lapis, GEM);
    const g = new Kit(fin); for (const x of [-o, -4.3, -1.45, 1.45, 4.3, o]) dou(g, x, y - .2, 2, 2.1, 1.5); f.join(g, { z }); f.box(-q - .3, y - .9, q - .24, q + .3, y - .2, q + .24, C.gold, GOLD_K); m.join(f, { turn: k * PI / 2 });
  }
  { const c = rgb(C.lapis, 1.1), y = eave - .4; m.quad([-o, y, -o], [o, y, -o], [o, y, o], [-o, y, o], c, c, RAFT); } // 顶棚
  roof(m, { hx: o + 4, hz: o + 4, y: eave, rise: 3.6, over: 4, lift: 1.1, nu, nv: low ? 2 : 4, thick: .3 });
  const { eave2: e2, eave3: e3 } = PAVILION;
  deck(m, 7.4, 7.4, 16.2, 1); storey(m, fin, 6.6, 6.6, 17.2, e2 - .1, 3, 3, { set: 1.5, out: 1.8, r: .28, sill: .14 }); roof(m, { hx: 10, hz: 10, y: e2, rise: 3.2, over: 3.2, lift: 1, nu, nv: low ? 2 : 3, thick: .26 });
  deck(m, 5.6, 5.6, e2 + 2.5, 1); storey(m, fin, 4.9, 4.9, e2 + 3.5, e3 - .1, 3, 3, { set: 1.3, out: 1.6, r: .25, sill: .14 }); return roof(m, { hx: 8.2, hz: 8.2, y: e3, rise: top - e3 - 3, over: 3.2, lift: 1.05, nu, nv, thick: .26 });
}
// 空的方座：四方、三层，没有莲瓣（药师经没有写座，也不借观经的莲座）
export function throne(fin) {
  const m = new Kit(fin), { hx, hz, high: h } = THRONE; plinth(m, hx, hz, h * .55, { hex: C.lapis }); m.box(-hx * .84, h * .55, -hz * .84, hx * .84, h * .82, hz * .84, C.gold, GOLD_K).box(-hx * .94, h * .82, -hz * .94, hx * .94, h, hz * .94, C.lapis, GEM);
  for (let k = 0; k < 4; k++) { const f = new Kit(fin); for (const x of [-1.05, -.35, .35, 1.05]) f.gem(x, h * .28, hz + .02, .22, .2, k % 2 ? C.coral : C.crystal, LAMP); m.join(f, { turn: k * PI / 2 }); } return m.join(new Kit(fin).box(-.06, .2, -.5, .5, h * .9, .5, C.gold, GOLD_K), { x: hx + .5 }); // 后面一块：圆光立在上面
}

// ---------- 日月光阁：圆的，两重 ----------
// 阁顶的日轮、月轮：朝 +z 立着，两面一样。日：赤金的圆，一圈光芒；月：银白的圆，里面一弯亮
function wheel(fin, moon) {
  const m = new Kit(fin), n = 24, R = 2, P = (a, r, z) => [cos(a) * r, sin(a) * r, z], A = (i) => i / n * TAU, rim = rgb(C.gold), mid = rgb(moon ? 0xb4cdf0 : 0xffdf8c, moon ? .8 : 1.25), edge = rgb(moon ? 0x9dbce8 : 0xff8a24, moon ? .72 : 1.1), lit = rgb(0xffffff, 1.15);
  for (const s of [-1, 1]) { const tri = (p, q, r, c, d, e, k) => (s > 0 ? m.tri(p, q, r, c, d, e, k) : m.tri(p, r, q, c, e, d, k)), quad = (p, q, r, t, c, k) => { tri(p, q, r, c, c, c, k); tri(p, r, t, c, c, c, k); };
    for (let i = 0; i < n; i++) { const a = A(i), b = A(i + 1); tri([0, 0, s * .34], P(a, R, s * .12), P(b, R, s * .12), mid, edge, edge, LAMP); quad(P(a, R, s * .26), P(a, R + .22, s * .2), P(b, R + .22, s * .2), P(b, R, s * .26), rim, GOLD_K); }
    if (moon) for (let i = 0; i < 14; i++) { const f = (t) => { const a = PI * (1.02 + .96 * t) , x = cos(a) * R * .93, y = sin(a) * R * .93; return [[x, y, s * .36], [x * .98, y * .42 - .1 + .1 * sin(PI * t), s * .38]]; }, [a, a2] = f(i / 14), [b, b2] = f((i + 1) / 14); quad(a, b, b2, a2, lit, LAMP); }
    else for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, l = i % 2 ? .62 : 1.05; tri(P(a - .13, R + .2, s * .1), P(a + .13, R + .2, s * .1), P(a, R + .2 + l, 0), rim, rim, rgb(0xffc65a, 1.2), GOLD_K); } }
  for (let i = 0; i < n; i++) { const a = A(i), b = A(i + 1), o = R + .22; m.quad(P(a, o, .2), P(a, o, -.2), P(b, o, -.2), P(b, o, .2), rim, rim, GOLD_K); }
  return m.box(-.14, -R - .9, -.14, .14, -R, .14, C.gold, GOLD_K);
}
export function lightTower(fin, low, moon = false) {
  const hex = C.crystal, pane = C.pane, tile = C.lapis;
  const m = new Kit(fin), { r, top } = SUN, n = low ? 20 : 36; m.lathe(0, 0, 0, [[r + .3, 0, C.deep], [r + .3, .3, C.deep], [r + .1, .3, C.gold], [r + .1, .45, C.gold], [r - .1, .5, C.shell], [r - .1, 1.1, C.shell], [r + .25, 1.15, C.gold], [r + .25, 1.3, C.gold], [r - .2, 1.35, C.shell], [0, 1.36, C.shell]], n, GEM);
  const drum = (R, y0, y1, posts, over, rise, pr) => {
    m.lathe(0, y0, 0, [[R - .9, 0, pane, .85], [R - .9, y1 - y0, pane, 1.1]], n, PANE); // 里面一筒光
    for (let i = 0; i < posts; i++) { const a = (i + .5) / posts * TAU; m.lathe(cos(a) * R, y0, sin(a) * R, [[pr * 1.5, 0, C.gold], [pr * 1.5, .25, C.gold], [pr, .4, hex], [pr * .92, y1 - y0 - .4, hex], [pr * 1.3, y1 - y0, C.gold]], 8, GEM); const f = dou(new Kit(fin), 0, y1 + .3, 1, 1.1, 1); m.join(f, { x: cos(a) * R, z: sin(a) * R, turn: PI / 2 - a }); }
    m.lathe(0, y1, 0, [[R - .3, 0, C.gold], [R + .32, 0, C.gold], [R + .32, .35, C.gold], [R - .1, .4, C.gold], [R - .1, 1.3, hex]], n, GOLD_K);
    const e = R + over, y = y1 + 1.4, rows = [[R - .2, y - .1, C.gold], [e, y, C.gold]]; m.lathe(0, 0, 0, rows, n, RAFT); m.lathe(0, 0, 0, [[e, y, C.gold], [e, y + .24, C.gold]], n, GOLD_K);
    const q = low ? 4 : 7, line = Array.from({ length: q + 1 }, (_, i) => { const t = i / q; return [e + (max(.4, R * .5) - e) * t, y + .24 + rise * (.5 * t + .5 * t * t), tile, .85 + .2 * t]; }); m.lathe(0, 0, 0, line, n, TILE); return y + rise;
  };
  const y = drum(r - .8, 1.35, 9.4, 12, 2.4, 3.6, .26); m.lathe(0, y, 0, [[r * .55, 0, C.gold], [r * .72, .4, C.gold], [r * .72, .9, C.shell], [r * .6, 1, C.shell]], n, GOLD_K);
  const y2 = drum(r * .6, y + 1, y + 6.4, 8, 2, 4.4, .2); m.lathe(0, y2, 0, [[1.1, -.6, C.gold], [1.2, .1, C.gold], [.5, .5, C.gold], [.4, 1.4, C.gold], [.9, 1.7, C.gold], [.2, 2, C.gold]], 14, GOLD_K); return m.join(wheel(fin, moon), { y: top - 2.5, turn: moon ? -PI * .25 : -PI * .75 });
}

// ---------- 台基：沿着城墙、城台、双阙的脚，两级实心的石压在地上。[x0, z0, x1, z1] 照 shared 的 BASES ----------
export function base(fin) {
  const m = new Kit(fin); for (const [x0, z0, x1, z1] of BASES) m.box(x0, 0, z0, x1, .24, z1, C.deep, GEM).box(x0 + .1, .24, z0 + .1, x1 - .1, .3, z1 - .1, C.gold, GOLD_K).box(x0 + .55, .3, z0 + .55, x1 - .55, .62, z1 - .55, C.shell, GEM); return m;
}
// 门前地上嵌的一小片宝标：八方的宝石，金边，平着嵌在地里
function emblem() {
  const m = new Kit(), g = rgb(C.gold); for (let i = 0; i < 8; i++) { const p = (r, k, y = .014) => { const a = (k + .5) / 8 * TAU; return [cos(a) * r, y, sin(a) * r]; }, q = (r, t, c, k) => m.quad(p(r, i + 1), p(r, i), p(t, i), p(t, i + 1), c, c, k), c = (k) => rgb(C.crystal, k);
    q(.98, 1.08, g, GOLD_K); q(.62, .98, c(i % 2 ? .72 : .95), GEM); q(.55, .62, g, GOLD_K); m.tri([0, .014, 0], p(.55, i + 1), p(.55, i), c(1.15), c(i % 2 ? 1 : .85), c(i % 2 ? 1 : .85), GEM); } return m;
}
export function emblems(list) { const m = new Kit(); for (const [x, z, key] of list) m.join(dyed(key, () => emblem()), { x, z }); return m; }

// ---------- 城墙一段：宽 w，朝外 +z（里外都看得到），下宽上窄 ----------
export function wallBay(fin, w) {
  const m = new Kit(fin), h = CITY.high, t = CITY.thick / 2, a = w / 2, side = () => {
    const f = new Kit(fin); f.block(-a, 0, a, .9, .38, C.deep, GEM).block(-a, .9, a, 1.15, .46, C.gold, GOLD_K).block(-a - .45, 1.15, -a + .45, h - 1.5, .3, C.silver, GEM);
    const lo = rgb(C.crystal, .8), hi = rgb(C.crystal, 1.05); f.quad([-a, 1.15, .22], [a, 1.15, .22], [a, h - 1.5, 0], [-a, h - 1.5, 0], lo, hi, CARVE);
    for (const x of [-w / 4, w / 4]) { const b = w * .165; f.frame([[x - b, 2.6], [x - b, 6.7], [x + b, 6.7], [x + b, 2.6], [x - b, 2.6]], [[x - b - .22, 2.38], [x - b - .22, 6.92], [x + b + .22, 6.92], [x + b + .22, 2.38], [x - b - .22, 2.38]], .1, .36, C.silver, GOLD_K).plate([[x - b, 2.6], [x + b, 2.6], [x + b, 6.7], [x - b, 6.7]], .17, C.pane, PANE, .8, 1.1); }
    f.block(-a, h - 1.5, a, h - 1.2, .42, C.gold, GOLD_K); return f; };
  m.join(side(), { z: t }).join(side(), { z: -t, turn: PI });
  const y = h - 1.2, g = rgb(C.gold), L = rgb(C.tile), D = rgb(C.tile, .8); for (const s of [-1, 1]) { const e = t + .95, P = (x, k) => [x, y + .35 + 1.15 * (.5 * k + .5 * k * k), s * e * (1 - k)]; const q = (p, r, u, v, c, d, k) => (s > 0 ? m.quad(p, r, u, v, c, d, k) : m.quad(r, p, v, u, c, d, k)); q([-a, y, s * t], [a, y, s * t], [a, y + .12, s * e], [-a, y + .12, s * e], g, g, RAFT); q([-a, y + .12, s * e], [a, y + .12, s * e], P(a, 0), P(-a, 0), g, g, GOLD_K); for (let i = 0; i < 3; i++) q(P(-a, i / 3), P(a, i / 3), P(a, (i + 1) / 3), P(-a, (i + 1) / 3), D, L, TILE); }
  return m.box(-a, y + 1.4, -.16, a, y + 1.95, .16, C.gold, GOLD_K);
}
// 廊的一间：前柱、后墙靠着城墙、单坡瓦顶。朝 +z（城里），x 从 0 到 bay
export function galleryBay(fin, low) {
  const m = new Kit(fin), { bay: w, deep: d, high: h } = GALLERY; m.plate([[.3, 1.2], [w - .3, 1.2], [w - .3, h - .8], [.3, h - .8]], -d + .1, C.pane, PANE, .7, .95).block(0, 0, w, 1.2, -d + .25, C.crystal, GEM, -d).block(0, h - .8, w, h, -d + .3, C.gold, GOLD_K, -d);
  m.block(-.2, 1.2, .3, h - .8, -d + .28, C.pillar, GEM, -d).box(-.1, h - .55, d - .42, w + .1, h - .1, d - .18, C.gold, GOLD_K); const f = new Kit(fin); dou(f, 0, h - .2, .9, .9, 1); dou(f, w / 2, h - .1, .8, .9, .9); m.join(f, { z: d - .3 });
  const e = d + 1.1, b = -d - .1, P = (x, k) => [x, h + .75 + 2.3 * (.5 * k + .5 * k * k), e + (b - e) * k], g = rgb(C.gold), L = rgb(C.tile), D = rgb(C.tile, .8), n = low ? 2 : 4;
  m.quad([0, h + .75, -d], [w, h + .75, -d], [w, h + .52, e], [0, h + .52, e], g, g, RAFT); m.quad([0, h + .52, e], [w, h + .52, e], P(w, 0), P(0, 0), g, g, GOLD_K);
  for (let i = 0; i < n; i++) m.quad(P(0, i / n), P(w, i / n), P(w, (i + 1) / n), P(0, (i + 1) / n), D, L, TILE);
  return m.box(0, h + 2.95, b - .1, w, h + 3.4, b + .25, C.gold, GOLD_K);
}
export function post(fin, low) { const h = GALLERY.high, r = .2; return new Kit(fin).lathe(0, 0, 0, [[r * 1.9, 0, C.gold], [r * 1.9, .16, C.gold], [r * 1.2, .36, C.lapis], [r, .5, C.pillar], [r * .92, h - .5, C.pillar], [r * 1.3, h - .35, C.gold], [r * 1.3, h - .1, C.gold]], low ? 6 : 10, GOLD_K); }

// ---------- 城台、门洞、城楼：朝 -x（西），x = 0 是城台中心 ----------
export function gate(fin, low) {
  const f = new Kit(fin), { hx: d, hz: w, high: h, door: a, top: k, crown } = GATE, nu = low ? 8 : 16; // 先朝 +z 拼
  const slope = (y) => .5 * (1 - y / h), hi = rgb(C.crystal, 1.05), lo = rgb(C.crystal, .78);
  for (const s of [0, 1]) { const g = new Kit(fin), z = (y) => d + slope(y), X = (y) => w + slope(y), jam = [[-a, 0], [-a, k - 2.1], [-a + 1.5, k], [a - 1.5, k], [a, k - 2.1], [a, 0]], fr = [[-a - .5, 0], [-a - .5, k - 1.9], [-a + 1.25, k + .5], [a - 1.25, k + .5], [a + .5, k - 1.9], [a + .5, 0]]; // 门洞上收，像唐代的过梁门
    for (const t of [-1, 1]) { const q = (p) => (t > 0 ? p : [p[1], p[0], p[3], p[2]]); g.quad(...q([[t * a, 0, z(0)], [t * X(0), 0, z(0)], [t * X(h), h, z(h)], [t * a, h, z(h)]]), lo, hi, CARVE); for (const x of [6, 9.6]) g.block(t * x - .3, .9, t * x + .3, h - .6, z(0) + .06, C.gold, GOLD_K); const x = t * 7.8, b = 1.2; g.frame([[x - b, 2.8], [x - b, 7.4], [x + b, 7.4], [x + b, 2.8], [x - b, 2.8]], [[x - b - .24, 2.56], [x - b - .24, 7.64], [x + b + .24, 7.64], [x + b + .24, 2.56], [x - b - .24, 2.56]], d - .1, z(0) + .12, C.silver, GOLD_K).plate([[x - b, 2.8], [x + b, 2.8], [x + b, 7.4], [x - b, 7.4]], z(2) + .02, C.pane, PANE, .85, 1.1); }
    g.quad([-a, k, z(k)], [a, k, z(k)], [a, h, z(h)], [-a, h, z(h)], hi, hi, CARVE).plate([[-a, k - 2.1], [-a + 1.5, k], [-a, k]], z(k), C.crystal, GEM).plate([[a, k - 2.1], [a, k], [a - 1.5, k]], z(k), C.crystal, GEM).frame(jam, fr, d - .2, z(0) + .16, C.gold, GOLD_K);
    for (const [y0, y1, o, c, s2] of [[0, .9, .16, C.deep, GEM], [.9, 1.15, .24, C.gold, GOLD_K]]) for (const t of [-1, 1]) g.block(min(t * (a + .5), t * X(0)), y0, max(t * (a + .5), t * X(0)), y1, z(0) + o, c, s2); g.block(-w - .2, h - .5, w + .2, h, z(h) + .35, C.gold, GOLD_K); f.join(g, { turn: s * PI }); }
  for (const t of [-1, 1]) { const c = rgb(C.lapis, .9), e = rgb(C.lapis, 1.2), z = d + .45, P = [[t * a, 0], [t * a, k - 2.1], [t * (a - 1.5), k], [0, k]]; for (let i = 0; i < 3; i++) { const [p, q] = [P[i], P[i + 1]]; t > 0 ? f.quad([...p, -z], [...p, z], [...q, z], [...q, -z], c, e, GEM) : f.quad([...p, z], [...p, -z], [...q, -z], [...q, z], c, e, GEM); } const l = rgb(C.crystal, .85); t > 0 ? f.quad([w + .5, 0, d + .5], [w + .5, 0, -d - .5], [w, h, -d], [w, h, d], l, hi, GEM) : f.quad([-w - .5, 0, -d - .5], [-w - .5, 0, d + .5], [-w, h, d], [-w, h, -d], l, hi, GEM); } // 门洞里面、两侧
  f.box(-w - .3, h, -d - .3, w + .3, h + .5, d + .3, C.shell, GEM); storey(f, fin, w - 3, d - 1.1, h + .5, h + 6, 7, 2, { set: 1.2, out: 1.6, sill: .14 });
  roof(f, { hx: w - .3, hz: d + 1.6, y: h + 6.1, rise: crown - h - 7.6, ridge: w - 5.6, over: 2.7, lift: .9, nu, nv: low ? 3 : 5 });
  for (const s of [-1, 1]) f.join(roof(storey(new Kit(fin), fin, 1.7, d - 1.6, 0, 3.6, 1, 2, { set: .8, out: .9, r: .15 }), { hx: 2.7, hz: d - .1, y: 3.7, rise: 2, over: 1.2, lift: .4, ridge: .01, nu: low ? 4 : 6, nv: 2, owl: false }), { x: s * (w - 1.3), y: h + .5 }); // 两边的朵楼
  return new Kit(fin).join(f, { turn: -PI / 2 });
}
// 双阙的一座（z 往外是正）：主阙和两级子阙，墩身往上收，顶上挑出平坐和一间小阁
export function que(fin, low) {
  const m = new Kit(fin), nu = low ? 6 : 10, { r, base, crown } = QUE, tower = (z, a, h, top) => {
    const f = new Kit(fin), b = a + 1, n = Math.max(3, Math.round(h / (low ? 5.4 : 4.3))), at = (y) => b + (a - b) * y / h;
    for (let k = 0; k < 4; k++) { // 墩身：一层一道金箍，层间嵌一块长的琉璃版，透着里面的光；中间一扇窄窗，两边是刻花的版，嵌一块金菱
      const g = new Kit(fin);
      for (let i = 0; i < n; i++) {
        const y0 = h * i / n, y1 = h * (i + 1) / n, A = at(y0), B = at(y1), c = rgb(i ? C.crystal : C.deep, .82 + .2 * i / n), d = rgb(i ? C.crystal : C.deep, .82 + .2 * (i + 1) / n), q = y1 - y0, y = [y0 + q * .12, y0 + q * .84];
        g.quad([-A, y0, A], [A, y0, A], [B, y1, B], [-B, y1, B], c, d, CARVE).block(-B - .16, y1 - .34, B + .16, y1, B + .2, C.gold, GOLD_K, B - .2); if (!i) continue;
        const w = B * .235, z0 = at(y[0]) + .05, z1 = at(y[1]) + .05, W = w + .11, u = z0 + .12, v = z1 + .12, e = rgb(C.lapis, 1.1);
        for (let k3 = -1; k3 <= 1; k3++) { // 三格：中间开窗，两边是版
          const x = k3 * B * .59, open = !k3, S = rgb(open ? C.silver : C.gold), p = rgb(0xc9f0f6);
          if (!open) { const my = (y[0] + y[1]) / 2, mz = (z0 + z1) / 2, dia = (u2, v2, o2, hex, kind) => { const c2 = rgb(hex); g.quad([x, my - v2, mz + o2 + (z0 - z1) * v2 / (y[1] - y[0])], [x + u2, my, mz + o2], [x, my + v2, mz + o2 - (z0 - z1) * v2 / (y[1] - y[0])], [x - u2, my, mz + o2], c2, c2, kind); }; dia(w * .78, q * .27, .05, C.gold, GOLD_K); dia(w * .56, q * .19, .09, i % 2 ? C.crystal : 0xf6f3ec, GEM); }
          g.quad([x - w, y[0], z0], [x + w, y[0], z0], [x + w, y[1], z1], [x - w, y[1], z1], open ? p : e, open ? p : e, open ? PANE : CARVE);
          for (const s of [-1, 1]) { const q = [x + min(s * w, s * W), x + max(s * w, s * W)]; g.quad([q[0], y[0] - .12, u], [q[1], y[0] - .12, u], [q[1], y[1] + .12, v], [q[0], y[1] + .12, v], S, S, GOLD_K); }
          g.quad([x - W, y[0] - .12, u], [x + W, y[0] - .12, u], [x + W, y[0], u], [x - W, y[0], u], S, S, GOLD_K).quad([x - W, y[1], v], [x + W, y[1], v], [x + W, y[1] + .12, v], [x - W, y[1] + .12, v], S, S, GOLD_K);
        }
      }
      const o = .26; g.quad([-b - o, 0, b + o], [-b + .3, 0, b + o], [-a + .3, h, a + o], [-a - o, h, a + o], rgb(C.gold, .9), rgb(C.gold), GOLD_K).quad([b - .3, 0, b + o], [b + o, 0, b + o], [a + o, h, a + o], [a - .3, h, a + o], rgb(C.gold, .9), rgb(C.gold), GOLD_K);
      f.join(g, { turn: k * PI / 2 });
    }
    for (let k = 0; k < 4; k++) { const g = new Kit(fin); for (const x of [-a * .7, 0, a * .7]) dou(g, x, h - .1, 1.3, 1.3, a * .3); f.join(g.join(new Kit(fin)), { turn: k * PI / 2, ...[{ z: a }, { x: a }, { z: -a }, { x: -a }][k] }); }
    deck(f, a + 1, a + 1, h + 1.2, .8); storey(f, fin, a - .3, a - .3, h + 2, h + 6, 3, 3, { set: 1, out: 1.3, r: .18, sill: .16 }); roof(f, { hx: a + 1.9, hz: a + 1.9, y: h + 6.1, rise: top - h - 8.2, ridge: 0, over: 2.2, lift: .8, nu, nv: low ? 2 : 4 }); m.join(f, { z }); };
  tower(0, r - .8, base, crown); tower(QUE.step[0], 2.6, 14.5, 25); tower(QUE.step[1], 2, 9, 18); return m;
}

// ---------- 金绳：两股拧在一起，嵌在琉璃地的槽里，只露出背；一段 12 米 ----------
export const ROPE = { r: .06, len: 12 };
export function rope(low) { const n = low ? 4 : 6, m = new Kit(); for (let i = 0; i < n; i++) { const a = PI * i / n, b = PI * (i + 1) / n, r = ROPE.r, P = (t, x) => [x, sin(t) * r - .02, cos(t) * r], N = (t) => [0, sin(t), cos(t)], c = rgb(C.gold); for (const [t, x] of [[a, 0], [a, ROPE.len], [b, ROPE.len], [a, 0], [b, ROPE.len], [b, 0]]) m.vert(P(t, x), N(t), c, GOLD_K); } return m.done(); }
// 每一段 [x, z, 往哪个方向, 几倍长]：直的照 CORDS，加上绕中台的一圈
export function ropeRows() {
  const out = []; for (const [x0, z0, x1, z1] of CORDS) { const l = hypot(x1 - x0, z1 - z0), n = Math.ceil(l / ROPE.len), a = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) out.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, a, l / n / ROPE.len]); }
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, b = (i + 1) / 60 * TAU, p = [cos(a) * RING, sin(a) * RING], q = [cos(b) * RING, sin(b) * RING]; out.push([...p, Math.atan2(p[1] - q[1], q[0] - p[0]), (hypot(q[0] - p[0], q[1] - p[1]) + .02) / ROPE.len]); } return out;
}

// ---------- 罗网：金线和结上的光珠。回传 { lines: [[点…]], beads: [[x, y, z, 大小]] } ----------
// 四角 a b c d（a→b、d→c 是 u 的方向），往下垂 sag
export function net(a, b, c, d, nu, nv, sag, step = 6) {
  const at = (u, v) => { const p = [0, 1, 2].map((i) => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v); p[1] -= sag * (1 - (1 - 4 * v * (1 - v)) * 1) * (.75 + .25 * 4 * u * (1 - u)); return p; }, lines = [], beads = [];
  const run = (f, n) => lines.push(Array.from({ length: n + 1 }, (_, i) => at(...f(i / n))));
  for (let i = -nv; i <= nu; i++) for (const s of [0, 1]) { // 斜着交叉：菱形的眼
    const pts = []; for (let j = 0; j <= nv * step / 2; j++) { const v = j / (nv * step / 2), u = (i + v * nv) / nu; if (u < -1e-6 || u > 1 + 1e-6) continue; pts.push(at(s ? 1 - u : u, v)); } if (pts.length > 1) lines.push(pts); }
  run((t) => [t, 0], nu * 2); run((t) => [t, 1], nu * 2); run((t) => [0, t], nv * 2); run((t) => [1, t], nv * 2);
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) if ((i + j) % 2 === 0 || nu % 2) beads.push([...at(i / nu, j / nv), .13 + .05 * ((i * 7 + j * 3) % 3)]); return { lines, beads };
}
export function nets(low) {
  const all = { lines: [], beads: [] }, add = (n) => { all.lines.push(...n.lines); all.beads.push(...n.beads); }, y = 13.6, g = low ? [6, 10] : [10, 18];
  for (const s of [-1, 1]) { add(net([s * 31, y, -17.6], [s * 17, y, -17.6], [s * 17, y, 17.6], [s * 31, y, 17.6], ...g, 3)); add(net([-16.8, y, s * 30], [-16.8, y, s * 18], [16.8, y, s * 18], [16.8, y, s * 30], ...g, 3)); } // 宫和宫之间，盖在光庭上面
  const q = QUE, z = q.z - q.r - 1.4; for (const [h, sag, k] of [[29.4, 5, 24], [29.4, 7, 28], [29.4, 9, 32]]) { const line = Array.from({ length: k + 1 }, (_, i) => { const v = i / k * 2 - 1; return [q.x, h - sag * (1 - v * v), v * z]; }); all.lines.push(line); line.forEach((p, i) => { if (i && i < k) { all.beads.push([...p, .17]); if (i % 2 === 0) { const o = [p[0], p[1] - 1.1, p[2]]; all.lines.push([p, o]); all.beads.push([...o, .24]); } } }); } // 双阙之间三道珠网
  return all;
}
// 焰网大圆光：两组反着旋的弧织成网，外圈一瓣一瓣的火焰。朝 -x；回传线，画成细带子
export function flameNet(low) {
  const R = HALO.r, lines = [], n = low ? 24 : 40, P = (a, r, x = 0) => [x, sin(a) * r, cos(a) * r];
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) lines.push(Array.from({ length: 15 }, (_, j) => { const t = j / 14, a = i / n * TAU + s * t * 1.15; return P(a, R * (.2 + .62 * t), s * .03); }));
  for (const r of [.2, .82, .85]) lines.push(Array.from({ length: 65 }, (_, i) => P(i / 64 * TAU, R * r)));
  for (let i = 0; i < 12; i++) lines.push([P(i / 12 * TAU, 0), P(i / 12 * TAU, R * .2)]);
  for (const [m, r0, len, w] of [[low ? 20 : 30, .85, .36, 1], [low ? 20 : 30, .85, .19, .55]]) for (let i = 0; i < m; i++) { // 火焰：长短两圈，尖上往一边带
    const l = len * (.8 + .2 * ((i * 7) % 5) / 4), c = (i + .5) / m * TAU, h = w * PI / m; for (const s of [-1, 1]) lines.push(Array.from({ length: 11 }, (_, j) => { const t = j / 10, belly = s * h * (1 - t) ** .75 * (1 + .5 * sin(t * PI)); return P(c + belly + .14 * t * t + .05 * sin(t * TAU), R * (r0 + l * t)); }));
  }
  return lines;
}
// 线变成带子：每一点两个顶点，着色器里朝着镜头撑开（远了也不会细到看不见）
export function ribbons(lines) {
  const p = [], d = [], e = [], ix = []; for (const l of lines) l.forEach((v, i) => { const a = l[max(0, i - 1)], b = l[min(l.length - 1, i + 1)], k = p.length / 3; for (const s of [-1, 1]) { p.push(...v); d.push(b[0] - a[0], b[1] - a[1], b[2] - a[2]); e.push(s, i / (l.length - 1)); } if (i) ix.push(k - 2, k - 1, k, k - 1, k + 1, k); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('way', new T.Float32BufferAttribute(d, 3)); g.setAttribute('edge', new T.Float32BufferAttribute(e, 2)); g.setIndex(ix); g.computeBoundingSphere(); return g;
}

// ---------- 远处的城：一样的方城、一层层的屋檐，只是粗。高低照近处这一座；lod 0 最细，1 少几座阁，2 只剩墙、阙、角阁和中间的高阁 ----------
export function farCity(lod) {
  const low = lod > 0, dim = lod > 1, gem = (x, z) => TREASURE[QUARTER[(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)]];
  const m = new Kit({ box: () => [] }), h = CITY.half, G = rgb(C.gold), wall = [rgb(0xf0ece2, .9), rgb(0xf7f2e8)];
  const turn = (x, z, k) => { const c = cos(k * PI / 2), s = sin(k * PI / 2); return (u, y, v) => [x + u * c + v * s, y, z - u * s + v * c]; };
  // 屋顶：檐口一道金边，往上两折，越往上越陡；hz 小的有正脊
  const roofs = (x, z, a, b, y, up, over, tile = 0x2f7fd0) => { const D = rgb(tile, .82), L = rgb(tile), r = max(0, a - b); for (let k = 0; k < 4; k++) { const R = turn(x, z, k), [p, q, e, f] = k % 2 ? [b + over, a + over, 0, r] : [a + over, b + over, r, 0], M = (t) => [p + (e - p) * t, q + (f - q) * t], [p1, q1] = M(.5), [p2, q2] = M(1);
    m.quad(R(-p, y - .7, q), R(p, y - .7, q), R(p, y, q), R(-p, y, q), G, G, GOLD_K).quad(R(-p, y, q), R(p, y, q), R(p1, y + up * .32, q1), R(-p1, y + up * .32, q1), D, D, TILE).quad(R(-p1, y + up * .32, q1), R(p1, y + up * .32, q1), R(p2 + .01, y + up, q2), R(-p2 - .01, y + up, q2), D, L, TILE); } };
  const body = (x, z, a, b, y0, y1, hex, pane) => { const c = hex ? [rgb(hex, .85), rgb(hex)] : wall; for (let k = 0; k < 4; k++) { const R = turn(x, z, k), [p, r] = k % 2 ? [b, a] : [a, b]; m.quad(R(-p, y0, r), R(p, y0, r), R(p, y1, r), R(-p, y1, r), ...c, GEM); if (pane && !dim) { const u = p * .84, l = rgb(C.pane, .95), q = y1 - y0; m.quad(R(-u, y0 + q * .25, r + .1), R(u, y0 + q * .25, r + .1), R(u, y0 + q * .8, r + .1), R(-u, y0 + q * .8, r + .1), l, l, PANE); } } };
  const hall = (x, z, a, b, tiers, hex, tile) => { for (const [k, y0, y1, up, over] of tiers) { body(x, z, a * k, b * k, y0, y1, hex, true); roofs(x, z, a * k, b * k, y1, up, over, tile); } };
  for (const s of [-1, 1]) { body(0, s * h, h, 1.5, 0, 9.5); body(h * s, 0, 1.5, h, 0, 9.5); roofs(0, s * h, h, 1, 9.5, 1.6, .8);
    body(QUE.x, s * QUE.z, 4.3, 4.3, 0, dim ? 23.5 : 11.5, 0x3f8fdc, true); if (!dim) body(QUE.x, s * QUE.z, 4, 4, 11.5, 23.5, 0x3f8fdc, true); hall(QUE.x, s * QUE.z, 3.8, 3.8, [[1, 25, 29.5, 7.5, 2.4]], 0x3f8fdc); if (!dim) body(QUE.x, s * (QUE.z + 9.2), 2.8, 2.8, 0, 14.5, 0x3f8fdc, true); if (!dim) hall(QUE.x, s * (QUE.z + 9.2), 2.6, 2.6, [[1, 15.5, 19.5, 5.5, 1.8]], 0x3f8fdc);
    hall(0, s * SUN.z, 5, 5, [[1, 1, 10, 3.4, 2], [.65, 14, 19, 11, 1.8]], s > 0 ? 0xf0943c : 0xdcebfb, s > 0 ? 0xf0943c : 0xc6dcf4); if (!low) for (const t of [-1, 1]) hall(t * 24, s * 24, 7, 6, [[1, 1, 6.4, 2.6, 2.4], [.7, 9.4, 13, 4.6, 2.4]], gem(t, s).crystal, gem(t, s).tile);
    for (const t of [-1, 1]) hall(t * 56.6, s * 56.6, 4.8, 4.8, dim ? [[1, 1, 15, 9, 2.4]] : low ? [[1, 1, 9, 5, 2], [.6, 14, 19, 7, 1.8]] : [[1, 1, 7.4, 2, 2], [.72, 9.6, 14, 1.9, 1.8], [.5, 16, 19.4, 6.6, 1.6]], gem(t, s).crystal, gem(t, s).tile); }
  body(GATE.x, 0, 4.4, 13, 0, 10.8); hall(GATE.x, 0, 3.3, 10, [[1, 11, 16.8, 4.6, 2.8]]); let y = 1; for (const [a, b, up, e] of [[8.4, 13.4, 3.6, 4], [6.6, PAVILION.eave2, 3.2, 3.4], [4.9, PAVILION.eave3, 18, 3.3]]) { hall(0, 0, a, a, [[1, y, b, up, e]], TREASURE.gold.crystal, TREASURE.gold.tile); y = b + 2.4; } return m;
}
// 一座城占一大格，隔着大道远远地排开；近处这一座和来路上不放。[x, z, 大小, lod]：两格以内细，往外粗，最外一层淡在天边
export function farRows(low) {
  const out = []; for (let i = -1; i <= (low ? 4 : 6); i++) for (let j = -5; j <= 5; j++) {
    const r = hypot(i, j); if (!j && i < 1 || r > (low ? 4.3 : 6.2) || low && i < 0 || (i * 5 + j * 3 + 40) % 7 === 0) continue;
    out.push([i * FAR, j * FAR, .95 + .3 * (((i * 3 + j * 5) % 4 + 4) % 4) / 3, low ? (r < 1.5 ? 1 : 2) : r < 2.1 ? 0 : r < 3.1 ? 1 : 2]);
  } return out;
}

// ---------- 倒影里的城：和近处这一座同样的位置、高低、宝色，只有大的面和窗、柱，线都是直的，映在地上才稳 ----------
export function mirrorCity() {
  const m = new Kit(), G = rgb(C.gold), W = rgb(C.pane, .95), sh = rgb(C.shell, .95), blue = C.tile;
  const box = (x0, y0, z0, x1, y1, z1, c, k = GEM) => m.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, c, k).quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c, c, k).quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, c, k).quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, c, k).quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], c, c, k).quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c, c, k);
  const turn = (x, z, k) => { const c = cos(k * PI / 2), s = sin(k * PI / 2); return (u, y, v) => [x + u * c + v * s, y, z - u * s + v * c]; };
  // 一面墙开 n 扇窗，窗间是金柱；A 下半宽、B 上半宽（收分）
  const wall = (R, p, r, y0, y1, n, hex, sill = .28, q = r) => { const c = [rgb(hex, .85), rgb(hex)], w = p * 2 / n, at = (y) => r + (q - r) * (y - y0) / (y1 - y0); m.quad(R(-p, y0, r), R(p, y0, r), R(p * q / r, y1, q), R(-p * q / r, y1, q), ...c, GEM); const a = y0 + (y1 - y0) * sill, b = y1 - (y1 - y0) * .2;
    for (let i = 0; i < n; i++) { const x = -p + w * i; m.quad(R(x + w * .1, a, at(a) + .06), R(x + w * .9, a, at(a) + .06), R(x + w * .9, b, at(b) + .06), R(x + w * .1, b, at(b) + .06), W, W, PANE); }
    for (let i = 0; i <= n; i++) { const x = -p + w * i; m.quad(R(x - .2, y0, r + .1), R(x + .2, y0, r + .1), R(x + .2, y1, q + .1), R(x - .2, y1, q + .1), G, G, GOLD_K); } m.quad(R(-p, b + .1, at(b) + .12), R(p, b + .1, at(b) + .12), R(p, y1, q + .5), R(-p, y1, q + .5), G, G, GOLD_K); };
  const roof4 = (x, z, a, b, A, B, y, rise, ridge, hex) => { const D = rgb(hex, .82), L = rgb(hex), S = rgb(C.gold, .62), n = 4; for (let k = 0; k < 4; k++) { const R = turn(x, z, k), odd = k % 2, [p, q, e, w, v] = odd ? [B, A, 0, b, a] : [A, B, ridge, a, b], f = odd ? ridge : 0, P = (t, s) => R(s * (p + (e - p) * t), y + rise * (.52 * t + .48 * t * t), q + (f - q) * t);
    m.quad(R(-w, y - .1, v), R(w, y - .1, v), R(p, y - .2, q), R(-p, y - .2, q), S, S, RAFT).quad(R(-p, y - .2, q), R(p, y - .2, q), R(p, y, q), R(-p, y, q), G, G, GOLD_K); for (let i = 0; i < n; i++) m.quad(P(i / n, -1), P(i / n, 1), P((i + 1) / n, 1.0001), P((i + 1) / n, -1.0001), D, L, TILE);
    const s = P(0, 1), t = P(1, 1), d = P(.5, 1), o = .16; for (const [i, j] of [[s, d], [d, t]]) m.quad([i[0] - o, i[1] + .1, i[2] + o], [i[0] + o, i[1] + .1, i[2] - o], [j[0] + o, j[1] + .1, j[2] - o], [j[0] - o, j[1] + .1, j[2] + o], G, G, GOLD_K); } };
  const hall = (x, z, a, b, y0, y1, nx, nz, A, B, rise, ridge, key, sill) => { const t = TREASURE[key], hex = t.crystal ?? C.crystal; for (let k = 0; k < 4; k++) wall(turn(x, z, k), k % 2 ? b : a, k % 2 ? a : b, y0, y1, k % 2 ? nz : nx, hex, sill); roof4(x, z, a, b, A, B, y1 + .1, rise, ridge, t.tile ?? blue); };
  const slab = (x, z, a, b, y0, y1, c = sh) => box(x - a, y0, z - b, x + a, y1, z + b, c);
  for (const [x0, z0, x1, z1] of BASES) box(x0, 0, z0, x1, .3, z1, rgb(C.deep)).quad([x0, .3, z1], [x1, .3, z1], [x1, .6, z1], [x0, .6, z1], sh, sh, GEM);
  PALACES.forEach(([x, z], i) => { const { hx, hz, top } = PALACE, k = QUARTER[i]; slab(x, z, hx, hz, 0, .9); hall(x, z, hx - .7, hz - .7, .9, 6.4, 5, 3, hx + 2.4, hz + 2.4, 2.6, hx - hz + 1, k); slab(x, z, hx - 1.45, hz - 1.45, 8.7, 9.4); hall(x, z, hx - 2.2, hz - 2.2, 9.4, 13, 3, 3, hx + .5, hz + .5, top - 14.4, hx - hz + 1.4, k); });
  CORNERS.forEach(([x, z], i) => { const h = CORNER.half, k = QUARTER[i]; slab(x, z, h, h, 0, 1.2); hall(x, z, h - .6, h - .6, 1.2, 7.4, 3, 3, h + 1.7, h + 1.7, 2, 0, k); hall(x, z, h - 1.7, h - 1.7, 9.7, 14, 3, 3, h + .5, h + .5, 1.8, 0, k); hall(x, z, h - 2.6, h - 2.6, 16.1, 19.4, 1, 1, h - .5, h - .5, CORNER.top - 21.4, 0, k); });
  { const { x, hx: b, hz: a, top } = LIBRARY; slab(x, 0, b, a, 0, 1.3); hall(x, 0, b - .7, a - .7, 1.3, 7.6, 3, 5, b + 1.6, a + 1.6, 2.2, 0, 'agate'); hall(x, 0, b - 2, a - 2, 10.1, 14.4, 2, 5, b + .6, a + .6, top - 15.8, 0, 'agate'); }
  // 双阙：一层一道金箍，中间一扇窗
  for (const s of [-1, 1]) for (const [d, a, h, top, n] of [[0, QUE.r - .8, QUE.base, QUE.crown, 5], [QUE.step[0], 2.6, 14.5, 25, 3], [QUE.step[1], 2, 9, 18, 3]]) { const x = QUE.x, z = s * (QUE.z + d), at = (y) => a + 1 - y / h, t = TREASURE.lapis;
    for (let k = 0; k < 4; k++) { const R = turn(x, z, k); for (let i = 0; i < n; i++) { const y0 = h * i / n, y1 = h * (i + 1) / n, A = at(y0), B = at(y1), c = rgb(i ? t.crystal : t.deep, .95), q = y1 - y0, u = y0 + q * .12, v = y0 + q * .84, w = B * .27; m.quad(R(-A, y0, A), R(A, y0, A), R(B, y1, B), R(-B, y1, B), c, c, GEM).quad(R(-B - .1, y1 - .34, B + .2), R(B + .1, y1 - .34, B + .2), R(B + .1, y1, B + .2), R(-B - .1, y1, B + .2), G, G, GOLD_K); if (i) m.quad(R(-w, u, at(u) + .08), R(w, u, at(u) + .08), R(w, v, at(v) + .08), R(-w, v, at(v) + .08), W, W, PANE); }
      m.quad(R(-a - 1.2, 0, a + 1.2), R(-a - .7, 0, a + 1.2), R(-a + .3, h, a + .2), R(-a - .2, h, a + .2), G, G, GOLD_K).quad(R(a + .7, 0, a + 1.2), R(a + 1.2, 0, a + 1.2), R(a + .2, h, a + .2), R(a - .3, h, a + .2), G, G, GOLD_K); }
    slab(x, z, a + 1.2, a + 1.2, h + 1.2, h + 2); hall(x, z, a - .3, a - .3, h + 2, h + 6, 3, 3, a + 1.9, a + 1.9, top - h - 8.2, 0, 'lapis', .16); }
  // 城墙和瓦檐
  { const h = CITY.half, t = CITY.thick / 2, H = CITY.high, c = rgb(TREASURE.shell.crystal, .95), run = (R, u0, u1) => { for (const s of [-1, 1]) { m.quad(R(u0, 0, s * t), R(u1, 0, s * t), R(u1, H, s * t), R(u0, H, s * t), c, c, GEM); m.quad(R(u0, H - 1.2, s * (t + .1)), R(u1, H - 1.2, s * (t + .1)), R(u1, H - .9, s * (t + .95)), R(u0, H - .9, s * (t + .95)), G, G, GOLD_K).quad(R(u0, H - .8, s * (t + .95)), R(u1, H - .8, s * (t + .95)), R(u1, H + .4, 0), R(u0, H + .4, 0), rgb(blue, .85), rgb(blue), TILE); const n = Math.round(abs(u1 - u0) / 5), w = (u1 - u0) / n; for (let i = 0; i < n; i++) m.quad(R(u0 + w * (i + .17), 2.6, s * (t + .15)), R(u0 + w * (i + .83), 2.6, s * (t + .15)), R(u0 + w * (i + .83), 6.7, s * (t + .15)), R(u0 + w * (i + .17), 6.7, s * (t + .15)), W, W, PANE); } };
    for (const k of [0, 1, 2]) { const R = turn(0, 0, k); run((u, y, v) => R(u, y, h + v), -h, h); } { const R = turn(0, 0, 3); for (const s of [-1, 1]) run((u, y, v) => R(u, y, h + v), s * GATE.hz, s * h); } }
  // 城台：门洞是空的，看得见里面的光
  { const { x, hx: d, hz: w, high: h, door: a, top: k, crown } = GATE, c = rgb(TREASURE.shell.crystal, .95), l = rgb(C.lapis); for (const s of [-1, 1]) { const R = turn(x, 0, s > 0 ? 1 : 3), z = d + .3, q = (u0, y0, u1, y1, o, e, kd) => m.quad(R(u0, y0, z + o), R(u1, y0, z + o), R(u1, y1, z + o), R(u0, y1, z + o), e, e, kd); q(-w, 0, -a, h, 0, c, GEM); q(a, 0, w, h, 0, c, GEM); q(-a, k, a, h, 0, c, GEM); q(-w, h - .5, w, h, .1, G, GOLD_K); for (const t of [-1, 1]) { q(t * 7.8 - 1.2, 2.8, t * 7.8 + 1.2, 7.4, .1, W, PANE); q(t * (a + .25) - .25, 0, t * (a + .25) + .25, k, .1, G, GOLD_K); for (const v of [6, 9.6]) q(t * v - .3, .9, t * v + .3, h, .08, G, GOLD_K); } q(-a, k - .1, a, k + .5, .1, G, GOLD_K);
      m.quad([x - z, 0, s * a], [x + z, 0, s * a], [x + z, k, s * a], [x - z, k, s * a], l, l, GEM).quad([x - z, 0, s * w], [x + z, 0, s * w], [x + z, h, s * w], [x - z, h, s * w], c, c, GEM); }
    m.quad([x - d, k, -a], [x + d, k, -a], [x + d, k, a], [x - d, k, a], l, l, GEM); hall(x, 0, d - 1.1, w - 3, h + .5, h + 6, 2, 7, d + 1.6, w - .3, crown - h - 7.6, 0, 'shell', .14); }
  // 中台高阁
  { const { half: h, y, stair, foot } = TERRACE, { outer: o, eave, eave2: e2, eave3: e3, top } = PAVILION, t = TREASURE.gold; slab(0, 0, h, h, 0, y); for (let k = 0; k < 4; k++) m.quad(turn(0, 0, k)(-stair, 0, foot), turn(0, 0, k)(stair, 0, foot), turn(0, 0, k)(stair, y, h), turn(0, 0, k)(-stair, y, h), sh, sh, GEM);
    for (const [x, z] of PAVILION_POSTS) box(x - .4, y, z - .4, x + .4, eave - 2, z + .4, G, GOLD_K); box(-o - .5, eave - 3, -o - .3, o + .5, eave - .2, o + .3, G, GOLD_K); roof4(0, 0, o, o, o + 4, o + 4, eave, 3.6, 0, t.tile); slab(0, 0, 7.6, 7.6, 16.2, 17.2); hall(0, 0, 6.6, 6.6, 17.2, e2 - .1, 3, 3, 10, 10, 3.2, 0, 'gold', .14); slab(0, 0, 5.8, 5.8, e2 + 2.5, e2 + 3.5); hall(0, 0, 4.9, 4.9, e2 + 3.5, e3 - .1, 3, 3, 8.2, 8.2, top - e3 - 3, 0, 'gold', .14); slab(THRONE.x, 0, THRONE.hx, THRONE.hz, y, y + THRONE.high, rgb(C.lapis)); }
  // 日阁、月阁：圆的
  for (const [p, key] of [[SUN, 'sun'], [MOON, 'moon']]) { const t = TREASURE[key], n = 12, g = rgb(t.gold ?? C.gold), pa = rgb(t.pane), ti = rgb(t.lapis), r = p.r, ring = (r0, y0, r1, y1, c, kd) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, q = (u, v, y) => [p.x + cos(u) * v, y, p.z + sin(u) * v]; m.quad(q(b, r0, y0), q(a, r0, y0), q(a, r1, y1), q(b, r1, y1), c, c, kd); } };
    ring(r + .3, 0, r, 1.35, rgb(t.shell ?? C.shell), GEM); ring(r - 1.7, 1.35, r - 1.7, 9.4, pa, PANE); ring(r - .5, 9.4, r - .5, 10.8, g, GOLD_K); ring(r - .8, 10.7, r + 1.6, 10.8, g, RAFT); ring(r + 1.6, 11, r * .6, 14.6, ti, TILE); ring(r * .45, 15.6, r * .45, 21, pa, PANE); ring(r * .6, 21, r * .6 + 2, 22.4, g, RAFT); ring(r * .6 + 2, 22.6, 1.2, 27, ti, TILE);
    for (const [q, y0, y1, k] of [[r - .8, 1.35, 9.4, 12], [r * .6, 15.6, 21, 8]]) for (let i = 0; i < k; i++) { const a = (i + .5) / k * TAU, x = p.x + cos(a) * q, z = p.z + sin(a) * q; box(x - .22, y0, z - .22, x + .22, y1, z + .22, rgb(t.crystal)); } const y = p.top - 2.5, s = .7; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU, q = (u) => [p.x + cos(u) * 2 * s, y + sin(u) * 2, p.z - Math.sign(p.z) * cos(u) * -2 * s]; m.tri([p.x, y, p.z], q(a), q(b), pa, pa, pa, LAMP); } }
  // 廊：单坡瓦、前柱
  { const { at: d, deep, high: h, from, bay, n } = GALLERY; for (let k = 0; k < 4; k++) { const R = turn(0, 0, k); for (const s of [-1, 1]) { const u0 = s * from, u1 = s * (from + n * bay), f = d - deep - 1.1, b = d + deep; m.quad(R(u0, h + .5, f), R(u1, h + .5, f), R(u1, h + 3, b), R(u0, h + 3, b), rgb(blue, .85), rgb(blue), TILE).quad(R(u0, h - .4, f + .7), R(u1, h - .4, f + .7), R(u1, h + .5, f), R(u0, h + .5, f), G, G, GOLD_K); } } for (const w of WINGS) for (let i = 0; i <= n; i++) { const [x, z] = wingPost(w, i); box(x - .18, 0, z - .18, x + .18, h, z + .18, G, GOLD_K); } }
  return m;
}
