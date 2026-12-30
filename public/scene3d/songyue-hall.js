// 静山寺 · 嵩岳寺的木构（#763）：唐式，单檐四阿顶，朱柱白壁。造型是 Codex 作的 E5「七佛殿」（提交 de0ffb5457b7301eb4e302c3c2b5e0b78415a695，experiments/733-e5/model.js、kit.js）。
// 搬进来时改了三处：① 面分到本场景的几种材质里（木、墙、石、瓦），不带自己的光；② 间数、开间、进深、座数做成可调的，七佛殿照原尺寸，别的殿、楼、屋用同一套构件；③ 加一个远看的低面数版。
// 殿自己的坐标：正面朝 +z，屋脊沿 x，原点在柱网中心的地面。间数、尺寸、铺作、颜色、莲座都是设计。
import * as T from '../vendor/three.module.min.js';
import { place, round, stack } from './foguang-kit.js';

const { PI, sin, cos } = Math, TAU = PI * 2, Q = PI / 2;
export const RIB = 0x74766f;
const red = 0x883325, dark = 0x51291e, wood = 0xa45031, tile = 0x5b5e5e, stone = 0xb4a592, ivory = 0xe2cfaa, GOLD = [0xb78245, 0xe5b36b, 0xd7a158, 0x945a2c, 0xc98c40, 0xeac384];
export const FLOOR = .668, EAVE = 2.54, LIP = 6.67, PITCH = 3.21 / 8.04; // 殿里的地面、出檐、檐口的高、屋面的缓急（起高比进深）
const at = (l) => { let v = -l.reduce((a, b) => a + b) / 2; return [v, ...l.map((w) => (v += w))]; };

// Codex 的 kit.js 那几样（box、lathe、rod、leaf），改成照颜色把面分到各种材质；手机上圆的东西少分几瓣
const TILES = [0x4d5153, 0x626360, 0x676866, 0x5b5e5e, 0x72746f, 0x686a66], STONES = [stone, 0xb7ab97, 0xb3a48f, 0xc5b69f, 0xb8b49c, 0xc6c6ac, 0x75786c], up = new T.Vector3(0, 1, 0), v = new T.Vector3();
export function tools(S) {
  const low = S.low, mat = (c) => (c === ivory || c === 0xd5be99 ? 'wall' : STONES.includes(c) ? 'stone' : TILES.includes(c) ? 'roof' : 'wood'), few = (n) => (low ? Math.max(4, Math.round(n * .6)) : n);
  // 瓦：圆的垄用实的几何，贴图坐标都落在一道垄的背上
  const put = (g, c, m, k = mat(c)) => { if (k === 'roof') { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .4, u.getY(i) * .3); } S[k].put(g, c, m, { keepUv: k === 'roof', wobble: .05 }); g.dispose(); };
  return { put, few,
    box: (x, y, z, w, h, d, c, ry = 0, rx = 0) => put(new T.BoxGeometry(w, h, d), c, place(x, y, z, ry, rx)), lathe: (x, y, z, p, c, n = 16, k) => put(round(p, few(n)), c, place(x, y, z), k),
    rod: (a, b, r, t, c, n = 8) => { v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = v.length(); put(new T.CylinderGeometry(t, r, l, few(n), 1, true), c, new T.Matrix4().compose(new T.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new T.Quaternion().setFromUnitVectors(up, v.normalize()), new T.Vector3(1, 1, 1))); },
    leaf: (x, y, z, w, h, d, c, t, a, n = 6) => put(new T.SphereGeometry(1, few(n), low ? 3 : 4).scale(w, h, d), c, place(x, y, z, a, t)) };
}
// 一片瓦面（三角形的列表）：正反照朝上定，底下带一片望板；ribs：垄是实的几何（贴图落在垄背上），否则瓦垄用贴图，顺着坡铺
export function roofFace(S, p, { ribs = false, color = ribs ? tile : RIB, under = dark, drop = .05 } = {}) {
  const out = [], uv = [], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(); for (let i = 0; i < p.length; i += 9) { a.fromArray(p, i); b.fromArray(p, i + 3).sub(a); c.fromArray(p, i + 6).sub(a); b.cross(c); const side = Math.abs(b.x) > Math.abs(b.z), slope_ = 1 / Math.max(.4, Math.abs(b.y) / (b.length() || 1)); for (const j of b.y >= 0 ? [0, 3, 6] : [0, 6, 3]) { const [x, y, z] = p.slice(i + j, i + j + 3); out.push(x, y, z); uv.push(ribs ? .4 : side ? z : x, -Math.abs(side ? x : z) * slope_); } }
  for (const [k, q, h] of [['roof', out, color], ['wood', out.map((_, i) => out[i - i % 9 + [0, 1, 2, 6, 7, 8, 3, 4, 5][i % 9]] - (i % 3 === 1 ? drop : 0)), under]]) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); S[k].put(g, h, null, { keepUv: k === 'roof', wobble: 0 }); g.dispose(); }
}
// 一面四阿的坡：瓦面朝上，底下一片朝下的望板（做到 under 那么高；殿里露梁的做满）；far 时瓦垄用贴图，否则贴图坐标落在垄背上
export function slope(S, point, { n, m = 5, side, run, far, top = 1, under = .35, color }) {
  const pts = [], uv = [], soffit = [], suv = [], tri = (list, dy, facing) => { const p = list.map(([u, t]) => point(u, t, dy)), a = new T.Vector3(...p[0]), y = new T.Vector3(...p[1]).sub(a).cross(new T.Vector3(...p[2]).sub(a)).y; for (const i of y * facing > 0 ? [0, 1, 2] : [0, 2, 1]) { (facing > 0 ? pts : soffit).push(...p[i]); (facing > 0 ? uv : suv).push(far ? (side ? p[i][2] : p[i][0]) : .4, list[i][1] * run * 1.1); } };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = 2 * i / n - 1, b = 2 * (i + 1) / n - 1, t = j / m, s = (j + 1) / m; for (const l of [[[a, t], [b, t], [a, s]], ...(j === m - 1 && !top ? [] : [[[a, s], [b, t], [b, s]]])]) { tri(l, 0, 1); if (t < under) tri(l, -.05, -1); } }
  for (const [p, u, k, c] of [[pts, uv, 'roof', color], [soffit, suv, 'wood', dark]]) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); S[k].put(g, c, null, { keepUv: k === 'roof', wobble: 0 }); g.dispose(); }
}

