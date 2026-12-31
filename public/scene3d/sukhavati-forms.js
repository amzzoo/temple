// 静山寺 · 极乐世界的一件一件（#794，sukhavati-scene.js 用）：重阁、宝树、栏楯、莲花、宝座、宝幢宝缦、天乐。都在程序里拼，不下载。
// 位置、尺寸只从 shared/sukhavati.js 读。样式：重阁照莫高窟 172、217 窟壁画里的高台、平座、曲屋顶（只学构图）；宝座照《观无量寿佛经》第七观的华座、四柱宝幢、宝缦。其余设计。
// 局部坐标：前面朝 +x（东，朝来人）。lod：0 近处，1 手机和中段，2 远处。种类（shine）见 sukhavati-light.js。
import * as T from '../vendor/three.module.min.js';
import { HOUSE, THRONE, SEAT_R, HALL, TOWER, TOWERS, LOTUS } from '../shared/sukhavati.js';
import { Mould, TAU, rgb } from './yama-forms.js';
import { RAIL } from './sukhavati-far.js';

const { sin, cos, abs, max, min, PI, sqrt } = Math, ROOF = .85, RAFT = .7, GEM = .5, PANE = .35, SOFT = .1, V = (x, y, z) => new T.Vector3(x, y, z);
export const TONE = { gold: 0xe9ae3a, pale: 0xf6dc9a, silver: 0xdfe6ec, lapis: 0x2f66b4, teal: 0x2f9a94, crystal: 0xb4e2e2, shell: 0xf8ecd8, ruby: 0xc8402f, coral: 0xe0714e, agate: 0xd08a52, jade: 0x7fc29c, rose: 0xf0b6a6 };
const t = TONE;
// 七宝分色（经「亦以金、銀、琉璃、頗梨、車𤦲、赤珠、馬瑙而嚴飾之」；哪一处用哪一种是设计）：后殿金瓦赤柱，最重；北阁琉璃瓦，南阁赤珠瓦，角楼颇梨瓦
export const SKIN = {
  hall: { roof: t.gold, hip: t.lapis, post: t.ruby, wall: 0x3c74a8, beam: t.teal, trim: t.gold, rail: t.silver },
  north: { roof: 0x3f86c4, hip: t.gold, post: t.gold, wall: t.shell, beam: t.coral, trim: t.gold, rail: t.pale },
  south: { roof: 0xd8653f, hip: t.gold, post: 0xf3e2c4, wall: 0xf6dcc4, beam: 0x3f8fae, trim: t.gold, rail: t.gold },
  corner: { roof: 0x9fd6d2, hip: t.gold, post: t.coral, wall: 0xfff4e2, beam: t.gold, trim: t.gold, rail: t.silver },
  far: [{ roof: t.gold, hip: t.lapis, post: t.coral, wall: t.shell }, { roof: 0x5b98cf, hip: t.gold, post: t.gold, wall: t.shell }, { roof: 0xe08a62, hip: t.gold, post: t.lapis, wall: t.shell }, { roof: 0xa9dcd8, hip: t.gold, post: t.coral, wall: t.shell }, { roof: 0xf3e7d2, hip: t.gold, post: t.teal, wall: t.shell }],
};

