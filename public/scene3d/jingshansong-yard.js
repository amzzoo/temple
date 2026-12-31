// 静山寺 · 径山寺：僧堂以外的房舍和地——双径、五凤楼、长廊、普光明殿、法堂和方丈楼、钟楼、香积厨、井和龙王殿。山、溪、草木在 jingshansong-hill.js。
// 尺寸位置从 shared/jingshansong.js 读；只有「九间」「百尺之楼」等文字有出处，其余是推和设计，见 docs/sutra/places/jingshan-song.md。
import * as T from '../vendor/three.module.min.js';
import { FOOT, PATHS, pathX, GATE, WINGS, CORRIDOR, HALL, YUETAI, SIDE, REAR, COURT, DHARMA, BELL, KITCHEN, WELL, LONGWANG, LAMPS, BURNER } from '../shared/jingshansong.js';
import { bx, stack, round, slab, place, fbm, rnd, span, reseed } from './foguang-kit.js';
import { C, storey, roofOn, roof, column, panel, plinth, stairs, rail, edges, step } from './jingshansong-wood.js';
import { land, STREAM } from './jingshansong-hill.js';

const PI = Math.PI, Q = PI / 2, half = (l) => l.reduce((a, b) => a + b) / 2;

// 同一个点上的几个面法线取平均：石头是圆的，不是一片片的
function soften(g) { const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); for (let i = 0; i < p.count; i++) { const k = key(i), a = m.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); m.set(k, a); } for (let i = 0; i < p.count; i++) { const a = m.get(key(i)), l = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } }

