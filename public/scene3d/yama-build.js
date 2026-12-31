// 静山寺 · 夜摩天的宝树、宝门、宝幢、宝珠座、栏楯、山腰的栏道和楼阁（yama-scene.js 用）。形体是设计，依据见 docs/sutra/places/yama.md。
import * as T from '../vendor/three.module.min.js';
import { GATE, PEAK } from '../shared/yama.js';
import { CELLS } from './yama-paint.js';
import { Mould, SEVEN, TAU, rgb, rnd, seedAt, span } from './yama-forms.js';

const [GOLD, SILVER, LAPIS, TEAL, SHELL, RUBY, DIAMOND] = SEVEN, V = (x, y, z) => new T.Vector3(x, y, z);

// ---------- 画册上剪下来的片：枝叶、璎珞、幡 ----------
export class Cards {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; this.s = []; }
  // o 是柄，v 往外长（长度就是片长），u 是宽的一半；droop 尖上往下垂几米；shade 明暗
  add(cell, o, v, u, normal, { droop = 0, shade = 1, rows = 2, flip = false } = {}) {
    const [ci, cj] = CELLS[cell], base = this.p.length / 3, m = .006;
    for (let r = 0; r <= rows; r++) for (const s of [-1, 1]) {
      const t = r / rows, x = o.clone().addScaledVector(v, t).addScaledVector(u, s); x.y -= droop * t * t; this.p.push(x.x, x.y, x.z); this.n.push(normal.x, normal.y, normal.z); this.s.push(shade);
      const a = s < 0 ? m : 1 - m, b = flip ? 1 - t : t; this.u.push((ci + a) / 3, 1 - (cj + 1 - (m + b * (1 - 2 * m))) / 2);
    }
    for (let r = 0; r < rows; r++) { const a = base + r * 2; this.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  done() { const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['shade', this.s, 1]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), n)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}