const SQ = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
export function box(m, x0, y0, z0, x1, y1, z1, hex, { k = 1, s = 1, open = false } = {}) {
  const c = rgb(hex, k), d = rgb(hex, k * .86); if (m.fin && !open && min(x1 - x0, y1 - y0, z1 - z0) > .3) { for (const q of m.fin.box(x0, y0, z0, x1, y1, z1)) { m.tri(q[0], q[1], q[2], c, c, c, s); if (q[3] !== q[2]) m.tri(q[0], q[2], q[3], c, c, c, s); } return m; }
  m.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], d, c, s); m.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], d, c, s); m.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], d, c, s); m.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], d, c, s);
  if (!open) { m.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c, c, s); m.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], d, d, s); } return m;
}
// 曲屋顶：四面坡，檐口平、越往上越陡，四角翘起；a、b 是檐口的半宽（x、z），ra、rb 是顶上那一圈的半宽；back：背后那一面不做（看不到）
export function roof(m, a, b, y, rise, ra, rb, hex, { nu = 6, nv = 3, lift = .1, under = 0, hip = 0, back = true } = {}) {
  const at = (s, q, k, up2 = 0) => { const A = a + (ra - a) * k, B = b + (rb - b) * k, up = min(a, b) * lift * abs(q) ** 3 * (1 - k) ** 2, h = y + rise * (.55 * k + .45 * k * k) + up + up2, out = 1 + .035 * abs(q) ** 4 * (1 - k); return s === 0 ? [A * out, h, -q * B * out] : s === 1 ? [-q * A * out, h, -B * out] : s === 2 ? [-A * out, h, q * B * out] : [q * A * out, h, B * out]; }, Q = (i) => { const q = i / nu * 2 - 1; return Math.sign(q) * abs(q) ** .8; };
  for (let s = 0; s < 4; s++) { if (s === 2 && !back) continue; for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) m.quad(at(s, Q(i), j / nv), at(s, Q(i + 1), j / nv), at(s, Q(i + 1), (j + 1) / nv), at(s, Q(i), (j + 1) / nv), rgb(hex, .90 + .14 * j / nv), rgb(hex, .90 + .14 * (j + 1) / nv), ROOF);
    if (under) { const p = at(s, Q(i), 0), q = at(s, Q(i + 1), 0), w = (v) => [v[0] * (a - under) / a, y - .12, v[2] * (b - under) / b], e = (v) => [v[0], v[1] - .26, v[2]], g = rgb(t.gold); m.quad(e(p), e(q), q, p, g, g, 1); m.quad(e(q), e(p), w(p), w(q), rgb(t.coral, .72), rgb(t.coral, .42), RAFT); } } // 檐口一道金边，檐底一根根的椽
    if (hip && nv > 1) { const n = nv + 1, pts = Array.from({ length: n + 1 }, (_, j) => V(...at(s, 1, j / n, .12))); m.tube(pts, pts.map((_, j) => .26 - .05 * j / n), hip, 4, 1); } } // 四角的戗脊
  return m;
}
// 高台：下宽上窄，四面各一个拱门洞（照 217 窟的砖台），门洞凹进去；一格一格花砖
function podium(m, a, h, low, skin) {
  const w0 = a * 1.24, P = (s, q, y, d = 0) => { const w = w0 + (a - w0) * y / h - d, o = q * (w0 + (a - w0) * y / h); return s === 0 ? [w, y, -o] : s === 1 ? [-o, y, -w] : s === 2 ? [-w, y, o] : [o, y, w]; }, d = rgb(skin.wall), c = rgb(skin.wall, .88), e = rgb(0xffd890, .8), n = 6, N = low ? 5 : 8, M = low ? 3 : 5, tiles = [t.crystal, t.shell, t.coral, t.shell, t.lapis, t.shell];
  for (let s = 0; s < 4; s++) {
    if (low < 2) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q0 = i / N * 2 - 1, q1 = (i + 1) / N * 2 - 1, y0 = j / M * h, y1 = (j + 1) / M * h; if (max(abs(q0), abs(q1)) < .4 && y0 < h * .6) continue; const k = rgb(tiles[(i * 2 + j * 3) % 6], .96); m.quad(P(s, q0, y0), P(s, q1, y0), P(s, q1, y1), P(s, q0, y1), k, k, GEM); } else m.quad(P(s, -1, 0), P(s, 1, 0), P(s, 1, h), P(s, -1, h), c, d, GEM);
    const r = low < 2 ? .02 : -.05; if (low > 1) { m.quad(P(s, -.24, .1, r), P(s, .24, .1, r), P(s, .24, h * .6, r), P(s, -.24, h * .6, r), e, e, SOFT); continue; }
    const q9 = low ? .4 : .25 + .125, top = low ? h * 2 / 3 : h * .6, arc = Array.from({ length: n + 1 }, (_, i) => { const w = PI * (1 - i / n); return [cos(w) * q9 * .72, h * .28 + sin(w) * h * .26]; }), g = rgb(t.gold);
    m.quad(P(s, -q9 - .02, 0), P(s, arc[0][0], 0), P(s, arc[0][0], top), P(s, -q9 - .02, top), g, g, 1); m.quad(P(s, arc[n][0], 0), P(s, q9 + .02, 0), P(s, q9 + .02, top), P(s, arc[n][0], top), g, g, 1);
    for (let i = 0; i < n; i++) { const [q0, y0] = arc[i], [q1, y1] = arc[i + 1]; m.quad(P(s, q0, y0), P(s, q1, y1), P(s, q1, top), P(s, q0, top), g, g, 1); m.quad(P(s, q0, y0, 1.4), P(s, q1, y1, 1.4), P(s, q1, y1), P(s, q0, y0), d, c, GEM); m.quad(P(s, q0, 0, 1.4), P(s, q1, 0, 1.4), P(s, q1, y1, 1.4), P(s, q0, y0, 1.4), e, e, SOFT); }
    for (const i of [0, n]) m.quad(P(s, arc[i][0], 0, 1.4), P(s, arc[i][0], 0), P(s, arc[i][0], arc[i][1]), P(s, arc[i][0], arc[i][1], 1.4), c, c, GEM); }
}
// 一座阁：levels = [{ a, b, h }] 从下往上的柱身（半宽 x、z，高）；每层上面有斗拱、屋檐、平座。deck：底下的台；open：底层只有柱，走得过去；front：背后看不到，不做细的
export function pavilion(m, { levels, skin, deck = 0, open = false, eave = 2.2, ridge = .5, bays = 4, front = false }, low = 0) {
  let y = deck; const [L0] = levels, nu = [10, 6, 2][low], nv = [4, 2, 1][low]; if (deck) { podium(m, L0.a + 1.6, deck, low, skin); box(m, -L0.a - 2, deck - .4, -L0.b - 2, L0.a + 2, deck + .02, L0.b + 2, skin.trim ?? t.gold); }
  levels.forEach(({ a, b, h }, i) => {
    const from = m.p.length, y0 = y;
    const last = i === levels.length - 1, tall = max(a, b), ov = eave * (1 - i * .08), sides = [[a, b, 0, 1], [b, a, 1, 1], [a, b, 0, -1], [b, a, 1, -1]]; // 四面：南、东、北、西（东是前面）
    if (!open || i) { box(m, -a + 1.1, y, -b + 1.1, a - 1.1, y + h, b - 1.1, skin.wall, { k: .96, s: GEM, open: true });
      if (low < 2) for (const [w, d, turn, s] of sides) { if (front && turn && s < 0) continue; const c = max(3, Math.round(w / 1.7) | 1), z = d - 1.04; for (let j = 0; j < c; j++) { const x = (j + .5) / c * 2 * (w - 1.1) - (w - 1.1), door = !i && turn && j === c >> 1, hw = (w - 1.1) / c * .72, p = (X, Y) => (turn ? [s * z, Y, -s * X] : [s * X, Y, s * z]), g = rgb(door ? 0xffe2a4 : t.crystal); m.quad(p(x - hw, y + h * (door ? .02 : .2)), p(x + hw, y + h * (door ? .02 : .2)), p(x + hw, y + h * .82), p(x - hw, y + h * .82), g, g, PANE); } } // 颇梨的窗，里面有光
      else for (const [w, d, turn, s] of sides) { const z = d - 1.02, p = (X, Y) => (turn ? [s * z, Y, -s * X] : [s * X, Y, s * z]), g = rgb(0xf4c886); m.quad(p(-w + 1.8, y + h * .2), p(w - 1.8, y + h * .2), p(w - 1.8, y + h * .8), p(-w + 1.8, y + h * .8), g, g, SOFT); } }
    const nx = max(1, Math.round(a / bays)), nz = max(1, Math.round(b / bays)), spots = []; for (let p = -nx; p <= nx; p++) for (let q = -nz; q <= nz; q++) if ((abs(p) === nx || abs(q) === nz) && !(front && p === -nx)) spots.push([p / nx * (a - .55), q / nz * (b - .55)]);
    const base = i ? 0 : .5; if (low < 2 || (open && !i)) for (const [x, z] of spots) if (low) box(m, x - .36, y, z - .36, x + .36, y + h, z + .36, skin.post, { s: GEM, open: true }); else m.lathe(x, y, z, [...(base ? [[.74, 0, t.shell], [.70, .22, t.shell], [.46, .42, t.gold]] : [[.42, 0, t.gold]]), [.40, .55, skin.post], [.37, h - 1.1, skin.post], [.46, h - 1, t.gold], [.42, h - .72, t.gold], [.40, h, skin.post]], 10, GEM + (skin.post === t.gold ? .5 : 0));
    if (low < 2) { box(m, -a - .08, y + h - .55, -b - .08, a + .08, y + h, b + .08, skin.beam ?? t.gold, { s: skin.beam === t.gold ? 1 : GEM }); if (!low && !(open && !i)) for (const s of [-1, 1]) { box(m, -a + 1, y, s * (b - 1) - .12, a - 1, y + h * .14, s * (b - 1) + .12, skin.trim, { open: true }); box(m, a - 1.12, y, -b + 1, a - .88, y + h * .14, b - 1, skin.trim, { open: true }); } }
    // 檐下有影：越靠檐越暗
    for (let k = from; k < m.p.length; k += 3) { const q = min(1, max(0, (m.p[k + 1] - y0 - h * .30) / (h * .70))), f = 1 - (.50 + (i ? 0 : .10)) * q * q * (3 - 2 * q); for (let j = 0; j < 3; j++) m.c[k + j] *= f; }
    const under = m.p.length; y += h;
    // 斗拱：近处一朵一朵，两层往外挑；远处一圈斜面
    { const g = .64 * ov, c = rgb(t.coral, .9), d = rgb(t.gold); for (let s = 0; s < 4 && low < 2; s++) { const [p, q] = [SQ[s], SQ[(s + 1) % 4]], P = (o, e, H) => [o[0] * (a + e), H, o[1] * (b + e)]; m.quad(P(q, -.2, y), P(p, -.2, y), P(p, g - .35, y + .95), P(q, g - .35, y + .95), c, d, GEM); }
      if (!low) for (const [w, d2, turn, s] of sides) { if (front && turn && s < 0) continue; const c2 = max(3, Math.round(w / 1.15)); for (let j = 0; j <= c2; j++) { const x = (j / c2 * 2 - 1) * (w - .3), put = (X, Y0, Y1, Z0, Z1, W, hex, sh) => { const x0 = X - W, x1 = X + W, q = turn ? [s > 0 ? Z0 : -Z1, Y0, x0, s > 0 ? Z1 : -Z0, Y1, x1] : [x0, Y0, s > 0 ? Z0 : -Z1, x1, Y1, s > 0 ? Z1 : -Z0]; box(m, ...q, hex, { s: sh, open: true }); }; put(x, y + .06, y + .40, d2 - .1, d2 + g * .55, .17, t.gold, 1); put(x, y + .40, y + .56, d2 + g * .30, d2 + g * .55, .52, j % 2 ? t.lapis : t.teal, GEM); put(x, y + .56, y + .92, d2, d2 + g * .95, .15, t.gold, 1); } } }
    for (let k = under; k < m.p.length; k++) m.c[k] *= .66;
    y += low > 1 ? .4 : .8; const next = levels[i + 1], ea = a + ov, eb = b + ov, o = { nu, nv, under: low > 1 ? 0 : ov, hip: low ? 0 : skin.hip, back: !front || low > 1 };
    if (last) { const r = min(ea, eb) * .8, ra = a > b ? ea - eb * .9 + .3 : .3, rb = b >= a ? max(.3, eb - ea * .92) : .3; roof(m, ea, eb, y, r, ra, rb, skin.roof, o); y += r; box(m, -ra - .15, y - .5, -rb - .4, ra + .15, y + .4, rb + .4, skin.hip, { s: skin.hip === t.gold ? 1 : GEM });
      if (rb > 1) for (const s of [-1, 1]) { if (low > 1) { box(m, -.4, y, s * rb - .5, .4, y + 1.7, s * rb + .5, t.gold); continue; } const e = []; for (let k = 0; k <= 5; k++) { const w = k / 5 * 2.6; e.push(V(0, y + .2 + sin(w) * 1.1 + k * .16, s * (rb + .5 - cos(w) * .5 - k * .10))); } m.tube(e, e.map((_, k) => .5 - k * .075), t.gold, 6, 1); } // 鸱尾
      if (rb <= 1 || !low) m.lathe(0, y + (rb > 1 ? .35 : 0), 0, [[.9, 0, t.gold], [.34, .7, t.gold], [.86, 1.3, t.ruby], [.80, 1.7, t.ruby], [.3, 2.1, t.gold], [.42, 2.5, t.crystal], [.04, 3.6, t.gold]], low ? 6 : 12, 1); } // 宝珠
    else { const r = 1.5 + tall * .06; roof(m, ea, eb, y, r, next.a + .7, next.b + .7, skin.roof, { ...o, nv: [3, 1, 1][low] }); y += r; box(m, -next.a - 1.2, y - .35, -next.b - 1.2, next.a + 1.2, y, next.b + 1.2, skin.trim ?? t.silver);
      if (low < 2) for (const s of [-1, 1]) { const x = next.a + 1.1, z = next.b + 1.1, bar = (Y, H, W) => { box(m, -x, y + Y, s * z - W, x, y + Y + H, s * z + W, skin.rail, { open: low > 0 }); if (!front || s > 0) box(m, s * x - W, y + Y, -z, s * x + W, y + Y + H, z, skin.rail, { open: low > 0 }); }; bar(.92, .13, .08); if (low) for (const s of [-1, 1]) { box(m, -x, y, s * z - .03, x, y + .92, s * z + .03, skin.rail, { s: RAFT, open: true }); box(m, s * x - .03, y, -z, s * x + .03, y + .92, z, skin.rail, { s: RAFT, open: true }); } else { bar(.5, .07, .04); bar(.12, .07, .04); for (const [w, d2, turn] of [[x, z, 0], [z, x, 1]]) { if (front && turn && s < 0) continue; const c = max(2, Math.round(w * 2 / 1.7)); for (let j = 0; j <= c; j++) { const X = (j / c * 2 - 1) * w, q = turn ? [s * d2 - .08, y, X - .08, s * d2 + .08, y + 1.2, X + .08] : [X - .08, y, s * d2 - .08, X + .08, y + 1.2, s * d2 + .08]; box(m, ...q, t.gold, { open: true }); } } } } }
  });
  m.top = y; return m;
}
const start = (fin) => { const m = new Mould(); if (fin && !fin.low) m.fin = fin; return m; };
export const house = (low, skin = SKIN.north, fin) => pavilion(start(fin), { open: true, eave: 2.4, bays: 3, skin, levels: [{ a: HOUSE.hu, b: HOUSE.hv, h: 5.6 }, { a: HOUSE.hu - 1.8, b: HOUSE.hv - 1.6, h: 4 }, { a: HOUSE.hu - 3.4, b: HOUSE.hv - 2.8, h: 3.2 }] }, low);
export const corner = (low, skin = SKIN.corner, fin) => pavilion(start(fin), { deck: 6.5, eave: 2, bays: 2.5, skin, levels: [{ a: TOWER.half - .4, b: TOWER.half - .4, h: 3.8 }, { a: TOWER.half - 1.3, b: TOWER.half - 1.3, h: 3 }, { a: TOWER.half - 2, b: TOWER.half - 2, h: 2.4 }] }, low);
export const hall = (low, skin = SKIN.hall, fin) => pavilion(start(fin), { eave: 3.4, bays: 3.8, skin, front: low < 2, levels: [{ a: HALL.hu, b: HALL.hv, h: 7.6 }, { a: HALL.hu - 1.6, b: HALL.hv - 6, h: 5.4 }, { a: HALL.hu - 3, b: HALL.hv - 12, h: 4.6 }] }, low);
export function gallery(low) { // 从后殿的侧面接到角楼的飞廊：廊身架在水上，中间拱起来
  const m = new Mould(), [T0] = TOWERS, L = T0.v - TOWER.half - HALL.hv + 1, n = low ? 4 : 6, half = L / 2, y = 7.4, arch = (z) => 1.1 * (1 - (z / half) ** 2);
  for (let i = 0; i <= n; i++) for (const x of [-1.7, 1.7]) { const z = -half + L * i / n; box(m, x - .28, -4, z - .28, x + .28, y + arch(z), z + .28, t.ruby, { s: GEM, open: true }); box(m, x + (x > 0 ? 0 : -.4), y + .5 + arch(z), z - .2, x + (x > 0 ? .4 : 0), y + 3.4 + arch(z), z + .2, t.coral, { s: GEM, open: true }); }
  const N = low ? 4 : 8, seg = (x0, x1, h0, h1, hex, s) => { const c = rgb(hex), d = rgb(hex, .85); for (let i = 0; i < N; i++) { const a = -half + L * i / N, b = -half + L * (i + 1) / N, A = y + arch(a), B = y + arch(b); for (const [x, f] of [[x0, 1], [x1, -1]]) m.quad([x, A + h0, f > 0 ? a : a], [x, B + h0, b], [x, B + h1, b], [x, A + h1, a], d, c, s); m.quad([x0, A + h1, a], [x0, B + h1, b], [x1, B + h1, b], [x1, A + h1, a], c, c, s); m.quad([x0, A + h0, a], [x1, A + h0, a], [x1, B + h0, b], [x0, B + h0, b], d, d, s); } };
  seg(-2.5, 2.5, 0, .5, t.gold, 1); for (const x of [-2.4, 2.4]) seg(x - .06, x + .06, 1.4, 1.55, t.silver, 1); seg(-2, 2, 3.2, 3.5, t.teal, GEM);
  const S = (x, z, h) => [x, y + arch(z) + h, z]; for (let i = 0; i < N; i++) { const a = -half + L * i / N, b = -half + L * (i + 1) / N, c = rgb(t.gold), d = rgb(t.gold, .9); for (const s of [-1, 1]) for (const [x0, h0, x1, h1] of [[3.3, 3.4, 1.7, 4.2], [1.7, 4.2, .15, 5.5]]) m.quad(S(s * x0, a, h0), S(s * x0, b, h0), S(s * x1, b, h1), S(s * x1, a, h1), d, c, ROOF); }
  return m;
}
// 一格栏楯，长 4 米：寻杖、华版、望柱，柱头一颗宝珠。加 2 的照那一重的宝色染
export function rail(low) {
  const m = new Mould(), H = RAIL / 2, bar = (y, h, d, hex, s) => box(m, -H, y, -d, H, y + h, d, hex, { s, open: low });
  if (low) { bar(.92, .13, .06, t.gold, 1); bar(.12, .55, .025, 0xffffff, 2 + GEM); box(m, -H - .09, 0, -.09, -H + .09, 1.25, .09, t.gold, { open: true }); return m; }
  bar(.94, .12, .075, t.gold, 1); bar(.78, .06, .045, t.gold, 1); bar(.08, .10, .07, t.gold, 1);
  for (let i = 0; i < 4; i++) { const x0 = -H + (i + .06) * RAIL / 4, x1 = -H + (i + .94) * RAIL / 4, c = (x0 + x1) / 2; box(m, x0, .2, -.03, x1, .72, .03, 0xffffff, { s: 2 + GEM, open: true }); for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, b = (k + 1) / 6 * TAU, P = (q, r, z) => [c + cos(q) * r * s, .46 + sin(q) * r, s * z]; m.tri(P(a, .17, .032), P(b, .17, .032), [c, .46, s * .075], rgb(t.gold), rgb(t.gold), rgb(t.pale), 1); } m.lathe(c, .84, 0, [[.05, 0, t.gold], [.09, .05, t.gold], [.05, .10, t.gold]], 6, 1); }
  m.lathe(-H, 0, 0, [[.14, 0, t.gold], [.12, .12, t.gold], [.10, .2, t.gold], [.10, 1.02, t.gold], [.15, 1.08, t.gold], [.15, 1.14, t.gold], [.06, 1.18, t.gold]], 8, 1); { const n = new Mould(); n.lathe(-H, 1.16, 0, [[.05, 0, 0xffffff], [.13, .08, 0xffffff], [.13, .16, 0xffffff], [.01, .32, 0xffffff]], 8, 2 + GEM); for (const k of ['p', 'n', 'c', 's']) for (const v of n[k]) m[k].push(v); } return m;
}