// ---------- 双径的石阶、山门前的地、院子的地、挡土的石墙、院墙 ----------
export function* ground(S) {
  reseed(736); const flag = (w, h, d, x, y, z, ry = 0) => S.stone.put(bx(w, h, d, 0), C.stone, place(x, y, z, ry, 0, span(-.008, .008)), { wobble: .13 });
  const n = PATHS.n, t = (PATHS.z1 - PATHS.z0) / n, r = -FOOT.y / n;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const z = PATHS.z0 + t * (i + .5), x = pathX(z, s), w = 2 * PATHS.half + .1, c = .38 + .24 * rnd(); for (const [a, b] of [[0, c], [c, 1]]) step(S, w * (b - a) - .02, .26, t + .07, place(x - w / 2 + w * (a + b) / 2, -r * (i + .5) - .13 + span(-.008, .008), z)); }
  for (let i = 0; i < 64; i++) { const z = span(60, 68.4), x = span(-5.4, 5.4); flag(span(.7, 1.3), .14, span(.6, 1), x, land(x, z) - .042 + (i % 4) * .008 /* 相叠的几块错开高低 */, z, span(-.3, .3)); } // 山脚：铺得不整齐的石板
  yield; const quad = (x0, x1, z0, z1, y, c) => S.quad('floor', [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [[x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]], c);
  const way = (x0, x1, z0, z1, y) => { quad(x0, x1, z0, z1, y + .012, 0xa8a496); for (const x of [x0, x1]) S.box('stone', .26, .12, z1 - z0, C.stone, x, y - .035, (z0 + z1) / 2); };
  quad(-20.6, 20.6, 37.4, 46.35, 0, 0x857f71); way(-3, 3, 39.3, 46.3, 0); quad(-22.35, 22.35, -20.2, 25.3, .988 /* 比踏道和台基边石低一点，不叠面 */, 0x807a6c); way(-3, 3, 10.4, 25.2, 1); quad(25.7, 47.4, 1.3, 22.7, 1, 0x807b6e);
  for (const s of [-1, 1]) { quad(s < 0 ? -26 : 22.3, s < 0 ? -22.3 : 26, -22.2, 26.2, CORRIDOR.y, 0x8b887c); S.box('stone', .3, .2, 48, C.stone, s * 22.3, CORRIDOR.y - .09, 2); S.at(place(s * (SIDE.x0 + SIDE.x1) / 2, 0, SIDE.z0), () => stairs(S, (SIDE.x1 - SIDE.x0) / 2, 0, SIDE.z1 - SIDE.z0, REAR.y, COURT.y, { cheeks: false })); }
  quad(-29.2, 29.2, -56, -24.9, 2.979, 0x7e796c); quad(-17.5, 17.5, -25, -20.4, 2.979, 0x7e796c); quad(29.2, 47.4, -47.4, -21.7, 3, 0x7a7567); way(-3, 3, -36, -20.5, 3);
  for (const [x0, x1, z, y0, y1] of [[-29.4, -22.2, -24.6, -1, 3], [22.2, 47.6, -22, -1, 3], [-19, 19, 46.6, -1.2, -.06]]) { S.box('brick', x1 - x0, y1 - y0, .6, 0x79776c, (x0 + x1) / 2, (y0 + y1) / 2, z); S.box('stone', x1 - x0, .14, .76, C.stone, (x0 + x1) / 2, y1 + .02, z); }
  for (const s of [-1, 1]) rail(S, [s * 6.5, 46.3], [s * 18.9, 46.3], 0);
  yield; // 院墙：白壁、瓦顶；墙外是竹
  const low = (x0, z0, x1, z1, y) => { const l = Math.hypot(x1 - x0, z1 - z0), a = l / 2; S.at(place((x0 + x1) / 2, y, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0)), () => {
    S.box('brick', l, .5, .44, C.brick, 0, .2, 0); S.box('wall', l, 2, .34, C.lime, 0, 1.4, 0); S.box('wood', l, .08, .9, C.dark, 0, 2.38, 0); S.box('roof', l, .16, .2, C.ridge, 0, 2.86, 0);
    for (const s of [-1, 1]) S.quad('roof', [[-s * a, 2.42, s * .52], [s * a, 2.42, s * .52], [s * a, 2.82, 0], [-s * a, 2.82, 0]], [[0, 0], [l, 0], [l, .65], [0, .65]], C.tile); }); };
  for (const v of [[47.5, 1.2, 47.5, 22.8, 1], [26, 1.3, 47.5, 1.3, 1], [26, 22.7, 47.5, 22.7, 1], [47.5, -47.4, 47.5, -22, 3], [27, -47.5, 47.5, -47.5, 3], [-29.2, -56, -29.2, -24.8, 3], [-29.2, -56, 29, -56, 3], [28.6, -56, 28.6, -47.4, 3]]) low(...v);
}