// ---------- 四种宝树。层层舒展：每一枝托着一团叶，枝和枝之间看得见天 ----------
// 每种：h 高；layers [离地, 伸出, 几枝, 叶团半径]；first 第一枝从多高起；cell 用哪一格枝叶
export const KINDS = {
  great: { h: 30, r: 1.45, first: 9.5, cell: 'broad', leaf: 3, layers: [[15.5, 9.6, 8, 3.5], [20.5, 7.4, 6, 3.2], [25, 4.6, 4, 2.9], [28.4, 0, 1, 2.8]] },
  tier: { h: 22, r: 1.15, first: 6, cell: 'broad', leaf: 2.3, layers: [[9.6, 6.6, 7, 2.5], [13.4, 5.2, 6, 2.2], [16.8, 3.6, 4, 2], [20.3, 0, 1, 2.1]] },
  weep: { h: 15, r: .88, first: 5.6, cell: 'broad', leaf: 2, layers: [[10.6, 4.6, 7, 2], [13.2, 2, 4, 1.9]], strands: [5.4, 26] },
  bloom: { h: 8.4, r: .5, first: 2.6, cell: 'bloom', leaf: 1.35, layers: [[5.1, 2.6, 6, 1.25], [6.9, 1.3, 4, 1.15], [7.9, 0, 1, .95]] },
};
// 一棵树的骨架：干往哪边弯（mid）、每一枝从哪里出来到哪里（limbs）、叶团在哪里（H）。远近、高精度的（way-carve.js）照同一副，换的时候枝和叶接得上
export function bones(key) {
  seedAt(key.length * 97); const k = KINDS[key], tall = k.layers.at(-1)[0], bow = k.r * .5, limbs = [], H = [], mid = (y) => V(Math.sin(y / tall * 4.2) * bow, y, Math.sin(y / tall * 3.1 + 1) * bow - Math.sin(1) * bow);
  k.layers.forEach(([y, reach, count, r], t) => { for (let i = 0; i < count; i++) {
    const a = i / count * TAU + t * .9 + span(-.16, .16), d = reach * span(.84, 1.08), c = V(Math.cos(a) * d, y + span(-.5, .7) * (reach ? 1 : 0), Math.sin(a) * d); H.push([c, r * span(.88, 1.1), a]);
    if (!reach) continue; const from = mid(Math.max(k.first, y - reach * .62 - span(0, .8))), bend = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(span(-.09, .09) * reach), w = k.r * (.36 - t * .05);
    const knee = from.clone().lerp(c, .52).add(bend); knee.y = from.y + (c.y - from.y) * .34; limbs.push({ from, knee, c, w, a, r, t, twigs: [-1, 1].map((s) => { const e = c.clone().add(V(Math.cos(a + s * 1.15), .12, Math.sin(a + s * 1.15)).multiplyScalar(r * .72)); return [knee, knee.clone().lerp(e, .55).setY(knee.y + (e.y - knee.y) * .4), e]; }) });
  } });
  return { k, tall, mid, limbs, H };
}
export function gemTree(key, lod) { // lod 2 近、1 手机近、0 远
  const { k, tall, mid, limbs, H } = bones(key), wood = new Mould(), crown = new Cards(), n = [6, 7, 11][lod];
  const line = lod ? [-.6, .5, k.first * .35, k.first * .8, (k.first + tall) / 2, tall - .3] : [-.6, k.first * .6, tall - .3]; wood.tube(line.map(mid), line.map((y) => k.r * (y < 0 ? 1.15 : y < 1 ? 1 : .84 - .74 * y / tall)), 0xffffff, n, .3);
  if (lod > 1) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3, q = (d, y, e = 0) => V(Math.cos(a + e) * k.r * d, y, Math.sin(a + e) * k.r * d); wood.tube([q(.55, k.r * 1.9), q(.8, k.r * .7), q(1, -.1, .12)], [k.r * .2, k.r * .22, k.r * .12], 0xffffff, 5, .3); } // 板根；不伸出挡路的圈
  for (const { from, knee, c, w, twigs } of limbs) { wood.tube(lod ? [from, knee, c.clone().setY(c.y - .15)] : [from, c], lod ? [w, w * .68, w * .2] : [w * .8, w * .3], 0xffffff, lod > 1 ? 6 : 3, .3); if (lod > 1) for (const t of twigs) wood.tube(t, [w * .42, w * .26, w * .08], 0xffffff, 4, .3); }
  for (const [c, r] of H) {
    if (!lod) { for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI + c.x, d = V(Math.cos(a), 0, Math.sin(a)), up = V(0, 1, 0), flat = i === 2; const v = flat ? V(-d.z, .3, d.x).normalize() : up, len = flat ? r * 2.5 : r * 1.7, o = c.clone().addScaledVector(v, -len * (flat ? .5 : .42)); crown.add('clump', o, v.clone().multiplyScalar(len), d.clone().multiplyScalar(r * 1.3), V(c.x, 8 + c.y * .2, c.z).normalize(), { rows: 1, shade: .72 + .32 * c.y / k.h }); } continue; }
    const count = lod > 1 ? 21 : 11; for (let i = 0; i < count; i++) { // 叶团：扁的伞，外圈往下垂，里面暗
      const t = (i + .5) / count, a = i * 2.39996 + c.x, q = Math.sqrt(t), out = V(Math.cos(a), 0, Math.sin(a)), o = c.clone().addScaledVector(out, r * q * .62); o.y += r * .36 * (1 - q * q) + span(-.12, .16) * r;
      const v = out.clone().multiplyScalar(.45 + .75 * q).add(V(0, .62 - .75 * q, 0)).normalize().multiplyScalar(k.leaf * span(.85, 1.15) * (lod > 1 ? 1 : 1.35)), u = V(-out.z, span(-.35, .35), out.x).normalize().multiplyScalar(k.leaf * .52 * (lod > 1 ? 1 : 1.35));
      crown.add(k.cell, o, v, u, out.clone().multiplyScalar(.75 * q).add(V(0, .8 - .3 * q, 0)).add(V(c.x, 0, c.z).multiplyScalar(.04)).normalize(), { droop: k.leaf * .42 * q, shade: (.78 + .24 * q) * (.88 + .18 * c.y / k.h) });
    }
    for (let i = 0; i < (lod > 1 ? 5 : 0); i++) { const a = i * 1.257 + c.z, out = V(Math.cos(a), -.25, Math.sin(a)); crown.add(k.cell, c.clone().addScaledVector(out, r * .1).setY(c.y - r * .1), out.clone().multiplyScalar(r * .95), V(-out.z, .2, out.x).multiplyScalar(k.leaf * .5), V(out.x * .4, -.7, out.z * .4).normalize(), { shade: .74, droop: .2 * r }); } // 底下
  }
  if (k.strands) { const [len, cnt] = k.strands, m = [11, 16, cnt][lod]; for (let i = 0; i < m; i++) { const a = i / m * TAU * 2 + rnd() * .3, d = i % 2 ? 5.6 : 4, o = V(Math.cos(a) * d, 10.9 + (i % 2 ? -.3 : 1), Math.sin(a) * d), l = Math.min(o.y - 2.9, len * span(.85, 1.3)); crown.add('willow', o, V(Math.cos(a) * .9, -l, Math.sin(a) * .9), V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(1.5 * (lod ? 1 : 1.5)), V(Math.cos(a) * .8, .5, Math.sin(a) * .8).normalize(), { shade: .95, flip: true, rows: lod ? 2 : 1 }); } }
  if (lod) for (const [c, r, a] of H) { if (c.x === 0 && c.z === 0 || k.strands) continue; // 枝上垂下来的璎珞和宝铃（「樹種種枝，具足寶鈴」）
    const l = Math.min(3.2, k.h * .13), o = V(c.x + Math.cos(a) * r * .5, c.y - r * .1, c.z + Math.sin(a) * r * .5), e = a + .6; if (o.y - l > 2.6) crown.add('jewels', o, V(0, -l, 0), V(-Math.sin(e), 0, Math.cos(e)).multiplyScalar(l * .5), V(Math.cos(e), .3, Math.sin(e)).normalize(), { shade: 1, flip: true, rows: 1 }); }
  return { wood: wood.done(), crown: crown.done() };
}
export function flowerBed() { // 贴地的花丛，不过膝
  const m = new Cards(); seedAt(3); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, o = V(Math.cos(a) * .04, -.08, Math.sin(a) * .04); m.add('bloom', o, V(Math.cos(a) * .6, .27, Math.sin(a) * .6), V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(.36), V(Math.cos(a) * .4, .9, Math.sin(a) * .4).normalize(), { rows: 1 }); }
  for (const a of [.4, 1.97]) m.add('bloom', V(0, -.06, 0), V(0, .46, 0), V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(.3), V(0, 1, .2).normalize(), { rows: 1 }); return m.done();
}

