// 静山寺 · 夜摩天的地图。从忉利天由天众接上来，落在南边最低的云上，往北走、慢慢升高。北是 -z，单位米。
// 《正法念处经》观天品：夜摩天三十二地是并列的地方，不是一座城。这里只取三处，各成一片云，每片只放那一处经文写的东西：
//   云处游行地（卷三十七）、一切观察山峰和爱见池（卷四十）、山树具足地的佛塔（卷四十七）。原句见 docs/sutra/places/yama.md。
// 设计（经文没有写）：三处的先后和远近、连接它们的云路、缩成的米数、高低。
// 服务器只用平面（walk、blocks）；elevation 只给画面用。
import { ring } from './world.js';

export const YAMA_ID = 'yama';
const freeze = (o) => Object.freeze(o);
// 三片云。clouds.x、z 是中心，rx、rz 是能走到的半径，y 是地面的高度
export const LANDS = freeze({
  roam:  freeze({ x: 0,   z: 45,  rx: 27, rz: 16.5, y: 0,  name: '云处游行地' }),
  peak:  freeze({ x: -12, z: -4,  rx: 20, rz: 20,   y: 5,  name: '一切观察山峰' }),
  stupa: freeze({ x: 8,   z: -54, rx: 19, rz: 19,   y: 10, name: '山树具足地' }),
});
// 云路（设计；最后一条往北、往上，通到兜率天）：[南端 x, 南端 z, 北端 x, 北端 z]，half 半宽
export const ROADS = freeze([freeze([3.5, 32, 3.5, 6]), freeze([3.5, -14, 8, -38]), freeze([8, -72, 8, -92])]);
export const ROAD_HALF = 3.5;
const RAMPS = [[33, 14, 0, 5], [-22, -37, 5, 10], [-74, -90, 10, 14]]; // 从 z0 升到 z1

// 云处游行地：莲花池两处、戏乐林的树（树干挡路）、七宝峰
export const PONDS = freeze([
  freeze({ key: 'pondWest', x: -11, z: 44, rx: 6.2, rz: 4.6 }),
  freeze({ key: 'pondEast', x: 10.5, z: 39.5, rx: 4.4, rz: 3.4 }),
]);
export const GROVE = freeze([[15.5, 47], [20, 43.5], [19.5, 50.5], [14.5, 53.5], [23.6, 47.4], [-19.5, 51.5], [-21.5, 41], [-14, 54.6]].map(freeze));
export const TRUNK = 0.45;
// 爱见池围着山峰；角峰立在池中
export const PEAK = freeze({ x: -12, z: -4, r: 7.6, height: 18 });
export const POOL = freeze({ x: -12, z: -4, r: 13 });
export const HORN = freeze({ x: -4.6, z: 3, r: 1.7, height: 18 }); // 经：山高五百由旬，角峰也是五百由旬
// 迦那迦牟尼佛塔：里面走得进去，门朝南；壁上是五道生死的画面
export const STUPA = freeze({ x: 8, z: -56, room: 7, wall: 0.9, door: 2.4, posts: 10.4, post: 0.5, height: 29 });
export const POSTS = freeze(Array.from({ length: 14 }, (_, i) => { const a = Math.PI / 2 + (i + .5) / 14 * Math.PI * 2; return freeze([STUPA.x + Math.cos(a) * STUPA.posts, STUPA.z + Math.sin(a) * STUPA.posts]); }));

// 坡的两头收圆，中间匀着走
const ease = (t) => { const e = .2, k = 1 / (1 - e); return t <= 0 ? 0 : t >= 1 ? 1 : t < e ? k * t * t / (2 * e) : t > 1 - e ? 1 - k * (1 - t) ** 2 / (2 * e) : k * (t - e / 2); };
export function elevation(x, z) {
  let y = 0;
  for (const [z0, z1, y0, y1] of RAMPS) if (z < z0) y = y0 + (y1 - y0) * ease((z0 - z) / (z0 - z1));
  return y;
}

// 椭圆上从角 a 到角 b 的一段（角度从东往南量，单位是度）
const arc = (l, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [+(l.x + Math.cos(t) * l.rx).toFixed(2), +(l.z + Math.sin(t) * l.rz).toFixed(2)]; });
const deg = Math.PI / 180, { roam, peak, stupa } = LANDS;
// 直线 x = v 碰到这片云边缘的角；side：-1 北边、1 南边
const meet = (l, v, side) => side * Math.acos((v - l.x) / l.rx) / deg;

export function buildYama() {
  const [, , r1x] = ROADS[0], [ax, , bx] = ROADS[1], [nx, , , nz] = ROADS[2], h = ROAD_HALF, blocks = {};
  const east = [...arc(roam, 90, meet(roam, r1x + h, -1), 12), ...arc(peak, meet(peak, r1x + h, 1), meet(peak, ax + h, -1), 4), ...arc(stupa, meet(stupa, bx + h, 1), meet(stupa, nx + h, -1), 12), [nx + h, nz]];
  const west = [[nx - h, nz], ...arc(stupa, meet(stupa, nx - h, -1), -360 + meet(stupa, bx - h, 1), 12), ...arc(peak, meet(peak, ax - h, -1), -360 + meet(peak, r1x - h, 1), 20), ...arc(roam, meet(roam, r1x - h, -1), -270, 12)];
  for (const p of PONDS) blocks[p.key] = ring(p.x, p.z, p.rx, p.rz, 14);
  GROVE.forEach(([x, z], i) => { blocks[`tree${i}`] = ring(x, z, TRUNK, TRUNK, 6); });
  blocks.pool = ring(POOL.x, POOL.z, POOL.r, POOL.r, 24); // 山峰和角峰都在池里面
  // 塔壁：一个缺口朝南的环
  const s = STUPA, out = s.room + s.wall, a = Math.asin(s.door / out), b = Math.asin(s.door / s.room), n = 30, wall = [];
  const at = (r, g, i) => { const t = Math.PI / 2 + g + (2 * Math.PI - 2 * g) * i / n; return [+(s.x + Math.cos(t) * r).toFixed(2), +(s.z + Math.sin(t) * r).toFixed(2)]; };
  for (let i = 0; i <= n; i++) wall.push(at(out, a, i));
  for (let i = n; i >= 0; i--) wall.push(at(s.room, b, i));
  blocks.stupaWall = wall;
  POSTS.forEach(([x, z], i) => { blocks[`post${i}`] = ring(x, z, s.post, s.post, 6); });
  return {
    map: YAMA_ID,
    fly: true, // 可以飞（#713）
    walk: [...east, ...west.slice(0, -1)],
    spawn: { x: 0, z: 56, r: 1.5 },
    // 走到最南边的云边就回忉利天，走到最北边、最高的云边就上兜率天（edge：没有牌子，走进这条带子就换）
    arrive: { tushita: { x: 8, z: -81, r: 1 } },
    objects: { toTushita: { x: nx, z: nz + .9, hw: h, hd: .9, to: 'tushita', edge: true }, toTrayastrimsa: { x: 0, z: 61, hw: 8, hd: 0.9, to: 'trayastrimsa', edge: true } },
    blocks, regions: {}, courts: 0,
    zones: Object.fromEntries(Object.entries(LANDS).map(([k, l]) => [k, { x0: l.x - l.rx, x1: l.x + l.rx, z0: l.z - l.rz, z1: l.z + l.rz }])),
  };
}
