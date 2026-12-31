// 静山寺 · 三道宝阶栏楯的高精度雕刻（#783）：只算数字，不碰画面，在背后的 worker 里跑（hero-worker.js）。依据和取舍：docs/sutra/places/jeweled-stairs.md
//   经（摩诃摩耶经卷上）：「欄楯雕鏤極爲嚴麗」。雕什么经文没有写：莲花圆章照原来那一版（史），莲瓣、蔓草、联珠都是设计。
// 做法：每一种花纹是一条高低的公式。形体照公式凸出来（看得出轮廓、互相遮挡），细的地方（瓣尖、叶脉、联珠）从同一条公式算成法线贴图，两边一定对得上。
// 外框和原来的（jeweled-stairs.js）一样大，换上去轮廓不变，也不会伸进能走的地方。
const PI = Math.PI, TAU = PI * 2, { abs, cos, sin, hypot, max, min, sqrt, atan2, round, floor } = Math;
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const tube = (d, w) => (d < w ? sqrt(1 - (d / w) ** 2) : 0); // 半圆的凸条
const bead = (d, r) => (d < r ? sqrt(1 - (d / r) ** 2) * r : 0);

// 一片莲瓣：s 从瓣根 0 到瓣尖 1，d 是离中线多远（瓣边 = 1）。中间鼓、边上起一道唇、中间一道脉
const width = (s) => (s < .42 ? mix(.68, 1, smooth(0, .42, s)) : max(0, (1 - ((s - .42) / .58) ** 2) * (1 - .22 * (s - .42) / .58)));
function leaf(s, d) { const k = abs(d); if (s <= 0 || s >= 1 || k >= 1) return -1; return .62 * sqrt(1 - k * k) + .16 * smooth(.62, .8, k) * (1 - smooth(.86, 1, k)) + .3 * s * s - .12 * Math.exp(-((d / .07) ** 2)) * (1 - s) + .035 * cos(d * 17) * (1 - k) * smooth(0, .2, s); }

