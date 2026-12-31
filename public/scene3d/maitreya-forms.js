// 静山寺 · 弥勒楼阁的建筑（maitreya-scene.js 用）：门外的楼阁、小阁、园子；门里近处的三种楼阁、中圈的粗样、座、宝网、宝镜、栏楯。都在程序里拼，不下载。
// 经只列名字（T279 卷七十九：「宮殿、門闥、窓牖、階陛、欄楯、道路，皆七寶成」「寶網」「寶鏡」「寶鐸」「瓔珞」）；样子参照宋画里十字脊、重檐、平坐的楼阁和敦煌弥勒经变，是设计。尺寸从 shared/maitreya.js 读。
import * as T from '../vendor/three.module.min.js';
import { YARD, TOWER, WING, DOOR, AVENUE, PLAZA, SEAT, SIDE, FOOT } from '../shared/maitreya.js';
import { Form } from './tushita-forms.js';
import { TAU, rgb, seedAt, rnd, span } from './yama-forms.js';

// kind（顶点的 shine）：0 宝石和漆、1 金、2 透光的窗、3 瓦、4 自己发光、5 刻花的版、6 叶
export const GEM = 0, GOLD = 1, PANE = 2, TILE = 3, LAMP = 4, CARVE = 5, LEAF = 6;
const IN = { gold: 0xe6a24a, post: 0xb8433f, wall: 0xf0dccf, deep: 0x7a4a94, rail: 0xeccdb8, tile: 0xffffff, pane: 0xffd79a, pearl: 0xfff0d2, base: 0xd9b6c4, foot: 0x5f3c86 };
export const OUT = { gold: 0xd99f3e, post: 0xb23a28, wall: 0xf3e8d2, deep: 0x1f6b5c, rail: 0xb23a28, tile: 0x2f8a72, pane: 0xf7d79a, pearl: 0xfff0d2, base: 0xe9dcc4, foot: 0xc8b796 };
export class Kit extends Form {}
let C = IN, Q = 1; // Q：0 是远一点看的粗样，柱子、栏楯、斗拱都省
export const coarse = (make) => { const was = Q; Q = 0; try { return make(); } finally { Q = was; } };
const dyed = (set, make) => { const was = C; C = set; try { return make(); } finally { C = was; } };
const { PI, sin, cos, tan, abs, min, max, hypot } = Math, V = (x, y, z) => new T.Vector3(x, y, z);

// 一面，朝 dir 那边；lo、hi 是前两点、后两点的颜色
function face(m, a, b, c, d, lo, hi, s, dir) {
  const u = b.map((v, i) => v - a[i]), w = d.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], ok = n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] >= 0;
  if (ok) { m.tri(a, b, c, lo, lo, hi, s); m.tri(a, c, d, lo, hi, hi, s); } else { m.tri(a, c, b, lo, hi, lo, s); m.tri(a, d, c, lo, hi, hi, s); }
}
const around = (m, n, part, o = {}) => { for (let i = 0; i < n; i++) m.join(part, { ...o, turn: (i + (o.phase || 0)) * TAU / n }); return m; };
const curve = (t) => .48 * t + .52 * t * t; // 凹下去的屋面