// ---------- 宝树 ----------
// 直干，枝头一团一团；叶大而少，一片片往外垂（照 172、217 窟的宝树）。干的颜色在着色器里照 pair 给，叶加 2
export function tree(lod = 0) {
  const m = new Mould(), white = 0xffffff, tufts = [[1.75, 3.5, 1.35], [1.8, 4.2, 1.3], [1.6, 5.0, 1.3], [1.45, 5.8, 1.2], [1.15, 6.6, 1.15], [.8, 7.4, 1.1], [0, 8.2, 1.15]];
  const leaf = (x, y, z, a, len, drop, wide, k) => { // 一片：中间一道折，尖往下垂；边亮、根暗
    const P = (r, q, h) => [x + cos(a) * r - sin(a) * q, y + h, z + sin(a) * r + cos(a) * q], A = P(.05, 0, 0), M = P(len * .52, 0, .20 * len), E = P(len, 0, -drop), L = P(len * .50, -wide, .06 * len), R = P(len * .50, wide, .06 * len), c0 = rgb(white, .62 * k), c1 = rgb(white, .92 * k), c2 = rgb(white, 1.02 * k);
    if (lod) { m.tri(A, L, E, c0, c2, c1, 2 + SOFT); m.tri(A, E, R, c0, c1, c2, 2 + SOFT); return; } m.tri(A, L, M, c0, c2, c1, 2 + SOFT); m.tri(A, M, R, c0, c1, c2, 2 + SOFT); m.tri(L, E, M, c2, c2, c1, 2 + SOFT); m.tri(M, E, R, c1, c2, c2, 2 + SOFT); };
  if (lod > 1) { // 远处：同样一层一层往外垂的大叶，少几片；一片一片的光影在着色器里再点一点
    m.lathe(0, 0, 0, [[.30, 0, white], [.10, 7, white]], lod > 2 ? 2 : 3, 1);
    for (const [x, y, z, w, n] of lod > 2 ? [[0, 4.1, 0, 2.7, 5], [0, 6.0, 0, 2.2, 5], [0, 7.8, 0, 1.5, 4]] : [[1.0, 3.7, .7, 1.8, 6], [-1.1, 4.4, -.5, 1.8, 6], [.3, 5.5, -1.0, 1.7, 6], [-.3, 6.4, .7, 1.6, 6], [0, 8.0, 0, 1.6, 6]]) for (let j = 0; j < n; j++) { const a = (j + y) / n * TAU, h = TAU / n * .60, P = (q, d, H) => [x + cos(a + q) * d, y + H, z + sin(a + q) * d], A = P(0, .05, .12 * w), E = P(0, w * (.94 + .12 * (j % 2)), -.44 * w), L = P(-h, w * .64, -.02 * w), R = P(h, w * .64, -.02 * w), N = (p) => { const v = [p[0] - x, (p[1] - y + w * .55) * 1.1, p[2] - z], l = Math.hypot(...v) || 1; return v.map((o) => o / l); }, v = (p, k) => m.vert(p, N(p), rgb(white, k), 2 + SOFT), k = .94 + .1 * (j % 2); for (const [p, c] of lod > 2 ? [[A, .72], [P(-h * .85, w, -.4 * w), .98], [P(h * .85, w, -.4 * w), .86]] : [[A, .70], [L, 1.0], [E, .95], [A, .70], [E, .82], [R, .92]]) v(p, c * k); }
    return m; }
  m.lathe(0, 0, 0, [[.52, 0, white, .8], [.30, .5, white, .9], [.24, 2.2, white], [.17, 5, white], [.06, 8.3, white]], lod ? 5 : 8, 1);
  tufts.forEach(([r, y, w], i) => { const a = i * 2.3, x = cos(a) * r, z = sin(a) * r; if (r) m.tube(lod ? [V(0, y - .9, 0), V(x, y, z)] : [V(0, y - 1.1, 0), V(x * .55, y - .35, z * .55), V(x, y, z)], lod ? [.08, .05] : [.10, .075, .05], white, 3, 1); const n = lod ? 5 : 7; for (let j = 0; j < n; j++) leaf(x, y, z, (j + i * .4) / n * TAU, w * (.92 + .16 * (j % 2)), .42 * w, .40 * w, .92 + .1 * (j % 3) / 2); if (!lod) for (let j = 0; j < 4; j++) leaf(x, y + .30, z, (j + .5) / 4 * TAU, w * .62, .02, .28 * w, 1.04);
    if (!lod) for (let j = 0; j < 2; j++) { const q = a + j * 2.6; m.lathe(x + cos(q) * w * .5, y - .42, z + sin(q) * w * .5, [[.01, 0, t.gold, 1], [.10, .10, t.gold, 1], [.01, .24, t.gold, 1]], 5, 1); } }); // 垂着的宝果
  return m;
}

