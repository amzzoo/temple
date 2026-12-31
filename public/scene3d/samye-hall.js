// 静山寺 · 桑耶寺的乌孜大殿：三层收分的石墙、边玛檐、黑窗套、画着花的柱廊；底层能走进去：转经廊、经堂、佛堂（座空着）。
// 尺寸只从 shared/samye.js 读；依据和哪些是设计见 docs/sutra/places/samye.md。
import { UTSE, PORCH_POSTS, POSTS, SEAT, SKYLIGHT } from '../shared/samye.js';
import { PI, Yard, outline, rect } from './samye-kit.js';

const U = UTSE, FLOOR = U.floor, CEIL = 6, ROOF = 7, IN = U.hw - U.t, CORE = U.core, ROOM = U.core - U.wall; // 天花、第一层屋顶、廊的外边、廊的里边、经堂的墙
export const MID = -2.75; // 上面两层往西退：前面是经堂顶上的平台
export const REACH = { FLOOR, CEIL, ROOF, IN, CORE, ROOM };
export const LAMPS = [[15.12, -6], [15.12, 6], [0, 15.12], [-9, 15.12], [9, 15.12], [0, -15.12], [-9, -15.12], [9, -15.12], [-15.12, -8], [-15.12, 0], [-15.12, 8], [-5.12, -2.2], [-5.12, 2.2]].map(([x, z]) => ({ x, z, y: FLOOR + (Math.abs(x) < 6 && Math.abs(z) < 3 ? .8 : 1.25) })); // 油灯
const FACES = [[PI / 2, 'east'], [0, 'south'], [-PI / 2, 'west'], [PI, 'north']];

