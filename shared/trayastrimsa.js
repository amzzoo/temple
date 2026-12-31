// 静山寺 · 忉利天（三十三天）的地图（#672、#710 放大）。从须弥山顶（shared/sumeru.js）走进来；北是 -z，单位米。
// 布局整份照《长阿含经》卷二十〈忉利天品〉，不和《俱舍论》卷十一混用（两部的善法堂、宝树方位不同，见 docs/SUTRA-WORLD.md）：
//   善法堂在善见城内，堂北是帝释宫；四园：东麤涩、南画乐、西杂、北大喜，每园两座石垛；
//   难陀池在麤涩、画乐两园之间（东南）；昼度树在杂、大喜两园之间（西北）；处处有阶道相通。
// 尺寸（docs/sutra/scale.md 第 5 节）：米数 = 6.5 × 由旬数的立方根，忉利天人身长一由旬 = 6.5 米，访客约 1.3 米。
//   城六万由旬 → 254、墙高百 → 30.2、墙上宽六十 → 18.1（高 × 0.6）、门高六十 → 25.4、门广 = 高的一半；堂、池、昼度树百 → 30.2；
//   宫、园千 → 65；石垛五十 → 23.9；龙宫六千 → 118；城里别的天宫「縱廣千由旬……極小百由旬」「諸小天宮……極小至十二由旬」→ 30、15。
// 设计（经文没有写）：经「相去五百由旬有一門」要 120 个门，这里每面 5 个；城墙只画一重；城里天宫的位置；伊罗钵龙宫放在东北、大半伸到云上；从南边走进来。
// 下来的三道宝阶（摩诃摩耶经卷上）：中金、右琉璃、左玛瑙；朝东下去照《大唐西域记》卷四「南北列，東面下」。
//   左右以往下走（朝东）的方向算：右是南、左是北，这一点是设计。阶高 21 米是设计：借《西域记》卷四「其高七十餘尺」的数，那是后代国王在旧基上重砌的，原阶多高没有写。
// 服务器只用平面；elevation 只给画面用。
import { box, ring } from './world.js';