// ---------- 莲花 ----------
// 顶点颜色不是颜色：红＝从根到尖，绿＝横着偏多少，蓝＝第几色（0 照每一朵自己的；(k+1)/10 是 LOTUS 的第 k 色）
export function petal(m, a, r, tilt, w, { x = 0, y = 0, z = 0, r0 = .14, hue = -1, fine = 2, curl = 0 } = {}) {
  const ct = cos(tilt), st = sin(tilt), ts = fine > 1 ? [0, .18, .4, .65, .86, 1] : fine ? [0, .4, .8, 1] : [0, .55, 1], qs = fine > 1 ? [-1, -.5, 0, .5, 1] : [-1, 0, 1], b = hue < 0 ? 0 : (hue + 1) / 10;
  const P = (k, q) => { const bend = (.34 - curl) * k * k, R = r0 + r * (k * ct - bend * st * .7), h = r * (k * st + bend * ct * .5), wide = w * r * sin(PI * min(.965, .13 + k * .85)) ** .72, up = q * q * wide * .34; return [x + cos(a) * (R - up * st) - sin(a) * q * wide, y + h + up * ct, z + sin(a) * (R - up * st) + cos(a) * q * wide]; };
  const e = .02, N = (k, q) => { const A = P(max(0, k - e), q), B = P(min(1, k + e), q), C = P(k, q - e), D = P(k, q + e), u = B.map((v, i) => v - A[i]), v = D.map((o, i) => o - C[i]), n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...n) || 1; return n.map((o) => o / l); };
  const grid = ts.map((k) => qs.map((q) => [P(k, q), N(min(.97, max(.03, k)), q), [k, abs(q), b]]));
  for (let i = 1; i < ts.length; i++) for (let j = 1; j < qs.length; j++) { const A = grid[i - 1][j - 1], B = grid[i - 1][j], C = grid[i][j], D = grid[i][j - 1]; for (const q of i === ts.length - 1 && fine < 1 ? [A, B, qs[j] > 0 ? D : C] : [A, B, C, A, C, D]) m.vert(...q, SOFT); }
}
const heart = (m, r, y, n = 9) => { m.lathe(0, y, 0, [[r * .45, 0, t.gold], [r, r * 1.25, t.gold], [r * .96, r * 1.4, t.gold], [.001, r * 1.45, t.gold]], n, 1); };
// 半径 1 的莲花。kind：0 开着，1 半开，2 苞；lod 0、1、2
export function lotus(lod = 0, kind = 0) {
  const m = new Mould(), full = [[[9, .92, .16, .38], [9, .86, .52, .40], [8, .74, .92, .42], [6, .56, 1.24, .44]], [[7, .92, .24, .46], [6, .78, .82, .48]], [[5, .95, .5, .60]]][lod], half = [[[8, .86, .62, .44], [8, .82, 1.0, .46], [6, .74, 1.26, .48]], [[6, .85, .72, .54], [5, .78, 1.16, .56]], [[4, .85, .9, .7]]][lod], bud = [[[5, 1.05, 1.36, .40], [5, 1.0, 1.44, .40]], [[4, 1.05, 1.38, .48]], [[3, 1.05, 1.36, .6]]][lod];
  [full, half, bud][kind].forEach(([n, r, tilt, w], i) => { for (let j = 0; j < n; j++) petal(m, (j + i * .5) / n * TAU, r, tilt, w, { y: .02 + i * .03, r0: kind === 2 ? .10 : .12, fine: lod ? (lod > 1 ? 0 : 1) : 2, curl: kind === 2 ? -.35 : 0 }); });
  if (lod < 2 && kind < 2) heart(m, .2, .08, lod ? 6 : 10); if (kind && lod < 2) m.tube([V(0, .1, 0), V(.04, -.8, .03), V(0, -1.8, 0)], [.05, .045, .045], t.jade, 4, 1); return m; // 出水的茎
}
export function pad(n = 14) { const m = new Mould(), c = rgb(0x4f9a63, .9), d = rgb(0x8cc58a), e = rgb(0x6cb077); for (let i = 0; i < n; i++) { const p = (k, r, h) => { const a = .14 + k / n * (TAU - .28); return [cos(a) * r, h + .03 * r * sin(k * 2.1), sin(a) * r]; }; m.tri([0, -.02, 0], p(i + 1, .6, .0), p(i, .6, .0), c, e, e, SOFT); m.quad(p(i, .6, 0), p(i + 1, .6, 0), p(i + 1, 1, .05), p(i, 1, .05), e, d, SOFT); } return m; }
export function patch(n = 5, rich = true) { // 远处的一丛
  const m = new Mould(); for (let i = 0; i < n; i++) { const a = i * 2.4, r = 3.4 * sqrt(i / n), s = 1.05 + .5 * ((i * .618) % 1); for (let k = 0; k < (rich ? 5 : 4); k++) { const n2 = rich ? 5 : 4, q = k / n2 * TAU + i, w = TAU / n2 / 2 * .96, P = (o, R, h) => [cos(a) * r + cos(q + o) * R * s, h * s, sin(a) * r + sin(q + o) * R * s], up = [0, 1, 0], v = (p, g, h) => m.vert(p, up, [g, h, 0], SOFT); if (rich) { v(P(0, .08, .03), .1, 0); v(P(-w, .68, .28), .6, 1); v(P(0, 1, .5), 1, 0); v(P(0, .08, .03), .1, 0); v(P(0, 1, .5), 1, 0); v(P(w, .68, .28), .6, 1); } else { v(P(0, .05, 0), .2, 0); v(P(-w, .95, .4), .9, 1); v(P(w, .95, .4), .9, 1); } } } return m; }