// 一处门：朝 +z；w 门洞宽、h 高；一层层的门框，外面一圈黑色梯形；closed 关着的门扇
Yard.prototype.doorway = function (w, h, { y = 0, closed = false, out = .34, rich = true } = {}) {
  const half = w / 2, L = this.lime, W = this.wood, P = this.paint, step = rich ? 3 : 1, b = .2 * step + .5; L.ink('black', 1.25);
  for (const s of [-1, 1]) {
    const q = [[s * half, y, .05], [s * (half + b + .22), y, .05], [s * (half + b), y + h + b * .7, .05], [s * half, y + h + b * .7, .05]];
    L.face(q, [0, 0, 1]); L.face([q[1], q[2], [q[2][0], q[2][1], -.25], [q[1][0], q[1][1], -.25]], [s, 0, 0]);
  }
  L.face([[-half - b, y + h, .05], [half + b, y + h, .05], [half + b, y + h + b * .7, .05], [-half - b, y + h + b * .7, .05]], [0, 0, 1]);
  for (let i = 0; i < step; i++) { // 一层比一层宽、一层比一层出来：莲瓣、叠函、宝珠
    const a = half + i * .2, d = out - (step - 1 - i) * .1, row = [0, 1, 3][i], top = y + h + i * .2, tone = ['deepRed', 'boxRed', 'deepRed'][i], k = (top - y) / .8;
    for (const s of [-1, 1]) { const x0 = Math.min(s * a, s * (a + .2)), x1 = x0 + .2; W.ink(tone).box(x0, y, -.2, x1, top + .2, d, .01); P.ink(0xffffff).face([[x0 + .015, y + .3, d + .006], [x1 - .015, y + .3, d + .006], [x1 - .015, top, d + .006], [x0 + .015, top, d + .006]], [0, 0, 1], { uv: [[0, row / 4 + .01], [0, row / 4 + .24], [k, row / 4 + .24], [k, row / 4 + .01]] }); }
    W.ink(tone).box(-a - .2, top, -.2, a + .2, top + .2, d, .01, true); P.ink(0xffffff).face([[-a, top + .02, d + .006], [a, top + .02, d + .006], [a, top + .18, d + .006], [-a, top + .18, d + .006]], [0, 0, 1], { uv: [[0, row / 4 + .01], [a * 2.5, row / 4 + .01], [a * 2.5, row / 4 + .24], [0, row / 4 + .24]] });
  }
  const e = y + h + step * .2 + .02, a = half + step * .2 + .12, n = Math.max(6, Math.round(a * 2 / (this.low ? .5 : .3)));
  for (let r = 0; r < 2; r++) for (let i = 0; i <= n; i++) { const x = -a + 2 * a * i / n; W.ink(r ? 'green' : 'white', .95).stick(x - .06, e + r * .2, -.1, x + .06, e + .14 + r * .2, out + .12 + r * .16); }
  W.ink('deepRed').box(-a - .14, e + .15, -.1, a + .14, e + .2, out + .2, 0, true).box(-a - .2, e + .36, -.1, a + .2, e + .42, out + .42, 0, true);
  this.stone.ink('slate').box(-a - .32, e + .42, -.1, a + .32, e + .5, out + .6, .02, true); this.earth.ink('mud').box(-a - .2, e + .5, -.1, a + .2, e + .62, out + .42, .05); // 门上两排椽头、石板小檐
  this.stone.ink('paleStone').box(-half - .1, y - .02, -.3, half + .1, y + .05, out + .25, .015); // 门槛
  if (closed) for (const s of [-1, 1]) this.leaf(s * half / 2, y + .05, -.04, half - .02, h - .06, 0, s);
  return this;
};
// 一扇门：木板、铁叶、门环；中心在 x、z，朝 +z（ry 转）
Yard.prototype.leaf = function (x, y, z, w, h, ry = 0, s = 1) {
  return this.at(x, y, z, ry, () => {
    const W = this.wood, M = this.metal, low = this.low; W.ink('boxRed', .85).box(-w / 2, 0, -.05, w / 2, h, .05, .01, true);
    if (!low) for (let i = 1; i < 5; i++) for (const d of [-1, 1]) { const u = -w / 2 + w * i / 5; W.ink('dark').face([[u - .008, .03, d * .052], [u + .008, .03, d * .052], [u + .008, h - .03, d * .052], [u - .008, h - .03, d * .052]], [0, 0, d]); }
    for (const t of [.12, .5, .86]) {
      M.ink('ink', 1.4).box(-w / 2 + .01, h * t, -.062, w / 2 - .01, h * t + .11, .062, 0, true);
      if (!low) for (let i = 0; i < 6; i++) for (const d of [-1, 1]) { const u = -w / 2 + w * (i + .5) / 6; M.ink('copper', 1.15).face([[u - .022, h * t + .055, d * .066], [u, h * t + .03, d * .066], [u + .022, h * t + .055, d * .066], [u, h * t + .08, d * .066]], [0, 0, d]); }
    }
    const k = -s * (w / 2 - .16), n = low ? 6 : 10, top = h * .44 + 1e-3; M.ink('copper').tube(Array.from({ length: n }, (_, i) => { const t = i / (n - 1) * PI * 2; return [k + Math.sin(t) * .1, top + Math.cos(t) * .1, .085]; }), Array(n).fill(.015), 4).box(k - .04, top + .06, .05, k + .04, top + .14, .1, .01, true);
  });
};

// 一面直的墙：ax 1 是朝南北的（z = at），0 是朝东西的（x = at）；上下压暗
const pane = (f, ax, at, a, b, y0, y1, dir) => {
  const P = (v, y) => (ax ? [v, y, at] : [at, y, v]), rows = [[y0, .62], [y0 + .5, .92], [(y0 + y1) / 2, 1], [y1 - .7, .85], [y1, .45]].filter(([y], i, l) => i === 0 || i === l.length - 1 || y > y0 + .2 && y < y1 - .2);
  for (let i = 1; i < rows.length; i++) { const [p, s] = rows[i - 1], [q, t] = rows[i]; f.face([P(a, p), P(b, p), P(b, q), P(a, q)], ax ? [0, 0, dir] : [dir, 0, 0], { uv: [[a, p], [b, p], [b, q], [a, q]], sh: [s, s, t, t] }); }
};

