// 静山寺 · 嵩岳寺塔里塔外（#763）：门道和塔心室、月台、甬道、隋塔、辅山顶的塔、石阶、禅院、泉。
// 月台、甬道的位置和高低照考古（转述，待核）；塔心室内径约 5 米、往上收、叠涩内檐照现存（待核）；隋塔、十三级塔的样子没有查到，是设计。
import * as T from '../vendor/three.module.min.js';
import { TOWER, YUETAI, CAUSEWAY as W, SUI, FUSHAN, FLIGHTS, PATH, pathX, axis, land, SPRING, ZEN, HALLS } from '../shared/songyue.js';
import { bx, stack, round, slab, place, rnd, span, reseed } from './foguang-kit.js';
import { hall } from './songyue-hall.js';
import { amita } from './songyue-amita.js';
import { dipa } from './songyue-dipa.js';
import { land as hill, boulder } from './songyue-hill.js';

const PI = Math.PI, Q = PI / 2, BRICK = 0x9c8867, STONE = 0x9f9680, BLUE = 0x868b86, RED = 0x883325, DARK = 0x51291e, FACE = { s: 0, w: -Q, e: Q };
const quad = (a, b, c, d) => [a, b, c, a, c, d];
// 一片面：way 是它大致朝哪边，正反照它定
function face(S, k, pts, way, c) {
  const a = new T.Vector3(...pts[0]), n = new T.Vector3(...pts[1]).sub(a).cross(new T.Vector3(...pts[2]).sub(a)), t = n.dot(new T.Vector3(...way)) >= 0 ? pts : pts.map((_, i) => pts[i - i % 3 + [0, 2, 1][i % 3]]), g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(t.flat(), 3)); g.computeVertexNormals(); S[k].put(g, c, null, { wobble: .02 }); g.dispose();
}
// 一块石、砖，说顶面多高
const block = (S, k, w, h, d, c, x, top, z, ry = 0, rx = 0, wobble = .12, r = .02) => S[k].put(bx(w, h, d, S.low ? 0 : r), c, place(x, top - h / 2, z, ry, rx), { wobble });

// ---------- 塔心室：底下十二边，上面八边，一层层叠涩收上去，黑着；四面门道，南北走得过去，东面的板门关着 ----------
export function tower(S) {
  const R = TOWER.room, y0 = TOWER.base, d = TOWER.door, D = TOWER.deep, spring = y0 + 2.17, w = R * Math.tan(PI / 12), n = S.low ? 6 : 10, C = 0x8d7a5e, OUT = 0x9b896a, big = .791, bigY = 5.96, top = 8, IN = [0, 0, -1], BACK = [0, 0, 1];
  const arc = (r, y, i, z) => [r * Math.cos(i / n * PI), y + r * Math.sin(i / n * PI), z];
  for (let k = 0; k < 12; k++) S.at(place(0, 0, 0, k * PI / 6), () => {
    if (k % 3) return face(S, 'brick', quad([w, y0, R], [-w, y0, R], [-w, top, R], [w, top, R]), IN, C);
    for (const s of [-1, 1]) {
      face(S, 'brick', quad([s * w, y0, R], [s * d, y0, R], [s * d, top, R], [s * w, top, R]), IN, C); face(S, 'brick', quad([s * d, y0, R], [s * d, y0, D], [s * d, spring, D], [s * d, spring, R]), [-s, 0, 0], C);
      face(S, 'brick', quad([s * d, y0, D], [s * big, y0, D], [s * big, bigY, D], [s * d, spring, D]), BACK, OUT);
    }
    for (let i = 0; i < n; i++) { const a = arc(d, spring, i, R), b = arc(d, spring, i + 1, R), e = arc(d, spring, i, D), f = arc(d, spring, i + 1, D); face(S, 'brick', quad(a, b, [b[0], top, R], [a[0], top, R]), IN, C); face(S, 'brick', quad(e, f, arc(big, bigY, i + 1, D), arc(big, bigY, i, D)), BACK, OUT); face(S, 'brick', quad(a, b, f, e), [-Math.cos((i + .5) / n * PI), -Math.sin((i + .5) / n * PI), 0], C); }
    if (k === 3) { S.box('wood', 2 * d + .1, 2.9, .1, RED, 0, y0 + 1.4, D - .24); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) S.box('wood', d - .1, .1, .18, DARK, s * d / 2, y0 + .4 + i * .62, D - .24); }
  });
  const ring = (r0, a, r1, b, c, g = 8) => { for (let k = 0; k < g; k++) { const t = PI / g, u = (2 * k + 1) * t, p = (q, v, e) => { const l = q / Math.cos(t), z = u + e * t; return [Math.sin(z) * l, v, Math.cos(z) * l]; }; face(S, 'brick', quad(p(r0, a, -1), p(r0, a, 1), p(r1, b, 1), p(r1, b, -1)), a === b ? [0, -1, 0] : [-Math.sin(u), 0, -Math.cos(u)], c); } };
  const m = S.low ? 5 : 9, dy = (24 - top) / m; let y = top, r = 2.05; ring(R * 1.06, y, r, y, 0x6f604b);
  for (let i = 0; i < m; i++) { ring(r, y, r - .02, y + dy * .72, 0x7c6c54); for (let j = 0; j < 3; j++) { const a = r - .02 - j * .1, v = y + dy * (.72 + j * .09); ring(a, v, a - .1, v, 0x665844); ring(a - .1, v, a - .1, v + dy * .1, 0x7c6c54); } r = Math.max(.75, r - .15); y += dy; } ring(r + .5, y, .01, y, 0x4a4033);
}

