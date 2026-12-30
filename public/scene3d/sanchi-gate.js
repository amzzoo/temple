// 静山寺 · 桑奇的塔门（#771）：两根方柱、柱头、三道带卷头的横梁，梁间有短柱，梁头下面是托着枝的树神女，顶上法轮和三宝标。
// 柱、柱头、梁的长短照 Cunningham，北门、东门的总高和北门的宽照 Fergusson（docs/sutra/places/sanchi.md 第三节）；西门、南门的总高是设计。浮雕的内容照第四节，佛只用树、座、轮、足迹、塔表示。
import * as T from '../vendor/three.module.min.js';
import { GATE } from '../shared/sanchi.js';
import { place, stack } from './foguang-kit.js';
import { uvIn } from './sanchi-relief.js';
import { quad, tri } from './sanchi-stupa.js';

const PI = Math.PI, RED = 0xb8714c, PALE = 0xc58f66, blank = uvIn('plain', .5, .5), forms = new Map();
const lump = (q) => { const g = q.index ? q.toNonIndexed() : q; const n = g.attributes.position.count, u = new Float32Array(n * 2); for (let i = 0; i < n; i++) u.set(blank, i * 2); g.setAttribute('uv', new T.BufferAttribute(u, 2)); return g; };
const form = (k, f) => { if (!forms.has(k)) forms.set(k, lump(f())); return forms.get(k); }, rim = () => form('rim', () => new T.TorusGeometry(1, .13, 6, 28));
const put = (b, g, m, c = RED) => b.put(g, c, m, { keepUv: true, wobble: .05 });
const ball = (b, x, y, z, a, d, e, c, n = 7, rz = 0, rx = 0) => put(b, form('ball' + n, () => new T.SphereGeometry(1, n, n - 2)), place(x, y, z, 0, rx, rz, [a, d, e]), c);
const D = new T.Vector3(), UP = new T.Vector3(0, 1, 0), Q = new T.Quaternion();
function limb(b, p, q, r0, r1, c, n = 6) { D.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); const l = D.length(); Q.setFromUnitVectors(UP, D.normalize()); const k = Math.round(r1 / r0 * 5) / 5; put(b, form(`limb${n},${k}`, () => new T.CylinderGeometry(k, 1, 1, n, 1, true).translate(0, .5, 0)), new T.Matrix4().compose(new T.Vector3(...p), Q, new T.Vector3(r0, l, r0)), c); }
const box = (b, w, h, d, x, y, z, c) => put(b, form('box', () => new T.BoxGeometry(1, 1, 1)), place(x, y, z, 0, 0, 0, [w, h, d]), c);