// 底层：外墙、廊、经堂、佛堂、天花
Yard.prototype.ground = function () {
  const L = this.lime, S = this.stone, W = this.wood, d = U.door, H = U.hw, dh = 4.35, low = this.low, k = SKYLIGHT;
  const ring = outline([[-H, -H], [H, -H], [H, -d], [H, d], [H, H], [-H, H]], .35), a = ring.findIndex((p) => p[0] > H - .01 && Math.abs(p[1] + d) < .01), b = a + 1, last = ring.length - 1;
  S.ink('stone'); this.skirt(S, outline(rect(H + .8, H + .8), .3), [[0, 0, .6], [.05, .3, .9], [.08, .82, 1], [-.02, .84, 1], [0, .96, 1.05], [.12, FLOOR, 1.05], [.9, FLOOR, .7]]);
  for (const part of [{ from: 0, to: a }, { from: b, to: last }]) this.wall(ring, FLOOR, 6.1, .42, 'lime', part);
  L.ink('lime'); this.skirt(L, ring, [[.27, dh, .8], [.38, 5.6, 1], [.42, 6.1, .7]], { from: a, to: b }); this.eave(ring, .42, 6.1, 1.5, { lid: false, roofAt: ROOF - 6.1 });
  // 廊的外墙（朝里的一面）、大门洞两边
  L.ink('cream'); for (const s of [-1, 1]) { pane(L, 1, s * IN, -IN, IN, FLOOR, CEIL, -s); pane(L, 0, IN, s * d, s * IN, FLOOR, CEIL, -1); pane(L, 1, s * d, IN, H - .02, FLOOR, dh, -s); }
  pane(L, 0, -IN, -IN, IN, FLOOR, CEIL, 1); pane(L, 0, IN, -d, d, dh, CEIL, -1); L.ink('cream', .5).face([[IN, dh, -d], [H - .2, dh, -d], [H - .2, dh, d], [IN, dh, d]], [0, -1, 0]);
  // 里面那一圈墙：外面、里面、门洞；经堂和佛堂中间的墙
  L.ink('cream'); for (const s of [-1, 1]) {
    pane(L, 1, s * CORE, -CORE, CORE, FLOOR, CEIL, s); pane(L, 1, s * ROOM, -ROOM, ROOM, FLOOR, CEIL, -s); pane(L, 0, CORE, s * d, s * CORE, FLOOR, CEIL, 1); pane(L, 0, ROOM, s * d, s * ROOM, FLOOR, CEIL, -1); pane(L, 1, s * d, ROOM, CORE, FLOOR, 4.2, -s);
    pane(L, 0, 1, s * U.bay, s * ROOM, FLOOR, CEIL, 1); pane(L, 0, 0, s * U.bay, s * ROOM, FLOOR, CEIL, -1); pane(L, 1, s * U.bay, 0, 1, FLOOR, 4.7, -s);
  }
  pane(L, 0, -CORE, -CORE, CORE, FLOOR, CEIL, -1); pane(L, 0, -ROOM, -ROOM, ROOM, FLOOR, CEIL, 1); for (const [x, y, w, m] of [[CORE, 4.2, d, 1], [ROOM, 4.2, d, -1], [1, 4.7, U.bay, 1], [0, 4.7, U.bay, -1]]) pane(L, 0, x, -w, w, y, CEIL, m);
  L.ink('cream', .5).face([[ROOM, 4.2, -d], [CORE, 4.2, -d], [CORE, 4.2, d], [ROOM, 4.2, d]], [0, -1, 0]).face([[0, 4.7, -U.bay], [1, 4.7, -U.bay], [1, 4.7, U.bay], [0, 4.7, U.bay]], [0, -1, 0]);
  S.ink('paleStone', .95).face([[-H, FLOOR, -H], [H, FLOOR, -H], [H, FLOOR, H], [-H, FLOOR, H]], [0, 1, 0]);
  // 天花：木板、椽、梁
  const boards = (x0, x1, z0, z1) => W.ink('oldWood', .8).face([[x0, CEIL, z0], [x1, CEIL, z0], [x1, CEIL, z1], [x0, CEIL, z1]], [0, -1, 0]);
  for (const r of [[-IN, IN, -IN, -CORE], [-IN, IN, CORE, IN], [-IN, -CORE, -CORE, CORE], [CORE, IN, -CORE, CORE], [-ROOM, 0, -ROOM, ROOM], [1, k.x0, -ROOM, ROOM], [k.x1, ROOM, -ROOM, ROOM], [k.x0, k.x1, -ROOM, -k.half], [k.x0, k.x1, k.half, ROOM]]) boards(...r);
  const gap = low ? 1.7 : .95, joist = (x0, x1, z0, z1) => W.ink('wood', .9 + .15 * Math.sin(x0 * 9 + z0 * 7)).box(x0, CEIL - .2, z0, x1, CEIL, z1, 0, true);
  for (let v = -CORE; v <= CORE; v += gap) for (const s of [-1, 1]) { const p = Math.min(s * CORE, s * IN), q = Math.max(s * CORE, s * IN); joist(v - .08, v + .08, p, q); joist(p, q, v - .08, v + .08); }
  for (let v = -ROOM + .4; v < ROOM; v += gap) { if (Math.abs(v) > k.half + .1) joist(1, ROOM, v - .07, v + .07); else { joist(1, k.x0, v - .07, v + .07); joist(k.x1, ROOM, v - .07, v + .07); } joist(-ROOM, 0, v - .07, v + .07); }
  for (const x of [3.4, 7.9]) this.beam(x, -ROOM, x, ROOM, 5.35, .45, .17, 2); for (const p of POSTS) this.post(p.x, p.z, FLOOR, 5.35, .23);
  for (const s of [-1, 1]) { this.beam(1, s * (ROOM - .03), ROOM, s * (ROOM - .03), 5.35, .4, .05, 0); this.beam(-CORE, s * (CORE + .03), CORE, s * (CORE + .03), 5.35, .36, .05, 0); this.beam(-IN, s * (IN - .03), IN, s * (IN - .03), 5.35, .36, .05, 0); this.beam(s * (IN - .03), -IN, s * (IN - .03), IN, 5.35, .36, .05, 0); this.beam(s * (CORE + .03), -CORE, s * (CORE + .03), CORE, 5.35, .36, .05, 0); }
  // 屋顶的平台、天窗：高起的边、木格
  const e = .012; // 屋面的土缩进墙面后头一点，天窗四周才不闪
  for (const [x0, x1, z0, z1] of [[-H + .9, k.x0 - e, -H + .9, H - .9], [k.x1 + e, H - .9, -H + .9, H - .9], [k.x0 - e, k.x1 + e, -H + .9, -k.half - e], [k.x0 - e, k.x1 + e, k.half + e, H - .9]]) this.earth.ink('mud', 1.02).box(x0, 6.3, z0, x1, ROOF, z1, 0, true);
  const lip = ROOF + .7; L.ink('cream', 1.05); pane(L, 0, k.x0, -k.half, k.half, CEIL - .05, lip, 1); pane(L, 0, k.x1, -k.half, k.half, CEIL - .05, ROOF, -1); for (const s of [-1, 1]) pane(L, 1, s * k.half, k.x0, k.x1, CEIL - .05, ROOF, -s); // 屋面以上的三边由下面的矮墙接着
  L.ink('lime').box(k.x0, ROOF, -k.half - .3, k.x1 + .3, lip, -k.half, .02).box(k.x0, ROOF, k.half, k.x1 + .3, lip, k.half + .3, .02).box(k.x1, ROOF, -k.half - .3, k.x1 + .3, lip, k.half + .3, .02);
  S.ink('slate').box(k.x1, lip, -k.half - .4, k.x1 + .42, lip + .08, k.half + .4, .01, true); for (const s of [-1, 1]) S.box(k.x0, lip, s > 0 ? k.half : -k.half - .42, k.x1, lip + .08, s > 0 ? k.half + .42 : -k.half, .01, true);
  for (let i = 1; i < 7; i++) W.ink('wood').box(k.x0, lip - .15, -k.half + i - .05, k.x1, lip - .02, -k.half + i + .05, 0, true); W.box((k.x0 + k.x1) / 2 - .06, lip - .25, -k.half, (k.x0 + k.x1) / 2 + .06, lip - .14, k.half, 0, true);
  // 佛堂：石台，上面一个空着的素面圆座
  this.at(SEAT.x, FLOOR, 0, PI / 2, () => { const { hw: q, hd: r } = SEAT; S.ink('paleStone').box(-r + .1, 0, -q + .1, r - .1, .28, q - .1, .04).box(-r + .3, .28, -q + .3, r - .3, .95, q - .3, .02).box(-r + .12, .95, -q + .12, r - .12, 1.2, q - .12, .05, true); S.ink('paleStone', 1.05).lathe(0, 0, [[1.05, 1.2], [1.18, 1.32], [.92, 1.5], [.98, 1.6], [.01, 1.62]], low ? 14 : 28); });
  for (const p of LAMPS) this.lampStand(p); for (const s of [-1, 1]) this.leaf(IN + .82, FLOOR + .04, s * (d - .09), d - .05, dh - 1.12, 0, s); // 大门开着，贴在墙厚里
  return this;
};
Yard.prototype.lampStand = function ({ x, y, z }) { // 墙边的石台和一盏油灯
  this.stone.ink('stone').lathe(x, z, [[.17, FLOOR], [.17, FLOOR + .1], [.11, FLOOR + .2], [.1, y - .22], [.16, y - .12], [.16, y - .06], [.01, y - .06]], this.low ? 8 : 12, { square: .8, turn: PI / 4 });
  this.metal.ink('copper').lathe(x, z, [[.05, y - .06], [.03, y - .02], [.1, y + .05], [.11, y + .07], [.09, y + .07], [.01, y + .045]], this.low ? 8 : 12); return this;
};

