// 静山寺 · 泰国森林道场的贴图、光、材质（#782）。雨后清晨，太阳在东偏北、三十度上下，光从树冠的缝里一束束斜下来（时刻有依据的只到「托钵以前」，太阳多高是设计）。
// 没有实时影子：太阳和树都不动，树冠漏下来的光、房舍和树干投在地上的影子先算成一张图（light），地、树干、灌木、房舍、光柱都看同一张，亮的地方对得上。
// 贴图全部是程序算的，不下载。
import * as T from '../vendor/three.module.min.js';
import { noise, fbm, smooth, rnd, reseed, span } from './foguang-kit.js';
import { DOTS, SWAP_FRAG, SWAP_VERT } from './near-far.js';
import { toSand, toTrail, toWalk, HALL, KUTI, KUTIS, LATRINES, HALL_POSTS, TREES, toWorld } from '../shared/thaiforest.js';

const { sin, cos, PI, abs, min, max, hypot, floor } = Math, clamp = (v) => max(0, min(1, v)), glsl = (hex) => { const c = new T.Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; }, f3 = (v) => v.toFixed(3);
export const SUN = new T.Vector3(.80, .50, -.33).normalize();
export const SIZE = 184;                                  // light 那张图盖多大一片（米，正中是原点）
const DX = SUN.x / SUN.y, DZ = SUN.z / SUN.y;             // 高一米，影子往太阳反方向退多少

// ---------- 贴图 ----------
const texture = (b, w, h, { repeat = true, aniso = 3, mips = true } = {}) => { const t = new T.DataTexture(b, w, h); if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = mips ? T.LinearMipmapLinearFilter : T.LinearFilter; t.generateMipmaps = mips; t.anisotropy = aniso; t.needsUpdate = true; return t; };
const wrap = (f) => (x, y) => { const a = f(x, y), b = f(x - 1, y), c = f(x, y - 1), d = f(x - 1, y - 1), u = smooth(.6, 1, x), v = smooth(.6, 1, y); return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v; }; // 四边接得上
const byte = (v) => max(0, min(255, v * 255));

