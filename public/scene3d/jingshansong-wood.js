// 静山寺 · 径山寺（南宋）的木作：屋面、斗拱、柱额、门窗、台基。拼构件的工具和佛光寺共用（foguang-kit.js）。
// 和唐式不同的地方：柱身细、略作梭形，柱脚是石櫍；阑额上加一道普拍枋；斗拱小而密，昂嘴是弯的琴面；屋面陡、檐角翘得高；门窗是格子的；木色素，白墙灰瓦。
// 每座殿自己的坐标：屋脊沿 x，正面朝 +z，y 从殿里的地面算起。
import * as T from '../vendor/three.module.min.js';
import { Batch, bx, stack, round, slab, sheet, sweep, rect, place, shadeIn } from './foguang-kit.js';

const PI = Math.PI, HALFPI = PI / 2;
export const C = { wood: 0x7a5f45, dark: 0x5b4635, pale: 0x9a7f60, red: 0x7b4a36, lime: 0xd9d2c2, tile: 0x706f69, ridge: 0x605f5b, stone: 0x9a9789, brick: 0x85847c };
export const GAP = .4;                                    // 瓦垄中到中
const BATCHES = ['wood', 'roof', 'wall', 'stone', 'lattice', 'glow', 'floor', 'mats', 'signs', 'brick', 'earth'];