// ---------- 楼：下层、腰檐、平座、上层、歇山顶 ----------
function tower(S, { bays, deep, h1, h2, r = .22, s = 1, fill1, fill2, inset = 1.1, pitch = .62, hip = 3.2, lift = .9, corner = 5, ridge = 1, full = false, reach = 1.25 }) {
  const a = storey(S, { bays, deep, h: h1, r, s, fill: fill1, full }), depth = reach + a.out + inset, R = roof(S, roofOn(a, { reach, depth, run: depth, rise: depth * .5, lift: lift * .85, corner }), { wall: a.out + reach });
  const hw = a.hw - inset, hd = a.hd - inset, y = R.y + R.rise + .1, y2 = y + .48, e = .72, o = { k: 'wood', c: C.red, h: .82, gap: 2.2 };
  for (const [w, x, z, ry] of [[2 * hw, 0, hd, 0], [2 * hw, 0, -hd, 0], [2 * hd, hw, 0, Q], [2 * hd, -hw, 0, Q]]) S.box('wood', w + .3, .62, .3, C.dark, x, y + .05, z, ry);
  S.box('wood', 2 * hw + 1.7, .12, 2 * hd + 1.7, C.wood, 0, y + .42, 0); for (const q of [-1, 1]) { rail(S, [-hw - e, q * (hd + e)], [hw + e, q * (hd + e)], y2, o); rail(S, [q * (hw + e), -hd - e], [q * (hw + e), hd + e], y2, o); }
  const b = storey(S, { bays: bays.map((v) => v * hw / a.hw), deep: deep.map((v) => v * hd / a.hd), h: h2, r: r * .9, s: s * .95, fill: fill2, y: y2 }); roof(S, roofOn(b, { reach, pitch, hip, lift, corner }), { wall: b.out + reach, ridge }); return y2;
}
export function* gate(S) { // 五凤楼：九间正楼，两旁垛楼，往南伸出两座阙，廊墙相连
  const g = GATE, w = half(g.bays), d = half(g.deep), x1 = g.bays[4] / 2, x3 = x1 + g.bays[3], rows = [d - g.deep[0], -d + g.deep[2]], E = edges(g.deep);
  S.at(place(0, g.y, g.z), () => {
    plinth(S, -w - g.out, w + g.out, -d - g.out, d + g.out, 1.4, { cut: g.half + .3 }); stairs(S, g.half + .3, d + g.out, g.step, 0, -1);
    tower(S, { bays: g.bays, deep: g.deep, h1: 4.7, h2: 3.3, r: .25, full: true, inset: 1.15, fill1: (f, i) => (f === 'f' || f === 'b' ? (Math.abs(i - 4) < 2 ? null : 'bars') : 'wall'), fill2: (f, i) => (f === 'f' || f === 'b' ? (Math.abs(i - 4) < 4 ? 'door' : 'bars') : 'wall'), pitch: .64, hip: 3, lift: 1.05, ridge: 1.15 });
    // 门道：两排内柱、梁、天花、两边的墙；门扇开着，贴着北面一排柱
    for (const x of [-x3, -x1, x1, x3]) { for (const q of rows) column(S, x, q, 4.7, .25); S.box('wood', .3, .42, 2 * d, C.wood, x, 4.5, 0); } for (const q of rows) S.box('wood', 2 * x3, .4, .28, C.wood, 0, 4.5, q);
    for (const s of [-1, 1]) g.deep.forEach((l, i) => S.at(place(s * (x3 + .02), 0, (E[i] + E[i + 1]) / 2, -s * Q), () => panel(S, 'wall', l - .4, 4.5)));
    for (let i = 0; i < 24; i++) S.box('wood', 2 * x3, .14, .12, C.pale, 0, 4.8, -d + .2 + i * .42); S.quad('wood', [[-x3, 4.9, -d], [x3, 4.9, -d], [x3, 4.9, d], [-x3, 4.9, d]], [[0, 0], [13, 0], [13, 10], [0, 10]], C.pale);
    for (const c of [-1, 0, 1]) { const m = c * (x1 + g.bays[3] / 2), W = g.bays[c ? 3 : 4] / 2 - .3; S.box('wood', 2 * W + .2, .5, .2, C.dark, m, 4.05, rows[1]); for (const s of [-1, 1]) if (Math.abs(m + s * W) > x3 - .5) { const x = m + s * (W + .1); S.box('wood', .08, 3.7, 1.7, C.red, x, 1.95, rows[1] - 1.05); for (let k = 0; k < 4; k++) S.box('wood', .05, .1, 1.6, C.dark, x - s * .06, .5 + k * .95, rows[1] - 1.05); } }
  });
  const { x, z, half: h, que, queHalf: q } = WINGS; for (const s of [-1, 1]) {
    yield;
    const mass = (cx, cz, a, b, y0, y1) => { S.box('brick', 2 * a, y1 - y0, 2 * b, C.brick, cx, (y0 + y1) / 2, cz); S.box('stone', 2 * a + .3, .26, 2 * b + .3, C.stone, cx, y1, cz); };
    mass(s * x, z, h, h, -.7, 4.3); mass(s * x, que, q, q, -3, 3.9); mass(s * (x + .5), (z + que) / 2, 1.7, (que - z) / 2, -2, 3.7); mass(s * 20.2, z - .6, 1.3, 2.4, -.2, 4);
    const top = (cz, a, y, k) => S.at(place(s * x, y, cz, -s * Q), () => { const l = [a * .56, a * .88, a * .56], o = { k: 'wood', c: C.red, h: .8 }, b = storey(S, { bays: l, deep: l, h: 3 * k, r: .17, s: .72, between: (f, w) => (w > a * .7 ? 1 : 0), fill: (f, i) => (i === 1 ? 'door' : 'bars') }); roof(S, roofOn(b, { reach: .95, pitch: .82, hip: 1.7 * k, lift: .85, corner: 3.4 }), { wall: b.out + .95, ridge: .72 }); for (const e of [-1, 1]) { rail(S, [-a, e * a], [a, e * a], 0, o); rail(S, [e * a, -a], [e * a, a], 0, o); } });
    top(z, h - .25, 4.43, 1.05); yield; top(que, q - .2, 4.03, .9);
    S.at(place(s * (x + .5), 3.83, (z + que) / 2 + .3, Q), () => { const l = (que - z) / 2 - 2.6; for (const e of [-1, 1]) { for (const k of [-1, 0, 1]) column(S, k * l, e * 1.2, 2.3, .11); S.box('wood', 2 * l, .2, .14, C.wood, 0, 2.3, e * 1.2); } roof(S, roofOn({ hw: l + .1, hd: 1.2, out: 0, y: 2.4 }, { reach: .6, pitch: .6, lift: 0 }), { wall: .6, ridge: .45, ends: false, side: false }); }); // 相连的廊
  }
}

