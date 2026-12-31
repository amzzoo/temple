// 静山寺 · 忉利天的七宝栏楯、罗网、金铃，一格的形体（#783）。经（长阿含经卷二十忉利天品）：
//   「金欄銀桄」：横的栏、竖的桄用两种宝，role 1 是栏，role 2 是桄，七种配法由 traya-rail-hero.js 上色；「欄楯上有寶羅網，其金羅網下懸銀鈴」：网跟栏同一种宝，铃跟桄同一种宝，铃挂在网底下。
// 尺寸、瓶形的桄、当中的莲花轮、柱、网的垂度、铃上的花纹是设计。网底在头顶以上（2.5 米），不挡人。只算数字，放在 worker 里也能跑。
// 一格长 4 米（x 从 -2 到 2），正中在 z = 0；左边的柱是另一件，一排的最后多摆一根。
import { Profile, TAU, add, circle, maps, mix, rect, smooth } from './carve-kit.js';
import { Piece } from './carve-many.js';

export const LONG = 4, HIGH = 1.1, POLE = 3.62;
const { PI, sin, cos } = Math, GOLD = [.80, .44, .10], RUBY = 0xb03a36, LAPIS = 0x1c4f9c, SHELL = 0xf4ebe0, TEAL = 0x2a8f8c, GEMS = [RUBY, LAPIS, SHELL, TEAL, 0xe0963a, 0xa8d8e4], FLAT = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const worn = { k: 'bright', c: GOLD, rep: 1.5, role: 1 }, gilt = { k: 'bright', c: GOLD, rep: 1.5 }, chased = (map, turns) => ({ c: GOLD, map, fit: true, turns, role: 1 }), bar = { c: GOLD, rep: 1.5, role: 2 }, barWorn = { k: 'bright', c: GOLD, rep: 1.5, role: 2 }, gem = (i) => ({ k: 'gem', c: GEMS[((i % 6) + 6) % 6] }), pearl = { k: 'pearl', c: 0xfff0dc }, leaf = (c) => ({ k: 'inlay', c, map: 'petal' });
const both = (h) => [1, -1].map((e) => [-1, 1].map((t) => ({ b: [t * h * e, 0, 0], d: [0, 0, e], n: [0, 0, e], s: (t + 1) * h }))); // 两面，线脚的 r 是半厚
const SQ = rect(1, 1).map((p) => p.map((e) => ({ ...e, b: [0, 0, 0], d: e.b, s: e.s })));
function knot(m, p, r, ink, tall = 1) { const id = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]].map((n) => m.v([p[0] + n[0] * r, p[1] + n[1] * r * tall, p[2] + n[2] * r], n, 0, 0, ink)); for (const [a, b] of [[0, 2], [2, 3], [3, 5], [5, 0]]) m.tri(id[a], id[1], id[b]).tri(id[a], id[b], id[4]); }
// 平的莲花，朝 +z；back 朝后
function lotus(m, p, r, n, ink, e = 1, r0 = .25, turn = 0) { for (let i = 0; i < n; i++) { const a = (i + turn) / n * TAU, d = [cos(a), sin(a), 0], t = [-d[1], d[0], 0], w = r * sin(PI / n) * 1.02, q = (k, s, z) => [p[0] + d[0] * r * k + t[0] * s * w, p[1] + d[1] * r * k + t[1] * s * w, p[2] + e * r * z], N = (x, y) => [d[0] * x + t[0] * y, d[1] * x + t[1] * y, e]; const id = [[q(r0, 0, .1), N(0, 0), .5, 0, .5], [q(.66, -1, .1), N(0, -.5), 0, .55, 1], [q(.66, 1, .1), N(0, .5), 1, .55, 1], [q(1, 0, .04), N(.5, 0), .5, .96, 1], [q(.62, 0, .2), N(0, 0), .5, .5, 1]].map(([v, k, u, w2, ao]) => m.v(v, k, u, w2, ink, ao)); m.tri(id[0], id[1], id[4]).tri(id[0], id[4], id[2]).tri(id[1], id[3], id[4]).tri(id[4], id[3], id[2]); } }