// 去掉看不见的面：hide(法线) 为真的三角形不要
const strip = (g, hide) => { const s = g.index ? g.toNonIndexed() : g, o = new T.BufferGeometry(), n = s.attributes.normal, keep = []; for (let i = 0; i < n.count; i += 3) if (!hide(n.getX(i), n.getY(i), n.getZ(i))) keep.push(i, i + 1, i + 2); for (const [k, a] of Object.entries(s.attributes)) { const v = []; for (const i of keep) for (let j = 0; j < a.itemSize; j++) v.push(a.array[i * a.itemSize + j]); o.setAttribute(k, new T.Float32BufferAttribute(v, a.itemSize)); } return o; };
const bars = new Map(), barForm = (w, h, d, one) => { const k = [w, h, d, one].join(); if (!bars.has(k)) { const up = h >= w && h >= d, deep = d > w && d > h, b = new T.BoxGeometry(w, h, d); bars.set(k, strip(b, (x, y, z) => (up ? Math.abs(y) > .5 : deep ? Math.abs(z) > .5 : Math.abs(x) > .5) || one && z < -.5)); b.dispose(); } return bars.get(k); };
// 一级石阶：只有踏面、磨圆的前棱、前面
const treads = new Map(), tread = (w, h, d) => { const k = [w, h, d].join(); if (!treads.has(k)) { const e = .025, g = new T.BufferGeometry(), prof = [[h / 2, -d / 2, 1, 0], [h / 2, d / 2 - e, 1, .25], [h / 2 - e, d / 2, .25, 1], [-h / 2, d / 2, 0, 1]], p = [], n = []; for (let i = 0; i < 3; i++) for (const [j, s] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) { const [y, z, a, b] = prof[i + j], l = Math.hypot(a, b); p.push(s * w / 2, y, z); n.push(0, a / l, b / l); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); treads.set(k, g); } return treads.get(k); };
export const step = (S, w, h, d, m) => S.stone.put(tread(w, h, d), C.stone, m, { wobble: .12 });
export class Site { // 一片房子：每种材质一个桶，斗拱、椽、檐头瓦记下位置，最后各画一次
  constructor(lowPower) { this.low = lowPower; for (const k of BATCHES) this[k] = new Batch(); this.full = []; this.lite = []; this.rafters = []; this.tiles = []; }
  at(m, f) { const go = (i) => (i < BATCHES.length ? this[BATCHES[i]].within(m, () => go(i + 1)) : f()); go(0); return this; }
  get top() { const s = this.wood.stack; return s[s.length - 1]; }
  mark(list, m) { this[list].push(this.top.clone().multiply(m)); }
  box(k, w, h, d, c, x, y, z, ry = 0, rx = 0, rz = 0) { this[k].put(bx(w, h, d, 0), c, place(x, y, z, ry, rx, rz)); return this; }
  // 一根枋、一根立颊：两头接着别的构件，不做；one：背后贴着墙，背面也不做
  bar(k, w, h, d, c, x, y, z, ry = 0, one = false) { this[k].put(barForm(w, h, d, one), c, place(x, y, z, ry)); return this; }
  // 一块板，贴图坐标自己给：[左下, 右下, 右上, 左上]
  quad(k, pts, uv, c) { const g = new T.BufferGeometry(), i = [0, 1, 2, 0, 2, 3]; g.setAttribute('position', new T.Float32BufferAttribute(i.flatMap((j) => pts[j]), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(i.flatMap((j) => uv[j]), 2)); g.computeVertexNormals(); this[k].put(g, c, null, { keepUv: true, wobble: .03 }); g.dispose(); return this; }
}

// ---------- 斗拱：五铺作，出一跳华拱、一只下昂。x 朝外，z 顺着墙，y 从普拍枋的上皮算 ----------
export const SET = { jump: .44, out: .88, h: 1.04 };       // 两跳出多远、到橑檐枋底多高（乘上每座殿的大小）
const LAY = .29, Y0 = .17;
export function bracket(full, low = false) { // full：看得近的正面；否则只留轮廓，贴着墙的背面不做
  const b = new Batch(), W = .14, H = .21, c = C.wood, top = (x, y) => y > .9, back = (x, y) => y > .9 || !full && x < -.9;
  const dou = (x, y, z, w = .22, h = .14, fine = false, hide = top) => b.put(strip(stack(fine ? [[0, w * .36], [h * .42, w / 2], [h, w / 2]] : [[0, w * .37], [h, w / 2]]), (a, b) => hide(a, b) || !full && b < -.9), c, place(x, y, z)); // 轮廓的一种：斗底坐在拱上，不做
  const arm = (x, y, l) => b.put(full ? slab([[-l + .16, 0], [l - .16, 0], [l - .05, .05], [l, .13], [l, H], [-l, H], [-l, .13], [-l + .05, .05]], W, 0).rotateY(HALFPI) : strip(new T.BoxGeometry(W, H, 2 * l - .1).translate(0, H / 2, 0), x ? top : back), c, place(x, y, 0));
  b.put(strip(stack(full ? [[0, .14], [.08, .19], [.22, .19]] : [[0, .14], [.22, .19]]), (x, y) => Math.abs(y) > .9), c); // 栌斗
  if (!low) arm(0, Y0, .5); arm(0, Y0 + LAY, .76); if (!low) for (const z of full ? [-.66, 0, .66] : [-.66, .66]) dou(0, Y0 + LAY + H, z, .22, .14, false, back);
  if (full) b.put(slab([[-.1, 0], [SET.jump - .06, 0], [SET.jump + .06, .06], [SET.jump + .1, .14], [SET.jump + .1, H], [-.1, H]], W, 0), c, place(0, Y0, 0)); else b.put(strip(new T.BoxGeometry(SET.jump + .1, H, W), (x, y) => y > .9 || x < -.9), c, place((SET.jump + .1) / 2, Y0 + H / 2, 0)); if (full) dou(SET.jump, Y0 + H, 0);
  // 昂：上皮弯下去，嘴尖薄
  b.put(strip(slab(full ? [[-.1, .58], [.86, .06], [1.28, -.17], [1.3, -.12], [1.02, .12], [.62, .33], [-.1, .74]] : [[0, .53], [.86, .06], [1.3, -.17], [.98, .14], [0, .69]], W * .92, 0), (x) => !full && x < -.9), c, place(0, Y0 + .26, 0));
  dou(SET.out, Y0 + .43, 0, .24, .14, full); arm(SET.out, Y0 + 2 * LAY, .56); if (full) for (const z of [-.47, 0, .47]) dou(SET.out, Y0 + 2 * LAY + H, z, .2, .11);
  if (full) b.put(slab([[.3, 0], [1.1, 0], [1.22, .08], [1.14, H], [.3, H]], W * .9, 0), c, place(0, Y0 + 2 * LAY, 0)); // 耍头
  return shadeIn(b.build(), .08, .5);
}
// 椽：长 1，朝 +x；只做看得见的三面和椽头
export function rafterForm() {
  const g = new T.BufferGeometry(), a = .05, h = .11, p = [], q = (...v) => { for (const i of [0, 1, 2, 0, 2, 3]) p.push(...v[i]); };
  q([0, -h, -a], [1, -h, -a], [1, -h, a], [0, -h, a]); q([0, -h, a], [1, -h, a], [1, 0, a], [0, 0, a]); q([1, -h, -a], [0, -h, -a], [0, 0, -a], [1, 0, -a]); q([1, -h, a], [1, -h, -a], [1, 0, -a], [1, 0, a]);
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); const b = new Batch(); b.put(g, C.pale); g.dispose(); return b.build();
}
// 檐头的一段筒瓦，带圆的瓦当；x 朝上坡，长 1 米，后面接着贴图上的瓦垄
export function eaveTile(low) {
  const n = low ? 2 : 3, r = .092, p = [], q = (...v) => { for (const i of [0, 1, 2, 0, 2, 3]) p.push(...v[i]); }, at = (i, x) => { const a = i / n * PI; return [x, Math.sin(a) * r, Math.cos(a) * r]; };
  for (let i = 0; i < n; i++) q(at(i + 1, 0), at(i, 0), at(i, 1), at(i + 1, 1)); for (let i = 1; i < n; i++) p.push(...at(0, 0), ...at(i, 0), ...at(i + 1, 0)); if (!low) p.push(0, 0, r, 0, -.05, 0, 0, 0, -r);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); for (let i = 0; i < n * 6; i++) { const v = g.attributes.position, l = Math.hypot(v.getY(i), v.getZ(i)); g.attributes.normal.setXYZ(i, 0, v.getY(i) / l, v.getZ(i) / l); } const b = new Batch(); b.put(g, 0x747877, null, { wobble: 0 }); g.dispose(); const o = b.build(); for (let i = 0; i < o.attributes.uv.count; i++) o.attributes.uv.setXY(i, .4, o.attributes.position.getX(i)); return o;
}

