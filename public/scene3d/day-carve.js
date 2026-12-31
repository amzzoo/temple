// 静山寺 · 昼度树的高精度形体（#783）：只算数字，不碰画面，放在 worker 里算。材质 day-material.js，装起来 day-hero.js。
// 长阿含二十：「圍七由旬，高百由旬，枝葉四布五十由旬」「花葉繁茂如大寶雲」。枝往哪里伸、哪里有一团花云，照 traya-plants.js 的 dayTree 同一串随机数算，和远处那棵对得上，换时不跳。
// 设计：主干是几股拧在一起的，有树瘤、有根；大枝、分枝、小枝、花枝四级；五瓣花、花苞、叶的样子。不照哪一种真的树。
// 单位米，原点在树脚。树脚连根不出半径 2.2（shared/trayastrimsa.js 的 TREE.r）；枝、花离地 6 米以上。
import { Shape, TAU, add, clamp, cross, maps, mix, mul, smooth, sub, unit } from './carve-kit.js';
import { Crowd, flow, limb, reseed, rnd, span } from './tree-carve.js';

const { cos, sin, sqrt, hypot, round, max, min, abs, PI, exp } = Math;
export const HEIGHT = 30.2, REACH = 15.1, FOOT = 2.2, UNDER = 6.05, FLAT = .68, LAYERS = ['grain'], PARTS = ['wood', 'bloom', 'spray', 'bud', 'leaf', 'glow'];
const rise = (h) => h * (h > 0 ? FLAT : .34); // 云：上面鼓，底下平
const S = HEIGHT / 36, ink = { c: 0xffffff, k: 'metal' }, UP = [0, 1, 0];
const COUNT = { hi: { bloom: 370, spray: 1720, bud: 330, leaf: 1250, petals: 90 }, lo: { bloom: 90, spray: 480, bud: 70, leaf: 330, petals: 40 } };

// ---------- 骨架：主干、三十一根大枝、每根托着四团云（次序、随机数和 dayTree 一样） ----------
const TRUNK = [[0, 0, 0, 1.62], [.1, 1.2, 0, 1.34], [-.2, 4, .2, 1.16], [.4, 9, -.2, .98], [-.2, 15, .3, .74], [.2, 22, 0, .42], [0, 29, 0, .1]].map(([x, y, z, r]) => [x * S, y * S, z * S, r]);
export function bones() {
  reseed(23); const limbs = [], clouds = [];
  [[8, .92, 8], [13.5, .8, 8], [19, .64, 7], [24.5, .44, 5], [29.5, .22, 3]].forEach(([y, wide, n], t) => { for (let i = 0; i < n; i++) {
    const a = i / n * TAU + t * .8 + span(-.2, .2), R = 18 * wide * span(.8, 1), h = y + span(-1, 1.2), d = [cos(a), 0, sin(a)], b = span(-1.4, 1.4), bend = [-d[2] * b, 0, d[0] * b], out = (q, k, Y) => { const p = add(mul(d, R * q), bend, k); return [p[0], Y, p[2]]; }, mine = [];
    for (const [q, s, dy] of [[.94, 2.5, 1.2], [.66, 3, 1.5], [.4, 2.5, 1.7]]) { const p = out(q, .5, 0); clouds.push([p[0] + span(-.6, .6), h + dy, p[2] + span(-.6, .6), s * span(.85, 1.15)]); mine.push([clouds.length - 1, q]); }
    const c = a + span(.24, .34); clouds.push([cos(c) * R * .78, h + .9, sin(c) * R * .78, 2.1 * span(.85, 1.2)]); mine.push([clouds.length - 1, .62]);
    limbs.push({ t, a, path: [[0, y - 2.4, 0, .82 - t * .1], [...out(.3, 1, y - .6), .54 - t * .07], [...out(.62, .6, h - .2), .31 - t * .04], [...out(.9, 0, h + .7), .1]].map(([p, q, r, w]) => [p * S, q * S, r * S, w]), clouds: mine });
  } });
  clouds.push([0, 32.5, 0, 3], [1.6, 30.8, 1, 2.4], [-1.7, 31, -.8, 2.4]);
  const C = clouds.map((q) => q.map((v) => v * S)); reseed(51); for (const _ of C) rnd(); return { limbs, clouds: C, hues: C.map(() => Math.floor(rnd() * 5)) }; // 每团云的颜色也照场景里那一串
}