export const FLY = 262; // 飞行边界：平台外 50 米，把龙宫也包进来
export const FLY_HIGH = 92; // 最高飞到多高：刚好过得了帝释宫（85 米）
export const TRAYA_ID = 'trayastrimsa';
const freeze = Object.freeze;
export const GROUND_HALF = 212;
// 善见城：half 是墙的外面，inner 是里面；gates 是五个门的中线，gate 是门洞能走的半宽
export const CITY = freeze({ half: 127, inner: 108.9, height: 30.2, gates: freeze([-96, -48, 0, 48, 96]), gate: 5.9, corner: 10.05, gateHeight: 25.4, gateWidth: 12.7 });
// 到达处的南门：三十三天大城的门（#718），照 100 : 60 : 60 : 30 高 30、厚 18、门 9×18；half 是门洞能走的半宽，wide 是整座的半宽，z0 到 z1 是墙，两边的墩子再往外 reach
export const GATE = freeze({ z0: 196, z1: 214, high: 30, half: 4.5, wide: 15, pier: 7.6, reach: 4.2, low: 16.5 });
// 善法堂：四角是墙，四面开门；中柱高百由旬，柱下是帝释座（一由旬见方）
export const HALL = freeze({ x: 0, z: 0, half: 15.1, door: 5.4, wall: 1.7, height: 30.2, seat: 3.4, pillarZ: -2.3 });
export const SEATS = freeze({ x: freeze([7, 10.5]), z: 8, half: 1.1, long: 4.8 }); // 左右各十六座：两排，每排前后各四座
export const PALACE = freeze({ x: 0, z: -70, half: 32.5, steps: 9, front: 4 });      // 帝释宫；front：台阶往南伸出多少，steps：台阶半宽
export const GARDENS = freeze({
  east:  { x: 169.5,  z: 0,      name: '麤涩园', stones: ['贤', '善贤'] },
  south: { x: 0,      z: 169.5,  name: '画乐园', stones: ['昼', '善昼'] },
  west:  { x: -169.5, z: 0,      name: '杂园',   stones: ['善见', '顺善见'] },
  north: { x: 0,      z: -169.5, name: '大喜园', stones: ['喜', '大喜'] },
});
export const GARDEN_HALF = 32.5, STONE_OFF = 17, STONE_R = 11.95;
export const POOL = freeze({ x: 169.5, z: 169.5, half: 15.1 });         // 难陀池
export const TREE = freeze({ x: -169.5, z: -169.5, r: 2.2 });           // 昼度树：树干连露出地面的根
export const NAGA = freeze({ x: 200, z: -200, half: 59 });              // 伊罗钵龙宫：连水面，走到西岸、南岸为止
export const SHORE = NAGA.x - NAGA.half;                                 // 岸线：x = SHORE、z = -SHORE
// 城里的里坊：「四陌相通，行列分明皆如棊道，四門通達、東西相見」（立世二，论）。big 一坊一座百由旬的天宫（30 米），别的一坊九座小的
export const COMPOUNDS = freeze([
  ...[-1, 1].flatMap((s) => [{ x: s * 28.5, z: 72, hx: 15.5, hz: 19, big: true }, { x: s * 72, z: 24, hx: 19, hz: 19, big: true }, { x: s * 72, z: -24, hx: 19, hz: 19 }, { x: s * 72, z: 72, hx: 19, hz: 19 }, { x: s * 72, z: -72, hx: 19, hz: 19 }]),
].map(freeze));
// 七市：「第一穀米市、二衣服市、三眾香市、四飲食市、五花鬘市、六工巧市、七婬女市——處處並有市官」（立世二，论）；第八间是市官。哪一市在哪里、多大是设计
export const MARKETS = freeze([[72, 100], [-72, 100], [100, 72], [-100, 72], [100, -72], [-100, -72], [72, -100], [-72, -100]].map(([x, z], i) => freeze({ x, z, hx: Math.abs(z) > 90 ? 18 : 5, hz: Math.abs(z) > 90 ? 5 : 18, kind: i })));
// 城外的天村：「是其城外，多有諸天遍滿國土」「復有天州、天郡、天縣、天村，周匝遍布須彌山上」（立世二，论）。一条是一排小天宫，n 是几座
export const VILLAGES = freeze([0, 1, 2, 3].flatMap((k) => [-1, 1].flatMap((s) => [[74.5, 148, 14.5, 2], [117.5, 148, 14.5, 2], [96, 193.5, 36, 5]].map(([u, v, h, n]) => { const [x, z] = [[s * u, v], [v, -s * u], [-s * u, -v], [-v, s * u]][k]; return freeze({ x, z, hx: k % 2 ? 7.5 : h, hz: k % 2 ? h : 7.5, n }); }))));
// 进了门两旁的莲池：「又有諸池花林果樹」（起世六）；哪几座门有、多大是设计。北门里面是帝释宫，不放
export const PONDS = freeze([-1, 1].flatMap((s) => [{ x: s * 28, z: 100, hx: 13, hz: 4.5 }, { x: 100, z: s * 28, hx: 4.5, hz: 13 }, { x: -100, z: s * 28, hx: 4.5, hz: 13 }]).map(freeze));
// 宝幢：大路两旁、堂前
export const PILLARS = freeze([...[-1, 1].flatMap((s) => [[s * 12, 133.4], [s * 12, -133.4], [133.4, s * 12], [-133.4, s * 12], [s * 25, 32], [s * 25, -24]])].map(([x, z]) => freeze({ x, z, r: 1.3 })));
// 行树：一条是一排宝树和栏楯，[x, z, 半长 x, 半长 z]
export const ROWS = freeze((() => {
  const out = [], g = GARDENS.south.z, w = 1.5;
  for (const s of [-1, 1]) {
    out.push([s * 9.6, 72, w, 19]);                                                 // 城里大路两旁
    for (const e of [-1, 1]) {
      for (const k of [-1, 1]) out.push([s * 30.6, k * (g + e * 17), w, 13], [k * (g + e * 17), s * 30.6, 13, w]); // 四园两边
      for (const [a, b] of e < 0 ? [[60, 90], [102, 126]] : [[37, 126]]) for (const k of [-1, 1]) { // 四园到四角的路两旁
        const row = (from) => [(from + b) / 2, (b - from) / 2], [m, h] = row(a), [n, l] = row(s > 0 && k > 0 ? Math.max(a, 60) : a); // 东边往宝阶的路口空出来
        out.push([s * m, k * g + e * 8, h, w], [s * g + e * 8, k * n, w, l]);
      }
    }
  }
  return out.map(freeze);
})());
// 三道宝阶：从东边往下，南北并列，正对东面第四个门
export const STAIRS = freeze({
  x0: GROUND_HALF, x1: GROUND_HALF + 63, drop: 21, half: 3.4,
  lanes: freeze([{ key: 'left', z: 39.6, stone: '玛瑙' }, { key: 'middle', z: 48, stone: '阎浮檀金' }, { key: 'right', z: 56.4, stone: '琉璃' }].map(freeze)),
});

