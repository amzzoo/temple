// 静山寺 · 兜率天的树、龙王、水、地（tushita-scene.js 用）。都在程序里拼，不下载；位置和尺寸只从 shared/tushita.js 读。
import * as T from '../vendor/three.module.min.js';
import { elevation, PALACE, WALL_OUT, TOWER, CANAL, canalAngle, BASIN } from '../shared/tushita.js';
import { TAU, rgb, rnd, seedAt, span } from './yama-forms.js';
import { Form, tierRows, GOLD, ROSE, WHITE, METAL, GEM, SOFT, TINT } from './tushita-forms.js';

const { PI, sin, cos, hypot } = Math;
const pack = (list, index, Kind = T.BufferGeometry) => { const g = new Kind(); for (const [k, a, n] of list) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); if (index) g.setIndex(index); g.computeBoundingSphere(); return g; };

// ---------- 宝树 ----------
// 树冠是一片片叶丛（着色器里剪出叶子）；shade：1 是树干，不照每棵的颜色染
export function tree(cards, sides, seed = 3, wood = [0xe3b468, 0xf3d9a4, 0xb8763a]) { // wood：干的两种深浅、根
  seedAt(seed); const P = [], N = [], C = [], U = [], S = [], put = (p, n, c, u, s) => { P.push(...p); N.push(...n); C.push(...c); U.push(...u); S.push(s); };
  const limbs = [[[0, -.4, 0], [.25, 3.2, .1], [-.15, 6.2, .2], [.1, 9, 0]]], hubs = [[0, 12.4, 0, 3.7]], [bark, pale, root] = wood.map(rgb);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + span(-.25, .25), d = i % 2 ? 4.4 : 3.3, h = i % 2 ? 9 : 11; hubs.push([cos(a) * d, h, sin(a) * d, i % 2 ? 2.9 : 2.7]); limbs.push([[0, 5.2 + i * .35, .1], [cos(a) * d * .45, h - 2.2, sin(a) * d * .45], [cos(a) * d * .92, h - .4, sin(a) * d * .92]]); }
  limbs.slice(0, sides > 4 ? 7 : 1).forEach((v, q) => {
    const rad = q ? [.3, .2, .07] : [.95, .55, .48, .22];
    for (let i = 1; i < v.length; i++) for (let k = 0; k < sides; k++) {
      const R = (j, t) => { const a = t / sides * TAU; return [[v[j][0] + cos(a) * rad[j], v[j][1] + (q ? sin(a) * rad[j] * .5 : 0), v[j][2] + sin(a) * rad[j]], [cos(a), .1, sin(a)], j || q ? (t % 2 ? bark : pale) : root]; }, [A, B, D, E] = [R(i - 1, k), R(i - 1, k + 1), R(i, k + 1), R(i, k)];
      for (const w of [A, B, D, A, D, E]) put(...w.slice(0, 3), [(w === A || w === E ? k : k + 1) / sides, w[0][1]], 1);
    }
  });
  const n = new T.Vector3(), t = new T.Vector3(), b = new T.Vector3(), o = new T.Vector3();
  for (let i = 0; i < cards; i++) {
    const [hx, hy, hz, r] = hubs[i % hubs.length], y = 1 - ((i * .618) % 1) * 1.55, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, d = [cos(a) * q, y, sin(a) * q], c = [hx + d[0] * r * .72, hy + d[1] * r * .6, hz + d[2] * r * .72], s = r * span(.62, .8), k = .62 + .245 * (y + .55) + (hy - 9) * .03;
    n.set(d[0], d[1] + .35, d[2]).normalize(); t.set(-n.z, 0, n.x).normalize().applyAxisAngle(n, rnd() * TAU); b.crossVectors(n, t); o.set(c[0], c[1] - 9.4, c[2]).normalize().lerp(n, .45).normalize(); // 受光照整个树冠算
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) put([0, 1, 2].map((j) => c[j] + (t.getComponent(j) * u + b.getComponent(j) * v - n.getComponent(j) * .44) * s), [0, 1, 2].map((j) => o.getComponent(j) + (t.getComponent(j) * u + b.getComponent(j) * v) * .3), [k, k, k], [(u + 1) / 2, (v + 1) / 2], 0);
  }
  return pack([['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', U, 2], ['shade', S, 1]]);
}