// 物：红 树皮（深裂成长块）、绿 干草（顺着 y）、蓝 竹木的纹（顺着 y）、透明 编竹
function* stuff() {
  const n = 512, b = new Uint8Array(n * n * 4);
  const bark = wrap((x, y) => { const w = noise(x * 5 + 3, y * 4) * .10 + noise(x * 13, y * 11 + 7) * .03, u = (x + w) * 10 + .35 * noise(x * 30, y * 9), k = floor(u), v = y * 2.1 + noise(k * 7.3, 1) * 5 + noise(x * 16, y * 5) * .6, e = min(u - k, k + 1 - u) * 2, r = min(v - floor(v), floor(v) + 1 - v) * 2, split = noise(x * 34 + 9, y * 3.1); return clamp(.10 + .60 * smooth(.02, .55, e) * (.55 + .45 * smooth(0, .10, r)) * (.55 + .45 * smooth(.22, .42, split)) + .42 * (fbm(x * 52, y * 13) - .42) + .14 * noise(k * 3.1, floor(v) * 5.7)); });
  const straw = wrap((x, y) => clamp(.52 + .62 * (noise(x * 88 + noise(x * 7, y * 3) * 5, y * 3.6 + 3) - .5) + .4 * (noise(x * 190, y * 7 + 40) - .5) + .3 * (noise(x * 9, y * 5) - .5)));
  const grain = wrap((x, y) => { const g = (x + noise(x * 3, y * 1.4) * .06); return clamp(.6 + .34 * (noise(g * 52, y * 2.2) - .5) + .22 * (noise(g * 130, y * 5) - .5) - (noise(g * 26 + 60, y * 1.2) > .8 ? .22 : 0)); });
  const weave = (x, y) => { const u = x * 12, v = y * 12, i = floor(u), j = floor(v), over = (i + j) % 2 === 0, a = over ? u - i : v - j, c = over ? v - j : u - i, r = 1 - abs(2 * a - 1) ** 3 * .75; return clamp((.38 + .5 * r) * (.82 + .24 * sin(PI * c)) + .16 * (noise(over ? x * 150 : x * 14, over ? y * 14 : y * 150) - .5) + .10 * noise(i * 3.3 + (over ? 9 : 0), j * 2.7)); };
  for (let y = 0, i = 0; y < n; y++) { for (let x = 0; x < n; x++, i += 4) { const u = x / n, v = y / n; b[i] = byte(bark(u, v)); b[i + 1] = byte(straw(u, v)); b[i + 2] = byte(grain(u, v)); b[i + 3] = byte(weave(u, v)); } if (y % 12 === 11) yield; }
  return texture(b, n, n);
}
// 地：红 扫帚一下一下划过的弧纹、绿 落叶、蓝 砂粒、透明 云（大片深浅都用它）
function* earth() {
  const n = 512, b = new Uint8Array(n * n * 4), litter = new Float32Array(n * n).fill(.20), sweep = new Float32Array(n * n).fill(.5); reseed(41);
  for (let k = 0; k < 760; k++) { // 一片一片叠上去：先掉的暗，后掉的亮
    const cx = rnd() * n, cy = rnd() * n, a = rnd() * 6.28, l = span(17, 34), w = l * span(.26, .42), tone = .26 + .5 * rnd() * (.35 + .65 * k / 760), c = cos(a), s = sin(a), R = Math.ceil(l) + 2;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const u = (c * x + s * y) / l, v = (c * y - s * x) / w; if (abs(u) >= 1) continue; const e = (1 - u * u) ** .8 * (1 - .25 * u); if (abs(v) > e) { if (abs(v) < e + .3) { const q = ((cy + y + 2 * n | 0) % n) * n + (cx + x + 2 * n | 0) % n; litter[q] *= .72; } continue; } litter[((cy + y + 2 * n | 0) % n) * n + (cx + x + 2 * n | 0) % n] = tone * (.82 + .24 * v) * (abs(v) < .07 ? 1.25 : 1 - .10 * (sin((u + abs(v) * .5) * 26) > .6)); }
    if (k % 40 === 39) yield;
  }
  for (let k = 0; k < 120; k++) { // 扫帚纹：每一下是半米多宽、一米多长的弧，里面十几道细槽
    const j = k * 5 % 9, cx = (k * 0.381966 % 1) * n, cy = (j + .5) / 9 * n + span(-14, 14), R = span(120, 170), a0 = span(-.30, .12) + (j % 2 ? PI : 0), len = span(.8, 1.15), wide = 52, phase = rnd() * 9;
    for (let r = -wide / 2; r < wide / 2; r += .7) for (let t = 0; t < len; t += .7 / R) { const a = a0 + t, x = floor(cx + cos(a) * (R + r) - R * cos(a0 + len / 2) + 4 * n) % n, y = floor(cy + sin(a) * (R + r) - R * sin(a0 + len / 2) + 4 * n) % n, e = smooth(0, .2, t / len) * smooth(1, .7, t / len) * smooth(0, .25, .5 - abs(r / wide)), g = .5 + .5 * sin(r * 1.35 + phase + noise(r * .8, k) * 4); sweep[y * n + x] += (.24 + .55 * g - sweep[y * n + x]) * e * .85; }
    if (k % 6 === 5) yield;
  }
  const cloud = wrap((x, y) => fbm(x * 7 + 11, y * 7 + 3)), sand = wrap((x, y) => .5 + .5 * (noise(x * 160, y * 160) - .5) + .42 * (noise(x * 64 + 9, y * 64) - .5) + .3 * (noise(x * 20, y * 20 + 5) - .5));
  for (let y = 0, i = 0; y < n; y++) { for (let x = 0; x < n; x++, i++) { b[i * 4] = byte(sweep[i]); b[i * 4 + 1] = byte(litter[i]); b[i * 4 + 2] = byte(sand(x / n, y / n)); b[i * 4 + 3] = byte(cloud(x / n, y / n)); } if (y % 24 === 23) yield; }
  return texture(b, n, n);
}
// 叶：四列两行，每格 256。0 娑罗属的一枝、1 大叶龙脑香、2 榄仁的细叶、3 竹叶、4 棕榈的一片（左右对称）、5 草、6 灌木的一枝、7 矮草
// 红 明暗、绿 透不透光（叶脉、叠着的地方不透）、蓝 冷暖
export const CELL = { shorea: 0, dipt: 1, fine: 2, bamboo: 3, palm: 4, grass: 5, shrub: 6, turf: 7 };
function* leaves() {
  const H = 256, W = 1024, N = 512, px = new Uint8Array(W * N * 4), cov = new Uint8Array(W * N); for (let i = 0; i < W * N; i++) px.set([96, 128, 128, 0], i * 4); reseed(907);
  const put = (cell, x, y, r, g, b) => { x = Math.round(x); y = Math.round(y); if (x < 3 || y < 3 || x > H - 4 || y > H - 4) return; const i = ((cell >> 2) * H + y) * W + (cell & 3) * H + x; px.set([min(255, r), min(255, max(20, g - cov[i] * 34)), b, 255], i * 4); if (cov[i] < 4) cov[i]++; };
  const leaf = (cell, x, y, a, l, w, tone, hue, { bend = 0, ribs = 7, tip = .75, vein = 1.22 } = {}) => { // 一片叶：中脉、一对对侧脉，半边亮半边暗
    const done = new Set(); let px0 = x, py0 = y; for (let t = 0; t < l; t += .5) { const k = t / l, q = a + bend * k, half = w * sin(PI * min(1, .06 + k ** tip * .94)) ** .85; px0 += cos(q) * .5; py0 += sin(q) * .5; for (let d = -half; d <= half; d += .5) { const X = Math.round(px0 - sin(q) * d), Y = Math.round(py0 + cos(q) * d), id = Y * 512 + X; if (done.has(id)) continue; done.add(id); const e = abs(d) / max(.6, half), rib = abs(((k * ribs - e * .55) % 1 + 1) % 1 - .5) < .10 && ribs ? 1 : 0, mid = abs(d) < .8 ? 1 : 0; put(cell, X, Y, tone * (d > 0 ? 1.07 : .86) * (mid ? vein : rib ? 1.10 : 1) * (.80 + .28 * k), (205 - 95 * mid - 40 * rib) * (1 - .2 * e), hue); } } };
  const twig = (cell, x, y, a, l, c = 66) => { for (let t = 0; t < l; t += .5) for (let d = -1; d <= 1; d++) put(cell, x + cos(a) * t - sin(a) * d, y + sin(a) * t + cos(a) * d, c, 40, 170); };
  // 一枝：几根小枝从下面散开，叶一左一右（灌木）
  const spray = (cell, stems, n, len, wide, o = {}) => { for (let s = 0; s < stems; s++) { const a = PI / 2 + (stems > 1 ? (s / (stems - 1) - .5) * (o.fan || 2.2) : 0) + span(-.12, .12), x0 = H / 2, y0 = 16, L = (o.long || 190) * (1 - .22 * abs(a - PI / 2)) * span(.88, 1.05); twig(cell, x0, y0, a, L); for (let i = 0; i < n; i++) { const t = (i + .7) / n, e = i % 2 ? 1 : -1, l = len * span(.8, 1.15) * (1 - .3 * t), tone = span(112, 196) * (.8 + .3 * t); leaf(cell, x0 + cos(a) * L * t, y0 + sin(a) * L * t, a + e * span(.62, 1.05) * (1 - .45 * t), l, l * wide, tone, span(70, 190), { bend: -e * span(.1, .5), ...o }); } leaf(cell, x0 + cos(a) * L, y0 + sin(a) * L, a, len * .85, len * wide * .8, 190, 120, o); } };
  // 一大枝：侧枝一左一右，侧枝上再长叶，叶小、缝多（树冠）
  function* bough(cell, twigs, n, len, wide, o = {}) { const P = (t) => [H / 2 + 14 * sin(t * 3.4 + cell), 6 + 186 * t]; for (let t = 0; t < 1; t += .004) { const [x, y] = P(t); for (let d = -1.5 * (1 - t); d <= 1.5 * (1 - t); d++) put(cell, x + d, y, 60, 30, 175); }
    for (let s = 0; s <= twigs; s++) { const t = (s + .4) / (twigs + .4), e = s % 2 ? 1 : -1, [x, y] = P(t), a = s === twigs ? PI / 2 : PI / 2 - e * span(.75, 1.25) * (1 - .35 * t), L = (s === twigs ? 26 : 112 * sin(PI * (.24 + .70 * t)) ** .8) * span(.85, 1.1), shade = span(.74, 1.12), hue = span(80, 180); twig(cell, x, y, a, L, 62);
      for (let i = 0; i < n; i++) { const k = (i + 1.1) / n, q = i % 2 ? 1 : -1, l = len * span(.72, 1.15); leaf(cell, x + cos(a) * L * k, y + sin(a) * L * k, a + q * span(.55, 1.15) * (1 - .4 * k), l, l * wide, min(236, span(118, 196) * shade), hue + span(-30, 30), { bend: -q * span(.1, .5), ...o }); } leaf(cell, x + cos(a) * L, y + sin(a) * L, a, len, len * wide, 196 * shade, hue, o); if (s % 5 === 4) yield; } }
  yield* bough(0, 12, 8, 29, .19, { ribs: 0 }); yield* bough(1, 9, 4, 42, .26, { ribs: 7 }); yield* bough(2, 16, 11, 18, .19, { ribs: 0 }); yield;
  for (let s = 0; s < 6; s++) { const a = PI / 2 + (s / 5 - .5) * 1.7, L = span(140, 205); twig(3, H / 2, 10, a, L, 90); for (let i = 0; i < 8; i++) { const t = (i + 1) / 8.4, e = i % 2 ? 1 : -1; leaf(3, H / 2 + cos(a) * L * t, 10 + sin(a) * L * t, a + e * span(.35, .85), span(46, 78), 5.6, span(120, 205), span(110, 200), { bend: -e * .35, ribs: 0, tip: .6 }); } } yield;
  twig(4, H / 2, 4, PI / 2, 244, 110); for (let i = 0; i < 46; i++) for (const e of [-1, 1]) { const t = (i + 1.5) / 48, l = 112 * sin(PI * (.10 + t * .80)) ** .7; leaf(4, H / 2, 4 + 240 * t, PI / 2 - e * (1.18 - .55 * t), l, 4.4, span(110, 200), span(80, 150), { bend: e * .22, ribs: 0, tip: .5, vein: 1 }); } yield;
  for (let k = 0; k < 74; k++) { const x0 = H / 2 + span(-54, 54), a = PI / 2 - (x0 - H / 2) * .009 + span(-.28, .28), l = span(96, 236); leaf(5, x0, 4, a, l, 2.7, span(84, 205), span(120, 235), { bend: (a > PI / 2 ? 1 : -1) * span(.1, .75), ribs: 0, tip: .42, vein: 1 }); } yield;
  spray(6, 5, 6, 56, .42, { fan: 2.5, ribs: 9 }); yield;
for (let k = 0; k < 90; k++) { const x0 = H / 2 + span(-92, 92), a = PI / 2 - (x0 - H / 2) * .006 + span(-.4, .4); leaf(7, x0, 4, a, span(50, 150), 3.4, span(84, 200), span(90, 215), { bend: (a > PI / 2 ? 1 : -1) * span(.2, 1.1), ribs: 0, tip: .42, vein: 1 }); } yield;
  // 边上的颜色往外渗几格：缩小的时候不会带进底色
  for (let pass = 0; pass < 5; pass++) { const a = cov.slice(); for (let y = 1; y < N - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (a[i]) continue; const q = a[i - 1] ? i - 1 : a[i + 1] ? i + 1 : a[i - W] ? i - W : a[i + W] ? i + W : -1; if (q >= 0) { px[i * 4] = px[q * 4]; px[i * 4 + 1] = px[q * 4 + 1]; px[i * 4 + 2] = px[q * 4 + 2]; cov[i] = 1; } } yield; }
  return texture(px, W, N, { repeat: false, aniso: 1 });
}
// 光：红 树冠漏下来的光（沿太阳的方向投到地面高度的座标）、绿 地上的影子（房舍、树干，只给地面用）、蓝 沙地（.5 是边）、透明 小径（.5 是边）
function* light() {
  const n = 1024, m = 230, b = new Uint8Array(n * n * 4), at = (i, k) => (i + .5) / k * SIZE - SIZE / 2, sand = new Float32Array(m * m), trail = new Float32Array(m * m), shade = new Float32Array(n * n).fill(1);
  for (let j = 0; j < m; j++) { for (let i = 0; i < m; i++) { const x = at(i, m), z = at(j, m); sand[j * m + i] = max(-4, min(12, toSand(x, z))); trail[j * m + i] = min(8, toTrail(x, z)); } if (j % 6 === 5) yield; }
  const read = (a, i, j) => { const u = max(0, min(m - 1.001, (i + .5) / n * m - .5)), v = max(0, min(m - 1.001, (j + .5) / n * m - .5)), x = floor(u), y = floor(v), f = u - x, g = v - y, q = y * m + x; return (a[q] * (1 - f) + a[q + 1] * f) * (1 - g) + (a[q + m] * (1 - f) + a[q + m + 1] * f) * g; };
  const px = (v) => (v + SIZE / 2) / SIZE * n - .5, blot = (x, z, r, k) => { const R = r * n / SIZE, X = px(x), Y = px(z), e = R + 1.5; for (let j = max(0, floor(Y - e)); j <= min(n - 1, Y + e); j++) for (let i = max(0, floor(X - e)); i <= min(n - 1, X + e); i++) { const d = smooth(R + 1.2, R - .8, hypot(i - X, j - Y)); if (d > 0) shade[j * n + i] = min(shade[j * n + i], 1 - k * d); } };
  for (const t of TREES) { for (let y = 0, d = max(.12, t.r * .5); y < 22; y += d) blot(t.x - DX * y, t.z - DZ * y, t.r * (1 - y / 40) + .02, .86 * (1 - y / 30)); for (const [k, d] of [[2.6, .16], [2.0, .34], [1.6, .55]]) blot(t.x, t.z, t.r * k + .1, d); } yield; // 树干的长影，越远越虚
  const roof = (x, z, hx, hz, y0, y1) => { for (let j = 0; j < n; j++) { const Z = at(j, n); if (abs(Z - z) > 14) continue; for (let i = 0; i < n; i++) { const X = at(i, n); if (abs(X - x) > 18) continue; for (let y = y0; y <= y1; y += .3) { const s = 1 - (y - y0) / (y1 - y0 + .01) * .9, d = max(abs(X + DX * y - x) - hx, abs(Z + DZ * y - z) - hz * s); if (d < .12) { shade[j * n + i] = min(shade[j * n + i], clamp(.10 + .9 * smooth(-.12, .12, d))); break; } } } } };
  for (const r of roofs()) { roof(r.x, r.z, r.hx, r.hz, r.eave, r.ridge); yield; } for (const [x, z] of HALL_POSTS) for (let y = 0; y < HALL.eave; y += .1) blot(x - DX * y, z - DZ * y, .09, .7);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = at(i, n), z = at(j, n), w = toWalk(x, z), s = min(read(sand, i, j), w), t = read(trail, i, j), q = (j * n + i) * 4;
      // 沿着太阳的方向拉长一点的光斑：大的是冠和冠之间的缝，小的是叶缝
      const a = (x * .85 - z * .35), c = (x * .35 + z * .85), big = noise(a * .10 + 7, c * .17 + 3) * .6 + noise(a * .23 + 40, c * .36) * .4, small = noise(a * .9 + 5, c * 1.25) * .6 + noise(a * 2.3, c * 2.9 + 8) * .4, open = max(smooth(3, -2.6, s) * .20, smooth(1.4, 0, w) * .16, smooth(2.4, .4, t) * .07);
      b[q] = byte(clamp(smooth(.50, .60, big + open) * smooth(.30, .52, small + open * 1.6) + .5 * smooth(.62, .72, small) * smooth(.36, .5, big))); b[q + 1] = byte(shade[j * n + i]); b[q + 2] = byte(clamp(.5 - s * .22)); b[q + 3] = byte(clamp(.5 - (t - .85) * .5));
    }
    if (j % 10 === 9) yield;
  }
  const t = texture(b, n, n, { repeat: false, aniso: 1 }); t.userData = { data: b, n }; return t;
}
export function* textures(low = false) { const a = yield* stuff(), b = yield* earth(), c = yield* leaves(), d = yield* light(); return { stuff: a, earth: b, leaf: c, light: d }; }
// 站在这里照得到多少太阳：访客的亮暗、光柱放在哪里都问它
// 草丛底下一圈暗：画进同一张图的影子里，挨着的几丛连成一片。list：[{x, z, s}]，r 多大、k 多暗。要在图送进显卡以前
export function* stain(t, list, r, k) {
  const { data, n } = t.userData; let c = 0;
  for (const q of list) {
    const R = r * q.s * n / SIZE, X = (q.x + SIZE / 2) / SIZE * n - .5, Y = (q.z + SIZE / 2) / SIZE * n - .5;
    for (let j = max(0, floor(Y - R)); j <= min(n - 1, Y + R); j++) for (let i = max(0, floor(X - R)); i <= min(n - 1, X + R); i++) { const d = smooth(R, R * .25, hypot(i - X, j - Y) * (.85 + .3 * noise(i * .9, j * .9))), a = (j * n + i) * 4 + 1; if (d > 0) data[a] = max(min(data[a], 92), data[a] * (1 - k * d)); }
    if (++c % 60 === 59) yield;
  }
}
export const sunAt = (t, x, y, z) => { const { data, n } = t.userData, i = floor((x - DX * y + SIZE / 2) / SIZE * n), j = floor((z - DZ * y + SIZE / 2) / SIZE * n); return i < 0 || j < 0 || i >= n || j >= n ? 0 : data[(j * n + i) * 4] / 255 * (y < 2 ? data[(j * n + i) * 4 + 1] / 255 : 1); };

