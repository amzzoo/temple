// 静山寺 · 忉利天的远景（#710、#718）：都在活动范围外（shared 的 flyBounds 之外至少 30 米），访客走不到、飞不到。
// 楼台、云、天边用 #718 的做法和图集（backdrop.js、traya-vista-data.js：低面模型贴 Blender 烘好的图，三次绘制）；摆法是这里的。
// 「四面各八城」是汉地注疏（法华经文句纂要卷一 X29n0599_p0637a03，见 docs/desire-earth.md），长阿含没有这个数，所以只放在远景里；一座多大、离多远是设计。
// 四角的峰照俱舍十一「山頂四角各有一峯，其高廣量各有五百」（五百由旬 → 51.6 米）；云上的宫殿照长阿含二十「諸小天宮」，位置是设计。
import { buildTrayastrimsa } from '../shared/trayastrimsa.js';
import { createBackdrop } from './backdrop.js';
import { CLOUD_Y } from './traya-land.js';
import { SKY } from './traya-look.js';
import { C, K, Mould, TAU, rnd, seedAt, span } from './traya-mould.js';
import { KIT, SIZE } from './traya-vista-data.js';

export const PEAK = 51.6, HALF = 48; // 一座远城的半宽
const SIDES = [0, -Math.PI / 2, Math.PI, Math.PI / 2], turn = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)];
// [x, z, 朝向, 第几座, 前排 0 后排 1]：一面两排，每排四座，正门朝着善见城；后排高一些、错开半座
export const CITIES = SIDES.flatMap((a, k) => [0, 1].flatMap((far) => [-1.5, -.5, .5, 1.5].map((i, j) => [...turn(i * (far ? 196 : 148) + (far ? 40 : 0), -(far ? 570 : 402) - (k === 1 ? 34 : 0), a), a, k * 8 + far * 4 + j, far])));
// 云上高处的宫殿 [x, y, z, 样子, 放大]：左右高低错落
export const HIGH = [[-250, 62, -640, 'great', 1.9], [236, 88, -700, 'pagoda2', 2.4], [90, 120, -900, 'great', 2.6], [-120, 104, -860, 'rotunda2', 2.8], [640, 70, -250, 'great', 1.8], [700, 96, 190, 'pagoda', 2.2], [-640, 74, 230, 'great', 1.9], [-690, 100, -210, 'pagoda2', 2.4], [-280, 66, 650, 'pagoda', 1.9], [300, 84, 690, 'great', 2]];
export const CORNERS = [[-420, 420], [450, 420], [-420, -420], [470, -430]];
export function clearance() { // 最近的一座离飞行边界多远
  const f = buildTrayastrimsa().flyBounds, b = { x0: f[0][0], x1: f[1][0], z0: f[0][1], z1: f[2][1] }; return Math.min(...[...HIGH.map(([x, , z, k, s]) => [x, z, KIT[k].hw * s]), ...CORNERS.map(([x, z]) => [x, z, PEAK / 2]), ...CITIES.map(([x, z]) => [x, z, HALF + 10])].map(([x, z, r]) => Math.max(b.x0 - x, x - b.x1, b.z0 - z, z - b.z1) - r));
}