// ---------- 主干：七股拧着往上，股和股之间是深沟；几个树瘤；股脚往外撑成根 ----------
const STRANDS = 7, KNOTS = [[.6, 2.5, .56, .32], [2.9, 3.5, .46, .28], [4.7, 1.75, .46, .25], [1.9, 5.0, .5, .27], [5.5, 6.1, .6, .16], [3.8, 7.6, .5, .13]];
const turn = (y) => .2 * y - .004 * y * y, trunkAt = (y) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const c = (a + b) / 2; flow(TRUNK, c)[1] < y ? a = c : b = c; } return flow(TRUNK, (a + b) / 2); };
// 分枝的地方干鼓出来（也取自 B 版），大枝从鼓的地方顺着长出去，不是硬插上去的
const FORKS = [[6.9, .34], [9.3, .24], [13.9, .22], [18.5, .2]], swell = (y) => FORKS.reduce((k, [f, h]) => k + h * exp(-(((y - f) / (y < f ? 1.5 : 1)) ** 2)), 1);
function skin(a, at) {
  const y = at[1], p = [at[0], y, at[2], at[3] * swell(y)]; let f = a + turn(y); f += .16 * sin(f * 2 + 1) + .07 * sin(f * 3 - y * .3); const lobe = abs(sin(f * STRANDS / 2)) ** .62, fine = .5 + .5 * sin(f * STRANDS * 3 + sin(y * 1.7)), deep = mix(.42, .27, smooth(0, 9, y)), foot = exp(-y / .5) * .56 * lobe ** 1.6; let knot = 0;
  for (const [ka, ky, w, h] of KNOTS) { const e = abs(((a - ka) % TAU + TAU + PI) % TAU - PI) * p[3]; knot += h * exp(-(e * e + (y - ky) ** 2) / (w * w * .5)) * (1 + .22 * cos(hypot(e, y - ky) * 26)); }
  return [min(p[3] * (1 - deep * (1 - lobe)) + fine * .02 * p[3] + foot + knot, FOOT - .02 - hypot(p[0], p[2])), mix(.12, 1, smooth(.02, .8, lobe)), f * STRANDS / TAU];
}
function wood(low, B, hearts) {
  const m = new Shape(), N = (a, b) => (low ? b : a), top = TRUNK.at(-1)[1];
  m.tag('trunk', () => m.sheet(N(84, 28), N(46, 14), (u, v) => { const p = trunkAt(top * v ** 1.7), a = u * TAU, [r, ao, s] = skin(a, p); return { p: [p[0] + cos(a) * r, p[1], p[2] + sin(a) * r], uv: [s, p[1]], ao: ao * mix(1, .55, smooth(9, 20, p[1])) }; }, { ink, wrap: true }));
  m.tag('vines', () => { for (let i = 0; i < N(3, 0); i++) { // 外面再缠几股，从根一直缠到大枝
    const n = 21, y1 = 7.4 + i * .8, P = [], W = []; for (let k = 0; k <= n; k++) { const v = k / n, y = y1 * v ** 1.25, p = trunkAt(y), a = i / 3 * TAU + .5 - turn(y) * 1.9 + .2 * sin(v * 9 + i), r = min(skin(a, p)[0] * .97, FOOT - .24); P.push([p[0] + cos(a) * r, y, p[2] + sin(a) * r]); W.push(mix(.2, .07, v) * (1 + .18 * sin(v * 17 + i * 2)) * (v > .97 ? .3 : 1)); }
    m.tube(P, W, ink, 7, { ao: .85 }); } });
  // 根脊：十一道，从地上一直爬到干的半腰，越高越贴、越往一边拧（骨架取自 Codex 的 B 版，experiments/783-h1）
  m.tag('roots', () => { const n = N(11, 7); for (let i = 0; i < n; i++) { const a = i / n * TAU + .12 * sin(i * 5), at = (r, y, k, w) => { const c = trunkAt(max(0, y)), q = smooth(0, 3, y); return [c[0] * q + cos(a - k) * r, y, c[2] * q + sin(a - k) * r, w]; }; limb(m, [at(2.05, -.06, -.05, .08), at(1.74, .26, 0, .27), at(1.26, 1.15, .17, .36), at(1.03, 2.4 + i % 4 * .42, .36, .25), at(.86, 4.7, .5, .05)], N(9, 4), N(7, 4), ink, .95); } });
  // 大枝：从干里斜着起，曲着往外
  m.tag('limbs', () => { for (const [i, L] of B.limbs.entries()) { const P = L.path.map((p) => [...p]), c = trunkAt(P[0][1]); P[0][0] = c[0]; P[0][2] = c[2]; if (!L.t) P[0][1] = UNDER + .95 + (i % 3) * .5; for (const [k, p] of P.entries()) p[1] = max(p[1], UNDER + p[3] + (k ? .75 * ((i * .618 + k * .37) % 1) : 0)); const w = flow(P, .5), s = unit(cross(sub(P[2], P[1]).slice(0, 3), UP)), k = .62 * (i % 2 ? 1 : -1) * (1 - L.t * .14); P.splice(2, 0, [w[0] + s[0] * k, w[1] + .3 * sin(i * 2), w[2] + s[2] * k, w[3]]);
    const y0 = P[0][1], e = L.a, low0 = trunkAt(y0 - 1.5), w0 = P[0][3], R0 = c[3] * swell(y0), foot = [low0[0] + cos(e) * low0[3] * .5, y0 - 1.5, low0[2] + sin(e) * low0[3] * .5, w0 * .55]; // 枝脚贴着干往下淌一截，再从干边上弯出去
    P[0] = [c[0] + cos(e) * R0 * .72, y0 - .35, c[2] + sin(e) * R0 * .72, w0 * .92]; L.path = P; limb(m, [foot, ...P], N(12, 6), N(8, 4), ink, .85); } });
  // 分枝：到每一团云的底下；小枝：再分到云边上
  m.tag('boughs', () => { const join = (P, t, j) => { const [x, y, z, r] = B.clouds[j], a = flow(P, t), e = [x, max(y - r * .3, UNDER + .2), z], q = mix(.5, .62, rnd()), o = [mix(a[0], e[0], q), mix(a[1], e[1], .22), mix(a[2], e[2], q)]; limb(m, [[...a.slice(0, 3), a[3] * .72], [...o, max(.05, a[3] * .5)], [...e, .042]], N(3, 2), N(5, 3), ink, .75); hearts[j] = e; };
    reseed(5); for (const L of B.limbs) for (const [j, q] of L.clouds) join(L.path, max(.3, q - .2), j); for (let j = B.clouds.length - 3; j < B.clouds.length; j++) join(TRUNK, .9, j); });
  m.tag('twigs', () => { if (low) return; B.clouds.forEach(([x, y, z, r], j) => { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + j, e = [x + cos(a) * r * .8, max(y + r * (i % 2 ? .22 : -.12), UNDER + .1), z + sin(a) * r * .8], h = hearts[j]; limb(m, [[...h, .038], [mix(h[0], e[0], .5), mix(h[1], e[1], .2), mix(h[2], e[2], .5), .028], [...e, .01]], 2, 3, ink, .7); } }); });
  // 云的底子：花后面还是花，不让天光从中间漏得太碎。比外面那层花小一圈的一层；花由着色器画，花和花之间是空的，看得到后面。uv.x = 哪一种颜色
  m.tag('clouds', () => B.clouds.forEach(([x, y, z, r], j) => m.sheet(N(8, 6), N(4, 3), (u, v) => { const a = u * TAU + j, b = v * PI, q = sin(b), h = cos(b), k = .93 * (1 + .15 * sin(a * 3 + j * 2) * q); return { p: [x + cos(a) * q * r * k, max(y + rise(h) * r * k * .92, UNDER + .3), z + sin(a) * q * r * k], n: unit([cos(a) * q, h / FLAT * .8, sin(a) * q]), uv: [B.hues[j] + .5, v], ao: mix(.9, .55, v) }; }, { ink: { c: 0xffffff, k: 'silk' }, wrap: true })));
  return m;
}