// ---------- 屋顶一层：n 面，檐口的边心距 r，往上收到 r1 ----------
export function brim(m, n, r, y, rise, r1, { lift = .6, inner = r * .74, nu = 6, nv = 4, tile = C.tile, ridges = true } = {}) {
  const k = tan(PI / n), side = new Form(m.fin), hi = rgb(tile), lo = rgb(tile, .78), g = rgb(C.gold), P = (u, t, dy = 0) => { const a = r + (r1 - r) * t, c = 1 + .05 * abs(u) ** 6 * (1 - t) ** 2; return [u * a * k * c, y + dy + rise * curve(t) + lift * abs(u) ** 3 * (1 - t) ** 2, a * c]; }, th = min(.24, .08 + r * .016);
  const at = Array.from({ length: nu + 1 }, (_, i) => { const v = i / nu * 2 - 1; return Math.sign(v) * abs(v) ** .8; });
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) { const a = lo.map((v, q) => v + (hi[q] - v) * j / nv), b = lo.map((v, q) => v + (hi[q] - v) * (j + 1) / nv); face(side, P(at[i], j / nv), P(at[i + 1], j / nv), P(at[i + 1], (j + 1) / nv), P(at[i], (j + 1) / nv), a, b, TILE, [0, 1, 1]); }
    face(side, P(at[i], 0, -th), P(at[i + 1], 0, -th), P(at[i + 1], 0), P(at[i], 0), g, g, GOLD, [0, 0, 1]);
    const w = (u) => [u * inner * k, y - .05, inner]; face(side, w(at[i]), w(at[i + 1]), P(at[i + 1], 0, -th), P(at[i], 0, -th), rgb(C.post, .55), rgb(C.gold, .75), CARVE, [0, -1, .1]);
  }
  around(m, n, side);
  if (ridges) { // 戗脊：翘出去一点，末端一颗珠
    const e = new Form(m.fin), pts = [], q = nv + 1; for (let i = 0; i <= q; i++) { const p = P(1, i / q); pts.push(V(p[0], p[1] + th * .55, p[2])); } const d = pts[0].clone().sub(pts[1]).setY(0).normalize(); pts.unshift(pts[0].clone().addScaledVector(d, th * 3).add(V(0, th * 2.6, 0)));
    e.tube(pts, pts.map((_, i) => th * (i ? .62 : .3)), C.gold, Q ? 4 : 3, GOLD); if (Q) e.bead(pts[1].x * .97, pts[1].y - th * 4.6, pts[1].z * .97, th * 1.1, C.gold, GOLD, 1, 5); around(m, n, e);
  }
  return m;
}
// 抱厦的山面顶：脊朝 +z，两坡，前面是刻花的山花
export function gable(m, w, z0, z1, y, rise, { lift = .5, turn = 0, tile = C.tile, x = 0, z = 0 } = {}) {
  const f = new Form(m.fin), nu = Q ? 4 : 2, nv = Q ? 5 : 3, hi = rgb(tile), lo = rgb(tile, .78), g = rgb(C.gold), P = (s, v, u, dy = 0) => [s * w * v, y + dy + rise * curve(1 - v) + lift * v ** 3 * u ** 4, z0 + (z1 - z0) * u], th = min(.24, .08 + w * .02);
  for (const s of [-1, 1]) {
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = j / nv, b = (j + 1) / nv, p = i / nu, q = (i + 1) / nu; face(f, P(s, b, p), P(s, b, q), P(s, a, q), P(s, a, p), lo, hi, TILE, [s, 1, 0]); }
    for (let i = 0; i < nu; i++) { const p = i / nu, q = (i + 1) / nu; face(f, P(s, 1, p, -th), P(s, 1, q, -th), P(s, 1, q), P(s, 1, p), g, g, GOLD, [s, 0, 0]); face(f, P(s, .74, p, -.05), P(s, .74, q, -.05), P(s, 1, q, -th), P(s, 1, p, -th), rgb(C.post, .55), rgb(C.gold, .75), CARVE, [0, -1, 0]); }
    const pts = Array.from({ length: nv + 1 }, (_, j) => { const p = P(s, 1 - j / nv, 1); return V(p[0], p[1] - th * .3, p[2] + .02); }); f.tube(pts, pts.map((_, i) => th * (i ? .8 : .5)), C.gold, 4, GOLD); // 搏风
  }
  const lz = z1 - min(.5, w * .12), c0 = rgb(C.wall), c1 = rgb(C.pane); for (let j = 0; j < nv; j++) { const a = P(-1, 1 - j / nv, 1), b = P(1, 1 - j / nv, 1), c = P(1, 1 - (j + 1) / nv, 1), d = P(-1, 1 - (j + 1) / nv, 1); for (const p of [a, b, c, d]) { p[2] = lz; p[0] *= .94; } face(f, a, b, c, d, c0, c1, CARVE, [0, 0, 1]); }
  f.bead(0, y + rise * .36, lz + .04, w * .13, C.pearl, LAMP, 1.05, 8);
  const top = [V(0, y + rise + th * .3, z0), V(0, y + rise + th * .3, z1 - .1), V(0, y + rise + th * 3, z1 + th * 2)]; f.tube(top, [th, th, th * .4], C.gold, 5, GOLD);
  return m.join(f, { x, z, turn });
}
export function finial(m, x, y, z, r) { // 刹：覆莲、相轮、宝珠
  if (!Q) return m.lathe(x, y, z, [[r, 0, C.gold], [r * .4, r, C.gold], [r * .5, r * 2.2, C.gold], [r * .2, r * 3.8, C.gold]], 5, GOLD).bead(x, y + r * 4.35, z, r * .52, C.pearl, LAMP, 1.15, 5);
  m.lathe(x, y, z, [[r, 0, C.gold], [r * 1.1, r * .35, C.gold], [r * .42, r * .8, C.gold], [r * .3, r * 1.2, C.gold]], 8, GOLD);
  for (let i = 0; i < 4; i++) { const q = r * (.72 - i * .13), h = r * (1.2 + i * .62); m.lathe(x, y + h, z, [[r * .16, 0, C.gold], [q, r * .16, C.gold], [q, r * .3, C.gold], [r * .14, r * .62, C.gold]], 8, GOLD); }
  return m.bead(x, y + r * 4.35, z, r * .52, C.pearl, LAMP, 1.15, 8);
}
// ---------- 一层楼身：n 面，每面 bays 间。open 不做窗；gap 空着中间一间（门） ----------
export function storey(m, n, r, y, h, { bays = 1, open = false, post = .16, brackets = true, gap = -1, wall = C.wall, rich = true } = {}) {
  if (!Q) { brackets = rich = false; if (!open) bays = 1; }
  const k = tan(PI / n), half = r * k, make = (hole) => {
    const f = new Form(m.fin), bay = 2 * half / bays, beam = h * .1;
    f.box(-half, y + h - beam * 2.1, r - post * .7, half, y + h - beam * 1.1, r + post * .7, C.deep, CARVE); f.box(-half - post, y + h - beam, r - post, half + post, y + h, r + post * 1.1, C.gold, GOLD);
    if (!hole || bays > 1) for (const s of hole ? [-1, 1] : [0]) { const a = hole ? (s < 0 ? -half : bay / 2 + post) : -half, b = hole ? (s < 0 ? -bay / 2 - post : half) : half; if (!open) f.block(a, y, b, y + h * .1, r + post * .5, C.deep, CARVE, r - post); }
    if (!open) for (const s of hole ? [-1, 1] : [0]) { const a = hole ? (s < 0 ? -half : bay / 2) : -half, b = hole ? (s < 0 ? -bay / 2 : half) : half; if (b - a > .1) face(f, [a, y, r - .07], [b, y, r - .07], [b, y + h, r - .07], [a, y + h, r - .07], rgb(C.deep, .8), rgb(C.deep, .8), GEM, [0, 0, 1]); } // 窗后面的板
    for (let i = 0; i < bays; i++) {
      const c = -half + (i + .5) * bay; if (i) f.lathe(-half + i * bay, y, r, [[post * 1.5, 0, C.gold], [post * 1.1, h * .05, C.gold], [post, h * .06, C.post], [post * .92, h * .9, C.post]], 8, GEM);
      if (hole && i === (bays - 1) / 2) continue;
      if (!open) { const w = bay / 2 - post * 1.1, y0 = y + h * .1, y1 = y + h - beam * 2.1, ys = y0 + (y1 - y0) * .3;
        f.block(c - w, y0, c + w, ys, r + .01, wall, CARVE, r - .1); const q = bay > 2.2 ? 3 : Q ? 2 : 1, ww = 2 * w / q; for (let j = 0; j < q; j++) { const a = c - w + j * ww + .05, b = a + ww - .1, xm = (a + b) / 2, hh = min(ww * .7, (y1 - ys) * .4); f.plate([[a, ys + .04], [b, ys + .04], [b, y1 - hh], [xm + (b - xm) * .55, y1 - hh * .32], [xm, y1 - .05], [xm - (b - xm) * .55, y1 - hh * .32], [a, y1 - hh]], r + .03, C.pane, PANE, 1, 1.12); if (rich) f.frame([[a, ys + .04], [a, y1 - hh], [xm - (b - xm) * .55, y1 - hh * .32], [xm, y1 - .05], [xm + (b - xm) * .55, y1 - hh * .32], [b, y1 - hh], [b, ys + .04]].reverse(), [[a - .05, ys], [a - .05, y1], [xm - (b - xm) * .5, y1], [xm, y1], [xm + (b - xm) * .5, y1], [b + .05, y1], [b + .05, ys]].reverse(), r - .05, r + .09, C.gold, GOLD); }
      } else { const hh = bay * .26; f.frame([[c - bay / 2 + post, y + h - beam * 2.2 - hh], [c - bay * .22, y + h - beam * 2.2 - hh * .4], [c, y + h - beam * 2.2 - hh * .12], [c + bay * .22, y + h - beam * 2.2 - hh * .4], [c + bay / 2 - post, y + h - beam * 2.2 - hh]].reverse(), [[c - bay / 2 + post, y + h - beam * 2], [c - bay * .22, y + h - beam * 2], [c, y + h - beam * 2], [c + bay * .22, y + h - beam * 2], [c + bay / 2 - post, y + h - beam * 2]].reverse(), r - .05, r + .06, C.gold, GOLD); }
    }
    if (brackets) { const q = max(2, Math.round(2 * half / 1.5)); for (let i = 0; i <= q; i++) { const x = (-half + 2 * half * i / q) * .97, e = min(.3, half / q * .3); for (let j = 0; j < 3; j++) f.step(x - e * (.5 + j * .5), y + h + j * e * .75, x + e * (.5 + j * .5), y + h + (j + .85) * e * .75, r + post + j * e * 1.15, j % 2 ? C.gold : C.deep, j % 2 ? GOLD : GEM, r - post); } }
    return f;
  };
  const whole = make(false), holed = gap >= 0 ? make(true) : null; for (let i = 0; i < n; i++) m.join(i === gap ? holed : whole, { turn: i * TAU / n });
  const R = r / cos(PI / n); for (let i = 0; i < n; i++) { const a = (i + .5) * TAU / n; if (!Q) m.lathe(sin(a) * R, y, cos(a) * R, [[post * 1.4, 0, C.post], [post * 1.1, h, C.post]], 5, GEM); else m.lathe(sin(a) * R, y, cos(a) * R, [[post * 1.7, 0, C.gold], [post * 1.25, h * .05, C.gold], [post * 1.15, h * .06, C.post], [post, h * .9, C.post], [post * 1.3, h * .92, C.gold], [post * 1.3, h, C.gold]], 8, GEM); }
  return m;
}
// 平坐和欄楯；gap：第几面空出来（上下的地方）
export function deck(m, n, r, y, th = .3, { rail = .62, gap = [], skirt = .8 } = {}) {
  const k = tan(PI / n), f = new Form(m.fin), top = rgb(C.rail), x = r * k, g = rgb(C.gold); face(f, [-x, y, r], [x, y, r], [0, y, 0], [0, y, 0], top, top, GEM, [0, 1, 0]); face(f, [-x, y - th, r], [x, y - th, r], [x, y, r], [-x, y, r], g, g, GOLD, [0, 0, 1]); const q = r - skirt, w = q * k; face(f, [-w, y - th - skirt * .7, q], [w, y - th - skirt * .7, q], [x, y - th, r], [-x, y - th, r], rgb(C.foot), rgb(C.base), CARVE, [0, -1, 1]);
  around(m, n, f); if (!rail) return m;
  if (!Q) { const e = new Form(m.fin); e.block(-x * .985, y + rail * .1, x * .985, y + rail, r - .1, C.rail, GEM, r - .16); return around(m, n, e); }
  const e = new Form(m.fin), z = r - .12, c = max(2, Math.round(2 * x / 1.1)); for (const [a, b] of [[.92, 1.02], [.5, .56], [.08, .14]]) e.box(-x * .985, y + rail * a, z - .035, x * .985, y + rail * b, z + .035, a > .9 ? C.gold : C.rail, a > .9 ? GOLD : GEM); for (let i = 0; i <= c; i++) { const u = (-x + 2 * x * i / c) * .985; e.box(u - .045, y, z - .045, u + .045, y + rail * (i === 0 || i === c ? 1.25 : 1), z + .045, i === 0 || i === c ? C.gold : C.post, i === 0 || i === c ? GOLD : GEM); }
  for (let i = 0; i < n; i++) if (!gap.includes(i)) m.join(e, { turn: i * TAU / n }); return m;
}
// 台：下收上放的须弥座，浮着的底下再接一朵倒垂的莲
export const plinth = (m, r, h, n = 24) => m.lathe(0, -h, 0, [[r * 1.02, 0, C.foot], [r * 1.02, h * .22, C.foot], [r * .9, h * .34, C.base], [r * .9, h * .66, C.base], [r, h * .78, C.gold], [r, h, C.gold]], n, CARVE);
function pendant(m, r, h) { for (const [k, t, d] of [[1, 0, 1], [.72, .5, .8], [.42, 0, .55]]) m.bloom(9, { r0: r * k * .97, r1: r * k * .22, y0: -h * (1.05 - k), y1: -h * (1.05 - k) - h * d * .62, w: r * k * .37, cup: .1, out: r * k * .3, tip: .7, lo: C.base, hi: C.deep, s: GEM, nu: 2, nv: 3 }, t); return m.bead(0, -h * 1.12, 0, r * .1, C.pearl, LAMP, 1.1, 8); }

