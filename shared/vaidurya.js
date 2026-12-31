// 静山寺 · 净琉璃世界的地图（#794）：药师琉璃光如来的东方净土。从西边走近，朝东进城；北是 -z，单位米。
// 经文写到的（玄奘译《药师琉璃光如来本愿功德经》T450）：「琉璃為地，金繩界道，城、闕、宮、閣、軒、窓、羅網，皆七寶成」。原句、各译本的出入见 docs/sutra/places/vaidurya.md。
// 经没有写的一律没有：水池、行树、莲花、鸟、花雨、天乐、灯轮、幡。设计（经没有写）：方城的平面、尺寸、空的方座、焰网的圆光、日月两座光阁的样子。
// 服务器只用平面（walk、blocks）；elevation 只给画面和飞行用。
import { box, ring } from './world.js';

export const VAIDURYA_ID = 'vaidurya';
const freeze = (o) => Object.freeze(o);
// 金绳界道：只有通城门、通宝座的主道（±AVENUE 一对），城外两道边（通到双阙脚下）、少数横道，和绕着中台的一圈。每一道 [x0, z0, x1, z1]。通往远城的主道每 FAR 米一对，延到看不见的地方（画面）
export const AVENUE = 4, RING = 17, FAR = 312, ROAD = 20;
const E = +Math.sqrt(RING * RING - AVENUE * AVENUE).toFixed(3);
export const CORDS = freeze([-1, 1].flatMap((s) => [[-192, s * AVENUE, -E, s * AVENUE], [E, s * AVENUE, 41, s * AVENUE], [s * AVENUE, E, s * AVENUE, 39], [s * AVENUE, -39, s * AVENUE, -E], [-192, s * ROAD, -68, s * ROAD], [s * 38, -52, s * 38, 52]]).concat([[-84, -ROAD, -84, ROAD], [-132, -ROAD, -132, ROAD]]).map(freeze));
// 城：half 城墙中线，thick 厚，high 高。gate 城台：x 中心、hx 半深、hz 半宽、high 高、door 门洞半宽、top 门洞多高
export const CITY = freeze({ half: 60, thick: 3, high: 9.5 });
export const GATE = freeze({ x: -60, hx: 4.4, hz: 13, high: 10.8, door: 3.8, top: 8.6, crown: 21.5 });
// 双阙：城门外左右各一座，三出阙，一层比一层高；r 是主阙半宽，out、low 是往外两级的子阙
export const QUE = freeze({ x: -73, z: 27, r: 4.4, base: 23.5, crown: 37, step: [9.2, 15.8] });
// 中台：half 台的半宽，y 台高，stair 踏道半宽，foot 踏道走到离中心多远；阁高 top
export const TERRACE = freeze({ half: 10.4, y: 1.6, stair: 3.6, foot: 13.2 }), PAVILION = freeze({ outer: 8.4, inner: 5.4, eave: 13.4, eave2: 25.4, eave3: 36.4, top: 56 });
export const THRONE = freeze({ x: 1.2, hx: 1.7, hz: 1.7, high: 2.0 }), HALO = freeze({ x: 3.5, y: 8.0, r: 4.7 }); // 空方座和后面的焰网大圆光（设计），朝西对着城门
// 宫四座、角阁四座、日月两座光阁、藏经阁
export const PALACE = freeze({ hx: 7.2, hz: 6, top: 19 }), PALACES = freeze([[-24, -24], [24, -24], [-24, 24], [24, 24]].map(freeze));
export const CORNER = freeze({ half: 5.2, top: 27 }), CORNERS = freeze([[-56.6, -56.6], [56.6, -56.6], [-56.6, 56.6], [56.6, 56.6]].map(freeze));
export const SUN = freeze({ x: 0, z: 46, r: 6, top: 33 }), MOON = freeze({ x: 0, z: -46, r: 6, top: 33 });
export const LIBRARY = freeze({ x: 47, z: 0, hx: 5.4, hz: 9, top: 21 });
// 四角各是一宝（宫和同一角的角阁）：西北颇梨、东北车磲、西南赤珠、东南玛瑙；中阁金、双阙琉璃、日阁赤金、月阁银（分法是设计）
export const QUARTER = freeze(['crystal', 'pearl', 'coral', 'agate']);
// 墙脚的台基 [x0, z0, x1, z1]：城墙外面一圈、城台两边（让开门洞）、双阙
const WX = 63.2;
export const BASES = freeze([[-WX, -WX, WX, -60], [-WX, 60, WX, WX], [60, -60, WX, 60], ...[-1, 1].flatMap((s) => [[-WX, s > 0 ? 14 : -60, -60, s > 0 ? 60 : -14], [-66.1, s > 0 ? 4.4 : -14.8, -53.9, s > 0 ? 14.8 : -4.4], [-79.6, s > 0 ? 20.4 : -47, -66.4, s > 0 ? 47 : -20.4]])].map(freeze));
// 门前嵌在地上的宝标 [x, z, 宝]
export const EMBLEMS = freeze([[-15.3, 0, 'gold'], [-68, 0, 'pearl'], [-73, -18.6, 'lapis'], [-73, 18.6, 'lapis'], [0, 37.6, 'sun'], [0, -37.6, 'moon'], [40, 0, 'agate'], ...PALACES.map(([x, z], i) => [x, z - Math.sign(z) * 8.2, QUARTER[i]])].map(freeze));
// 四面靠墙的廊：八段，每段几间，开口朝城里。at 廊子中线离中心多远，deep 半深，bay 一间多宽
export const GALLERY = freeze({ at: 55.4, deep: 2.6, bay: 5.6, n: 6, from: 13.6, high: 5.2 });
export const WINGS = freeze([0, 1, 2, 3].flatMap((side) => [-1, 1].map((s) => freeze({ side, s })))); // side：0 北、1 东、2 南、3 西
// 廊里第 i 根柱（0…n）的位置；画面和挡路的都照它
export const wingPost = ({ side, s }, i, d = GALLERY.at - GALLERY.deep + .3) => { const t = s * (GALLERY.from + i * GALLERY.bay); return side === 0 ? [t, -d] : side === 1 ? [d, t] : side === 2 ? [t, d] : [-d, t]; };
export const WEST = -156; // 城外的大道：从多远开始能走；半宽 ROAD，正好到两边的金绳