export function elevation(x) {
  const { x0, x1, drop } = STAIRS;
  return x <= x0 ? 0 : -drop * Math.min(1, (x - x0) / (x1 - x0));
}

// 飞不过去的高物（room.js 的 flySolid）：一座楼从下往上几层，越高越窄 [半宽 x, 半宽 z, 到多高, 往外偏多少, 从多高起]。照 traya-palaces.js 做出来的外形，test/trayastrimsa-scene.test.js 拿画面逐处核对
const TIERS = freeze({
  gate: [[15.4, 10.4, 45, -7.3, 21.5], [11.5, 7.8, 48.5, -7.3, 21.5], [5.2, 5.2, 57, -7.6, 21.5], [1.6, 1.6, 60, -7.6, 21.5]], corner: [[10.6, 10.6, 40.5], [8.4, 8.4, 48.5], [6.4, 6.4, 56.5], [4.4, 4.4, 64], [1.6, 1.6, 68]],
  hall: [[16.5, 16.5, 24], [21.2, 21.2, 33], [16.4, 16.4, 44.5], [10.4, 10.4, 52.5], [4, 4, 56.5], [1.4, 1.4, 60.5]], big: [[16.4, 16.4, 16.4], [13.6, 13.6, 20.5], [10.4, 10.4, 24.5], [7.2, 7.2, 32.5], [2.2, 2.2, 39]],
  home: [[6.3, 6.3, 11.6], [4.2, 4.2, 15], [3.2, 3.2, 19.8], [2.4, 2.4, 24], [1.6, 1.6, 27.5]], mid: [[5.2, 5.2, 19], [4, 4, 29.5], [3, 3, 35], [2.1, 2.1, 41]],
  palace: [[33, 37.5, 13], [30.4, 30.4, 40.5], [16.4, 18, 57.5], [11.4, 13.2, 69], [7.4, 9.2, 76.5], [5, 7, 80.5], [1.4, 3, 86]],
});
function solids() {
  const out = [], put = (x, z, hx, hz, high, low = 0) => out.push(freeze({ x, z, hx, hz, r: Math.hypot(hx, hz), low, high })), tower = (kind, x, z, y = 0, k = 1) => TIERS[kind].forEach(([hx, hz, top, dz = 0, low = 0]) => put(x, z + dz * k, hx * k, hz * k, y + top * k, low));
  const { half: C, gates, gate } = CITY, mid = C - 8.5, face = C - 1.5;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) { const u = gates[i] + 24, w = 24 - gate; put(u, s * mid, w, 10.6, 33.6); put(s * mid, u, 10.6, w, 33.6); }
    for (const u of gates) for (const [hu, hv, top, d, low] of TIERS.gate) { put(u, s * (face + d), hu, hv, top, low); put(s * (face + d), u, hv, hu, top, low); }
    for (const e of [-1, 1]) tower('corner', s * (C - CITY.corner), e * (C - CITY.corner));
  }
  { const g = GATE, z = (g.z0 + g.z1) / 2, w = (g.wide - g.half) / 2; for (const s of [-1, 1]) put(s * (g.half + w), z, w, 13.2, 32); for (const [hx, hz, top, low] of [[g.half, 9, 32, g.low], [12.6, 12.3, 41.5, g.high], [11, 11, 54.5, g.high], [5.1, 6, 58.5, g.high]]) put(0, z, hx, hz, top, low); } // 南门：门洞里不能起飞穿顶，先走出去；从上面飞过
  for (const s of [-1, 1]) for (const e of [-1, 1]) { put(s * 104, e * mid, 2.6, 10.6, 33.6); put(s * mid, e * 104, 10.6, 2.6, 33.6); } // 最边上的门洞和角楼之间那一段墙
  tower('hall', HALL.x, HALL.z); tower('palace', PALACE.x, PALACE.z);
  for (const c of COMPOUNDS) { put(c.x, c.z, c.hx, c.hz, 4); if (c.big) tower('big', c.x, c.z, 2.4); else for (let i = 0; i < 9; i++) if (i === 4) tower('mid', c.x, c.z); else tower('home', c.x + (i % 3 - 1) * 12.2, c.z + (Math.floor(i / 3) - 1) * 12.2, 2.4); } // 一坊九座，正中一座最高
  for (const c of MARKETS) put(c.x, c.z, c.hx, c.hz, 11.6); for (const c of VILLAGES) for (let i = 0; i < c.n; i++) { const u = (i - (c.n - 1) / 2) * 14.4, long = c.hx > c.hz; tower('home', c.x + (long ? u : 0), c.z + (long ? 0 : u), 0, 1.26); }
  for (const [x, z, hx, hz] of ROWS) put(x, z, hx + .6, hz + .6, 12.6); // 行树：连树冠，照画面量
  for (const p of PILLARS) put(p.x, p.z, 1.6, 1.6, 24);
  for (const g of Object.values(GARDENS)) for (const s of [-1, 1]) out.push(freeze({ x: g.x || s * STONE_OFF, z: g.z || s * STONE_OFF, r: 10.8, low: 12.4, high: 29.5 }), freeze({ x: g.x || s * STONE_OFF, z: g.z || s * STONE_OFF, r: STONE_R, high: 7.6 })); // 悬空的宝盖
  out.push(freeze({ x: TREE.x, z: TREE.z, r: 18, low: 5.5, high: 37 }), freeze({ x: TREE.x, z: TREE.z, r: 3, low: 0, high: 8 }));
  tower('big', NAGA.x + 14, NAGA.z - 14, 0, 1.6); put(NAGA.x - 26, NAGA.z + 26, 11.5, 11.5, 18); for (const e of [-1, 1]) put(NAGA.x + e * 32, NAGA.z + e * 30, 10, 10, 31);
  return freeze(out);
}

