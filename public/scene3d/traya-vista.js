// 静山寺 · 忉利天的远景和南门（#718）。经文依据、哪些是设计：docs/sutra/vista.md。做法：backdrop.js。
// 北边一座往上升的七重城，城上楼阁台观；东、西、南是三十三天大城的城墙。金城银门、银城金门……照长阿含二十的配对。
import { Builder, createBackdrop, createBaked } from './backdrop.js';
import { GROUND_HALF as G } from '../shared/trayastrimsa.js';
import { KIT, SIZE } from './traya-vista-data.js';
import { KIT as GATE, SIZE as GATE_SIZE } from './traya-gate-data.js';

let seed = 1; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, span = (a, b) => a + (b - a) * rnd(), of = (list) => list[Math.floor(rnd() * list.length)];
const warm = () => { const v = span(.88, 1.04); return [v * span(.97, 1.03), v, v * span(.94, 1.04)]; }; // 每一座自己的一点深浅：「光色昏闇」和「無有暗濁」（立世六）只取明度
// 北边七重城：[半宽, 南墙的 z, 墙头的 y, 墙高]
export const CITY7 = [[760, -470, 14, 30], [640, -545, 38, 30], [520, -620, 66, 32], [405, -692, 98, 36], [300, -760, 130, 36], [205, -822, 163, 38], [125, -878, 196, 38]];
const BACK = -1230, OUT = Math.max(0, G - 84); // 数字是照半宽 84 米的地图定的；地图放大多少，远景就往外推多少
// 可以活动的范围（以后会飞也照这个收边）：|x|、|z| 不超过 half，离地不超过 top。算法在 docs/sutra/vista.md，test/vista.test.js 逐件量
export const RANGE = { half: 320 + OUT, top: 160 };

export function layout(b) {
  seed = 7; b.origin = [0, 0, -OUT]; const wallH = KIT.wall0.parts[0][2], wallL = KIT.wall0.parts[0][1];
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
  b.put('great', 0, 195, -960, { s: 2.85 }); for (const s of [-1, 1]) { b.put('pagoda', s * 84, 195, -935, { s: 1.6 }); b.put('hall3', s * 46, 195, -905, { s: 1.15 }); }
  for (const [k, x, y, z, s] of [['pagoda', 405, 65, -790, 3.7], ['pagoda2', 292, 97, -850, 2.8], ['great', 532, 37, -835, 2.5], ['rotunda2', 618, 37, -735, 3.1], ['pagoda2', -522, 37, -805, 3.8], ['great', -376, 65, -840, 2.3], ['pagoda', -262, 129, -875, 2.2], ['rotunda2', -632, 37, -695, 2.8], ['pagoda', 214, 129, -900, 1.9]]) b.put(k, x, y, z, { s, ry: Math.atan2(-x, -z) * .5, tint: warm() });
  for (const [p, q, bow] of [[[112, 206, -925], [286, 166, -845], 28], [[-112, 206, -925], [-262, 184, -872], 24], [[318, 162, -840], [398, 158, -790], 12], [[-288, 166, -870], [-508, 118, -805], 30], [[438, 134, -790], [604, 84, -740], 26]]) b.bridge(p, q, bow); // 阶道相通；架在空中是设计
  // 东、西、南：大城的墙，三层；四角的高楼
  b.origin = [0, 0, 0];
  for (const [i, r0, y, h] of [[1, 520, 10, 30], [4, 610, 34, 32], [3, 700, 62, 36]]) {
    const r = r0 + OUT, z0 = r, zn = -330; wall(i, r, zn, r, z0, y, h, 0); wall(i, -r, z0, -r, zn, y, h, 0); wall(i, r, z0, -r, z0, y, h, 13); b.put('gate' + i, 0, y - h, z0 - 2, { s: h / 32, ry: Math.PI });
    for (const s of [-1, 1]) { b.put('gate' + i, s * r, y - h, 60, { s: h / 32, ry: -s * Math.PI / 2 }); b.lawn(s < 0 ? -r - 90 : r, zn, s < 0 ? -r : r + 90, z0, y - .4, 90);
      for (let k = 0; k < 7; k++) { const z = zn + 60 + k * 118; if (Math.abs(z - 60) > 40) b.put(of(['hall', 'hall3', 'pagoda2', 'hall2', 'rotunda2']), s * (r + 36), y - .4, z, { s: span(1.3, 2), ry: -s * Math.PI / 2, lod: 1, tint: warm() }); b.put('hall', s * (90 + k * 78), y - .4, z0 + 36, { s: span(1.1, 1.7), ry: Math.PI, lod: 1, tint: warm() }); }
      for (let k = 0; k < 22; k++) { b.put('tree' + of([0, 1, 3, 4]), s * (r + span(10, 20)), y - .4, span(zn, z0), { s: span(1.8, 2.8), ry: -s * Math.PI / 2, tint: warm() }); b.put('tree' + of([0, 1, 2]), s * span(30, r - 20), y - .4, z0 + span(10, 20), { s: span(1.8, 2.8), ry: Math.PI, tint: warm() }); } }
    b.lawn(-r - 90, z0, r + 90, z0 + 90, y - .4, 90);
  }
  for (const [k, x, y, z, s] of [['pagoda', 640, 33, 560, 3], ['pagoda2', -650, 33, 570, 3.2], ['great', 690, 33, 210, 2.6], ['pagoda', -700, 33, 260, 3], ['pagoda2', 700, 33, -120, 2.8], ['great', -690, 33, -80, 2.4]]) b.put(k, x + Math.sign(x) * OUT, y, z, { s, ry: Math.atan2(-x, -z), lod: 1, tint: warm() });
}