// ---------- 屋面 ----------
// L、B：从殿心到檐口的半长、半深；y：檐口的高；rise：檐口到脊；hip：歇山的坡从檐口往上多远（0 是悬山）；depth：腰檐只做到这么深
export function roofShape({ L, B, y, rise, hip = 0, lift = .7, corner = 4.6, depth = 0, run = B }) {
  const p = (t) => { const s = t / run; return rise * (.72 * s + .28 * s * s); };
  const up = (x, z) => (hip || depth ? lift * Math.max(0, 1 - Math.max(Math.max(0, L - Math.abs(x)), Math.max(0, B - Math.abs(z))) / corner) ** 2.1 : lift * .35 * Math.max(0, 1 - Math.max(0, L - Math.abs(x)) / corner) ** 2);
  const front = (x, z) => y + p(B - Math.abs(z)) + up(x, z), side = (x, z) => y + p(L - Math.abs(x)) + up(x, z);
  return { L, B, y, rise, hip, depth, p, front, side, at: (x, z) => ((hip || depth) && L - Math.abs(x) < Math.min(B - Math.abs(z), hip || depth) ? side(x, z) : front(x, z)) };
}
const warp = (u) => { const k = u * 2 - 1; return k * (1.42 - .42 * k * k); }; // 靠两头分得密
export function roof(S, R, { wall = 1.2, inside = false, ridge = 1, side = true, ends = true, fall = 1 } = {}) {
  const { L, B, hip, depth } = R, low = S.low, tMax = depth || B, first = hip || tMax, nu = low ? 8 : 12;
  const skin = (k, f, uv, a, b, c, up = 1) => { const g = sheet(f, a, b, [1, 1], [0, up, 0]), p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, ...uv(p.getX(i), p.getZ(i))); S[k].put(g, c, null, { keepUv: true, wobble: 0 }); };
  const long = (s, t0, t1, half, n, d, k, c, up) => skin(k, (u, v) => { const t = t0 + (t1 - t0) * v, x = warp(u) * half(t), z = s * (B - t); return [x, R.front(x, z) - d, z]; }, (x, z) => [x, B - Math.abs(z)], nu, n, c, up);
  const short = (s, t0, t1, half, n, d, k, c, up) => skin(k, (u, v) => { const t = t0 + (t1 - t0) * v, z = warp(u) * half(t), x = s * (L - t); return [x, R.side(x, z) - d, z]; }, (x, z) => [z, L - Math.abs(x)], nu, n, c, up);
  const hipped = hip || depth, w1 = (t) => (hipped ? L - t : L), wz = (t) => B - Math.min(t, first), nv = low ? 2 : 3;
  for (const s of [-1, 1]) {
    long(s, 0, first, w1, nv, 0, 'roof', C.tile, 1); if (hip) long(s, hip, B, () => L - hip, nv, 0, 'roof', C.tile, 1); if (hipped) short(s, 0, first + (hip ? .7 : 0), wz, nv, 0, 'roof', C.tile, 1);
    // 望板：檐下看得见的一圈；堂里没有天花的做到脊
    const e = inside ? first : Math.min(first, wall + .25); long(s, .04, e, w1, 2, .13, 'wood', C.pale, -1); if (inside && hip) long(s, hip, B, () => L - hip, 2, .13, 'wood', C.pale, -1); if (hipped) short(s, .04, e, wz, 2, .13, 'wood', C.pale, -1);
    // 檐口的边：连檐和滴水
    const lip = (f, n, way) => S.roof.put(sheet((u, v) => { const [x, z] = f(warp(u)); return [x, R.at(x * .9999, z * .9999) + .015 - v * .15, z]; }, n, 1, [2, .1], way), 0x5f625f, null, { wobble: 0 }); lip((k) => [k * L, s * B], nu, [0, 0, s]); if (hipped) lip((k) => [s * L, k * B], nu, [s, 0, 0]);
  }
  // 檐头瓦、椽
  const dir = new T.Vector3(), sd = new T.Vector3(), upv = new T.Vector3(), pose = (a, c, s) => { const l = dir.copy(c).sub(a).length(); dir.normalize(); sd.crossVectors(dir, upv.set(0, 1, 0)).normalize(); return new T.Matrix4().makeBasis(dir.clone().multiplyScalar(s || l), new T.Vector3().crossVectors(sd, dir), sd.clone()).setPosition(a); };
  const P = (x, z, d) => new T.Vector3(x, R.at(x, z) + d, z), step = low ? .84 : .51, e = 1 / Math.max(.7, fall);
  for (const s of [-1, 1]) {
    for (let i = -Math.floor((L - .1) / GAP); i <= (L - .1) / GAP; i++) { const x = i * GAP; S.mark('tiles', pose(P(x, s * B, .01), new T.Vector3(x, R.front(x, s * (B - 1)) + .01, s * (B - 1)), 1)); }
    if (hipped) for (let i = -Math.floor((B - .1) / GAP); i <= (B - .1) / GAP; i++) { const z = i * GAP; S.mark('tiles', pose(P(s * L, z, .01), new T.Vector3(s * (L - 1), R.side(s * (L - 1), z) + .01, z), 1)); }
    const w = wall + .2, nx = Math.floor((L - (hipped ? w : .15)) / step), nz = Math.floor((B - w) / step);
    for (let i = -nx; i <= nx; i++) { const x = i * step; S.mark('rafters', pose(P(x, s * (B - w), -.13), P(x, s * (B - .1), -.13))); } if (!hipped) continue;
    for (let i = -nz; i <= nz; i++) { const z = i * step; S.mark('rafters', pose(P(s * (L - w), z, -.13), P(s * (L - .1), z, -.13))); }
    for (const q of [-1, 1]) for (let o = step * .8; o < w - .1; o += step) { S.mark('rafters', pose(P(s * (L - w), q * (B - w + o * .3), -.13), P(s * (L - .1), q * (B - w + o), -.13))); S.mark('rafters', pose(P(s * (L - w + o * .3), q * (B - w), -.13), P(s * (L - w + o), q * (B - .1), -.13))); }
  }
  // 脊
  const line = (pts, w, h, c = C.ridge) => S.roof.put(sweep(pts, [[-w / 2, -.12], [-w / 2, h * .8], [-w * .22, h], [w * .22, h], [w / 2, h * .8], [w / 2, -.12]]), c), n = low ? 3 : 5, seg = (a, b, k = n) => Array.from({ length: k + 1 }, (_, i) => a + (b - a) * i / k);
  if (hipped) for (const s of [-1, 1]) for (const q of [-1, 1]) line(seg(first, .12).map((t) => { const x = s * (L - t), z = q * (B - t); return [x, R.front(x, z) + .02 + .22 * Math.max(0, 1 - t / 1.2) ** 2, z]; }), .24 * ridge ** .5, .3 * ridge ** .5);
  if (depth) { for (const s of [-1, 1]) { const x = L - depth, z = B - depth; line(seg(-x, x, 2).map((v) => [v, R.front(v, z) + .02, s * z]), .26, .3); line(seg(-z, z, 2).map((v) => [s * x, R.side(x, v) + .02, v]), .26, .3); } return R; }
  const G = hip ? L - hip : L, top = R.y + R.rise; line(seg(-G, G, low ? 5 : 8).map((x) => [x, top + .18 * Math.abs(x / G) ** 5 * ridge, 0]), .3 * ridge ** .6, .52 * ridge);
  for (const s of [-1, 1]) {
    const x = s * (G - .22), z1 = hip ? B - hip : B - .15; for (const q of [-1, 1]) line(seg(.1, z1, low ? 2 : 4).map((z) => [x, R.front(x, q * z) + .02, q * z]), .24 * ridge ** .5, .32 * ridge ** .5);
    if (ends) S.roof.put(slab([[-.5, 0], [.44, 0], [.5, .34], [.36, .5], [.52, .74], [.3, 1.02], [.24, 1.3], [.42, 1.62], [.16, 1.78], [-.16, 1.62], [-.4, 1.2], [-.5, .6]], .3, .03), C.ridge, place(s * (G - .34), top - .1, 0, s > 0 ? PI : 0, 0, 0, .82 * ridge ** .8)); // 鸱尾
    if (side && !hip) S.wall.put(slab([[-R.hd, R.sill], [R.hd, R.sill], ...seg(R.hd, -R.hd, 6).map((z) => [z, R.front(0, z) - .15])], .096, 0), C.lime, place(s * R.hw, 0, 0, HALFPI)); // 悬山：柱头以上的山墙
    if (!side) continue; // 山面：博风板、悬鱼、山花板
    const gx = s * (G + .02), ins = s * (G - .68), zs = seg(-z1, z1, 6), edge = zs.map((z) => [z, R.front(gx, z) - .06]); S.wood.put(slab([...edge.map(([z, y]) => [-s * z, y - .36]), ...edge.reverse().map(([z, y]) => [-s * z, y + .02])], .07, 0), C.dark, place(gx, 0, 0, s * HALFPI));
    S.wood.put(slab([[-.2, 0], [.2, 0], [.26, -.3], [.1, -.62], [.2, -.86], [0, -1.06], [-.2, -.86], [-.1, -.62], [-.26, -.3]], .06, 0), C.dark, place(gx, top - .55, 0, HALFPI, 0, 0, .7 * ridge ** .6));
    if (hip) S.wood.put(slab([[-z1, R.p(hip) + R.y - .3], [z1, R.p(hip) + R.y - .3], ...zs.slice().reverse().map((z) => [z, R.front(0, z) - .16])], .08, 0), C.pale, place(ins, 0, 0, HALFPI));
  }
  return R;
}

