// 静山寺 · 龙宫海边欣乐园的思夷华树「意乐」的高精度形体（#783 第 16 件）：只算数字，不碰画面，放在 worker 里算。材质 siyi-material.js，装起来 siyi-hero.js。
// 「集於海邊至欣樂園。有思夷華名曰意樂，佛住止彼」「從欣樂園思夷華樹欲詣龍宮」（见 docs/sutra/places/naga.md）。经文只有花名：树形、花形、花色、叶全是设计。
// 干、枝、花团的位置照场景里那一棵（naga-parts.js 的 tree，同一串随机数），换时不跳。设计：老干斜着扭上去，枝头一团一团的花球；每朵五片圆瓣，花心一颗珠——在龙宫海边，和别处的树分得开。
// 单位米，原点在树脚；树脚不出半径 .6（shared/naga.js 的 TREE.r）。
import { Shape, TAU, add, cross, mix, mul, smooth, sub, unit } from './carve-kit.js';
import { Crowd, flow, reseed, rnd, span } from './tree-carve.js';

const { cos, sin, sqrt, min, max, abs, PI, exp, hypot } = Math, ink = { c: 0xffffff, k: 'stone' }, UP = [0, 1, 0];
export const PARTS = ['wood', 'bloom', 'bud', 'leaf'], FOOT = .59, HUES = 4;

// ---------- 骨架：和 naga-parts.js 的 tree() 一样的走法、一样的次序 ----------
export function bones() {
  reseed(3); const limbs = [], tips = [];
  const grow = (p, d, len, r, k, from) => {
    const mid = add(add(p, d, len * .5), [span(-.1, .1), span(0, .08), span(-.1, .1)], len), end = add(p, d, len), me = limbs.length; limbs.push({ p, mid, end, r, k, from, d }); if (k < 2) tips.push({ p: end, d, limb: me }); if (!k) return;
    for (let i = 0, a = rnd() * 6; i < 3; i++) { const b = a + i * 2.1, e = unit(add([cos(b) * .85, .38, sin(b) * .85], d, .62)); grow(end, e, len * span(.62, .8), r * .6, k - 1, me); }
  };
  grow([0, -.5, 0], unit([.08, 1, -.05]), 3.4, .5, 4, -1); return { limbs, tips };
}
// 场景里开花的那几个枝头：隔一个一簇（手机隔两个），转角、大小、颜色照同一串随机数
export function tufts(B, low = false) { const T = B.tips.filter((_, i) => i % (low ? 3 : 2) === 0).map((t) => ({ ...t, turn: rnd() * 6.3, size: span(.85, 1.35) })); T.forEach((t) => { t.hue = Math.floor(rnd() * 4); }); return T; }