// ---------- 中圈、楼阁里面的小楼阁：n 面三层的粗样，底在 y = 0，高约 1（一格一格乘大小） ----------
export function tiny(fin, n = 6, tiers = 3, fine = false) {
  const m = new Form(fin); let r = .30, y = .05; m.lathe(0, 0, 0, [[r * 1.25, 0, C.foot], [r * 1.25, .05, C.gold], [r * .4, .051, C.base]], n, GOLD); const h0 = .64 / tiers;
  for (let i = 0; i < tiers; i++) {
    const h = h0 * (i ? .5 : .62), last = i === tiers - 1, up = last ? .02 : r * .8, rise = last ? h0 * .95 : h0 * .42;
    const s = new Form(fin), k = tan(PI / n), c = rgb(C.pane), d = rgb(C.pane, .8), p = rgb(C.post), w = r * k; face(s, [-w, y, r], [w, y, r], [w, y + h, r], [-w, y + h, r], d, c, PANE, [0, 0, 1]); if (fine) { s.box(-w, y + h * .82, r - .01, w, y + h, r + .012, C.gold, GOLD); s.box(-w - .008, y, r - .012, -w + .01, y + h, r + .012, C.post, GEM); } else if (Q) { face(s, [w * .86, y, r + .004], [w, y, r + .004], [w, y + h, r + .004], [w * .86, y + h, r + .004], p, p, GEM, [0, 0, 1]); }
    const R = r * 1.62, q = r * .8, hi = rgb(C.tile), lo = rgb(C.tile, .75), Y = y + h, L = r * .16; // 檐：两段，角上翘
    face(s, [-R * k * 1.05, Y + L, R * 1.05], [0, Y, R], [0, Y + rise * .3, (R + up) / 2], [-(R + up) / 2 * k, Y + rise * .34, (R + up) / 2], lo, hi, TILE, [0, 1, 1]); face(s, [0, Y, R], [R * k * 1.05, Y + L, R * 1.05], [(R + up) / 2 * k, Y + rise * .34, (R + up) / 2], [0, Y + rise * .3, (R + up) / 2], lo, hi, TILE, [0, 1, 1]);
    face(s, [-(R + up) / 2 * k, Y + rise * .34, (R + up) / 2], [(R + up) / 2 * k, Y + rise * .34, (R + up) / 2], [up * k, Y + rise, up], [-up * k, Y + rise, up], hi, hi, TILE, [0, 1, 1]); const g = rgb(C.gold, .8); if (Q) face(s, [-q * k, Y - .004, q], [q * k, Y - .004, q], [R * k, Y + L * .5, R], [-R * k, Y + L * .5, R], g, g, GOLD, [0, -1, 0]);
    around(m, n, s); y = Y + rise * (last ? 1 : .8); r *= .8;
  }
  return m.lathe(0, y - .01, 0, [[.03, 0, C.gold], [.012, .03, C.gold], [.022, .05, C.pearl], [.018, .08, C.pearl], [.001, .16, C.gold]], 5, LAMP);
}
// ---------- 近处的三种楼阁（样子的台脚半径 FOOT，底在 y = 0）。下层敞着，里面又是楼阁 ----------
export function pavilion(fin, kind, low) {
  const m = new Form(fin), o = { nu: !Q ? 2 : low ? 4 : 6, nv: !Q ? 2 : low ? 3 : 4 }; m.lathe(0, 0, 0, [[FOOT, 0, C.foot], [FOOT, .14, C.gold], [FOOT * .93, .2, C.base], [FOOT * .93, .46, C.base], [FOOT * .98, .52, C.gold], [FOOT * .98, .62, C.gold], [.01, .63, C.rail]], !Q ? 12 : kind === 1 ? 24 : 32, CARVE); const y = .62, rich = !low;
  if (kind === 0) { // 八角三层
    storey(m, 8, 3.5, y, 3.5, { open: true, rich }); brim(m, 8, 5, y + 4.05, 1.25, 3.1, { ...o, inner: 3.6 }); deck(m, 8, 3.7, y + 5.5, .2, { skirt: .7 }); storey(m, 8, 2.8, y + 5.5, 2.5, { rich }); brim(m, 8, 4.2, y + 8.5, 1.05, 2.4, { ...o, inner: 2.9 }); deck(m, 8, 2.9, y + 9.7, .18, { rail: .5, skirt: .5 }); storey(m, 8, 2.1, y + 9.7, 1.9, { rich }); brim(m, 8, 3.4, y + 12, 3, .12, { ...o, inner: 2.2 }); finial(m, 0, y + 14.8, 0, .42);
  } else if (kind === 1) { // 方的，四面出抱厦，十字脊
    storey(m, 4, 3.1, y, 3.6, { open: true, bays: 3, rich, post: .18 }); brim(m, 4, 4.9, y + 4.2, 1.2, 2.9, { ...o, lift: .8, inner: 3.2 }); for (let i = 0; i < 4; i++) gable(m, 1.9, 1.6, 4.75, y + 4.35, 1.75, { turn: i * PI / 2, lift: .3 });
    deck(m, 4, 3.3, y + 6, .2, { skirt: .7 }); storey(m, 4, 2.5, y + 6, 2.7, { bays: 3, rich }); brim(m, 4, 4, y + 9.2, .9, 2.2, { ...o, lift: .7, inner: 2.6 }); for (let i = 0; i < 4; i++) gable(m, 2.5, 0, 3.4, y + 9.7, 2.6, { turn: i * PI / 2, lift: .4 }); finial(m, 0, y + 12.1, 0, .5);
  } else { // 六角，瘦高五层
    storey(m, 6, 2.9, y, 3.2, { open: true, rich }); let r = 2.55, h = y + 3.7, e = 4.4; for (let i = 0; i < 4; i++) { const last = i === 3; brim(m, 6, e, h, last ? 2.8 : .85, last ? .1 : r * .95, { ...o, nv: last ? o.nv : 3, inner: r + .25 }); if (last) { finial(m, 0, h + 2.7, 0, .38); break; } deck(m, 6, r + .55, h + 1, .16, { rail: .45, skirt: .45 }); storey(m, 6, r - .2, h + 1, 1.75, { rich: false }); h += 3.2; r *= .85; e *= .87; }
  }
  m.lathe(0, y, 0, [[1.25, 0, C.gold], [1.05, .16, C.base], [1.05, .3, C.gold], [.01, .31, C.gold]], 12, GOLD); // 里面那座的座
  return m;
}
export const hanging = (fin) => pendant(new Form(fin), FOOT * .98, 3.4); // 浮在空中的楼阁底下的倒垂莲

