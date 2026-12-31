// 静山寺 · 夜摩天主路两边的宝铃树、路中间的宝门的高精度形体（#783 第 18、19 件）。只有数字，worker 里算；装起来在 yama-way-hero.js。
// 树：「樹種種枝。具足寶鈴。鈴有妙聲」（正法念处经卷三十七）。只换干、根、枝，叶子照旧，枝照 yama-build.js 的 bones 长，和叶团接得上；铃、珠串挂在枝下。干上的一圈璎珞是设计。
// 宝门：经文没有写，是设计。外形、颜色、次序同 yama-build.js 的 gate，只加细雕。
import { Profile, TAU, circle, clamp, facets, mix, smooth } from './carve-kit.js';
import { Raw, face, stud } from './native-carve.js';

const { sin, cos, abs, max, min, exp, sqrt, PI } = Math;
const GOLD = 0xe0a436, SILVER = 0xc6d2e0, LAPIS = 0x1f5ca8, TEAL = 0x1b7c72, SHELL = 0xeadfce, RUBY = 0x98343c, DIAMOND = 0x8fcfe0; // 同 yama-forms.js 的 SEVEN
const ink = (c, lift = 1) => ({ c, s: c === GOLD || c === SILVER ? 1 : .5, lift }), g = ink(GOLD), up = (y, x = 0, z = 0) => ({ o: [x, y, z], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] });
export const TONE = { gems: [1, 1], gate: [1, 1] }, WOOD = { great: 1.17, tier: 1.13, weep: 1.13, bloom: 1.09 }; // WOOD：树皮有了凹槽会暗，各乘回来
// // 整件乘多少（细、中），和原来的平均色对上：hero-tone.mjs 量

// ---------- 宝铃 ----------
// 从 p 垂下来：金线穿珠，下面一口铃，铃舌是一颗宝。L 全长，s 铃多大
function bell(m, [x, y, z], L, s, hue, low) {
  const top = y - L + s * 1.5, n = low ? 6 : 10, beads = max(2, Math.round((L - s * 1.5) / (s * .62)));
  m.tube([[x, y, z], [x, top, z]], [s * .035], g, 3);
  for (let i = 0; i < beads; i++) { const big = i % 3 === 1; m.at(up(mix(y, top, (i + .5) / beads), x, z), () => m.ball(s * (big ? .15 : .1), big ? ink(hue, 1.1) : ink(SHELL, 1.05), low ? 4 : 6, low ? 2 : 4)); }
  m.at(up(top - s * 1.05, x, z), () => {
    const P = new Profile(s * .40, .05 * s, g).to(s * .56, 0).to(s * .58, .07 * s).to(s * .47, .16 * s); if (!low) P.to(s * .43, .34 * s).to(s * .45, .38 * s, ink(hue)).to(s * .43, .48 * s).to(s * .41, .52 * s, g); P.to(s * .33, .78 * s).to(s * .16, .97 * s).to(s * .1, 1.0 * s).to(s * .13, 1.07 * s).to(0, 1.16 * s);
    m.sweep(P, circle(n)); m.at(up(-.08 * s), () => m.ball(s * .13, ink(RUBY, 1.15), low ? 4 : 6, low ? 2 : 4)); if (!low) m.tube([[0, 0, 0], [0, .5 * s, 0]], [s * .03], g, 3);
  });
}

