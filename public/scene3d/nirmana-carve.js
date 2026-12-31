// 静山寺 · 化乐天落花树的高精度形体（#783 第 20 件）：只算数字，不碰画面，放在 worker 里算。材质 nirmana-material.js，装起来 nirmana-hero.js。
// 「若至樹下遊戲受樂，樹則雨花」（正法念处经，见 docs/sutra/places/nirmanarati.md）。落下来的花由场景的 rain 画，这里只做树。
// 干、枝、花团的位置和场景里那几棵（tushita-nature.js 的 tree(…, 9)）一样，换时不跳。设计：白玉的干、一条金藤绞着上去、一串一串垂下来的花。和忉利天的昼度树（红褐老干、暖色花云）分得开。
// 记号（aKind.x）：1 玉、7 金、4 花团的底子。单位照场景里那一棵（换时再放大 1.6 倍左右）；原点在树脚，根在 −.4。
import { Shape, TAU, add, clamp, cross, mix, mul, smooth, sub, unit } from './carve-kit.js';
import { Crowd, flow, limb, reseed, rnd, span } from './tree-carve.js';

const { cos, sin, sqrt, hypot, round, max, min, abs, PI, exp } = Math, ink = { c: 0xffffff, k: 'metal' }, UP = [0, 1, 0];
export const PARTS = ['wood', 'bloom', 'string', 'leaf'], FOOT = 1, UNDER = 3.9, TOP = 16, REACH = 8.2;
const COUNT = { hi: { bloom: 290, string: 86, leaf: 230 }, lo: { bloom: 180, string: 44, leaf: 80 } };
const TRUNK = [[0, -.4, 0, .84], [.25, 3.2, .1, .52], [-.15, 6.2, .2, .44], [.1, 9, 0, .25], [0, 12.2, 0, .07]], BRANCH = [-.1302, .8446, 2.3353, 2.8921, 4.1299, 5.1616];
const HUBS = [[0, 12.4, 0, 3.7], ...BRANCH.map((a, i) => (i % 2 ? [cos(a) * 4.4, 9, sin(a) * 4.4, 2.9] : [cos(a) * 3.3, 11, sin(a) * 3.3, 2.7]))];
// 一团花云是一大几小：大的在场景那一团的地方，小的围着它，边才蓬松
function clouds() { reseed(29); const out = []; HUBS.forEach(([x, y, z, r], j) => { out.push([x, y - .05 * r, z, r * .86, j]); const n = j ? 5 : 7; for (let i = 0; i < n; i++) { const a = i / n * TAU + j, h = [-.22, .30, .02, .42, -.12, .36, .1][i], q = r * span(.64, .80); out.push([x + cos(a) * q, y + h * r, z + sin(a) * q, r * span(.42, .54), j]); } }); out.push([.2, 14.1, .1, 1.5, 0]); return out; }
const rise = (h) => h * (h > 0 ? .86 : .52);