// ---------- 月台、步道、甬道 ----------
const slabs = (S, x0, x1, z0, z1, y, c, size = .62) => { for (let z = z0; z < z1 - .05; z += size) { const n = Math.max(1, Math.round((x1 - x0) / (size * 1.25))), l = Math.min(size, z1 - z), w = (x1 - x0) / n; for (let i = 0; i < n; i++) block(S, 'stone', w - .015, .1, l - .015, c, x0 + w * (i + .5), y + span(-.006, .006), z + l / 2, 0, 0, .13, .012); } };
export function platform(S) {
  reseed(39); const Y = YUETAI; block(S, 'brick', 2 * Y.half, Y.y + .4, Y.z1 - Y.z0, BRICK, 0, Y.y - .06, (Y.z0 + Y.z1) / 2); for (const s of [-1, 1]) slabs(S, s < 0 ? -Y.half : .52, s < 0 ? -.52 : Y.half, Y.z0, Y.z1, Y.y, 0xa39272, .4); slabs(S, -.5, .5, Y.z0, Y.z1, Y.y + .004, BLUE, .66); // 条砖铺面，正中青石
  for (let i = 0; i < Y.n; i++) { const t = Y.run / Y.n, h = Y.y / Y.n; block(S, 'stone', 2 * Y.step, h + .1, t + .06, BLUE, 0, Y.y - h * (i + .5), Y.z1 + t * (i + .5)); }
  for (const s of [-1, 1]) S.brick.put(slab([[0, -.5], [0, Y.y + .02], [-.2, Y.y + .02], [-Y.run - .1, .12], [-Y.run - .1, -.5]], .3, .015), BRICK, place(s * (Y.half - .14), 0, Y.z1, Q));
  // 甬道：砖砌的高路，从台基上六级，往北慢慢没进坡里；两旁各一道小阶
  const run = W.foot - W.z0, up = W.y - TOWER.base, t = run / W.n, h = up / W.n; for (let i = 0; i < W.n; i++) block(S, 'stone', 2 * W.half, h + .1, t + .05, STONE, 0, TOWER.base + h * (i + .5), W.foot - t * (i + .5));
  S.brick.put(slab([[-W.foot, -.6], [-W.foot, TOWER.base - .06], [-W.z0, W.y - .16], [-W.z1 + .6, W.y - .16], [-W.z1 + .6, .6]], 2 * W.half - .04, .01), BRICK, place(0, 0, 0, Q)); slabs(S, -W.half + .02, W.half - .02, W.z1 - .4, W.z0, W.y, 0xa99a7c, .56);
  const curb = (s, pts) => S.brick.put(slab(pts, .24, .02), 0xa08c6a, place(s * (W.half + .06), 0, 0, Q)), a = -(W.cross + W.crossHalf), b = -(W.cross - W.crossHalf); // 路边一道矮的砖沿
  for (const s of [-1, 1]) {
    curb(s, [[-W.foot + .02, -.3], [-W.foot + .02, TOWER.base + .18], [-W.z0, W.y + .2], [a, W.y + .2], [a, -.1]]); curb(s, [[b, 0], [b, W.y + .2], [23.8, W.y + .2], [23.8, 1]]);
    const g = land(W.half + W.run, W.cross), q = (W.y - g) / W.steps, l = W.run / W.steps; for (let i = 0; i < W.steps; i++) { const y = W.y - q * (i + .5); block(S, 'stone', l + .05, y - g + .5, 2 * W.crossHalf, STONE, s * (W.half + l * (i + .5)), y, W.cross); }
  }
}