// ---------- 主线上的东西 ----------
const lotusFoot = (m, x, z, r, y = 0) => { m.lathe(x, y, z, [[r, -.6], [r, .16, LAPIS], [r * 1.02, .22, GOLD], [r * .86, .3, GOLD], [r * .8, .5, SHELL], [r * .7, .56, GOLD]], 20, 1); m.petals(x, y + .3, z, r * .5, r * .98, .42, 12, RUBY, 0xe9b9a8, .4).petals(x, y + .52, z, r * .4, r * .82, .5, 12, SHELL, 0xfff2dc, .4, .5); };
const jewelTop = (m, x, y, z, s) => m.lathe(x, y, z, [[.12 * s, 0], [.5 * s, .1 * s, GOLD], [.34 * s, .24 * s, GOLD], [.55 * s, .62 * s, DIAMOND, 1.15], [.42 * s, 1.1 * s, DIAMOND, 1.3], [.001, 1.9 * s, DIAMOND, 1.5]], 12, .5);
export function gate(low) { // 圆拱的宝门：两根七宝柱，拱上一圈宝石，正中莲花托珠
  const m = new Mould(), R = GATE.half, y0 = 6.6, n = low ? 14 : 24;
  for (const s of [-1, 1]) { const x = s * R; lotusFoot(m, x, 0, 1.12); m.lathe(x, .6, 0, [[.6, 0], [.62, .5, GOLD], [.52, .62, LAPIS], [.5, 2.1, LAPIS], [.6, 2.2, GOLD], [.6, 2.4, GOLD], [.48, 2.5, TEAL], [.46, 4.2, TEAL], [.56, 4.3, GOLD], [.5, 4.5, GOLD], [.86, 5.2, GOLD], [.98, 5.6, GOLD], [.98, 6, LAPIS], [.7, 6.05, GOLD]], low ? 12 : 18, 1); m.petals(x, 5.05, 0, .45, 1.15, .75, 12, SHELL, 0xfff2dc, .4); jewelTop(m, s * (R + .95), y0 + .1, 0, .7); m.box(Math.min(x, x + s * 1.5), y0 - .3, -.5, Math.max(x, x + s * 1.5), y0, .5, GOLD); }
  const P = (a, r, z) => [Math.cos(a) * r, y0 + Math.sin(a) * r, z]; const bands = [[R - .72, R - .5, GOLD, .5], [R - .5, R + .26, 0x1d56a4, .4], [R + .26, R + .5, GOLD, .5], [R + .5, R + .86, TEAL, .34], [R + .86, R + 1, GOLD, .4]];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI, b = (i + 1) / n * Math.PI; for (const [r0, r1, hex, z] of bands) { const c = rgb(hex), e = rgb(hex, .7), s = hex === GOLD ? 1 : .5; m.quad(P(a, r0, z), P(a, r1, z), P(b, r1, z), P(b, r0, z), c, c, s); m.quad(P(a, r1, -z), P(a, r0, -z), P(b, r0, -z), P(b, r1, -z), c, c, s); m.quad(P(b, r1, z), P(a, r1, z), P(a, r1, -z), P(b, r1, -z), e, e, s); m.quad(P(a, r0, z), P(b, r0, z), P(b, r0, -z), P(a, r0, -z), e, e, s); } }
  for (let i = 0; i < 15; i++) { const a = (i + .5) / 15 * Math.PI, [x, y] = P(a, R - .12, 0), hex = i % 2 ? SHELL : [RUBY, 0xe8b850, 0x2f9c88][(i / 2 | 0) % 3], r = i % 2 ? .16 : .27; for (const s of [-1, 1]) for (let j = 0; j < 8; j++) { const q = (t) => [x + Math.cos(t / 8 * TAU) * r, y + Math.sin(t / 8 * TAU) * r, s * .4], t = s > 0 ? [j, j + 1] : [j + 1, j]; m.tri(q(t[0]), q(t[1]), [x, y, s * (.4 + r * .6)], rgb(hex, .8), rgb(hex, .8), rgb(hex, 1.1), .5); } }
  for (let i = 0; i < 13; i++) { const a = (i + .5) / 13 * Math.PI, w = .1, q = (d, r, z) => P(a + d, R + 1 + r, z), c = rgb(SHELL), e = rgb(0xe6b2a0); if (Math.abs(a - Math.PI / 2) < .15) continue; for (const s of [-1, 1]) { m.tri(q(-w, 0, s * .2), q(w, 0, s * .2), q(0, .72, 0), e, e, c, .4); } } // 拱外一圈莲瓣
  const top = y0 + R + 1; m.lathe(0, top - .2, 0, [[1.3, 0], [1.3, .3, GOLD], [.8, .4, GOLD]], 18, 1).petals(0, top, 0, .4, 1.7, .9, 14, RUBY, 0xeab8a6, .4).petals(0, top + .15, 0, .3, 1.15, 1.1, 10, SHELL, 0xfff2dc, .4, .5); jewelTop(m, 0, top + .5, 0, 1.25);
  return m.done({ ground: 0, refine: 0, shade: .5 });
}
export function gateNet() { const m = new Cards(), R = GATE.half - .7; for (let i = 0; i < 9; i++) { const x = (i - 4) / 4 * (R - .5), y = 6.6 + Math.sqrt(Math.max(.1, R * R - x * x)), l = 2 + .7 * Math.abs(i - 4) / 4 + (i % 2) * .4; m.add('jewels', V(x, y, 0), V(0, -Math.min(l, y - 4.6), 0), V(.62, 0, 0), V(0, .3, 1).normalize(), { flip: true, rows: 1 }); } return m.done(); }
export function mast(low) { // 宝幢：莲花座，三重圆盖，顶上宝珠
  const m = new Mould(), n = low ? 9 : 14; lotusFoot(m, 0, 0, .88); m.lathe(0, .5, 0, [[.3, 0], [.3, .3, GOLD], [.21, .4, LAPIS], [.21, 1.5, LAPIS], [.3, 1.6, GOLD], [.3, 1.75, GOLD], [.2, 1.85, SHELL], [.2, 2.9, SHELL], [.3, 3, GOLD], [.3, 3.12, GOLD], [.17, 3.2, GOLD], [.17, 11.2, GOLD]], 8, 1);
  for (const [y, r, a, b] of [[5.2, 1.6, TEAL, LAPIS], [7.6, 1.32, 0xa63f40, TEAL], [9.6, 1.02, LAPIS, SHELL]]) { m.lathe(0, y, 0, [[r * .96, -.5], [r, -.5, GOLD], [r, -.36, GOLD], [r * .97, -.34, a], [r * .97, .1, a], [r * 1.08, .16, GOLD], [r * 1.08, .3, GOLD], [r * .74, .56, b], [r * .34, .86, b], [.2, 1, GOLD]], n, 1); m.petals(0, y + .2, 0, r * .7, r * 1.25, .26, 14, GOLD, 0xf4d48a, .9); }
  jewelTop(m, 0, 11.5, 0, 1); return m.done({ refine: 0, shade: .45 });
}
export function mastCloth() { const m = new Cards(); for (const [y, r, l, n] of [[4.7, 1.5, 1.9, 6], [7.1, 1.22, 1.6, 6], [9.1, .94, 1.3, 5]]) for (let i = 0; i < n; i++) { const a = i / n * TAU + .3, o = V(Math.cos(a), 0, Math.sin(a)); m.add(i % 2 ? 'jewels' : 'banner', o.clone().multiplyScalar(r).setY(y), V(0, -l, 0), V(-o.z, 0, o.x).multiplyScalar(l * .5), V(o.x, .25, o.z).normalize(), { flip: true, rows: 1 }); } return m.done(); }
export function stand() { // 莲花座上的宝珠
  const m = new Mould(); lotusFoot(m, 0, 0, 1.15); m.lathe(0, .5, 0, [[.7, 0], [.5, .3, GOLD], [.34, .7, LAPIS], [.34, 1.1, LAPIS], [.5, 1.2, GOLD], [.9, 1.5, GOLD], [.9, 1.62, GOLD], [.5, 1.66, SHELL]], 16, 1); m.petals(0, 1.95, 0, .4, 1.2, .5, 14, RUBY, 0xeab8a6, .4).petals(0, 2.05, 0, .3, .95, .7, 12, SHELL, 0xfff2dc, .4, .5);
  m.lathe(0, 2.3, 0, [[.001, 0], [.4, .16, 0xffdf9c, 1.12], [.56, .5, 0xffdf9c, 1.2], [.44, .88, 0xffe9bc, 1.3], [.16, 1.2, 0xfff2d4, 1.4], [.001, 1.5, 0xfff8e8, 1.5]], 16, .5); return m.done({ ground: 0, refine: 0, shade: .4 });
}
export const RAIL = 4; // 栏楯一段几米
export function rail() { // 七宝栏楯：柱头是莲苞，两道横木，中间圆花
  const m = new Mould(), h = RAIL / 2; m.lathe(-h, 0, 0, [[.26, -.9], [.26, .12, GOLD], [.17, .2, LAPIS], [.16, .95, LAPIS], [.25, 1.02, GOLD], [.2, 1.12, GOLD], [.24, 1.3, SHELL], [.001, 1.62, 0xe6b2a0]], 8, 1);
  for (const [y0, y1, d, hex] of [[-.3, .12, .16, SHELL], [.2, .3, .07, GOLD], [.86, 1, .1, GOLD]]) m.box(-h, y0, -d, h, y1, d, hex, hex === GOLD ? 1 : .5);
  for (let i = 0; i < 4; i++) { const x = -h + (i + .5) * RAIL / 4, r = .27; for (let j = 0; j < 8; j++) { const a = j / 8 * TAU, b = (j + 1) / 8 * TAU, P = (t, q) => [x + Math.cos(t) * q, .58 + Math.sin(t) * q, 0], c = rgb(GOLD), e = rgb(i % 2 ? TEAL : 0xa63f40); m.quad(P(a, r * .72), P(b, r * .72), P(b, r), P(a, r), c, c, 1); m.tri([x, .58, 0], P(a, r * .5), P(b, r * .5), e, e, e, .5); } }
  return m.done({ refine: 0, shade: .3 });
}
export function kiosk() { // 山腰、山顶的楼阁：圆的，六柱，两重圆顶
  const m = new Mould(); m.lathe(0, 0, 0, [[3.3, -3.4], [3.5, -.3, SHELL], [3.6, 0, GOLD], [3.6, .2, GOLD], [0, .22, SHELL]], 18, 1); m.lathe(0, .2, 0, [[1.7, 0], [1.7, 3.3, 0xffdca0, 1.12]], 12, .4);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; m.lathe(Math.cos(a) * 2.8, .2, Math.sin(a) * 2.8, [[.24, 0], [.2, .3, GOLD], [.18, 2.9, i % 2 ? LAPIS : 0xa63f40], [.34, 3.3, GOLD]], 6, 1); }
  const roof = (y, r, hex, h) => m.lathe(0, y, 0, [[r * .8, -.1], [r * 1.28, -.12, GOLD], [r * 1.3, .12, GOLD], [r * 1.05, .34, hex], [r * .98, h * .5, hex, 1.05], [r * .66, h * .86, hex, 1.1], [r * .3, h, GOLD]], 18, .7);
  roof(3.5, 3.2, 0x1f6fae, 1.9); m.lathe(0, 5.2, 0, [[1.7, 0], [1.7, 1.5, 0xffe2ac, 1.1]], 14, .4); roof(6.8, 1.9, TEAL, 1.7); jewelTop(m, 0, 8.3, 0, .9); return m.done({ refine: 0, shade: .5 });
}
// 山腰的栏道：从池边绕着山往上；沿路量山面有多远，路就贴着山走。回传几何和放楼阁的地方（都以山脚中心为准）
export function gallery(mountain, low) {
  const m = new Mould(), ray = new T.Raycaster(), n = low ? 56 : 84, turn = 1.35, a0 = -.35, R = [], homes = []; ray.far = 60; mountain.updateMatrixWorld(true);
  for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + t * turn * TAU, y = 5 + 27 * t, o = V(PEAK.x + Math.cos(a) * 45, mountain.position.y + y, PEAK.z + Math.sin(a) * 45); ray.set(o, V(-Math.cos(a), 0, -Math.sin(a))); const hit = ray.intersectObject(mountain, false)[0]; R.push(hit ? 45 - hit.distance : 6); }
  const wide = R.map((_, i) => Math.max(...R.slice(Math.max(0, i - 3), i + 4))), soft = wide.map((_, i) => { const q = wide.slice(Math.max(0, i - 4), i + 5); return q.reduce((a, b) => a + b, 0) / q.length; });
  const at = (i, d, h) => { const t = i / n, a = a0 + t * turn * TAU, r = Math.max(soft[i], R[i] - .4) + d; return [Math.cos(a) * r, 5 + 27 * t + h, Math.sin(a) * r]; };
  const g = rgb(GOLD), w = rgb(SHELL), s = rgb(LAPIS), e = rgb(GOLD, .6);
  for (let i = 0; i < n; i++) {
    for (const [d0, h0, d1, h1, c, k] of [[-2.6, 0, 1.5, 0, w, .5], [1.5, 0, 1.5, -.5, g, 1], [1.5, -.5, -1.6, -1.3, e, .5], [1.3, .92, 1.5, .92, g, 1], [1.5, .92, 1.5, .76, g, 1], [1.3, .76, 1.3, .92, g, 1], [1.4, .12, 1.4, .34, s, .5]]) m.quad(at(i, d0, h0), at(i + 1, d0, h0), at(i + 1, d1, h1), at(i, d1, h1), c, c, k);
    const [x, y, z] = at(i, 1.4, 0); m.lathe(x, y, z, [[.13, 0], [.11, .95, i % 2 ? LAPIS : RUBY], [.2, 1.02, GOLD], [.001, 1.42, GOLD]], 5, 1);
    if (i % 4 === 0) { const a = at(i, 1.3, -.5), b = at(i, -1.4, -3.4); m.tube([V(...a), V((a[0] + b[0]) / 2, a[1] - 1.1, (a[2] + b[2]) / 2), V(...b)], [.16, .2, .16], GOLD, 5, 1); } // 斜撑
  }
  for (const t of [.1, .36, .62, .97]) { const i = Math.round(t * n), a = a0 + i / n * turn * TAU, p = at(i, 1.6, .1); homes.push([...p, -a, .82]); }
  return { geometry: m.done(), homes };
}