export function* corridors(S) { // 长廊：十二间，朝院子开着，后墙是白壁和直棂窗
  const c = CORRIDOR, n = 12, bays = Array(n).fill(c.bay); for (const s of [-1, 1]) yield S.at(place(s * c.x, c.y, (c.z0 + c.z1) / 2, -s * Q), () => {
    const door = s < 0 ? 2 : 3, b = storey(S, { bays, deep: [3.2], h: 3.05, r: .15, s: .5, between: () => 0, fill: (f, i) => (f === 'f' ? null : f === 'b' ? (i === door ? null : i % 2 ? 'bars' : 'wall') : 'wall') }), R = roof(S, roofOn(b, { reach: .8, pitch: .6, lift: .5 }), { wall: 1.1, inside: true, ridge: .6 }), top = R.front(0, 0);
    for (const x of edges(bays)) { S.box('wood', .16, .3, 3.2, C.wood, x, 3.35, 0); S.box('wood', .14, top - 3.7, .14, C.wood, x, (top + 3.3) / 2, 0); } S.box('wood', 48, .16, .16, C.wood, 0, top - .24, 0);
    for (let i = 0; i < n; i++) { const x = -24 + 4 * (i + .5), z = 2 + s * x; if (z > 14 && z < 18 || z > -14 && z < -10 || s > 0 && z > 10 && z < 14) continue; S.box('wood', 3.75, .08, .36, C.dark, x, .46, 1.6); S.box('wood', 3.75, .3, .06, C.wood, x, .24, 1.6); }
    const x = 24 - 4 * (door + .5); for (const q of [-1, 1]) S.box('wood', .16, 2.9, .22, C.dark, x + q * 1.72, 1.45, -1.6); S.box('wood', 3.6, .3, .2, C.dark, x, 2.75, -1.6); // 后墙的门框
  });
}