// ---------- 山路：铺得不整齐的石板、三段石阶、塔到两殿、绕塔一圈 ----------
export function road(S) {
  reseed(684); for (const f of FLIGHTS) {
    const n = f.n, t = (f.z1 - f.z0) / n, y0 = axis(f.z0), h = (y0 - axis(f.z1)) / n, south = f.z0 > 0, w = south ? 3.1 : 4.6; for (let i = 0; i < n; i++) { const z = f.z0 + t * (i + .5), x = south ? pathX(z) : 0, c = .36 + .28 * rnd(); for (const [a, b] of [[0, c], [c, 1]]) block(S, 'stone', w * (b - a) - .02, .34, t + .07, STONE, x - w / 2 + w * (a + b) / 2, y0 - h * (i + .5) + span(-.012, .012), z, span(-.012, .012), 0, .15, .025); }
  }
  const inStairs = (z) => FLIGHTS.some((f) => z > f.z0 - .3 && z < f.z1 + .3); let z = 78;
  while (z > 11.6) { const d = span(.62, .95), m = z - d / 2, n = rnd() < .5 ? 2 : 3, w = (PATH.half * 2 + span(-.3, .3)) / n, x0 = pathX(m) - w * n / 2 + span(-.12, .12), tilt = Math.atan((axis(m - .3) - axis(m + .3)) / .6); z -= d; if (inStairs(m) || rnd() < .08) continue; for (let i = 0; i < n; i++) { const x = x0 + w * (i + .5); if (rnd() > .08) block(S, 'stone', w - span(.03, .1), .12, d - span(.03, .09), STONE, x, land(x, m) + .03, m, span(-.06, .06), tilt, .17, .025); } }
  for (const h of HALLS) if (h.face !== 's') { const s = Math.sign(h.x); for (let x = 7.4; x < Math.abs(h.x) - h.hd - h.out - h.run - .6; x += .78) for (const k of [-1, 0, 1]) if (rnd() > .08) block(S, 'stone', .74, .1, .8, STONE, s * (x + .37), land(s * x, k * .83) + .03, k * .83 + span(-.03, .03), span(-.04, .04), 0, .16); }
  for (let a = 0; a < 40; a++) { const t = a / 40 * PI * 2, x = Math.sin(t) * 9.6, q = Math.cos(t) * 9.6; if (Math.abs(x) > 3 && Math.abs(q) > 1.8 && rnd() > .1) block(S, 'stone', 1.4, .1, .85, STONE, x, land(x, q) + .03, q, t, 0, .16); }
}

