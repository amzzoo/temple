// 静山寺 · 唐招提寺的房子（#777）。位置、开间、台基只从 shared/toshodaiji.js 读。
// 南大门、中门、回廊、筑地塀、戒坛在这里；金堂、讲堂、经藏、宝藏在 toshodaiji-hall.js（Codex 的 T1–T3）；东塔先用现成的构件按同尺寸放着（占位），T4 到了整座换掉。
// 唐式：柱粗，斗拱疏朗，屋面缓；门扇是整板的，窗是直棂（连子窗）。朱是土朱，褪了一半（设计）。
import * as T from '../vendor/three.module.min.js';
import { Batch, bx, stack, round, slab, sheet, sweep, place, shadeIn } from './foguang-kit.js';
import { Site, roof, roofOn, roofShape, plinth, step, edges, C as K } from './jingshansong-wood.js';
import { KONDO, CHUMON, NANDAIMON, CORRIDOR, SPANS, PAGODA, KAIDAN, YARD } from '../shared/toshodaiji.js';

const { PI, abs, min, max, round: near } = Math, HALF = PI / 2;
export const C = { red: 0x9a4a30, dark: 0x6b3322, wood: 0xa65c3a, pale: 0xb98a5e, lime: 0xe4dccb, stone: 0xb0a68f, slab: 0xaba28d, tile: 0x6c6d69, clay: 0xb89b70, raw: 0x8a7358, fresh: 0xa8452a, plain: 0x9d7b55, bronze: 0x4c5a4c };
export function site(low) { const S = new Site(low); S.tri = []; S.reach = []; return S; }

// ---------- 斗拱：大斗、一根肘木、三个斗，不出跳（金堂以外都用它）。x 顺墙，y 从柱头算 ----------
export const TRI = .72;
export function triad(low) {
  const b = new Batch(), dou = (x, y, w, h) => b.put(stack(low ? [[0, w * .38], [h, w / 2]] : [[0, w * .35], [h * .45, w / 2], [h, w / 2]]), C.dark, place(x, y, 0)), l = .74, h = .25;
  dou(0, 0, .5, .27); b.put(low ? new T.BoxGeometry(2 * l - .1, h, .2).translate(0, h / 2, 0) : slab([[-l + .2, 0], [l - .2, 0], [l - .06, .06], [l, .16], [l, h], [-l, h], [-l, .16], [-l + .06, .06]], .2, .008), C.red, place(0, .21, 0));
  for (const x of [-.6, 0, .6]) dou(x, .46, .29, .2); return shadeIn(b.build(), .08, .45);
}