// 台上的高低：四面踏道，每一级 .16 米
export function elevation(x, z) {
  const a = Math.abs(x), b = Math.abs(z), far = Math.max(a, b), { half, y, stair, foot } = TERRACE; if (far <= half) return y;
  if (far >= foot || Math.min(a, b) > stair) return 0;
  return Math.ceil((foot - far) / (foot - half) * 10 - 1e-6) / 10 * y;
}

export const FLY_HIGH = 72;
const S = CITY.half + 24;
// 飞的时候碰得到的（离地几米到几米，和画面一样高）
function solids() {
  const at = (x, z, hx, hz, high, low = 0) => ({ x, z, hx, hz, r: +Math.hypot(hx, hz).toFixed(2), low, high }), out = [], g = GATE, h = CITY.half, t = CITY.thick / 2;
  for (const s of [-1, 1]) {
    out.push(at(0, s * h, h, t, CITY.high + 1), at(-h, s * (g.hz + h) / 2, t, (h - g.hz) / 2, CITY.high + 1), at(g.x, s * (g.door + g.hz) / 2, g.hx, (g.hz - g.door) / 2, g.high), at(QUE.x, s * QUE.z, QUE.r + 1, QUE.r + 1, QUE.crown), at(QUE.x, s * (QUE.z + QUE.step[0]), 3.6, 3.4, 25), at(QUE.x, s * (QUE.z + QUE.step[1]), 2.8, 2.8, 18));
  }
  out.push(at(h, 0, t, h, CITY.high + 1), at(g.x, 0, g.hx + 1.4, g.hz + 1, g.crown, g.top));
  out.push(at(0, 0, 12.4, 12.4, 18, PAVILION.eave), at(0, 0, 7.4, 7.4, 25, 16), at(0, 0, 10, 10, 29, 25), at(0, 0, 5.4, 5.4, 36, 27), at(0, 0, 7.6, 7.6, 41, 36), { x: 0, z: 0, r: 3, low: 40, high: PAVILION.top }, at(THRONE.x, 0, THRONE.hx + .4, THRONE.hz + .4, 4), at(HALO.x, 0, .5, HALO.r, 13));
  for (const [x, z] of PAVILION_POSTS) out.push({ x, z, r: .7, low: 0, high: 14 });
  for (const [x, z] of PALACES) out.push(at(x, z, PALACE.hx + 2.6, PALACE.hz + 2.6, 13, 4.6), at(x, z, PALACE.hx, PALACE.hz, PALACE.top));
  for (const [x, z] of CORNERS) out.push(at(x, z, CORNER.half + 1.6, CORNER.half + 1.6, 22), { x, z, r: 3.4, low: 20, high: CORNER.top });
  for (const p of [SUN, MOON]) out.push({ x: p.x, z: p.z, r: p.r + .4, low: 0, high: 27 }, { x: p.x, z: p.z, r: 2.4, low: 25, high: p.top });
  out.push(at(LIBRARY.x, 0, LIBRARY.hx + 1.6, LIBRARY.hz + 1.6, LIBRARY.top));
  for (const w of WINGS) { const [a, b] = [wingPost(w, 0, GALLERY.at), wingPost(w, GALLERY.n, GALLERY.at)], along = w.side % 2 === 0; out.push(at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, along ? 17.2 : 3.6, along ? 3.6 : 17.2, 8.4, GALLERY.high)); }
  return out;
}
// 中台高阁的柱：外圈十二根、里圈四根（中间一间特别宽，四面都看得见座）
export const PAVILION_POSTS = freeze((() => { const { outer: o, inner: i } = PAVILION, k = 4.3, out = []; for (const s of [-1, 1]) { for (const t of [-1, 1]) out.push([s * o, t * o], [s * o, t * k], [t * k, s * o], [s * i, t * i]); } return out.map(freeze); })());

