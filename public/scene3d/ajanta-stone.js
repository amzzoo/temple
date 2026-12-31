// 静山寺 · 阿旃陀的雕饰：三种柱（第 19 窟殿身、僧房大厅、廊）、石塔、第 19 窟的立面和小廊、佛堂的空座、灯座、装饰窟口的柱和拱、工地的竹架。
// 尺寸从 shared/ajanta.js 读，依据和设计见 docs/sutra/places/ajanta.md。立面、塔前的龛都空着，只有圆光；夜叉只有石坯一样的身子，没有脸。
import * as T from '../vendor/three.module.min.js';
import { C16, C17, C19, NAVE, STUPA, TERRACE, at, inner, pillars, porchPosts, ringOf } from '../shared/ajanta.js';
import { Batch, bx, stack, round, slab, place, rnd, reseed, span } from './foguang-kit.js';
import { MOUTHS, frame } from './ajanta-cliff.js';
import { BEAM, FRONT, world } from './ajanta-caves.js';
import { uvOf, SPOTS } from './ajanta-paint.js';

const { sin, cos, PI, abs, max, min, atan2 } = Math;
const STONE = 0x8d8578, PALE = 0xb8a88c, CREAM = 0xcdb98f, RED = 0x9a4a32, GREEN = 0x6d8058, OCHRE = 0xc0914f, BLUE = 0x4d6b8c, CUT = 0x9c958a;
const ball = (d = 1) => new T.IcosahedronGeometry(1, d);
export const local = (c) => place(c.x, TERRACE, c.z, c.turn ? PI / 2 : 0); // 立面自己的座标：x 往右、y 往上、z 朝外（-d）