// ---------- 五种花纹。回传高度，单位和这一张的宽高相同 ----------
// 圆章：半径 1；莲心和莲子、两层十二瓣、一圈联珠、一道边
function medallion(u, v) {
  const x = (u - .5) * 2.16, y = (v - .5) * 2.16, r = hypot(x, y), a = atan2(y, x); if (r > 1.07) return 0;
  const ring = (n, off, r0, r1, base, lift) => { const w = TAU / n; let t = a / w - off; t -= round(t); const s = (r - r0) / (r1 - r0); if (s <= 0 || s >= 1) return 0; const h = leaf(s, t * w * r / (w * .5 * (r0 + (r1 - r0) * .5) * width(s))); return h < 0 ? 0 : base + lift * h; };
  let h = .035;
  h = max(h, ring(12, .5, .34, .84, .035, .13), ring(12, 0, .2, .66, .1, .13));
  if (r < .27) { h = max(h, .15 + .07 * tube(r, .27)); for (let i = 0; i < 9; i++) { const q = i && (i - 1) / 8 * TAU, p = i ? .155 : 0, d = hypot(x - cos(q) * p, y - sin(q) * p); if (d < .05) h += bead(d, .042) * .8 - .012 * tube(d, .05); } h = max(h, .15 + .085 * tube(abs(r - .245), .03)); }
  const n = 32, w = TAU / n; let t = a / w; t -= round(t); h = max(h, .035 + 1.3 * bead(hypot(r - .895, t * w * r), .036));
  h = max(h, .035 + .1 * tube(abs(r - .985), .06)); return r > 1.03 ? h * (1.07 - r) / .04 : h;
}
// 一排莲瓣：宽两瓣、高一；前一层两瓣，缝里露出后一层的尖
function petals(u, v) {
  const x = u * 2, y = v; let h = .02 + .05 * tube(abs(y - .05), .05);
  const row = (off, s, base, lift) => { let t = x - off; t -= round(t); const q = leaf(s, t / (.5 * max(1e-6, width(s)))); return q < 0 ? 0 : base + lift * q; };
  return max(h, row(0, (y - .06) / .93, .02, .13), row(.5, (y + .1) / .99, .07, .17));
}
// 蔓草：一根起伏的茎，弯里各有一朵八瓣花，叶子顺着茎长；左右接得上
const LEAVES = [[.02, .62, 1.05, .2, .07], [.1, .86, 2.3, .15, .055], [.42, .83, .7, .17, .06], [.47, .47, -.5, .16, .055], [.52, .38, -2.1, .2, .07], [.6, .14, -.9, .15, .055], [.92, .17, -2.3, .17, .06], [.97, .53, .55, .16, .055]];
function creeper(u, v) {
  let h = 0; const y = .5 + .3 * sin(TAU * u), k = .3 * TAU * cos(TAU * u);
  h = max(h, .034 * tube(abs(v - y) / sqrt(1 + k * k), .036));
  for (const [cx, cy, spin] of [[.25, .4, 1], [.75, .6, -1]]) for (const o of [-1, 0, 1]) {
    const X = u - cx - o, Y = v - cy, r = hypot(X, Y); if (r > .27) continue; const a = atan2(Y, X) * spin;
    const turn = ((a + PI * .9) % TAU + TAU) % TAU, rr = .235 - .05 * turn / TAU; if (turn < 5.2) h = max(h, .03 * tube(abs(r - rr), .024 * (1 - turn / 7))); // 从茎上分出来的卷须
    const w = TAU / 8; let t = a / w; t -= round(t); const s = (r - .035) / .115, q = leaf(s, t * w * r / (w * .5 * .1 * max(1e-6, width(s)))); if (q > 0) h = max(h, .012 + .034 * q); if (r < .045) h = max(h, .03 + bead(r, .045) * .7);
  }
  for (const [px, py, a, len, w] of LEAVES) for (const o of [-1, 0, 1]) { const X = u - px - o, Y = v - py; if (abs(X) > .3 || abs(Y) > .3) continue; const s = (X * cos(a) + Y * sin(a)) / len, q = leaf(s, (-X * sin(a) + Y * cos(a)) / (w * max(1e-6, width(clamp(s))))); if (q > 0) h = max(h, .005 + .035 * q); }
  return max(h, .03 * tube(abs(v - .028), .022), .03 * tube(abs(v - .972), .022));
}
// 柱面：两边各一串联珠，夹在两道线里，中间收下去一点
function panel(u, v) {
  const e = min(u, 1 - u); let t = v * 10; t = abs(t - round(t)) / 10;
  return max(.05 * (1 - smooth(.2, .235, e)), .05 * bead(hypot(e - .1, t), .043) / .043 + (e < .15 ? .012 : 0), .05 * tube(abs(e - .025), .025), .062 * tube(abs(e - .18), .024));
}
// 磨光的面：只有一点点手工的起伏
const plain = (u, v) => .0016 * (sin(TAU * (u * 2 + .3 * sin(TAU * v))) + sin(TAU * (v * 3 + .2 * sin(TAU * u * 2))) * .7);
export const TILES = [[medallion, 2.16, 2.16, false, 1.6], [petals, 2, 1, true, 1.3], [creeper, 1, 1, true, 1.3], [panel, 1, 1, true, 1.6], [plain, 1, 1, true, 1]]; // [高度, 宽, 高, 左右上下接得上, 贴图里刻深几倍：两三米外也看得出来]
const PIT = [.42, .5, .5, .75, 1]; // 每种花纹的地（没有凸起的地方）压到多暗：地暗、花亮，远一点也读得出来（取自 #733 栏楯 B 版的两色圆章）
const [LOTUS, PETAL, VINE, PANEL, PLAIN] = [0, 1, 2, 3, 4];
export const STEEP = 2; // 贴图里最陡存到多少