const twist = (y) => .75 * y, ridges = (a, y) => .5 + .5 * cos(4 * (a - twist(y)) + .8 * sin(a * 2 + y));
function wood(low, B) {
  const m = new Shape(), N = (a, b) => (low ? b : a), kids = B.limbs.map((_, i) => B.limbs.filter((l) => l.from === i));
  B.limbs.forEach((L, i) => {
    const deep = 4 - L.k, last = kids[i].length ? L.r * .6 : L.r * .42, P = [[...L.p, L.r], [...L.mid, L.r * .8], [...L.end, last]]; if (kids[i].length) { P[2][3] = last * 1.02; P.push([...add(L.end, L.d, last * .7), last * .25]); } if (deep) { const up = B.limbs[L.from]; P.unshift([...add(up.end, sub(up.mid, up.end), .16), L.r * .9]); P[1][3] = L.r * .98; }
    const nv = deep ? N([0, 9, 6, 4, 3][deep], [0, 4, 3, 2, 1][deep]) : N(26, 9), nu = deep ? N([0, 14, 9, 6, 4][deep], [0, 6, 4, 3, 3][deep]) : N(30, 10); let side = null; const rows = [];
    for (let j = 0; j <= nv; j++) { const t = deep ? j / nv : (j / nv) ** 1.35, p = flow(P, t), q = flow(P, min(1, t + .02)), o = flow(P, max(0, t - .02)), d = unit(sub(q.slice(0, 3), o.slice(0, 3))); side = unit(cross(d, side ? cross(side, d) : [1, 0, 0])); rows.push([p, side, cross(side, d), t]); }
    m.tag(deep ? `limb${deep}` : 'trunk', () => m.sheet(nu, nv, (u, v) => { const [p, x, z, t] = rows[Math.round(v * nv)], a = u * TAU, h = p[1], k = ridges(a, h), knob = deep ? .10 * smooth(.25, 0, t) : 0, r = p[3] * (1 - (deep ? .12 : mix(.30, .16, smooth(0, 3, h))) * (1 - k) + knob) + (deep ? 0 : exp(-max(0, h) / .22) * .13 * k); // 沟顺着扭
      const w = deep ? r : min(r, FOOT - .02 - hypot(p[0], p[2]) * (h < .3 ? 1 : 0)); return { p: add(add(p.slice(0, 3), x, cos(a) * w), z, sin(a) * w), uv: [u * (deep ? 1 : 2), h + deep * 3.7], ao: mix(.45, 1, k) * (h > 3 ? mix(1, .8, smooth(3, 7, h)) : 1) }; }, { ink, wrap: true }));
  });
  return m;
}
// 一朵：五片圆瓣，瓣和瓣叠着，花心一颗珠。uv = (横 −1…1, 心 → 尖)，珠 u 加 8
function bloom(low) {
  const m = new Shape(), ring = (n, L, up, w, y0, a0, rich) => { for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, d = [cos(a), 0, sin(a)], s = [-sin(a), 0, cos(a)], put = (u, k, v) => m.v(add(add(mul(d, L * (.06 + .94 * v * cos(up))), s, u * k * w * L), UP, y0 + L * (v * sin(up) - .30 * v ** 3 + .10 * abs(u) * (1 - v) + .03 * u)), add(add(UP, d, -up * .6 + v * .5), s, -u * .3), u, v, ink, mix(.45, 1, v)); // 边上一高一低，一片压一片
    const O = put(0, 0, 0); if (rich) { const M = put(0, 0, .56), A = [put(-1, 1, .60), put(-.52, 1, .97), put(.52, 1, .97), put(1, 1, .60)]; m.tri(O, A[0], M).tri(A[0], A[1], M).tri(A[1], A[2], M).tri(A[2], A[3], M).tri(A[3], O, M); continue; } const A = [put(-1, 1, .62), put(1, 1, .62)], E = put(0, 0, 1); m.tri(O, A[0], A[1]).tri(A[0], E, A[1]); } };
  ring(5, 1, .22, .52, 0, 0, !low); if (low) { m.at({ o: [0, .12, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => m.sheet(4, 1, (u, v) => { const a = u * TAU, r = .2 * (1 - v) + .001; return { p: [cos(a) * r, v * .2, sin(a) * r], uv: [8.5, v] }; }, { ink, wrap: true, flip: true })); return m; }
  m.at({ o: [0, .10, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => m.sheet(5, 1, (u, v) => { const a = u * TAU, q = 1 - v, n = unit([cos(a) * q, .25 + v, sin(a) * q]); return { p: [cos(a) * .18 * q, .16 * v, sin(a) * .18 * q], n, uv: [8.5, v], ao: mix(.7, 1, v) }; }, { ink, wrap: true, flip: false })); return m;
}
function bud(low) { const m = new Shape(), n = low ? 4 : 5, R = low ? [[.0, 0], [.34, .45], [0, 1]] : [[.05, 0], [.26, .22], [.36, .52], [.2, .85], [0, 1]]; m.sheet(n, R.length - 1, (u, v) => { const [r, y] = R[Math.round(v * (R.length - 1))], a = u * TAU + v; return { p: [cos(a) * r, y, sin(a) * r], n: unit([cos(a), .2 + v - .5, sin(a)]), uv: [(u * 4 % 2) - 1, v], ao: mix(.6, 1, v) }; }, { ink, wrap: true, flip: true }); return m; }
function leaf(low) { const m = new Shape(), rows = low ? [0, .5, 1] : [0, .28, .64, 1], w = low ? [0, .24, 0] : [0, .21, .22, 0], id = rows.map((v, j) => (w[j] ? [-1, 0, 1] : [0]).map((u) => m.v([u * w[j], v, .13 * abs(u) + .12 * sin(v * PI) - .28 * v * v], [-u * .5, .4 * v - .1, 1], u, v, ink))); for (let j = 0; j + 1 < id.length; j++) { const a = id[j], b = id[j + 1]; if (a.length === 1) m.tri(a[0], b[1], b[0]).tri(a[0], b[2], b[1]); else if (b.length === 1) m.tri(a[0], a[1], b[0]).tri(a[1], a[2], b[0]); else for (const k of [0, 1]) m.tri(a[k], a[k + 1], b[k + 1]).tri(a[k], b[k + 1], b[k]); } return m; }

export function carve(low = false) {
  const B = bones(), T = tufts(B, low), W = wood(low, B), crowds = { bloom: new Crowd(), bud: new Crowd(), leaf: new Crowd() }, C = low ? 9 : 16;
  reseed(97); T.forEach((t, j) => {
    const R = t.size * .66, base = add(t.p, UP, .1), deep = (p) => { let d = 9; T.forEach((o, i) => { if (i !== j) d = min(d, hypot(...sub(p, add(o.p, UP, .1))) / (o.size * .92)); }); return smooth(.55, 1.25, d); }; // 埋在别的团里的暗
    for (let i = 0; i < C; i++) { const y = 1 - (i + .5) / C * 1.66, r = sqrt(max(0, 1 - y * y)), a = i * 2.39996 + t.turn, d = [cos(a) * r, y, sin(a) * r], p = add(base, [d[0], d[1] * .8, d[2]], R * span(.88, 1.06)); crowds.bloom.put(p, add(d, [span(-1, 1), span(-1, 1), span(-1, 1)], .18), [sin(i * 2.4 + j), .1, cos(i * 2.4 + j)], span(.29, .39) * t.size * (low ? 1.5 : 1), d, mix(.42, 1, smooth(-.8, .5, y)) * mix(.45, 1, deep(p)), t.hue); }
    { const a = j * 1.3, d = unit([cos(a), span(-.1, .8), sin(a)]), p = add(base, d, R * 1.02); crowds.bud.put(p, add(d, UP, .3), [0, .1, 1], span(.17, .26), d, .9, t.hue); }
    for (let i = 0; i < (low ? 3 : 5); i++) { const a = i / (low ? 3 : 5) * TAU + j * .9, d = [cos(a), span(-.55, -.1), sin(a)], y = unit(add(d, UP, -.15)); crowds.leaf.put(add(base, unit(d), R * .62), y, add(UP, d, .4), span(.50, .74), d, .75, t.hue); }
  });
  B.tips.filter((_, i) => i % 2 === 1).forEach((t, j) => { if (low && j % 3) return; for (let i = 0; i < 3; i++) { const a = i * 2.2 + j, d = unit([cos(a), .3 + .2 * (i % 3), sin(a)]), y = unit(add(d, t.d, .5)); crowds.leaf.put(add(t.p, t.d, -.08 * i), y, add(UP, d, -.3), span(.42, .66), d, .9, j % 4); } if (!low) crowds.bud.put(t.p, t.d, [0, .1, 1], span(.18, .28), t.d, 1, j % 4); }); // 没开花的枝头：几片叶、一个苞
  const parts = { wood: W, bloom: bloom(low), bud: bud(low), leaf: leaf(low) }, out = { low, parts: {}, crowds: {}, stats: { ...W.stats } }; let faces = 0;
  for (const k of PARTS) { const n = crowds[k]?.kin.length ?? 1; out.parts[k] = parts[k].done(); if (crowds[k]) out.crowds[k] = crowds[k].done(); out.stats[k] = `${n} × ${parts[k].faces}`; faces += n * parts[k].faces; } out.stats.faces = faces; return out;
}
