// 静山寺 · 莫高窟崖面上的木作：两座窟的窟檐（三间、八角柱、不用补间铺作）、崖上几处小檐、栈道、观景台。构件工具用佛光寺的 foguang-kit.js。
// 现存的窟檐是晚唐到宋初的，尺寸在 docs/sutra/places/mogao.md 标「待核」；这里的位置和大小都是设计。
import * as T from '../vendor/three.module.min.js';
import { C285, C45, DECK, FLIGHTS, REST, VIEW, elevation } from '../shared/mogao.js';
import { Batch, bx, stack, slab, place, tileRow, reseed, rnd } from './foguang-kit.js';
import { uvOf } from './mogao-paint.js';

const PI = Math.PI, RED = 0x8a4a36, DIM = 0x6d4a38, RAW = 0x8f7657, OLD = 0x7a654c, LIME = 0xcdbf9f, TILE = 0x77716a, STONE = 0xa08d72;
const dou = (b, x, y, z, w = .24, h = .15, c = RED) => b.put(stack([[0, w * .36], [h * .25, w * .4], [h * .45, w / 2], [h, w / 2]]), c, place(x, y, z));
const arm = (b, x, y, z, l, ry, c = RED, w = .13, h = .19) => { const cut = (s) => [0, 1, 2, 3].map((i) => { const q = i / 3 * PI / 2; return [s * (l - .2 * (1 - Math.sin(q))), h * .6 * (1 - Math.cos(q))]; }); b.put(slab([...cut(1), [l, h], [-l, h], ...cut(-1).reverse()], w), c, place(x, y, z, ry)); };
const beam = (b, p, q, w, h, c = RED) => { const a = new T.Vector3(...p), d = new T.Vector3(...q).sub(a), l = d.length(), m = new T.Matrix4().makeBasis(...(() => { const x = d.clone().divideScalar(l), side = Math.abs(x.y) > .95 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0), z = new T.Vector3().crossVectors(x, side).normalize(); return [x, new T.Vector3().crossVectors(z, x), z]; })()); m.setPosition(a.addScaledVector(d, .5)); b.put(bx(l, h, w), c, m); };