// ---------- 花：朝 +y 开，半径 1。uv = (瓣里横着 −1…1, 从心到尖)；心里的蕊 u 加 8 ----------
function petals(m, full, L = 1, up = .42, skew = 0) {
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU + skew, d = [cos(a), 0, sin(a)], s = [-sin(a), 0, cos(a)], put = (u, w, v) => m.v(add(mul(d, L * (.05 + .95 * v * cos(up * (1 - .5 * v)))), add(mul(s, w * L), [0, L * (v * sin(up) - .24 * v * v * v + abs(u) * .09 * (1 - v * .3)), 0])), add(add([0, 1, 0], d, -up * .8 + .5 * v * v), s, -u * .3), u, v, ink, mix(.5, 1, smooth(0, .4, v)));
    const O = put(0, 0, 0); if (!full) { const A = [put(-1, -.41, .58), put(1, .41, .58)], E = [put(-.55, -.19, .98), put(.55, .19, .98)]; m.tri(O, A[0], A[1]).tri(A[0], E[0], E[1]).tri(A[0], E[1], A[1]); continue; }
    const A = [-1, 0, 1].map((u) => put(u, u * .41, .56)), E = [put(-.58, -.21, .99), put(0, 0, .87), put(.58, .21, .99)]; for (const k of [0, 1]) m.tri(O, A[k], A[k + 1]).tri(A[k], E[k], E[k + 1]).tri(A[k], E[k + 1], A[k + 1]); // 瓣尖当中凹一点
  }
}
function bloom() { // 近看的：两重瓣心里一圈蕊
  const m = new Shape(); petals(m, true); const c = [0, .17, 0], o = m.v(c, UP, 8.5, 1, ink), R = Array.from({ length: 5 }, (_, i) => { const a = i / 5 * TAU; return m.v([cos(a) * .13, .05, sin(a) * .13], [cos(a), .6, sin(a)], 8.5, .4, ink, .7); }); R.forEach((p, i) => m.tri(o, p, R[(i + 1) % 5]));
  for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU, d = [cos(a), 0, sin(a)], s = [-sin(a) * .035, 0, cos(a) * .035], q = [add(mul(d, .08), s), add(mul(d, .08), s, -1), add(mul(d, .36), [0, .34, 0])].map((p, k) => m.v(p, add(UP, d, -.4), 9.5, k === 2 ? 1 : 0, ink)); m.tri(...q); } return m;
}
function spray() { const m = new Shape(); petals(m, false, 1, .36); return m; } // 铺满一层云的
function bud(low) { // 花苞：一头圆一头尖，底下一圈萼；朝 +y
  const m = new Shape(), n = low ? 3 : 4, row = (r, y, u) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return m.v([cos(a) * r, y, sin(a) * r], [cos(a), .1, sin(a)], u, y, ink); }), O = m.v([0, 0, 0], [0, -1, 0], 12, 0, ink), A = row(.3, .42, 4), E = m.v([0, 1, 0], UP, 4, 1, ink); A.forEach((p, i) => { const q = A[(i + 1) % n]; m.tri(O, p, q).tri(p, E, q); }); return m;
}
function leaf() { const m = new Shape(), put = (u, v) => m.v([u * .24, v, .1 * abs(u) + .1 * sin(v * PI) - .3 * v * v], [-u * .5, .5 * v - .1, 1], u, v, ink), O = put(0, 0), A = [-1, 0, 1].map((u) => put(u, .45)), E = put(0, 1); m.tri(O, A[0], A[1]).tri(O, A[1], A[2]).tri(A[0], E, A[1]).tri(A[1], E, A[2]); return m; }
// 花的光：地上一片，加上慢慢落下来的花瓣。uv.x < 0：地（离中心多远）；≥ 0：第几片。落到哪里由着色器照时间算
function glow(n, low) {
  const m = new Shape(), k = low ? 24 : 40, O = m.v([0, .035, 0], UP, -1, 0, ink), R = Array.from({ length: k + 1 }, (_, i) => { const a = i / k * TAU; return m.v([cos(a) * 21, .035, sin(a) * 21], UP, -1, 1, ink); }); for (let i = 0; i < k; i++) m.tri(O, R[i], R[i + 1]);
  reseed(9); for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = 3 + 11.5 * sqrt(rnd()), c = [cos(a) * r, 11, sin(a) * r], q = [[-1, 0], [0, -1.3], [1, 0], [0, 1.3]].map(([u, v]) => m.v(c, [u, 0, v], i + .5, (v + 1.3) / 2.6, ink)); m.tri(q[0], q[1], q[2]).tri(q[0], q[2], q[3]); } return m;
}