// ---------- 树 ----------
// b：yama-way-hero.js 从 bones 抄来的数字 { kind, r, first, tall, limbs: [{ line: [从, 弯, 到], w, twigs: [[三点], …], t }] }
export function tree(low, b) {
  const wood = new Raw(null, low ? 1 : WOOD[b.kind]), gems = new Raw(null, TONE.gems[+low]), { r, tall, first } = b, bark = { c: 0xffffff, s: .3 }, bow = r * .5;
  const mid = (y) => [sin(y / tall * 4.2) * bow, y, sin(y / tall * 3.1 + 1) * bow - sin(1) * bow], body = (y) => r * (.84 - .74 * y / tall), end = tall - .3; // 同 bones 的 mid 和原来的粗细
  // 干：九股拧在一起往上长，脚下散成板根；一整张面，根和干没有接缝。最宽不超过原来的（挡路的圈不变）
  const strands = 9, roots = 7, reach = r * 1.1;
  const radius = (a, y) => { const tw = a + y * .16 / sqrt(r), f = abs(sin(tw * strands / 2)) ** .55, h = abs(sin(tw * strands * 1.5 + 1)), low_ = exp(-max(0, y) / (r * .85)), k = max(0, cos(a * roots + .8 * sin(a * 2)) * .5 + .5) ** 1.3; const q = mix(body(y), r * mix(.7, 1.06, k), low_) * (.885 + .115 * f + .022 * h); return { q: min(reach, q), ao: clamp(.28 + .62 * f + .1 * h - .4 * low_ * (1 - k)) }; };
  const levels = low ? [-.6, .15, .5, 1.1, 2, first * .6, first, (first + tall) / 2, end] : [-.6, -.05, .12, .3, .55, .85, 1.25, 1.75, 2.4, 3.2, 4.2, 5.4, 6.8, 8.4, 10.2, 12.4, 15, 18, 21.5, 25].filter((y) => y < end - .5).concat(end);
  wood.tag('trunk', () => wood.sheet(low ? 28 : 90, levels.length - 1, (u, v) => { const y = levels[Math.round(v * (levels.length - 1))], a = u * TAU, { q, ao } = radius(a, y), c = mid(y); return { p: [c[0] + cos(a) * q, y, c[2] + sin(a) * q], ao }; }, { ink: bark, wrap: true }));
  // 枝：出来的地方有一个鼓起的节，弯着往上，两股拧着
  const curve = ([p, q, s], n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, e = 1 - t; return [0, 1, 2].map((k) => { const c = q[k] * 2 - (p[k] + s[k]) / 2; return e * e * p[k] + 2 * e * t * c + t * t * s[k]; }); }); // 过中间那一点
  const limb = (line, w0, w1, w2, n, seg, knot) => { const pts = curve(line, seg), rad = pts.map((_, i) => { const t = i / seg, w = t < .5 ? mix(w0, w1, t * 2) : mix(w1, w2, t * 2 - 1); return w * (1 + knot * exp(-((t / .09) ** 2)) + (low ? 0 : .05 * sin(i * 2.4))); }); wood.tube(pts, rad, bark, n, { ao: .95 }); };
  wood.tag('limbs', () => { for (const { line, w, twigs, t } of b.limbs) { const near = !low && t < 2; limb([line[0], line[1], [line[2][0], line[2][1] - .15, line[2][2]]], w, w * .68, w * .2, low ? 5 : near ? 9 : 6, low ? 4 : near ? 9 : 5, .35); if (!low || !t) for (const q of twigs) limb(q, w * .42, w * .26, w * .08, near ? 5 : 3, near ? 4 : 2, 0); } });
  // 铃：每一枝挂几口，低的枝多；人头上留出 2.6 米
  const s0 = clamp(.05 * tall ** .75, .17, .5), hues = [RUBY, TEAL, LAPIS, DIAMOND];
  gems.tag('bells', () => b.limbs.forEach(({ line, w, t }, i) => { if (t > 1) return; const pts = curve(line, 10); for (const [j, f] of (low ? [[7, 1]] : [[4, .8], [7, 1.1], [9, .9]])) { const [x, y, z] = pts[j], L = min(tall * (.075 + .02 * ((i * 5 + j) % 3)) * f + .5, y - 2.75); if (L > s0 * 2.4) bell(gems, [x, y - w * .4, z], L, s0 * (j === 7 ? 1.15 : .9), hues[(i + j) % 4], low || t > 0); } }));
  // 干上一圈璎珞：一道嵌宝的金箍，下面一弯弯的珠串，弯底各一颗水滴
  gems.tag('girdle', () => {
    const y = min(first * .5, 3.6), c = mid(y), R = body(y) * 1.045, k = sqrt(r), H = .13 * k, n = low ? 8 : 14; gems.at(up(y, c[0], c[2]), () => {
      const P = new Profile(R * .93, -H * 1.5, g).to(R + .02, -H * 1.3).to(R + .05 * k, -H).to(R + .03 * k, -H * .7, ink(LAPIS)).to(R + .03 * k, H * .7).to(R + .05 * k, H, g).to(R + .02, H * 1.3).to(R * .93, H * 1.5); gems.sweep(P, circle(low ? 20 : 48));
      for (let i = 0; i < n; i++) { const a = i / n * TAU; gems.at(stud(a, R + .025 * k, 0), () => gems.gem({ rx: i % 2 ? .075 * k : .12 * k, ry: .075 * k, h: .07 * k, c: i % 2 ? SHELL : hues[(i >> 1) % 4], n: low ? 6 : 10, dome: low ? 1 : 3, gold: g })); }
      const at = (a, y1, o) => { const e = R * .965 + o; return [cos(a) * e, y1, sin(a) * e]; }, loops = n / 2, per = low ? 5 : 11;
      for (let i = 0; i < loops; i++) { const a0 = i / loops * TAU, dip = (v) => -H * 1.2 - (.1 + .5 * sin(v * PI)) * k; for (let j = 0; j < per; j++) { const v = (j + .5) / per, a = a0 + v * TAU / loops; gems.at(up(...((p) => [p[1], p[0], p[2]])(at(a, dip(v), .075 * k))), () => gems.ball(.045 * k, ink(SHELL, 1.08), low ? 4 : 6, low ? 2 : 4)); }
        const p = at(a0 + PI / loops, dip(.5) - .13 * k, .09 * k); gems.at(up(p[1], p[0], p[2]), () => gems.sweep(new Profile(0, -.17 * k, ink(hues[i % 4], 1.1)).bow(.02, .17 * k, .055 * k, 3).to(.045 * k, .08 * k, g).to(0, .13 * k), circle(low ? 5 : 8))); }
    });
  });
  tree.stats = { ...wood.stats, ...gems.stats }; return { wood: wood.bare(2, .7), gems: gems.bare(2, .7) };
}

