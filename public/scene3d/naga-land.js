// 静山寺 · 龙宫的地形和三道宝阶（#762）。高度、位置只从 shared/naga.js 读；依据见 docs/sutra/places/naga.md。
import * as T from '../vendor/three.module.min.js';
import { fbm, smooth } from './naga-parts.js';
import { Relief, FISH, LOTUS } from './naga-forms.js';
import { FLOOR, REST, STAIRS, CITY, elevation } from '../shared/naga.js';

const PI = Math.PI, up = [0, 1, 0], UP = [up, up, up, up];
const out = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - CITY.half - 2), Math.max(0, CITY.z1 - 2 - z)); // 离城墙外面多远
// 海边、斜坡、海底：一张高度图。阶的底下比踏面低；两边是礁坡；走到底是一片平地，城外又慢慢高起来，远处的海宫就坐在那上面
export function land(x, z) {
  const ax = Math.abs(x), n = fbm(x * .06 + 11, z * .06), m = fbm(x * .16, z * .16 + 5), away = out(x, z);
  const bed = FLOOR - .35 + smooth(2, 26, away) * (2.2 * m + 9 * smooth(8, 90, away) * n + 9 * smooth(60, 330, away)) - .5 * smooth(0, 3, away);
  if (z < -100) return bed;
  if (z > 50) return -.45 + smooth(52, 84, z + ax * .1) * 3.4 * Math.max(smooth(13.6, 19, ax), smooth(66, 72, z)) + smooth(14, 34, ax) * smooth(50, 64, z) * (n * 3.4 - .4) - (1 - smooth(48, 54, z + (n - .5) * 9 * smooth(14, 26, ax))) * 2.2 * smooth(13.4, 20, ax);
  const wander = z + (n - .5) * 26 * smooth(12, 34, ax) * smooth(50, 38, z) * smooth(-86, -62, z), line = (q) => elevation(0, Math.max(STAIRS.z1, Math.min(50, q))) - 1.75; // 阶下
  // 近阶的礁坡比踏面低一点；离阶远了一垄一垄地高起来，中间是沟，站在阶上往两边看是一座座礁山
  const ridge = smooth(26, 90, ax) * (9 * m + 7 * n - 3.4), under = line(z), reef = Math.min(-1.9, line(wander) - .5 + smooth(12, 30, ax) * (m * 3.4 - 1.5) + ridge * smooth(50, 30, z) * smooth(-86, -56, z));
  const y = under + (reef - under) * smooth(8.6 + (z < REST.z0 + 4 && z > REST.z1 - 4 ? 4.6 : 0), 19, ax);
  return bed + (Math.max(bed, y) - bed) * smooth(-92, -84, z);
}
// 两张网：坡（宝阶两旁密）；城外一圈（疏）。城里另有铺地，不画
const lines = (...parts) => [...new Set(parts.flatMap(([a, b, n]) => Array.from({ length: n + 1 }, (_, i) => +(a + (b - a) * i / n).toFixed(3))))].sort((a, b) => a - b);
const grids = (low) => { const k = low ? .66 : .93, N = (v) => Math.max(1, Math.round(v * k)), both = (l) => [...l.filter((v) => v).map((v) => -v).reverse(), ...l]; return {
  slope: [[...both(lines([8, 44, N(17)], [44, 110, N(14)], [110, 230, N(8)], [230, 520, N(6)])), -4, 0, 4].sort((a, b) => a - b), lines([-90, 52, N(58)], [52, 90, N(10)])],
  ring: [both(lines([0, 102, N(12)], [102, 170, N(14)], [170, 320, N(12)], [320, 620, N(7)])), lines([-640, -440, N(9)], [-440, -308, N(17)], [-308, -89.5, N(24)])] }; };