// ---------- 柱、枋、墙、门、窗 ----------
// 圆柱：下面三分之二一样粗，上面三分之一收进去；石础是圆的，微微鼓起
export function pillar(S, x, z, y, h, r, c = C.red, { base = true, seg = 14 } = {}) {
  if (base) S.stone.put(round([[r * 1.72, 0], [r * 1.66, .05], [r * 1.24, .10], [0, .10]], S.low ? 10 : 20), C.stone, place(x, y, z));
  S.wood.put(round([[r, base ? .09 : 0], [r, h * .667], [r * .965, h * .80], [r * .90, h * .92], [r * .82, h]], S.low ? 8 : seg), c, place(x, y, z), { wobble: .05 });
}
const bar = (S, k, x0, x1, y0, y1, z0, z1, c, r = .012) => S[k].put(bx(x1 - x0, y1 - y0, z1 - z0, S.low ? 0 : r), c, place((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
// 下面几样都在一面墙的坐标里：x 顺墙（中间是 0），z 朝外，y 从地面算；w 是两柱中间的净宽，h 是到枋底的高
const wallIn = (S, w, h) => { bar(S, 'wall', -w / 2, w / 2, .1, h, -.08, .08, C.lime, 0); for (const y of [.02, h * .52]) bar(S, 'wood', -w / 2, w / 2, y, y + .2, -.13, .13, C.red); };
function windowIn(S, w, h) { // 连子窗：直立的方木条，斜着放
  const y0 = h * .34, y1 = h * .86, n = max(3, near((w - .3) / (S.low ? .24 : .17))); bar(S, 'wall', -w / 2, w / 2, .1, y0, -.08, .08, C.lime, 0); bar(S, 'wall', -w / 2, w / 2, y1, h, -.08, .08, C.lime, 0); bar(S, 'wood', -w / 2, w / 2, .02, .2, -.13, .13, C.red);
  for (const y of [y0, y1]) bar(S, 'wood', -w / 2, w / 2, y - .09, y + .09, -.14, .14, C.red); for (const s of [-1, 1]) bar(S, 'wood', s * (w / 2 - .08) - .08, s * (w / 2 - .08) + .08, y0, y1, -.13, .13, C.red);
  for (let i = 0; i < n; i++) S.wood.put(new T.BoxGeometry(S.low ? .1 : .075, y1 - y0, S.low ? .1 : .075), C.wood, place(-w / 2 + .16 + (w - .32) * (i + .5) / n, (y0 + y1) / 2, 0, PI / 4));
}
// 两扇板门，挂在宽 w 的门洞里，高 H，一扇 l 宽：几块竖板，背后几道穿带。往里开着（贴着柱子），shut 就关着
export function leaves(S, w, H, l, c = C.wood, shut = false) {
  for (const s of [-1, 1]) S.at(shut ? place(s * (w / 2 - .16), .13, 0, s > 0 ? PI : 0) : place(s * (w / 2 - .14), .02, -.14, HALF), () => {
    const n = 4, h = H - .13; for (let i = 0; i < n; i++) bar(S, 'wood', l * i / n + .004, l * (i + 1) / n - .004, 0, h, -.045, .045, c, .006); if (!S.low) for (const y of [.1, .36, .64, .88]) for (const q of [-1, 1]) bar(S, 'wood', .04, l - .04, h * y, h * y + .13, q > 0 ? .045 : -.085, q > 0 ? .085 : -.045, C.dark, 0);
  });
}
// 板门：框、地栿，两扇往里开着（贴着柱子）；shut 就关着
function doorIn(S, w, h, { shut = false, c = C.wood, leaf = 9 } = {}) {
  const top = h * .86, a = w / 2, l = min(leaf, a - .16); bar(S, 'wall', -a, a, top, h, -.07, .07, C.lime, 0); bar(S, 'wood', -a, a, top - .22, top, -.15, .15, C.red); bar(S, 'wood', -a, a, .0, .13, -.15, .15, C.red); for (const s of [-1, 1]) bar(S, 'wood', s * (a - .08) - .08, s * (a - .08) + .08, .1, top, -.14, .14, C.red);
  leaves(S, w, top - .24, l, c, shut);
}
const PANEL = { wall: wallIn, window: windowIn, door: doorIn, shut: (S, w, h) => doorIn(S, w, h, { shut: true }) };
const faces = (bays, deep, hw, hd) => [[place(0, 0, hd), bays, 'f'], [place(0, 0, -hd, PI), bays, 'b'], [place(hw, 0, 0, HALF), deep, 'r'], [place(-hw, 0, 0, -HALF), deep, 'l']];
// 一层房身：四面的柱、头贯、三斗、桁、墙。fill(面, 第几间) → 哪一种；回来的是桁的上皮，屋面从这里算
function body(S, { bays, deep, h, r, y, fill, c = C.red, base = true, posts = true, between = 1 }) {
  const X = edges(bays), Z = edges(deep), hw = X.at(-1), hd = Z.at(-1), top = y + h;
  if (posts) { for (const s of [-1, 1]) { for (const x of X) pillar(S, x, s * hd, y, h, r, c, { base, seg: 12 }); for (const z of Z.slice(1, -1)) pillar(S, s * hw, z, y, h, r, c, { base, seg: 12 }); } }
  for (const [m, l, f] of faces(bays, deep, hw, hd)) S.at(m, () => {
    const E = edges(l), a = E.at(-1), b = r * .85; bar(S, 'wood', -a - .28, a + .28, top - .34, top - .06, -b * .6, b * .6, c); bar(S, 'wall', -a, a, top, top + TRI, -.07, .05, C.lime, 0); bar(S, 'wood', -a - .62, a + .62, top + TRI - .06, top + TRI + .2, -.13, .13, c);
    E.forEach((x, i) => { S.mark('tri', place(x, top - .02, 0)); if (i && between) { const q = (E[i - 1] + x) / 2; bar(S, 'wood', q - .1, q + .1, top - .06, top + TRI - .06, -.1, .1, c, 0); S.wood.put(stack([[0, .11], [.18, .16]]), C.dark, place(q, top + TRI - .26, 0)); } });
    l.forEach((w, i) => { const k = fill?.(f, i, l.length); if (PANEL[k]) S.at(place((E[i] + E[i + 1]) / 2, y, 0), () => PANEL[k](S, w - 1.7 * r, h - .34)); });
  });
  return { hw, hd, out: 0, y: top + TRI + .2 };
}
// 踏道：从 z0 往 +z 走下去 n 级；两边有石的垂带
export function flight(S, half, z0, n, t, y1) {
  const r = y1 / n, cut = max(2, near(half / .95)); for (let i = 0; i < n; i++) for (let k = 0; k < cut; k++) step(S, 2 * half / cut - .012, r + .06, t + .05, place(-half + 2 * half / cut * (k + .5), y1 - r * i - (r + .06) / 2 - r * .5, z0 + t * (i + .5)));
  for (const s of [-1, 1]) S.stone.put(slab([[0, -.1], [0, y1 + .03], [-.24, y1 + .03], [-n * t - .1, .10], [-n * t - .1, -.1]], .34, .015), C.stone, place(s * (half + .18), 0, z0, HALF));
}
export const base = (S, x0, x1, z0, z1, y, h = y + .25, cut) => plinth(S, x0, x1, z0, z1, h, { y, floor: C.slab, c: C.stone, cut });

// ---------- 中门、南大门：五间两进的八脚门，中间三间开着，切妻顶 ----------
export function* gate(S, k) {
  const X = edges(k.bays), y = k.y, o = k.out; let b; S.at(place(0, 0, k.z), () => { b = body(S, { bays: k.bays, deep: k.deep, h: k.column, r: k.r, y, fill: (f) => (f === 'l' || f === 'r' ? 'wall' : null) }); }); yield;
  S.at(place(0, 0, k.z), () => {
    base(S, -k.hw - k.side, k.hw + k.side, -k.hd - o, k.hd + o, y); for (const r of [0, PI]) S.at(place(0, 0, 0, r), () => flight(S, k.step, k.hd + o, k.n, k.tread, y));
    X.slice(1, -1).forEach((x) => pillar(S, x, 0, y, k.column + .3, k.r)); k.bays.forEach((w, i) => S.at(place((X[i] + X[i + 1]) / 2, y, 0), () => PANEL[i % 4 ? 'door' : 'wall'](S, w - 1.7 * k.r, k.column - .34, { leaf: 1.75 }))); bar(S, 'wood', -k.hw, k.hw, y + k.column - .34, y + k.column - .04, -.16, .16, C.red); bar(S, 'wall', -k.hw, k.hw, y + k.column - .04, y + k.column + 1.5, -.06, .06, C.lime, 0);
    for (const x of X) { bar(S, 'wood', x - .14, x + .14, y + k.column + .02, y + k.column + .40, -k.hd, k.hd, C.red); for (const s of [-1, 1]) S.wood.put(slab([[-.42, 0], [.42, 0], [.20, .5], [-.20, .5]], .2, .01), C.red, place(x, y + k.column + .4, s * k.hd * .5, HALF)); }
  }); yield;
  S.at(place(0, 0, k.z), () => roof(S, roofOn(b, { reach: 1.75, pitch: .47, lift: .35 }), { wall: 1.75, inside: true, ridge: 1 }));
}

// ---------- 沿一条折线走的两坡瓦顶：转角对接；回廊、筑地塀共用 ----------
// pts：[[x, z], …]；half 出檐到哪里；rise 起多高；eave 檐口的高；fine：檐头瓦、椽
function longRoof(S, pts, half, eave, rise, { fine = true, wood = true, ridge = .34, thick = .13 } = {}) {
  const n = pts.length, dir = pts.slice(1).map(([x, z], i) => { const a = x - pts[i][0], b = z - pts[i][1], l = Math.hypot(a, b); return [a / l, b / l]; }), side = pts.map((_, i) => { const a = dir[max(0, i - 1)], b = dir[min(n - 2, i)], x = -(a[1] + b[1]), z = a[0] + b[0], l = 2 / (x * x + z * z); return [x * l, z * l]; });
  const at = (i, d, v) => [pts[i][0] + side[i][0] * d, v, pts[i][1] + side[i][1] * d], curve = (q) => rise * (.76 * q + .24 * q * q);
  for (let i = 0; i < n - 1; i++) for (const s of [-1, 1]) {
    const [ux, uz] = dir[i], sx = -uz * s, sz = ux * s, skin = (k, d, c, up, m) => { const g = sheet((u, v) => { const w = half * (1 - v), a = at(i, s * w, 0), b = at(i + 1, s * w, 0); return [a[0] + (b[0] - a[0]) * u, eave + curve(v) - d, a[2] + (b[2] - a[2]) * u]; }, 1, m, [1, 1], [0, up, 0]), p = g.attributes.position; for (let j = 0; j < p.count; j++) g.attributes.uv.setXY(j, p.getX(j) * ux + p.getZ(j) * uz, half - abs((p.getX(j) - pts[i][0]) * sx + (p.getZ(j) - pts[i][1]) * sz)); S[k].put(g, c, null, { keepUv: true, wobble: 0 }); g.dispose(); };
    skin('roof', 0, K.tile, 1, S.low ? 2 : 4); if (wood) skin('wood', thick, C.pale, -1, S.low ? 1 : 2);
    const a = at(i, s * half, eave), b = at(i + 1, s * half, eave); S.roof.put(sheet((u, v) => [a[0] + (b[0] - a[0]) * u, eave + .015 - v * thick * 1.15, a[2] + (b[2] - a[2]) * u], 1, 1, [2, .1], [sx, 0, sz]), 0x5f625f, null, { wobble: 0 });
    if (!fine) continue; const A = a[0] * ux + a[2] * uz, L = b[0] * ux + b[2] * uz - A, slope = curve(1 / half), back = new T.Vector3(-sx, slope, -sz), len = back.length(), up = new T.Vector3(), sd = new T.Vector3(); back.normalize(); sd.crossVectors(back, up.set(0, 1, 0)).normalize(); up.crossVectors(sd, back);
    const t0 = Math.ceil(A / .4), t1 = Math.floor((A + L) / .4); for (let t = t0; t <= t1; t++) { const q = t * .4 - A; S.tiles.push(new T.Matrix4().makeBasis(back, up, sd).setPosition(a[0] + ux * q, eave + .01, a[2] + uz * q)); }
    const gap = S.low ? .8 : .5, reach = 1.25, m = Math.floor(L / gap); for (let t = 0; t <= m; t++) { const q = L / 2 + (t - m / 2) * gap; S.rafters.push(new T.Matrix4().makeBasis(back.clone().multiplyScalar(-reach * len), up, sd.clone().negate()).setPosition(a[0] + ux * q - sx * reach, eave - .13 + slope * reach, a[2] + uz * q - sz * reach)); }
  }
  S.roof.put(sweep(pts.map(([x, z]) => [x, eave + rise, z]), [[-.15, -.12], [-.15, ridge * .8], [-.07, ridge], [.07, ridge], [.15, ridge * .8], [.15, -.12]]), K.ridge);
}

// ---------- 回廊：中间一道墙，两边各一条走道 ----------
export function* corridor(S) {
  const c = CORRIDOR, { y, h, r, aisle: a } = c, w = a + c.out, x0 = c.from, top = y + h, mid = top + 1.12, outX = c.x + a;
  for (const s of [-1, 1]) {
    const at = (f) => S.at(place(0, 0, 0, 0, 0, 0, [s, 1, 1]), f), pad = (xa, xb, za, zb) => { S.stone.put(bx(xb - xa, .5, zb - za, .03), C.stone, place((xa + xb) / 2, y - .25, (za + zb) / 2)); S.quad('floor', [[xa + .32, y + .004, zb - .32], [xb - .32, y + .004, zb - .32], [xb - .32, y + .004, za + .32], [xa + .32, y + .004, za + .32]], [[xa, -zb], [xb, -zb], [xb, -za], [xa, -za]], C.slab); };
    at(() => { pad(x0 + 1.2, c.x + w, c.z0 - w, c.z0 + w); pad(c.x - w, c.x + w, c.z0 + w - .64, c.z1 - w + .64); pad(c.to, c.x + w, c.z1 - w, c.z1 + w); const n = c.steps, t = c.climb / n, H = KONDO.y - y; for (let i = 0; i < n; i++) S.stone.put(bx(t + .03, H * (n - i) / (n + 1) + .1, 2 * w, .02), C.stone, place(KONDO.px + t * (i + .5), y + H * (n - i) / (n + 1) / 2 - .05, c.z0)); });
    const post = (x, z, long) => at(() => { pillar(S, x, z, y, h, r, C.red, { seg: 10 }); S.wood.put(stack([[0, .15], [.1, .21], [.24, .21]]), C.dark, place(x, top - .02, z)); if (long) S.wood.put(bx(long === 'z' ? .17 : 1.1, .19, long === 'z' ? 1.1 : .17, .01), C.red, place(x, top + .3, z)); });
    // 墙的一段段：从 a 到 b；每隔一间有连子窗
    const wall = (ax, az, bx_, bz, i) => at(() => S.at(place((ax + bx_) / 2, y, (az + bz) / 2, Math.atan2(-(bz - az), bx_ - ax)), () => { const l = Math.hypot(bx_ - ax, bz - az); (i % 2 ? windowIn : wallIn)(S, l - 2 * r, h - .05); bar(S, 'wood', -l / 2, l / 2, h - .05, h + .19, -.11, .11, C.red); bar(S, 'wall', -l / 2, l / 2, h + .19, 1.02 + h, -.06, .06, C.lime, 0); }));
    const row = (pts, inner) => { for (const p of pts) post(...p, inner); }, beam = (xa, za, xb, zb) => at(() => { const l = Math.hypot(xb - xa, zb - za); S.at(place((xa + xb) / 2, 0, (za + zb) / 2, Math.atan2(-(zb - za), xb - xa)), () => { bar(S, 'wood', -l / 2 - .2, l / 2 + .2, top - .30, top - .06, -.09, .09, C.red); bar(S, 'wood', -l / 2 - .5, l / 2 + .5, top + .37, top + .57, -.1, .1, C.red); }); });
    const cross = (x, z, dx, dz) => at(() => S.at(place(x, 0, z, dz ? HALF : 0), () => { bar(S, 'wood', -a, a, top + .18, top + .42, -.1, .1, C.red); })); // 过梁
    const I = SPANS, zi0 = c.z0 + a, zi1 = c.z1 - a, zo0 = c.z0 - a, zo1 = c.z1 + a, xi = c.x - a;
    row(I.arm.map((x) => [x, zi0]), 'x'); row(I.side.slice(1).map((z) => [xi, z]), 'z'); row(I.south.slice(0, -1).map((x) => [x, zi1]), 'x'); row([...I.arm.map((x) => [x, zo0]), [c.x, zo0], [outX, zo0]], 'x'); row([[outX, c.z0], ...I.side.map((z) => [outX, z]), [outX, c.z1]], 'z'); row([...I.south.map((x) => [x, zo1]), [c.x, zo1], [outX, zo1]], 'x'); yield;
    beam(x0, zi0, xi, zi0); beam(xi, zi0, xi, zi1); beam(c.to, zi1, xi, zi1); beam(x0, zo0, outX, zo0); beam(outX, zo0, outX, zo1); beam(c.to, zo1, outX, zo1);
    for (const x of I.arm) cross(x, c.z0, 0, 1); for (const z of I.side) cross(c.x, z, 1, 0); for (const x of I.south) cross(x, c.z1, 0, 1); yield;
    const W = [[x0, c.z0], ...I.arm.map((x) => [x, c.z0]), [c.x, c.z0], ...I.side.map((z) => [c.x, z]), [c.x, c.z1], ...I.south.slice().reverse().map((x) => [x, c.z1]), [c.to, c.z1]]; W.forEach((p, i) => { if (i) { at(() => pillar(S, ...p, y, h + .05, r, C.red, { seg: 8, base: false })); wall(...W[i - 1], ...p, i); } }); yield;
    longRoof(S, [[s * (x0 - .5), c.z0], [s * c.x, c.z0], [s * c.x, c.z1], [s * (c.to + .02), c.z1]], a + 1.15, top + .26, 1.95); yield;
  }
}
// ---------- 筑地塀：一层层夯起来的土墙，瓦顶；从南大门两边绕寺一周（设计） ----------
export function* precinct(S) {
  const Y = YARD, w = Y.wall, z = NANDAIMON.z, g = NANDAIMON.hw + NANDAIMON.side * .55, H = 2.75; for (const s of [-1, 1]) {
    const x = s < 0 ? Y.x0 - w : Y.x1 + w, pts = [[s * g, z], [x, z], [x, Y.z0 - w], [s < 0 ? 0 : -.01, Y.z0 - w]]; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); S.at(place((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0])), () => { S.stone.put(new T.BoxGeometry(l + 1.5, .5, 1.5), C.stone, place(0, 0, 0)); S.wall.put(stack([[.2, l / 2 + .6, .6], [H, l / 2 + .5, .5]]), C.clay, null, { shade: (_x, v) => .86 + .1 * (v > 1) }); if (!S.low && i < 2) for (const v of [.85, 1.5, 2.15]) S.wall.put(new T.BoxGeometry(l + 1, .03, 1.18 - v * .04), 0x9d8259, place(0, v, 0)); }); }
    longRoof(S, pts, .98, H + .04, .5, { fine: false, wood: false, ridge: .26, thick: .1 }); yield;
  }
}