// ---------- 柱、额、斗拱 ----------
export const column = (S, x, z, h, r = .2, c = C.wood, y = 0) => { if (y <= 0) S.stone.put(strip(round(S.low ? [[r * 1.75, .06], [r * 1.38, .15], [r * 1.12, .3]] : [[r * 1.75, .06], [r * 1.28, .12], [r * 1.42, .21], [r * 1.12, .3]], S.low ? 7 : 11), (a, b) => b < -.95), C.stone, place(x, y, z)); S.wood.put(round([[r * .9, y > 0 ? 0 : .28], [r, h * .42], [r * .78, h]], S.low ? 7 : 10), c, place(x, y, z)); };
export const edges = (l) => { const t = l.reduce((a, b) => a + b) / 2; let x = -t; return [x, ...l.map((v) => (x += v))]; };
// 四面墙的坐标系：[矩阵, 每间宽, 名字]
export const faces = (bays, deep) => { const w = bays.reduce((a, b) => a + b) / 2, d = deep.reduce((a, b) => a + b) / 2; return [[place(0, 0, d), bays, 'f'], [place(0, 0, -d, PI), bays, 'b'], [place(w, 0, 0, HALFPI), deep, 'r'], [place(-w, 0, 0, -HALFPI), deep, 'l']]; };