// 到达处的大莲：平平打开，人站在莲台上；朝西开着口，走出去不挡
export function arrival(r = LOTUS.r) { const m = new Mould(); m.lathe(0, 0, 0, [[r * .86, -.5, t.gold], [r, -.05, t.gold], [r * .97, .02, t.gold], [r * .5, .03, t.gold], [.01, .03, t.gold]], 32, 1); for (let i = 0; i < 37; i++) { const k = i < 1 ? 0 : i < 7 ? 1 : i < 19 ? 2 : 3, c = [1, 6, 12, 18][k], a = (i - [0, 1, 7, 19][k]) / c * TAU, d = k * r * .235; m.lathe(cos(a) * d, .03, sin(a) * d, [[.19, 0, 0xfff0c0], [.15, .025, 0xfff0c0], [.001, .035, 0xfff0c0]], 10, 1); } m.lathe(0, .028, 0, [[r * .86, 0, 0xfff0c0], [r * .83, .012, 0xfff0c0], [r * .80, 0, 0xfff0c0]], 40, 1); [[16, 1.7, .10, .40, .02, 0, 4], [16, 1.35, .34, .40, .03, .5, 3]].forEach(([n, len, tilt, w, y, off, hue]) => { for (let j = 0; j < n; j++) { const a = (j + off) / n * TAU; if (cos(a) > (off ? .1 : -.3)) petal(m, a, len, tilt, w, { y, r0: r * .86, hue }); } }); return m; }