// ---------- 龙王：沿着最外一重垣游（经「五百億龍王圍繞此垣」）。位置的 -z 是离头多远（米），弯在着色器里算 ----------
const LONG = 74;
export function dragon(low) {
  const P = [], N = [], C = [], S = [], n = low ? 6 : 9, m = low ? 30 : 50, put = (p, nn, c, k) => { P.push(...p); N.push(...nn); C.push(...c); S.push(k); };
  const wide = (s) => (s < 5 ? 1.05 + .55 * sin(s / 5 * PI / 2) : 1.6 * (1 - ((s - 5) / (LONG - 5)) ** 2.2) + .05), back = rgb(WHITE, .8), belly = rgb(0xffe3b4), side = rgb(WHITE), gold = rgb(GOLD), rose = rgb(0xff9a5c), flame = rgb(0xffe0a0);
  const ring = ([s, w, h, dy]) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU + PI / 2, y = sin(a); return [[cos(a) * w, y * h + dy, -s], [cos(a), y, 0], y < -.45 ? belly : y > .5 ? back : side, y < -.45 ? METAL : GEM + TINT]; });
  const tube = (rows) => { const R = rows.map(ring); for (let j = 1; j < R.length; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; for (const v of [R[j - 1][i], R[j - 1][k], R[j][k], R[j - 1][i], R[j][k], R[j][i]]) put(...v); } };
  tube(Array.from({ length: m + 1 }, (_, j) => { const s = (j / m) ** 1.05 * LONG, w = wide(s); return [s, w, w * 1.02, 0]; }));
  tube([[.2, 1.05, 1.05, 0], [-1, 1.35, 1.25, .25], [-2.2, 1.45, 1.2, .4], [-3.2, 1.05, .8, .25], [-4.6, .85, .58, .12], [-5.6, .95, .62, .16], [-6.2, .5, .34, .1], [-6.35, .02, .02, .1]]); // 额、眉、吻
  tube([[-1, .9, .5, -.7], [-2.6, .8, .32, -1.15], [-4.4, .62, .24, -1.5], [-5.4, .5, .2, -1.55], [-5.7, .02, .02, -1.5]]); // 下颚，张着
  const tri = (a, b, c, col, k) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...q) || 1; for (const p of [a, b, c]) put(p, q.map((v) => v / l), col, k); };
  const spike = (x, y, z, dx, dy, dz, w, col, k = METAL) => { const e = [x + dx, y + dy, z + dz]; tri([x - w, y, z], [x + w, y, z], e, col, k); tri([x, y, z - w], [x, y, z + w], e, col, k); };
  for (const e of [-1, 1]) {
    spike(e * .7, 1.5, 1.8, e * .5, 1.3, -2.4, .2, gold); spike(e * 1.1, 2.6, -.4, e * .2, 1.2, -.9, .13, gold); // 角
    for (let i = 0; i < 6; i++) spike(e * (1.1 + .12 * i), 1.0 - i * .42, .6 - i * .12, e * (1.0 + .1 * i), .5 - i * .25, -2.1, .34, i % 2 ? rose : flame, SOFT); // 鬃
    tri([e * .8, .3, 5.6], [e * .95, .4, 5.4], [e * 3.2, 1.4, 2.2], gold, METAL); tri([e * .8, .3, 5.6], [e * 3.2, 1.4, 2.2], [e * 3.4, .6, -1.4], gold, METAL); // 须
    for (const z of [3.6, 4.4, 5.2]) spike(e * .6, -.32, z, 0, -.42, .05, .12, rgb(WHITE, 1.02), GEM);
    const q = [e * 1.36, .95, 2.75], c = rgb(0xfff0b0, 1.6), R = [[0, .3, 0], [0, 0, .32], [0, -.26, 0], [0, 0, -.32]].map((a) => a.map((v, i) => v + q[i] - (i ? 0 : e * .24))); for (let i = 0; i < 4; i++) tri(q, R[i], R[(i + 1) % 4], c, GEM); // 眼
  }
  const fins = low ? 22 : 44, L = LONG / fins; for (let i = 0; i < fins; i++) { const s = 1.5 + i / fins * (LONG - 4), w = wide(s); tri([0, w * .9, L * .5 - s], [0, w * .9, -s - L * .5], [0, w * 1.63 + .15, -s - L * .7], i % 2 ? gold : rose, i % 2 ? METAL : SOFT); }
  for (let i = -2; i <= 2; i++) tri([0, 0, 3 - LONG], [i * .5 - .3, i * .4, -LONG - .5], [i * 1.1, Math.abs(i) * -.5 + 1.2, -LONG - 4], i % 2 ? rose : flame, SOFT); // 尾
  return pack([['position', P, 3], ['normal', N, 3], ['color', C, 3], ['shine', S, 1]], null, T.InstancedBufferGeometry);
}
// 每条龙：[从哪个角开始, 离地多高, 错开多少]
export const DRAGONS = Array.from({ length: 7 }, (_, i) => [PALACE.gate + .5 + i / 7 * TAU, 14.5 + (i % 3) * 2.4, i * 2.1]);
export const DRAGON_PATH = `attribute vec3 run; vec3 course(float s){ float a=run.x+(clock*1.6-s)/${(WALL_OUT + 5).toFixed(2)},r=${(WALL_OUT + 5.4).toFixed(2)}+1.3*sin(s*.105+clock*.35+run.z),y=run.y+3.6*sin(s*.085+clock*.45+run.z)+1.2*sin(s*.19+run.z*2.); return vec3(${PALACE.x.toFixed(2)}+cos(a)*r,y,${PALACE.z.toFixed(2)}+sin(a)*r); }\n`;