// ---------- 方的密檐小塔：隋塔（一层高身、五重檐，朴素）、辅山顶的十三级塔（只有轮廓）；样子是设计 ----------
function brickPagoda(S, w, h, tiers, { body = .34, eave = .3, rows = 4, door = true } = {}) {
  const c = 0xab9774, up = h * body, gap = (h - up - w * .55) / tiers, box4 = (a, b, r0, r1, k = c) => S.brick.put(stack([[a, r0], [b, r1]]), k); let y = up, r = w * .97; box4(0, up, w, r);
  for (let i = 0; i < tiers; i++) { const next = w * (1 - .62 * ((i + 1) / tiers) ** 1.35), e = eave * (1 - .35 * i / tiers), s = gap * .42 / rows; for (let j = 0; j < rows; j++) { const q = r + e * (j + 1) / rows; box4(y + j * s, y + (j + 1) * s, q, q, j % 2 ? c : 0x988463); } box4(y + gap * .42, y + gap * .60, r + e * .92, next, 0x8a785a); box4(y + gap * .60, y + gap, next, next * .985); y += gap; r = next; }
  S.stone.put(round([[r * 1.15, 0], [r * 1.1, w * .08], [r * .6, w * .14], [r * .75, w * .26], [r * .3, w * .32], [r * .34, w * .42], [0, w * .56]], S.low ? 8 : 12), STONE, place(0, y, 0)); if (!door) return;
  const dw = w * .27, dh = up * .56, bow = (q, y1, way) => (way ? [1, 2, 3, 4, 5] : [5, 4, 3, 2, 1]).map((i) => [q * Math.cos(i / 6 * PI), y1 + q * Math.sin(i / 6 * PI)]), o = dw + .16;
  S.wood.put(slab([[-dw, 0], [dw, 0], [dw, dh * .72], ...bow(dw, dh * .72, true), [-dw, dh * .72]], .06, 0), 0x3a2f25, place(0, .02, w * .985)); S.brick.put(slab([[-o, 0], [-dw, 0], [-dw, dh * .72], ...bow(dw, dh * .72, false), [dw, dh * .72], [dw, 0], [o, 0], [o, dh * .74], ...bow(o, dh * .74, true), [-o, dh * .74]], .16, 0), c, place(0, .02, w)); block(S, 'stone', 2 * dw + .5, .1, .3, STONE, 0, .1, w + .1);
}
export function pagodas(S) {
  const y = land(SUI.x, SUI.z) + SUI.base, P = SUI.half + SUI.out; block(S, 'stone', 2 * P + .16, .16, 2 * P + .16, STONE, SUI.x, y, SUI.z); block(S, 'brick', 2 * P, SUI.base + .9, 2 * P, BRICK, SUI.x, y - .1, SUI.z); for (let i = 1; i < 4; i++) block(S, 'stone', 1.5, .4, .32, STONE, SUI.x, y - i * SUI.base / 4, SUI.z + P + i * .26 - .04);
  S.at(place(SUI.x, y, SUI.z), () => brickPagoda(S, SUI.half, SUI.h - SUI.base, 5)); const f = hill(FUSHAN.x, FUSHAN.z); block(S, 'brick', 9, 2.4, 9, BRICK, FUSHAN.x, f + .8, FUSHAN.z); S.at(place(FUSHAN.x, f + .8, FUSHAN.z), () => brickPagoda(S, 2.7, 24, 13, { body: .2, eave: .6, rows: 1, door: false }));
}

// ---------- 殿、禅院、泉：木构都用 songyue-hall.js 的一套构件 ----------
const at = function* (S, m, o) { const it = hall(S, o); for (let end = false; !end;) { S.at(m, () => { end = it.next().done; }); yield; } };
export const halls = (i, far) => function* (S) { const h = HALLS[i], m = place(h.x, h.y, h.z, FACE[h.face]); if (h.key === 'seven' || h.key === 'dining') return yield* at(S, m, { ...h, base: true, far }); const it = (h.key === 'dipa' ? dipa : amita)(S, far); for (let end = false; !end;) { S.at(m, () => { end = it.next().done; }); yield; } };
export function* zen(S) { // 西方禅院：一间屋、一段院墙，从东边只看得到一角
  yield* at(S, place(ZEN.x, ZEN.y, ZEN.z, Q - .06, 0, 0, .74), { bays: [3.6, 4, 3.6], deep: [3.6, 3.6], far: true, step: 2 });
  for (const [x0, z0, x1, z1] of [[-38.8, -22.2, -52, -22.2], [-38.8, -26, -38.8, -22.2], [-38.8, -42, -38.8, -36.6]]) { const l = Math.hypot(x1 - x0, z1 - z0), m = [(x0 + x1) / 2, (z0 + z1) / 2]; S.at(place(m[0], hill(...m), m[1], Math.atan2(-(z1 - z0), x1 - x0)), () => { S.box('brick', l, 1.4, .5, 0x83765f, 0, -.2, 0); S.box('wall', l, 1.35, .36, 0xd3c4a0, 0, 1.1, 0); for (const s of [-1, 1]) S.quad('roof', [[-s * l / 2, 1.76, s * .46], [s * l / 2, 1.76, s * .46], [s * l / 2, 2.08, 0], [-s * l / 2, 2.08, 0]], [[0, 0], [l, 0], [l, .6], [0, .6]], 0x6f6d64); }); }
}
export function spring(S) { // 泉：石砌的小池（僧传：「却坐階上聽僧誦經……以足蹋泉立竭」）
  const { x, z, r, y } = SPRING; for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + .2; block(S, 'stone', .72, .44, .3, i % 2 ? STONE : 0x928975, x + Math.sin(a) * r, y + .34 + span(-.03, .03), z + Math.cos(a) * r, a, 0, .15, .05); } S.stone.put(round([[r, 0], [r, .02], [0, .03]], 12), 0x4d4a3c, place(x, y + .02, z));
  for (let i = 0; i < 5; i++) boulder(S.stone, x - 1.5 + i * .72, y + .1, z - r - .55 - .3 * (i % 2), span(.35, .62), 40 + i, [1.2, .9, 1]);
}
