// 静山寺 · 从忉利天南边往下看到的须弥山顶（#710）：平台、上来的那一段七宝阶道、两旁琉璃色的山身，往下没进云海。
// 尺寸照 shared/sumeru.js 的最后两段，位置和须弥山那边（sumeru-city.js 的 OFFSET）对得上，走过去是同一个地方。并进外缘那一份几何，不多一次绘制；都在能走的地方以外。
import { STAGES } from '../shared/sumeru.js';
import { C, K, TAU, rgb, rnd, seedAt, span } from './traya-mould.js';

const S = Object.fromEntries(STAGES.map((s) => [s.key, s])), OFFSET = 716.5, EDGE = S.summit.z0 + OFFSET, SLOPE = (S.gate.y1 - S.gate.y0) / (S.gate.z0 - S.gate.z1), HALF = S.gate.half, WIDE = S.summit.half;
export const drop = (z) => -Math.max(0, z - EDGE) * SLOPE; // 离边多远，低多少
const rail = (m, x, z0, z1, y0, y1) => { // 一段栏楯：镂空的一片，加压顶
  const h = 1.15, l = Math.hypot(z1 - z0, y1 - y0) / 2; m.as([K.rail, l, h / 2], () => m.quad([x, y0, z0], [x, y1, z1], [x, y1 + h, z1], [x, y0 + h, z0], C.silver, 1, [[-l, -h / 2], [l, -h / 2], [l, h / 2], [-l, h / 2]]));
  m.quad([x - .12, y0 + h, z0], [x - .12, y1 + h, z1], [x + .12, y1 + h, z1], [x + .12, y0 + h, z0], C.gold);
};
const post = (m, x, y, z) => { m.box(x - .2, y - .3, z - .2, x + .2, y + 1.5, z + .2, C.gold, { r: 0, bottom: false }); m.lathe(x, z, [[.26, y + 1.5], [.02, y + 2.3, C.crystal]], 4); };

export function summit(m, rim, sea) {
  const end = EDGE + (-sea + 1.4) / SLOPE, wide = WIDE + 5;
  // 平台：一格格的莲花宝地，边上一圈金、下面琉璃
  m.box(-wide, -1.4, rim - .5, wide, -.12, EDGE, C.gold, { r: 0 }); const n = 4, w = WIDE * 2 / n, d = (EDGE - rim) / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = -WIDE + i * w, z = rim + j * d; m.as([K.lotus, w / 2, d / 2], () => m.quad([x + .12, -.08, z + d - .12], [x + w - .12, -.08, z + d - .12], [x + w - .12, -.08, z + .12], [x + .12, -.08, z + .12], (i + j) % 2 ? C.lapis : C.shell)); }
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) { rail(m, s * (WIDE + .4), rim + i * d, rim + i * d + d, -.1, -.1); post(m, s * (WIDE + .4), -.1, rim + i * d + d); }
    m.quad([s * HALF, -.1, EDGE], [s * WIDE, -.1, EDGE], [s * WIDE, 1.05, EDGE], [s * HALF, 1.05, EDGE], C.silver, .9); // 平台南边，阶道口两侧的栏墙
  }
  // 阶道：白的踏面，两边各一道金；从上面看不到踢面，不做
  const steps = Math.round((end - EDGE) / 1.05), t = (end - EDGE) / steps;
  for (let i = 0; i < steps; i++) { const z = EDGE + i * t, y = drop(z + t); for (const [a, b, hex] of [[-HALF, -HALF + .55, C.gold], [-HALF + .55, HALF - .55, i % 9 === 4 ? C.crystal : i % 2 ? C.shell : 0xe6d3ad], [HALF - .55, HALF, C.gold]]) m.quad([a, y, z + t], [b, y, z + t], [b, y, z], [a, y, z], hex); }
  for (const s of [-1, 1]) { // 栏楯、阶道的侧面
    const k = 8, l = (end - EDGE) / k; for (let i = 0; i < k; i++) { const z = EDGE + i * l; rail(m, s * (HALF + .3), z, z + l, drop(z), drop(z + l)); post(m, s * (HALF + .3), drop(z), z); }
    m.quad([s * (HALF + .5), sea - 2, EDGE], [s * (HALF + .5), sea - 2, end], [s * (HALF + .5), drop(end), end], [s * (HALF + .5), 0, EDGE], C.lapis, .8);
  }
  for (const x of [-7.6, 7.6]) m.lathe(x, EDGE - 4, [[1.1, -.1], [1, .9, C.shell], [.2, 1.1, C.gold], [.18, 8.6, C.gold], [1.1, 7.6, C.ruby], [.9, 9.6, C.lapis], [1.25, 9.8, C.gold], [.5, 11, C.gold], [.02, 12.4, C.crystal]], 6); // 阶道口的两根宝幢（shared 的 BANNERS）
  // 山身：一簇簇琉璃的晶柱，有粗有细、有高有低，斜着往上收尖；贴着阶道的矮，往南低下去
  seedAt(71); for (const s of [-1, 1]) for (let i = 0; i < 20; i++) {
    const j = i % 3, z = rim + 9 + i * 3.7 + span(-2, 2), big = i % 4 === 1, r = big ? span(6, 8) : span(2.6, 4.8), x = s * ((z - r < EDGE ? wide : HALF + 1.4) + r * 1.1 + j * 10 + span(0, 5)), y = Math.min(big ? 1.5 : -1, drop(z) + (big ? 6 : -1) + span(-7, 3) - j * 2); if (y < sea + 3) continue;
    const a = rnd() * TAU, tx = x + s * span(-1, 3), tz = z + span(-1.5, 2.5), at = (k, q, h, u) => [x + (tx - x) * u + Math.cos(a - k / 5 * TAU) * q, h, z + (tz - z) * u + Math.sin(a - k / 5 * TAU) * q], hex = [C.lapis, 0x2a6db4, C.deep, 0x2f7fae][(i * 3 + j) % 4], neck = y - r * span(.9, 1.7);
    for (let k = 0; k < 5; k++) { const c = rgb(hex, [1, .8, 1.15, .9, 1.3][k]); m.quad(at(k, r * 1.15, sea - 2, 0), at(k + 1, r * 1.15, sea - 2, 0), at(k + 1, r * .8, neck, .8), at(k, r * .8, neck, .8), c.map((v) => v * .85)); m.tri(at(k, r * .8, neck, .8), at(k + 1, r * .8, neck, .8), [tx, y, tz], c.map((v) => Math.min(1, v * 1.5 + .05))); }
  }
}
export function foot(sea) { // 阶道没进去的地方、山身脚下的云 [x, y, z, 大小]
  seedAt(73); const end = EDGE + -sea / SLOPE, out = []; for (let i = 0; i < 12; i++) out.push([span(-30, 30), sea + span(-1.5, .5), end + span(2, 30), span(12, 20)]);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) out.push([s * span(44, 74), sea + span(-1, 3), EDGE - 14 + i * 8, span(12, 20)]); return out;
}
