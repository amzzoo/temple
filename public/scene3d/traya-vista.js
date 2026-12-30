// 静山寺 · 忉利天的远景和南门（#718）。经文依据、哪些是设计：docs/sutra/vista.md。做法：backdrop.js。
// 北边一座往上升的七重城，城上楼阁台观；东、西、南是三十三天大城的城墙。金城银门、银城金门……照长阿含二十的配对。
import { createBackdrop } from './backdrop.js';
import { KIT, SIZE } from './traya-vista-data.js';

let seed = 1; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, span = (a, b) => a + (b - a) * rnd(), of = (list) => list[Math.floor(rnd() * list.length)];
const warm = () => { const v = span(.88, 1.04); return [v * span(.97, 1.03), v, v * span(.94, 1.04)]; }; // 每一座自己的一点深浅：「光色昏闇」和「無有暗濁」（立世六）只取明度
// 北边七重城：[半宽, 南墙的 z, 墙头的 y, 墙高]
export const CITY7 = [[760, -470, 16, 32], [640, -545, 44, 32], [520, -620, 76, 36], [405, -692, 112, 38], [300, -760, 150, 40], [205, -822, 190, 42], [125, -878, 228, 42]];
const BACK = -1230;

export function layout(b) {
  seed = 7; const wallH = KIT.wall0.parts[0][2], wallL = KIT.wall0.parts[0][1];
  // 一面墙：从 (x0,z0) 到 (x1,z1)，正面朝左手边；skin 是第几种宝
  const wall = (skin, x0, z0, x1, z1, top, h, skip = 0) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / (wallL * h / wallH)), ry = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (skip && Math.hypot(x - (x0 + x1) / 2, z - (z0 + z1) / 2) < skip) continue; b.put('wall' + skin, x, top - h, z, { s: len / n / wallL, sy: h / wallH, ry }); } };
  const grove = (x0, x1, z0, z1, y, n, s0, s1, kinds) => { for (let i = 0; i < n; i++) b.put('tree' + of(kinds), span(x0, x1), y, span(z0, z1), { s: span(s0, s1), tint: warm() }); };
  CITY7.forEach(([w, z, y, h], i) => {
    const next = CITY7[i + 1], far = i > 2 ? 1 : 0; wall(i, -w, z, w, z, y, h, 13); for (const s of [-1, 1]) wall(i, s * w, s > 0 ? z : z - 250, s * w, s > 0 ? z - 250 : z, y, h);
    b.put('gate' + i, 0, y - h, z + 2, { s: h / 32 });
    for (const s of [-1, 1]) {
      b.lawn(s < 0 ? -w : 20, next ? next[1] : BACK, s < 0 ? -20 : w, z, y - .4, 90); if (next) b.lawn(s < 0 ? -w : next[0], next[1] - 190, s < 0 ? -next[0] : w, next[1], y - .4, 90);
      b.put(i % 2 ? 'rotunda2' : 'pagoda2', s * w, y - 4, z - 4, { s: 1.85 - i * .1, lod: far, tint: warm() }); // 角楼
      const m = Math.max(1, Math.floor(w / 66)), step = (w - 44) / m; for (let k = 0; k < m - (next ? 0 : 1); k++) b.put(['kiosk', 'rotunda', 'dome'][(k + i) % 3], s * (46 + (k + .5) * step), y, z - 5, { s: 1.2, lod: 1, tint: warm() }); // 「七重城上皆有樓閣臺觀周匝圍遶」
      if (!next) continue;
      for (let x = 62 + span(0, 20); x < w - 40;) { const inside = x < next[0], s1 = span(1.3, 1.85); b.put(of(['hall', 'hall2', 'hall3', 'hall3', 'hall', 'pagoda2']), s * x, y - .4, z - (inside ? 36 : span(34, 100)), { s: s1, ry: -s * span(0, .16), lod: 1, tint: warm() }); x += 38 * s1 + span(8, 30); }
      const n = Math.round(w / 13), kinds = [i % 5, (i + 1) % 5]; grove(...(s < 0 ? [-w + 12, -26] : [26, w - 12]), z - 13, z - 24, y - .4, n, 1.7, 2.6, kinds); grove(...(s < 0 ? [-w + 12, -next[0]] : [next[0], w - 12]), z - 34, z - 200, y - .4, 20, 1.8, 3.2, [0, 1, 2, 3, 4]);
    }
  });
  // 最高处的大殿和左右的高楼（高低、位置是设计）
  b.put('great', 0, 226, -960, { s: 3.7 }); for (const s of [-1, 1]) { b.put('pagoda', s * 88, 226, -935, { s: 1.85 }); b.put('hall3', s * 46, 226, -905, { s: 1.2 }); }
  for (const [k, x, y, z, s] of [['pagoda', 405, 75, -790, 4.4], ['pagoda2', 292, 111, -850, 3.1], ['great', 532, 43, -835, 2.7], ['rotunda2', 618, 43, -735, 3.3], ['pagoda2', -522, 43, -805, 4.1], ['great', -376, 75, -840, 2.5], ['pagoda', -262, 149, -875, 2.4], ['rotunda2', -632, 43, -695, 2.9], ['pagoda', 214, 149, -900, 2.1]]) b.put(k, x, y, z, { s, ry: Math.atan2(-x, -z) * .5, tint: warm() });
  for (const [p, q, bow] of [[[116, 238, -925], [286, 190, -845], 30], [[-116, 238, -925], [-262, 210, -872], 26], [[322, 186, -840], [398, 182, -790], 12], [[-292, 190, -870], [-508, 134, -805], 32], [[444, 156, -790], [604, 96, -740], 28]]) b.bridge(p, q, bow); // 阶道相通；架在空中是设计
  // 东、西、南：大城的墙，三层；四角的高楼
  for (const [i, r, y, h] of [[1, 520, 10, 30], [4, 610, 34, 32], [3, 700, 62, 36]]) {
    const z0 = 520 + (r - 520), zn = -330; wall(i, r, zn, r, z0, y, h, 0); wall(i, -r, z0, -r, zn, y, h, 0); wall(i, r, z0, -r, z0, y, h, 13); b.put('gate' + i, 0, y - h, z0 - 2, { s: h / 32, ry: Math.PI });
    for (const s of [-1, 1]) { b.put('gate' + i, s * r, y - h, 60, { s: h / 32, ry: -s * Math.PI / 2 }); b.lawn(s < 0 ? -r - 90 : r, zn, s < 0 ? -r : r + 90, z0, y - .4, 90);
      for (let k = 0; k < 7; k++) { const z = zn + 60 + k * 118; if (Math.abs(z - 60) > 40) b.put(of(['hall', 'hall3', 'pagoda2', 'hall2', 'rotunda2']), s * (r + 36), y - .4, z, { s: span(1.3, 2), ry: -s * Math.PI / 2, lod: 1, tint: warm() }); b.put('hall', s * (90 + k * 78), y - .4, z0 + 36, { s: span(1.1, 1.7), ry: Math.PI, lod: 1, tint: warm() }); }
      for (let k = 0; k < 22; k++) { b.put('tree' + of([0, 1, 3, 4]), s * (r + span(10, 20)), y - .4, span(zn, z0), { s: span(1.8, 2.8), ry: -s * Math.PI / 2, tint: warm() }); b.put('tree' + of([0, 1, 2]), s * span(30, r - 20), y - .4, z0 + span(10, 20), { s: span(1.8, 2.8), ry: Math.PI, tint: warm() }); } }
    b.lawn(-r - 90, z0, r + 90, z0 + 90, y - .4, 90);
  }
  for (const [k, x, y, z, s] of [['pagoda', 640, 33, 560, 3], ['pagoda2', -650, 33, 570, 3.2], ['great', 690, 33, 210, 2.6], ['pagoda', -700, 33, 260, 3], ['pagoda2', 700, 33, -120, 2.8], ['great', -690, 33, -80, 2.4]]) b.put(k, x, y, z, { s, ry: Math.atan2(-x, -z), lod: 1, tint: warm() });
}

