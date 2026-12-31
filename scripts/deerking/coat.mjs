// 静山寺 · 九色鹿的毛色：全部照站立时的位置（rest）算，和姿势无关。经只说「其毛九種色，其角白如雪」，没有说是哪九种、怎么分布，下面都是设计：
// 底是雪白、米金、赭三色由腹到背渐变；身上一排排小斑，取 257 窟壁画的矿物色：朱、藕红、石绿、石青、紫、墨。共九种。斑沿着身子慢慢换色，不是一格格彩虹。
const { sin, cos, floor, hypot, min, max, exp, sqrt, abs } = Math;
const lin = (h) => [h >> 16 & 255, h >> 8 & 255, h & 255].map((v) => (v / 255) ** 2.2);
export const NINE = { 雪白: 0xf6f0e4, 米金: 0xe6c288, 赭: 0xa8683a, 朱: 0xc2452c, 藕红: 0xd98d86, 石绿: 0x3f9e7c, 石青: 0x2f6ea6, 紫: 0x74508c, 墨: 0x3a3230 };
const N = Object.fromEntries(Object.entries(NINE).map(([k, v]) => [k, lin(v)])), SPOT = ['朱', '藕红', '紫', '石青', '石绿', '墨'];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), smooth = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
const noise = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), c = (a, b, d) => hash(i + a, j + b, k + d), L = (a, b, t) => a + (b - a) * t; return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w); };