// ---------- 兽、人：头朝 +z，脚在 0，大约一米高 ----------
export function lion(b, m, c = RED, fine = 8) { b.within(m, () => { // 蹲着的半身狮：背靠背四只合成一个柱头
  ball(b, 0, .36, .16, .24, .36, .26, c, fine, 0, .25); ball(b, 0, .70, .26, .245, .25, .2, c, fine); ball(b, 0, .72, .40, .15, .155, .14, c, fine); ball(b, 0, .665, .52, .085, .06, .07, c, 6);
  for (const s of [-1, 1]) { limb(b, [s * .13, .42, .34], [s * .14, .03, .42], .075, .06, c); ball(b, s * .14, .035, .47, .07, .04, .10, c, 5); ball(b, s * .17, .87, .3, .055, .06, .035, c, 5); ball(b, s * .27, .60, .2, .09, .17, .12, c, 6); }
}); }
export function elephant(b, m, c = RED, lite = false) { b.within(m, () => {
  const n = lite ? 6 : 8; ball(b, 0, .60, -.12, .30, .33, .46, c, n); ball(b, 0, .74, .36, .20, .23, .21, c, n); limb(b, [0, .68, .52], [0, .30, .62], .095, .06, c, 6); limb(b, [0, .30, .62], [0, .16, .72], .06, .04, c, 5);
  for (const s of [-1, 1]) { ball(b, s * .22, .72, .27, .045, .19, .14, c, 6); for (const z of [-.38, .16]) limb(b, [s * .16, .5, z], [s * .16, 0, z], .11, .10, c, lite ? 5 : 6); if (!lite) limb(b, [s * .09, .58, .53], [s * .11, .50, .74], .03, .015, PALE, 4); }
  if (!lite) { ball(b, 0, 1.03, .02, .11, .19, .10, c, 6); ball(b, 0, 1.26, .05, .075, .09, .08, c, 6); } // 骑象的人
}); }
function dwarf(b, m, c = RED) { b.within(m, () => { ball(b, 0, .42, .20, .24, .27, .20, c, 8); ball(b, 0, .77, .27, .14, .15, .14, c, 8); for (const s of [-1, 1]) { limb(b, [s * .20, .58, .22], [s * .27, .98, .22], .075, .06, c); limb(b, [s * .12, .24, .22], [s * .16, 0, .32], .10, .08, c); ball(b, s * .15, .78, .25, .03, .06, .05, c, 5); } }); }
function yaksha(b, m, c = RED) { b.within(m, () => { // 持拂尘的药叉
  limb(b, [-.09, 0, 0], [-.07, .5, 0], .07, .09, c); limb(b, [.10, 0, .02], [.07, .5, 0], .07, .09, c); ball(b, 0, .53, 0, .16, .10, .12, c); limb(b, [0, .52, 0], [0, .86, .01], .12, .16, c, 7); ball(b, 0, .85, 0, .18, .08, .10, c); ball(b, 0, 1.05, .02, .085, .105, .09, c, 8); ball(b, 0, 1.16, 0, .11, .07, .11, c);
  limb(b, [.18, .86, 0], [.25, .98, .10], .045, .04, c, 5); limb(b, [.25, .98, .10], [.20, 1.36, .02], .022, .03, c, 5); ball(b, .19, 1.40, 0, .06, .12, .06, PALE, 6); limb(b, [-.18, .86, 0], [-.2, .56, .06], .045, .035, c, 5);
}); }
// 树神女：一脚抵着柱，身子往外弯，一手攀着头上的枝；斜撑在梁头下面
function yakshi(b, m, c = PALE) { b.within(m, () => {
  limb(b, [.02, 0, .03], [.20, .42, .03], .05, .075, c); limb(b, [.16, .02, -.04], [.24, .42, -.02], .05, .075, c); ball(b, .24, .50, 0, .125, .10, .11, c, 8); limb(b, [.24, .5, 0], [.30, .76, .01], .085, .10, c, 7); for (const z of [-.055, .055]) ball(b, .335, .775, z, .052, .055, .052, c, 6); ball(b, .30, .80, 0, .09, .07, .13, c); ball(b, .37, .99, 0, .075, .09, .08, c, 8); ball(b, .33, 1.05, 0, .09, .07, .09, c, 6);
  limb(b, [.32, .82, .12], [.52, 1.02, .08], .036, .03, c, 5); limb(b, [.52, 1.02, .08], [.58, 1.24, .03], .03, .025, c, 5); limb(b, [.27, .82, -.12], [.08, 1.0, -.08], .036, .03, c, 5); limb(b, [0, .18, 0], [.10, 1.18, -.02], .055, .04, RED, 6);
  for (const [x, y, z] of [[.18, 1.24, .08], [.38, 1.27, -.10], [.52, 1.30, .09], [.64, 1.26, -.04], [.30, 1.30, .02], [.05, 1.2, -.06]]) ball(b, x, y, z, .125, .075, .11, RED, 6);
}); }
// 法轮：轮圈、毂、辐；三宝标：圆环上托着三叉
function wheel(b, x, y, r, c) { put(b, rim(), place(x, y, 0, 0, 0, 0, r), c); ball(b, x, y, 0, r * .2, r * .2, r * .17, c, 8); for (let i = 0; i < 12; i++) { const a = i * PI / 6; limb(b, [x + Math.cos(a) * r * .12, y + Math.sin(a) * r * .12, 0], [x + Math.cos(a) * r * .95, y + Math.sin(a) * r * .95, 0], r * .05, r * .05, c, 4); } }
function triratna(b, x, y, k, c) {
  put(b, rim(), place(x, y + .24 * k, 0, 0, 0, 0, .19 * k), c); ball(b, x, y + .24 * k, 0, .09 * k, .09 * k, .07 * k, c, 6); limb(b, [x, y, 0], [x, y + .08 * k, 0], .10 * k, .07 * k, c); limb(b, [x, y + .42 * k, 0], [x, y + .86 * k, 0], .05 * k, .03 * k, c, 5);
  for (const s of [-1, 1]) { limb(b, [x + s * .08 * k, y + .44 * k, 0], [x + s * .27 * k, y + .58 * k, 0], .05 * k, .055 * k, c, 5); limb(b, [x + s * .27 * k, y + .58 * k, 0], [x + s * .21 * k, y + .88 * k, 0], .055 * k, .025 * k, c, 5); }
}