// 贴图：r g 是两个方向的斜率，b 是凹处的暗，a 是凸起的边（薄处的透、磨亮的棱）
export function relief(size) {
  const n = size, out = new Uint8Array(n * n * 4 * TILES.length);
  TILES.forEach(([H, W, D, wrap, gain], layer) => {
    const h = new Float32Array(n * n), at = (i) => (wrap ? (i + n) % n : clamp(i, 0, n - 1)), dx = 2 * W / n, dy = 2 * D / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = gain * H((i + .5) / n, (j + .5) / n);
    const blur = (src, r) => { // 横竖各平均一次
      const a = new Float32Array(n * n), b = new Float32Array(n * n), w = 1 / (2 * r + 1);
      for (let j = 0; j < n; j++) { let s = 0; for (let k = -r; k <= r; k++) s += src[j * n + at(k)]; for (let i = 0; i < n; i++) { a[j * n + i] = s * w; s += src[j * n + at(i + r + 1)] - src[j * n + at(i - r)]; } }
      for (let i = 0; i < n; i++) { let s = 0; for (let k = -r; k <= r; k++) s += a[at(k) * n + i]; for (let j = 0; j < n; j++) { b[j * n + i] = s * w; s += a[at(j + r + 1) * n + i] - a[at(j - r) * n + i]; } } return b;
    };
    const top = h.reduce((a, b) => max(a, b), 1e-6), small = blur(h, max(1, round(n * .008))), big = blur(blur(h, round(n * .025)), round(n * .025)), unit = .035 * D;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const o = (layer * n * n + j * n + i) * 4, c = j * n + i, sx = (h[j * n + at(i + 1)] - h[j * n + at(i - 1)]) / dx, sy = (h[at(j + 1) * n + i] - h[at(j - 1) * n + i]) / dy;
      out[o] = clamp(.5 + sx / STEEP / 2) * 255 + .5; out[o + 1] = clamp(.5 + sy / STEEP / 2) * 255 + .5;
      out[o + 2] = 255 * mix(PIT[layer], 1, smooth(.08, .6, h[c] / top)) * clamp(1 - .75 * clamp((big[c] - h[c]) / unit) - .6 * clamp((small[c] - h[c]) / unit * 2)); out[o + 3] = 255 * clamp((h[c] - small[c]) / unit * 3 + clamp((h[c] - big[c]) / unit) * .35);
    }
  });
  return { size: n, layers: TILES.length, data: out };
}