// 一段有棱的柱身：levels = [[高, 半径, 棱多深, 扭多少]]，n 条棱
function fluted(levels, n = 12, sub = 2) {
  const p = [], ix = [], m = n * sub; for (const [y, r, f = 0, tw = 0] of levels) for (let j = 0; j <= m; j++) { const a = j / m * PI * 2 + tw, q = r * (1 - f * (.5 + .5 * cos(j / sub * PI * 2 + PI))); p.push(cos(a) * q, y, -sin(a) * q); }
  for (let i = 0; i < levels.length - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + 1, c = a + m + 1, d = c + 1; ix.push(a, b, d, a, d, c); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const twist = (y0, y1, r, f, turn, k = 7) => Array.from({ length: k + 1 }, (_, i) => [y0 + (y1 - y0) * i / k, r, f * min(1, i * 2, (k - i) * 2), turn * i / k]);
const bracket = (L, h, w) => { const p = [[-L, h], [-L, h * .62]], q = []; for (let i = 0; i <= 5; i++) { const a = i / 5 * PI / 2; p.push([-L + (L - w * .9) * sin(a), h * .62 * cos(a) ** 1.2 + .001]); } for (const [x, y] of [...p].reverse()) q.push([-x, y]); return [...p, ...q]; }; // 托拱：下面弯进去
// 殿身的柱：方座、八角、带箍的圆身（直棱、斜棱）、垂叶的圆垫、方板、托拱
function navePillar(low) {
  const b = new Batch(), r = .285, sub = low ? 1 : 2, L = low ? 3 : 7; b.put(stack([[0, .395], [.1, .395], [.1, .37], [.42, .37], [.5, .33]]), PALE); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.put(ball(low ? 0 : 1), CREAM, place(x * .3, .52, z * .3, 0, 0, 0, [.085, .13, .085])); b.put(stack([[.48, .315], [.78, .315], [.84, .28]], 8), PALE);
  b.put(fluted(twist(.84, 1.34, r, .1, 0, 3), 12, sub), CREAM).put(fluted(twist(1.52, 2.1, r * .985, .13, .9, L), 12, sub), CREAM).put(round([[r * .96, 2.28], [r * .95, 2.5]], low ? 12 : 20), CREAM);
  for (const y of [1.34, 2.1]) { b.put(round([[r, y], [r + .035, y + .02], [r + .02, y + .05], [r + .045, y + .09], [r + .02, y + .13], [r + .035, y + .16], [r, y + .18]], low ? 12 : 20), RED); if (!low) for (let i = 0; i < 12; i++) b.put(new T.OctahedronGeometry(1, 0), OCHRE, place(cos(i * .5236) * (r + .03), y + .09, sin(i * .5236) * (r + .03), 0, 0, 0, .034)); }
  b.put(round([[r * .95, 2.48], [.24, 2.56], [.34, 2.62], [.405, 2.72], [.385, 2.82], [.3, 2.87]], low ? 12 : 24), GREEN); if (!low) for (let i = 0; i < 12; i++) b.put(slab([[-.05, 0], [.05, 0], [.055, -.1], [0, -.2], [-.055, -.1]], .03, 0), CREAM, place(cos(i * .5236) * .385, 2.8, sin(i * .5236) * .385, PI / 2 - i * .5236, .22)); b.put(bx(.78, .1, .78), CREAM, place(0, 2.92, 0)); b.put(slab(bracket(.76, .38, .3), .5, .012), CREAM, place(0, 2.97, 0)); b.put(bx(.56, .16, .54, .02), PALE, place(0, 3.15, 0)); return b.build();
}
// 僧房大厅的柱：八角身，上下各一道花箍，托拱
function hallPillar(low) {
  const b = new Batch(); b.put(stack([[0, .47], [.16, .47], [.2, .43], [.52, .43], [.62, .36]]), 0x8a6a4a); b.put(stack([[.6, .37], [1, .37]], 8), CREAM).put(stack([[1, .4], [1.07, .415], [1.16, .4]], 8), RED).put(stack([[1.16, .355], [2.3, .34]], 8), PALE).put(stack([[2.3, .385], [2.38, .4], [2.47, .385]], 8), RED).put(stack([[2.47, .335], [2.72, .33]], 8), CREAM);
  if (!low) for (const y of [1.45, 1.95]) for (let i = 0; i < 8; i++) { const a = i * PI / 4; b.put(ball(0), [GREEN, RED][i % 2], new T.Matrix4().makeRotationY(PI / 2 - a).multiply(place(0, y, .345, 0, 0, 0, [.1, .1, .03]))); }
  b.put(round([[.33, 2.7], [.4, 2.76], [.45, 2.86], [.42, 2.96], [.34, 3]], low ? 10 : 20), GREEN).put(bx(.9, .1, .9), CREAM, place(0, 3.04, 0)).put(slab(bracket(.92, .42, .34), .56, .012), CREAM, place(0, 3.08, 0)); return b.build();
}
// 第 17 窟前后排居中的两根：方座，柱身半截八角、半截十六角，花饰多（F&B p. 309）；前室前面两根方柱（图版 53）
function midPillar(low) {
  const b = new Batch(); b.put(stack([[0, .47], [.14, .47], [.18, .44], [1, .44], [1.06, .4]]), CREAM); for (const s of [[0, .445], [PI / 2, .445], [PI, .445], [-PI / 2, .445]]) b.put(round([[0, .03], [.2, .025], [.26, 0]], low ? 8 : 12), RED, new T.Matrix4().makeRotationY(s[0]).multiply(place(0, .58, s[1], 0, PI / 2)));
  b.put(stack([[1.06, .385], [1.72, .375]], 8), PALE).put(stack([[1.72, .41], [1.8, .425], [1.89, .41]], 8), RED).put(stack([[1.89, .37], [2.42, .36]], 16), PALE).put(stack([[2.42, .4], [2.5, .415], [2.58, .4]], 16), GREEN).put(stack([[2.58, .35], [2.74, .35]], 16), CREAM);
  b.put(round([[.35, 2.7], [.42, 2.76], [.47, 2.86], [.44, 2.96], [.36, 3]], low ? 10 : 16), GREEN).put(bx(.96, .1, .96, 0), CREAM, place(0, 3.04, 0)).put(slab(bracket(.98, .42, .36), .62, 0), CREAM, place(0, 3.08, 0)); return b.build();
}
function antePillar(low) { const b = new Batch(); b.put(stack([[0, .42], [.14, .42], [.2, .38], [1.05, .38], [1.1, .35]]), CREAM).put(stack([[1.1, .35], [1.55, .35]], 8), PALE).put(stack([[1.55, .38], [1.63, .4], [1.72, .38]], 8), RED).put(stack([[1.72, .35], [2.2, .345]], 16), PALE).put(round([[.34, 2.18], [.42, 2.26], [.46, 2.37], [.42, 2.48], [.34, 2.52]], low ? 10 : 16), GREEN).put(bx(.86, .1, .86, 0), CREAM, place(0, 2.57, 0)).put(slab(bracket(.8, .34, .34), .56, 0), CREAM, place(0, 2.62, 0)).put(bx(1.2, .42, .56, 0), PALE, place(0, 3.16, 0)); return b.build(); }
function porchPillar(low) { const b = new Batch(); b.put(stack([[0, .4], [.3, .4], [.38, .34]]), 0x8a6a4a).put(stack([[.38, .33], [2.35, .3]], 8), PALE); for (const y of [.75, 1.6]) b.put(stack([[y, .345], [y + .1, .355], [y + .2, .345]], 8), y > 1 ? RED : GREEN); b.put(round([[.3, 2.33], [.37, 2.4], [.41, 2.5], [.38, 2.58], [.3, 2.62]], low ? 10 : 18), RED).put(bx(.8, .09, .8), CREAM, place(0, 2.66, 0)).put(slab(bracket(.86, .5, .32), .52, .012), CREAM, place(0, 2.7, 0)); return b.build(); }

function gatePillar(low) { const b = new Batch(); b.put(stack([[0, .4], [.12, .4], [.16, .36], [.5, .36], [.58, .3]]), PALE).put(fluted(twist(.58, 1.15, .27, .1, 0, 2), 12, low ? 1 : 2), PALE).put(fluted(twist(1.42, 2.15, .265, .13, .9, low ? 3 : 7), 12, low ? 1 : 2), PALE); for (const y of [1.15, 2.15]) { b.put(round([[.27, y], [.32, y + .04], [.3, y + .13], [.325, y + .22], [.27, y + .27]], 18), CREAM); for (let i = 0; i < 10; i++) b.put(ball(0), CREAM, place(cos(i * .628) * .31, y + .13 - .06 * (i % 2), sin(i * .628) * .31, 0, 0, 0, [.05, .07, .05])); } b.put(round([[.26, 2.4], [.34, 2.47], [.4, 2.58], [.36, 2.68], [.28, 2.72]], 18), PALE).put(bx(.78, .09, .78), PALE, place(0, 2.76, 0)).put(slab(bracket(.62, .3, .28), .5, 0), PALE, place(0, 2.8, 0)); return b.build(); }
// 每一种柱摆在哪里：[名字, 几何, [矩阵…], 柱身多粗（镜头、人之间挡不挡得到，照这个算）]
export function columns(low) {
  const nave = NAVE.map(([u, d], i) => { const a = NAVE[max(0, i - 1)], b = NAVE[min(NAVE.length - 1, i + 1)], [x, z] = at(C19, u, d), p = at(C19, a[0], a[1]), q = at(C19, b[0], b[1]); return place(x, TERRACE, z, -atan2(q[1] - p[1], q[0] - p[0])); }), halls = [], porch = [], mid = [], ante = [];
  for (const c of [C17, C16]) { const k = (c.h - BEAM) / 3.5, { r, a: d0, b: d1 } = ringOf(c); for (const [u, d] of pillars(c)) { const [x, z] = at(c, u, d), side = abs(abs(u) - r) < .1 && d > d0 + .1 && d < d1 - .1; (c.us && abs(u) < 2 ? mid : halls).push(place(x, TERRACE, z, side ? PI / 2 : 0, 0, 0, [1, k, 1])); } for (const [u, d] of porchPosts(c)) { const [x, z] = at(c, u, d); { const s = c.posts ? 1.34 : 1; porch.push(place(x, TERRACE, z, 0, 0, 0, [s, (c.ph - .3) / 3.2, s])); } } if (c.ante) for (const s of [-1, 1]) { const [x, z] = at(c, s * c.ante.post, inner(c) + c.deep + .52); ante.push(place(x, TERRACE, z)); } }
  const gate = [-1, 1].map((s) => local(C19).multiply(place(s * C19.porch.post, 0, C19.porch.out - .3)));
  return [['pillar-nave', navePillar(low), nave, .38], ['pillar-mid', midPillar(low), mid, .46], ['pillar-ante', antePillar(low), ante, .5], ['pillar-hall', hallPillar(low), halls, .42], ['pillar-porch', porchPillar(low), porch, .38], ['pillar-gate', gatePillar(low), gate, .36]];
}

// ---------- 拱、龛、小窗 ----------
const horse = (half, straight, rise, n) => { const p = [[-half * .93, 0]]; if (straight > .02) p.push([-half, straight * .6]); for (let i = 0; i <= n; i++) { const a = PI - i / n * PI; p.push([cos(a) * half, straight + sin(a) * rise * (1 + .06 * sin(a) ** 6)]); } if (straight > .02) p.push([half, straight * .6]); p.push([half * .93, 0]); return p; };
function arch(b, m, half, straight, rise, t, depth, color, n = 14, feet = .25) { // 马蹄形的一圈：外沿往两脚张开一点，顶上一片火焰形的尖
  const o = horse(half + t, straight + t * .2, rise + t, n), i = horse(half, straight, rise, n).map(([x, y]) => new T.Vector2(x, max(y, .002))), top = straight + rise + t * 1.26, k = o.length >> 1, f = t * .55; o.splice(k, 1, [-f, top - f * .25], [-f * .55, top + f * .7], [0, top + f * 1.7], [f * .55, top + f * .7], [f, top - f * .25]); o[0] = [-half - t - feet * t, 0]; o[o.length - 1] = [half + t + feet * t, 0];
  const pts = [...o, ...[...i].reverse().map((v) => [v.x, v.y - .002])]; b.put(slab(pts, depth, 0), color, m);
}
const halo = (b, m, r, color = PALE) => { b.within(m, () => { b.put(round([[r * .72, 0], [r * .72, .03], [r, .045], [r, 0]], 22), color, place(0, 0, 0, 0, PI / 2)); b.put(round([[0, .018], [r * .7, .012]], 18), CUT, place(0, 0, 0, 0, PI / 2)); }); };
const cornice = (b, x0, x1, y, z0, out, h, color = STONE) => { const L = x1 - x0, p = [[0, 0], [out * .55, 0], [out * .8, h * .12], [out, h * .42], [out * .9, h * .7], [out * .55, h * .92], [0, h]]; b.put(slab(p, L, 0), color, place((x0 + x1) / 2, y, z0, -PI / 2)); }; // 断面往外（z）圆圆地伸出来
function gavaksha(b, x, y, z, s, low) { arch(b, place(x, y, z), .27 * s, .1 * s, .26 * s, .12 * s, .16 * s, PALE, low ? 6 : 9, .5); b.put(bx(.5 * s, .36 * s, .04, 0), 0x3a342e, place(x, y + .2 * s, z - .05)); if (!low) b.put(ball(0), CUT, place(x, y + .2 * s, z, 0, 0, 0, [.12 * s, .13 * s, .06 * s])); }
const niche = (b, x, y, z, w, h, low) => { b.put(bx(w * .8, h * .82, .03, 0), 0x55493d, place(x, y + h * .42, z + .01)); arch(b, place(x, y, z + .06), w * .4, h * .52, w * .4, w * .1, .12, PALE, low ? 8 : 12); halo(b, place(x, y + h * .66, z + .03), w * .2, CREAM); b.put(round([[0, .1], [w * .3, .08], [w * .34, .03], [w * .24, 0]], 14), PALE, place(x, y + .02, z + .06, 0, 0, 0, [1, 1, .5])); for (let i = -3; i <= 3; i++) b.put(ball(0), CREAM, place(x + i * w * .085, y + .1, z + .1, 0, 0, 0, [w * .05, .06, .04])); };
function yaksha(b, x, y, z, low) { // 夜叉的石坯：大肚子坐着，没有脸
  const p = (sx, sy, sz, X, Y, Z = 0, d = low ? 1 : 2) => b.put(ball(d), STONE, place(x + X, y + Y, z + Z, 0, 0, 0, [sx, sy, sz]), { shade: (u, v) => .72 + .28 * (v * .5 + .5) }); p(.52, .2, .3, 0, .22, .16); p(.36, .42, .27, 0, .66, .08); p(.4, .17, .2, 0, 1.06, .04); p(.17, .22, .18, 0, 1.38, .07); b.put(round([[0, .5], [.05, .46], [.1, .32], [.19, .2], [.16, 0]], 12), PALE, place(x, y + 1.46, z + .05)); for (const s of [-1, 1]) { p(.1, .3, .11, s * .43, .82, .06, 1); p(.24, .09, .1, s * .3, .56, .27, 1); p(.2, .12, .22, s * .36, .2, .3, 1); } b.put(new T.TorusGeometry(.2, .03, 5, 16), CREAM, place(x, y + 1.08, z + .16, 0, -.5));
}
export function dress(b, low) { // 第 19 窟的立面、门前的小廊、大窗、前庭两边
  const c = C19, H = c.court.half, step = low ? 1.3 : .92; reseed(19); b.within(local(c), () => {
    b.put(bx(H * 2, .34, .2, .02), STONE, place(0, .17, .06)); cornice(b, -H, H, .34, 0, .2, .14);
    for (const x of [-4.62, -2.55, -1.3, 1.3, 2.55, 4.62]) { b.put(stack([[.45, .2], [.8, .2], [.86, .17]]), PALE, place(x, 0, .08)).put(fluted(twist(.86, 2.7, .165, .12, x < 0 ? .5 : -.5, low ? 2 : 6), 10, low ? 1 : 2), PALE, place(x, 0, .1)).put(round([[.16, 2.68], [.22, 2.76], [.24, 2.86], [.17, 2.94]], 14), PALE, place(x, 0, .1)).put(bx(.52, .1, .46), PALE, place(x, 2.99, .12)).put(slab(bracket(.42, .34, .16), .3, 0), PALE, place(x, 3.05, .13)); }
    for (const x of [-3.58, 3.58]) niche(b, x, .5, .04, 1.55, 2.6, low); for (const x of [-1.93, 1.93]) niche(b, x, .5, .03, .86, 2.2, low);
    cornice(b, -H, H, 3.42, 0, .62, .5); for (let x = -4.4; x < 4.6; x += step) if (abs(x) > 2.1) gavaksha(b, x, 3.66, .5, 1, low); b.put(bx(H * 2, .1, .16, 0), PALE, place(0, 3.97, .05));
    // 小廊：檐、上面一道矮栏（两根缠花的柱见 gatePillar）
    const p = c.porch;
    b.put(bx(p.half * 2, .42, p.out, .02), STONE, place(0, 3.29, p.out / 2)); cornice(b, -p.half - .1, p.half + .1, 3.3, p.out - .06, .4, .36); for (const s of [-1, 1]) b.put(slab([[0, 0], [.22, 0], [.4, .15], [.36, .25], [0, .36]], p.out, 0), STONE, place(s * (p.half - .02), 3.3, p.out / 2, s > 0 ? 0 : PI)); b.put(bx(p.half * 2 - .1, .16, .14, 0), PALE, place(0, 3.72, p.out - .15)); for (const x of [-1.1, 0, 1.1]) gavaksha(b, x, 3.42, p.out + .28, .9, low);
    // 门框、大窗
    const w = c.window, st = w.h - 1.6; for (const s of [-1, 1]) b.put(bx(.2, 2.72, .16, .012), PALE, place(s * (c.door.half + .1), 1.36, .05)); b.put(bx(2.1, .24, .22, .012), PALE, place(0, 2.82, .07));
    b.put(bx(3.9, .16, .5, .02), PALE, place(0, w.sill - .1, .2)); arch(b, place(0, w.sill, .1), w.half + .02, st, 1.62, .2, .3, PALE, low ? 14 : 26, .1); arch(b, place(0, w.sill - .02, .2), w.half + .2, st, 1.8, .3, .34, STONE, low ? 14 : 26, .5); arch(b, place(0, w.sill - .02, .34), w.half + .46, st, 2.06, .1, .34, PALE, low ? 14 : 26, 1);
    for (let i = 1; i < 12; i++) { const a = i / 12 * PI; b.put(bx(.09, .2, .62, 0), CUT, place(cos(a) * (w.half - .05), w.sill + st + sin(a) * 1.55, -.3, 0, 0, a - PI / 2)); } if (!low) for (let i = 0; i < 25; i++) { const a = i / 24 * PI; b.put(ball(0), CREAM, place(cos(a) * (w.half + .36), w.sill + st + sin(a) * 1.96, .38, 0, 0, 0, .055)); }
    for (const s of [-1, 1]) { yaksha(b, s * 3.3, 4.12, .12, low); b.put(stack([[4, .2], [4.3, .2], [4.36, .15], [6.7, .14], [6.8, .2], [6.95, .22]]), PALE, place(s * 4.6, 0, .04)); }
    cornice(b, -H, H, 7.72, 0, .55, .42); for (let x = -4.5; x < 4.6; x += step * 1.08) gavaksha(b, x, 7.92, .42, 1.05, low); b.put(bx(H * 2, .1, .16, 0), PALE, place(0, 8.42, .05)); for (let i = -4; i <= 4; i++) niche(b, i * 1.1, 8.55, .03, .9, 1.35, low); cornice(b, -H, H, 10.05, 0, .5, .36); for (let x = -4.4; x < 4.6; x += step * 1.4) gavaksha(b, x, 10.22, .38, .95, low); cornice(b, -H, H, 11.1, 0, .35, .26);
    // 前庭：左边龙王浮雕的框，右边两根柱的小廊（里面的小室不进去）
    for (const [z, h] of [[3.05, 2.9], [6.15, 2.9]]) b.put(bx(.22, h, .22, .012), PALE, place(-H + .06, .75 + h / 2, z)); b.put(bx(.3, .22, 3.5, .012), PALE, place(-H + .08, 3.76, 4.6)).put(bx(.24, .3, 3.5, .012), STONE, place(-H + .06, .6, 4.6));
    for (const z of [3.1, 4.05, 5.15, 6.1]) b.put(stack([[0, .2], [.3, .2], [.36, .16], [2, .15], [2.1, .21], [2.3, .24]]), PALE, place(H - .1, .1, z)); b.put(bx(.34, .36, 3.7, .02), STONE, place(H - .1, 2.6, 4.6)).put(bx(.3, .14, 3.6, 0), STONE, place(H - .08, .07, 4.6));
  });
}
export function decals(skin) { // 贴在石头上的浮雕、黑的门洞
  const put = (c, name, x0, x1, y0, y1, z, k = 1) => { const m = local(c), W = SPOTS[name], p = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => new T.Vector3(...(typeof z === 'number' ? [x, y, z] : z(x, y))).applyMatrix4(m).toArray()), a = new T.Vector3(...p[0]), n = new T.Vector3(...p[1]).sub(a).cross(new T.Vector3(...p[3]).sub(a)); skin.quad(p, [[0, 0], [W[4], 0], W.slice(4), [0, W[5]]].map((q) => uvOf(name, ...q)), [k, k, k], n.toArray()); }, H = C19.court.half;
  put(C19, 'naga', -6.05, -3.15, .75, 3.65, (x, y) => [-H + .05, y, -x]); put(C17, 'triple', -C17.half - 2.75, -C17.half - .65, .9, 3, .12); put(C16, 'naga', 17, 18.9, .55, 2.45, .16, .95);
  for (const [z, w] of [[3.58, .36], [5.63, .36], [4.6, .4]]) { const m = local(C19); skin.quad([[H - .03, .15, z + w], [H - .03, .15, z - w], [H - .03, 2.42, z - w], [H - .03, 2.42, z + w]].map((q) => new T.Vector3(...q).applyMatrix4(m).toArray()), [[-2, 0]], [.05, .05, .05], new T.Vector3(-1, 0, 0).transformDirection(m).toArray()); }
}
export function plaques(b) { const f = (c, x0, x1, y0, y1, z) => b.within(local(c), () => { const w = x1 - x0, h = y1 - y0, x = (x0 + x1) / 2; for (const s of [0, 1]) b.put(bx(.14, h + .28, .3, .012), CUT, place(s ? x1 + .07 : x0 - .07, y0 + h / 2, z)).put(bx(w + .28, .14, .34, .012), CUT, place(x, s ? y1 + .07 : y0 - .07, z)); }); f(C17, -C17.half - 2.75, -C17.half - .65, .9, 3, 0); f(C16, 17, 18.9, .55, 2.45, .03); }

// ---------- 石塔 ----------
export function stupa(b, low) { // 圆座、两段柱身、半圆的顶、方盒、三重石伞；正面一个空龛
  const seg = low ? 24 : 44, k = (p, c = PALE) => b.put(round(p, seg), c); b.within(local(C19).multiply(place(0, 0, -STUPA.d)), () => {
    k([[1.3, 0], [1.3, .2], [1.25, .24]]); k([[1.25, .24], [1.2, .3], [1.2, .4], [1.26, .46], [1.26, .56], [1.12, .62]], CREAM); k([[1.1, .62], [1.1, 1.92]]); k([[1.1, 1.9], [1.18, 1.95], [1.24, 2.05], [1.24, 2.14], [1.14, 2.2], [1.14, 2.28]], CREAM); k([[1.1, 2.26], [1.19, 2.48], [1.22, 2.72], [1.18, 3.02], [1.05, 3.32], [.84, 3.55], [.55, 3.7], [0, 3.76]]);
    b.put(stack([[3.68, .3], [3.86, .3], [3.86, .37], [3.95, .37], [3.95, .45], [4.05, .45], [4.05, .54], [4.16, .54], [4.16, .3]]), CREAM); for (const [y, r] of [[4.52, .52], [4.98, .42], [5.38, .32]]) { k([[0, y + .15], [r * .35, y + .13], [r * .8, y + .05], [r, y - .04], [r * .96, y - .08], [r * .3, y - .02], [0, y - .02]], CREAM); if (!low) for (let i = 0; i < 4; i++) b.put(bx(.05, .3, .05, 0), PALE, place(cos(i * 1.571 + .785) * r * .55, y - .2, sin(i * 1.571 + .785) * r * .55)); } b.put(round([[.055, 4.1], [.05, 5.5], [.12, 5.6], [.13, 5.7], [.05, 5.8], [.07, 5.88], [0, 6]], 12), PALE);
    if (!low) for (let i = 0; i < 30; i++) if (i < 6 || i > 9) b.put(ball(0), OCHRE, place(cos(i * .2094) * 1.235, 2.095, sin(i * .2094) * 1.235, 0, 0, 0, .04));
    const z = 1.02; b.put(bx(1.7, .22, .62, .02), PALE, place(0, .5, z)); for (const s of [-1, 1]) b.put(stack([[.6, .13], [.85, .13], [.9, .1]]), PALE, place(s * .66, 0, z + .1)).put(fluted(twist(.9, 1.95, .1, .12, s * .6, low ? 2 : 5), 8, 2), CREAM, place(s * .66, 0, z + .1)).put(round([[.1, 1.94], [.15, 2], [.15, 2.08], [.1, 2.12]], 12), RED, place(s * .66, 0, z + .1)).put(bx(.36, .1, .34), PALE, place(s * .66, 2.17, z + .08));
    b.put(bx(1.12, 2.1, .06, 0), 0x6a4c38, place(0, 1.65, 1.13)); b.put(slab([[-.86, 0], [.86, 0], [.86, .14], [-.86, .14]], .5, .01), PALE, place(0, 2.22, z)); arch(b, place(0, 2.36, z + .06), .5, .1, .5, .22, .42, PALE, low ? 10 : 18, .35); b.put(slab(horse(.5, .1, .5, 12), .1, 0), 0x6a4c38, place(0, 2.36, z + .02)); halo(b, place(0, 1.98, 1.165), .27, OCHRE); b.put(round([[0, .2], [.3, .18], [.4, .1], [.3, 0]], 16), CREAM, place(0, .62, 1.24, 0, 0, 0, [1, 1, .55])); for (let i = -4; i <= 4; i++) b.put(ball(0), OCHRE, place(i * .08, .77, 1.42 - abs(i) * .02, 0, 0, 0, [.045, .07, .04]));
  });
}

// ---------- 佛堂的空座、灯 ----------
const L17 = inner(C17), L16 = inner(C16);
export const LAMPS = [[C17, -9.4, L17 + 6.3], [C17, -9.4, L17 + 12.6], [C17, 9.4, L17 + 6.3], [C17, 9.4, L17 + 12.6], [C17, -2.7, L17 + 20.7], [C17, 1.75, L17 + 18.9 + C17.ante.deep + .55 + 3.4], [C16, -9.8, L16 + 8.4], [C16, -9.8, L16 + 11.7], [C16, 2, L16 + 19.9 + 2.6], [C19, -1.45, 9.35], [C19, 1.45, 9.35]].map(([c, u, d]) => { const [x, z] = at(c, u, d); return { x, y: TERRACE + .5, z, key: c.key }; });
// 第 17 窟别的石作，位置照图版 53：廊两头的石壁、半圆的踏石、中门一层层退进去的门框、水窖口、前室两边的半柱、顶上一圈圈的边
const FRAME = [[1.5, .1], [1.24, .16], [1.02, .1]]; // 门框三层：外沿离门中多远、凸出多少
function fit17(b, low) {
  const c = C17, P = c.porch, i = inner(c), e = i + c.deep, w = c.half, L = (u, y, d, ...r) => place(u, y, -d, ...r), half = (r) => { const p = []; for (let k = 0; k <= (low ? 8 : 12); k++) { const a = k / (low ? 8 : 12) * PI; p.push([cos(a) * r, sin(a) * r]); } return p; };
  b.within(local(c), () => {
    for (const s of [-1, 1]) b.put(bx(w - c.pier + .02, c.ph, 1.03, 0), PALE, L(s * (w + c.pier) / 2, c.ph / 2, .53));
    for (const [r, d] of [[.83, P], [.95, e]]) for (const [k, h] of [[1, .05], [.8, .1]]) b.put(slab(half(r * k), h, 0), PALE, L(0, h / 2, d, 0, PI / 2)); // 踏石：平的一面靠着门
    let x0 = c.doors[0][1]; for (const [x1, out] of [...FRAME].reverse()) { for (const s of [-1, 1]) b.put(bx(x1 - x0, 3 + (x1 - .8), out, 0), PALE, L(s * (x0 + x1) / 2, (3 + (x1 - .8)) / 2, P - out / 2)); b.put(bx(x1 * 2, x1 - x0, out, 0), PALE, L(0, 3 + (x0 + x1) / 2 - .8, P - out / 2)); x0 = x1; }
    { const [u, d, r] = c.well, t = .13; for (const s of [-1, 1]) b.put(bx(r * 2 + t * 2, .36, t, 0), CUT, L(u, .18, d + s * (r + t / 2))).put(bx(t, .36, r * 2, 0), CUT, L(u + s * (r + t / 2), .18, d)); b.put(bx(r * 2, .02, r * 2, 0), 0x0d1212, L(u, .02, d)); } // 水窖口：记载只说地上有个小孔；围一圈石沿是设计
    for (const s of [-1, 1]) b.put(bx(.4, 3.35, .92, 0), CREAM, L(s * (c.ante.half - .19), 1.675, e + .5));
    const { a, b: z } = ringOf(c), m = (a + z) / 2; for (const k of [5.42, 4.05, 2.95, 2.12]) for (const s of [-1, 1]) b.put(bx(k * 2, .035, .06, 0), CREAM, L(0, c.h - .02, m + s * k)).put(bx(.06, .035, k * 2, 0), CREAM, L(s * k, c.h - .02, m)); for (const r of [1.83, 1.1]) b.put(new T.TorusGeometry(r, .03, 4, low ? 20 : 24), CREAM, L(0, c.h - .02, m, 0, PI / 2));
  });
}
export function furniture(b, skin, low) {
  for (const p of LAMPS) b.put(stack([[0, .13], [.06, .13], [.1, .07], [.34, .06], [.4, .1], [.42, .1]], 8), 0x7b7266, place(p.x, TERRACE, p.z)).put(round([[0, .02], [.07, .03], [.12, .07], [.135, .07], [.1, .01], [.05, 0]], 14), 0x70503c, place(p.x, TERRACE + .41, p.z));
  fit17(b, low);
  for (const [c, d0] of [[C17, L17 + C17.deep + C17.ante.deep + .55 + C17.shrine.deep], [C16, L16 + C16.deep + .6 + C16.shrine.deep]]) b.within(local(c).multiply(place(0, 0, -d0)), () => {
    const z = .85, w = 1.15; b.put(stack([[0, w + .14, .8], [.14, w + .14, .8], [.2, w, .68], [.95, w, .68], [1, w + .1, .76], [1.14, w + .1, .76]]), PALE, place(0, 0, z)); b.put(round([[0, .26], [.72, .24], [.86, .14], [.7, .02]], low ? 16 : 28), CREAM, place(0, 1.13, z, 0, 0, 0, [1, 1, .72])); for (let i = 0; i < 18; i++) { const a = i * PI / 9; b.put(ball(low ? 0 : 1), i % 2 ? RED : CREAM, place(cos(a) * .8, 1.22, z + sin(a) * .57, 0, 0, 0, [.12, .13, .1])); }
    // 座前：法轮、两只鹿
    b.put(new T.TorusGeometry(.2, .035, 6, 22), OCHRE, place(0, .58, z + .74)); for (let i = 0; i < 4; i++) b.put(bx(.4, .025, .03, 0), OCHRE, place(0, .58, z + .74, 0, 0, i * PI / 4)); for (const s of [-1, 1]) { const q = (x, y, sx, sy, sz) => b.put(ball(1), OCHRE, place(s * x, y, z + .74, 0, 0, 0, [sx, sy, sz])); q(.62, .42, .2, .1, .07); q(.45, .56, .06, .13, .05); q(.4, .7, .07, .05, .045); }
  });
}

// ---------- 装饰窟口的柱、拱；工地 ----------
export function others(b, low) {
  reseed(26); for (const m of MOUTHS) {
    const f = frame(m), ry = atan2(f.n[0], f.n[1]) + PI, M = new T.Matrix4().makeRotationY(ry).setPosition(f.x + f.n[0] * (m.near || 0), m.y, f.z + f.n[1] * (m.near || 0)), near = abs(f.x) < 70; b.within(M, () => { // x 往右、z 朝外
      if (m.n) for (let i = 0; i < m.n; i++) { const u = m.n === 2 ? (i ? 1 : -1) * m.w * .22 : (-1 + 2 * (i + .5) / m.n) * m.w / 2 * .97, h = m.h, rough = m.k === 'u' && i % 2; b.put(rough ? stack([[0, .42], [h, .4]]) : stack([[0, .34], [.3, .34], [.36, .26], [h - .62, .24], [h - .5, .31], [h - .36, .33]], near ? 8 : 4), rough ? CUT : PALE, place(u, 0, -.45)); if (!rough) b.put(slab(bracket(.6, .37, .24), .42, 0), PALE, place(u, h - .37, -.45)); }
      if (m.n && m.k !== 'u') { b.put(bx(m.w + .3, .3, .4, 0), STONE, place(0, m.h + .13, -.02)); if (near && !low && abs(f.x) < 56) for (let x = -m.w / 2 + .6; x < m.w / 2 - .3; x += 1.05) gavaksha(b, x, m.h + .22, .2, .8, low); }
      if (m.k === 'c') { const w = m.w * .28, y = m.h * .42; b.put(bx(1.7, 2.9, .3, 0), PALE, place(0, 1.45, -m.d + .1)); b.put(bx(1.15, 2.4, .1, 0), 0x0c0a09, place(0, 1.2, -m.d + .27)); arch(b, place(0, y, -m.d + .25), w, w * .35, w * 1.05, w * .22, .5, PALE, low ? 12 : 20, .5); b.put(slab(horse(w, w * .35, w * 1.05, 14), .12, 0), 0x0f0c0a, place(0, y, -m.d + .06)); for (let i = 1; i < 8; i++) { const a = i / 8 * PI; b.put(bx(.1, w * .16, .4, 0), CUT, place(cos(a) * w * .93, y + w * .35 + sin(a) * w * .97, -m.d + .25, 0, 0, a - PI / 2)); } cornice(b, -m.w * .42, m.w * .42, y - .45, -m.d, .5, .34, STONE); for (const s of [-1, 1]) b.put(stack([[0, .3], [.4, .3], [.46, .22], [y - .9, .2], [y - .45, .34]], 8), PALE, place(s * m.w * .3, 0, -m.d + .3)); }
      if (m.site) { // 竹架：立杆、横杆、踏板
        const bamboo = (x0, y0, z0, x1, y1, z1, r = .045) => { const a = new T.Vector3(x0, y0, z0), d = new T.Vector3(x1, y1, z1).sub(a), l = d.length(); b.put(stack([[0, r], [l, r * .85]], 5), 0xb49a5e, new T.Matrix4().compose(a, new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, 1, 1))); }, W = m.w / 2, h = m.h + .8, n = low ? 4 : 6;
        for (let i = 0; i <= n; i++) for (const z of [.35, 1.5]) bamboo(-W + i * m.w / n + span(-.06, .06), -.1, z, -W + i * m.w / n + span(-.1, .1), h + span(-.3, .5), z); for (let y = 1.9; y < h; y += 1.9) { for (const z of [.35, 1.5]) bamboo(-W - .4, y, z + .06, W + .4, y + span(-.08, .08), z + .06); for (let i = 0; i <= n; i++) bamboo(-W + i * m.w / n, y + .05, .2, -W + i * m.w / n, y + .05, 1.75, .035); for (let x = -W; x < W - 1; x += 2.1) if (rnd() < .75) b.put(bx(2, .05, .8, 0), 0x957c55, place(x + 1, y + .13, .95, span(-.05, .05))); } bamboo(-W, 0, 1.55, W * .2, h * .8, 1.6); bamboo(W, 0, 1.55, -W * .1, h * .9, 1.6);
        for (let i = 0; i < (low ? 16 : 40); i++) { const s = span(.08, .34); b.put(ball(0), CUT, place(span(-W, W), s * .4, span(.2, 2.2), rnd() * 6, rnd(), rnd(), [s, s * .7, s * .9])); }
      }
    });
  }
}
export { FRONT, world };
