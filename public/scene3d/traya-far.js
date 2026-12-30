// 静山寺 · 忉利天的远景（#710）：都在活动范围外（shared 的 flyBounds 之外至少 30 米），访客走不到、飞不到。
// 四角的峰照俱舍十一「山頂四角各有一峯，其高廣量各有五百」（五百由旬 → 51.6 米）；云上的宫殿照长阿含二十「其餘忉利天宮殿……諸小天宮」，放在哪里、放大多少是设计。
// feat/718-vista 的远景模块推送以后换成它的：scenery(field, material, roofs) 只往 field 里加东西，回传云团的位置。
import { buildTrayastrimsa } from '../shared/trayastrimsa.js';
import { CLOUD_Y } from './traya-land.js';
import { C, K, Mould, TAU, seedAt, span } from './traya-mould.js';
import { palaceBig, palaceDomed } from './traya-palaces.js';

export const PEAK = 51.6;
// 宫殿 [x, z, 放大, 抬高]：左右错落，留出正中一条看得到天边的空
export const FAR = [[-335, 340, 2, 0], [-130, 420, 2.6, 6], [120, 470, 3, 10], [380, 350, 1.8, 0], [430, 170, 2.6, 8], [470, -60, 3.2, 14], [-350, 60, 2.2, 0], [-440, -140, 3, 12], [-360, -300, 1.9, 0], [-180, -430, 2.8, 8], [90, -390, 2.2, 0], [230, -480, 3.4, 16], [-480, 230, 3.2, 10], [420, -330, 2.4, 4]];
export const CORNERS = [[-370, 430], [460, 470], [-430, -390], [500, -430]];
export function clearance() { // 最近的一座离飞行边界多远
  const b = buildTrayastrimsa().flyBounds; return Math.min(...[...FAR.map(([x, z, s]) => [x, z, 15 * s]), ...CORNERS.map(([x, z]) => [x, z, PEAK / 2])].map(([x, z, r]) => Math.max(b.x0 - x, x - b.x1, b.z0 - z, z - b.z1) - r));
}

function peak() { // 一层层收上去的宝山，顶上一颗宝珠
  const m = new Mould(1), n = 12, H = PEAK;
  for (let j = 0; j < 7; j++) { const y = j / 7 * H, r = H * .56 * (1 - j / 8.4), q = (j + 1) / 7 * H, k = [C.crystal, 0x5f94c8, 0xc9d6e6][j % 3]; m.at(0, 0, 0, j * .23, () => m.lathe(0, 0, [[r * 1.02, y], [r * .9, q - 1.2, k, [K.niche, r * .27, (q - y) / 2]], [r * .96, q - .8, C.gold], [r * .94, q, C.gold], [r * .7, q, 0x7fae9a]], n, .05)); }
  return m.at(0, H, 0, 0, () => m.finial(0, 0, 0, 3)).done(0);
}
export function scenery(field, material, roofs) {
  const rows = FAR.map(([x, z, s, up]) => [x, CLOUD_Y - 2 + up, z, Math.round(Math.atan2(-x, -z) / (Math.PI / 2)) * Math.PI / 2 + .3 * Math.sin(x), s]), dome = rows.filter((_, i) => i % 3 === 2), rest = rows.filter((_, i) => i % 3 !== 2);
  field.add('far-palace', material, [[palaceBig(1), 330], [palaceBig(0), Infinity]], rest, rest.map((_, i) => roofs[i % roofs.length]));
  field.add('far-domed', material, [[palaceDomed(1), Infinity]], dome.map((q) => [...q.slice(0, 4), q[4] * 1.8]), dome.map((_, i) => roofs[(i + 3) % roofs.length]));
  field.add('far-peak', material, [[peak(), Infinity]], CORNERS.map(([x, z], i) => [x, CLOUD_Y - 4, z, i]));
  seedAt(63); const puffs = []; for (const [x, z, s, up] of FAR) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = 15 * s; puffs.push([x + Math.cos(a) * r * span(.8, 1.3), CLOUD_Y + up + span(-3, 2), z + Math.sin(a) * r * span(.8, 1.3), s * span(9, 15)]); }
  for (const [x, z] of CORNERS) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; puffs.push([x + Math.cos(a) * 34, CLOUD_Y + span(-1, 14), z + Math.sin(a) * 34, span(16, 28)]); }
  return puffs;
}