// 门窗、墙：在一面墙的坐标系里（x 顺墙、z 朝外），宽 w、高 h
export function panel(S, kind, w, h, { inner = false } = {}) {
  if (!kind || kind === 'open') return; const k = kind === 'wall' ? 0 : 1, box = (...v) => S.bar('wood', ...v, 0, !inner), a = w / 2;
  for (const s of [-1, 1]) box(.12, h, .16, C.dark, s * (a - .06), h / 2, 0); box(w, .14, .17, C.dark, 0, h - .07, 0); box(w, .16, .2, C.dark, 0, .08, 0);
  const net = (x0, x1, y0, y1, px, py, z = .02) => { const n = Math.max(1, Math.round((x1 - x0) / px)), m = py ? Math.max(1, Math.round((y1 - y0) / py)) : 0, u = [[0, m ? 0 : .5], [n, m ? 0 : .5], [n, m || .5], [0, m || .5]]; S.quad('lattice', [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], u, 0xffffff); if (inner) S.quad('glow', [[x1, y0, z - .03], [x0, y0, z - .03], [x0, y1, z - .03], [x1, y1, z - .03]], u, 0xffffff); };
  if (kind === 'door') { // 格子门：每间四扇，上面格子、下面障水板
    const n = w > 3.9 ? 4 : w > 2.8 ? 4 : 2, l = (w - .24) / n, mid = h * .36; for (let i = 0; i < n; i++) { const x0 = -a + .12 + i * l; net(x0 + .06, x0 + l - .06, mid + .1, h - .2, .13, .13); S.quad('wood', [[x0, .16, .01], [x0 + l, .16, .01], [x0 + l, mid, .01], [x0, mid, .01]], [[x0, 0], [x0 + l, 0], [x0 + l, mid], [x0, mid]], C.wood); if (inner) S.quad('wood', [[x0 + l, .16, -.02], [x0, .16, -.02], [x0, mid, -.02], [x0 + l, mid, -.02]], [[x0, 0], [x0 + l, 0], [x0 + l, mid], [x0, mid]], C.wood); if (i) box(.13, h - .3, .1, C.wood, x0, h / 2, .01); }
    box(w - .2, .11, .1, C.wood, 0, mid + .05, .01); box(w - .2, .08, .09, C.wood, 0, h * .24, .02);
  } else if (kind === 'win' || kind === 'bars') {
    const sill = h * .34; S.bar('wall', w - .2, sill, .14, C.lime, 0, sill / 2, 0); box(w - .1, .12, .2, C.dark, 0, sill, 0); const n = kind === 'bars' ? 1 : 3, l = (w - .24) / n;
    for (let i = 0; i < n; i++) { const x0 = -a + .12 + i * l; net(x0 + .05, x0 + l - .05, sill + .08, h - .16, kind === 'bars' ? .14 : .13, kind === 'bars' ? 0 : .13); if (i) box(.1, h - sill - .2, .1, C.wood, x0, (h + sill) / 2, .01); }
  } else { S.bar('wall', w - .2, h - .2, .16, C.lime, 0, h / 2, 0); box(w - .1, .13, .2, C.wood, 0, h * .42, 0); if (w > 3) box(.13, h - .2, .2, C.wood, 0, h / 2, 0); }
}