const trunkAt = (y) => { let a = 0, b = 1; for (let i = 0; i < 22; i++) { const c = (a + b) / 2; flow(TRUNK, c)[1] < y ? a = c : b = c; } return flow(TRUNK, (a + b) / 2); };
const twist = (y) => .30 * y, lobes = (a, y) => .5 + .5 * cos(5 * (a - twist(y)) + .5 * sin(a * 2));
function skin(a, p) { const h = p[1] + .4, k = lobes(a, p[1]) ** .8, deep = mix(.30, .10, smooth(.5, 6, h)), foot = exp(-h / .42) * .30 * k; return [min(p[3] * (1 - deep * (1 - k)) + foot, FOOT), mix(.35, 1, k)]; }
function wood(low, C, plain) {
  const m = new Shape(), N = (a, b) => (low ? b : a), hearts = [];
  m.tag('trunk', () => m.sheet(N(32, 12), N(28, 9), (u, v) => { const p = trunkAt(mix(-.4, 12, v ** 1.35)), a = u * TAU, [r, ao] = skin(a, p); return { p: [p[0] + cos(a) * r, p[1], p[2] + sin(a) * r], uv: [u, p[1]], ao: ao * mix(1, .6, smooth(6.5, 11, p[1])) }; }, { ink, wrap: true }));
  m.tag('limbs', () => BRANCH.forEach((a, i) => { // 大枝：贴着干往下淌一截，再弯出去
    const d = i % 2 ? 4.4 : 3.3, h = i % 2 ? 9 : 11, y = 5.0 + i * .35, c = trunkAt(y), low0 = trunkAt(y - 2.2 - (i % 3) * .5), k = (i % 2 ? .35 : -.35), P = [[low0[0] + cos(a) * low0[3] * .5, low0[1], low0[2] + sin(a) * low0[3] * .5, .05], [c[0] + cos(a) * c[3] * .66, y - .1, c[2] + sin(a) * c[3] * .66, .24], [cos(a) * d * .45 - sin(a) * k, h - 2.2, sin(a) * d * .45 + cos(a) * k, .19], [cos(a) * d * .75, h - 1.35, sin(a) * d * .75, .12], [cos(a) * d * .95, h - .5, sin(a) * d * .95, .05]]; limb(m, P, N(12, 5), N(8, 4), ink, .9); hearts[i + 1] = P;
  }));
  hearts[0] = TRUNK.slice(2);
  m.tag('boughs', () => C.forEach(([x, y, z, r, j], i) => { const a = flow(hearts[j], .72), e = [x, max(y - r * .30, UNDER + .4), z]; if (low && i % 2) return; limb(m, [[...a.slice(0, 3), .085], [mix(a[0], e[0], .55), mix(a[1], e[1], .25), mix(a[2], e[2], .55), .055], [...e, .018]], N(4, 2), N(5, 3), ink, .8); }));
  m.tag('vine', () => { const wind = (n, y0, y1, turns, a0, r0, r1, sides) => { const P = [], W = []; for (let k = 0; k <= n; k++) { const v = k / n, y = mix(y0, y1, v), p = trunkAt(y), a = a0 + v * turns * TAU, r = skin(a, p)[0] + r0 * .55; P.push([p[0] + cos(a) * r, y, p[2] + sin(a) * r]); W.push(mix(r0, r1, v) * (1 + .15 * sin(k * 1.7))); } m.tube(P, W, { ...ink, k: 'bright' }, sides, { ao: 1 }); return P; };
    const P = wind(N(54, 22), -.1, 9.6, 3.1, .4, .085, .03, N(6, 3)); if (low) return; wind(40, .2, 7.2, 2.3, 2.6, .045, .018, 4);
    for (let i = 2; i < P.length - 4; i += 3) { const p = P[i], c = trunkAt(p[1]), o = unit([p[0] - c[0], 0, p[2] - c[2]]), t = unit(sub(P[i + 1], P[i - 1])), side = unit(cross(o, t)), s = i % 2 ? 1 : -1, l = .36, d = unit(add(add(mul(t, .5), side, s), o, .35)); // 金藤上的小叶
      const w = unit(cross(d, o)), q = [[0, 0, 0], [.45, .055, .03], [.45, -.055, .03], [1, 0, -.02]].map(([v, x, h]) => m.v(add(add(add(p, d, v * l), w, x), o, .05 + h), o, 11, v, { ...ink, k: 'bright' })); m.tri(q[0], q[1], q[3]).tri(q[0], q[3], q[2]); } });
  // 花团的底子：外面那层花后面还是花。花由着色器画，花和花之间是空的。uv.x = 20
  m.tag('clouds', () => C.forEach(([x, y, z, r], j) => { const big = r > 2; m.sheet(N(big ? 14 : 8, big ? 9 : 5), N(big ? 8 : 4, big ? 5 : 3), (u, v) => { const a = u * TAU + j, b = v * PI, q = sin(b), h = cos(b), k = .95 * (1 + .09 * sin(a * 3 + j * 2) * q); return { p: [x + cos(a) * q * r * k, y + rise(h) * r * k, z + sin(a) * q * r * k], n: unit([cos(a) * q, h * 1.2, sin(a) * q]), uv: [20, v], ao: mix(1, .62, v) }; }, { ink: { ...ink, k: 'silk' }, wrap: true }); }));
  return m;
}
// 一朵：五瓣朝 +y 开，里面一重小的，当中一颗金蕊。uv = (横 −1…1, 心 → 尖)；蕊 u 加 8
function petals(m, n, L, up, w, o = [0, 0, 0], rich = true, x = [1, 0, 0], y = UP, a0 = 0) {
  const z = cross(x, y); for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, d = add(mul(x, cos(a)), z, sin(a)), s = add(mul(x, -sin(a)), z, cos(a)), put = (u, k, v) => m.v(add(add(add(o, d, L * (.05 + .95 * v * cos(up))), s, u * k * w * L), y, L * (v * sin(up) - .28 * v ** 3 + abs(u) * .10)), add(add(y, d, -up * .7), s, -u * .3), u, v, ink, mix(.55, 1, v));
    const O = put(0, 0, 0), E = put(0, 0, 1); if (!rich) { const A = [put(-1, 1, .6), put(1, 1, .6)]; m.tri(O, A[0], A[1]).tri(A[0], E, A[1]); continue; } const A = [-1, 0, 1].map((u) => put(u, 1, .58)); m.tri(O, A[0], A[1]).tri(O, A[1], A[2]).tri(A[0], E, A[1]).tri(A[1], E, A[2]); } }
