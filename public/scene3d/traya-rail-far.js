// 静山寺 · 忉利天行树外圈的栏楯、罗网：一格一格排在哪里，和远看的粗的一格（#783）。场景一进来就用；走近时最近的几格换成 traya-rail-hero.js 的细的，长短、高低一样。
// 经：「周匝圍繞」「七重欄楯、七重羅網、七重行樹」（长阿含经卷二十忉利天品）。立在行树的台边上（台高半米），不出行树那一块不能走的地方；罗网在人头顶以上、树叶以下。摆法是设计。
import { ROWS } from '../shared/trayastrimsa.js';
import { C, K, Mould, SEVEN, rgb } from './traya-mould.js';

export const BASE = .5, OUT = 1.21, END = .29; // 台面多高；栏楯的中线离树多远；两头离那一块的边多远
// 横的栏是哪一种宝，次序同 traya-rail-hero.js 的 PAIRS；后面三个数是红绿蓝各乘多少，和走近时换上的对上（scripts/shots/hero-tone.mjs 七种各量一次）。
// 细的一格金少、宝多，平均色对不满；再多乘，粗的宝色就不干净了，所以最多加减四成左右
export const RAIL_TINT = [[C.gold, .77, 1.29, 1.5], [C.silver, .78, 1.23, 1.4], [C.crystal, .7, .6, .55], [C.lapis, 1.37, 1.37, 1.01], [C.ruby, .77, 1.37, 1.1], [C.agate, .84, 1.05, 1.37], [C.shell, .7, .68, .55]].map(([hex, ...k]) => rgb(hex).map((v, j) => v * k[j]));
export const RAIL_GOLD = (low) => (low ? [.88, .96, 1] : [.98, 1.1, 1.1]); // 整格再乘（手机换上的是中档，暗一点）
// 每一块行树一圈：[{ x, y, z, turn, len, pair }]，正面朝外；每一格带自己开头的那根柱，一圈接起来刚好
export function railRows(rows = ROWS, long = 4) {
  return rows.flatMap(([X, Z, hx, hz], j) => {
    const a = hx > hz ? hx - END : OUT, b = hx > hz ? OUT : hz - END, turn = [[-a, b], [a, b], [a, -b], [-a, -b]], out = [];
    turn.forEach(([x0, z0], k) => { const [x1, z1] = turn[(k + 1) % 4], dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), n = Math.max(1, Math.round(l / long)); for (let i = 0; i < n; i++) out.push({ x: X + x0 + dx * (i + .5) / n, y: BASE, z: Z + z0 + dz * (i + .5) / n, turn: Math.atan2(-dz, dx), len: l / n, pair: (out.length + j) % 7 }); });
    return out;
  });
}
// 粗的一格，长 4 米：镂空的栏一片、压顶、一根柱、网是几条斜的索，底下挂铃
export function railFar() {
  const m = new Mould(1), H = 2, w = .02, top = (u) => 3.3 - .2 * (1 - (2 * u - 1) ** 2), foot = (u) => 2.98 - .36 * (1 - (2 * u - 1) ** 2), at = (u, v) => [-H + u * 2 * H, top(u) + (foot(u) - top(u)) * v, .12 * Math.sin(Math.PI * u)];
  const cord = (p, q, r, hex) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, a = -(q[1] - p[1]) / l * r, b = (q[0] - p[0]) / l * r; m.quad([p[0] - a, p[1] - b, p[2]], [q[0] - a, q[1] - b, q[2]], [q[0] + a, q[1] + b, q[2]], [p[0] + a, p[1] + b, p[2]], hex); };
  m.box(-H, 0, -.17, H, .2, .17, C.gold); m.box(-H, .92, -.1, H, 1.08, .1, C.gold); m.box(-H - .23, 0, -.23, -H + .23, .28, .23, C.gold); // 细的一格也是这样：线脚是金，柱身和栏心才是那一种宝
  m.dyed(() => { m.pane(0, .2, 0, H * 2, .74, 0xffffff, K.rail); m.box(-H - .075, .28, -.075, -H + .075, 3.1, .075, 0xffffff, { bottom: false }); }); m.box(-H - .13, 3.1, -.13, -H + .13, 3.3, .13, C.gold);
  for (let i = 0; i < 6; i++) { const u = i / 6, q = (i + 1) / 6; cord(at(u, 0), at(q, 0), w * 1.5, C.gold); cord(at(u, 1), at(q, 1), w, C.gold); cord(at(u, 0), at(q, 1), w * .7, C.gold); cord(at(u, 1), at(q, 0), w * .7, C.gold); }
  m.bud(-H, 3.3, 0, .11, C.crystal); for (let i = 0; i < 7; i++) { const [x, y, z] = at((i + .5) / 7, 1), r = .075; m.tri([x - r, y - .22, z], [x + r, y - .22, z], [x, y, z], rgb(SEVEN[1])); }
  return m.done();
}