export function* hall(S) { // 普光明殿：七间重檐歇山；台、月台、石栏
  const h = HALL, y = YUETAI, hd = half(h.deep); S.at(place(0, h.y, 0), () => {
    plinth(S, -h.px, h.px, h.z0, h.z1, 2.1); plinth(S, -y.x, y.x, h.z1 - .4, y.z1, 2.1, { cut: y.half + .3 }); stairs(S, y.half, y.z1, y.run, 0, -2, { cheeks: .33 });
    for (const s of [-1, 1]) { rail(S, [s * (h.px - .12), h.z1 - .15], [s * (h.px - .12), SIDE.z0 + .1], 0); rail(S, [s * y.x, h.z1 - .15], [s * h.px, h.z1 - .15], 0); rail(S, [s * (y.x - .12), h.z1], [s * (y.x - .12), y.z1 - .1], 0); rail(S, [s * (y.half + .45), y.z1 - .15], [s * (y.x - .1), y.z1 - .15], 0); S.box('brick', .5, 1.988, SIDE.z1 - SIDE.z0 + .6, C.brick, s * (h.px - .1), -1.006, (SIDE.z0 + SIDE.z1) / 2); } });
  yield; S.at(place(0, h.y, h.z), () => {
    const a = storey(S, { bays: h.bays, deep: h.deep, h: 4.6, r: .28, full: true, fill: (f, i, n) => (f === 'f' ? (i && i < n - 1 ? 'door' : 'win') : f === 'b' && i === 3 ? 'door' : 'wall') }), t = 1.3 + a.out + h.bays[0], R = roof(S, roofOn(a, { reach: 1.3, depth: t, run: t, rise: t * .5, lift: .95, corner: 5.4 }), { wall: a.out + 1.3 }), y1 = R.y + R.rise; // 副阶的一圈腰檐
    const b = storey(S, { bays: h.bays.slice(1, 6), deep: h.deep.slice(1, 3), h: 1.75, r: .3, s: 1.12, y: y1 + .1, fill: () => 'wall' }); roof(S, roofOn(b, { reach: 1.5, pitch: .68, hip: 3.4, lift: 1.25, corner: 6.2 }), { wall: b.out + 1.5, ridge: 1.35 });
    S.box('wood', 1.5, 2.1, .1, C.red, 0, y1 + 1, hd - h.deep[0] + .35, 0, .16); S.box('wood', 1.26, 1.8, .1, 0x2c3b3a, 0, y1 + 1, hd - h.deep[0] + .4, 0, .16); // 匾：空的，没有字
  });
}
export function dharma(S) { // 法堂七间，上层是方丈
  const d = DHARMA; S.at(place(0, d.y, 0), () => { plinth(S, -d.px, d.px, d.z - 8.6, d.z1, 1.3, { cut: d.half + .3 }); stairs(S, d.half, d.z1, d.run, 0, -1.2, { cheeks: .29 }); for (const s of [-1, 1]) rail(S, [s * (d.half + .45), d.z1 - .15], [s * d.px, d.z1 - .15], 0); });
  S.at(place(0, d.y, d.z), () => tower(S, { bays: d.bays, deep: d.deep, h1: 4.1, h2: 3.1, r: .24, s: .94, fill1: (f, i) => (f === 'f' ? 'door' : f === 'b' ? 'wall' : i === 1 ? 'win' : 'wall'), fill2: (f) => (f === 'f' ? 'door' : 'win'), hip: 2.8, lift: 1, ridge: 1.05 }));
}
export function bell(S) { // 钟楼：「前耸百尺之楼，以安洪钟」。下层实，上层开着，看得见钟
  const b = BELL, l = [2.7, 3.4, 2.7]; S.at(place(b.x, b.y, b.z), () => {
    plinth(S, -b.half - .7, b.half + .7, -b.half - .7, b.half + .7, .9, { y: .5 }); stairs(S, 1.5, b.half + .7, .9, .5, 0);
    S.at(place(0, .5, 0), () => {
      const y = tower(S, { bays: l, deep: l, h1: 4.6, h2: 3.9, r: .23, s: .85, inset: .75, fill1: (f, i) => (i === 1 ? 'door' : 'bars'), fill2: () => null, pitch: .9, hip: 2.6, lift: 1.05, corner: 4, ridge: .85, reach: 1.2 });
      S.at(place(0, y, 0), () => { S.stone.put(round([[.001, 2.55], [.3, 2.5], [.62, 2.3], [.72, 1.9], [.78, 1.2], [.9, .72], [.93, .62], [.8, .62], [.7, .9], [.6, 1.9], [.001, 2.2]].reverse(), S.low ? 14 : 22), 0x4f5a4e); for (const h of [.95, 1.5, 2.05]) { const q = .86 - (h - .95) * .09; S.stone.put(round([[.6, h - .03], [q, h - .03], [q, h + .03], [.6, h + .03]], S.low ? 12 : 18), 0x5b6759); } S.box('wood', .3, .34, 7, C.wood, 0, 3.2, 0); S.box('stone', .12, .7, .12, 0x3a423a, 0, 2.8, 0); S.box('wood', .2, .2, 2.2, C.wood, 0, 1.25, 2.1); });
    });
  });
}
export function kitchen(S) { // 香积厨：五间悬山，屋脊上高起一段出烟的气楼
  const k = KITCHEN; S.at(place(k.x, 3, k.z, PI), () => { plinth(S, -k.hw - .5, k.hw + .5, -k.hd - .5, k.hd + .5, .7, { y: .25 }); S.at(place(0, .25, 0), () => {
    const b = storey(S, { bays: Array(5).fill(2 * k.hw / 5), deep: [k.hd, k.hd], h: 3.2, r: .18, s: .6, between: () => 0, fill: (f, i) => (f === 'f' ? (i === 2 || i === 1 ? 'door' : 'win') : f === 'b' && i % 2 ? 'bars' : 'wall') }), R = roof(S, roofOn(b, { reach: 1, pitch: .58, lift: .6 }), { wall: 1.5, ridge: .7 });
    S.at(place(1.6, R.y + R.rise - .55, 0), () => { for (const s of [-1, 1]) { S.quad('lattice', [[-2 * s, .1, .7 * s], [2 * s, .1, .7 * s], [2 * s, .9, .7 * s], [-2 * s, .9, .7 * s]], [[0, .5], [22, .5], [22, .5], [0, .5]], 0xffffff); S.box('wood', .1, 1.1, 1.4, C.wood, s * 2, .4, 0); } roof(S, roofOn({ hw: 2, hd: .7, out: 0, y: .9 }, { reach: .5, pitch: .6, lift: 0 }), { wall: .4, ridge: .45, ends: false, side: false }); });
  }); });
}