// ---------- 宝门 ----------
const gg = ink(GOLD, .69); // 多了好些金边，金压一点，整件才和原来一样亮
export const R = 5.6, Y0 = 6.6; // GATE.half、起拱的高
function lotus(m, y, r, low) { // 覆莲、仰莲，瓣边一线金：gate、mast 的 lotusFoot 那样大小
  m.sweep(new Profile(r, -.6, ink(LAPIS)).to(r, .06).to(r * 1.0, .09, gg).to(r * 1.02, .15).to(r * .98, .21).to(r * .88, .24).to(r * .85, .3).to(r * .8, .34, ink(SHELL, .85)).to(r * .78, .5).to(r * .7, .56, gg).to(r * .52, .6), circle(low ? 20 : 40));
  if (!low) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; m.at(stud(a, r, -.0), () => (i % 2 ? m.ball(.035, ink(SHELL), 6, 3) : m.gem({ rx: .085, ry: .055, h: .04, c: [RUBY, TEAL, DIAMOND][(i >> 1) % 3], n: 8, dome: 2, gold: gg }))); }
  const row = (n, r0, y0, L, lean, c, w, turn = 0) => { for (let i = 0; i < n; i++) m.at(face((i + turn) / n * TAU, r0, y0, 1, lean), () => m.petal({ w, L, curl: L * .16, cup: .3, belly: L * .13, ink: ink(c), rim: gg, nu: low ? 2 : 4, nv: low ? 3 : 6 })); };
  row(12, r * .6, .28, r * .46, .86, RUBY, r * .2); row(12, r * .54, .42, r * .46, .5, SHELL, r * .18, .5); if (!low) row(8, r * .5, .5, r * .42, .28, 0xe9b9a8, r * .17);
}
function crown(m, y, s, low) { // 顶上的宝珠：金托，切面的金刚，四道火焰
  m.at(up(y), () => { m.sweep(new Profile(.12 * s, 0, gg).to(.5 * s, .1 * s).to(.52 * s, .15 * s).to(.34 * s, .24 * s).to(.4 * s, .32 * s).to(.3 * s, .36 * s), circle(low ? 10 : 24)); m.sweep(new Profile(.36 * s, .3 * s, ink(DIAMOND, 1.12)).to(.55 * s, .62 * s).to(.42 * s, 1.1 * s, ink(DIAMOND, 1.25)).to(0, 1.9 * s, ink(DIAMOND, 1.45)), facets(low ? 8 : 12), { sharp: 2 });
    if (!low) for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU; m.tube([[.42, .2], [.6, .5], [.62, .85], [.46, 1.2], [.5, 1.45]].map(([r, h]) => [cos(a) * r * s, h * s, sin(a) * r * s]), [.05 * s, .06 * s, .05 * s, .035 * s, .004], gg, 5); } });
}
export function gate(low) {
  const m = new Raw(null, TONE.gate[+low]), n = low ? 14 : 28, hues = [RUBY, 0xe8b850, 0x2f9c88];
  for (const s of [-1, 1]) m.at({ o: [s * R, 0, 0], x: [s, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => {
    m.tag('foot', () => lotus(m, 0, 1.12, low));
    // 柱：下半琉璃，绕着一条金藤；上半青宝，竖棱；中间、上面各一道嵌宝的箍
    m.tag('shaft', () => {
      const ring = (y, r, h) => { m.sweep(new Profile(r * .9, y - h * .5, gg).to(r, y - h * .5).to(r * 1.06, y - h * .38).to(r, y - h * .27).to(r * .97, y - h * .2, ink(RUBY)).to(r * .97, y + h * .2).to(r, y + h * .27, gg).to(r * 1.06, y + h * .38).to(r, y + h * .5).to(r * .8, y + h * .54), circle(n)); if (!low) for (let i = 0; i < 12; i++) m.at(stud(i / 12 * TAU, r * .97, y), () => (i % 2 ? m.ball(.035, ink(SHELL, 1.08), 6, 3) : m.gem({ rx: .07, ry: .05, h: .045, c: hues[(i >> 1) % 3], n: 8, dome: 2, gold: gg }))); };
      m.sweep(new Profile(.6, .6, gg).to(.63, .7).to(.62, .86).to(.56, .93).to(.58, .98).to(.52, 1.03), circle(n)); m.sweep(new Profile(.52, 1.01, ink(LAPIS)).to(.5, 2.72), circle(n)); ring(2.9, .59, .4); 
      const fl = low ? 14 : 16; m.sheet(low ? 14 : fl * 4, low ? 1 : 2, (u, v) => { const f = low ? 1 : abs(sin(u * fl * PI)) ** .6, r = mix(.49, .46, v) * (.955 + .055 * f), a = u * TAU; return { p: [cos(a) * r, mix(3.1, 4.8, v), sin(a) * r], ao: mix(.5, 1, f) }; }, { ink: ink(TEAL), wrap: true }); ring(4.95, .55, .32);
      if (!low) { for (let k = 0; k < 2; k++) { const N = 30, P = (t, o = 0) => { const a = k * PI + t * TAU * 1.5, r = .515 + o; return [cos(a) * r, mix(1.12, 2.68, t), sin(a) * r]; }; m.tube(Array.from({ length: N + 1 }, (_, i) => P(i / N)), [.022], gg, 4); // 藤，叶子一边一片，隔一段一朵花
          for (let i = 1; i < 12; i++) { const t = i / 12, a = k * PI + t * TAU * 1.5, y = mix(1.12, 2.68, t), d = i % 2 ? 1 : -1; m.at(face(a, .515, y + d * .015, 1, 0), () => m.at({ o: [0, 0, 0], x: [.7, d * .7, 0], y: [-d * .7, .7, 0].map((q) => q * d), z: [0, 0, 1] }, () => m.petal({ w: .045, L: .16, curl: .03, belly: .025, cup: .1, ink: gg, nu: 2, nv: 4 }))); }
          for (let i = 0; i < 3; i++) { const t = (i + .7) / 3.4, a = k * PI + t * TAU * 1.5 + PI / 2, y = mix(1.12, 2.68, t); rosette(m, stud(a, .505, y), .13, hues[(i + k) % 3], 6, false); } } }
    });
    // 柱头：两重仰莲托着金盘
    m.tag('capital', () => {
      m.sweep(new Profile(.5, 5.1, gg).to(.56, 5.3).to(.86, 5.8).to(.98, 6.2).to(.98, 6.28).to(.94, 6.3, ink(LAPIS)).to(.94, 6.56).to(.98, 6.58, gg).to(.98, 6.64).to(.7, 6.66), circle(n)); for (const [c, L, r0, lean, k, t] of [[SHELL, .74, .5, .62, 12, 0], [RUBY, .6, .62, .8, 12, .5]]) for (let i = 0; i < k; i++) m.at(face((i + t) / k * TAU, r0, 5.12 + t * .5, 1, lean), () => m.petal({ w: .2, L, curl: .12, cup: .3, belly: .08, ink: ink(c), rim: gg, nu: low ? 2 : 4, nv: low ? 3 : 5 }));
      if (!low) for (let i = 0; i < 20; i++) m.at(stud(i / 20 * TAU, .94, 6.43), () => (i % 2 ? m.ball(.04, ink(SHELL, 1.08), 6, 3) : m.gem({ rx: .08, ry: .065, h: .05, c: hues[(i >> 1) % 3], n: 8, dome: 2, gold: gg })));
    });
    m.tag('jewels', () => m.at(up(0, .95), () => crown(m, Y0 + .1, .7, low))); m.at({ o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => m.block(0, Y0 - .3, -.5, 1.5, Y0, .5, gg, { b: .05 }));
  });
  // 拱：五道，同原来的次序；金边是拧绳，蓝地上一朵朵宝相花，外圈青地嵌珠
  const P = (a, r, z) => [cos(a) * r, Y0 + sin(a) * r, z], N = low ? 18 : 48, arc = (r0, r1, z, i0) => { for (const s of [1, -1]) m.sheet(N, 1, (u, v) => ({ p: P(u * PI, v ? r1 : r0, s * z), n: [0, 0, s] }), { ink: i0, flip: s > 0 }); }, wall = (r, z, i0, out) => m.sheet(N, low ? 1 : 2, (u, v) => ({ p: P(u * PI, r, mix(-z, z, v)), n: [cos(u * PI) * out, sin(u * PI) * out, 0] }), { ink: i0, flip: out < 0 });
  m.tag('arch', () => {
    arc(R - .72, R - .5, .5, gg); arc(R - .5, R + .26, .4, ink(0x1d56a4)); arc(R + .26, R + .5, .5, gg); arc(R + .5, R + .86, .34, ink(TEAL)); arc(R + .86, R + 1, .4, gg); wall(R - .72, .5, gg, -1); wall(R + 1, .4, gg, 1);
    for (const [r, z, o] of [[R - .5, .5, 1], [R + .26, .5, -1], [R + .5, .5, 1], [R + .86, .4, -1]]) wall(r, z, ink(GOLD, .55), o);
    if (low) return; const rope = (r, z, k) => { for (const s of [-1, 1]) { const M = 110; m.sheet(M, 3, (u, v) => { const a = u * PI, t = v * TAU, q = k * (1 + .2 * cos(t + u * 110 * 2.1)); return { p: P(a, r + cos(t) * q, s * (z + sin(t) * q * .8)), ao: .75 + .25 * abs(cos(t + u * 110 * 2.1)) }; }, { ink: gg, wrap: false }); } };
    rope(R - .56, .5, .055); rope(R + .32, .5, .05); rope(R + .93, .4, .05);
  });
  m.tag('flowers', () => { for (let i = 0; i < 15; i++) { const a = (i + .5) / 15 * PI, [x, y] = P(a, R - .12, 0), big = !(i % 2); for (const s of [-1, 1]) { const f = { o: [x, y, s * .4], x: [-sin(a) * s, cos(a) * s, 0], y: [0, 0, s], z: [cos(a), sin(a), 0] }; rosette(m, f, big ? .36 : .2, big ? hues[(i / 2 | 0) % 3] : SHELL, 8, low || !big); } }
    if (!low) for (let i = 0; i < 30; i++) { const a = (i + .5) / 30 * PI, [x, y] = P(a, R + .68, 0); for (const s of [-1, 1]) m.at({ o: [x, y, s * .34], x: [-sin(a) * s, cos(a) * s, 0], y: [0, 0, s], z: [cos(a), sin(a), 0] }, () => (i % 2 ? m.ball(.07, ink(SHELL, 1.05), 6, 2) : m.gem({ rx: .13, ry: .095, h: .075, c: i % 4 ? DIAMOND : RUBY, n: 8, dome: 1, gold: gg }))); }
    if (!low) for (let i = 0; i < 15; i++) { const a = (i + 1) / 16 * PI, [x, y] = P(a, R - .72, 0); rosette(m, { o: [x, y, 0], x: [-sin(a), cos(a), 0], y: [-cos(a), -sin(a), 0], z: [0, 0, 1] }, .26, i % 2 ? LAPIS : RUBY, 8, false); } }); // 拱底：人从下面走过抬头看到的
  m.tag('petals', () => { for (let i = 0; i < 25; i++) { const a = (i + .5) / 25 * PI; if (abs(a - PI / 2) < .13) continue; const big = i % 2 === 0, [x, y] = P(a, R + .96, 0); for (const s of [-1, 1]) m.at({ o: [x, y, s * .2], x: [-sin(a) * s, cos(a) * s, 0], y: [cos(a), sin(a), 0], z: [0, 0, s] }, () => m.petal({ w: big ? .36 : .26, L: big ? .74 : .5, curl: 0, belly: .1, cup: .3, ink: ink(big ? SHELL : 0xe6b2a0), rim: gg, nu: low ? 2 : 4, nv: low ? 3 : 5 })); } });
  const top = Y0 + R + 1; m.tag('top', () => { m.sweep(new Profile(1.3, top - .2, gg).to(1.33, top - .1).to(1.3, top + .06).to(.8, top + .2), circle(low ? 16 : 36)); for (const [k, r0, y0, L, lean, w, c, t] of [[14, .62, top + .02, 1.15, .95, .28, RUBY, 0], [12, .5, top + .12, 1.1, .6, .24, SHELL, .5], [10, .36, top + .2, 1.0, .3, .2, 0xeab8a6, 0]]) for (let i = 0; i < k; i++) m.at(face((i + t) / k * TAU, r0, y0, 1, lean), () => m.petal({ w, L, curl: .16, cup: .3, belly: .12, ink: ink(c), rim: gg, nu: low ? 2 : 4, nv: low ? 3 : 5 })); crown(m, top + .5, 1.25, low); });
  gate.stats = m.stats; return { gate: m.bare(2, .5) };
}
function rosette(m, f, r, c, n, low) { // 宝相花：一圈金瓣，中间一颗宝。架子的 y 朝外
  m.at(f, () => { if (!low) for (let i = 0; i < n; i++) { const a = i / n * TAU; m.at({ o: [cos(a) * r * .34, .012, sin(a) * r * .34], x: [-sin(a), 0, cos(a)], y: [cos(a), .12, sin(a)], z: [-cos(a) * .12, 1, -sin(a) * .12] }, () => m.petal({ w: r * PI / n * .62, L: r * .66, belly: r * .1, curl: r * .05, cup: .2, ink: gg, nu: 2, nv: 4 })); } m.gem({ rx: r * .42, h: r * .34, c, n: low ? 8 : 10, dome: low ? 1 : 3, gold: gg }); });
}