// 一面刻满的板：四个角（左下、右下、右上、左上）、朝向、哪一格；坐标经过现在这一层的位置
const out = (b, P, n) => { const m = b.stack[b.stack.length - 1], v = new T.Vector3(), k = new T.Matrix3().getNormalMatrix(m), N = v.set(...n).applyMatrix3(k).normalize().toArray(); return [P.map((p) => v.set(...p).applyMatrix4(m).toArray()), N]; };
const face = (b, pts, n, cell, c = RED, u0 = 0, u1 = 1) => { const [P, N] = out(b, pts, n); quad(b, P, [N, N, N, N], [uvIn(cell, u0, 0), uvIn(cell, u1, 0), uvIn(cell, u1, 1), uvIn(cell, u0, 1)], c); };
const plain = (b, pts, n, c = RED, k = 1) => { const [P, N] = out(b, pts, n); quad(b, P, [N, N, N, N], [blank, blank, blank, blank], c, k); };

// 四座门各刻什么（前、后，上中下三梁；两柱从下往上四格）
const CARVED = {
  s: { front: ['lotus', 'offering', 'garland'], back: ['seven', 'wheel', 'leaving'], post: ['pillar', 'bodhi', 'stupa', 'descent'], crown: 'lion' },
  n: { front: ['seven', 'lotus', 'garland'], back: ['offering', 'leaving', 'seven'], post: ['feet', 'jeta', 'bodhi', 'descent'], crown: 'elephant' },
  e: { front: ['seven', 'leaving', 'lotus'], back: ['garland', 'wheel', 'offering'], post: ['bodhi', 'feet', 'jeta', 'stupa'], crown: 'elephant' },
  w: { front: ['seven', 'wheel', 'offering'], back: ['garland', 'seven', 'lotus'], post: ['bodhi', 'pillar', 'descent', 'feet'], crown: 'dwarf' },
};
// 尺寸都照北门写，别的门整座按比例小一点。每道横梁：两头的底、高、连卷头的半宽（由下往上；中间拱起 0.1 米）
export const BEAMS = [[5.46, .68, 3.05], [6.813, .635, 2.974], [8.121, .546, 2.898]];
export const TOP = 8.667, HIGH = 10.67; // 最上一道梁的顶；法轮的顶（35 英尺）
const SIZE = { n: 1, e: 33 / 35, s: 34 / 35, w: 33.5 / 35, third: [.62, 5.18 / HIGH, .62] }; // 北 35、东 33 英尺有出处；南 34、西 33.5 是设计；三号塔的门高 17 英尺
// 换圆雕用的接口（#733）：原点都在底面。柱头在柱顶正中，0.69 米见方、高 1.37 米，四面一样，顶面就是下梁的底；
// 托架的原点在柱子外侧的面上、柱顶那么高，+x 朝外，脚靠着柱，头顶着梁头。做好的件写进 CAPITALS、BRACKET 就换掉下面的朴素版：(b, key, low) => 往这一批里放
export const CAPITAL = { y: 4.17, w: .69, h: 1.37 };
export const CAPITALS = { lion: null, elephant: null, dwarf: null };
export const BRACKET = { x: GATE.half + GATE.post / 2, y: CAPITAL.y, h: CAPITAL.h, make: null };
function capital(b, kind, low) { // 朴素版：两层托板夹着一段心，四面各一只兽
  const cap = (h0, h1, a0, a1) => put(b, lump(stack([[h0, a0], [h0 + (h1 - h0) * .6, a1], [h1, a1]])), null, PALE), { h } = CAPITAL; cap(0, .15, .345, .42); cap(h - .18, h, .39, .45); box(b, .34, 1.1, .34, 0, .68, 0, RED);
  for (let i = 0; i < 4; i++) b.within(place(0, .14, 0, i * PI / 2, 0, 0, kind === 'elephant' ? [.98, .92, .72] : [1.35, 1.18, .95]), () => { const at = place(0, 0, 0); if (kind === 'lion') lion(b, at, RED, low ? 6 : 7); else if (kind === 'dwarf') dwarf(b, at); else elephant(b, place(0, 0, .16), RED, low); });
}
// 一座门：原点在两柱中间的地面，+z 朝外；key 决定刻什么；bare：三号塔的小门，少一些
export function* torana(b, m, key, low, bare = false) {
  const K = CARVED[key], X = GATE.half, w = GATE.post / 2, e = low ? 0 : .025, k0 = bare ? SIZE.third : SIZE[key], whole = m.clone().multiply(place(0, 0, 0, 0, 0, 0, k0)), here = (f) => b.within(whole, f);
  for (const s of [-1, 1]) {
    here(() => {
      const x = s * X, a = w - e; let y = 0;
      for (const [cell, h] of [['fence', .37], ...K.post.map((c) => [c, .95])]) { // 柱：四面，一段一段
        const u = cell === 'fence' ? .5 : 1; for (const n of [-1, 1]) { face(b, [[x - n * a, y, n * w], [x + n * a, y, n * w], [x + n * a, y + h, n * w], [x - n * a, y + h, n * w]], [0, 0, n], cell, RED, 0, u); face(b, [[x + n * w, y, n * a], [x + n * w, y, -n * a], [x + n * w, y + h, -n * a], [x + n * w, y + h, n * a]], [n, 0, 0], cell, RED, 0, u); } y += h;
      }
      if (e) for (const [n, k] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) plain(b, [[x + n * w, 0, k * a], [x + n * a, 0, k * w], [x + n * a, 4.17, k * w], [x + n * w, 4.17, k * a]], [n * .707, 0, k * .707], PALE);
    }); yield;
    here(() => b.within(place(s * X, CAPITAL.y, 0), () => (CAPITALS[K.crown] || capital)(b, K.crown, low))); yield;
    here(() => b.within(place(s * BRACKET.x, BRACKET.y, 0, s > 0 ? 0 : PI), () => (BRACKET.make ? BRACKET.make(b, key, low) : yakshi(b, place(.035, .03, 0, 0, 0, 0, [1.28, 1.06, 1.2]), PALE)))); yield;
  }
  for (const [j, [y0, h, wide]] of BEAMS.entries()) { // 三道横梁：中间微微拱起，两头卷起来
    const L = wide - h * .58 * 1.62, d = .27, n = low ? 8 : 16, up = (x) => .1 * (1 - (x / 3) ** 2), f = K.front[2 - j], r = K.back[2 - j];
    here(() => {
      for (let i = 0; i < n; i++) { const a = -L + 2 * L * i / n, c = a + 2 * L / n, p = y0 + up(a), q = y0 + up(c); face(b, [[a, p, d], [c, q, d], [c, q + h, d], [a, p + h, d]], [0, 0, 1], f, RED, i / n, (i + 1) / n); face(b, [[c, q, -d], [a, p, -d], [a, p + h, -d], [c, q + h, -d]], [0, 0, -1], r, RED, 1 - (i + 1) / n, 1 - i / n); plain(b, [[a, p + h, d], [c, q + h, d], [c, q + h, -d], [a, p + h, -d]], [0, 1, 0], PALE, .9); plain(b, [[a, p, d], [c, q, d], [c, q, -d], [a, p, -d]], [0, -1, 0], RED, .8); }
      for (const s of [-1, 1]) {
        const R = h * .58, cx = s * (L + R * .62), cy = y0 + up(L) + h * .52, k = low ? 12 : 20, z = d + .025, at = (a, zz) => [cx + Math.cos(a) * R, cy + Math.sin(a) * R, zz];
        for (let i = 0; i < k; i++) { const p = i / k * PI * 2, q = (i + 1) / k * PI * 2, v = (p + q) / 2; plain(b, [at(p, -z), at(p, z), at(q, z), at(q, -z)], [Math.cos(v), Math.sin(v), 0], PALE); for (const g of [-1, 1]) { const [P, N] = out(b, [[cx, cy, g * z], at(p, g * z), at(q, g * z)], [0, 0, g]), U = (a) => uvIn('volute', .5 + .47 * Math.cos(a) * s * g, .5 + .47 * Math.sin(a)); tri(b, P, [N, N, N], [uvIn('volute', .5, .5), U(p), U(q)], RED); } }
      }
    }); yield;
    if (j === 2) continue; const g0 = y0 + h + .06, g1 = BEAMS[j + 1][0] + .06, g = g1 - g0 + .06; // 梁和梁中间：柱的正上方一块方石，三根短柱，短柱间立着小象
    here(() => {
      for (const s of [-1, 1]) { const x = s * X, a = .33; for (const n of [-1, 1]) { face(b, [[x - n * a, g0 - .03, n * .26], [x + n * a, g0 - .03, n * .26], [x + n * a, g1 + .03, n * .26], [x - n * a, g1 + .03, n * .26]], [0, 0, n], j ? 'rosette' : 'stupa'); face(b, [[x + n * a, g0 - .03, n * .26], [x + n * a, g0 - .03, -n * .26], [x + n * a, g1 + .03, -n * .26], [x + n * a, g1 + .03, n * .26]], [n, 0, 0], 'rosette'); } if (!bare) elephant(b, place(s * 2.05, g0 - .03, 0, s * PI / 2, 0, 0, .5), RED, true); }
      for (const x of [-.68, 0, .68]) box(b, .17, g, .22, x, (g0 + g1) / 2, 0, PALE); for (const x of [-.34, .34]) if (bare) box(b, .1, g, .16, x, (g0 + g1) / 2, 0, PALE); else elephant(b, place(x, g0 - .02, 0, 0, 0, 0, [.52, .5, .42]), RED, true);
    }); yield;
  }
  here(() => { // 顶上：法轮在中间，两个持拂尘的药叉，两柱的上方是三宝标
    const y = TOP + .08; put(b, lump(stack([[0, .42], [.10, .46], [.16, .34], [.34, .30], [.40, .38], [.46, .38]])), place(0, y, 0, 0, 0, 0, [1, 1.3, .62]), PALE); wheel(b, 0, HIGH - .6 * 1.13, .6, RED);
    for (const s of [-1, 1]) { if (!bare) yaksha(b, place(s * .82, y - .02, 0, 0, 0, 0, [s, 1, 1])); box(b, .42, .14, .36, s * X, y + .04, 0, PALE); triratna(b, s * X, y + .1, 1.32, RED); if (!bare) lion(b, place(s * 2.2, y - .08, 0, s * PI / 2, 0, 0, .62), RED, 6); }
  }); yield;
}