// 一层殿身：柱、阑额、普拍枋、斗拱、枋、墙。h 柱高，s 斗拱大小；fill(面, 第几间, 共几间) → 墙的种类；between(面, 间宽) 补间几朵
export function storey(S, { bays, deep, h, r = .2, s = 1, fill, between = (f, w) => (w > 4.3 ? 2 : 1), full = false, posts = true, y = 0, inner = false, c = C.wood }) {
  const Q = SET.h * s, X = edges(bays), Zs = edges(deep), hw = X.at(-1), hd = Zs.at(-1), top = y + h;
  if (posts) { X.forEach((x) => { column(S, x, hd, h, r, c, y); column(S, x, -hd, h, r, c, y); }); Zs.slice(1, -1).forEach((z) => { column(S, hw, z, h, r, c, y); column(S, -hw, z, h, r, c, y); }); }
  for (const [m, l, f] of faces(bays, deep)) S.at(m, () => {
    const E = edges(l), a = E.at(-1), box = (...v) => S.box('wood', ...v), list = full && (f === 'f' || full === 'all') ? 'full' : 'lite';
    box(2 * a, .3 * s + .06, .16, C.wood, 0, top - .18 * s, 0); box(2 * a + .5, .12, .34 * s, C.dark, 0, top + .06, 0); // 阑额、普拍枋
    S.box('wall', 2 * a, Q - .16, .14, C.lime, 0, top + .12 + Q / 2, -.035); for (const k of [2, 3]) box(2 * a, .17 * s, .12, C.wood, 0, top + .12 + (Y0 + LAY * k + .08) * s, 0); // 拱眼壁、柱头枋
    box(2 * (a + SET.out * s) + .5, .24 * s, .15, C.wood, 0, top + .12 + Q + .02, SET.out * s); // 橑檐枋
    l.forEach((w, i) => { const x = (E[i] + E[i + 1]) / 2; S.at(place(x, y, 0), () => panel(S, fill?.(f, i, l.length), w - 1.7 * r, h - .32 * s, { inner })); const n = between(f, w); for (let k = 1; k <= n; k++) S.mark(list, place(E[i] + w * k / (n + 1), top + .12, 0, -HALFPI, 0, 0, s)); });
    E.slice(1, -1).forEach((x) => S.mark(list, place(x, top + .12, 0, -HALFPI, 0, 0, s))); S.mark(list, place(a, top + .12, 0, -HALFPI, 0, 0, s)); S.mark(list, place(-a, top + .12, 0, -HALFPI, 0, 0, s));
  });
  for (const a of [-1, 1]) for (const b of [-1, 1]) S.mark('lite', place(a * hw, top + .12, b * hd, Math.atan2(-b, a), 0, 0, [s * 1.4, s, s])); // 转角斜出的一缝
  return { hw, hd, out: SET.out * s, y: top + .12 + Q + .14 * s }; // 橑檐枋的上皮
}
// 照一层殿身算屋面：檐口从橑檐枋再伸出 reach
export function roofOn(b, { reach = 1.2, pitch = .62, ...o }) {
  const L = b.hw + b.out + reach, B = b.hd + b.out + reach, run = o.run || B, rise = o.rise || run * pitch, probe = roofShape({ L, B, y: 0, rise, run, ...o }); return Object.assign(roofShape({ L, B, y: b.y + .13 - probe.p(reach), rise, run, ...o }), { hw: b.hw, hd: b.hd, sill: b.y - .3 });
}