// 一座窟檐：柱、阑额、一斗三升、梁、椽、单坡瓦顶；wood 木、tile 瓦、skin 画了花纹的面和灰泥
export function eave(wood, tile, skin, c, low) {
  const { z: Z, y: Y, porch: X, column: H, bays } = c, W = bays[0] + bays[1] + bays[2], half = W / 2, zs = [-half, -bays[1] / 2, bays[1] / 2, half], b = wood, top = Y + H, wallX = c.front + .25, inX = c.front - 1, seg = 8;
  const paintBand = (name, x, y0, y1, z0, z1, off = 0) => { const n = Math.max(1, Math.ceil((z1 - z0) / 4.8)); for (let i = 0; i < n; i++) { const a = z0 + (z1 - z0) * i / n, d = z0 + (z1 - z0) * (i + 1) / n, l = d - a; for (const s of [1, -1]) skin.quad([[x + s * off, y0, a], [x + s * off, y0, d], [x + s * off, y1, d], [x + s * off, y1, a]], [uvOf(name, .02, .01), uvOf(name, l, .01), uvOf(name, l, name === 'band' ? .34 : .24), uvOf(name, .02, name === 'band' ? .34 : .24)], [.82, .82, .82], [s, 0, 0]); } };
  for (const z of zs) { b.put(stack([[-.03, .23], [.05, .24], [.1, .2]], 8), STONE, place(X, Y, Z + z)); b.put(stack([[.1, .152], [H * .7, .146], [H - .1, .13], [H, .1]], seg), RED, place(X, Y, Z + z), { shade: (x, y) => .72 + .28 * Math.min(1, y / 1.2) }); }
  b.put(bx(.15, .27, W + .5), RED, place(X, top - .17, Z)); paintBand('band', X, top - .295, top - .045, Z - half - .22, Z + half + .22, .079); b.put(bx(.25, .07, W + .6), RED, place(X, top + .035, Z)); // 阑额、普拍枋
  const y1 = top + .07, y2 = y1 + .16, y3 = y2 + .19 + .15; // 栌斗、栱、枋
  for (const z of zs) { dou(b, X, y1, Z + z, .33, .2); arm(b, X, y2, Z + z, .5, PI / 2); arm(b, X, y2, Z + z, .55, 0); for (const s of [-.4, 0, .4]) dou(b, X, y2 + .19, Z + z + s, .19, .13); dou(b, X + .44, y2 + .19, Z + z, .19, .13); arm(b, X + .44, y2 + .3, Z + z, .4, PI / 2, RED, .11, .15); b.put(bx(X - inX + .8, .24, .15), RED, place((X + inX) / 2 + .4, y3 + .1, Z + z)); if (Math.abs(z) > 1.5) b.put(bx(X - inX, .2, .13), DIM, place((X + inX) / 2, top - .3, Z + z)); }
  b.put(bx(.13, .2, W + 1.1), RED, place(X, y3 + .1, Z)); b.put(bx(.13, .2, W + 1.4), RED, place(X + .47, y3 + .14, Z)); paintBand('beads', X, y3 + .02, y3 + .19, Z - half - .3, Z + half + .3, .068);
  // 椽、望板、瓦：里高外低
  const ex = X + 1.32, ey = y3 + .02, rx = inX, ry = y3 + 1.5, line = (t, up = 0) => { const x = rx + (ex - rx) * t; return [x, ry + (ey - ry) * (t + .16 * Math.sin(PI * t)) + .1 * Math.max(0, t - .75) ** 1.5 + up]; }, over = half + .62;
  for (let z = -over + .1; z < over; z += low ? .42 : .27) { const [x0, a] = line(0, .06), [x1, d] = line(.97, .06); beam(b, [x0, a, Z + z], [(x0 + x1) / 2, line(.485, .06)[1], Z + z], .085, .085, DIM); beam(b, [(x0 + x1) / 2, line(.485, .06)[1], Z + z], [x1, d, Z + z], .085, .085, DIM); }
  for (let i = 0; i < 5; i++) { const [xa, ya] = line(i / 5, .13), [xb, yb] = line((i + 1) / 5, .13); beam(b, [xa, ya, Z], [xb, yb, Z], over * 2, .045, LIME); }
  const pts = [1.02, .8, .6, .4, .2, 0].map((t) => line(t, .19)), n = Math.round(over * 2 / (low ? .34 : .25)); reseed(285 + Math.round(Z)); for (let i = 0; i <= n; i++) { const z = Z - over + over * 2 * i / n; tileRow(tile, pts.map(([x, y]) => [x, y + .02, z]), [0, 0, 1], .085, TILE, 4); }
  for (let i = 0; i < 5; i++) { const [xa, ya] = pts[i], [xb, yb] = pts[i + 1]; beam(tile, [xa, ya - .015, Z], [xb, yb - .015, Z], over * 2 + .1, .05, 0x5e5a54); }
  for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { const [xa, ya] = pts[i], [xb, yb] = pts[i + 1]; beam(tile, [xa, ya + .1, Z + s * over], [xb, yb + .1, Z + s * over], .16, .2, TILE); } for (let i = 0; i < 4; i++) { const [xa, ya] = line(i / 4, .0), [xb, yb] = line((i + 1) / 4, .0); beam(b, [xa, ya, Z + s * (over + .03)], [xb, yb, Z + s * (over + .03)], .05, .24, RED); } } // 垂脊、博风
  beam(tile, [rx + .1, ry + .33, Z - over], [rx + .1, ry + .33, Z + over], .24, .34, TILE);
  // 次间：下面坎墙、上面直棂窗；当心间敞着；两头是泥墙
  for (const s of [-1, 1]) {
    const m = Z + s * (bays[1] / 2 + bays[0] / 2), w = bays[0] - .3, y0 = Y + .95, y9 = top - .42; b.put(bx(.2, .9, w + .04, .02), LIME, place(X, Y + .45, m)); b.put(bx(.24, .09, w + .06), RED, place(X, y0, m)); b.put(bx(.2, .1, w + .06), RED, place(X, y9, m)); for (const k of [-1, 1]) b.put(bx(.14, y9 - y0, .09), RED, place(X, (y0 + y9) / 2, m + k * (w / 2 - .02)));
    const bars = low ? 8 : 11; for (let i = 0; i < bars; i++) b.put(stack([[0, .031], [y9 - y0, .031]]), RED, place(X, y0, m - w / 2 + .11 + (w - .22) * i / (bars - 1), PI / 4)); b.put(bx(.05, .06, w), DIM, place(X, (y0 + y9) / 2, m));
    const ez = Z + s * half; b.put(bx(X - inX - .2, top - .4 - Y, .16, .02), LIME, place((X + inX) / 2, (Y + top - .4) / 2, ez)); b.put(bx(.1, top - Y - .3, .2), RED, place(wallX + .06, (Y + top - .3) / 2, ez));
    b.put(bx(.12, .13, w + .34), RED, place(X, Y + .065, m)); // 地栿
  }
}
export function platforms(wood, stone, c45 = C45) { // 第 45 窟前的矮台：夯土包石边，三级踏步
  const { z, y, edge, side, steps: s } = c45, w = edge + 50.4; stone.put(bx(w, y + .482, side * 2, .05), STONE, place(edge - w / 2, (y - .5) / 2 - .009, z)); /* 台面比窟里的地低 2 厘米弱，和地面叠着会闪 */ for (let i = 0; i < 8; i++) stone.put(bx(.34, .15, 1, .03), 0xb39d7e, place(edge - .13, y - .07, z - side + .5 + i));
  for (let i = 0; i < s.n; i++) { const d = (s.x1 - edge) / s.n, h = y * (s.n - i) / s.n; stone.put(bx(d + .06, h + .4, s.half * 2, .025), 0xa8937a, place(edge + d * (i + .5), h / 2 - .2 - .007, z, 0)); } for (const k of [-1, 1]) stone.put(bx(s.x1 - edge + .1, .5, .26, .04), 0x9d8a70, place((s.x1 + edge) / 2, .12, z + k * (s.half + .16), 0, 0, -.18));
}