// o：bays、deep 开间进深（米）；open 正面中间几间敞着；seats 座数，seat 座的大小，gap 座距；base、wall 有没有台基、墙；far 远看的
export function* hall(S, o) {
  const xs = at(o.bays), zs = at(o.deep), W = xs.at(-1), D = zs.at(-1), { far = false, open = false, base = true, wall = true, seats = 0 } = o, low = S.low, mid = o.bays.length - 1, front = (j) => open && j > 0 && j < mid;
  const { put, few, box, lathe, rod, leaf } = tools(S);

  if (base) { // 低平的台基、方砖、四级踏道
    const L = W + 1.5, B = D + 1.5, half = o.step || 3; S.stone.put(stack([[-.9, 1], [.51, 1], [.58, .993]], 4).scale(L, 1, B), stone, null, { wobble: 0 });
    if (far) box(0, .62, 0, 2 * L, .095, 2 * B, 0xb3a48f); else { const n = Math.round(2 * L / 1.9), m = Math.round(2 * B / 2); for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) box(-L + (j + .5) * 2 * L / n, .62, -B + (i + .5) * 2 * B / m, 2 * L / n - .006, .095, 2 * B / m - .007, (i + j) % 2 ? 0xb7ab97 : 0xb3a48f); }
    for (let i = 0; i < 4; i++) box(0, .083 * (4 - i) - .1, B + .17 + i * .34, 2 * half, .166 * (4 - i) + .2, .342, stone); yield;
  }
  const column = (x, z) => { if (!far && base) lathe(x, .668, z, [[.47, 0], [.47, .17], [.36, .24], [.32, .29]], stone, 12); lathe(x, .67, z, far ? [[.299, 0], [.232, 4.05]] : [[.299, .27], [.294, 2.37], [.264, 3.75], [.232, 4.05]], red, far ? 6 : 16); };
  // 局部坐标 u 沿面，v 朝外；逐跳加长横拱，最上两跳以斜昂承托
  function bracket(x, z, a, small = false) {
    const c = cos(a), s = sin(a), beam = (u, y, q, w, h, d, col, tilt = 0) => box(x + u * c + q * s, y, z + q * c - u * s, w, h, d, col, a, tilt), n = small ? 2 : 4;
    if (far) { beam(0, small ? 5.2 : 4.9, 0, small ? .25 : .7, small ? 1 : .4, .5, dark); for (const k of small ? [1] : [1, 3]) { const q = (k + 1) * .43, y = 5.12 + .316 * (k + 4 - n); beam(0, y, q / 2 - .1, .26, .3, q + .3, dark); beam(0, y + .12, q, .9 + k * .38, .3, .3, wood); } return; }
    if (small) beam(0, 5.14, 0, .25, 1.09, .29, wood); else { beam(0, 4.77, 0, .64, .26, .61, dark); beam(0, 4.93, 0, .82, .16, .78, wood); }
    for (let k = 0; k < n; k++) {
      const q = (k + 1) * .43, y = 5.08 + .316 * (k + 4 - n), w = .9 + k * .38; beam(0, y, -.14, .23, .2, 2 * q + .44, k > 1 ? dark : red, k > 1 ? .092 : 0); beam(0, y + .09, q, w, .155, .2, wood); if (!low) beam(0, y - .017, q, w * .68, .1, .195, dark);
      for (const f of [-1, 1]) { if (!low) beam(f * (w * .5 - .11), y + .22, q, .235, .14, .27, dark); beam(f * (w * .5 - .11), y + (low ? .25 : .289), q, .29, low ? .145 : .068, .29, wood); }
    }
  }
  for (const f of [-1, 1]) {
    const z = f * D, x = f * W, a = f > 0 ? 0 : PI; for (const X of xs) { column(X, z); bracket(X, z, a); } for (const Z of zs) { if (Math.abs(Z) < D - .1) column(x, Z); bracket(x, Z, f * Q); } yield;
    for (let j = 0; j < o.bays.length; j++) bracket((xs[j] + xs[j + 1]) / 2, z, a, true); for (let j = 0; j < o.deep.length; j++) bracket(x, (zs[j] + zs[j + 1]) / 2, f * Q, true);
    box(0, 4.51, z, 2 * W + .8, .34, .33, dark); box(x, 4.51, 0, .33, .34, 2 * D + .3, dark); if (!far) for (const d of [.86, 1.72]) { box(0, 6.36, z + f * d, 2 * (W + d), .27, .24, red); box(x + f * d, 6.36, 0, .24, .27, 2 * (D + d), red); }
    if (wall) { box(x, 2.58, 0, .18, 3.81, 2 * D, ivory); if (!far) box(x - f * .13, 2.46, 0, .13, .12, 2 * D, red); }
    box(f * W, 5.26, 0, .14, 1.34, 2 * D, dark); box(0, LIP - .06, f * (D + 1.72), 2 * W + 3.45, .36, .26, dark); box(f * (W + 1.72), LIP - .06, 0, .26, .36, 2 * D + 3.45, dark);
    if (!far) { for (let j = -2; j <= 2; j++) box(f * (W - .12), 5.24, j * D / 2.75, .17, 1.33, .12, red); for (const d of [-1, 1]) rod([W * f, 5.91, D * d], [(W + EAVE) * f, 6.88, (D + EAVE) * d], .18, .12, dark); } yield;
  }
  if (wall) box(0, 2.59, -D - .01, 2 * W, 3.84, .16, ivory); box(0, 5.26, -D - .04, 2 * W, 1.34, .14, dark); if (!open) box(0, 5.26, D + .04, 2 * W, 1.34, .14, dark);
  // 正面：中间敞开（或一间板门），两梢间直棂窗
  if (wall) o.bays.forEach((b, j) => {
    if (front(j)) return; const x = (xs[j] + xs[j + 1]) / 2, w = b - .1;
    if (!open && j === mid / 2) { const l = w / 2 - .32; for (const s of [-1, 1]) { box(s * (w / 2 - .14), 2.5, D, .22, 3.66, .24, red); box(x + s * (l / 2 + .01), 2.36, D, l, 3.3, .09, wood); if (!far) for (let i = 0; i < 4; i++) box(x + s * (l / 2 + .01), 1.05 + i * .86, D + .06, l - .06, .1, .05, dark); } box(x, 4.2, D, w, .3, .24, red); box(x, .76, D, w, .18, .26, red); return; }
    box(x, 1.23, D, w, 1.13, .18, ivory); for (const h of [1.83, 4.28]) box(x, h, D, w + .13, .16, .22, red); if (far) return box(x, 3.09, D, w, 2.53, .06, 0x2e1c16); const n = Math.round(w / (low ? .22 : .16)); for (let i = 1; i < n; i++) box(x - w / 2 + i * w / n, 3.09, D, low ? .1 : .073, 2.53, .105, dark); if (!open) box(x, 3.09, D - .16, w, 2.53, .04, 0x2e1c16);
  });
  if (!far || open) { for (const x of xs) { if (!far) box(x, 5.24, .13 - D, .24, 1.33, .2, red); box(x, 5.19, 0, .41, .54, 2 * D + .2, wood); } if (!far) for (let j = -4; j <= 4; j++) box(0, 5.85, j * D / 4.36, 2 * W, .23, .19, dark); } box(0, 6.04, 0, 2 * W, .14, 2 * D, wood); yield;

  // 单檐四阿。四坡沿相同曲线相交，檐角缓起；檐下按同一曲面布椽
  const E = D + EAVE, top = LIP + PITCH * E, R = W - D, rise = (t, q) => LIP + PITCH * E * (.62 * t + .38 * t * t) + .39 * (1 - t) * q ** 6;
  for (const side of [false, true]) for (const f of [-1, 1]) {
    const full = Math.round((side ? E : E + R) * 6.24), n = far ? 10 : full, m = far ? 4 : 5, point = (u, t, dy = 0) => { const w = E * (1 - t), h = rise(t, u) + dy; return side ? [(w + R) * f, h, u * w] : [u * (w + R), h, w * f]; };
    slope(S, point, { n, m, side, run: E, far, top: side || R < .02 ? 0 : 1, under: far ? 1 : .62, color: far ? RIB : tile });
    for (let i = 0; i < n; i++) {
      const a = 2 * i / n - 1, b = 2 * (i + 1) / n - 1, q = (a + b) / 2;
      if (far) continue; if (!low || i % 2) rod(point(q, 0, -.15), point(q, .32, -.15), low ? .1 : .077, low ? .1 : .077, wood, 6); rod(point(a, 0, -.08), point(b, 0, -.08), .097, .097, dark, 6);
      for (let j = 0; j < (low ? 2 : 3); j++) rod(point(q, j / (low ? 2 : 3), .055), point(q, (j + 1) / (low ? 2 : 3), .055), .057, .055, 0x72746f, 5); put(new T.CylinderGeometry(.088, .088, .13, few(8), 1), tile, place(...point(q, 0, .06), side ? Q : 0, Q));
    }
    if (far) rod(point(-1, 0, -.12), point(1, 0, -.12), .16, .16, dark, 4); if (!side) for (const q of [-1, 1]) for (let j = 0, k = far ? 3 : 6; j < k; j++) rod(point(q, j / k, .11), point(q, (j + 1) / k, .11), .15, .15, 0x686a66, far ? 5 : 8); yield;
  }
  if (R > .3) { box(0, top + .12, 0, 2 * R + .34, .41, .41, tile); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) box(s * (R - .02 + i * i * .019), top + .31 + i * .17, 0, .86 - i * .132, .2, .46 - .044 * i, tile); }
  else if (o.finial !== false) lathe(0, top - .15, 0, [[.7, 0], [.66, .2], [.34, .3], [.3, .5], [.5, .66], [.56, .9], [.4, 1.12], [.1, 1.3], [0, 1.5]], tile, far ? 8 : 14); yield;

  if (!seats) return; // 佛坛和空着的莲座：座上没有像
  const w = 2 * W - 2, zc = -D + 3.05, k = o.seat || 1, gap = o.gap || 2.22; box(0, .96, zc, w, .56, 3.18, red); box(0, 1.29, zc, w + .16, .13, 3.29, wood); const gold = (x, y, z, p, c, n) => lathe(x, y, z, p.map(([a, b]) => [a * k, b * k]), c, n);
  for (let i = 0; i < seats; i++) {
    const x = (i - (seats - 1) / 2) * gap, z = zc + .12, y = 1.36, n = far ? 8 : 20; gold(x, y, z, [[.91, 0], [.91, .11], [.64, .26], [.53, .46], [.82, .64], [.86, .79], [0, .79]], GOLD[0], n); if (far) continue; gold(x, y + .08 * k, z, [[.904, 0], [.904, .059], [.812, .094]], GOLD[3], n); gold(x, y + .789 * k, z, [[.745, 0], [.745, .054], [0, .054]], GOLD[5], 24);
    for (const [r, h, a0, sx, sy, sz, tilt] of [[.634, .51, 0, .18, .11, .315, -.54], [.658, .375, .5, .168, .084, .274, .39]]) for (let j = 0; j < 12; j++) { const a = (j + a0) * TAU / 12; leaf(x + r * k * sin(a), y + h * k, z + r * k * cos(a), sx * k, sy * k, sz * k, a0 ? GOLD[4] : GOLD[1 + (j + 1) % 2], tilt, a, 5); } yield;
  }
}