export function layout(b) {
  seedAt(37); const warm = () => { const v = span(.86, 1.04); return [v * span(.97, 1.03), v, v * span(.95, 1.04)]; };
  CITIES.forEach(([cx, cz, a, i, far]) => { // 方城：金城银门、银城金门……七种宝轮着来；墙、四角的楼、棋盘一样的宫殿，正中一座最高
    const base = (far ? 2 : -13) + (i * 5 % 4), skin = i * 3 % 7, tint = warm(), put = (name, x, y, z, o = {}) => { const [px, pz] = turn(x, z, a); b.put(name, cx + px, base + y, cz + pz, { lod: 1, tint, ...o, ry: a + (o.ry || 0) }); };
    const w = (HALF - 13) / 2, wall = (x, z, ry, l) => put('wall' + skin, x, 0, z, { s: l / 15, sy: 1, ry });
    for (const s of [-1, 1]) { wall(s * (13 + w), HALF, 0, w); wall(s * HALF, HALF / 2, s * Math.PI / 2, HALF / 2); wall(s * HALF, -HALF / 2, s * Math.PI / 2, HALF / 2); }
    wall(0, -HALF, 0, HALF); put('gate' + skin, 0, 0, HALF, { s: .9 }); const [q, r] = turn(0, 0, a); b.lawn(cx + q - HALF, cz + r - HALF, cx + q + HALF, cz + r + HALF, base + .5, 96, tint);
    for (const x of [-1, 1]) for (const z of [-1, 1]) put(z > 0 ? 'rotunda2' : 'dome', x * HALF, z > 0 ? 0 : 14, z * HALF - (z > 0 ? 2 : 0), { s: 1.3, tint: warm() });
    const kinds = [['hall', 'hall3', 'hall2'], ['hall3', 'rotunda', 'hall'], ['hall2', 'hall3', 'dome']][i % 3];
    for (const z of far ? [2] : [18, -16]) for (const x of [-1, 0, 1]) if (x || z > 10) { const k = kinds[(x + z + 40) % 3], small = k === 'dome' || k === 'rotunda'; put(k, x * 29, z > 10 ? 1 : 5, z, { s: (small ? 1.35 : .68) * span(.9, 1.1), tint: warm() }); }
    put(i % 3 ? 'great' : 'pagoda', 0, 6, -14, { s: i % 3 ? .9 : 1, tint: warm() });
  });
  for (const [x, y, z, k, s] of HIGH) b.put(k, x, y, z, { s, ry: Math.atan2(-x, -z), tint: warm() });
}
export function puffs() { // 云 [x, y, z, 半宽, 哪一种, 冷暖]
  seedAt(19); const out = [], put = (x, y, z, w) => out.push([x, y, z, w, Math.floor(rnd() * 4), Math.min(1, Math.max(0, .55 + x / 900))]);
  for (const [cx, cz, a, , far] of CITIES) for (const [x, z] of [[-34, 62], [30, 60], [-66, 6]]) { const [px, pz] = turn(x, z, a); put(cx + px, (far ? 2 : -14) + span(-9, -2), cz + pz, span(34, 52)); }
  for (const [x, y, z, k, s] of HIGH) for (const e of [-1, 0, 1]) { const w = KIT[k].hw * s, n = Math.hypot(x, z); put(x - x / n * w + e * w * -z / n, y - 5 + span(-2, 3), z - z / n * w + e * w * x / n, w * span(1.5, 1.9)); }
  return out;
}
export const backdrop = ({ lowPower, signal }) => { const half = lowPower ? '-half' : ''; return createBackdrop({ kit: KIT, size: SIZE, atlas: `/textures/traya-vista${half}.webp`, clouds: '/textures/traya-vista-clouds.webp', horizon: `/textures/traya-vista-sky${half}.webp`, layout, puffs: puffs(), sky: SKY, aura: [0, .24, -1], air: { reach: 950, mist: .95, base: -12, height: 30 }, low: lowPower, signal }); };

function peak() { // 一层层收上去的宝山，顶上一颗宝珠
  const m = new Mould(1), n = 12, H = PEAK;
  for (let j = 0; j < 7; j++) { const y = j / 7 * H, r = H * .56 * (1 - j / 8.4), q = (j + 1) / 7 * H, k = [C.crystal, 0x5f94c8, 0xc9d6e6][j % 3]; m.at(0, 0, 0, j * .23, () => m.lathe(0, 0, [[r * 1.02, y], [r * .9, q - 1.2, k, [K.niche, r * .27, (q - y) / 2]], [r * .96, q - .8, C.gold], [r * .94, q, C.gold], [r * .7, q, 0x7fae9a]], n, .05)); }
  return m.at(0, H, 0, 0, () => m.finial(0, 0, 0, 3)).done(0);
}
export function scenery(field, material) { // 四角的峰；回传峰脚下的云
  field.add('far-peak', material, [[peak(), Infinity]], CORNERS.map(([x, z], i) => [x, CLOUD_Y - 4, z, i]));
  seedAt(63); const out = []; for (const [x, z] of CORNERS) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; out.push([x + Math.cos(a) * 34, CLOUD_Y + span(-1, 14), z + Math.sin(a) * 34, span(16, 28)]); }
  return out;
}