// 门廊：石台、六级踏步、四根折角柱、画着花的梁
Yard.prototype.porch = function () {
  const p = U.porch, s = U.steps, S = this.stone, W = this.wood, H = U.hw, w = (s.x1 - p.x1) / s.n; S.ink('paleStone').box(H - .2, 0, -p.half, p.x1, FLOOR, p.half, .04);
  for (let i = 0; i < s.n; i++) S.ink('paleStone', .92 + .1 * (i % 2)).box(p.x1 - .02, 0, -s.half, s.x1 - i * w, FLOOR * (i + .5) / s.n, s.half, .025);
  for (const k of [-1, 1]) { const z0 = Math.min(k * s.half, k * (s.half + .6)), z1 = z0 + .6; S.ink('stone').box(p.x1 - .1, 0, z0, s.x1 + .15, .62, z1, .05).box(p.x1 - .1, .6, z0, p.x1 + 1.2, 1.12, z1, .05); }
  for (const k of [-1, 1]) { const m = (a, b) => [Math.min(k * a, k * b), Math.max(k * a, k * b)], [a, b] = m(p.half - .3, p.half), [c, e] = m(s.half + .6, p.half); S.ink('paleStone', .97).box(H + .3, FLOOR - .02, a, p.x1, FLOOR + .42, b, .04).box(p.x1 - .3, FLOOR - .02, c, p.x1, FLOOR + .42, e, .04); } // 廊边的矮石栏
  for (const q of PORCH_POSTS) { this.post(q.x, q.z, FLOOR, 5.15, .3); this.beam(H, q.z, 21, q.z, 5.2, .36, .12, 3); }
  this.beam(21, -p.half - .1, 21, p.half + .1, 5.15, .48, .2, 2); this.beam(21, -p.half - .2, 21, p.half + .2, 5.63, .24, .28, 0); this.beam(H + .06, -p.half, H + .06, p.half, 5.55, .3, .08, 1);
  const n = this.low ? 14 : 30; for (let i = 0; i < n; i++) { const z = -p.half - .1 + (i + .5) * (p.half * 2 + .2) / n; W.ink('wood', .9 + .2 * ((i * 7) % 5) / 5).box(H - .2, 5.87, z - .09, p.x1 + .42, 6.05, z + .09, 0, true); if (!this.low) W.ink('white').box(p.x1 + .4, 5.88, z - .08, p.x1 + .44, 6.04, z + .08, 0, true); }
  W.ink('oldWood', .85).box(H - .4, 6.05, -p.half - .35, p.x1 + .3, 6.12, p.half + .35, 0, true); this.eave(outline([[H - .5, -p.half - .5], [p.x1 + .5, -p.half - .5], [p.x1 + .5, p.half + .5], [H - .5, p.half + .5]], .1), 0, 6.12, .62, { roofAt: .5 });
  return this.at(H - .06, 0, 0, PI / 2, () => this.doorway(U.door * 2 - .03 /* 门框比门洞的墙面进 1.5 厘米，不叠面 */, 3.2, { y: FLOOR, out: .3 }));
};