export function longwang(S) { // 龙王殿：三间小殿，歇山，门关着；和香积厨、长廊同一套柱、斗拱、门窗，都小一号（设计）
  const l = LONGWANG, w = half(l.bays) + l.out, d = half(l.deep) + l.out, h = l.y - REAR.y; S.at(place(l.x, l.y, l.z), () => {
    plinth(S, -w, w, -d, d, h + .2, { cut: l.half + .3 }); stairs(S, l.half, d, l.run, 0, -h);
    const b = storey(S, { bays: l.bays, deep: l.deep, h: 2.7, r: .15, s: .56, between: (f, v) => (v > 2.3 ? 1 : 0), fill: (f, i) => (f === 'f' ? (i === 1 ? 'door' : 'win') : 'wall') }); roof(S, roofOn(b, { reach: .85, pitch: .7, hip: 1.95, lift: .62, corner: 2.6 }), { wall: b.out + .85, ridge: .62 });
  });
  S.at(place(l.burner.x, REAR.y, l.burner.z, 0, 0, 0, .82), () => censer(S));
}

// ---------- 石灯、香炉、井、溪边和路边的石头 ----------
function censer(S) { S.stone.put(stack([[0, .62], [.14, .62], [.2, .5], [.5, .48], [.58, .6], [.68, .6]], 8), C.stone); S.stone.put(round([[.2, .7], [.42, .78], [.5, .98], [.44, 1.2], [.52, 1.28], [.52, 1.33], [.4, 1.33], [.36, 1.15], [.001, 1.1]], S.low ? 12 : 18), 0x4c4a40); for (const s of [-1, 1]) S.stone.put(slab([[-.04, 0], [.05, 0], [.12, .28], [.02, .4], [-.12, .36], [-.1, .3], [.02, .32], [.05, .26]], .07, 0), 0x4c4a40, place(s * .46, 1.28, 0, s > 0 ? 0 : PI)); }
export function* things(S, rock) {
  reseed(9); for (const l of LAMPS) S.stone.put(stack([[0, .4], [.12, .4], [.18, .24], [.3, .15], [1.0, .13], [1.1, .26], [1.18, .3], [1.24, .2], [1.62, .2], [1.68, .42], [1.76, .4], [1.98, .12], [2.02, .13], [2.16, .1], [2.26, .02]], 6), C.stone, place(l.x, l.z > 30 ? 0 : 1, l.z));
  S.at(place(BURNER.x, 1, BURNER.z), () => censer(S));
  S.at(place(WELL.x, 3, WELL.z), () => { const r = WELL.r; S.stone.put(round([[r + .5, -.05], [r + .5, .12], [r + .3, .14], [r + .05, .16], [r, .66], [r + .06, .74], [r - .06, .8], [r - .26, .78], [r - .3, .3], [.001, .3]], S.low ? 12 : 20), 0x8b897e); S.quad('stone', [[-.6, .42, .6], [.6, .42, .6], [.6, .42, -.6], [-.6, .42, -.6]], [[0, 0], [1, 0], [1, 1], [0, 1]], 0x1d2b28); for (const s of [-1, 1]) S.box('wood', .14, 2.3, .14, C.wood, s * (r + .28), 1.15, 0); S.wood.put(new T.CylinderGeometry(.09, .09, 2 * r + .7, 8).rotateZ(Q), C.wood, place(0, 1.95, 0)); S.box('wood', .04, 1.1, .04, 0x8a7a58, .1, 1.4, .06); });
  const big = (x, y, z, a, b, c, k = 3) => { const g = new T.IcosahedronGeometry(1, S.low ? k - 1 : k), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), n = .78 + .44 * fbm(X * 1.6 + x + 60, Y * 1.9 + Z * 1.3 + z + 60); p.setXYZ(i, X * n, Y * n, Z * n); } g.computeVertexNormals(); soften(g); const up = ['position', 'normal', 'uv'].map((k) => [k, g.attributes[k]]), keep = []; for (let i = 0; i < p.count; i += 3) if (Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2)) > -.3) keep.push(i, i + 1, i + 2); for (const [k, a] of up) g.setAttribute(k, new T.Float32BufferAttribute(keep.flatMap((i) => Array.from({ length: a.itemSize }, (_, j) => a.array[i * a.itemSize + j])), a.itemSize)); /* 埋在土里的那一面不做 */ rock.put(g, 0x6d6c62, place(x, y, z, rnd() * 6, 0, 0, [a, b, c])); g.dispose(); };
  const low = (X, Z, q) => Math.min(...[[0, 0], [q, 0], [-q, 0], [0, q], [0, -q]].map(([a, b]) => land(X + a, Z + b))) - .02; // 坐在坡低的一边，不悬空
  yield;
  for (let i = 1; i < STREAM.length - 1; i++, yield) for (let k = 0; k < 7; k++) { const t = rnd(), [a, b] = STREAM[i - 1], [c, d] = STREAM[i], o = (k % 2 ? 1 : -1) * span(.75, 2.1), l = Math.hypot(c - a, d - b), X = a + (c - a) * t - (d - b) / l * o, Z = b + (d - b) * t + (c - a) / l * o, q = span(.22, .75); if (Z < 27 || Z < 60 && Math.abs(X - pathX(Z, 1)) < PATHS.half + .8 || Z > 58 && Math.abs(X) < FOOT.x + .6) continue; big(X, low(X, Z, q), Z, q * 1.25, q * .8, q, 1); }
  for (let i = 0; i < 46; i++) { const Z = span(47, 57.4), s = i % 2 ? 1 : -1, e = i % 4 < 2 ? 1 : -1, q = span(.18, .5), X = pathX(Z, s) + e * (PATHS.half + q * 1.3 + span(.25, .8)); big(X, low(X, Z, q), Z, q * 1.3, q * .85, q, 1); }
}