// 斑心：在站立的表面上均匀撒开（泊松圆盘），脸、肚子、小腿不长
export function spots(mesh) {
  const out = [], P = mesh.r, C = mesh.n, order = Array.from({ length: P.length / 3 }, (_, i) => i).sort((a, b) => hash(a, 1, 2) - hash(b, 1, 2));
  for (const i of order) {
    const [x, y, z] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; if (z < -.002) continue; // 左右对称：只撒一边
    const neck = smooth(.46, .62, x) * smooth(1.1, 1.3, y), leg = smooth(.80, .62, y), face = x > .70 && y > 1.655 || y > 1.86, belly = C[i * 3 + 1] < -.45 && y < 1 && y > .7; if (face || belly || y < .50) continue;
    const gap = .062 * (1 - .22 * neck) * (1 - .2 * leg) * (.85 + .3 * hash(i, 8, 2)), r = gap * .205 * (.72 + .56 * hash(i, 5, 1)); if (z < gap * .42) continue; if (out.some((s) => hypot(s.x - x, s.y - y, s.z - z) < (gap + s.gap) / 2)) continue; out.push({ x, y, z, r, gap });
  }
  for (const s of out) { const t = (s.x * 1.05 + s.y * .8 + 1.2) * 2.1 + 1.2 * noise(s.x * 3, s.y * 3, 7) + 2.6 * (hash(s.x * 91, s.y * 57, 3) - .5), k = ((floor(t) % 6) + 6) % 6; s.c = SPOT[k]; }
  const grid = new Map(), G = .1; for (const s of out) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const k = [floor(s.x / G) + a, floor(s.y / G) + b, floor(s.z / G) + c].join(); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); }
  return { list: out, near: (x, y, z) => grid.get([floor(x / G), floor(y / G), floor(z / G)].join()) || [] };
}
// 毛往哪边长：身上往后往下，脖子往下，腿往下，脸从鼻子往后。四个方向各算各的，交界处按份量混，毛不会被扭开
const WAYS = [[-1, -.28], [-.45, -.9], [-.08, -1], [-.82, .57]].map(([x, y]) => { const l = hypot(x, y); return [x / l, y / l]; });
const parted = (x, y) => { const head = smooth(.76, .84, x) * smooth(1.62, 1.72, y), leg = smooth(.78, .60, y), neck = smooth(.44, .60, x) * smooth(1.05, 1.25, y) * (1 - head); return [max(0, 1 - head - leg - neck), neck, leg, head]; };
const strands = (x, y, z, [gx, gy], fine) => { const u = x * gx + y * gy, v = x * gy - y * gx, w = noise(u * 9, v * 14, z * 14) * .04; return [.55 * noise(u * 24, (v + w) * 300, (z + w) * 300) + .45 * noise(u * 34 + 9, (v + w) * 620, (z - w) * 620), noise(u * 8, v * 40, z * 40)]; };
// fine：一根根毛的明暗（近看才算）。回传底色（线性）和毛的起伏
export function coat([x, y, z], n, S, fine = true) {
  const Z = abs(z), head = smooth(.76, .83, x) * smooth(1.60, 1.70, y), P = parted(x, y); let hair = .5, soft = .5; const g = [0, 0, 0];
  WAYS.forEach((d, i) => { g[0] += d[0] * P[i]; g[1] += d[1] * P[i]; }); if (fine) { hair = soft = 0; WAYS.forEach((d, i) => { if (P[i] < .01) return; const [h, s] = strands(x, y, z, d); hair += h * P[i]; soft += s * P[i]; }); } const side = [g[1], -g[0], 0];
  const back = smooth(-.15, .92, n[1]) * smooth(.80, 1.02, y) * (1 - .55 * head), low = smooth(.98, .80, y) * smooth(.15, -.5, n[1]), leg = smooth(.74, .46, y), edge = (hair - .5) * .5 + (soft - .5) * .45;
  let c = mix(N.雪白, N.米金, min(1, .10 + .46 * smooth(.74, 1.12, y) + edge * .6) * (1 - low) * (1 - .45 * leg)); c = mix(c, N.赭, max(0, min(1, (back - .50 + edge * .9) * 1.2)) * .72); // 腹白、胁金、背赭
  const throat = smooth(.0, .55, n[0]) * smooth(1.0, 1.2, y) * smooth(1.78, 1.6, y) * smooth(.4, .55, x); c = mix(c, N.雪白, throat * .8); if (x < -.765 && y < 1.15) c = mix(c, N.雪白, smooth(-.765, -.83, x) * smooth(.3, -.2, n[0] * -1 + .2)); // 喉、尾
  c = mix(c, N.赭, smooth(.36, .16, y) * .30 * (1 - smooth(.10, .04, y)));                                // 小腿略深
  let best = 0, col = null; for (const s of S.near(x, y, Z)) { const dx = x - s.x, dy = y - s.y, dz = Z - s.z, a = dx * g[0] + dy * g[1], d = sqrt(max(0, dx * dx + dy * dy + dz * dz - a * a * .42)), k = smooth(s.r * 1.18, s.r * .80, d + (hair - .5) * .012 + (soft - .5) * .008); if (k > best) { best = k; col = N[s.c]; } } if (col) c = mix(c, col, best * .88);
  if (head > 0) { // 脸：鼻梁赭、眼圈和嘴白、鼻头墨
    const q = (px, py, pz, r) => exp(-(((x - px) ** 2 + (y - py) ** 2 + (Z - pz) ** 2) / r / r)); c = mix(c, N.赭, head * smooth(.35, .85, n[1]) * smooth(1.06, .98, x) * .55 * (.8 + edge)); c = mix(c, N.雪白, min(1, 1.15 * q(.897, 1.842, .062, .036)) * .9); c = mix(c, N.雪白, smooth(1.02, 1.07, x) * .8); c = mix(c, N.墨, smooth(1.084, 1.098, x) * smooth(1.672, 1.684, y)); c = mix(c, N.墨, min(1, 1.6 * q(.893, 1.8385, .0535, .0225)) * .92); }
  if (x < .80 && y > 1.86 && Z > .10) c = mix(c, N.藕红, .35 * smooth(-.2, .6, n[0])); // 耳朵里面
  if (head > 0) { const l = 1.712 - .42 * (x - 1.02) + (x > 1.085 ? .01 : 0), k = exp(-(((y - l) / .0032) ** 2)) * smooth(.985, 1.01, x); c = mix(c, N.墨, k * .8); } // 口缝
  const shade = fine ? .80 + .40 * hair : 1; return { col: c.map((k) => k * shade), hair, side, g };
}
export const HORN = lin(0xfbfaf6), HOOF = lin(0x3c5a4e), EYE_COLOR = [.018, .010, .007];
