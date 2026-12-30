// 静山寺 · 桑奇塔门上的浮雕（#771）：一张高度图，算出明暗和法线两张贴图，斜光一照就有起伏。
// 题材照 docs/sutra/places/sanchi.md 第四节（Marshall、Guide 逐面的说明），构图是设计，不照任何照片。
// 那时不刻佛像：只有菩提树、空座、法轮、足迹、伞、塔。马上没有太子，只有伞；礼拜的是诸天和人。
import * as T from '../vendor/three.module.min.js';

// 每一格在图上的位置：[x0, y0, 宽, 高]，以 1024 为全宽，y 从下往上
const S = 1024;
export const CELLS = {
  wheel: [0, 0, 1024, 112], leaving: [0, 112, 1024, 112], seven: [0, 224, 1024, 112], offering: [0, 336, 1024, 112], lotus: [0, 448, 1024, 112], garland: [0, 560, 1024, 112],
  bodhi: [0, 672, 170, 234], jeta: [170, 672, 170, 234], descent: [340, 672, 170, 234], pillar: [510, 672, 170, 234], feet: [680, 672, 170, 234], stupa: [850, 672, 170, 234],
  plain: [0, 906, 240, 118], volute: [240, 906, 118, 118], rosette: [358, 906, 118, 118], fence: [476, 906, 270, 118], vine: [746, 906, 278, 118],
};
export const uvIn = (cell, u, v) => { const [x, y, w, h] = CELLS[cell]; return [(x + 1.5 + u * (w - 3)) / S, (y + 1.5 + v * (h - 3)) / S]; };