// ---------- 水：每条 flow =（横着 0–1，顺着流的米数） ----------
function sheet() {
  const P = [], N = [], C = [], F = [], idx = [];
  return { idx, put(p, n, c, f) { P.push(...p); N.push(...n); C.push(...c); F.push(...f); return P.length / 3 - 1; },
    strip(rows) { for (let j = 1; j < rows.length; j++) for (let i = 1; i < rows[j].length; i++) idx.push(rows[j - 1][i - 1], rows[j][i - 1], rows[j][i], rows[j - 1][i - 1], rows[j][i], rows[j - 1][i]); },
    done: () => pack([['position', P, 3], ['normal', N, 3], ['color', C, 3], ['flow', F, 2]], idx) };
}
const UP = [0, 1, 0];
export const WATER_Y = .16;
export function canals(EIGHT) { // 八条渠和中间的池：八色在池里旋着混到中心
  const s = sheet(), { x, z } = TOWER;
  for (let k = 0; k < CANAL.n; k++) { const c = rgb(EIGHT[k]), rows = []; for (let j = 0; j <= 22; j++) { const r = CANAL.to - (CANAL.to - BASIN.r + 1.6) * j / 22; rows.push([-1, 0, 1].map((i) => { const a = canalAngle(k, r) + i * CANAL.half * 1.22 / r; return s.put([x + cos(a) * r, WATER_Y, z + sin(a) * r], UP, c, [(i + 1) / 2, (CANAL.to - r) * 1.2]); })); } s.strip(rows); }
  const blend = (t) => { t = ((t % 8) + 8) % 8; const i = Math.floor(t), f = Math.min(1, Math.max(0, (t - i - .35) / .3)), A = rgb(EIGHT[i]), B = rgb(EIGHT[(i + 1) % 8]); return A.map((v, k) => v + (B[k] - v) * f); }, rows = [], q = canalAngle(0, BASIN.r);
  for (let j = 0; j <= 8; j++) { const r = Math.max(.05, (BASIN.r - .4) * (1 - j / 8)), w = (1 - r / BASIN.r) ** 2 * .7; rows.push(Array.from({ length: 65 }, (_, i) => { const a = i / 64 * TAU; return s.put([x + cos(a) * r, WATER_Y - .03, z + sin(a) * r], UP, blend((a - q) / TAU * 8 + .5 + (BASIN.r - r) * .1).map((v) => v + (1 - v) * w), [.5 + .16 * sin(i / 64 * TAU * 8), 78 + (BASIN.r - r) * 1.2]); })); }
  s.strip(rows); return s.done();
}
export function ponds(list, r, hues) {
  const s = sheet(), n = 28;
  list.forEach(([x, z], k) => { const c = rgb(hues[k % hues.length]), o = s.put([x, WATER_Y, z], UP, c, [.5, 0]), ids = Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return s.put([x + cos(a) * r, WATER_Y, z + sin(a) * r], UP, c, [.5 + .3 * cos(a), 4 + 3 * sin(a)]); }); ids.forEach((v, i) => s.idx.push(o, ids[(i + 1) % n], v)); });
  return s.done();
}
// 渠沿：宝珠合成的边（经「一一渠有五百億寶珠而用合成」）；beads 是每颗珠 [x, z, 大小, 第几条渠]
export function curbs(fin, EIGHT, low) {
  const m = new Form(fin), beads = [], g = rgb(GOLD), W = CANAL.half * 1.22 + .1;
  const run = (pts, hex) => { const c = rgb(hex, .85); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(a[1] - b[1]) / l, (b[0] - a[0]) / l], P = (p, o, y) => [p[0] + n[0] * o, y, p[1] + n[1] * o]; m.quad(P(a, -.32, 0), P(b, -.32, 0), P(b, -.26, .42), P(a, -.26, .42), c, c, GEM); m.quad(P(a, -.26, .42), P(b, -.26, .42), P(b, .26, .42), P(a, .26, .42), g, g, METAL); m.quad(P(a, .26, .42), P(b, .26, .42), P(b, .32, 0), P(a, .32, 0), c, c, GEM); } };
  for (let k = 0; k < CANAL.n; k++) {
    for (const [r0, r1, n] of [[BASIN.r + .4, CANAL.gap[0], 5], [CANAL.gap[1], CANAL.to, 14]]) for (const e of [-1, 1]) { const at = (t) => { const r = r0 + (r1 - r0) * t, a = canalAngle(k, r) + e * W / r; return [TOWER.x + cos(a) * r, TOWER.z + sin(a) * r]; }, q = Math.round((r1 - r0) / (low ? 6.5 : 3.6)); run(Array.from({ length: n + 1 }, (_, i) => at(i / n)), EIGHT[k]); for (let i = 0; i <= q; i++) beads.push([...at(i / q), .55, k]); }
    const a = canalAngle(k, CANAL.to), o = [TOWER.x + cos(a) * CANAL.to, TOWER.z + sin(a) * CANAL.to]; run(Array.from({ length: 9 }, (_, i) => { const t = a - PI / 2 + i / 8 * PI; return [o[0] + cos(t) * W, o[1] + sin(t) * W]; }), EIGHT[k]);
  }
  return { geometry: m.done(), beads };
}
export const basinRim = (fin, r, hex) => new Form(fin).lathe(0, 0, 0, [[r + .5, 0, hex, .8], [r + .5, .5, hex], [r + .6, .5, GOLD], [r + .6, .75, GOLD], [r - .1, .75, GOLD], [r - .1, 0, hex, .7]], 40, GEM).bloom(Math.round(r * 3.2), { r0: r + .2, r1: r + .7, y0: .1, y1: 1.15, w: .62, cup: 0, out: .1, lo: ROSE, hi: 0xfff2ea, nv: 3 }).done();
// 八条水往上涌：池里出发，绕着额珠升到梁栋间，再绕着宫往右旋上去（经「其水上湧游梁棟間」）
export function risers(EIGHT, low) {
  const s = sheet(), tiers = tierRows(), n = low ? 70 : 170, wide = (y) => (tiers.find((t) => y < t.y + t.h) || tiers.at(-1)).r + 3.4, d = new T.Vector3(), nn = new T.Vector3(), w = new T.Vector3();
  for (let k = 0; k < 8; k++) {
    const c = rgb(EIGHT[k]), at = (t) => { const up = t < .3, u = up ? t / .3 : (t - .3) / .7, y = up ? 26 * u ** 1.15 : 26 + u * 86, r = up ? 12.5 - 3 * sin(PI * u) + 34 * u ** 5 : wide(y) + Math.max(0, .36 - t) / .06 * (46.5 - wide(y)), a = k / 8 * TAU + (up ? 1.3 * u : 1.3 + u * 5.4); return [cos(a) * r, y + .2, sin(a) * r, a]; };
    const rows = []; let far = 0, last = at(0);
    for (let j = 0; j <= n; j++) {
      const t = j / n, p = at(t), q = at(Math.min(1, t + .004)), o = at(Math.max(0, t - .004)); far += hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]); last = p;
      d.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(); nn.set(cos(p[3]), .15, sin(p[3])); w.crossVectors(d, nn).normalize(); nn.crossVectors(w, d); const half = (t < .3 ? 1.9 : 1.55 * (1 - .75 * (t - .3) / .7)) * (1 + .18 * sin(t * 30 + k));
      rows.push([-1, 0, 1].map((e) => { const b = e ? -.35 : .25, [x, y, z] = [0, 1, 2].map((i) => p[i] + w.getComponent(i) * e * half + nn.getComponent(i) * b); return s.put([TOWER.x + x, y, TOWER.z + z], [0, 1, 2].map((i) => nn.getComponent(i) + w.getComponent(i) * e * .7), c, [(e + 1) / 2, far]); }));
    }
    s.strip(rows);
  }
  return s.done();
}
export function falls(list, y0) { // 花里流出来的水，外面一圈、里面一股
  const s = sheet();
  for (const [x, z] of list) for (const [r0, r1, lift, seg] of [[6.6, 5.0, 0, 32], [3.2, 3.6, .8, 20]]) { const h = y0 + lift, rows = []; for (let j = 0; j <= 6; j++) { const v = j / 6, y = h - (h - .2) * v ** 1.5, r = r0 + (r1 - r0) * v + .5 * sin(PI * Math.min(1, v * 2.2)); rows.push(Array.from({ length: seg + 1 }, (_, i) => { const a = i / seg * TAU; return s.put([x + cos(a) * r, y, z + sin(a) * r], [cos(a), .1, sin(a)], [1, 1, 1], [i / seg * (r0 > 5 ? 2 : 1), h - y]); })); } s.strip(rows); }
  return s.done();
}