export function carve(low = false, size = low ? 512 : 1024) {
  const rail = new Piece(), net = new Piece(), post = new Piece(), N = (a, b) => (low ? b : a), H = LONG / 2;
  // ---------- 栏楯：莲瓣的地栿、两道栏、瓶形的桄、当中一轮莲花 ----------
  rail.tag('rails', () => {
    const P = low ? new Profile(.19, 0, worn).to(.19, .06).to(.15, .19, chased('frieze', 12)).to(0, .21, worn) : new Profile(.2, 0, worn).to(.2, .045).to(.185, .06).to(.15, .185, chased('frieze', 12)).to(.16, .2, worn).to(.14, .22).to(0, .22, { c: GOLD, rep: 1.5, role: 1 });
    rail.sweep(P, both(H)); rail.sweep(low ? new Profile(.045, .7, worn).to(.045, .76).to(0, .76) : new Profile(0, .695, worn).to(.04, .7).to(.05, .73).to(.04, .76).to(0, .765), both(H));
    rail.sweep(low ? new Profile(.05, .9, worn).to(.1, .94).to(.1, 1.03, chased('scroll', 40)).to(0, HIGH, worn) : new Profile(0, .9, worn).to(.05, .9).to(.1, .935).to(.092, .945).to(.092, 1.03, chased('scroll', 44)).to(.105, 1.04, worn).to(.09, 1.075).to(0, HIGH), both(H));
  });
  rail.tag('bars', () => { // 桄：瓶、束腰、仰莲口；金的箍不换
    const n = 5; for (const e of [-1, 1]) for (let i = 0; i < n; i++) { const x = e * (.44 + i * .335); rail.at({ o: [x, 0, 0], ...FLAT }, () => { rail.sweep(low ? new Profile(.055, .2, bar).to(.075, .38).to(.03, .58).to(.055, .7) : new Profile(.06, .22, barWorn).to(.045, .26, barWorn).to(.082, .37, bar).to(.036, .56).to(.05, .58, gilt).to(.036, .6).to(.066, .7, bar), circle(N(6, 3))); if (!low && i < n) knot(rail, [.1675, .83, 0], .042, i % 2 ? pearl : gem(i + 1)); }); }
  });
  rail.tag('wheel', () => { // 当中一根短柱、两面各一朵莲花
    rail.sweep(low ? new Profile(.085, .2, worn).to(.085, 1.14).to(0, 1.16) : new Profile(.09, .22, worn).to(.09, .3).to(.075, .32).to(.075, .92, chased('diaper', 4)).to(.12, 1.1, worn).to(.12, 1.15).to(.06, 1.17), SQ);
    rail.at({ o: [0, 1.15, 0], ...FLAT }, () => rail.sweep(low ? new Profile(.09, 0, bar).to(0, .22) : new Profile(.05, .01, gilt).to(.09, .07, bar).to(.075, .15).to(.02, .23).to(0, .25), circle(N(7, 4))));
    for (const e of [1, -1]) { const z = e * .085; if (!low) lotus(rail, [0, .48, z], .27, 10, { c: GOLD, map: 'petal' }, e, .3, .5); lotus(rail, [0, .48, z + e * .015], .22, N(8, 6), leaf(SHELL), e); rail.at({ o: [0, .48, z + e * .035], x: [1, 0, 0], y: [0, 0, e], z: [0, -e, 0] }, () => (low ? knot(rail, [0, 0, 0], .06, gem(0)) : rail.gem({ rx: .06, h: .05, c: e > 0 ? RUBY : LAPIS, n: 7, dome: 2, gold: gilt }))); }
  });
  // ---------- 柱：方座、缠枝的柱身、仰莲的柱头、一颗宝 ----------
  post.tag('post', () => {
    post.sweep(low ? new Profile(.24, 0, worn).to(.24, .24, chased('scroll', 6)).to(.09, .3, worn) : new Profile(.26, 0, worn).to(.26, .05).to(.235, .065).to(.235, .22, chased('scroll', 8)).to(.25, .235, worn).to(.25, .27).to(.12, .3), SQ); const vine = { ...chased('scroll', 2), rep: 1 };
    post.sweep(low ? new Profile(.12, .3, worn).to(.085, .5).to(.08, 1.2, vine).to(.1, 1.25, worn).to(.07, 1.3).to(.06, 3.1, { c: GOLD, map: 'diaper', role: 1, turns: 1, rep: 1 }).to(.17, 3.35, worn).to(.1, 3.4) : new Profile(.17, .3, worn).bow(-.08, .16, -.03, 2).to(.085, .82, vine).to(.08, 1.16, vine).to(.11, 1.19, gilt).to(.11, 1.25).to(.078, 1.28).to(.072, 2.1, vine).to(.066, 2.95, vine).to(.09, 2.98, gilt).to(.09, 3.03).bow(.09, .26, -.03, 2, worn).to(.18, 3.35).to(.09, 3.38), circle(N(8, 5)));
    for (let i = 0; i < N(7, 0); i++) { const a = i / 7 * TAU, d = [cos(a), 0, sin(a)]; post.at({ o: [d[0] * .08, 3.0, d[2] * .08], x: [d[2], 0, -d[0]], y: [d[0] * .42, .9, d[2] * .42], z: [d[0] * .9, -.42, d[2] * .9] }, () => post.petal({ w: .075, L: .34, belly: .02, cup: .3, curl: .05, ink: leaf(i % 2 ? SHELL : 0xf0c8c0), nu: 2, nv: 2 })); }
    post.at({ o: [0, 3.36, 0], ...FLAT }, () => post.sweep(low ? new Profile(.1, 0, bar).to(0, .26) : new Profile(.06, 0, bar).to(.105, .08).to(.085, .16).to(.02, POLE - 3.36 - .02).to(0, POLE - 3.36), circle(N(8, 4)))); if (!low) for (const e of [1, -1]) knot(post, [0, .145, e * .24], .05, gem(e + 1));
  });
  // ---------- 罗网：两头高、当中垂下来；一条条索，结上有宝，隔几个开一朵花 ----------
  const nu = N(12, 8), nv = N(4, 2), top = (u) => 3.3 - .2 * (1 - (2 * u - 1) ** 2), foot = (u) => 2.98 - .36 * (1 - (2 * u - 1) ** 2) - .05 * Math.abs(sin(u * PI * 6)), at = (u, v) => [mix(-H + .07, H - .07, u), mix(top(u), foot(u), v ** .94), .12 * sin(PI * u) * v]; net.sway = (p) => smooth(3.2, 2.5, p[1]) * smooth(2, 1.2, Math.abs(p[0]));
  const cord = (list, r, ink) => { let last = null; list.forEach((p, i) => { const q = list[Math.min(i + 1, list.length - 1)], o = list[Math.max(0, i - 1)], d = [q[0] - o[0], q[1] - o[1]], l = Math.sqrt(d[0] ** 2 + d[1] ** 2) || 1, t = [-d[1] / l, d[0] / l], id = [-1, 1].map((s) => net.v([p[0] + t[0] * r * s, p[1] + t[1] * r * s, p[2]], [t[0] * s, t[1] * s, .6], i * .3, (s + 1) / 2, ink)); if (last) net.tri(last[0], last[1], id[1]).tri(last[0], id[1], id[0]); last = id; }); };
  net.tag('net', () => {
    for (let i = -nv; i < nu + nv; i++) for (const s of [-1, 1]) { const list = []; for (let j = 0; j <= nv; j++) { const u = (i + .5 + s * j * .5 + (s < 0 ? nv * .5 : 0) - (s > 0 ? 0 : 0)) / nu; if (u >= -1e-6 && u <= 1 + 1e-6) list.push(at(u, j / nv)); } if (list.length > 1) cord(list, N(.011, .014), worn); }
    const line = (v, k) => Array.from({ length: k + 1 }, (_, i) => at(i / k, v)); net.tube(line(0, N(10, 6)), [N(.028, .03)], worn, N(5, 3)); cord(line(1, N(24, 12)), .018, worn);
    for (let j = 1; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = (i + (j & 1 ? 0 : .5)) / nu; if (u < .03 || u > .97 || (low && (i + j) & 1)) continue; const p = at(u, j / nv); if (!low && j === 2 && i % 2 === 1) { lotus(net, add(p, [0, 0, .01]), .095, 6, leaf(i % 4 === 1 ? 0xf0c8c0 : SHELL), 1, .15); knot(net, add(p, [0, 0, .03]), .028, gem(i)); } else if (!low && j === nv && i % 2) knot(net, p, .02, pearl); else knot(net, p, N(.03, .036), (i + j) % 3 ? gem(i * 2 + j) : pearl); }
  });
  // ---------- 铃：外撇的口、一圈缠枝纹，里面有舌 ----------
  net.tag('bells', () => { const n = N(7, 5); for (let i = 0; i < n; i++) { const u = (i + .5) / n, p = at(u, 1), s = N(1, 1.1) * (i === (n - 1) / 2 ? 1.25 : 1); net.at({ o: [p[0], p[1] - .235 * s, p[2]], x: [s, 0, 0], y: [0, s, 0], z: [0, 0, s] }, () => {
    net.sweep(low ? new Profile(.085, 0, { ...bar, map: 'scroll', fit: true, turns: 3, rep: 1 }).to(.05, .13).to(.012, .24, barWorn) : new Profile(.09, 0, barWorn).to(.08, .022).to(.056, .115, { ...bar, map: 'scroll', fit: true, turns: 3, rep: 1 }).to(.03, .165, barWorn).to(.012, .24), circle(N(7, 4)));
    if (!low) { net.tube([[0, .1, 0], [0, .0, 0]], [.006, .006], gilt, 3); } knot(net, [0, -.028, 0], .024, N(gilt, gem(i)), 1.3); }); } });
  const parts = { rail, net, post }; return { parts: Object.fromEntries(Object.entries(parts).map(([k, m]) => [k, m.done()])), map: maps(size, undefined, ['grain', 'scroll', 'diaper', 'frieze', 'petal']), stats: Object.fromEntries(Object.entries(parts).flatMap(([k, m]) => [...Object.entries(m.stats).map(([n, v]) => [`${k}.${n}`, v]), [k, m.faces]])) };
}