// 画出来的地面有多高：网比 land() 疏，陡的地方差一米多，长在上面的东西照这个放才不离地（#787）
export function seabed(low) {
  const { slope, ring } = grids(low), at = (l, v) => { let a = 0, b = l.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (l[m] <= v) a = m; else b = m - 1; } return [a, (v - l[a]) / (l[a + 1] - l[a])]; };
  return (x, z) => { const [X, Z] = z > -90 ? slope : ring, [i, u] = at(X, x), [j, v] = at(Z, z), h = (a, b) => land(X[i + a], Z[j + b]), p = h(1, 0), q = h(0, 1); return u + v <= 1 ? h(0, 0) * (1 - u - v) + p * u + q * v : h(1, 1) * (u + v - 1) + q * (1 - u) + p * (1 - v); };
}
export function terrain(low) {
  const p = [], ix = [], { slope, ring } = grids(low), sheet = (X, Z, skip) => {
    const o = p.length / 3, w = X.length; for (const z of Z) for (const x of X) p.push(x, land(x, z), z);
    for (let j = 0; j + 1 < Z.length; j++) for (let i = 0; i + 1 < w; i++) { if (skip((X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2)) continue; const a = o + j * w + i, b = a + w; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  };
  sheet(...slope, () => false); sheet(...ring, (x, z) => Math.abs(x) < 101 && z > -307);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

// ---------- 三道宝阶 ----------
export const FLIGHTS = [[STAIRS.z0, REST.z0], [REST.z1, STAIRS.z1]]; // 两段
const INLAY = { gold: ['lapis', 1.2], silver: ['lapis', 1.1], lapis: ['silver', .8] }; // 级面那一线的地色
export function stairs(low) {
  const m = new Relief(), ramp = { 金: ['gold', .96], 银: ['silver', .92], 琉璃: ['lapis', 1.35] }, N = low ? 64 : 120; // 一段的级数：一级高约 19 厘米
  for (const [a, b] of FLIGHTS) {
    const y0 = elevation(0, a), y1 = elevation(0, b), t = (a - b) / N, r = (y0 - y1) / N;
    for (let i = 0; i < N; i++) {
      const z = a - i * t, y = y0 - (i + .5) * r;
      for (const [k, x0, x1] of [[0, -7.35, -3.35], [1, -2.55, 2.55], [2, 3.35, 7.35]]) {
        const [key, tint] = ramp[STAIRS.lanes[k].stone];
        m.ink(key, tint * (i % 2 ? .94 : 1)).quad([x0, y, z], [x1, y, z], [x1, y, z - t], [x0, y, z - t], UP); const riser = [[x1, y - r, z - t], [x0, y - r, z - t], [x0, y, z - t], [x1, y, z - t]], w = Math.round((x1 - x0) / 2.03 * 8) / 8; m.ink(key, tint * .58); if (low) m.quad(...riser); else if (key === 'silver') { const h = y - r * .45; m.quad(riser[0], riser[1], [x0, h, z - t], [x1, h, z - t]).strip([[x1, h, z - t], [x0, h, z - t], riser[2], riser[3]], 'petal', 0, w * 2); } else m.strip(riser, 'petal', 0, w); /* 银道只压上半，金太多会发黄 */ // 级面、级边的镶嵌远处也看得到（近处的在 seastair-carve.js）：唇下一排莲瓣，级面一线嵌宝，正在近处那一排花的下面
        if (!low) { const q = z - t + .29; m.ink(...INLAY[key]).strip([[x0 + .12, y + .006, q + .045], [x1 - .12, y + .006, q + .045], [x1 - .12, y + .006, q - .045], [x0 + .12, y + .006, q - .045]], 'gems', 0, Math.round((x1 - x0) / 1.44 * 8) / 8); }
        if (!low) m.ink('gold', k === 1 ? .6 : .9).quad([x0, y + .008, z - t + .04], [x1, y + .008, z - t + .04], [x1, y + .008, z - t], [x0, y + .008, z - t], UP);
      }
    }
    const len = Math.hypot(a - b, y0 - y1), tilt = (x, y, z) => [x, y, z], cut = 4; // 两道之间、两边的边石：一整条斜面，贴浮雕
    m.thin(() => { for (const s of [-1, 1]) for (let c = 0; c < cut; c++) {
      const za = a + (b - a) * c / cut, zb = a + (b - a) * (c + 1) / cut, ya = y0 + (y1 - y0) * c / cut + .11, yb = y0 + (y1 - y0) * (c + 1) / cut + .11, L = len / cut, P = (x, h, q) => tilt(x, (q ? yb : ya) + h, q ? zb : za);
      m.ink('shell', .85).strip([P(s * 2.95 + .42, 0, 0), P(s * 2.95 + .42, 0, 1), P(s * 2.95 - .42, 0, 1), P(s * 2.95 - .42, 0, 0)], 'scroll', c * L / 8, (c + 1) * L / 8); for (const e of [-1, 1]) m.ink('shell', .6).quad(P(s * 2.95 + e * .42, -.4, 0), P(s * 2.95 + e * .42, -.4, 1), P(s * 2.95 + e * .42, 0, 1), P(s * 2.95 + e * .42, 0, 0));
      m.ink('shell', .85).quad(P(s * 7.32, .06, 0), P(s * 8.2, .06, 0), P(s * 8.2, .06, 1), P(s * 7.32, .06, 1)).quad(P(s * 7.32, -.4, 0), P(s * 7.32, -.4, 1), P(s * 7.32, .06, 1), P(s * 7.32, .06, 0));
      const cheek = (x, h0, h1, band, key, w) => { const q = [P(x, h0, 0), P(x, h0, 1), P(x, h1, 1), P(x, h1, 0)]; m.ink(key).strip(s > 0 ? q : [q[1], q[0], q[3], q[2]], band, 0, Math.round(L / w * 8) / 8); };
      cheek(s * 8.2, -.44, .06, 'gems', 'coral', 8); cheek(s * 8.16, -1.7, -.44, 'wave', 'lapis', 11); cheek(s * 8.24, -4.6, -1.7, 'scroll', 'aqua', 26);
    } });

  }
  // 半路的平台：白玉地，中间一朵大莲花；到这里停下来，整座海城在脚下，抬头是海面
  const y = REST.y, h = REST.half + .7, zc = (REST.z0 + REST.z1) / 2; m.ink('jade', .82).box(-h, y - 5, REST.z1, h, y, REST.z0, false);
  m.ink('coral').course(-h, REST.z1, h, REST.z0, y - .5, y - .08, 'gems', 'sew', .12); m.ink('lapis').course(-h, REST.z1, h, REST.z0, y - 1.9, y - .5, 'dragon', 'sew', .02);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) m.ink('lapis', 1.3).panel([[s * (9.6), y + .014, zc + 3.6 - i * 3.7], [s * 9.6 + 3.4, y + .014, zc + 3.6 - i * 3.7], [s * 9.6 + 3.4, y + .014, zc + .2 - i * 3.7], [s * 9.6, y + .014, zc + .2 - i * 3.7]].map(([a, b, c]) => [a - 1.7, b, c]), i ? FISH : LOTUS);
  for (const [r, key, k, e] of [[3.1, 'gold', 1, .012], [2.94, 'navy', 1.5, .02]]) for (let i = 0; i < 40; i++) { const p = (j) => [Math.cos(j / 20 * PI) * r, y + e, zc + Math.sin(j / 20 * PI) * r]; m.ink(key, k).tri([0, y + e, zc], p(i + 1), p(i), UP); }
  for (const [n, r0, r1, key, e, turn] of [[16, .5, 2.8, 'aqua', .03, 0], [16, .4, 2, 'shell', .04, .5], [8, .1, 1.1, 'gold', .05, 0]]) for (let i = 0; i < n; i++) { const a = (i + turn) / n * PI * 2, w = PI / n * .82, P = (q, f) => [Math.cos(a + f) * q, y + e, zc + Math.sin(a + f) * q]; m.ink(key).quad(P(r0, 0), P((r0 + r1) / 2, w), P(r1, 0), P((r0 + r1) / 2, -w), UP); }
  // 海边石台底下的石座
  m.ink('shell', .8).box(-13.7, -3, STAIRS.z0, 13.7, -.02, 66.4, false); m.ink('coral').course(-13.7, STAIRS.z0, 13.7, 66.4, -.5, -.04, 'gems', 'sew', .06);
  return solidly(m.done(), 8);
}
// 栏楯一间：望柱托宝珠，中间一块浮雕的板。z 由 0 到 -len，drop 是这一间降多少
export function rail(len, drop, band, key, low) {
  const m = new Relief(), y = (z) => drop * z / len, n = low ? 4 : 6; m.lathe(0, 0, [[.17, -.3], [.17, .16, 'gold'], [.12, .98, 'shell'], [.2, 1.04, 'gold'], [.12, 1.16, 'gold']], n); m.ink('pearl', 1, .8).ball(0, 1.29, 0, .155, low ? 5 : 8);
  const P = (x, h, z) => [x, h + y(z), z], a = -.14, b = -len + .14, w = Math.max(.25, Math.round(len / .66 * 96 / 1024 * 8) / 8);
  m.thin(() => { for (const s of [-1, 1]) { const q = [P(s * .045, .12, a), P(s * .045, .12, b), P(s * .045, .78, b), P(s * .045, .78, a)]; m.ink(key).strip(s < 0 ? [q[1], q[0], q[3], q[2]] : q, band, 0, w); m.ink('gold').quad(...(s < 0 ? [P(s * .1, .8, b), P(s * .1, .8, a), P(s * .1, .94, a), P(s * .1, .94, b)] : [P(s * .1, .8, a), P(s * .1, .8, b), P(s * .1, .94, b), P(s * .1, .94, a)])); } });
  m.ink('gold').quad(P(-.1, .94, a), P(.1, .94, a), P(.1, .94, b), P(-.1, .94, b)); if (!low) m.ink('gold', .5).quad(P(.1, .8, a), P(-.1, .8, a), P(-.1, .8, b), P(.1, .8, b)); return solidly(m.done());
}
// 镜头和人之间的东西会打成网点（naga-water.js 的 mat.y）：栏楯加 4，整段一起淡；宝阶加 8，永远不淡
const solidly = (g, k = 4) => { const a = g.attributes.mat; for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) + k); return g; };
// 远的栏楯：一根方柱、一颗珠、一块板；60 米外和近的那种在屏幕上差不到两个像素
export function railFar(len, drop, band, key) {
  const m = new Relief(), a = -.1, b = .1 - len, P = (x, h, z) => [x, h + drop * z / len, z], w = Math.max(.25, Math.round(len / .66 * 96 / 1024 * 8) / 8);
  m.lathe(0, 0, [[.15, -.2], [.13, 1, 'shell'], [.16, 1.16, 'gold']], 4); m.ink('pearl', 1, .8).ball(0, 1.29, 0, .155, 4);
  for (const s of [-1, 1]) { const q = [P(s * .045, .12, a), P(s * .045, .12, b), P(s * .045, .78, b), P(s * .045, .78, a)], g = [P(s * .1, .8, a), P(s * .1, .8, b), P(s * .1, .94, b), P(s * .1, .94, a)]; m.ink(key).strip(s < 0 ? [q[1], q[0], q[3], q[2]] : q, band, 0, w); m.ink('gold').quad(...(s < 0 ? [g[1], g[0], g[3], g[2]] : g)); }
  m.quad(P(-.1, .94, a), P(.1, .94, a), P(.1, .94, b), P(-.1, .94, b)); return solidly(m.done());
}