// 先给两张空的（可以先编译材质），relief 算好了再写进去
export const reliefMaps = (n) => [0, 0].map(() => { const t = new T.DataTexture(new Uint8Array(n * n * 4), n, n); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; return t; });
export function* relief(maps) {
  const n = maps[0].image.width;
  const H = new Float32Array(n * n), k = n / S; let box = CELLS.plain;
  const noise = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  // 画一笔：在外框里逐点取 d（0 在中心、1 在边上），鼓起来，边上圆
  const mark = (x0, y0, x1, y1, amp, d, flat = 0) => {
    const a = Math.max(0, Math.floor((box[0] + Math.max(0, x0)) * k)), b = Math.min(n - 1, Math.ceil((box[0] + Math.min(box[2], x1)) * k)), c = Math.max(0, Math.floor((box[1] + Math.max(0, y0)) * k)), e = Math.min(n - 1, Math.ceil((box[1] + Math.min(box[3], y1)) * k));
    for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) { const q = d((i + .5) / k - box[0], (j + .5) / k - box[1]); if (q >= 1) continue; const v = amp * (flat ? Math.min(1, (1 - q) / flat) : Math.sqrt(1 - q * q)), p = j * n + i; if (v > H[p]) H[p] = v; }
  };
  const oval = (x, y, rx, ry, amp, rot = 0) => { const c = Math.cos(rot), s = Math.sin(rot), r = Math.max(rx, ry); mark(x - r, y - r, x + r, y + r, amp, (p, q) => { const u = (p - x) * c + (q - y) * s, v = (q - y) * c - (p - x) * s; return Math.hypot(u / rx, v / ry); }); };
  const limb = (x0, y0, x1, y1, r0, r1, amp) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1, r = Math.max(r0, r1); mark(Math.min(x0, x1) - r, Math.min(y0, y1) - r, Math.max(x0, x1) + r, Math.max(y0, y1) + r, amp, (p, q) => { const t = Math.max(0, Math.min(1, ((p - x0) * dx + (q - y0) * dy) / l)); return Math.hypot(p - x0 - dx * t, q - y0 - dy * t) / (r0 + (r1 - r0) * t); }); };
  const slab = (x0, y0, x1, y1, amp) => mark(x0, y0, x1, y1, amp, (p, q) => 1 - Math.min(p - x0, x1 - p, q - y0, y1 - q) / 3, .6);
  const hoop = (x, y, r, w, amp) => mark(x - r - w, y - r - w, x + r + w, y + r + w, amp, (p, q) => Math.abs(Math.hypot(p - x, q - y) - r) / w);
  // ---- 人、树、马、象、塔、伞 ----
  const person = (x, y, h, way = 0, amp = .62, arms = 'pray') => { // way：朝哪边（-1 左、1 右）
    const u = h / 7; limb(x - u * .5, y, x - u * .3, y + u * 2.9, u * .42, u * .62, amp * .8); limb(x + u * .55, y, x + u * .35, y + u * 2.9, u * .42, u * .62, amp * .8); limb(x, y + u * 2.9, x, y + u * 4.6, u * .86, u * .98, amp); oval(x + way * u * .15, y + u * 5.75, u * .68, u * .82, amp * 1.05); oval(x - way * u * .2, y + u * 6.5, u * .8, u * .5, amp); // 头巾
    if (arms === 'pray') { limb(x - u, y + u * 4.5, x - u * .3 + way * u * .9, y + u * 3.7, u * .34, u * .3, amp * 1.08); limb(x + u, y + u * 4.5, x + u * .3 + way * u * .9, y + u * 4, u * .34, u * .3, amp * 1.08); oval(x + way * u * 1.1, y + u * 4.2, u * .34, u * .5, amp * 1.1); } else { limb(x - u, y + u * 4.4, x - u * 1.5, y + u * 5.8, u * .32, u * .26, amp); limb(x + u, y + u * 4.4, x + u * 1.4, y + u * 3, u * .34, u * .28, amp); }
  };
  const canopy = (x, y, w, amp = .7) => { mark(x - w, y - 2, x + w, y + w * .62, amp, (p, q) => (q < y ? 2 : Math.hypot((p - x) / w, (q - y) / (w * .55)))); limb(x - w, y, x + w, y, 1.8, 1.8, amp); limb(x, y + w * .5, x, y + w * .8, 2, 1.4, amp); };
  const parasol = (x, y, h, w) => { limb(x, y, x, y + h, 1.4, 1.4, .5); canopy(x, y + h, w); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) oval(x + s * (w * .8 + i * 2.6), y + h - 3 - i * 3.4, 2.3, 1.9, .4); };
  const tree = (x, y, h, seed = 1, w = h * .36) => { limb(x, y, x, y + h * .5, h * .035, h * .03, .55); for (let i = 0; i < 26; i++) { const a = i * 2.39996 + seed, r = Math.sqrt((i + .5) / 26); limb(x, y + h * .46, x + Math.cos(a) * r * w * .7, y + h * .70 + Math.sin(a) * r * h * .22, 1, 1, .34); oval(x + Math.cos(a) * r * w, y + h * .71 + Math.sin(a) * r * h * .27, h * .062, h * .048, .52 + .18 * noise(i, seed), a); oval(x + Math.cos(a) * r * w + 1, y + h * .71 + Math.sin(a) * r * h * .27, h * .02, h * .045, .74, a); } };
  const seat = (x, y, w, h) => { slab(x - w, y, x + w, y + h * .24, .62); slab(x - w * .82, y + h * .22, x + w * .82, y + h * .78, .5); slab(x - w, y + h * .76, x + w, y + h, .72); };
  const chaitya = (x, y, w) => { slab(x - w, y, x + w, y + w * .28, .5); mark(x - w, y + w * .26, x + w, y + w * 1.2, .8, (p, q) => (q < y + w * .27 ? 2 : Math.hypot((p - x) / (w * .9), (q - y - w * .27) / (w * .84)))); slab(x - w * .3, y + w * 1.08, x + w * .3, y + w * 1.34, .6); limb(x, y + w * 1.3, x, y + w * 1.66, 1.3, 1.3, .6); canopy(x, y + w * 1.62, w * .34); for (let i = -4; i <= 4; i++) limb(x + i * w * .22, y + 1, x + i * w * .22, y + w * .24, 1, 1, .68); };
  const wheel = (x, y, r) => { hoop(x, y, r * .88, r * .13, .82); oval(x, y, r * .2, r * .2, .9); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; limb(x + Math.cos(a) * r * .16, y + Math.sin(a) * r * .16, x + Math.cos(a) * r * .82, y + Math.sin(a) * r * .82, r * .045, r * .06, .62); } };
  const beast = (x, y, h, d, kind) => { // d：头朝哪边
    const u = h / 10, X = (v) => x + d * v * u, deer = kind === 'deer', leg = deer ? .32 : .55; if (kind === 'elephant') { oval(X(0), y + u * 5.9, u * 4.6, u * 3.2, .8); oval(X(4.7), y + u * 7.1, u * 2.1, u * 2.3, .9); limb(X(6.2), y + u * 6.6, X(7.4), y + u * 2.4, u * .95, u * .5, .82); limb(X(7.4), y + u * 2.4, X(8.6), y + u * 2.9, u * .5, u * .36, .8); oval(X(3.5), y + u * 6.9, u * 1.2, u * 1.9, 1); limb(X(6), y + u * 5.4, X(7.7), y + u * 4.6, u * .3, u * .2, .98); for (const v of [-3.1, -1.6, 1.6, 3]) limb(X(v), y, X(v), y + u * 4, u * .85, u * 1.05, .68); return; }
    oval(X(0), y + u * 5.4, u * 3.7, u * (deer ? 1.5 : 1.9), .74); limb(X(2.9), y + u * 5.8, X(4.7), y + u * 9, u * 1.25, u * .75, .78); limb(X(4.6), y + u * 9.1, X(6.4), y + u * 8, u * .8, u * .5, .86); for (const [a, b] of [[-3, -3.5], [-2.2, -1.8], [2.4, 1.9], [3, 4]]) limb(X(a), y + u * 5, X(b), y, u * leg * 1.5, u * leg, .6); limb(X(-3.6), y + u * 6, X(-4.8), y + u * 3, u * .4, u * .3, .5); if (deer) for (const v of [3.9, 4.8]) limb(X(4.4), y + u * 9.5, X(v), y + u * 12, u * .24, u * .16, .6); else for (let i = 0; i < 5; i++) oval(X(3 + i * .42), y + u * (7.2 + i * .62), u * .5, u * .42, .92);
  };
  const soles = (x, y, h) => { for (const s of [-1, 1]) { limb(x + s * h * .2, y + h * .14, x + s * h * .22, y + h * .72, h * .12, h * .16, .55); for (let i = 0; i < 5; i++) oval(x + s * (h * .08 + i * h * .068), y + h * (.93 - .02 * i), h * .034, h * .06, .62); hoop(x + s * h * .21, y + h * .46, h * .07, h * .022, .95); oval(x + s * h * .21, y + h * .46, h * .022, h * .022, .95); } };
  const flower = (x, y, r, petals = 12) => { for (let i = 0; i < petals; i++) { const a = i * Math.PI * 2 / petals; oval(x + Math.cos(a) * r * .62, y + Math.sin(a) * r * .62, r * .4, r * .17, .66, a); } oval(x, y, r * .27, r * .27, .9); };
  const cell = (name) => { box = CELLS[name]; }, rim = () => { const [, , w, h] = box; for (const y of [3, h - 3]) limb(0, y, w, y, 3.2, 3.2, .8); };

  // ---- 横梁 ----
  cell('wheel'); rim(); seat(512, 8, 44, 30); wheel(512, 70, 32); parasol(512, 92, 0, 15); // 初转法轮：轮在座上，群鹿，两端各有树座
  for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) beast(512 + s * (84 + i * 43), 8 + (i % 2) * 14, 40 + (i % 3) * 5, i % 3 === 2 ? s : -s, 'deer'); person(512 + s * 56, 40, 56, -s); tree(512 + s * 432, 8, 98, 3 + s); seat(512 + s * 432, 7, 20, 26); person(512 + s * 398, 8, 60, s); person(512 + s * 470, 8, 60, -s); tree(512 + s * 372, 10, 88, 7 + s, 24); } yield;
  cell('leaving'); rim(); // 大出离：左边城门；同一匹马画了四次，上面只有伞；最右是伞下的足迹
  slab(10, 6, 82, 74, .5); for (const x of [22, 46, 70]) limb(x, 8, x, 70, 4, 4, .72); canopy(46, 76, 38, .7); slab(34, 8, 58, 48, .25); for (const x of [18, 74]) person(x, 78, 26, 1, .6, 'raise');
  for (let i = 0; i < 4; i++) { const x = 176 + i * 158; beast(x, 16, 62, 1, 'horse'); parasol(x + 4, 52, 40, 21); for (const [u, v] of [[-34, 6], [-14, 5], [16, 5], [36, 6]]) person(x + u, v, 24, 1, .8, 'raise'); person(x - 62, 7, 58, 1, .62, 'raise'); person(x + 68, 44, 40, -1); if (i === 1) tree(x + 78, 8, 100, 5, 28); }
  soles(884, 10, 56); parasol(884, 62, 26, 27); person(842, 7, 62, 1); beast(950, 8, 58, -1, 'horse'); person(1000, 7, 66, -1); yield;
  cell('seven'); rim(); for (let i = 0; i < 7; i++) { const x = 80 + i * 144; if (i % 2) { tree(x, 8, 98, i, 33); seat(x, 7, 22, 26); } else chaitya(x, 8, 46); for (const s of [-1, 1]) { person(x + s * 60, 7, 50, -s); person(x + s * 50, 66, 34, -s, .55, 'raise'); } } yield; // 七佛：塔、树各有座
  cell('offering'); rim(); chaitya(512, 8, 56); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = 512 + s * (118 + i * 104); beast(x, 8, 76 - i * 4, -s, 'elephant'); flower(x - s * 62, 84, 11, 8); if (i < 3) tree(x + s * 54, 10, 94, i + 2, 16); } yield; // 象献花果
  cell('lotus'); rim(); flower(512, 24, 24, 10); person(512, 34, 66, 0, .8, 'raise'); for (const s of [-1, 1]) { beast(512 + s * 86, 46, 44, -s, 'elephant'); limb(512 + s * 52, 78, 512 + s * 22, 100, 4, 3, .8); limb(512, 10, 512 + s * 480, 14, 3, 3, .55); for (let i = 0; i < 9; i++) { const x = 512 + s * (60 + i * 49); limb(x - s * 24, 12, x, 34 + (i % 3) * 20, 2.2, 2.2, .5); flower(x, 40 + (i % 3) * 20, 18, 10); oval(x + s * 24, 24, 13, 8, .5, .4 * s); if (i % 3 === 1) person(x + s * 25, 40, 58, -s); } } yield; // 摩耶立莲、二象浇水；两边莲花
  cell('garland'); rim(); for (let i = 0; i < 9; i++) { const x = 56 + i * 114; for (let t = -1; t < 1; t += .05) { const y = 30 + 44 * t * t; oval(x + t * 57, y, 9, 8, .7); oval(x + t * 57, y + 3, 3, 3, .95); } person(x + 57, 30, 68, i % 2 ? 1 : -1, .66, 'raise'); flower(x, 78, 19, 10); } yield; // 药叉捧花环
  // ---- 门柱：一格一段，上下有栏纹 ----
  const frame = () => { const [, , w, h] = box; for (const x of [4, w - 4]) limb(x, 0, x, h, 4, 4, .75); for (const y of [4, 24]) limb(0, y, w, y, 3, 3, .75); for (let x = 12; x < w; x += 13) limb(x, 4, x, 24, 2.4, 2.4, .62); limb(8, 14, w - 8, 14, 1.7, 1.7, .5); };
  cell('bodhi'); frame(); tree(85, 44, 176, 2, 62); seat(85, 30, 40, 44); parasol(85, 176, 28, 24); for (const s of [-1, 1]) { person(85 + s * 60, 28, 78, -s); person(85 + s * 44, 28, 50, -s, .7); person(85 + s * 62, 118, 50, -s, .55, 'raise'); } yield;
  cell('jeta'); frame(); for (const [x, y] of [[44, 142], [126, 142], [85, 84]]) { slab(x - 26, y, x + 26, y + 36, .42); canopy(x, y + 36, 32, .78); seat(x, y + 2, 13, 18); for (const s of [-1, 1]) limb(x + s * 23, y, x + s * 23, y + 36, 3, 3, .7); } tree(85, 144, 84, 4, 20); for (let i = 0; i < 27; i++) slab(16 + (i % 9) * 16, 30 + Math.floor(i / 9) * 12, 28 + (i % 9) * 16, 39 + Math.floor(i / 9) * 12, .5); for (const x of [26, 144]) person(x, 66, 62, x < 85 ? 1 : -1); yield; // 三座精舍各有一座，地上铺金币
  cell('descent'); frame(); for (const s of [-1, 1]) limb(85 + s * 17, 56, 85 + s * 15, 188, 3, 3, .8); for (let i = 0; i < 13; i++) limb(68, 62 + i * 10, 102, 62 + i * 10, 2.4, 2.4, .6); tree(85, 182, 50, 1, 22); seat(85, 178, 15, 15); seat(85, 30, 22, 24); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) person(85 + s * (42 + (i % 2) * 18), 32 + i * 46, 46, -s, .62, i % 2 ? 'raise' : 'pray'); yield; // 自忉利天下降：梯，上下各一座
  cell('pillar'); frame(); limb(85, 32, 85, 148, 8, 6.5, .75); slab(66, 146, 104, 156, .8); wheel(85, 190, 34); for (const s of [-1, 1]) { person(85 + s * 38, 28, 76, -s); person(85 + s * 60, 32, 66, -s, .52); beast(85 + s * 52, 116, 34, -s, 'deer'); } yield; // 立柱上的法轮
  cell('feet'); frame(); soles(85, 34, 92); parasol(85, 128, 34, 34); for (const s of [-1, 1]) { person(85 + s * 62, 30, 88, -s); person(85 + s * 58, 130, 58, -s, .55, 'raise'); flower(85 + s * 26, 206, 13, 8); } yield;
  cell('stupa'); frame(); chaitya(85, 40, 50); for (const s of [-1, 1]) { person(85 + s * 62, 28, 72, -s); limb(85 + s * 48, 160, 85 + s * 70, 176, 9, 3, .5); person(85 + s * 46, 160, 48, -s, .6, 'raise'); } for (let i = 0; i < 9; i++) oval(45 + i * 10, 34, 5, 4, .7); yield;
  // ---- 花纹 ----
  cell('volute'); for (let t = 0; t < 21; t += .035) { const r = 54 * (1 - t / 22.5); oval(59 + Math.cos(t) * r, 59 + Math.sin(t) * r, 5, 5, .85); } oval(59, 59, 9, 9, 1);
  cell('rosette'); hoop(59, 59, 53, 4, .8); flower(59, 59, 48, 16); flower(59, 59, 22, 10);
  cell('fence'); for (let x = 8; x < 270; x += 30) limb(x, 0, x, 118, 7, 7, .8); for (const y of [22, 54, 86]) limb(0, y, 270, y, 9, 9, .5); limb(0, 110, 270, 110, 8, 8, 1);
  cell('vine'); for (let t = 0; t < 278; t += 1.2) oval(t, 59 + 27 * Math.sin(t / 278 * Math.PI * 8), 4, 4, .6); for (let i = 0; i < 8; i++) { const x = 17.4 + i * 34.75; flower(x, i % 2 ? 84 : 34, 16, 9); } yield;

  // 石面的细坑；高的磨亮，低的积灰
  const [shade, bump] = maps.map((t) => t.image.data), gain = 2.6 * n / 1024, edge = (d) => Int32Array.from({ length: n }, (_, i) => Math.max(0, Math.min(n - 1, i + d))), [N1, P1, N4, P4, N7, P7] = [-1, 1, -4, 4, -7, 7].map((d) => edge(Math.abs(d) > 1 ? Math.round(d * k) : d)); // 每一点的左邻右舍先算好，不出边
  for (let y = 0; y < n; y++) { for (let x = 0; x < n; x++) H[y * n + x] += .035 * noise(x, y); if (y % 64 === 63) yield; }
  for (let y = 0; y < n; y++) {
    if (y % 16 === 15) yield; const r = y * n, up = P1[y] * n, dn = N1[y] * n, u4 = P4[y] * n, d4 = N4[y] * n, u7 = P7[y] * n, d7 = N7[y] * n;
    for (let x = 0; x < n; x++) {
      const i = (r + x) * 4, h = H[r + x], dx = (H[r + P1[x]] - H[r + N1[x]]) * gain, dy = (H[up + x] - H[dn + x]) * gain, l = Math.sqrt(dx * dx + dy * dy + 1), round = (H[r + P4[x]] + H[r + N4[x]] + H[u4 + x] + H[d4 + x] + H[u7 + P7[x]] + H[u7 + N7[x]] + H[d7 + P7[x]] + H[d7 + N7[x]]) / 8;
      shade[i] = shade[i + 1] = shade[i + 2] = Math.max(40, Math.min(255, 158 + 52 * Math.min(1, h) - 96 * Math.max(0, round - h) + 40 * Math.max(0, h - round))); bump[i] = 128 - 127 * dx / l; bump[i + 1] = 128 - 127 * dy / l; bump[i + 2] = 128 + 127 / l; shade[i + 3] = bump[i + 3] = 255;
    }
  }
  for (const t of maps) t.needsUpdate = true; return maps;
}