export function buildTrayastrimsa() {
  const blocks = {}, G = GROUND_HALF, { half: C, inner: I, gate, gates } = CITY, h = HALL;
  const strip = (r0, r1, u0, u1, s) => { const a = (r0 + r1) / 2, b = (u0 + u1) / 2, p = Math.abs(r1 - r0) / 2, q = (u1 - u0) / 2; return s ? box(a, b, p, q) : box(b, a, q, p); };
  for (const [k, s] of [-1, 1].entries()) {
    for (let i = 0; i < 4; i++) for (const side of [0, 1]) blocks[`wall${'XZ'[side]}${k}_${i}`] = strip(s * I, s * C, gates[i] + gate, gates[i + 1] - gate, side);
    for (const e of [-1, 1]) {
      const q = gates[4] + gate, k9 = C - CITY.corner * 2; // 四角：角楼比墙厚一点
      blocks[`corner${k}${e < 0 ? 0 : 1}`] = [[q, C], [C, C], [C, q], [I, q], [I, k9], [k9, k9], [k9, I], [q, I]].map(([x, z]) => [s * x, e * z]);
      blocks[`hall${k}${e < 0 ? 0 : 1}`] = [[h.door, h.half], [h.half, h.half], [h.half, h.door], [h.half - h.wall, h.door], [h.half - h.wall, h.half - h.wall], [h.door, h.half - h.wall]].map(([x, z]) => [s * x, e * z]);
      SEATS.x.forEach((x, i) => { blocks[`seats${k}${e < 0 ? 0 : 1}${i}`] = box(s * x, e * SEATS.z, SEATS.half, SEATS.long); });
    }
  }
  blocks.throne = box(h.x, h.z, h.seat, h.seat);
  const p = PALACE, pz = p.z + p.half;
  blocks.palace = [[-p.half, p.z - p.half], [p.half, p.z - p.half], [p.half, pz], [p.steps, pz], [p.steps, pz + p.front], [-p.steps, pz + p.front], [-p.steps, pz], [-p.half, pz]];
  for (const s of [-1, 1]) blocks[`gate${s < 0 ? 0 : 1}`] = [[GATE.half, GATE.z0 - 1], [GATE.pier, GATE.z0 - 1], [GATE.pier, GATE.z0 - GATE.reach], [GATE.wide, GATE.z0 - GATE.reach], [GATE.wide, GATE.z1 + .1], [GATE.half, GATE.z1 + .1]].map(([x, z]) => [s * x, z]); // 南门两边的墙
  COMPOUNDS.forEach((c, i) => { blocks[`compound${i}`] = box(c.x, c.z, c.hx, c.hz); });
  PONDS.forEach((c, i) => { blocks[`pond${i}`] = box(c.x, c.z, c.hx, c.hz); });
  for (const [k, list] of [['market', MARKETS], ['village', VILLAGES]]) list.forEach((c, i) => { blocks[`${k}${i}`] = box(c.x, c.z, c.hx, c.hz); });
  PILLARS.forEach((c, i) => { blocks[`pillar${i}`] = box(c.x, c.z, c.r, c.r); });
  ROWS.forEach((r, i) => { blocks[`row${i}`] = box(...r); });
  for (const [k, g] of Object.entries(GARDENS)) for (const s of [-1, 1]) {
    // 两座石垛分在路的两旁：东西两园南北分开，南北两园东西分开
    const [x, z] = g.x ? [g.x, s * STONE_OFF] : [s * STONE_OFF, g.z];
    blocks[`stone_${k}${s < 0 ? 0 : 1}`] = ring(x, z, STONE_R, STONE_R, 12);
  }
  blocks.pool = box(POOL.x, POOL.z, POOL.half, POOL.half);
  blocks.tree = ring(TREE.x, TREE.z, TREE.r, TREE.r, 10);
  const { x0, x1, half, lanes } = STAIRS, za = lanes[0].z - half, zb = lanes[2].z + half;
  // 相邻两道之间的栏杆
  for (let i = 0; i < 2; i++) {
    const a = lanes[i].z + half, b = lanes[i + 1].z - half;
    blocks[`rail${i}`] = box((x0 + x1 - 3) / 2, (a + b) / 2, (x1 - x0 - 3) / 2, (b - a) / 2);
  }
  return {
    map: TRAYA_ID, fly: true, // 可以飞（#713）
    flyBounds: [[-FLY, -FLY], [x1 + 20, -FLY], [x1 + 20, FLY], [-FLY, FLY]], flyHigh: FLY_HIGH, elevation: (x, z) => (z > za - 2 && z < zb + 2 ? elevation(x) : 0), flySolid: solids(), // 飞行的边界（#718）：远景都在这外面（traya-far.js）
    walk: [[-G, -G], [SHORE, -G], [SHORE, -SHORE], [G, -SHORE], [G, za], [x1, za], [x1, zb], [G, zb], [G, G], [-G, G]],
    spawn: { x: 0, z: G - 11, r: 1.5 },
    // 走到南边尽头就回须弥山顶；北边尽头有云路升上去，到夜摩天（edge：没有牌子，走进这条带子就换）
    // 设计：经文没有写从忉利天走上去的路。夜摩天在虚空中（俱舍十一），所以接在云上
    objects: { toSumeru: { x: 0, z: G - 1, hw: 8, hd: 1, to: 'sumeru', edge: true }, toYama: { x: 0, z: 1 - G, hw: 8, hd: 1, to: 'yama', edge: true } },
    arrive: { yama: { x: 0, z: 11 - G, r: 1 } },
    stops: [{ key: 'north', x: 0, z: 11 - G }], // 直达北边：预览用（同须弥山的 summit）
    blocks, regions: {}, courts: 0,
    zones: {
      city: { x0: -C, x1: C, z0: -C, z1: C },
      hall: { x0: -h.half, x1: h.half, z0: -h.half, z1: h.half },
      ...Object.fromEntries(Object.entries(GARDENS).map(([k, g]) => [`garden_${k}`, { x0: g.x - GARDEN_HALF, x1: g.x + GARDEN_HALF, z0: g.z - GARDEN_HALF, z1: g.z + GARDEN_HALF }])),
      stairs: { x0, x1, z0: za, z1: zb },
    },
  };
}