// ---------- 走得进去的南北两座：只有柱、顶、台沿；里面一座大一点的小楼阁 ----------
export function hall(fin, low) {
  const m = new Form(fin), r = SIDE.r, o = { nu: !Q ? 2 : low ? 4 : 8, nv: !Q ? 2 : low ? 3 : 5 }, n = 8, k = tan(PI / n), a = r * .94 * cos(PI / n);
  storey(m, n, a, 0, 6.2, { open: true, post: .26, rich: !low }); brim(m, n, a * 1.36, 7.1, 1.9, a * .84, { ...o, lift: .9, inner: a * 1.02 }); deck(m, n, a * .95, 9.3, .26, { skirt: 1 }); storey(m, n, a * .74, 9.3, 3.4, { bays: 1, post: .2, rich: !low }); brim(m, n, a * 1.1, 13.3, 1.6, a * .6, { ...o, lift: .8, inner: a * .78 }); storey(m, n, a * .52, 14.8, 2.2, { rich: false }); brim(m, n, a * .84, 17.5, 4.2, .15, { ...o, lift: .7, inner: a * .55 }); finial(m, 0, 21.5, 0, .62);
  const c = new Form(fin), g = rgb(C.gold), d = rgb(C.deep); face(c, [-a * k, 6.2, a], [a * k, 6.2, a], [0, 7.6, 0], [0, 7.6, 0], g, d, CARVE, [0, -1, 0]); around(m, n, c); // 藻井
  m.lathe(0, 0, 0, [[SIDE.core, 0, C.foot], [SIDE.core, .16, C.gold], [SIDE.core * .86, .26, C.base], [SIDE.core * .86, .66, C.base], [SIDE.core * .96, .76, C.gold], [SIDE.core * .96, .9, C.gold], [.01, .91, C.rail]], Q ? 24 : 12, CARVE);
  return m;
}
// ---------- 门：框、楣、柱、扇。朝 +z；inner 是门里那一面 ----------
export function doorway(m, inner) {
  const w = DOOR.half, t = DOOR.top, z = inner ? 0 : .02; m.box(-w - .5, 0, z - .1, -w, t + .5, z + .28, C.gold, GOLD); m.box(w, 0, z - .1, w + .5, t + .5, z + .28, C.gold, GOLD); m.box(-w, t, z - .1, w, t + .5, z + .28, C.gold, GOLD);
  m.block(-w - 1.1, 0, -w - .5, t + 1.5, z + .12, C.deep, CARVE, z - .1); m.block(w + .5, 0, w + 1.1, t + 1.5, z + .12, C.deep, CARVE, z - .1); m.block(-w - .5, t + .5, w + .5, t + 1.5, z + .12, C.deep, CARVE, z - .1); for (const x of [-1.5, 0, 1.5]) m.bead(x, t + 1, z + .16, .24, C.pearl, LAMP, 1, 8);
  m.box(-w - 1.3, t + 1.5, z - .1, w + 1.3, t + 1.8, z + .5, C.gold, GOLD); return m;
}
// 门里那一面：门立在一座小门楼上。只看得到朝里的一面，镜头从后面穿过去不挡
export function gatehouse(m) {
  doorway(m, true); storey(m, 4, 3.6, 7.6, 3, { bays: 3, post: .18 }); const f = new Form(m.fin); for (const s of [-1, 1]) { f.block(s < 0 ? -6 : 3.2, 0, s < 0 ? -3.2 : 6, 6.9, 0, C.wall, CARVE, -.4); for (const x of [3.6, 6]) f.lathe(s * x, 0, .3, [[.5, 0, C.gold], [.34, .4, C.gold], [.3, .42, C.post], [.28, 6.3, C.post], [.4, 6.4, C.gold], [.4, 6.9, C.gold]], 12, GEM); } m.join(f); m.box(-6.5, 6.9, -.3, 6.5, 7.3, .8, C.gold, GOLD); const g = new Form(m.fin); brim(g, 4, 6.4, 11.2, 3.6, .3, { lift: 1, inner: 3.7 }); finial(g, 0, 14.6, 0, .6); m.join(g);
  for (const s of [-1, 1]) gable(m, 2.4, -.5, 2.6, 7.4, 1.9, { x: s * 4.7, lift: .4 }); return m;
}
export function leaf(fin) { // 一扇门：铰链在 x = 0，往 +x；两面都有花
  const m = new Form(fin), w = DOOR.half, h = DOOR.top; m.box(0, .02, -.07, w, h, .07, OUT.post, GEM);
  for (const s of [1, -1]) { const f = new Form(fin); for (const [a, b] of [[.35, 1.5], [1.75, 4.95]]) { f.block(.2, a, w - .2, b, .1, a < 1 ? OUT.deep : OUT.gold, CARVE, 0); f.frame([[.2, b], [.2, a], [w - .2, a], [w - .2, b], [.2, b]], [[.1, b + .1], [.1, a - .1], [w - .1, a - .1], [w - .1, b + .1], [.1, b + .1]], 0, .13, OUT.gold, GOLD); } for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) f.bead(.42 + i * .42, 2 + j * .44, .1, .05, OUT.gold, GOLD, 1.1, 5); m.join(f, s > 0 ? {} : { x: w, turn: PI }); }
  return m;
}
// ---------- 门外：楼阁的正面朝 -x（先朝 +z 拼，场景里转过去） ----------
export const tower = (fin, low) => dyed(OUT, () => {
  const m = new Form(fin), R = TOWER.half, o = { nu: low ? 6 : 10, nv: low ? 4 : 6 }, four = (w, z0, z1, y, rise, l) => { for (let i = 0; i < 4; i++) gable(m, w, z0, z1, y, rise, { turn: i * PI / 2, lift: l }); }, rich = !low;
  storey(m, 4, R, 0, 7.6, { bays: 5, gap: 0, post: .34, rich }); brim(m, 4, R + 3.6, 8.9, 2.5, R - 1.2, { ...o, lift: 1.5, inner: R + .2 });
  const p = new Form(fin); for (const x of [-3.7, 3.7]) p.lathe(x, 0, R + 4.2, [[.62, 0, C.base], [.62, .2, C.base], [.44, .3, C.gold], [.36, .42, C.post], [.34, 6.9, C.post], [.44, 7, C.gold], [.44, 7.4, C.gold]], 14, GEM); p.box(-4.4, 7.3, R - .2, 4.4, 8, R + 4.6, C.deep, CARVE); p.box(-4.7, 8, R - .2, 4.7, 8.35, R + 4.9, C.gold, GOLD); m.join(p); gable(m, 5.9, R - 3, R + 5.9, 8.5, 4.6, { lift: .9 }); // 门前的抱厦
  for (let i = 1; i < 4; i++) gable(m, 5, R - 3, R + 3.9, 9.4, 3.9, { turn: i * PI / 2, lift: .8 });
  deck(m, 4, 9.2, 13, .4, { rail: 1.05, skirt: 1.5 }); storey(m, 4, 7.6, 13, 5.2, { bays: 5, post: .26, rich }); brim(m, 4, 10.6, 19.1, 2, 7, { ...o, lift: 1.3, inner: 7.8 }); four(3.7, 5.6, 10.7, 19.5, 3.1, .6);
  deck(m, 4, 7, 22.6, .36, { rail: 1, skirt: 1.3 }); storey(m, 4, 5.6, 22.6, 4.5, { bays: 3, post: .24, rich }); brim(m, 4, 8.3, 27.9, 1.6, 5.2, { ...o, lift: 1.1, inner: 5.8 });
  deck(m, 8, 5.4, 30.4, .3, { rail: .9, skirt: 1 }); storey(m, 8, 4.2, 30.4, 3.8, { bays: 1, post: .2, rich }); brim(m, 8, 6.5, 34.9, 1.3, 3.8, { ...o, lift: .9, inner: 4.4 }); storey(m, 8, 3.3, 36, 1.8, { rich: false }); brim(m, 8, 5.2, 38.3, 5.2, .25, { ...o, lift: .8, inner: 3.5 }); return finial(m, 0, 43.2, 0, 1.05);
});
export const wing = (fin, low) => dyed(OUT, () => { const m = new Form(fin), o = { nu: low ? 4 : 7, nv: low ? 3 : 4 }, r = WING.r; storey(m, 4, r, 0, 4.8, { bays: 3, post: .24, rich: !low }); brim(m, 4, r + 2.3, 5.7, 1.7, r - .8, { ...o, lift: 1, inner: r + .15 }); deck(m, 4, r - .3, 8, .3, { rail: .9, skirt: 1 }); storey(m, 4, r - 1.5, 8, 3.8, { bays: 3, post: .2, rich: !low }); brim(m, 4, r + .8, 12.5, 1.1, r - 2, { ...o, lift: .9, inner: r - 1.3 }); for (let i = 0; i < 4; i++) gable(m, r - 1.6, 0, r + .4, 13.1, 4, { turn: i * PI / 2, lift: .6 }); return finial(m, 0, 16.9, 0, .8); });
export const bridge = (fin) => dyed(OUT, () => { const m = new Form(fin), L = WING.z - WING.r - TOWER.half + 1, y = 5; m.box(-L / 2, y, -1.5, L / 2, y + .4, 1.5, C.gold, GOLD); for (const s of [-1, 1]) { m.box(-L / 2, y + 1.2, s * 1.4 - .06, L / 2, y + 1.36, s * 1.4 + .06, C.gold, GOLD); for (let i = 0; i <= 6; i++) { const x = -L / 2 + L * i / 6; m.lathe(x, y, s * 1.4, [[.16, 0, C.post], [.14, 3.2, C.post]], 6, GEM); m.box(x - .12, 0, s * 1.2 - .12, x + .12, y, s * 1.2 + .12, C.post, GEM); } } const hi = rgb(C.tile), lo = rgb(C.tile, .78); for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { const P = (t, x) => [x, y + 3.2 + 1.5 * curve(t), s * 2.3 * (1 - t)]; face(m, P(j / 3, -L / 2), P(j / 3, L / 2), P((j + 1) / 3, L / 2), P((j + 1) / 3, -L / 2), lo, hi, TILE, [0, 1, s]); } m.tube([V(-L / 2, y + 4.75, 0), V(L / 2, y + 4.75, 0)], [.16, .16], C.gold, 5, GOLD); return m; });
// 台、踏道、大路的边、栏。台的顶面只铺到楼阁脚下：门里的地要从门洞看进去
export const terrace = (fin) => dyed(OUT, () => {
  const m = new Form(fin), y0 = YARD.y, x0 = YARD.x1, z1 = WING.z + 8, x1 = 24, c = rgb(C.rail === OUT.rail ? 0xf0e4cf : C.base), S = YARD.stair, w = (x, z) => [x, 0, z], up = [0, 1, 0]; for (const [a, b, d, e] of [[x0, -z1, 0, z1], [0, TOWER.half - .4, x1, z1], [0, -z1, x1, -TOWER.half + .4]]) face(m, w(a, b), w(d, b), w(d, e), w(a, e), c, c, GEM, up);
  const f = new Form(fin); for (const s of [-1, 1]) { const a = s < 0 ? -z1 : S, b = s < 0 ? -S : z1; f.block(a, y0, b, -.22, -x0, C.base, CARVE, -x0 - .5); f.box(a - .06, -.22, -x0 - .3, b + .06, .012, -x0 + .1, C.gold, GOLD); } m.join(f, { turn: -PI / 2 }); for (const s of [-1, 1]) { const g = new Form(fin); g.block(-x1, y0, -x0, 0, z1, C.base, CARVE, 0); m.join(g, { turn: s < 0 ? PI : 0, x: 0 }); }
  const n = 8; for (let i = 0; i < n; i++) { const a = YARD.x0 + (x0 - YARD.x0) * i / n, y = y0 * (1 - (i + 1) / n); m.box(a, y - .16, -S, x0 + .02, y, S, 0xf4ead8, GEM); } for (const s of [-1, 1]) { const g = new Form(fin); g.quad([YARD.x0 - .5, y0, 0], [x0, y0, 0], [x0, .5, 0], [YARD.x0 - .5, y0 + .5, 0], rgb(C.base), rgb(C.base), CARVE); for (const t of [0, .5]) m.join(g, { z: s * (S + (s > 0 ? t : .5 - t)) }); m.quad([YARD.x0 - .5, y0 + .5, s * S + (s < 0 ? -.5 : 0)].slice(), [YARD.x0 - .5, y0 + .5, s * S + (s < 0 ? 0 : .5)], [x0, .5, s * S + (s < 0 ? 0 : .5)], [x0, .5, s * S + (s < 0 ? -.5 : 0)], rgb(C.gold), rgb(C.gold), GOLD); }
  return m;
});
export function railing(fin, L, set = IN) { return dyed(set, () => { const m = new Form(fin), h = .95, c = max(1, Math.round(L / 1.6)); for (const [a, b, d] of [[.86, .98, .06], [.5, .56, .04], [.1, .18, .06]]) m.box(-L / 2, a * h, -d, L / 2, b * h, d, a > .8 ? C.gold : C.rail, a > .8 ? GOLD : GEM); for (let i = 0; i <= c; i++) { const x = -L / 2 + L * i / c, e = i === 0 || i === c; m.box(x - .07, 0, -.07, x + .07, h * (e ? 1.12 : 1), .07, C.post, GEM); if (e) m.bead(x, h * 1.24, 0, .11, C.pearl, LAMP, 1, 7); } for (let i = 0; i < c; i++) m.gem(-L / 2 + L * (i + .5) / c, .31 * h, .03, .22, .14, C.gold, GOLD).gem(-L / 2 + L * (i + .5) / c, .71 * h, .03, .16, .1, C.deep, GEM); return m; }); }
export const railRows = () => { // 门里大道、广场、两条支路的栏楯：[x, z, 转向, 长/1.6]
  const out = [], R = PLAZA.r + .35, put = (x0, z0, x1, z1) => { const n = max(1, Math.round(hypot(x1 - x0, z1 - z0) / 4.8)); for (let i = 0; i < n; i++) out.push([x0 + (x1 - x0) * (i + .5) / n, z0 + (z1 - z0) * (i + .5) / n, -Math.atan2(z1 - z0, x1 - x0), hypot(x1 - x0, z1 - z0) / n / 4.8]); }, w = AVENUE.half + .35, l = SIDE.lane + .35, e = SIDE.z - SIDE.r * .92;
  for (const s of [-1, 1]) { put(1.8, s * w, PLAZA.x - Math.sqrt(R * R - w * w), s * w); for (const q of [-1, 1]) put(PLAZA.x + q * l, s * Math.sqrt(R * R - l * l), PLAZA.x + q * l, s * e); }
  const cuts = [[Math.asin(w / R), PI / 2 - Math.asin(l / R)], [PI / 2 + Math.asin(l / R), PI]]; for (const s of [-1, 1]) for (const [a, b] of cuts) { const n = Math.round((b - a) * R / 4.8); for (let i = 0; i < n; i++) { const p = [i, i + 1].map((j) => { const t = PI - (a + (b - a) * j / n); return [PLAZA.x + cos(t) * R, s * sin(t) * R]; }); out.push([(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2, -Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) / 4.8]); } }
  return out; };
