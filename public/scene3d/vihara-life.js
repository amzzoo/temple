// 静山寺 · 那烂陀寺院里的日常：井、晾着的衣、水瓶、门口的革屣（#788）。只算几何，座标同 vihara-form.js 的一座院；井、晾衣绳的占地在 shared/world.js 的 yardWell*、yardLine*；鞋、水瓶不挡路。
// 依据：寄归传卷二「知事苾芻，晨旦井邊觀水」「其無池處就井洗身……別著乾者然後歸房」，卷一「安置淨瓶」「觸瓶并革屣袋」。都说的是印度的寺，没有指明是那烂陀的院子里；形制、位置、多少都是设计。
import { KIND as K, TINT as C, V, face, pick } from './vihara-form.js';

export const WELL = [12.6, -9.6], BAR = 1.6; // 井在院子的一角；横竿多高（和 bhikkhu-acts.js 的 WELLSIDE.y 一样）
const CLOTH = [[.36, .150, .060], [.42, .215, .075], [.30, .115, .062], [.47, .270, .105]];
// 一幅布：u 从 a 到 b，从 top 垂到 low；wave 是起伏。两面都看得到
function cloth(m, at, a, b, top, low, seed, col) {
  const n = 7, dep = (i) => .035 * Math.sin(i * 2.1 + seed) + .02 * Math.sin(i * 4.3 + seed * 2), y = (i) => low + .05 * Math.sin(i * 1.3 + seed), u = (i) => a + (b - a) * i / n;
  for (let i = 0; i < n; i++) { const p = at(u(i), top, 0), q = at(u(i + 1), top, 0), r = at(u(i + 1), y(i + 1), dep(i + 1)), s = at(u(i), y(i), dep(i)), o = at(0, 0, 0), d = (dep(i + 1) - dep(i)) / (u(1) - u(0)), e = at(-d, 0, 1), nrm = [e[0] - o[0], .12, e[2] - o[2]], k = 1 / Math.hypot(...nrm), N = nrm.map((v) => v * k); m.quad(p, q, r, s, N, col, K.cloth); m.quad(p, q, r, s, N.map((v) => -v), col, K.cloth); }
}
const jar = (m, x, z, s = 1, col = C.clay) => m.lathe(x, z, [[.001, .02], [.09, .02], [.17, .12], [.19, .22], [.15, .33], [.07, .39], [.055, .45], [.09, .49], [.07, .485], [.001, .44]].map(([r, y]) => [r * s, .02 + (y - .02) * s]), 10, col, K.stone);

