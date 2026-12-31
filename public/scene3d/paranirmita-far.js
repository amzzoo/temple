// 静山寺 · 他化自在天的远景（#716）：活动范围外面，一重一重往上的宝殿，东西两边高、北边低，大殿衬在亮的地方。全是真 3D 的低面模型贴烘好的图（backdrop.js，做法见 docs/sutra/vista.md）。
// 经文没有写外面是什么样，重数、远近、高低是设计。西北高空一个极淡的影：魔天宫，「於他化自在天、梵加夷天中間，有摩天宮…宮牆七重」（长阿含经卷十八）；只有墙的轮廓，没有人物。
import { KIT, SIZE } from './paranirmita-vista-data.js';
import { createBackdrop } from './backdrop.js';
import { arch } from './tushita-forms.js';
import { SKY } from './paranirmita-light.js';
import { FAR_FROM } from '../shared/paranirmita.js';
import { rnd, seedAt, span, TAU } from './yama-forms.js';

export const RIM = 262; // 第一重的墙脚；近处的地面铺到这里。比 FAR_FROM 远，走不到也飞不到
if (RIM < FAR_FROM) throw new Error('远景太近');
// 每一重：墙的半径、墙脚的高、放大几倍、墙上建筑的半径、从正北量起 from 到 to 度才有（东西对称）
export const RINGS = [{ r: RIM, y: 19.6, s: 1, at: 300, from: 0, to: 180 }, { r: 350, y: 42.4, s: 1.5, at: 396, from: 0, to: 180 }, { r: 470, y: 76, s: 2.4, at: 545, from: 34, to: 152 }, { r: 690, y: 131, s: 3.4, at: 800, from: 50, to: 138 }];
const TINTS = [[1, 1, 1], [.95, .93, .97], [1, .97, .93], [.92, .95, 1]], COOL = [[.88, .95, 1], [.70, .85, 1], [.60, .78, 1], [.54, .73, 1]], tone = (i, j) => TINTS[i % 4].map((v, k) => v * COOL[j][k]), dir = (deg) => [Math.sin(deg * Math.PI / 180), -Math.cos(deg * Math.PI / 180)], face = (deg) => -deg * Math.PI / 180; // 从正北、向东为正；正面朝里