// ---------- 空座：三层圆台、莲、师子座样的方座，靠背是一轮空的光环 ----------
export function seat(fin) {
  const m = new Form(fin), r = SEAT.r, y = SEAT.y; m.lathe(0, 0, 0, [[r, 0, C.foot], [r, .12, C.gold], [r * .94, .16, C.base], [r * .94, .34, C.base], [r * .98, .4, C.gold], [r * .8, .41, C.rail], [r * .8, .52, C.gold], [r * .75, .56, C.base], [r * .75, .74, C.base], [r * .79, .8, C.gold], [r * .6, .81, C.rail], [r * .6, .94, C.gold], [r * .56, .98, C.base], [r * .56, 1.06, C.base], [r * .59, y, C.gold], [.01, y + .01, C.rail]], 48, CARVE);
  m.bloom(14, { y, r0: 1.3, r1: 2.25, y0: .02, y1: .5, w: .36, cup: .3, out: .16, lo: 0xe3a0b4, hi: 0xfff2ea, s: GEM, nu: 2, nv: 4 }).bloom(14, { y, r0: 1.1, r1: 1.75, y0: .1, y1: .74, w: .33, cup: .3, out: .16, lo: 0xe8b4bf, hi: 0xffffff, s: GEM, nu: 2, nv: 4 }, .5);
  m.lathe(0, y, 0, [[1.25, .3, C.gold], [1.3, .62, C.gold], [1.12, .7, C.base], [1.12, .92, C.base], [1.28, 1, C.gold], [1.28, 1.12, C.gold], [1.18, 1.16, C.post], [.01, 1.2, C.post]], 32, CARVE); return m;
}
// ---------- 宝网：大道和广场上面一张垂下来的网；结上的珠、挂着的镜。lines 给 ribbons 用 ----------
export function nets(low) {
  const lines = [], beads = [], mirrors = [], half = 11, step = low ? 4 : 2.75, y = (x, z) => 15.2 + 2.6 * (z / half) ** 2 + 1.1 * cos(x / 34 * TAU * 2) + (x > 38 ? (x - 38) * .16 : 0), P = (i, j) => { const x = 5 + i * step / 2, z = (-half + j * step); return [x, y(x, z) - .35 * sin(i * 1.7 + j * 2.3) ** 2, z]; };
  const n = Math.floor(84 / (step / 2)), k = Math.round(2 * half / step); for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { const q = (i % 2) / 2, a = P(i, j + q); if (j + q > k) continue; beads.push([...a, .13 + .06 * ((i * 7 + j * 3) % 5 === 0)]); if (i < n) for (const d of [-.5, .5]) { const e = j + q + d; if (e < 0 || e > k) continue; const b = P(i + 1, e), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .16, (a[2] + b[2]) / 2]; lines.push([a, mid, b]); } }
  for (const [x, z, r] of [[11, 6.6, 1], [20.5, -6.8, 1.15], [30, 6.8, 1.25], [11, -6.6, 1], [20.5, 6.8, 1.15], [30, -6.8, 1.25], [44, 12.5, 1.5], [44, -12.5, 1.5], [57, 19, 1.7], [57, -19, 1.7], [74, 17, 1.7], [74, -17, 1.7]]) { const top = y(x, min(half, abs(z))), h = 5 + r * 1.6; mirrors.push([x, h, z, r]); lines.push([[x, top, z], [x, (top + h + r) / 2, z], [x, h + r * 1.1, z]]); }
  for (const e of [0, k]) for (let i = 0; i < n; i += 2) { const a = P(i, e); for (let q = 1; q < 5; q++) beads.push([a[0], a[1] - q * .55, a[2], .07 + (q === 4 ? .08 : 0)]); lines.push([a, [a[0], a[1] - 1.2, a[2]], [a[0], a[1] - 2.3, a[2]]]); } // 垂下来的璎珞
  return { lines, beads, mirrors };
}
export function ribbons(lines) { // 朝镜头撑开的线：每段两个三角
  const p = [], w = [], e = []; for (const l of lines) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], d = b.map((v, q) => v - a[q]), n = hypot(...d) || 1, u = d.map((v) => v / n); for (const [q, s] of [[a, -1], [a, 1], [b, 1], [a, -1], [b, 1], [b, -1]]) { p.push(...q); w.push(...u); e.push(s, 0); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('way', new T.Float32BufferAttribute(w, 3)); g.setAttribute('edge', new T.Float32BufferAttribute(e, 2)); return g; }