// 二层以上：白墙、红檐墙、两重鎏金的大坡檐，中间夹一层开敞的廊；顶上一圈绿墙，四角四座方幢，正中两重金顶的阁。
// 金顶的样子照 1936 年的老照片和今天重建的大殿；八世纪有没有金顶没有记载，见 docs/sutra/places/samye.md 第 2 节
Yard.prototype.gilded = function (ex, ez, y, h, to = 0, under = .8) { this.peak(ex, ez, y, h, { to, under, form: this.metal, key: 'gilt' }); return this; };
Yard.prototype.vajra = function (y, z, k) { // 幢面上的金刚杵：上下两瓣，当中一道箍（设计：简化成几片）
  const M = this.metal.ink('gilt', .95), n = this.low ? 6 : 8; for (const s of [-1, 1]) { const c = [0, y + s * .34 * k, z]; for (let i = 0; i < n; i++) { const P = (j) => { const a = j / n * PI * 2; return [Math.cos(a) * .2 * k, c[1] + Math.sin(a) * .27 * k, z]; }; M.face([c, P(i), P(i + 1)], [0, 0, 1]); } }
  M.face([[-.17 * k, y - .06 * k, z + .01], [.17 * k, y - .06 * k, z + .01], [.17 * k, y + .06 * k, z + .01], [-.17 * k, y + .06 * k, z + .01]], [0, 0, 1]); return this;
};
Yard.prototype.upper = function () {
  const low = this.low, W = this.wood, L = this.lime, M = this.metal, ring = outline(rect(10.75, 12.5, MID), .3);
  this.wall(ring, ROOF, 10.6, .3, 'lime'); W.ink('deepRed'); this.skirt(W, ring, [[.3, 10.58, .7], [.22, 10.62, 1], [.22, 10.74, 1], [.32, 10.76, .8], [.32, 11.9, 1], [.32, 12.4, .5]]); this.ends(ring, .3, 10.8, .13, .42);
  const row = (hx, hz, y0, h, t, y, wh, list) => FACES.forEach(([ry, name]) => { const [half, dist] = Math.abs(Math.sin(ry)) > .5 ? [hz, hx] : [hx, hz]; this.at(MID, 0, 0, ry, () => { for (const [u, w] of list(name)) this.window(u * half, y, dist - t * (y - y0) / h, w, wh, { lean: t / h, style: 1 }); }); });
  row(10.75, 12.5, ROOF, 3.6, .3, 8.5, 1.75, (n) => (n === 'east' ? [[-.78, 1.3], [-.46, 1.3], [0, 3.4], [.46, 1.3], [.78, 1.3]] : [[-.72, 1.2], [-.25, 1.2], [.25, 1.2], [.72, 1.2]]));
  FACES.forEach(([ry, name]) => this.at(0, 0, 0, ry, () => {
    const east = name === 'east', y = east ? 2.9 : 3.7, z = U.hw - .42 * (y - 1) / 5.1; for (const u of east ? [-13.6, -10.2, 10.2, 13.6] : [-12.8, -8.5, -4.2, 0, 4.2, 8.5, 12.8]) this.window(u, y, z, east ? 1.15 : .62, east ? 1.6 : 1, { lean: .082, style: east ? 1 : 0 });
    for (const u of [-15, -8, 8, 15]) W.ink('oldWood').box(u - .09, 6.95, U.hw - .9, u + .09, 7.1, U.hw + .75, 0, true); // 屋顶的水槽
  }));
  return this.at(MID, 0, 0, 0, () => {
    const sides = (hx, hz, fn) => { for (let s = 0; s < 4; s++) this.at(0, 0, 0, s * PI / 2, () => fn(...(s % 2 ? [hz, hx] : [hx, hz]), s)); };
    // 第一重檐，檐下斜撑
    this.gilded(12.3, 14.1, 12.1, 1.3, .75); sides(10.4, 12.15, (w, d) => { const n = low ? 5 : 9; for (let i = 0; i < n; i++) { const x = -w + .5 + i * (w * 2 - 1) / (n - 1); W.ink('boxRed', .9).face([[x - .07, 10.95, d + .02], [x + .07, 10.95, d + .02], [x + .07, 12.1, d + 1.45], [x - .07, 12.1, d + 1.45]], [0, -.8, 1]).face([[x - .07, 10.95, d + .02], [x - .07, 11.12, d], [x - .07, 12.1, d + 1.3], [x - .07, 12.1, d + 1.45]], [-1, 0, 0]).face([[x + .07, 10.95, d + .02], [x + .07, 11.12, d], [x + .07, 12.1, d + 1.3], [x + .07, 12.1, d + 1.45]], [1, 0, 0]); } });
    // 廊：矮栏墙、一排柱、里面暗的木墙
    sides(9.3, 10.95, (w, d) => {
      W.ink('ochre', .72).stick(-w, 13.05, d - .3, w, 13.9, d).ink('gold').stick(-w - .04, 13.9, d - .3, w + .04, 14, d + .06); W.ink('dark', 1.5).face([[-w + 1, 13.6, d - 1.1], [w - 1, 13.6, d - 1.1], [w - 1, 16, d - 1.1], [-w + 1, 16, d - 1.1]], [0, 0, 1]);
      const n = Math.round(w * 2 / (low ? 2.1 : 1.35)); for (let i = 0; i <= n; i++) { const x = -w + .12 + i * (w * 2 - .24) / n; W.ink('boxRed', .85).stick(x - .1, 14, d - .22, x + .1, 15.5, d - .02, false); if (!low && i < n && i % 2) W.ink('oldWood', 1.1).stick(x + .3, 14, d - 1.08, x + .4 + w / n, 15.5, d - 1.04, false); } W.ink('deepRed').stick(-w - .02, 15.3, d - .3, w + .02, 15.75, d + .02);
    });
    // 第二重檐
    this.gilded(11.2, 12.95, 15.7, 1.75, .6, .7);
    // 顶上：一圈绿墙镶金边，四角的方幢
    sides(6.6, 7.65, (w, d) => { L.ink('green', .8).face([[-w, 17, d], [w, 17, d], [w, 18.25, d], [-w, 18.25, d]], [0, 0, 1]); M.ink('gilt', .9); for (const y of [17.3, 18.2]) M.stick(-w, y, d - .3, w, y + .13, d + .07); const n = low ? 4 : 8; for (let i = 1; i < n; i++) { const x = -w + i * w * 2 / n; M.stick(x - .05, 17.4, d, x + .05, 18.2, d + .05, false); } });
    for (const x of [-6.1, 6.1]) for (const z of [-7.15, 7.15]) this.at(x, 17, z, 0, () => {
      L.ink('green', .8).box(-.95, 0, -.95, .95, 3.27, .95, 0, true); for (let s = 0; s < 4; s++) this.at(0, 0, 0, s * PI / 2, () => { M.ink('gilt', .9).stick(-.99, .1, .95, .99, .26, 1).stick(-.99, 2.66, .95, .99, 2.9, 1.02); for (const u of [-.99, .85]) M.stick(u, .26, .95, u + .14, 2.66, .99, false); this.vajra(1.5, .985, 1.15); });
      this.gilded(1.75, 1.75, 3, .95, 0, .5); this.finial(0, 3.85, 0, .72, 'gilt');
    });
    // 正中的阁：坡檐、两重顶
    this.gilded(6.2, 7.2, 18.35, 1.25, .5); W.ink('boxRed', .85).box(-2.9, 19.3, -3.3, 2.9, 21.2, 3.3, 0); this.lattice(2.9, 3.3, 19.75, .95);
    this.gilded(4.2, 4.65, 20.85, 1.2, .48, .64); W.ink('boxRed', .85).box(-1.9, 21.8, -2.1, 1.9, 23.32, 2.1, 0); this.lattice(1.9, 2.1, 22.15, .7);
    this.gilded(3, 3.25, 23, 1.75, 0, .58); this.finial(0, 24.65, 0, 1.6, 'gilt');
  });
};
// 阁的四面：直棂的窗，每面 n 扇
Yard.prototype.lattice = function (hx, hz, y, h, n = 3) {
  const W = this.wood; for (let s = 0; s < 4; s++) this.at(0, 0, 0, s * PI / 2, () => {
    const [w, d] = s % 2 ? [hz, hx] : [hx, hz], m = this.low ? 3 : 7, r = w / n - .16;
    for (let i = 0; i < n; i++) { const x = -w + (i + .5) * w * 2 / n; W.ink('dark', .9).face([[x - r, y, d + .01], [x + r, y, d + .01], [x + r, y + h, d + .01], [x - r, y + h, d + .01]], [0, 0, 1]); for (let j = 0; j <= m; j++) { const u = x - r + 2 * r * j / m; W.ink('gold', .75).face([[u - .03, y, d + .06], [u + .03, y, d + .06], [u + .03, y + h, d + .06], [u - .03, y + h, d + .06]], [0, 0, 1]); } W.ink('deepRed').stick(x - r - .05, y - .1, d, x + r + .05, y, d + .12).stick(x - r - .05, y + h, d, x + r + .05, y + h + .1, d + .12); }
  }); return this;
};