// ---------- 花往哪里放：每团云是一个扁的球；埋在别的云里的不放。朝下的、外边的放近看的花 ----------
export function carve(low = false, size = low ? 256 : 512) {
  const B = bones(), hearts = [], C = COUNT[low ? 'lo' : 'hi'], W = wood(low, B, hearts), crowds = { bloom: new Crowd(), spray: new Crowd(), bud: new Crowd(), leaf: new Crowd() }, spots = [], sum = B.clouds.reduce((s, c) => s + c[3] ** 2, 0);
  const deep = (p, but) => { let d = 9; B.clouds.forEach(([x, y, z, r], i) => { if (i !== but && abs(p[0] - x) < r * 1.3 && abs(p[2] - z) < r * 1.3) d = min(d, hypot((p[0] - x) / r, (p[1] - y) / (r * FLAT), (p[2] - z) / r)); }); return d; };
  reseed(77); B.clouds.forEach(([x, y, z, r], j) => { const n = round(5200 * r * r / sum); for (let i = 0; i < n; i++) {
    const h = 1 - (i + .5) / n * 2, q = sqrt(1 - h * h), a = i * 2.39996 + j * 1.7, puff = 1.04 + .13 * sin(a * 3 + j) * q + .08 * sin(h * 7 + a), d = [cos(a) * q, h, sin(a) * q], k = puff * span(.92, 1.06), p = [x + d[0] * r * k, y + rise(h) * r * k, z + d[2] * r * k], gone = deep(p, j); if (gone < .86) continue;
    if (p[1] < UNDER + .72) p[1] = UNDER + .72 + rnd() * .35; const rim = hypot(p[0], p[2]), over = max(0, rim - REACH + .35); if (over) { p[0] *= 1 - over / rim; p[2] *= 1 - over / rim; } if (j === B.clouds.length - 3 && h > 0) p[1] += h * h * 1.15; if (p[1] > HEIGHT - .3) p[1] = HEIGHT - .3; // 最高的一团往上攒成尖，正好百由旬
    spots.push({ p, out: unit([d[0], d[1] / FLAT * .7, d[2]]), j, r, ao: smooth(.8, 1.5, gone) * mix(.62, 1, smooth(-1, .6, h)), seen: (-h * .9 + rim / REACH * .8 - p[1] * .05) + rnd() * .5, key: rnd() });
  } });
  const mixed = [...spots].sort((a, b) => a.key - b.key), near = [...mixed.slice(0, C.bloom + C.spray)].sort((a, b) => b.seen - a.seen), grow = low ? 1.42 : 1;
  near.forEach(({ p, out, j, ao }, i) => { const big = i < C.bloom, s = (big ? span(.46, .6) : span(.42, .58)) * grow, y = unit(add(add(out, [span(-1, 1), span(-1, 1), span(-1, 1)], .42), UP, big ? -.18 : 0)); (big ? crowds.bloom : crowds.spray).put(p, y, [sin(i * 2.4), .2, cos(i * 2.4)], s, out, mix(.35, 1, ao), B.hues[j]); });
  const rest = mixed.slice(C.bloom + C.spray); // 剩下的位置放花苞、叶
  rest.slice(0, C.bud).forEach(({ p, out, j, ao }) => { const y = unit(add(out, [span(-1, 1), span(-.6, .8), span(-1, 1)], .5)); crowds.bud.put(p, y, [y[2], .3, y[0]], span(.3, .46) * grow, out, mix(.4, 1, ao), B.hues[j]); });
  for (let i = 0; i < C.leaf; i++) { const { p, out, j, ao, r } = mixed[(i * 7 + 3) % mixed.length], t = [span(-1, 1), span(-.8, .5), span(-1, 1)], y = unit(add(add(out, t, .9), UP, p[1] < UNDER + 1.2 ? .5 : -.15)); const s = span(.62, .95) * grow, q = add(p, out, -.12 * r); q[1] = max(q[1], UNDER + s * (.35 - min(0, y[1]))); crowds.leaf.put(q, y, add(out, UP, .4), s, out, mix(.4, 1, ao) * .9, B.hues[j]); }
  const parts = { wood: W, bloom: low ? spray() : bloom(), spray: spray(), bud: bud(low), leaf: leaf(), glow: glow(C.petals, low) }, out = { low, parts: {}, crowds: {}, map: maps(size, LAYERS), stats: { ...W.stats } }; let faces = 0;
  for (const k of PARTS) { const n = crowds[k]?.kin.length ?? 1; out.parts[k] = parts[k].done(); if (crowds[k]) out.crowds[k] = crowds[k].done(); out.stats[k] = `${n} × ${parts[k].faces}`; faces += n * parts[k].faces; } out.stats.faces = faces; out.spots = spots.length; return out;
}