// ---------- 形体 ----------
class Carve {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
  // 一张网格：P(u, v) 是没有雕的底面，us、vs 是切在哪里；花纹照 tile 凸出来，乘 deep（米）。法线用底面的，明暗交给贴图
  sheet(P, us, vs, { tile = PLAIN, uv = (u, v) => [u, v], deep = 0, flip = false, dark = () => 1, thin = .3, keep = null, face = null } = {}) {
    const base = this.p.length / 3, H = TILES[tile][0], e = 1e-4, wrap = (q) => q - floor(q), id = [];
    for (const v of vs) for (const u of us) {
      const a = P(u - e, v), b = P(u + e, v), c = P(u, v - e), d = P(u, v + e), x = [0, 1, 2].map((k) => b[k] - a[k]), y = [0, 1, 2].map((k) => d[k] - c[k]);
      let N = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; const l = (hypot(...N) || 1) * (flip ? -1 : 1); N = face ?? N.map((q) => q / l);
      const at = P(u, v), t = uv(u, v), h = deep ? H(tile ? wrap(t[0]) : t[0], tile ? clamp(t[1]) : t[1]) * deep : 0;
      this.p.push(at[0] + N[0] * h, at[1] + N[1] * h, at[2] + N[2] * h); this.n.push(...N); this.uv.push(...t); this.c.push(dark(u, v), typeof thin === 'number' ? thin : thin(u, v), tile); id.push(true);
    }
    const w = us.length; for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < w; i++) { const a = base + j * w + i, b = a + 1, c = a + w, d = c + 1; if (keep && !keep((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) continue; for (const t of flip ? [[a, c, b], [b, c, d]] : [[a, b, c], [b, d, c]]) if (!this.flat(t)) this.i.push(...t); }
    return this;
  }
  flat([a, b, c]) { const p = this.p, q = (i, j) => hypot(p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1], p[i * 3 + 2] - p[j * 3 + 2]) < 1e-6; return q(a, b) || q(b, c) || q(a, c); }
  // 圆章：贴在 z 面上，dir ±1；part：1 上半、-1 下半、0 整朵
  lotus(cx, cy, z, R, dir, part, turns, rings) {
    const from = part < 0 ? PI : 0, span = part ? PI : TAU, n = part ? turns / 2 : turns, us = line(n), P = (u, r) => { const a = from + u * span; return [cx + cos(a) * r * R, cy + sin(a) * r * R, dir * z]; };
    return this.sheet(P, us, rings, { tile: LOTUS, deep: R * 1.6, flip: dir > 0, face: [0, 0, dir], thin: .5, uv: (u, r) => { const a = from + u * span; return [.5 + cos(a) * r / 2.16, .5 + sin(a) * r / 2.16]; } });
  }
  // 圆角的方柱：nodes 由下往上 [y, 半宽 x, 半宽 z, 暗]
  pillar(x0, nodes, k, round = 2) {
    const loop = []; for (let q = 0; q < 4; q++) for (let j = 0; j <= round; j++) loop.push([q, j / round]); loop.push([4, 0]);
    const vs = nodes.map((_, i) => i), us = loop.map((_, i) => i), at = (v) => { const i = clamp(floor(v), 0, nodes.length - 2), t = v - i; return nodes[i].map((q, j) => mix(q ?? 1, nodes[i + 1][j] ?? 1, t)); };
    const corner = (i, w, d) => { const [q, t] = loop[clamp(i, 0, loop.length - 1)], a = (q + t) * PI / 2, sx = [1, -1, -1, 1][q % 4], sz = [1, 1, -1, -1][q % 4]; return [sx * (w - k) + cos(a) * k, sz * (d - k) + sin(a) * k]; };
    const P = (u, v) => { const [y, w, d] = at(v), n = loop.length - 1, s = ((u % n) + n) % n, i = floor(s), a = corner(i, w, d), b = corner(i + 1, w, d); return [x0 + mix(a[0], b[0], s - i), y, mix(a[1], b[1], s - i)]; };
    return this.sheet(P, us, vs, { flip: true, uv: (u, v) => [u * .3, at(v)[0] * 2], dark: (u, v) => at(v)[3] ?? 1 });
  }
  arrays() { const n = this.p.length / 3; return { position: new Float32Array(this.p), normal: new Float32Array(this.n), uv: new Float32Array(this.uv), color: new Float32Array(this.c), index: n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i) }; }
}
const line = (n, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
// 折线当截面：v 走过每一点，中间直的
const along = (pts) => (v) => { const i = clamp(floor(v), 0, pts.length - 2), t = v - i; return [mix(pts[i][0], pts[i + 1][0], t), mix(pts[i][1], pts[i + 1][1], t), mix(pts[i][2] ?? 1, pts[i + 1][2] ?? 1, t)]; };

// 细度：圆章转一圈几份、切在哪几圈；莲瓣一瓣几份 …
const FINE = { hero: { turns: 48, less: 36, big: [0, .12, .24, .3, .44, .56, .67, .84, .895, .94, .985, 1.07], small: [0, .14, .27, .44, .6, .78, .895, .985, 1.07], leaf: 4, rows: [0, .1, .4, .7, .92, 1], vine: 8, bar: 12, lathe: 40, corner: 3, map: 512 }, mid: { turns: 24, less: 24, big: [0, .25, .5, .7, .9, .985, 1.07], small: [0, .27, .6, .9, 1.07], leaf: 2, rows: [0, .5, 1], vine: 4, bar: 8, lathe: 24, corner: 1, map: 256 } };

// 一间：横木和圆章、压顶、边石。原点在这一间开头的坡线上，往 +x 顺着坡下去
function bay(q, { BAY, SLOPE }) {
  const s = new Carve(), fall = (x, y, z) => [x, y - SLOPE * x, z], m = BAY / 2, my = .57 - SLOPE * m, B = .13; // B：立柱的半宽，横木从柱面出来
  // 横木：两头尖中间鼓的截面改成圆滑的；两端一圈箍和朝里的莲瓣
  for (const c of [.34, .57, .8]) {
    const sleeve = (x) => { const e = min(x, BAY - x) - B; return 1 + .1 * tube(abs(e - .022), .016) + .07 * tube(abs(e - .175), .012); }, P = (u, v) => { const a = v * TAU, k = sleeve(u); return fall(u, c + cos(a) * .08 * k, sin(a) * .06 * k); };
    const cut = [.06, B + .006, B + .014, B + .022, B + .03, B + .042], more = q.leaf > 2 ? [B + .08, B + .12, B + .16, B + .168, B + .175, B + .182, B + .19] : [B + .1, B + .16, B + .175, B + .19], left = [...cut, ...more], us = [...left, ...left.map((x) => BAY - x).reverse()], vs = line(q.bar), inside = (u) => { const e = min(u, BAY - u); return e > B + .041 && e < B + .161; };
    const uv = (u, v) => { const e = min(u, BAY - u); return [v * 4, clamp((e - B - .042) / .118)]; };
    s.sheet(P, us, vs, { flip: true, keep: (u) => !inside(u), uv: (u, v) => [u * 2, v * .5], thin: .2, dark: (u, v) => (min(u, BAY - u) < B + .004 ? .35 : .86 + .14 * cos(v * TAU)) });
    for (const side of [0, 1]) { const x = us.filter(inside).concat(us.filter((u) => abs(min(u, BAY - u) - B - .042) < 1e-6 || abs(min(u, BAY - u) - B - .16) < 1e-6)).filter((u) => (u > m) === !!side).sort((a, b) => a - b); s.sheet(P, x, line(q.leaf * 4), { flip: true, tile: PETAL, deep: .05, uv, thin: .35, dark: (u, v) => .86 + .14 * cos(v * TAU) }); }
  }
  // 圆章：有厚度的底板，两面各一朵
  const R = .172, rim = R * 1.07; s.sheet((u, v) => [m + cos(u * TAU) * (rim + .004 * tube(abs(v - .5), .5)), my + sin(u * TAU) * (rim + .004 * tube(abs(v - .5), .5)), mix(-.05, .05, v)], line(q.turns / 2), [0, .25, .5, .75, 1], { dark: () => .8 });
  for (const d of [1, -1]) s.lotus(m, my, .05, R, d, 0, q.turns, q.big);
  // 压顶：圆背，肩上两道线，两面一排覆下来的莲瓣
  const N = 12, back = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * PI; back.push([cos(a) * .118, 1.15 + sin(a) * .055]); }
  const cap = [[.151, 1.1], [.158, 1.107], [.158, 1.117], [.15, 1.123], [.14, 1.125, .25], [.136, 1.135, .4], [.134, 1.146], [.127, 1.152], ...back.slice(1, -1), [-.127, 1.152], [-.134, 1.146], [-.136, 1.135, .4], [-.14, 1.125, .25], [-.15, 1.123], [-.158, 1.117], [-.158, 1.107], [-.151, 1.1]], K = along(cap);
  s.sheet((u, v) => { const [z, y] = K(v); return fall(u * BAY, y, z); }, [0, 1], cap.map((_, i) => i), { uv: (u, v) => [u * 4, v / 12], dark: (u, v) => K(v)[2], thin: (u, v) => ([1, 2, 6].includes(min(v, cap.length - 1 - v)) ? 1 : .3) });
  s.sheet((u, v) => fall(u * BAY, .95, mix(-.13, .13, v)), [0, 1], [0, 1], { dark: () => .45 });
  for (const d of [1, -1]) {
    s.sheet((u, v) => fall(u * BAY, mix(1.1, .985, v), d * mix(.151, .148, v)), line(N * q.leaf), q.rows, { flip: d > 0, tile: PETAL, deep: .1, uv: (u, v) => [u * N / 2, v], thin: .5 });
    s.sheet((u, v) => fall(u * BAY, mix(.985, .95, v), d * mix(.148, .13, v)), [0, 1], [0, 1], { flip: d > 0, dark: () => .55 });
  }
  // 边石：上面几道线脚，收进去的一带雕蔓草，下面一道座
  const h = .22, lip = [[h - .06, .15], [h - .035, .145], [h - .02, .132], [h - .016, .118, .7], [h, .11, .8], [h + .02, .1], [h + .033, .082], [h + .035, .06], [h + .032, .035], [h + .02, .012], [h, -.002, .7], [h - .012, -.02, .5], [h - .03, -.045, .45]], foot = [[h - .03, -.545, .5], [h - .02, -.56, .5], [h + .012, -.575, .8], [h + .028, -.595], [h + .03, -.62], [h + .03, -.69], [h + .015, -.715, .8], [h - .03, -.74, .5], [h - .05, -.78, .6], [h - .05, -.95, .5]];
  s.sheet((u, v) => fall(u * BAY, .15, mix(-1, 1, v) * (h - .06)), [0, 1], [0, 1], { flip: true, uv: (u, v) => [u * 3, v] });
  for (const d of [1, -1]) {
    for (const pts of [lip, foot]) { const E = along(pts); s.sheet((u, v) => { const [z, y] = E(v); return fall(u * BAY, y, d * z); }, [0, 1], pts.map((_, i) => i), { flip: d > 0, uv: (u, v) => [u * 3, v / 8], dark: (u, v) => E(v)[2], thin: .4 }); }
    s.sheet((u, v) => fall(u * BAY, mix(-.045, -.545, v), d * (h - .03)), line(3 * q.vine), line(q.vine), { flip: d > 0, tile: VINE, deep: BAY / 3, uv: (u, v) => [u * 3, 1 - v], dark: () => .85 });
  }
  return s.arrays();
}
// 柱身的四面：联珠边的面板，加圆角
function shaft(s, w, d, y0, y1, k, q) {
  const put = (P, wide) => s.sheet(P, line(2), [0, 1], { tile: PANEL, uv: (u, v) => [u, v * round((y1 - y0) / wide)], thin: .2, dark: (u, v) => mix(.8, 1, v) });
  put((u, v) => [mix(-w + k, w - k, u), mix(y0, y1, v), d], 2 * (w - k)); put((u, v) => [mix(w - k, -w + k, u), mix(y0, y1, v), -d], 2 * (w - k));
  put((u, v) => [w, mix(y0, y1, v), mix(d - k, -d + k, u)], 2 * (d - k)); put((u, v) => [-w, mix(y0, y1, v), mix(-d + k, d - k, u)], 2 * (d - k));
  for (let i = 0; i < 4; i++) { const sx = [1, -1, -1, 1][i], sz = [1, 1, -1, -1][i]; s.sheet((u, v) => { const a = (i + u) * PI / 2; return [sx * (w - k) + cos(a) * k, mix(y0, y1, v), sz * (d - k) + sin(a) * k]; }, line(q.corner), [0, 1], { flip: true, uv: (u, v) => [u * .1, v * 4], thin: 1, dark: (u, v) => mix(.7, 1, v) }); }
}
// 立柱：脚和头各一圈线脚；中间一朵、上下各半朵莲花（史）
function post(q) {
  const s = new Carve(), a = .13, b = .1, k = .024;
  s.pillar(0, [[.05, a, b, .4], [.075, a, b, .7], [.08, a + .008, b + .008], [.1, a + .012, b + .012], [.112, a + .008, b + .008], [.118, a, b, .6]], k, q.corner); shaft(s, a, b, .118, .95, k, q);
  s.pillar(0, [[.95, a, b, .6], [.954, a + .006, b + .006], [.966, a + .01, b + .01], [.978, a + .006, b + .006, .7], [.99, a, b, .4]], k, q.corner);
  for (const d of [1, -1]) s.lotus(0, .565, b, .112, d, 0, q.less, q.small).lotus(0, .235, b, .094, d, 1, q.less, q.small).lotus(0, .9, b, .094, d, -1, q.less, q.small);
  return s.arrays();
}
// 望柱：同样的四面，柱头覆莲、仰莲、莲蕾。沿坡的方向不比柱身宽：起头的一根贴着城外的地，再宽就伸进能走的地方
function newel(q) {
  const s = new Carve(), a = .19, w = a - .025, k = .022, c = q.corner;
  s.pillar(0, [[-1.06, a, .255, .6], [.13, a, .255, .9], [.15, a - .006, .249], [.158, a - .016, a + .025, .7], [.162, a - .014, a + .02, .5], [.17, a - .002, a + .03], [.2, a, a + .035], [.222, a - .003, a + .028], [.235, a - .012, a, .7], [.24, w, a, .5]], .02, c);
  shaft(s, w, a, .24, 1.2, k, q);
  s.pillar(0, [[1.2, w, a, .6], [1.215, w + .01, a + .01], [1.222, a - .004, a + .02, .8], [1.232, a, a + .03], [1.275, a, a + .03], [1.288, a - .008, a + .022], [1.29, .05, .05, .45]], .015, c);
  for (const d of [1, -1]) s.lotus(0, .725, a, .138, d, 0, q.less, q.small).lotus(0, .335, a, .115, d, 1, q.less, q.small).lotus(0, 1.125, a, .115, d, -1, q.less, q.small);
  const turn = (pts, opt) => { const E = along(pts), v = pts.map((_, i) => i); s.sheet((u, t) => { const [r, y] = E(t), A = u * TAU; return [sin(A) * r, y, cos(A) * r]; }, line(q.lathe), v, { thin: .6, dark: (u, t) => E(t)[2], ...opt }); };
  turn([[.1, 1.288, .4], [.165, 1.295, .6], [.176, 1.303]], { uv: (u, t) => [u * 6, t] });
  turn([[.176, 1.303], [.182, 1.325], [.176, 1.35], [.155, 1.378], [.11, 1.4, .8]], { tile: PETAL, deep: .05, uv: (u, t) => [u * 6, 1 - t / 4] }); // 覆莲
  turn([[.11, 1.4, .5], [.085, 1.408, .4], [.082, 1.418, .5], [.1, 1.428, .8], [.108, 1.436], [.1, 1.445, .6]], { uv: (u, t) => [u * 6, t] });
  turn([[.1, 1.445, .5], [.126, 1.48], [.134, 1.52], [.129, 1.57], [.111, 1.62], [.083, 1.67], [.05, 1.715], [.024, 1.75]], { tile: PETAL, deep: .055, uv: (u, t) => [u * 4, t / 7], thin: .9 }); // 莲蕾
  turn([[.024, 1.745], [.022, 1.765], [.012, 1.783], [.0005, 1.79]], { uv: (u, t) => [u, t], thin: 1 }); return s.arrays();
}

// tier：hero 高精度、mid 手机用的一档。plain 是远一点的几间用的：形体用 mid，贴图同一张，看不出分别，省下来的是小三角形的钱。回传都是数字阵列，可以整个搬过线程
export function carve(tier, size) { const make = (q) => ({ bay: bay(q, size), post: post(q), newel: newel(q) }), fine = make(FINE[tier]); return { fine, plain: tier === 'hero' ? make(FINE.mid) : null, map: relief(FINE[tier].map) }; }