// put 加上马蹄形的拱：正面照拱的轮廓剪出来，后面一道筒拱
function put(b, name, x, y, z, o) {
  b.put(name, x, y, z, o); const k = KIT[name], lod = o.lod ? 3 : 5;
  for (const [kind, half, y0, y1, top, front, back, cx] of k.parts) { if (kind !== 'gable') continue; const P = arch(half, y0, y1, top, lod, .42).map(([u, v]) => [u + cx, v]), N = P.length - 1, m = (q, s = 1) => b.map(k, cx + (q[0] - cx) * s, q[1] - (1 - s) * 2);
    for (let i = 0; i < N / 2; i++) { const q = [P[i], P[N - i], P[N - i - 1], P[i + 1]]; b.quad(q.map(([u, v]) => [u, v, front]), q.map((p) => m(p))); }
    for (let i = 0; i < N; i++) { const p = P[i], q = P[i + 1], u = m(p, .97), v = m(q, .97); b.quad([[p[0], p[1], front], [q[0], q[1], front], [q[0], q[1], -back], [p[0], p[1], -back]], [u, v, v, u], .8 + .16 * (i + .5) / N); } }
}
// 宝壁山峰：「寶壁山峯皆在中現」（正法念处经卷四十六）。经文只说有，山形、七座、放在哪里是设计。[从正北向东几度, 多远, 山脚的高, 放大几倍, 哪一种, 左右翻]
export const PEAKS = [[-30.5, 1750, 60, 3.7, 1, 0], [-20.5, 1500, 50, 2.9, 0, 1], [-14.5, 1980, 90, 3.2, 1, 1], [15, 1900, 80, 3, 0, 0], [21, 1560, 50, 3.2, 1, 0], [31.5, 1800, 60, 4, 0, 1], [171, 1500, 60, 3.8, 1, 0]];
function peak(b, deg, r, y, s, n, flip) { // 一张微微鼓出来的山面：两边、上面往后退，宝壁那一块是平的
  const name = 'peak' + n, k = KIT[name], [[, x0, x1, top]] = k.parts, [cx, cz] = dir(deg); b.put(name, cx * r, y, cz * r, { s, ry: face(deg) });
  const xs = [-k.hw, (x0 - k.hw) / 2, x0, x1, (x1 + k.hw) / 2, k.hw], zs = [0, top, k.z1], out = (x, z) => -(Math.max(0, x0 - x, x - x1) * .55 + Math.max(0, z - top) * .5), at = (x, z) => [flip ? -x : x, z, out(x, z)];
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) { const q = [[xs[i - 1], zs[j - 1]], [xs[i], zs[j - 1]], [xs[i], zs[j]], [xs[i - 1], zs[j]]]; if (flip) q.reverse(); b.quad(q.map(([x, z]) => at(x, z)), q.map(([x, z]) => b.map(k, x, z))); }
}
export function layout(b, low) {
  seedAt(5); b.sun = [-.44, .65]; const lawn = KIT.lawn, uv = [b.map(lawn, -20, 0), b.map(lawn, 20, 0), b.map(lawn, 20, 40), b.map(lawn, -20, 40)];
  RINGS.forEach(({ r, y, s, at, from, to }, j) => {
    const whole = to - from === 180, w = 30 * s, arc = (whole ? 360 : to - from) * Math.PI / 180, n = Math.round(arc * r / w), top = y + 23.2 * s, next = RINGS[j + 1]?.r ?? r + 260, step = arc / n * 180 / Math.PI, k = 2 * r * Math.tan(step * Math.PI / 360) / w;
    for (const side of whole ? [1] : [1, -1]) for (let i = 0; i < n; i++) {
      const deg = side * (whole ? i * step : from + (i + .5) * step), [cx, cz] = dir(deg); b.put('arcade', cx * r, y, cz * r, { s: s * k, sy: s, ry: face(deg), tint: tone(j ? i * 3 + j : 0, j), lod: 0 });
      const [ax, az] = dir(deg - step / 2), [bx, bz] = dir(deg + step / 2), a = r + 9 * s, c = (whole || j < 2 ? next : next) + 4, e = top - .3; b.at = [0, 0, 0, 1, 1, 0, 1]; b.tint = [.8, .88, .92]; b.quad([[ax * a, e, az * a], [bx * a, e, bz * a], [bx * c, e, bz * c], [ax * c, e, az * c]], uv); // 台上的花地
    }
    // 台上的宝殿：正北矮、东西高；正南（到达处背后）中等
    const m = [22, 20, 7, 4][j]; for (const side of whole ? [1] : [1, -1]) for (let i = 0; i < m; i++) {
      const deg = side * (whole ? (i + .5) * 360 / m : from + (i + .5) * (to - from) / m), az = Math.abs(((deg + 540) % 360) - 180), high = Math.min(1, Math.max(0, (az - 14) / 46)), [cx, cz] = dir(deg), kinds = [['chapel', 'palace', 'stupa', 'palace', 'chapel', 'tower'], ['palace', 'tower', 'palace', 'stupa', 'palace', 'tower'], ['palace', 'tower', 'palace', 'tower'], ['tower', 'palace', 'tower', 'palace']][j], north = az < 24 && j === 1, name = high < .4 ? ['chapel', 'stupa'][i % 2] : kinds[i % kinds.length];
      if (north) continue; const size = s * (j || az > 30 ? 1 : .74) * ({ chapel: 1.35, stupa: 1.05, palace: .92, tower: .9 }[name]) * (.8 + .3 * high) * (.94 + .12 * rnd()), R = at + span(-6, 6) * s; put(b, name, cx * R, top - .4, cz * R, { s: size, ry: face(deg), tint: tone(i + j, j), lod: j > 1 || low ? 1 : 0 });
      if (j < 2) for (const e of low ? [-1] : [-1, 1]) { const [tx, tz] = dir(deg + e * 360 / m * .47), t = s * span(1.7, 2.5), q = r + span(18, 30) * s; b.put(i % 2 ? 'tree0' : 'tree1', tx * q, top - .4, tz * q, { s: t, ry: face(deg), tint: [.88, .95, .96] }); }
    }
  });
  // 正北很远的地方，浮在光和云里的几座
  for (const [deg, r, y, s, name] of [[-24, 1150, 60, 2.6, 'palace'], [23, 1080, 55, 2.4, 'stupa'], [30, 1500, 150, 3.4, 'tower'], [-31, 1550, 170, 3.6, 'tower']]) { const [cx, cz] = dir(deg); put(b, name, cx * r, y, cz * r, { s, ry: face(deg), lod: 1, tint: [.62, .8, 1] }); }
  for (const p of PEAKS) peak(b, ...p);
  { const [cx, cz] = dir(-34), r = 3400; b.put('mara', cx * r, 1560, cz * r, { s: 9.5, ry: face(-34) }); } // 魔天宫：抬头才看得见
}
export function puffs(low) {
  seedAt(9); const out = [], add = (deg, r, y, w, k, warm = .8) => { const [x, z] = dir(deg); out.push([x * r, y, z * r, w, k, warm]); };
  for (let i = 0; i < (low ? 9 : 16); i++) add(-44 + i * 88 / (low ? 8 : 15) + span(-2, 2), span(620, 980), span(40, 78), span(260, 420), i % 4, .95); // 正北：托着远处宝殿的云
  for (const s of [-1, 1]) for (let i = 0; i < (low ? 4 : 8); i++) add(s * (36 + i * (low ? 30 : 15)), [600, 880, 1050][i % 3], [120, 170, 230][i % 3] + span(-14, 14), span(260, 420), (i + 1) % 4, .7);
  for (let i = 0; i < 4; i++) add(-34 + (i - 1.5) * 5, 3100, 1350 + (i % 2) * 40, 620, i, .3); return out; // 魔天宫底下
}
export const createFar = ({ low, renderer, signal, load }) => createBackdrop({ kit: KIT, size: SIZE, atlas: `/textures/paranirmita-vista${low ? '-half' : ''}.webp`, clouds: `/textures/traya-vista-clouds${low ? '-half' : ''}.webp`, layout, puffs: puffs(low), sky: SKY, aura: [0, .12, -1], air: { reach: 1250, mist: .8, base: 44, height: 90 }, low, renderer, signal, ...(load && { load }) });