export function puffs() { // [x, y, z, 半宽, 种类, 冷暖]：东边暖、西边冷（日月的光从云下透上来）
  seed = 19; const out = [], put = (x, y, z, w, k = Math.floor(rnd() * 4)) => out.push([x, y, z, w, k, Math.min(1, Math.max(0, .5 + x / 900))]);
  for (let i = 0; i < 40; i++) put(span(-900, 900), span(-14, 2), -430 - OUT + span(-10, 60), span(70, 130)); // 城脚
  for (const [w, z, y] of CITY7.slice(1, 5)) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) put(s * span(w * .45, w + 60), y - 12, z + 28 - OUT, span(40, 74), k % 2 ? 1 : 3); // 城与城之间
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; put(s * (OUT + span(440, 490)), span(-14, 0), span(-420, 480), span(60, 110)); } for (let i = 0; i < 16; i++) put(span(-500, 500), span(-14, 0), OUT + span(440, 490), span(60, 110));
  return out;
}

// 南门：城墙的一段。高 20、厚 12、门 6×12，照经文的 100 : 60 : 30×60。门洞三间，走过去先暗后亮
export { GATE_SIZE };
const stone = GATE.south; export const GATE_KIT = { ...GATE, soffit: GATE.vault, lawn: { at: [stone.at[0] + stone.at[2] * .86, stone.at[1] + stone.at[3] * (1 - .6 / 41), 2, 2], hw: 20, z0: 0, z1: 40 } }; // 平顶用基座的白玉，檐底用藻井
export const PORCH = { z0: G - 12, z1: G, half: 3, wall: 3.4, high: 20, spring: 8.4 };
export function porch(b) {
  const { z0, z1, half, wall, spring } = PORCH, k = GATE, n = 7, mid = (z0 + z1) / 2, reset = (t = 1) => { b.at = [0, 0, 0, 1, 1, 0, 1]; b.tint = [t, t, t]; };
  const arc = (r, h, t) => [Math.cos(t * Math.PI / 2) * r, spring + h * Math.sin(t * Math.PI / 2) ** .92]; reset();
  for (let i = 0; i < 3; i++) {
    const a = z0 + i * 4, c = a + 4, light = [.88, .7, .76][i];
    for (const s of [-1, 1]) {
      const m = (z, y) => b.map(k.side, s * (z - a - 2), y), v = (z, l) => b.map(k.vault, s * (z - a - 2), l * 5.2), x = s * wall, near = s < 0 ? c : a, far = s < 0 ? a : c;
      b.quad([[x, 0, near], [x, 0, far], [x, spring, far], [x, spring, near]], [m(near, 0), m(far, 0), m(far, spring), m(near, spring)], light);
      for (let j = 0; j < n; j++) { const [x0, y0] = arc(wall, 4, j / n), [x1, y1] = arc(wall, 4, (j + 1) / n); b.quad([[s * x0, y0, near], [s * x0, y0, far], [s * x1, y1, far], [s * x1, y1, near]], [v(near, j / n), v(far, j / n), v(far, (j + 1) / n), v(near, (j + 1) / n)], light); }
    }
    const f = (x, z) => b.map(k.floor, x, 4 - (z - a)); b.quad([[-wall, .02, c], [wall, .02, c], [wall, .02, a], [-wall, .02, a]], [f(-wall, c), f(wall, c), f(wall, a), f(-wall, a)], light);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = k.lamp.hw, g = (q, y) => b.map(k.lamp, q, y), y = 8.2, z = a + 2; b.quad([[-w * dx, y, z + w * dz], [w * dx, y, z - w * dz], [w * dx, y + 3.4, z - w * dz], [-w * dx, y + 3.4, z + w * dz]], [g(-w, 0), g(w, 0), g(w, 3.4), g(-w, 3.4)]); }
  }
  for (const z of [z0 + .3, z0 + 4, z0 + 8, z1 - .3]) for (const s of [-1, 1]) { // 一道道券：里外一圈圈套着
    const path = [[half, 0], [half, 4.2], ...Array.from({ length: n + 1 }, (_, j) => arc(half, 3.6, j / n))]; let l = 0;
    for (let j = 1; j < path.length; j++) {
      const [x0, y0] = path[j - 1], [x1, y1] = path[j], d = Math.hypot(x1 - x0, y1 - y0), l0 = l % 4, l1 = Math.min(4, l0 + d), out = ([x, y]) => (y <= spring + .01 ? [x + wall - half, y] : [x * wall / half, spring + (y - spring) * 4 / 3.6]), [u0, w0] = out(path[j - 1]), [u1, w1] = out(path[j]), g = (q, y) => b.map(k.rib, q, y), flip = (q) => (s > 0 ? q : [q[1], q[0], q[3], q[2]]); l += d;
      b.quad(flip([[s * x0, y0, z - .3], [s * x0, y0, z + .3], [s * x1, y1, z + .3], [s * x1, y1, z - .3]]), flip([g(-.3, l0), g(.3, l0), g(.3, l1), g(-.3, l1)]));
      for (const e of [-1, 1]) { const q = [[s * x0, y0, z + e * .3], [s * u0, w0, z + e * .3], [s * u1, w1, z + e * .3], [s * x1, y1, z + e * .3]], t = [g(-.3, l0), g(.1, l0), g(.1, l1), g(-.3, l1)], ok = s * e > 0; b.quad(ok ? q : [q[1], q[0], q[3], q[2]], ok ? t : [t[1], t[0], t[3], t[2]], e > 0 ? .84 : .72); }
    }
  }
  for (const [z, ry, sh] of [[z0, Math.PI, .9], [z1, 0, 1]]) b.put('south', 0, 0, z, { ry, tint: [sh, sh, sh] }); // 里外两面，上面合成一座楼
  reset(.86); const [w, h, t] = k.south.parts[0].slice(1); for (const s of [-1, 1]) { const x = s * (w + .6), near = s > 0 ? z1 + 2 : z0 - 2, far = s > 0 ? z0 - 2 : z1 + 2, u = (q, y) => b.map(k.south, q, y); for (let i = 0; i < 4; i++) { const p = (j) => near + (far - near) * j / 4; b.quad([[x, 0, p(i)], [x, 0, p(i + 1)], [x, h * 1.07, p(i + 1)], [x, h * 1.07, p(i)]], [u(w - t, 0), u(w, 0), u(w, h * 1.07), u(w - t, h * 1.07)]); } }
  return mid;
}

export async function attachVista({ root, sky, lowPower, signal, load }) {
  const half = lowPower ? '-half' : '', back = await createBackdrop({ kit: KIT, size: SIZE, atlas: `/textures/traya-vista${half}.webp`, clouds: '/textures/traya-vista-clouds.webp', horizon: `/textures/traya-vista-sky${half}.webp`, layout, puffs: puffs(), sky, aura: [0, .27, -1], air: { reach: 2300, mist: 1.1, base: -10, height: 30 }, low: lowPower, signal, load });
  const b = new Builder(GATE_KIT, GATE_SIZE); porch(b); const gate = await createBaked({ name: 'south-gate', geometry: b.geometry(), atlas: `/textures/traya-gate${half}.webp`, breath: back.breath, signal, load }); back.group.add(gate);
  root.add(back.group); root.traverse((o) => { if (o.name.startsWith('far-')) o.visible = false; }); // 原来云上的八座小宫由远景代替
  return back;
}