// ---------- 宝座 ----------
// 分两件：花瓣（莲花的材质）和台（宝石、金）。「令其蓮花一一葉作百寶色」：一圈一种颜色
export function throne() { const m = new Mould(), R = THRONE.r; [[18, 2.7, .24, 3], [18, 2.6, .55, 4], [16, 2.3, .88, 1], [16, 2.0, 1.16, 3]].forEach(([k, len, tilt, hue], i) => { for (let j = 0; j < k; j++) petal(m, (j + i * .5) / k * TAU, len, tilt, .30, { y: 2.2 + i * .16, r0: R * (.6 - i * .02), hue: i === 1 && j % 3 === 0 ? 5 : hue }); }); return m; }
export function throneBase(low) { const m = new Mould(), R = THRONE.r, n = low ? 20 : 40; m.lathe(0, 0, 0, [[R, 0, t.gold], [R, .30, t.gold], [R * .94, .36, t.gold], [R * .92, .40, t.lapis], [R * .92, .74, t.lapis], [R * .95, .80, t.gold], [R * .76, 1, t.gold], [R * .58, 1.25, t.crystal], [R * .58, 1.85, t.crystal], [R * .66, 1.95, t.gold], [R * .7, 2.2, t.gold], [R * .7, 2.45, t.gold]], n, 1); for (let i = 0; i < (low ? 12 : 24); i++) { const a = i / (low ? 12 : 24) * TAU; m.lathe(cos(a) * R * .925, .44, sin(a) * R * .925, [[.02, 0, i % 2 ? t.coral : t.crystal], [.16, .13, i % 2 ? t.coral : t.crystal], [.02, .27, i % 2 ? t.coral : t.crystal]], 6, GEM); }
  m.lathe(0, 2.4, 0, [[R * .5, 0, t.gold], [R * .6, 1.85, t.gold], [R * .61, 2.02, t.gold], [R * .54, 2.10, t.pale], [.001, 2.10, t.pale]], n, 1); for (let i = 0; i < 19; i++) { const r = i ? (i < 7 ? R * .2 : R * .40) : 0, a = i < 7 ? i / 6 * TAU : i / 12 * TAU; m.lathe(cos(a) * r, 4.49, sin(a) * r, [[.17, 0, t.gold], [.13, .06, 0xfff0c0], [.001, .08, 0xfff0c0]], 7, 1); } return m; }