// 屋顶盖住的一片：檐口高、脊高，东西、南北各多宽
export const roofs = () => [{ x: HALL.x, z: HALL.z, hx: HALL.hw + HALL.out, hz: HALL.hd + HALL.out * .8, eave: HALL.eave - .25, ridge: HALL.ridge, along: 'z' },
  ...KUTIS.map((k) => { const [x, z] = toWorld(k, 0, 0), a = KUTI.hw + KUTI.out, b = KUTI.front + .5, side = k.face === 's'; return { x, z, hx: side ? a : b, hz: side ? b : a, eave: KUTI.rise + KUTI.eave - .2, ridge: KUTI.rise + KUTI.ridge, along: side ? 'z' : 'x' }; }),
  ...LATRINES.map((p) => ({ x: p.x, z: p.z, hx: p.r + .3, hz: p.r + .3, eave: 1.9, ridge: 1.95, along: 'z' }))];

// ---------- 光和雾 ----------
export const HAZE = 0x9db4a4, GLOW = 0xf6dca2, DEEP = 0x4f6a5c;
export const uniforms = (tex) => ({ stuffMap: { value: tex.stuff }, earthMap: { value: tex.earth }, leafMap: { value: tex.leaf }, lightMap: { value: tex.light }, tick: { value: 0 }, peek: { value: new T.Vector4(0, 0, 0, 0) } });
export const LIGHT = { sun: [3.5, 2.75, 1.66], sky: [.50, .66, .66], bounce: [.19, .20, .10] };
const ROOFS = roofs(), v3 = (a) => `vec3(${a.map(f3).join()})`, v4 = (r) => `vec4(${[r.x, r.z, r.hx, r.hz].map(f3).join()})`;
// 镜头和人之间的东西：只挖开真的挡住人的那一块（从镜头张开、到人身上刚好一个人大的锥），边上一窄圈网点；贴着镜头的也化掉。peek.w 开多大：1 是一个人，在茅篷里大一些
const PEEK = `if(peek.w>.5){ vec3 ab=peek.xyz-cameraPosition, ap=wpos-cameraPosition; float t=dot(ap,ab)/dot(ab,ab), g=${DOTS};
      if(t>0.&&t<.9){ vec3 o=ap-ab*t; if(length(vec2(length(o.xz)/(.50*t+.05),o.y/(.98*t+.05)))<peek.w*(1.+.22*g)) discard; } if(length(ap)<.45+.35*g) discard; }\n`;
