// 静山寺 · 化乐天（乐变化天）的地图（#716）。从兜率天西北的岛边上来，落在南边。北是 -z，单位米。
// 经文写到的只有地软、树下落花、宝地如镜（正法念处经卷四十六），「住依空宮殿」「自化五塵而自娛樂」是论。原句见 docs/sutra/places/nirmanarati.md。
// 设计（经文没有写）：整个布局、几座宫殿的样子和远近、宝树林、缩成的米数。尺度照 docs/sutra/scale.md：化乐天人 13 米。
// 宝地是平的、像镜子，所以整张图没有高低。访客走近时长出来的花、宝树、小亭只是自己这台机器的画面（public/scene3d/nirmanarati-bloom.js），
// 不在这里、不挡路，别人看不到。服务器只用平面（walk、blocks）。
import { box, ring } from './world.js';

export const NIRMANA_ID = 'nirmanarati';
const freeze = (o) => Object.freeze(o), TAU = Math.PI * 2;
export const DEVA = 13;
export const elevation = () => 0;
export const around = (o, a, r) => [+(o.x + Math.cos(a) * r).toFixed(2), +(o.z + Math.sin(a) * r).toFixed(2)];

// 圆殿：立在宝地上，一圈柱托着大覆钵，四面敞开，人走得进去；正中一朵会开合的大莲
export const HALL = freeze({ x: -12, z: -96, posts: 27, n: 16, post: 1.7, lotus: 7.4, eave: 26, r: 32, top: 92 });
export const HALL_POSTS = freeze(Array.from({ length: HALL.n }, (_, i) => freeze(around(HALL, (i + .5) / HALL.n * TAU, HALL.posts))));
// 拱堂：长长的一座圆拱顶的堂，两排柱，两头敞开，从中间穿过去。half 半长，w 柱离中线多远，turn 长的方向（从东往南量）
export const VAULT = freeze({ x: 104, z: -10, half: 31, w: 11.5, n: 8, post: 1.15, eave: 15, top: 39, turn: Math.PI * .72 });
export const vaultAt = (u, v) => { const c = Math.cos(VAULT.turn), s = Math.sin(VAULT.turn); return [+(VAULT.x + c * u - s * v).toFixed(2), +(VAULT.z + s * u + c * v).toFixed(2)]; }; // u 顺着长的方向，v 横的
export const VAULT_POSTS = freeze(Array.from({ length: VAULT.n * 2 }, (_, i) => freeze(vaultAt(((i >> 1) + .5) / VAULT.n * VAULT.half * 2 - VAULT.half, i % 2 ? VAULT.w : -VAULT.w))));
// 浮在空中的两座（论「住依空宮殿」）：方塔、云上的重阁。人从底下走过去，在宝地里看得见它的底
export const TOWER = freeze({ x: -100, z: -18, y: 27, half: 16, top: 104, low: 17 });
export const CLOUD = freeze({ x: 72, z: -152, y: 44, r: 21, top: 84, low: 32 });
// 宝树：几处林子，每处五棵围着一片空地（经「若至樹下遊戲受樂，樹則雨花」）
export const GROVES = freeze([[-112, 104], [98, 110], [50, -52], [-66, -154]].map(([x, z]) => freeze({ x, z, r: 14 })));
export const TREES = freeze(GROVES.flatMap((g, k) => Array.from({ length: 5 }, (_, i) => freeze(around(g, k * .7 + i / 5 * TAU, g.r)))));
export const TRUNK = 1.7;

// 走得到的范围：约 400 米见方，四角是圆的；南边是平的一段，接回兜率天的带子。外面还是一样的宝地，看得到、走不到
export const EDGE_S = 198, REACH = 200;
export const SHORE = freeze(Array.from({ length: 40 }, (_, i) => {
  const a = (i + .5) / 40 * TAU, c = Math.cos(a), s = Math.sin(a), q = (Math.abs(c) ** 3 + Math.abs(s) ** 3) ** (-1 / 3);
  return freeze([+(c * q * REACH).toFixed(1), +Math.min(EDGE_S, s * q * REACH).toFixed(1)]);
}));
export const UP = freeze({ x: 6, z: -194.5 }); // 上他化自在天的地方：最北边，离落脚处最远（设计）
export const FLY_HIGH = 40, FAR_FROM = 340; // 远处的宫殿（画面）都在 FAR_FROM 米以外，飞不到

function solids() {
  const out = [{ x: HALL.x, z: HALL.z, r: HALL.r + 2, low: 18, high: HALL.top + 4 }, { x: HALL.x, z: HALL.z, r: HALL.lotus + 1, high: 14 }];
  for (const [x, z] of HALL_POSTS) out.push({ x, z, r: HALL.post + .6, high: 20 });
  for (let u = -28; u <= 28; u += 8) { const [x, z] = vaultAt(u, 0); out.push({ x, z, r: 17, low: 11, high: VAULT.top + 5 }); }
  for (const [x, z] of VAULT_POSTS) out.push({ x, z, r: VAULT.post + .75, high: 14 });
  for (const [x, z] of TREES) out.push({ x, z, r: TRUNK * 1.4, high: 26 }, { x, z, r: 7, low: 10, high: 26 }); // 树冠取一半枝叶在里面的那一圈
  out.push({ x: TOWER.x, z: TOWER.z, r: TOWER.half * 1.5 + 1, low: TOWER.low, high: 130 }, { x: CLOUD.x, z: CLOUD.z, r: CLOUD.r + 4, low: CLOUD.low, high: 110 });
  return out;
}

export function buildNirmanarati() {
  const blocks = {}, R = REACH;
  HALL_POSTS.forEach(([x, z], i) => { blocks[`post${i}`] = ring(x, z, HALL.post + .6, HALL.post + .6, 8); });
  blocks.lotus = ring(HALL.x, HALL.z, HALL.lotus, HALL.lotus, 16);
  VAULT_POSTS.forEach(([x, z], i) => { blocks[`pillar${i}`] = ring(x, z, VAULT.post + .75, VAULT.post + .75, 8); });
  TREES.forEach(([x, z], i) => { blocks[`tree${i}`] = box(x, z, TRUNK, TRUNK); });
  const zone = (o, r) => ({ x0: o.x - r, x1: o.x + r, z0: o.z - r, z1: o.z + r });
  return {
    map: NIRMANA_ID, fly: true, flyBounds: [[-R, -R], [R, -R], [R, EDGE_S], [-R, EDGE_S]], flyHigh: FLY_HIGH, elevation, flySolid: solids(),
    walk: SHORE.map((p) => [...p]),
    spawn: { x: 0, z: 178, r: 1.5 }, arrive: { tushita: { x: 0, z: 178, r: 1.5 }, paranirmita: { x: UP.x, z: UP.z + 11, r: 1.5 } },
    // 走到最南边就回兜率天，走到最北边就上他化自在天（edge：没有牌子，走进这条带子就换）
    objects: { toTushita: { x: 0, z: 194.5, hw: 11, hd: 1.5, to: 'tushita', edge: true }, toParanirmita: { ...UP, hw: 9, hd: 1.5, to: 'paranirmita', edge: true } },
    blocks, regions: {}, courts: 0,
    zones: { hall: zone(HALL, HALL.r), vault: zone(VAULT, VAULT.half), tower: zone(TOWER, TOWER.half * 1.5), cloud: zone(CLOUD, CLOUD.r) },
  };
}
