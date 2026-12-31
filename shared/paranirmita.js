// 静山寺 · 他化自在天的地图（#716）。欲界最高的一层；从化乐天的最北边上来，落在南边的高处。北是 -z，单位米。
// 经文写到的：处处覆地的不蔫天花、鬘、七宝翅蜂、能在空中地上水里走的宝妙光明殿（正法念处经卷四十六）、「他化自在天王宮摩尼寶藏殿」这个名字和在那里说十地的法会（华严经卷三十四）。
// 原句见 docs/sutra/places/paranirmita.md。设计（经文没有写）：整个布局、像一只大碗的地形、殿的样子和大小、一圈圈的宝殿、鬘柱、湖。
// 尺度照 docs/sutra/scale.md：他化自在天人 16.4 米。服务器只用平面（walk、blocks）；elevation 只给画面用。
import { ring } from './world.js';

export const PARA_ID = 'paranirmita';
const freeze = (o) => Object.freeze(o), TAU = Math.PI * 2;
export const DEVA = 16.4;
// 摩尼宝藏殿在碗底正中，立在缓坡的台上；四面各一座层层套着的大圆拱，走得进去。body 殿身半宽，front 拱门最外面，door 门道能走的半宽，room 里面圆厅的半径，top 宝珠多高（离台面）
export const HALL = freeze({ x: 0, z: -30, y: 6, flat: 56, foot: 78, body: 34, front: 44, door: 6.4, room: 23, top: 88 });
// 碗的坡：离殿心 low 米以内是平的，high 米以外是边上的高地
export const BOWL = freeze({ low: 112, high: 190, y: 20 });
const polar = (deg, r) => { const a = deg * Math.PI / 180; return [+(HALL.x + Math.sin(a) * r).toFixed(2), +(HALL.z + Math.cos(a) * r).toFixed(2)]; }; // deg 从正南量起，向东为正
// 座：正中一座（说十地的法会），八方八座；「十方」还有上、下：上是殿顶倒垂的莲，下是嵌在地上的莲（画面）。都空着
export const THRONE = freeze({ r: 6.6 }), SEATS = freeze([32, 58, 122, 148, 212, 238, 302, 328].map((d) => freeze(polar(d, 17.2)))), SEAT_R = 3;
// 坡上的宝殿，都朝着殿心，四种：长殿 hall、方阁 square、圆殿 round、重阁 storied。w、d 半宽、半深，top 多高（离台脚）
export const KINDS = freeze({ hall: { w: 9.4, d: 12, top: 27 }, square: { w: 9, d: 9, top: 33 }, round: { w: 8.4, d: 8.4, top: 33 }, storied: { w: 9.4, d: 7.4, top: 38 } });
// 一圈比一圈密：里圈 14 座、中圈 16 座，外圈 37 座已经在范围外面，走不到。{ x, z, a 从正南量的角度（弧度）, kind, size, ring }
const shrine = (x, z, kind, size, ring) => freeze({ x, z, a: +Math.atan2(x - HALL.x, z - HALL.z).toFixed(4), kind, size, ring });
const both = (list, r, kinds, sizes, ring) => list.flatMap((d, i) => [d, -d].map((g) => shrine(...polar(g, r), kinds[i % kinds.length], sizes[i % sizes.length], ring)));
export const RIM_R = 236, SHRINES = freeze([
  ...both([30, 50, 70, 90, 110, 130, 150], 150, ['hall', 'square', 'hall', 'storied', 'hall', 'round', 'square'], [1], 1),
  ...both([24, 36, 48, 60, 72, 84, 96, 108], 183, ['round', 'storied', 'round', 'storied', 'square', 'round', 'storied', 'round'], [1, .94, .9, 1.04], 2),
  ...Array.from({ length: 37 }, (_, i) => { const g = (i + 2) * 9 * Math.PI / 180; return shrine(+(Math.sin(g) * RIM_R).toFixed(2), +(Math.cos(g) * RIM_R).toFixed(2), ['storied', 'round', 'square'][i % 3], [.98, .84, .94, .86][i % 4], 3); }),
]);
// 鬘柱：四条大道两边，柱和柱之间垂着花鬘。每一条是一排：[[x, z]…]
export const POST = freeze({ r: 1.15, high: 21 });
const rank = (deg, side, from, to, n) => Array.from({ length: n }, (_, i) => { const a = deg * Math.PI / 180, r = from + (to - from) * i / (n - 1); return freeze([+(HALL.x + Math.sin(a) * r + Math.cos(a) * side).toFixed(2), +(HALL.z + Math.cos(a) * r - Math.sin(a) * side).toFixed(2)]); });
export const RANKS = freeze([-1, 1].flatMap((s) => [rank(0, 13 * s, 88, 193, 6), ...[90, 180, 270].map((d) => rank(d, 9.5 * s, 88, 136, 3))]).map(freeze));
export const POSTS = freeze(RANKS.flat());
// 两片圆湖：宝妙光明殿在水上走
export const LAKES = freeze([-48, 48].map((d) => freeze(polar(d, 94)))), LAKE_R = 15;