// ---------- 东塔（占位）：五层，方三间，新立的木头；相轮。层数是设计 ----------
export function* pagoda(S) {
  const p = PAGODA, m = place(p.x, 0, p.z), top = 3.55; S.at(m, () => { base(S, -p.half, p.half, -p.half, p.half, p.y); for (let i = 0; i < 4; i++) S.at(place(0, 0, 0, i * HALF), () => flight(S, 1.5, p.half, 4, .34, p.y)); }); yield;
  for (let i = 0; i < 5; i++) { const w = 2.05 - .17 * i, y = p.y + i * top, last = i === 4, hw = w * 1.5; let b; S.at(m, () => { b = body(S, { bays: [w, w, w], deep: [w, w, w], h: i ? 1.95 : 2.95, r: .2, y: i ? y + .45 : y, c: C.fresh, base: !i, between: 0, fill: (_f, k) => (k === 1 ? 'shut' : i ? 'wall' : 'window') }); }); yield;
    S.at(m, () => { const reach = 2.0 - .06 * i, B = hw + reach; roof(S, last ? roofOn({ ...b, hd: b.hd, hw: b.hw + .02 }, { reach, pitch: .5, hip: B - .01, lift: .34, corner: 3 }) : roofOn(b, { reach, run: B, rise: B * .42, depth: reach + .30, lift: .34, corner: 3 }), { wall: reach, side: false, ends: false, ridge: .7 });
      if (i) { const q = hw + .5, v = y + .45; for (let f = 0; f < 4; f++) S.at(place(0, 0, 0, f * HALF), () => { bar(S, 'wood', -q, q, v - .12, v, q - .3, q, C.fresh, 0); for (const u of [.32, .62]) bar(S, 'wood', -q - .1, q + .1, v + u, v + u + .08, q - .14, q - .06, C.fresh, 0); for (let k = -3; k <= 3; k++) bar(S, 'wood', k * q / 3 - .04, k * q / 3 + .04, v, v + .62, q - .14, q - .06, C.fresh, 0); }); } }); yield; }
  S.iron.within(m, () => { const y = 20.95, d = (l, n = 14) => S.iron.put(round(l, S.low ? 8 : n), C.bronze, place(0, y, 0)); S.iron.put(stack([[0, .62], [.42, .62], [.46, .68], [.54, .68]]), C.bronze, place(0, y - .5, 0)); d([[.55, 0], [.5, .24], [.3, .42], [.16, .46]]); d([[.05, .4], [.05, 4.55]], 6); for (let i = 0; i < 9; i++) { const r = .52 - .026 * i, v = .75 + .33 * i; d([[r - .1, v], [r, v], [r, v + .09], [r - .1, v + .09], [r - .1, v]]); for (let k = 0; !S.low && k < 2; k++) S.iron.put(new T.BoxGeometry(2 * r - .1, .04, .05), C.bronze, place(0, y + v + .04, 0, k * HALF)); } for (let k = 0; k < 4; k++) S.iron.put(slab([[.05, 3.75], [.34, 3.85], [.26, 4.02], [.36, 4.2], [.14, 4.36], [.05, 4.5]], .03, 0), C.bronze, place(0, y, 0, k * HALF)); S.iron.put(new T.SphereGeometry(.13, 10, 8), C.bronze, place(0, y + 4.62, 0)); });
}

// ---------- 戒坛：三层方的石台，低，四面有短的踏步；上面什么也没有 ----------
export function platform(S) {
  const k = KAIDAN; S.at(place(k.x, 0, k.z), () => { for (let i = 0; i < 3; i++) { const q = k.half - k.inset * i, y = k.rise * (i + 1); base(S, -q, q, -q, q, y, k.rise + .02); for (let f = 0; f < 4; f++) for (let j = 0; j < 2; j++) S.at(place(0, y - k.rise, 0, f * HALF), () => S.stone.put(bx(1.8, .167 * (2 - j), .3, .02), C.stone, place(0, .083 * (2 - j), q + .15 + .3 * j))); } });
}