// ---------- 地面：平的地方格子大，有坡的几处格子小；颜色在着色器里画 ----------
export function land(low) {
  const P = [], idx = [], fine = [[-96, 96, 132, 264, 4], [-240, -24, -48, 168, low ? 6 : 4.8], [84, 204, -60, 60, 3]], over = (x, z, n) => fine.slice(0, n).some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
  const grid = (x0, x1, z0, z1, d, done) => {
    const nx = Math.round((x1 - x0) / d), nz = Math.round((z1 - z0) / d), base = P.length / 3;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * d, z = z0 + j * d; P.push(x, elevation(x, z), z); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + (i + .5) * d, z = z0 + (j + .5) * d; if (over(x, z, done) || (Math.abs(x) / 236) ** 2.6 + (Math.abs(z) / 246) ** 2.6 > 1.3) continue; const a = base + j * (nx + 1) + i; idx.push(a, a + nx + 1, a + nx + 2, a, a + nx + 2, a + 1); }
  };
  fine.forEach((f, i) => grid(...f, i)); grid(-264, 264, -276, 264, 12, 3);
  const g = pack([['position', P, 3]], idx); g.computeVertexNormals(); return g;
}
// 地上的暗处，烘成一张 512 米见方的图（天界不开实时影子，#787）。n：2048 一格四分之一米，1024 半米。
// 红：东西脚下的接触暗。solids：[x, z, 半径, 外圈多宽, 多深, 方的?, gap?]；方的可以写 { hx, hz, a }：半宽、半深、转多少；里面一圈窄而深，外面宽而淡。gap：{ a, hw } 圆的有个门，门里不压
// 绿：背着光的一面淡淡的影。casts：[x, z, 半径, 多长, 多深, 边多软, 里面不算?]，长是 0 就是正下方一团；away：影子往哪边（地上的单位方向）
export function footMap(solids, n = 1024, casts = [], away = [0, 0]) {
  const px = new Uint8Array(n * n * 2), k = n / 512, cut = (v) => Math.min(n - 1, Math.max(0, Math.round((v + 256) * k))), step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (const [x, z, r, soft, deep, square, gap] of solids) {
    const { hx = r, hz = r, a = 0 } = square || {}, ca = Math.cos(a), sa = Math.sin(a), far = r + soft * 2.4, inner = gap ? r - 3 : -1;
    for (let j = cut(z - far); j <= cut(z + far); j++) for (let i = cut(x - far); i <= cut(x + far); i++) {
      const dx = (i + .5) / k - 256 - x, dz = (j + .5) / k - 256 - z, R = hypot(dx, dz); if (R < inner) continue;
      const door = gap && dx * Math.cos(gap.a) + dz * Math.sin(gap.a) > 0 ? step(gap.hw - .6, gap.hw + 2, Math.abs(dx * Math.sin(gap.a) - dz * Math.cos(gap.a))) : 1;
      const d = Math.max(0, square ? hypot(Math.max(0, Math.abs(dx * ca - dz * sa) - hx), Math.max(0, Math.abs(dx * sa + dz * ca) - hz)) : R - r), v = door * deep * 255 * (.6 * Math.exp(-d / .45) + .4 * Math.exp(-((d / soft) ** 2))), o = (i + j * n) * 2; if (v > px[o]) px[o] = v;
    }
  }
  for (const [x, z, r, long, deep, soft, ring] of casts) {
    const m = r + soft + long * .15, ex = x + away[0] * long, ez = z + away[1] * long;
    for (let j = cut(Math.min(z, ez) - m); j <= cut(Math.max(z, ez) + m); j++) for (let i = cut(Math.min(x, ex) - m); i <= cut(Math.max(x, ex) + m); i++) {
      const dx = (i + .5) / k - 256 - x, dz = (j + .5) / k - 256 - z, s = dx * away[0] + dz * away[1], t = Math.min(long, Math.max(0, s)); if (ring && hypot(dx, dz) < r - 1) continue; const w = hypot(dx - away[0] * t, dz - away[1] * t), e = soft + t * .15;
      const v = deep * (1 - step(r - e, r + e, w)) * (long ? 1 - .85 * step(long * .3, long, t) : 1), o = (i + j * n) * 2 + 1; if (v > 0) px[o] = 255 - (255 - px[o]) * (1 - v);
    }
  }
  const t = new T.DataTexture(px, n, n, T.RGFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