export const seatPetals = () => { const m = new Mould(); for (let i = 0; i < 3; i++) for (let j = 0; j < 14; j++) petal(m, (j + i * .5) / 14 * TAU, 1.4 - i * .12, .28 + i * .4, .33, { y: .8 + i * .1, r0: SEAT_R * .5, hue: [4, 3, 5][i], fine: 1 }); return m; };
export function seatBase() { const m = new Mould(), R = SEAT_R, n = 24; m.lathe(0, 0, 0, [[R, 0, t.gold], [R, .22, t.gold], [R * .9, .28, t.lapis], [R * .86, .42, t.lapis], [R * .56, .6, t.gold], [R * .54, .95, t.gold]], n, 1); m.lathe(0, 1, 0, [[R * .3, 0, t.gold], [R * .55, 1.0, t.gold], [R * .5, 1.1, t.pale], [.001, 1.1, t.pale]], n, 1); return m; }
// 四柱宝幢、宝缦。盖底是金色的藻井：一圈一圈莲瓣往中间收，正中一颗发光的宝珠；边上垂下一串串珠
export function canopy(low) {
  const m = new Mould(), p = THRONE.post * .71, H = THRONE.tent, n = low ? 32 : 64, R = p * 1.62, y = H - 2.6, N = low ? 8 : 14;
  for (const [a, b] of SQ) { const x = a * p, z = b * p; m.lathe(x, 0, z, [[.52, 0, t.gold], [.50, .16, t.gold], [.40, .24, t.lapis], [.40, .42, t.lapis], [.46, .50, t.gold], [.30, .72, t.gold], [.20, .95, t.gold], [.19, 2.5, t.gold], [.19, H - 1.4, t.gold]], N, 1);
    // 细柱缠宝：一节一节，每节上下金箍、箍上一圈雕出来的小莲瓣，节身嵌着绕上去的宝珠
    const gems = [t.ruby, t.lapis, 0x2f8f6c, t.ruby, t.lapis, 0x2f8f6c, t.ruby], S = low ? 1 : 2; for (let i = 0; i < 7; i++) { const y0 = 2.9 + i * 1.34, c = gems[i], k = low ? 6 : 10; m.lathe(x, y0, z, [[.27, 0, c], [.29, .5, c], [.27, 1.0, c]], N, GEM); m.lathe(x, y0 - .30, z, [[.20, 0, t.gold], [.34, .06, t.gold], [.36, .13, t.gold], [.30, .18, t.gold], [.33, .24, t.gold], [.27, .31, t.gold]], N, 1);
      for (let q = 0; q < k; q++) for (const up of [1, -1]) { const w = (q + (up > 0 ? 0 : .5)) / k * TAU, d = PI / k * .86, Y = up > 0 ? y0 - .02 : y0 + 1.03, P = (a, r, h) => [x + cos(w + a) * r, Y + h * up, z + sin(w + a) * r]; m.tri(P(-d, .30, 0), P(d, .30, 0), P(0, .37, .13), rgb(t.gold), rgb(t.gold), rgb(t.pale), 1); m.tri(P(-d, .30, 0), P(0, .37, .13), P(0, .30, .27), rgb(t.gold), rgb(t.pale), rgb(t.gold), 1); m.tri(P(d, .30, 0), P(0, .30, .27), P(0, .37, .13), rgb(t.gold), rgb(t.gold), rgb(t.pale), 1); }
      for (let q = 0; q < 7 * S; q++) { const f = q / (7 * S), w = (f + i) * TAU * 1.0; m.lathe(x + cos(w) * .30, y0 + .06 + f * .86, z + sin(w) * .30, [[.01, -.05, 0xfff2d4], [.055, 0, 0xfff2d4], [.01, .05, 0xfff2d4]], low ? 4 : 6, SOFT); } }
    m.lathe(x, H - 1.4, z, [[.2, 0, t.gold], [.44, .5, t.crystal], [.3, .95, t.crystal], [.02, 1.7, t.gold]], N, GEM); }
  const ring = (r, h, w = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU; return [cos(a) * r, h + w * abs(sin(a * 8)), sin(a) * r]; }), band = (A, B, lo, hi, s, k0 = 1, k1 = 1) => { for (let i = 0; i < n; i++) m.quad(A[i + 1], A[i], B[i], B[i + 1], rgb(lo, k0), rgb(hi, k1), s); };
  band(ring(R * 1.03, y - .1, .7), ring(R, y + 1.05), t.rose, t.coral, SOFT, 1.0, .95); band(ring(R * 1.05, y + .5, .35), ring(R * 1.01, y + 1.3), t.jade, t.crystal, SOFT); band(ring(R, y + 1.2), ring(R * 1.07, y + 1.4), t.gold, t.gold, 1); band(ring(R * 1.07, y + 1.4), ring(R * 1.05, y + 1.75), t.gold, t.gold, 1); band(ring(R * 1.05, y + 1.75), ring(R * .7, y + 2.5), t.coral, t.coral, ROOF); band(ring(R * .72, y + 2.45), ring(R * .72, y + 2.8), t.gold, t.gold, 1); band(ring(R * .70, y + 2.8), ring(R * .3, y + 3.7), t.gold, t.gold, ROOF); m.lathe(0, y + 3.65, 0, [[R * .3, 0, t.gold], [.3, .4, t.gold], [.75, 1.1, t.crystal], [.6, 1.7, t.crystal], [.02, 3, t.gold]], 16, 1);
  // 藻井（朝下）：光从莲台往上照，越往中间越亮；颜色超过 1 的自己发光
  const inner = [[R * .99, y + 1.05, t.gold, 1.0], [R * .82, y + 1.2, t.gold, 1.3], [R * .80, y + 1.32, 0x4a7fc4, .85], [R * .62, y + 1.42, 0x4a7fc4, 1.0], [R * .60, y + 1.56, t.gold, 1.2], [R * .42, y + 1.7, 0xe88f7c, 1.05], [R * .40, y + 1.82, t.gold, 1.3], [R * .18, y + 1.95, 0xffd68a, 1.25], [.02, y + 1.98, 0xffd68a, 1.3]];
  for (let j = 1; j < inner.length; j++) band(ring(inner[j - 1][0], inner[j - 1][1]), ring(inner[j][0], inner[j][1]), inner[j][2], inner[j][2], SOFT, inner[j - 1][3], inner[j][3]);
  for (const [r0, r1, h, k, c, c2] of [[R * .60, R * .97, y + 1.12, 24, 0xfff0c8, 0xf2a08c], [R * .40, R * .74, y + 1.40, 16, 0xffe9c0, 0xffffff], [R * .16, R * .44, y + 1.66, 12, 0xffd98a, 0xfff6e0]]) for (let i = 0; i < k; i++) { const a = i / k * TAU, w = PI / k * .84, P = (q, r, d) => [cos(a + q) * r, h - d, sin(a + q) * r], A = rgb(c, 1.08), B = rgb(c2, .94), D = rgb(c2, .70), pts = [[0, 0], [.55, .16], [1, .42], [.82, .68], [.42, .88], [0, 1], [-.42, .88], [-.82, .68], [-1, .42], [-.55, .16]].map(([q, e]) => P(q * w, r0 + (r1 - r0) * e, .04)), up = [.12, .5, .86].map((e) => P(0, r0 + (r1 - r0) * e, .24 - e * .08)); for (let q = 0; q < 10; q++) { const n = (q + 1) % 10, g = (j) => up[j < 2 || j > 8 ? 0 : j < 4 || j > 6 ? 1 : 2]; m.tri(pts[q], pts[n], g(q), q < 1 || q > 8 ? D : B, n < 1 || n > 8 ? D : B, A, SOFT); if (g(q) !== g(n)) m.tri(g(q), pts[n], g(n), A, B, A, SOFT); } }
  m.lathe(0, y + .7, 0, [[.02, 0, 0xfff2d0, 1.7], [.42, .28, 0xfff2d0, 1.7], [.5, .62, 0xfff2d0, 1.6], [.3, 1, t.gold], [.2, 1.3, t.gold]], N, SOFT);
  const S = low ? 16 : 32; for (let i = 0; i < S; i++) { const a = (i + .5) / S * TAU, r = i % 2 ? R * .98 : R * .86, long = i % 2 ? 4 : 6; for (let k = 0; k < long; k++) m.lathe(cos(a) * r, y + .85 - k * .24, sin(a) * r, [[.01, 0, k === long - 1 ? t.ruby : 0xfff4dc], [.075, .08, k === long - 1 ? t.ruby : 0xfff4dc], [.01, .17, 0xfff4dc]], low ? 3 : 5, k === long - 1 ? GEM : SOFT); } // 垂珠
  return m;
}