export function life(m, wells = true) {
  const { G, W, L, half, F, bays } = V, [wx, wz] = WELL;
  if (wells) {
    m.lathe(wx, wz, [[1.55, .02], [1.52, .07], [.9, .075]], 18, C.stone, K.stone);
    m.lathe(wx, wz, [[.84, .07], [.82, .5], [.88, .52], [.88, .62], [.62, .62], [.6, .56]], 16, C.brick, K.brick); // 井栏
    m.lathe(wx, wz, [[.6, .3], [.001, .3]], 16, C.dark, K.dark); // 井口里：暗的水面
    for (const s of [-1, 1]) m.box(wx - .06, .07, wz + s * .98 - .06, wx + .06, BAR + .1, wz + s * .98 + .06, C.wood, K.wood, 'y');
    m.box(wx - .045, BAR - .06, wz - 1.15, wx + .045, BAR + .03, wz + 1.15, C.wood, K.wood);
    jar(m, wx - .5, wz + 1.75, 1.25); jar(m, wx + .1, wz + 1.95, 1); jar(m, wx + .62, wz + 1.6, 1.1);
  }
  // 晾衣：院门北边的角上，两根木柱一根绳
  { const x0 = 3.0, x1 = 7.6, z = -9.6, y = 1.95; for (const x of [x0, x1]) m.box(x - .05, .02, z - .05, x + .05, y + .08, z + .05, C.wood, K.wood, 'y'); m.box(x0, y - .012, z - .012, x1, y + .012, z + .012, C.pave, K.wood, 'xX');
    const at = (u, h, d) => [u, h, z + d]; [[3.25, 4.55, .62], [4.75, 5.8, .95], [6.0, 7.35, .58]].forEach(([a, b, low], i) => cloth(m, at, a, b, y + .015, low, i * 1.9 + 1, CLOTH[i])); }
  // 楼上矮墙上搭着的衣；各间门口的革屣、水瓶
  for (const [i, [ox, oz, nx, nz, hu]] of [[L / 2, -half, 0, 1, L / 2 - W], [L / 2, half, 0, -1, L / 2 - W], [L, 0, -1, 0, half - W]].entries()) {
    const f = face(m, ox, oz, nx, nz), bay = hu * 2 / bays;
    for (const s of [1, 2]) for (let j = 0; j < 9; j++) { const q = pick(i * 40 + s * 11 + j, 5); if (q > .30) continue; const u = -hu + 2.6 + j * (hu * 2 - 5.2) / 8, w = .42 + q, top = F[s] + .84, at = (a, y, d) => f.at(a, y, G + .055 + d * .5); cloth(m, at, u - w / 2, u + w / 2, top, top - .62 - q, j + s, CLOTH[(i + j + s) % 4]); f.box(u - w / 2, top - .02, G - .24, u + w / 2, top + .012, G + .06, CLOTH[(i + j + s) % 4], K.cloth, 'dy'); }
    for (let j = 0; j < bays; j++) { const u = -hu + bay * (j + .5), q = pick(i * 17 + j, 9); if (i === 2 && Math.abs(u) < V.door / 2 + .5) continue; const e = Math.min(.66, bay / 2 - .06);
      if (q < .5) for (const s of [0, 1]) { const a = u + e - .16 + s * .13, d = W + .22 + s * .04; f.box(a - .045, .021, d, a + .045, .04, d + .25, C.wood, K.cloth, 'y'); f.box(a - .05, .04, d + .13, a + .05, .066, d + .16, C.deep, K.cloth, 'y'); }
      else if (q > .72) { const [x, , z] = f.at(u - e, 0, W + .2); jar(m, x, z, .8, q > .86 ? C.brass : C.clay); } }
  }
}
// 讲席：原来的讲坛照旧（占地、高低不变），外面罩布，加坐褥和靠背；背后垂一幅幔。寄归传卷四「師子座在上座頭，量處度宜亦不高大」，样子是设计
export function throne(m, D) {
  const x = D - .4 - 1.2, r = 1.2, top = .7, C2 = CLOTH; const side = (ox, oz, nx, nz) => { const f = face(m, ox, oz, nx, nz); cloth(m, (u, y, d) => f.at(u, y, .03 + d * .4), -r - .03, r + .03, top + .02, .1, 2, C2[2]); f.box(-r - .05, top - .09, .02, r + .05, top + .02, .07, C.gilt, K.cloth, 'd'); };
  side(x - r, 0, -1, 0); side(x, -r, 0, -1); side(x, r, 0, 1);
  m.box(x - r - .03, top + .001, -r - .03, x + r, top + .012, r + .03, C2[2], K.cloth, 'y'); m.box(x - .75, top + .01, -.8, x + .62, top + .035, .8, C2[3], K.cloth, 'y');
  m.box(x + .78, top, -.95, x + .92, top + 1.25, .95, C.wood, K.wood, 'y'); m.box(x + .74, top + .1, -.8, x + .78, top + 1.1, .8, C2[1], K.cloth, 'X'); m.box(x + .72, top + 1.25, -1.05, x + .98, top + 1.36, 1.05, C.gilt, K.wood);
  const f = face(m, D, 0, -1, 0); for (const [a, b, c] of [[-2.5, -.8, 0], [-.8, .8, 1], [.8, 2.5, 0]]) cloth(m, (u, y, d) => f.at(u, y, V.W + .03 + d * .5), a, b, 3.32, .5, a, C2[c]); f.box(-2.62, 3.3, V.W, 2.62, 3.38, V.W + .14, C.wood, K.wood, 'd');
}