function bloom(low) { const m = new Shape(); petals(m, 5, 1, .30, .40, [0, 0, 0], !low); if (low) return m; petals(m, 4, .58, .85, .34, [0, .04, 0], false, [1, 0, 0], UP, .5);
  const o = m.v([0, .30, 0], UP, 8.5, 1, ink), R = Array.from({ length: 5 }, (_, i) => { const a = i / 5 * TAU; return m.v([cos(a) * .13, .12, sin(a) * .13], [cos(a), .6, sin(a)], 8.5, .3, ink, .8); }); R.forEach((p, i) => m.tri(o, p, R[(i + 1) % 5])); return m; }
// 一串：往 −y 垂 1，上面的开了、越往下越小，尽头是苞
function string(low) {
  const m = new Shape(), n = low ? 6 : 14; reseed(61); { const P = [[0, 0, 0], [.012, -.35, 0], [-.008, -.7, .01], [0, -1, 0]], id = P.flatMap((p, j) => [0, 1, 2].map((k) => { const a = k / 3 * TAU, d = [cos(a), 0, sin(a)]; return m.v(add(p, d, [.014, .011, .008, .004][j]), d, 10, j / 3, ink); })); for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) { const a = j * 3 + k, b = j * 3 + (k + 1) % 3; m.tri(id[a], id[b], id[a + 3]).tri(id[b], id[b + 3], id[a + 3]); } } // 花梗：u = 10
  for (let i = 0; i < n; i++) { const v = (i + .5) / n, a = i * 2.39996, r = mix(.115, .03, v ** 1.3), s = mix(.165, .06, v ** 1.2) * (low ? 1.35 : 1), o = [cos(a) * r, -v * .97 - .02, sin(a) * r], y = unit([cos(a), -.35 - v * .5, sin(a)]), x = unit(cross(y, [sin(a), .3, -cos(a)])); if (v < .74) petals(m, low ? 4 : 5, s, mix(.35, 1.0, v), .42, o, false, x, y, i); else petals(m, 3, s * 1.2, 1.25, .5, o, false, x, y, i); }
  return m;
}
function leaf() { const m = new Shape(), put = (u, v) => m.v([u * .20, v, .09 * abs(u) + .1 * sin(v * PI) - .34 * v * v], [-u * .5, .5 * v - .1, 1], u, v, ink), O = put(0, 0), A = [-1, 0, 1].map((u) => put(u, .42)), E = put(0, 1); m.tri(O, A[0], A[1]).tri(O, A[1], A[2]).tri(A[0], E, A[1]).tri(A[1], E, A[2]); return m; }