export const mirrorFrame = (fin) => { const m = new Form(fin), rows = 20; m.lathe(0, 0, 0, [[1, -.05, C.gold], [1.16, -.07, C.gold], [1.2, 0, C.gold], [1.16, .07, C.gold], [1, .05, C.gold]], rows, GOLD); for (let i = 0; i < 12; i++) m.bead(cos(i / 12 * TAU) * 1.26, 0, sin(i / 12 * TAU) * 1.26, i % 3 ? .07 : .12, i % 3 ? C.gold : C.pearl, i % 3 ? GOLD : LAMP, 1, 6); return m; };

// ---------- 中圈、远圈摆在哪里。d 米以外才摆；每一座 [x, y, z, 高, 转向, 哪一种] ----------
export function middle(low) {
  seedAt(77); const out = [], n = low ? 120 : 210; for (let i = 0; out.length < n && i < n * 9; i++) { const a = rnd() * TAU, r = 66 + 170 * rnd() ** .8, x = PLAZA.x + cos(a) * r, z = sin(a) * r, h = rnd() ** 1.5 * (24 + r * .5), y = h < 9 ? 0 : h, s = span(13, 24) * (1 + r / 420); if (x > PLAZA.x + 20 && abs(z) < 30 && y < 95) continue; if (x < 10 && abs(z) < 8) continue; if (out.some((o) => hypot(o[0] - x, (o[1] - y) * .8, o[2] - z) < 15)) continue; out.push([x, y, z, s, rnd() * TAU, i % 2]); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) out.push([104 + i * 17, 0, s * (27 + i * 2.5), 17 + i * 3.4, 0, i % 2]); return out.sort((a, b) => (a[0] < 1) - (b[0] < 1)); // 门后面的排在最后：从门外看进去时不画
}
export function distant(low) { seedAt(5); const out = [], n = low ? 700 : 1700; for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = 230 + 900 * rnd() ** .9, up = rnd() ** 1.6 * (.16 + .5 * rnd()), y = rnd() < .3 ? 0 : r * up, s = span(17, 34) * (1 + r / 700), x = PLAZA.x + cos(a) * r, z = sin(a) * r; if (x > 60 && abs(z) < 55 && y < 150) continue; out.push([x, y, z, s, (i * 7) % 4, rnd()]); } return out; }
// 门外：园里的树（花叶是一片一片的小瓣）、远树
export function tree(fin, n, seed = 3) {
  seedAt(seed); const m = new Form(fin), tw = (p, q, r0, r1) => m.tube([V(...p), V((p[0] + q[0]) / 2 + span(-.15, .15), (p[1] + q[1]) / 2 + .15, (p[2] + q[2]) / 2 + span(-.15, .15)), V(...q)], [r0, (r0 + r1) / 2, r1], 0x8a5a44, 6, GEM), heads = []; tw([0, 0, 0], [.1, 2.4, 0], .24, .16);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + span(-.3, .3), r = span(1, 1.8), y = span(3.3, 4.6); tw([.1, 2.2 + i * .06, 0], [cos(a) * r, y, sin(a) * r], .12, .04); heads.push([cos(a) * r, y + .3, sin(a) * r, span(.95, 1.3)]); } tw([.1, 2.4, 0], [0, 4.9, 0], .15, .05); heads.push([0, 5.3, 0, 1.4]);
  for (const [x, y, z, r] of heads) m.lathe(x, y - r * .62, z, [[.02, 0, 0x4d6b38], [r * .6, r * .16, 0x5f7f42], [r * .78, r * .6, 0xb98a72], [r * .56, r * 1.08, 0xe0a596], [.02, r * 1.26, 0xf0c0b0]], 7, LEAF); // 花叶里面的一团
  const big = n < 100 ? 1.75 : 1, hues = [0xf4b8b0, 0xffe2d2, 0xe98f8c, 0x8fae5c, 0x5f8f4e]; for (const [x, y, z, r] of heads) for (let i = 0; i < n; i++) { const u = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - u * u), k = r * (.78 + .3 * rnd()), d = [q * cos(a), u * .78, q * sin(a)], c = [x + d[0] * k, y + d[1] * k, z + d[2] * k], w = span(.10, .18) * big, hex = hues[Math.floor(rnd() * (u < -.3 ? 5 : 3.9))], col = rgb(hex, .74 + .3 * (d[1] + .7)), t = rnd() * TAU, e = [cos(t) * w, span(-.5, .5) * w, sin(t) * w], f = [-sin(t) * w * .7, span(.2, .8) * w, cos(t) * w * .7], N = d; const v = [[c[0] - e[0], c[1] - e[1], c[2] - e[2]], [c[0] + f[0], c[1] + f[1], c[2] + f[2]], [c[0] + e[0], c[1] + e[1], c[2] + e[2]], [c[0] - f[0], c[1] - f[1], c[2] - f[2]]]; for (const j of [0, 1, 2, 0, 2, 3]) m.vert(v[j], N, col, LEAF); }
  return m;
}
export const treeRows = () => { seedAt(9); const out = []; for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) out.push([-30 - i * 6.4, s * (8.6 + (i % 2) * 1.4)]); for (const [x, z] of [[-18, 25], [-26, 27], [-34, 22.5], [-41, 18], [-50, 19], [-60, 17], [-20, 36], [-32, 35], [-45, 30], [-12, 42], [2, 45], [16, 43], [-58, 30], [30, 30], [34, 18]]) out.push([x, s * z]); } return out.map(([x, z]) => [x + span(-.6, .6), z + span(-.6, .6), rnd() * TAU, span(.95, 1.45)]); };