// ---------- 天乐：「常作天樂」，不鼓自鸣。各长约 2.6 米（设计），后面拖着飘带 ----------
const ribbons = (m, list) => { for (const [x, y, z, len, hue, dir] of list) { const n = 14, P = (i, s) => { const k = i / n, w = .15 * (1 - k * .55); return [x + dir * (k * len * .5 + .35 * sin(k * 7)) + s * w * cos(k * 5), y - .2 - k * len * .86, z + .34 * sin(k * 6 + x) + s * w * sin(k * 5)]; }; for (let i = 0; i < n; i++) m.quad(P(i, -1), P(i, 1), P(i + 1, 1), P(i + 1, -1), rgb(hue, 1), rgb(hue, .92), SOFT); } };
export function pipa() { // 琵琶：梨形的身，长颈，曲项，四轴四弦；斜着浮
  const m = new Mould(), R = (y) => y < 1.35 ? .60 * sin(PI * min(1, (y + .04) / 1.75) ** .72) : max(.085, .30 - (y - 1.35) * .55), n = 14, ys = Array.from({ length: 13 }, (_, i) => i / 12 * 1.75); const wood = rgb(0xc4552f), face = rgb(0xf6d598), P = (y, a) => { const r = R(y); return [cos(a) * r, y, sin(a) * r * (sin(a) > 0 ? .42 : .06)]; };
  for (let i = 1; i < ys.length; i++) for (let k = 0; k < n; k++) { const a = k / n * TAU, b = (k + 1) / n * TAU, f = sin((a + b) / 2) < 0; m.quad(P(ys[i - 1], b), P(ys[i - 1], a), P(ys[i], a), P(ys[i], b), f ? face : wood, f ? face : wood, f ? SOFT : GEM); }
  box(m, -.075, 1.65, -.05, .075, 2.45, .07, t.gold); box(m, -.07, 2.36, -.02, .07, 2.46, .5, t.gold); for (let i = 0; i < 4; i++) box(m, -.30, 2.40, .10 + i * .11, .30, 2.45, .15 + i * .11, t.lapis, { s: GEM }); for (let i = 0; i < 4; i++) { const x = -.045 + i * .03; box(m, x - .007, .28, -.085, x + .007, 2.4, -.075, 0xfffbe8, { s: SOFT, open: true }); } box(m, -.20, .24, -.09, .20, .33, -.04, t.gold); for (const s of [-1, 1]) m.lathe(s * .2, .95, -.055, [[.075, 0, t.lapis], [.001, .01, t.lapis]], 8, GEM); m.tube([V(-.32, .72, -.055), V(0, .86, -.06), V(.32, .72, -.055)], [.028, .04, .028], t.coral, 4, GEM);
  tilt(m, -.5); ribbons(m, [[0, .2, .1, 3.2, 0xf08a72, 1], [0, .3, .1, 2.6, 0x7fc8c0, -1]]); return m; }
export function sheng() { // 笙：圆的斗，一把长短不齐的竹管，弯的吹嘴
  const m = new Mould(); m.lathe(0, 0, 0, [[.10, 0, t.gold], [.34, .12, t.coral], [.50, .34, t.coral], [.48, .52, t.gold], [.36, .56, t.gold]], 16, GEM); const n = 11; for (let i = 0; i < n; i++) { const a = i / n * TAU + .2, h = 1.15 + .95 * abs(cos(a * .5)) ** 1.3, x = cos(a) * .35, z = sin(a) * .35, c = i % 2 ? 0x8fbf6a : 0xe8c46a; m.lathe(x, .5, z, [[.062, 0, c], [.062, h * .55, c], [.075, h * .56, t.gold], [.062, h * .60, c], [.062, h, c], [.074, h + .02, t.gold], [.055, h + .07, t.gold]], 7, GEM); } m.lathe(0, 1.0, 0, [[.43, 0, t.ruby], [.45, .05, t.ruby], [.43, .10, t.ruby]], 18, GEM); m.tube([V(.36, .32, 0), V(.70, .34, 0), V(.92, .58, 0), V(.98, .86, 0)], [.10, .085, .07, .08], t.gold, 7, 1);
  tilt(m, .28); ribbons(m, [[0, 0, 0, 3.0, 0x86b4ee, 1], [0, 0, .1, 2.4, 0xf6d070, -1]]); return m; }
export function drum() { // 鼓：两头大中间细的腰鼓，两面皮，绷着绳
  const q = new Mould(), m = new Mould(), n = 18; q.lathe(0, -1.05, 0, [[.56, 0, t.coral], [.50, .34, t.coral], [.24, .92, t.gold], [.20, 1.05, t.gold], [.24, 1.18, t.gold], [.50, 1.76, t.coral], [.56, 2.1, t.coral]], n, GEM); for (const s of [-1, 1]) { q.lathe(0, s * 1.05, 0, [[.64, -.05, t.gold], [.68, 0, t.gold], [.64, .05, t.gold]], n, 1); q.lathe(0, s * 1.05, 0, [[.62, s * .03, 0xfff0d2], [.20, s * .05, 0xfff0d2], [.18, s * .055, t.ruby], [.001, s * .06, t.ruby]], n, SOFT); } for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + .5) / 12 * TAU; for (const [y0, y1, a0, a1] of [[-1.0, 0, a, b], [0, 1.0, b, a + TAU / 12]]) q.tube([V(cos(a0) * (y0 ? .64 : .30), y0, sin(a0) * (y0 ? .64 : .30)), V(cos(a1) * (y1 ? .64 : .30), y1, sin(a1) * (y1 ? .64 : .30))], [.018, .018], 0xfff0c8, 3, SOFT); }
  for (let i = 0; i < q.p.length; i += 3) { m.p.push(q.p[i], q.p[i + 2], -q.p[i + 1]); m.n.push(q.n[i], q.n[i + 2], -q.n[i + 1]); } m.c = q.c; m.s = q.s; ribbons(m, [[0, -.5, .5, 2.8, 0xf4a3b4, 1], [0, -.5, -.5, 2.8, 0x8fd0a4, -1]]); return m; }
function tilt(m, a) { const c = cos(a), s = sin(a); for (const k of ['p', 'n']) for (let i = 0; i < m[k].length; i += 3) { const [x, y] = [m[k][i], m[k][i + 1]]; m[k][i] = x * c - y * s; m[k][i + 1] = x * s + y * c; } }