const ease = (t) => { const e = .2, k = 1 / (1 - e); return t <= 0 ? 0 : t >= 1 ? 1 : t < e ? k * t * t / (2 * e) : t > 1 - e ? 1 - k * (1 - t) ** 2 / (2 * e) : k * (t - e / 2); };
export const heightAt = (r) => (r < BOWL.low ? HALL.y * ease((HALL.foot - r) / (HALL.foot - HALL.flat)) : BOWL.y * ease((r - BOWL.low) / (BOWL.high - BOWL.low)));
export const elevation = (x, z) => heightAt(Math.hypot(x - HALL.x, z - HALL.z));

// 走得到的范围：一个圆，南边切平一段接回化乐天的带子。外面还是一样的花地、一重一重的宫殿，看得到、走不到
export const REACH = 198, EDGE_S = 194;
export const SHORE = freeze(Array.from({ length: 48 }, (_, i) => { const a = (i + .5) / 48 * TAU; return freeze([+(Math.cos(a) * REACH).toFixed(1), +Math.min(EDGE_S, Math.sin(a) * REACH).toFixed(1)]); }));
export const FLY_HIGH = 60, LANE = 216, FAR_FROM = 246; // LANE：地上走的宝妙光明殿绕的圈（在范围外）；FAR_FROM：远景离原点至少多远

// 大殿的平面：四角四块，中间是十字的门道和圆厅
function corner(sx, sz) {
  const { body: b, front: f, door: d, room: r } = HALL, B = b + 2.4, F = f + 1.6, R = r - 1, k = Math.sqrt(R * R - d * d), a0 = Math.atan2(d, k), a1 = Math.PI / 2 - a0;
  const pts = [[d, F], [22.8, F], [22.8, B], [B, B], [B, 22.8], [F, 22.8], [F, d], ...Array.from({ length: 7 }, (_, i) => { const a = a0 + (a1 - a0) * i / 6; return [Math.cos(a) * R, Math.sin(a) * R]; })];
  return pts.map(([x, z]) => [+(HALL.x + x * sx).toFixed(2), +(HALL.z + z * sz).toFixed(2)]);
}
const turned = ([x, z, a], w, d) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [+(x + Math.cos(a) * u + Math.sin(a) * v).toFixed(2), +(z - Math.sin(a) * u + Math.cos(a) * v).toFixed(2)]);
function solids() {
  const H = HALL, out = [{ x: H.x, z: H.z, r: 40, high: H.top + 8 }];
  for (const a of [0, 1, 2, 3]) { const c = Math.cos(a * Math.PI / 2), s = Math.sin(a * Math.PI / 2); out.push({ x: H.x + c * 34, z: H.z + s * 34, r: 25, high: 50 }, { x: H.x + (c - s) * 28, z: H.z + (s + c) * 28, r: 11, high: 46 }); }
  for (const { x, z, kind, size, ring } of SHRINES) if (ring < 3) { const { w, d, top } = KINDS[kind]; out.push({ x, z, r: +(size * (kind === 'round' ? w + 2.6 : Math.hypot(w + 1.2, d + 2) + .4)).toFixed(1), high: top + 7 }); }
  for (const [x, z] of POSTS) out.push({ x, z, r: 1.9, high: 27 });
  return out;
}

export function buildParanirmita() {
  const blocks = {};
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([a, b], i) => { blocks[`hall${i}`] = corner(a, b); });
  blocks.throne = ring(HALL.x, HALL.z, THRONE.r + .4, THRONE.r + .4, 16);
  SEATS.forEach(([x, z], i) => { blocks[`seat${i}`] = ring(x, z, SEAT_R + .2, SEAT_R + .2, 10); });
  SHRINES.forEach(({ x, z, a, kind, size, ring: n }, i) => { if (n > 2) return; const { w, d } = KINDS[kind]; blocks[`shrine${i}`] = kind === 'round' ? ring(x, z, (w + 1.4) * size, (w + 1.4) * size, 12) : turned([x, z, a], (w + 1.3) * size, (d + 2.5) * size); });
  POSTS.forEach(([x, z], i) => { blocks[`post${i}`] = ring(x, z, POST.r + .5, POST.r + .5, 8); });
  LAKES.forEach(([x, z], i) => { blocks[`lake${i}`] = ring(x, z, LAKE_R + 1.9, LAKE_R + 1.9, 18); });
  const zone = (x, z, r) => ({ x0: x - r, x1: x + r, z0: z - r, z1: z + r });
  return {
    map: PARA_ID, fly: true, flyBounds: SHORE.map((p) => [...p]), flyHigh: FLY_HIGH, elevation, flySolid: solids(),
    walk: SHORE.map((p) => [...p]),
    spawn: { x: 0, z: 178, r: 1.5 }, arrive: { nirmanarati: { x: 0, z: 178, r: 1.5 } },
    // 走到最南边就回化乐天（edge：没有牌子，走进这条带子就换）。这是欲界最上一层，没有再往上的出口
    objects: { toNirmanarati: { x: 0, z: 190.5, hw: 10, hd: 1.5, to: 'nirmanarati', edge: true } },
    blocks, regions: {}, courts: 0,
    zones: { hall: zone(HALL.x, HALL.z, HALL.front), west: zone(...LAKES[0], LAKE_R + 8), east: zone(...LAKES[1], LAKE_R + 8) },
  };
}