const COMMON = `
const vec3 SUN=vec3(${[SUN.x, SUN.y, SUN.z].map(f3).join()}), HAZE=${glsl(HAZE)}, GLOW=${glsl(GLOW)}, DEEP=${glsl(DEEP)}, SUNLIGHT=${v3(LIGHT.sun)}, SKY=${v3(LIGHT.sky)}, BOUNCE=${v3(LIGHT.bounce)};
// 雾：越低越浓，往太阳那边金，背着太阳青
vec3 air(vec3 v){ float s=max(0.,dot(v,SUN)); return mix(mix(DEEP*1.25,HAZE,.55+.45*v.y+.35*s),GLOW*1.22,pow(s*.5+.5,7.)*.86+pow(s,24.)*.3); }
float haze(vec3 w,float d){ float low=exp(-max(0.,(w.y+cameraPosition.y)*.5)*.16); return 1.-exp(-pow(d*(.0088+.0072*low),1.45)); }
vec2 sunUv(vec3 w){ return (w.xz-vec2(${f3(DX)},${f3(DZ)})*w.y)/${f3(SIZE)}+.5; }
`;
const END = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// kd：每个面是什么（整数）。0 木、1 竹、2 干草、3 编竹、4 陶、5 布、6 树皮、7 石和土、8 黑铁（钵）、9 自己发光
export const KIND = { wood: 0, bamboo: 1, thatch: 2, weave: 3, clay: 4, cloth: 5, bark: 6, stone: 7, iron: 8, glow: 9 };
export function materials(U, low) {
  const make = (name, vertexShader, fragmentShader, o = {}) => { const m = new T.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, ...o }); m.name = name; m.toneMapped = true; return m; };
  const AT = `vec4 q=vec4(p,1.); vec3 n=normal;
    #ifdef USE_INSTANCING
      q=instanceMatrix*q; n=mat3(instanceMatrix)*n;
    #endif
    wpos=q.xyz;`, TINT = `
    #ifdef USE_INSTANCING_COLOR
      col*=instanceColor;
    #endif
    `;
  // 房舍、器物、树干：一个着色器
  const solid = make('solid', `attribute float kind; varying vec3 col,wpos,nrm; varying vec2 vUv; varying float kd; ${SWAP_VERT.head}
    void main(){ vec3 p=position; ${AT} nrm=n; col=color; ${TINT} vUv=uv; kd=kind; ${SWAP_VERT.body} gl_Position=projectionMatrix*viewMatrix*q; }`,
  `uniform sampler2D stuffMap,earthMap,lightMap; varying vec3 col,wpos,nrm; varying vec2 vUv; varying float kd; ${SWAP_FRAG.head} ${COMMON}
    // 屋檐挡不挡得住太阳：沿太阳的方向走到檐口那么高，还在屋顶底下就晒不到。under：在檐下、屋里有多深
    vec2 roofed(vec3 w,float lift){ vec4 r; float e,f,g,t; ${ROOFS.map((o, i) => `${i ? 'else ' : ''}if(abs(w.x-(${f3(o.x)}))<${f3(o.hx + 1)}&&abs(w.z-(${f3(o.z)}))<${f3(o.hz + 1)}){ r=${v4(o)}; e=${f3(o.eave)}; g=${f3(o.ridge - o.eave)}; t=${o.along === 'z' ? 'abs(w.x-r.x)/r.z' : 'abs(w.z-r.y)/r.w'}; }`).join('\n      ')} else return vec2(1.,0.);
      float up=e-w.y; if(up<0.) return w.y<e+g*(1.-t)+lift&&abs(w.x-r.x)<r.z&&abs(w.z-r.y)<r.w?vec2(0.,1.):vec2(1.,0.); vec2 a=abs(w.xz+SUN.xz/SUN.y*max(0.,up)-r.xy)-r.zw, b=abs(w.xz-r.xy)-r.zw; float in_=smoothstep(.15,-1.3,max(b.x,b.y)); return vec2(smoothstep(-.10,.10,max(a.x,a.y)),in_); }
    void main(){ ${PEEK} ${SWAP_FRAG.body} float dist=distance(cameraPosition,wpos), k=floor(kd+.5); vec3 N=normalize(nrm), V=(cameraPosition-wpos)/dist; if(!gl_FrontFacing) N=-N;
      vec2 s=k==6.?vec2(.9,.42):k==2.?vec2(.8,.6):k==3.?vec2(2.3):k==4.?vec2(.5):vec2(1.4,.5); vec4 t=texture2D(stuffMap,vUv*s), c=texture2D(earthMap,vec2(wpos.x+wpos.y*.37,wpos.z+wpos.y*.71)*.13), c2=texture2D(earthMap,vec2(wpos.x-wpos.z,wpos.y*.31)*.41+.3);
      float h=k==6.?t.r:k==2.?t.g:k==3.?t.a:k==5.?.55+.1*t.b:k==4.||k==7.||k==8.?.45+.3*c2.b:t.b, bump=k==6.?.020:k==2.?.009:k==3.?.010:k==4.||k==5.?.003:.007, near_=1.-smoothstep(4.,14.,dist);
      { vec3 dx=dFdx(wpos), dy=dFdy(wpos), r1=cross(dy,N), r2=cross(N,dx); float det=dot(dx,r1), hx=dFdx(h), hy=dFdy(h); N=normalize(abs(det)*N-sign(det)*(hx*r1+hy*r2)*bump*near_); }
      vec3 base=col*(k==6.?.34+1.18*h:k==5.?.86+.25*h:.46+.98*h)*(.74+.50*c.a); float up=N.y, wet=smoothstep(.40,.66,c.a*.6+c2.a*.4), gloss=0.;
      if(k==6.){ float moss=smoothstep(.46,.70,c2.a*.55+c.a*.35+.22*smoothstep(3.2,.0,wpos.y)+.16*dot(N,vec3(-.7,.2,.5))); base=mix(base,vec3(.085,.125,.040)*(.5+1.1*h),moss*.62); float run=texture2D(earthMap,vec2(atan(nrm.x,nrm.z)*.55,wpos.y*.035+.2)).a; base*=mix(1.,.46,smoothstep(.48,.62,run)); base=mix(base,vec3(.34,.36,.30),smoothstep(.60,.72,texture2D(earthMap,vUv*.8+.5).a*.6+c2.b*.4)*.30*(1.-moss)); gloss=.22*smoothstep(.48,.62,run); } // 青苔、雨水流过的湿痕、地衣
      else if(k==2.){ base*=mix(vec3(1.),vec3(.82,.90,1.02),smoothstep(.35,.7,c.a)); base=mix(base,base*vec3(.46,.46,.50),wet*.8*smoothstep(-.1,.5,up)); base=mix(base,vec3(.10,.125,.05),smoothstep(.60,.74,c2.a)*.4*smoothstep(.1,.6,up)); gloss=.05; }
      else if(k==4.){ base*=mix(1.,.55,smoothstep(.42,.62,texture2D(earthMap,vec2(atan(nrm.x,nrm.z)*.3,wpos.y*.12)).a)); gloss=.25; }
      else if(k==8.) gloss=.5; else if(k<2.){ if(k==1.){ float nd=fract(vUv.y*2.9); base*=mix(1.,.55,smoothstep(.035,.0,abs(nd-.5)))*mix(1.,1.28,smoothstep(.05,.02,abs(nd-.44))); } base*=mix(1.,.66,wet*smoothstep(.2,.8,up)); gloss=.10+.16*wet*smoothstep(.4,.9,up); }
      vec2 roof=roofed(wpos,k<2.?.14:-.10); if(k==2.&&up<.12) roof=vec2(0.,up<-.05?1.:.5); float sun=texture2D(lightMap,sunUv(wpos)).r; if(k!=6.) sun=max(sun,smoothstep(6.5,3.,distance(wpos.xz,vec2(1.5,0.)))*.75); sun*=roof.x; float lit=max(0.,dot(N,SUN));
      if(k==5.) lit=lit*.6+.36*max(0.,-dot(N,SUN)); // 薄布透光
      float inside=roof.y, ground=smoothstep(1.6,.0,wpos.y); vec3 amb=mix(BOUNCE,SKY,.5+.5*up)*(.62+.30*smoothstep(0.,14.,wpos.y))*(1.-.62*inside)*(1.-.25*ground); amb+=vec3(.42,.27,.12)*inside*(.25+.75*max(0.,.6-.4*up))*.42; // 檐下暗，地板反上来一点暖
      vec3 c3=base*(amb+SUNLIGHT*sun*lit); vec3 H=normalize(V+SUN); float fr=.04+.96*pow(1.-max(0.,dot(N,V)),5.); c3+=gloss*(air(reflect(-V,N))*fr*(1.-.7*inside)+SUNLIGHT*sun*pow(max(0.,dot(N,H)),44.)*.5);
      { vec3 L=vec3(${f3(-2.05)},${f3(HALL.rise + .78)},0.)-wpos; float d2=dot(L,L); if(d2<16.) c3+=base*vec3(1.5,.72,.24)*(.35+.65*max(0.,dot(N,L)/sqrt(d2)))*.40/(.55+d2)*(1.-smoothstep(9.,16.,d2)); } // 供台上一盏油灯
      if(k==9.) c3=col*2.4; gl_FragColor=vec4(mix(c3,air(-V),haze(wpos,dist)),1.); ${END}`, { side: T.DoubleSide, vertexColors: true });
  // 地面
  const ground = make('ground', `varying vec3 wpos,nrm; void main(){ wpos=position; nrm=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
  `uniform sampler2D earthMap,lightMap; varying vec3 wpos,nrm; ${COMMON}
    void main(){ float dist=distance(cameraPosition,wpos); vec3 V=(cameraPosition-wpos)/dist; vec2 p=wpos.xz; vec4 m=texture2D(lightMap,p/${f3(SIZE)}+.5), big=texture2D(earthMap,p*.021), mid=texture2D(earthMap,p*.115+.37), e=texture2D(earthMap,mat2(.8,.6,-.6,.8)*p*.44);
      vec4 f=texture2D(earthMap,p*.45); float fade=smoothstep(9.,34.,dist), sand=smoothstep(.42,.54,m.b+(mid.b-.5)*.05+(f.g-.4)*.05), way=smoothstep(.34,.60,m.a+(mid.a-.5)*.34)*(1.-sand);
      float wetness=clamp(.62+(big.a-.5)*1.5+(mid.a-.5)*.7,0.,1.);
      vec3 grit=mix(vec3(.41,.290,.170),vec3(.235,.155,.086),wetness*.8)*(.70+.62*f.b); vec3 swept=grit*(1.+(f.r-.5)*.95*(1.-fade*.6)); swept=mix(swept,vec3(.40,.24,.09)*(.5+f.g),smoothstep(.74,.80,e.g)*.5*(1.-fade)); // 扫过还落下几片
      vec3 dirt=grit*vec3(.74,.68,.60)*(.74+.5*e.b); dirt=mix(dirt,vec3(.30,.18,.075)*(.4+1.3*e.g),smoothstep(.42,.60,e.g)*.45);
      float hue=mid.a*.6+big.a*.4; vec3 brown=mix(vec3(.205,.118,.052),vec3(.355,.225,.095),smoothstep(.36,.62,hue)), floor_=brown*(.22+1.75*e.g)*(.72+.55*f.g); floor_=mix(floor_,vec3(.42,.33,.12)*(.3+1.3*f.g),smoothstep(.56,.70,f.g)*.45);
      float green=smoothstep(.44,.62,big.a*.55+mid.a*.45+.05*(f.b-.5)); floor_=mix(floor_,mix(vec3(.060,.105,.030),vec3(.165,.205,.055),mid.b)*(.42+1.1*e.b),green*.72);
      vec3 base=mix(mix(floor_,dirt,way),swept,sand);
      vec3 N=normalize(nrm+vec3(f.r-.5,0.,e.g-.45)*.30*(1.-fade)); float pud=smoothstep(.69,.72,big.b*.25+mid.a*.55+e.a*.25)*(way*.9+.25*(1.-sand))*(1.-.0*fade); if(pud>0.){ N=mix(N,vec3(0.,1.,0.),pud); base=mix(base,base*vec3(.34,.36,.36),pud); } // 小水洼
      float sun=m.r*m.g, lit=max(0.,dot(N,SUN)); vec3 c=base*(mix(BOUNCE,SKY,.86)*(.50+.24*sand+.10*m.r)*(.55+.45*m.g)+SUNLIGHT*sun*lit);
      float fr=.03+.97*pow(1.-max(0.,dot(N,V)),5.), shine=mix(.10+.34*wetness*(way+sand*.5),.7,pud); vec3 R=reflect(-V,N); c+=air(R)*fr*shine*(.35+.65*m.g)+SUNLIGHT*sun*pow(max(0.,dot(R,SUN)),mix(18.,160.,pud))*shine*.40;
      gl_FragColor=vec4(mix(c,air(-V),haze(wpos,dist)),1.); ${END}`);
  // 叶：颜色大多在顶点上算好，每一点只取一次图。color：红 深浅（在冠里面就暗）、绿 冷暖、蓝 迎着太阳的多少；flex 随风动多少
  const leaf = make('leaf', `attribute float flex; uniform float tick; uniform sampler2D lightMap; varying vec2 vUv; varying vec3 wpos,lit,back,fogc; varying vec2 far; ${SWAP_VERT.head} ${COMMON}
    void main(){ vec3 p=position; ${AT} n=normalize(n); float a=wpos.x*.31+wpos.z*.23; q.xyz+=max(0.,flex)*vec3(sin(tick*.9+a),.45*sin(tick*1.3+a*1.7),cos(tick*.7+a*1.3))*.045; wpos=q.xyz; ${SWAP_VERT.body}
      vec3 col=color; float warm=col.g; vec3 tone=vec3(1.);
      #ifdef USE_INSTANCING_COLOR
        tone=instanceColor;
      #endif
      vec3 green=mix(vec3(.052,.115,.052),vec3(.185,.235,.040),warm)*tone, thru=mix(vec3(.20,.42,.07),vec3(.62,.66,.09),warm)*tone; if(flex<0.){ green=mix(vec3(.15,.075,.030),vec3(.40,.235,.085),warm); thru=green*.4; } // 负的是落在草脚的枯叶
      vec3 toCam=cameraPosition-wpos; float d=length(toCam); vec3 V=toCam/d; float sun=wpos.y<7.?texture2D(lightMap,sunUv(wpos)).r*col.b:col.b*(.35+.65*smoothstep(.40,.62,fract(sin(dot(floor(wpos.xz*.45),vec2(12.9,78.2)))*43758.5)));
      float face=dot(n,SUN); lit=green*(mix(BOUNCE,SKY,.5+.5*n.y)*(.36+.86*col.r)+SUNLIGHT*sun*(.20+.80*max(0.,face))*.8); back=thru*(SUNLIGHT*sun*(.16+.60*pow(max(0.,-dot(V,SUN)),3.))+SKY*(.20+.55*smoothstep(-.1,-.9,V.y))*col.r); // 透过来的光：迎着太阳看、抬头看最亮
      vUv=uv; fogc=air(-V); far=vec2(haze(wpos,d),mix(.46,.42,smoothstep(8.,60.,d))); gl_Position=projectionMatrix*viewMatrix*q; }`,
  `uniform sampler2D leafMap; varying vec2 vUv; varying vec3 wpos,lit,back,fogc; varying vec2 far; ${SWAP_FRAG.head}
    void main(){ vec4 t=texture2D(leafMap,vUv,-.8); if(t.a<far.y) discard; ${PEEK} ${SWAP_FRAG.body} vec3 cool=mix(vec3(.82,1.,1.12),vec3(1.16,1.02,.80),t.b); gl_FragColor=vec4(mix((lit*(.30+1.55*t.r)+back*t.g*(.5+t.r))*cool,fogc,far.x),1.); ${END}`, { side: T.DoubleSide, vertexColors: true });
  return { solid, ground, leaf };
}
export { COMMON, END, DOTS };