// ---------- 台基、踏道、石栏 ----------
export function plinth(S, x0, x1, z0, z1, h, { y = 0, cut = null, floor = 0x8b887c, c = C.stone } = {}) { // 顶面是 y；cut：正面中间留给踏道的半宽
  const side = (a, b, z, ry, gap, dy = 0) => { const l = b - a, n = Math.max(1, Math.round(l / 1.9)), w = l / n; for (let i = 0; i < n; i++) { const p = a + w * (i + .5); if (gap && Math.abs(p) < gap - .3) continue; S.at(ry ? place(z, 0, p, ry) : place(p, 0, z), () => { S.bar('stone', w - .02, .17, .46, c, 0, y - .085 - dy, -.2, 0, true); S.quad('stone', [[-w / 2, y - h, -.04], [w / 2, y - h, -.04], [w / 2, y - .165, -.04], [-w / 2, y - .165, -.04]], [[0, 0], [w, 0], [w, h], [0, h]], 0x8a877b); }); } };
  side(x0, x1, z1, 0, cut); S.at(place(0, 0, 0, PI), () => side(-x1, -x0, -z0, 0)); side(z0, z1, x1, HALFPI, null, .01); S.at(place(0, 0, 0, PI), () => side(-z1, -z0, -x0, HALFPI, null, .01)); // 转角上两边的石条叠着，左右两边低 1 厘米才不闪
  if (cut) S.quad('floor', [[-cut - .5, y - .02, z1], [cut + .5, y - .02, z1], [cut + .5, y - .02, z1 - .3], [-cut - .5, y - .02, z1 - .3]], [[-cut, -z1], [cut, -z1], [cut, .3 - z1], [-cut, .3 - z1]], floor);
  const f = y - .02; // 地面压在边石下面一截，低 2 厘米
  S.quad('floor', [[x0 + .3, f, z1 - .3], [x1 - .3, f, z1 - .3], [x1 - .3, f, z0 + .3], [x0 + .3, f, z0 + .3]], [[x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]], floor);
}
// 踏道：从 (z0, y0 高的一头) 往 +z 走下去
export function stairs(S, half, z0, run, y1, y0, { cheeks = .04 } = {}) {
  const n = Math.round((y1 - y0) / .165), r = (y1 - y0) / n, t = run / n, cut = Math.max(2, Math.round(half / .9)); for (let i = 0; i < n; i++) for (let k = 0; k < cut; k++) step(S, 2 * half / cut - .012, r + .06, t + .06, place(-half + 2 * half / cut * (k + .5), y1 - r * (i + .5) - .03, z0 + t * (i + .5)));
  if (cheeks !== false) for (const s of [-1, 1]) S.stone.put(slab([[0, y0 - .1], [0, y1 + cheeks], [-.3, y1 + cheeks], [-run - .12, y0 + .06 + cheeks], [-run - .12, y0 - .1]], .34, .015), C.stone, place(s * (half + .2), 0, z0, HALFPI));
}
export function rail(S, a, b, y, { k = 'stone', c = C.stone, h = .98, gap = 2 } = {}) { // 单勾栏：望柱、寻杖、华版
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / gap)), w = l / n; S.at(place(a[0], y, a[1], Math.atan2(-(b[1] - a[1]), b[0] - a[0])), () => {
    for (let i = 0; i <= n; i++) { S.bar(k, .17, h, .17, c, i * w, h / 2, 0); S[k].put(strip(stack(k === 'stone' ? [[h - .001, .085], [h + .07, .1], [h + .2, .085], [h + .27, .02]] : [[h - .001, .085], [h + .12, .05]], k === 'stone' && !S.low ? 6 : 4), (a, b) => b < -.9), c, place(i * w, 0, 0)); if (i === n) break; const x = (i + .5) * w; S.bar(k, w - .16, .1, .12, c, x, h - .14, 0); S.bar(k, w - .16, .09, .13, c, x, .5, 0); S.quad(k, [[x - w / 2, .1, .03], [x + w / 2, .1, .03], [x + w / 2, .46, .03], [x - w / 2, .46, .03]], [[0, 0], [w, 0], [w, .4], [0, .4]], c); S.quad(k, [[x + w / 2, .1, -.03], [x - w / 2, .1, -.03], [x - w / 2, .46, -.03], [x + w / 2, .46, -.03]], [[0, 0], [w, 0], [w, .4], [0, .4]], c); if (k === 'stone') { S.bar(k, w - .16, .1, .16, c, x, .07, 0); S.bar(k, .16, .26, .1, c, x, .68, 0); } }
  });
}