export function puffs() { // [x, y, z, 半宽, 种类, 冷暖]：东边暖、西边冷（日月的光从云下透上来）
  seed = 19; const out = [], put = (x, y, z, w, k = Math.floor(rnd() * 4)) => out.push([x, y, z, w, k, Math.min(1, Math.max(0, .5 + x / 900))]);
  for (let i = 0; i < 40; i++) put(span(-900, 900), span(-14, 2), -430 + span(-10, 60), span(70, 130)); // 城脚
  for (const [w, z, y] of CITY7.slice(1, 5)) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) put(s * span(w * .45, w + 60), y - 12, z + 28, span(40, 74), k % 2 ? 1 : 3); // 城与城之间
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; put(s * span(440, 490), span(-14, 0), span(-420, 480), span(60, 110)); } for (let i = 0; i < 16; i++) put(span(-500, 500), span(-14, 0), span(440, 490), span(60, 110));
  return out;
}

export async function attachVista({ root, sky, lowPower, signal, load }) {
  const half = lowPower ? '-half' : '', back = await createBackdrop({ kit: KIT, size: SIZE, atlas: `/textures/traya-vista${half}.webp`, clouds: '/textures/traya-vista-clouds.webp', horizon: `/textures/traya-vista-sky${half}.webp`, layout, puffs: puffs(), sky, aura: [0, .27, -1], air: { reach: 2300, mist: 1.1, base: -10, height: 30 }, low: lowPower, signal, load });
  root.add(back.group); root.traverse((o) => { if (o.name.startsWith('far-')) o.visible = false; }); // 原来云上的八座小宫由远景代替
  return back;
}