// low：手机、远一点的；set：tree 整棵，mirror 只有倒影要的（干和花串的粗的几何）
export function carve(low = false, set = 'tree') {
  const C = clouds(), W = wood(low || set === 'mirror', C); if (set === 'mirror') return { set, low, parts: { wood: W.done(), string: string(true).done() }, crowds: {}, stats: { wood: W.faces, string: string(true).faces } };
  const N = COUNT[low ? 'lo' : 'hi'], crowds = { bloom: new Crowd(), string: new Crowd(), leaf: new Crowd() }, spots = [], sum = C.reduce((s, c) => s + c[3] ** 2, 0), grow = low ? 1.3 : 1;
  const deep = (p, but) => { let d = 9; C.forEach(([x, y, z, r], i) => { if (i !== but) d = min(d, hypot((p[0] - x) / r, (p[1] - y) / (r * (p[1] > y ? .86 : .52)), (p[2] - z) / r)); }); return d; };
  reseed(83); C.forEach(([x, y, z, r], j) => { const n = round(2600 * r * r / sum); for (let i = 0; i < n; i++) { const h = 1 - (i + .5) / n * 2, q = sqrt(1 - h * h), a = i * 2.39996 + j * 1.7, k = span(.94, 1.04), d = [cos(a) * q, h, sin(a) * q], p = [x + d[0] * r * k, y + rise(h) * r * k, z + d[2] * r * k], gone = deep(p, j); if (gone < .93) continue; spots.push({ p, h, out: unit([d[0], d[1] * 1.1, d[2]]), rim: hypot(p[0], p[2]), ao: smooth(.85, 1.5, gone) * mix(.66, 1, smooth(-1, .5, h)), key: rnd() }); } });
  const mixed = [...spots].sort((a, b) => a.key - b.key);
  // 花串：从花团的下半边、外边垂下来；串脚不低过 UNDER，头上走得过去
  const hang = mixed.filter((s) => s.h < .12 && s.p[1] > UNDER + 1.7), far = []; for (const s of hang) { if (far.length >= N.string) break; if (far.some((o) => hypot(o.p[0] - s.p[0], o.p[2] - s.p[2]) < .42)) continue; far.push(s); const l = min(span(1.7, 3.3) * mix(.85, 1.1, s.rim / REACH), s.p[1] - UNDER); crowds.string.put(add(s.p, UP, .12), UP, [sin(s.key * 40), 0, cos(s.key * 40)], l, unit(add(s.out, UP, .4)), mix(.55, 1, s.ao), 0); }
  mixed.slice(0, N.bloom).forEach(({ p, out, ao }, i) => { const y = unit(add(add(out, [span(-1, 1), span(-1, 1), span(-1, 1)], .4), UP, .1)); crowds.bloom.put(p, y, [sin(i * 2.4), .2, cos(i * 2.4)], span(.30, .46) * grow, out, mix(.4, 1, ao), 0); });
  mixed.slice(N.bloom, N.bloom + N.leaf).forEach(({ p, out, ao }) => { const y = unit(add(add(out, [span(-1, 1), span(-.7, .4), span(-1, 1)], .8), UP, -.2)); crowds.leaf.put(add(p, out, -.1), y, add(out, UP, .4), span(.5, .8) * grow, out, mix(.5, 1, ao), 0); });
  const parts = { wood: W, bloom: bloom(low), string: string(low), leaf: leaf() }, out = { set, low, parts: {}, crowds: {}, stats: { ...W.stats } }; let faces = 0;
  for (const k of PARTS) { const n = crowds[k]?.kin.length ?? 1; out.parts[k] = parts[k].done(); if (crowds[k]) out.crowds[k] = crowds[k].done(); out.stats[k] = `${n} × ${parts[k].faces}`; faces += n * parts[k].faces; } out.stats.faces = faces; return out;
}