export function buildVaidurya() {
  const blocks = {}, g = GATE, h = CITY.half, inner = h - CITY.thick / 2 - .85, out = -63.6;
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'N' : 'S'; blocks['gate' + k] = box(g.x, s * (g.door + 15.2) / 2, 6.5, (15.2 - g.door) / 2);
    blocks['que' + k] = box(QUE.x, s * 33.7, 7, 13.6);
  }
  blocks.throne = box((THRONE.x + HALO.x) / 2 - .15, 0, (HALO.x - THRONE.x) / 2 + THRONE.hx / 2 + 1.05, THRONE.hz + .5);
  PAVILION_POSTS.forEach(([x, z], i) => { blocks['post' + i] = box(x, z, .72, .72); });
  { const { half: a, stair: b } = TERRACE; [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([p, q], i) => { blocks['edgeX' + i] = box(p * (a + .1), q * (a + b) / 2, .25, (a - b) / 2 + .3); blocks['edgeZ' + i] = box(p * (a + b) / 2, q * (a + .1), (a - b) / 2 + .3, .25); }); [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([p, q], i) => { blocks['cheekX' + i] = box(p * (a + TERRACE.foot + .3) / 2, q * (b + .22), (TERRACE.foot + .3 - a) / 2 + .3, .5); blocks['cheekZ' + i] = box(p * (b + .22), q * (a + TERRACE.foot + .3) / 2, .5, (TERRACE.foot + .3 - a) / 2 + .3); }); } // 踏道两边的垂带；台边一圈矮沿：不从台上直接掉下去
  PALACES.forEach(([x, z], i) => { blocks['palace' + i] = box(x, z, PALACE.hx + .7, PALACE.hz + .7); });
  CORNERS.forEach(([x, z], i) => { blocks['corner' + i] = box(x, z, CORNER.half + .7, CORNER.half + .7); });
  blocks.sun = ring(SUN.x, SUN.z, SUN.r + .7, SUN.r + .7, 16); blocks.moon = ring(MOON.x, MOON.z, MOON.r + .7, MOON.r + .7, 16);
  blocks.library = box(LIBRARY.x, LIBRARY.z, LIBRARY.hx + .6, LIBRARY.hz + .6);
  WINGS.forEach((w, j) => { for (let i = 0; i <= GALLERY.n; i++) blocks[`wing${j}_${i}`] = box(...wingPost(w, i), .4, .4); });
  const zone = (x, z, a, b = a) => ({ x0: x - a, x1: x + a, z0: z - b, z1: z + b });
  return {
    map: VAIDURYA_ID, fly: true, flyBounds: [[WEST - 8, -S], [S, -S], [S, S], [WEST - 8, S]], flyHigh: FLY_HIGH, elevation, flySolid: solids(),
    walk: [[WEST, -ROAD], [out, -ROAD], [out, -g.door], [-inner, -g.door], [-inner, -inner], [inner, -inner], [inner, inner], [-inner, inner], [-inner, g.door], [out, g.door], [out, ROAD], [WEST, ROAD]],
    spawn: { x: -146, z: 0, r: 1.5 }, arrive: { mountain: { x: -146, z: 0, r: 1.5 } },
    objects: { toMountain: { x: WEST + 1, z: 0, hw: 1, hd: 9, to: 'mountain', edge: true } }, // 往西走到大道的尽头：回山水寺院东边的日出台（设计）
    blocks, regions: {}, courts: 0,
    zones: { gate: zone(g.x, 0, 8, 14), terrace: zone(0, 0, TERRACE.foot), sun: zone(SUN.x, SUN.z, 11), moon: zone(MOON.x, MOON.z, 11), library: zone(LIBRARY.x, 0, 8, 12) },
  };
}