// ---------- 栈道 ----------
// 梁一头插进崖里，下面一根斜撑；上面顺着崖铺板；外边一道栏杆
export function walkway(b, planks, low) {
  const x0 = DECK.x0, x1 = DECK.x1, inX = -50.9, at = (z) => elevation(-48.5, z), post = [], rng = (k) => (rnd() - .5) * k; reseed(366);
  const support = (z, y, out = x1) => { b.put(bx(out - inX + .12, .2, .19), OLD, place((out + inX) / 2 + .06, y - .17, z, rng(.03))); if (y > 1.6) { beam(b, [-50.2, y - 1.7, z], [out - .25, y - .28, z], .13, .15, OLD); } };
  for (let z = 9.4; z > VIEW.z1; z -= 2.1) { if (z < C285.z + C285.side && z > C285.z - C285.side || z < REST.z1 && z > REST.z0) continue; support(z, at(z)); post.push(z); }
  // 斜的地方：两根斜梁托着踏板；踏板、平板都是一块块的（实例）
  for (const f of FLIGHTS) { for (const x of [x0 + .16, x1 - .12]) beam(b, [x, f.y0 - .12, f.from], [x, f.y1 - .12, f.to], .1, .24, OLD); const d = (f.from - f.to) / f.n; for (let i = 0; i < f.n; i++) planks.push([(x0 + x1) / 2, f.y0 + (f.y1 - f.y0) * (i + 1) / f.n - .035, f.from - d * (i + .5), x1 - x0 - .06, d + .03]); }
  const flat = (z0, z1, xa, xb, y) => { for (let z = z1; z > z0 + .05; z -= .235) planks.push([(xa + xb) / 2, y - .032, z - .115, xb - xa, .222]); };
  flat(FLIGHTS[1].from, FLIGHTS[0].to, x0, x1, FLIGHTS[0].y1); flat(FLIGHTS[2].from, FLIGHTS[1].to, x0, REST.x1, FLIGHTS[1].y1); flat(C285.z + C285.side, FLIGHTS[2].to, x0, x1, 8); flat(C285.z - C285.side, C285.z + C285.side, -50.3, C285.edge, 8); flat(VIEW.z1, C285.z - C285.side, x0, x1, 8); flat(VIEW.z0, VIEW.z1, x0, VIEW.x1, 8);
  // 平台：落地的柱
  const stand = (xa, xb, z0, z1, y, legs) => { const n = Math.ceil((z1 - z0) / 2.4); for (let i = 0; i <= n; i++) { const z = z0 + .15 + (z1 - z0 - .3) * i / n; b.put(bx(xb - xa + .1, .22, .2), OLD, place((xa + xb) / 2, y - .18, z)); if (i % 2 === 0) for (const x of legs) { const g = Math.min(0, elevation(x, z) > 1 ? -.1 : elevation(x, z)) - .3; b.put(stack([[0, .15], [y - .3 - g, .13]], 8), OLD, place(x, g, z)); beam(b, [x, y - 1.1, z], [x - .85, y - .3, z], .1, .12, OLD); } } for (const x of [xb - .12, xa + .5]) b.put(bx(.16, .16, z1 - z0 + .1), OLD, place(x, y - .36, (z0 + z1) / 2)); };
  stand(-50.6, C285.edge, C285.z - C285.side, C285.z + C285.side, 8, [C285.edge - .35]); stand(-50.6, REST.x1, REST.z0, REST.z1, 5.4, [REST.x1 - .3]); stand(-50.6, VIEW.x1, VIEW.z0, VIEW.z1, 8, [VIEW.x1 - .3, VIEW.x1 - 3.4]);
  // 栏杆：望柱、寻杖、中间一道、地栿
  const rail = (p, q) => { const d = Math.hypot(q[0] - p[0], q[2] - p[2]), n = Math.max(1, Math.round(d / 1.35)); for (let i = 0; i <= n; i++) { const t = i / n, P = p.map((v, k) => v + (q[k] - v) * t); b.put(bx(.095, 1.12, .095, .015), OLD, place(P[0], P[1] + .47, P[2], rng(.1), rng(.02), rng(.02))); } for (const [h, w, g] of [[.93, .075, .085], [.5, .05, .07], [.12, .055, .08]]) beam(b, [p[0], p[1] + h, p[2]], [q[0], q[1] + h, q[2]], w, g, h > .9 ? RAW : OLD); };
  const e = x1 + .02, S = (z) => [e, elevation(-48.5, z), z]; const line = [[10, 4], [4, 1], [1, REST.z1 + .1]]; for (const [a, c] of line) rail(S(a), S(c)); const r = REST.x1 - .06; rail([e, 5.4, REST.z1 + .02], [r, 5.4, REST.z1 + .02]); rail([r, 5.4, REST.z1], [r, 5.4, REST.z0]); rail([r, 5.4, REST.z0 - .02], [e, 5.4, REST.z0 - .02]); rail(S(REST.z0), S(-14)); rail(S(-14), S(C285.z + C285.side));
  const g = C285.edge - .06, zn = C285.z - C285.side, zs = C285.z + C285.side, v = VIEW.x1 - .07; rail([e, 8, zs - .02], [g, 8, zs - .02]); rail([g, 8, zs], [g, 8, zn]); rail([g, 8, zn + .02], [e, 8, zn + .02]); rail(S(zn), S(VIEW.z1)); rail([e, 8, VIEW.z1 - .04], [v, 8, VIEW.z1 - .04]); rail([v, 8, VIEW.z1], [v, 8, VIEW.z0]); rail([v, 8, VIEW.z0 + .05], [x0, 8, VIEW.z0 + .05]);
}
// 高处的旧栈道：断断续续的几段，还有只剩一排孔里插着的梁头；几处窟口上的小檐
export function remains(b, tile, planks, rockX, low) {
  reseed(1900); for (const [z0, z1, y] of [[-34, -8, 13.9], [14, 33, 13.7], [-22, -6, 19.1], [30, 44, 19.3], [22.5, 40, 8], [44, 56, 8.6]]) { for (let z = z0; z < z1; z += 1.9) { const x = rockX(z, y) + .1, out = 1.5 + rnd() * .3, drop = (rnd() - .5) * .08; b.put(bx(out + .8, .16, .16), OLD, place(x + out / 2 - .4, y - .13 + drop, z, 0, 0, -.02)); if (rnd() > .4) beam(b, [x, y - 1.3, z], [x + out - .3, y - .22, z], .1, .12, OLD); if (rnd() > .82) continue; for (let k = 0; k < 3; k++) planks.push([rockX(z + .95, y) + .3 + k * .42, y - .03, z + .95, .36, 1.98]); } }
  for (let z = -50; z < 56; z += 1.35) for (const y of [11.9, 17.6, 22.4]) { if (rnd() < .55) continue; const x = rockX(z, y); b.put(bx(.5 + rnd() * .4, .13, .13, 0), OLD, place(x + .1, y + rnd() * .5, z, rnd() * .1, 0, (rnd() - .5) * .2)); }
  for (const [z, y, w] of [[-34.6, 16.9, 3.6], [-3.5, 17, 4.2], [20.5, 17.1, 3.4], [48, 16.9, 3.2], [6, 22.2, 3.4], [-24, 22.1, 3.2]]) { const x = rockX(z, y) - .2; for (const s of [-1, 1]) { beam(b, [x, y - .15, z + s * w * .42], [x + 1.5, y - .15, z + s * w * .42], .13, .16, DIM); beam(b, [x, y - 1.1, z + s * w * .42], [x + 1.2, y - .2, z + s * w * .42], .1, .12, DIM); } b.put(bx(.13, .15, w + .2), DIM, place(x + 1.35, y, z)); beam(b, [x, y + .62, z], [x + 1.75, y + .02, z], w + .2, .06, OLD); const n = Math.round(w / .3); for (let i = 0; i <= n; i++) tileRow(tile, [[x + 1.8, y + .06, z - w / 2 + w * i / n], [x + .9, y + .33, z - w / 2 + w * i / n], [x, y + .7, z - w / 2 + w * i / n]], [0, 0, 1], .1, TILE, 2); }
}
