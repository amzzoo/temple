// 静山寺 · 比丘手里、身边的器物（#785）：扫帚、净水瓶、小凳、垫脚石、巾、钵、落叶堆、倒出来的水、汤缾、盏托、灯盏、梵夹。用程式做，全部合成一个网格，一件一根骨头，合起来只画一次。只算数，不碰 three。
const { sin, cos, PI, hypot, sqrt } = Math;
function shaper() {
  const P = [], N = [], C = [], F = []; let ink = [1, 1, 1], seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const v = (p, n, k = 1) => { P.push(...p); const l = hypot(...n) || 1; N.push(...n.map((a) => a / l)); C.push(...ink.map((c) => c * k)); return P.length / 3 - 1; };
  const S = {
    P, N, C, F, rnd, v, ink: (hex) => { ink = [hex >> 16, hex >> 8 & 255, hex & 255].map((c) => (c / 255) ** 2.2); return S; }, alpha: 1, clear: (a) => { S.alpha = a; return S; }, tri: (a, b, c) => { F.push(a, b, c); return S; },
    // 旋出来的东西：[半径, 高, 明暗]…；相邻两点一样就是一道硬边
    turn(line, n = 18, at = [0, 0, 0], wob = 0) {
      const rows = line.map(([r, y, k = 1], i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], hard = (q) => q && q[0] === r && q[1] === y, u = hard(line[i - 1]) ? line[i] : a, w = hard(line[i + 1]) ? line[i] : b, nr = w[1] - u[1], ny = u[0] - w[0]; return Array.from({ length: n + 1 }, (_, j) => { const t = j / n * PI * 2, q = r * (1 + wob * sin(t * 3 + y * 40)); return v([at[0] + cos(t) * q, at[1] + y, at[2] - sin(t) * q], [cos(t) * nr, ny, -sin(t) * nr], k); }); });
      for (let i = 1; i < rows.length; i++) for (let j = 0; j < n; j++) { const [a, b, c, d] = [rows[i - 1][j], rows[i - 1][j + 1], rows[i][j + 1], rows[i][j]]; F.push(a, b, c, a, c, d); } return S;
    },
    // 一根条：从 a 到 b，粗细 ra、rb
    rod(a, b, ra, rb = ra, n = 7, ka = 1, kb = 1) {
      const d = b.map((x, i) => x - a[i]), l = hypot(...d), y = d.map((x) => x / l), h = Math.abs(y[1]) > .9 ? [1, 0, 0] : [0, 1, 0], x0 = [y[1] * h[2] - y[2] * h[1], y[2] * h[0] - y[0] * h[2], y[0] * h[1] - y[1] * h[0]], xl = hypot(...x0), x = x0.map((q) => q / xl), z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      const ring = (c, r, k) => Array.from({ length: n + 1 }, (_, j) => { const t = j / n * PI * 2, q = x.map((w, i) => w * cos(t) - z[i] * sin(t)); return v(c.map((w, i) => w + q[i] * r), q, k); }), A = ring(a, ra, ka), B = ring(b, rb, kb); for (let j = 0; j < n; j++) F.push(A[j], A[j + 1], B[j + 1], A[j], B[j + 1], B[j]); return S;
    },
    // 方块，边角收一点
    block([x0, y0, z0], [x1, y1, z1], b = .006, k = 1) {
      const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2];
      for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, w = (ax + 2) % 3, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const p = [...c], n = [0, 0, 0]; p[ax] += s * h[ax]; p[u] += i * (h[u] - b); p[w] += j * (h[w] - b); n[ax] = s; n[u] = i * .28; n[w] = j * .28; return v(p, n, k); }); if (s > 0) F.push(q[0], q[1], q[2], q[0], q[2], q[3]); else F.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
      return S;
    },
  };
  return S;
}
export const PROPS = {
  bowl(s) { s.ink(0x3b332d).turn([[.030, -.060, .7], [.066, -.050], [.096, -.018], [.107, .022], [.104, .052], [.094, .070], [.097, .076, 1.2], [.090, .074], [.090, .074, .8], [.098, .046, .5], [.098, .02, .4], [.07, -.035, .3], [0, -.05, .3]], 22); },
  broom(s) {
    s.ink(0x8a6a44).rod([0, .40, 0], [.004, 1.42, .003], .0135, .0115, 8); s.ink(0x6b5030).turn([[.026, .47], [.031, .475], [.031, .50], [.027, .505]], 9).turn([[.024, .53], [.028, .535], [.028, .55], [.022, .56]], 9);
    for (let i = 0; i < 46; i++) { const a = i * 2.4, r = sqrt((i + .5) / 46), k = .75 + .5 * s.rnd(); s.ink([0xb08a52, 0x9b7643, 0xc09a60][i % 3]); const m = [cos(a) * r * .062, .24, sin(a) * r * .040]; s.rod([cos(a) * r * .020, .56, sin(a) * r * .020], m, .0045, .0048, 3, k * .8, k).rod(m, [cos(a) * r * .125 + (s.rnd() - .5) * .02, -.004 + .02 * s.rnd(), sin(a) * r * .062 + (s.rnd() - .5) * .02], .0048, .0016, 3, k, k * .9); }
  },
  ewer(s) { s.ink(0x8a4a2e).turn([[0, 0, .6], [.045, 0, .7], [.050, .006], [.078, .045], [.090, .090], [.084, .130], [.056, .168], [.031, .190], [.027, .215], [.030, .245], [.039, .262, 1.15], [.036, .266], [.030, .258, .5], [.024, .22, .3]], 18).rod([.070, .135, 0], [.092, .180, 0], .015, .011, 8, .9).rod([.092, .180, 0], [.105, .205, 0], .011, .008, 8); },
  stool(s) { s.ink(0x5e4129).block([-.19, .262, -.13], [.19, .300, .13], .010); for (const x of [-1, 1]) { for (const z of [-1, 1]) s.rod([x * .150, .27, z * .095], [x * .172, 0, z * .115], .017, .015, 7, .8, .7); s.rod([x * .163, .11, -.105], [x * .163, .11, .105], .010, .010, 6, .7, .7); } },
  stone(s) { const top = [], n = 16; s.ink(0x6b645a); for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, w = 1 + .05 * sin((i % n) * 2.1) + .04 * sin((i % n) * 5.3), c = cos(a) * w, e = sin(a) * w; top.push([s.v([c * .205, 0, e * .175], [c, .2, e], .6), s.v([c * .200, .120, e * .172], [c, .5, e], .9), s.v([c * .178, .154, e * .152], [c * .4, 1, e * .4], 1.05), s.v([c * .10, .158, e * .08], [0, 1, 0], 1)]); } const m = s.v([0, .157, 0], [0, 1, 0], .95); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) s.F.push(top[i][k], top[i][k + 1], top[i + 1][k], top[i + 1][k], top[i][k + 1], top[i + 1][k + 1]); s.F.push(top[i][3], m, top[i + 1][3]); } },
  towel(s) { s.ink(0x6e4826); const n = 8, id = []; for (const side of [1, -1]) for (let i = 0; i <= n; i++) for (let j = 0; j <= 5; j++) { const u = i / n - .5, w = j / 5 - .5, h = .010 * cos(u * 9) * cos(w * 7) - .9 * u * u * .10; id.push(s.v([u * .23, h + side * .006 * (1 - 3 * w * w), w * .15], [u * .5 + .4 * sin(u * 9), side, w * .8], side > 0 ? 1 : .6)); } const o = (n + 1) * 6; for (const b of [0, 1]) for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const a = b * o + i * 6 + j, q = [id[a], id[a + 1], id[a + 7], id[a + 6]]; if (b) q.reverse(); s.F.push(q[0], q[1], q[2], q[0], q[2], q[3]); } },
  stream(s) { s.ink(0xcfe0e2).rod([0, 0, 0], [.02, .25, 0], .0075, .0065, 5).rod([.02, .25, 0], [.012, .6, 0], .0065, .006, 5).rod([.012, .6, 0], [0, 1, 0], .006, .009, 5); },
  // 从缾嘴里出来的一线水：先平着往前，越落越直、越细；头一截在嘴里面。THREAD：往前多少、往下多少（bhikkhu-acts.js 的 teaPose 倒的时候）
  thread(s) { s.ink(0xdbe8e6).clear(.5); let was = [0, .0004, -.014], w = .0030; for (let i = 0; i <= 10; i++) { const t = i / 10, q = [0, -THREAD[1] * t * t, THREAD[0] * t], r = .0029 - .0010 * t; s.rod(was, q, w, r, 6); was = q; w = r; } },
  // 从桶里倒下来的水：一米高，越往下越往前弯一点
  pour(s) { s.ink(0xcfe0e2); let was = [0, 0, 0], w = .0085; for (let i = 1; i <= 8; i++) { const y = (i / 8) ** 2, q = [0, y, .075 * i / 8], r = .0062 + .0023 * Math.abs(2 * y - 1); s.rod(was, q, w, r, 6); was = q; w = r; } },
  // 浅竹篮，里面堆着花鬘
  basket(s) { s.ink(0x8a6b3c).turn([[0, .005, .5], [.13, 0, .6], [.15, .02], [.175, .10], [.182, .112, 1.15], [.172, .112], [.165, .10, .7], [.14, .03, .5], [0, .03, .5]], 20, [0, 0, 0], .012); for (let i = 0; i < 46; i++) { const a = i * 2.4, q = .15 * sqrt((i + .5) / 46), r = .020 + .006 * s.rnd(); s.ink([0xd9912a, 0xe0b84a, 0xc9603a, 0xe8dcc0][i % 4]).turn([[r, .085 + .03 * s.rnd() + .02 * (1 - q / .15), .7], [r * .9, .12 + .02 * (1 - q / .15)], [0, .135 + .02 * (1 - q / .15), 1.1]], 5, [cos(a) * q, 0, sin(a) * q]); } },
  // 花鬘：一串花，两头相距 26 厘米，中间垂下去；原点在两手中间
  garland(s) { const n = 34; for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, x = .13 * u + .02 * sin(u * PI) , y = -.34 * (1 - u * u) , r = .021 + .004 * s.rnd(), c = [0xd9912a, 0xe0b84a, 0xc9603a, 0xe8dcc0][(i >> 1) % 4], id = []; s.ink(c); for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2 + i; id.push(s.v([x + cos(a) * r, y + sin(a) * r * .9, sin(a * 2 + i) * .006 + r * .35], [cos(a) * .7, sin(a) * .7, .5], .75 + .35 * s.rnd())); } for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2 + i; id.push(s.v([x + cos(a) * r, y + sin(a) * r * .9, -r * .35], [cos(a) * .7, sin(a) * .7, -.5], .7)); } const f = s.v([x, y, r * .8], [0, 0, 1], 1.1), b = s.v([x, y, -r * .8], [0, 0, -1], .8); for (let k = 0; k < 6; k++) { const q = (k + 1) % 6; s.F.push(id[k], id[q], f, id[k + 6], b, id[q + 6], id[k], id[k + 6], id[q + 6], id[k], id[q + 6], id[q]); } } },
  // 木桶：提梁顶在 .395；里面有水
  bucket(s) { s.ink(0x6e5738).turn([[0, .004, .5], [.098, 0, .6], [.128, .262], [.128, .262, 1.1], [.114, .262], [.114, .262, .6], [.108, .20, .4]], 16); s.ink(0x3a332a); for (const y of [.055, .20]) { const r = .099 + y * .115; s.turn([[r, y - .010], [r + .004, y], [r, y + .010]], 16); } s.ink(0x26302c).turn([[.108, .20], [0, .20]], 16); },
  bail(s) { s.ink(0x5d472d); let was = [-.124, .235, 0]; for (let i = 1; i <= 8; i++) { const a = PI - i / 8 * PI, q = [.124 * cos(a), .235 + .160 * sin(a) ** .7, 0]; s.rod(was, q, .008, .008, 6); was = q; } },
  // 绳：一米长，往上长；用的时候照要多长拉
  rope(s) { s.ink(0x8d7a55).rod([0, 0, 0], [0, 1, 0], .0085, .0085, 6); }, tail(s) { PROPS.rope(s); },
  // 敞口的陶缸：洗钵的水
  pot(s) { s.ink(0x7f4a30).turn([[0, .01, .5], [.17, 0, .5], [.20, .02, .7], [.285, .16], [.315, .29], [.295, .385], [.300, .41], [.318, .425, 1.12], [.300, .432], [.270, .42], [.268, .36, .6], [.27, .34, .4]], 26); s.ink(0x2c3733).turn([[.272, .345], [0, .345]], 26); },
  ladle(s) { s.ink(0x3d2b1f).turn([[0, -.045, .7], [.030, -.038], [.050, -.018], [.058, .008], [.054, .010], [.045, -.014, .5], [0, -.036, .4]], 14); s.ink(0x8a7a56).rod([0, .004, -.050], [0, .035, -.40], .0085, .0075, 6); },
  // 汤缾：长嘴、高把、有盖。盏托一排：黑釉盏放在朱漆托上，十个，照一人一位的宽摆在单边（径山）
  flask(s) {
    s.ink(0x77736a).turn([[0, .003, .5], [.040, 0, .6], [.044, .010], [.058, .050], [.069, .095], [.066, .130], [.046, .165], [.029, .185], [.026, .215], [.031, .232, 1.15], [.033, .236], [.033, .236, .8], [.020, .252], [.007, .258], [.008, .270, 1.1], [0, .276]], 18);
    let was = [0, .100, .060], w = .012; for (const [y, z, q] of [[.128, .092, .0095], [.170, .122, .0075], [.205, .150, .0058]]) { s.rod(was, [0, y, z], w, q, 8); was = [0, y, z]; w = q; }
    was = [0, .212, -.026]; for (const [y, z] of [[.226, -.062], [.214, -.092], [.165, -.098], [.118, -.086], [.098, -.062]]) { s.rod(was, [0, y, z], .0062, .0062, 7); was = [0, y, z]; }
  },
  cups(s) { for (let i = 0; i < 10; i++) { const at = [0, 0, (i - 4.5) * .775]; s.ink(0x5a2018).turn([[.030, 0, .5], [.036, .004], [.028, .018, .8], [.062, .024], [.066, .030, 1.15], [.040, .030, .8]], 14, at); s.ink(0x1d1814).turn([[.022, .030, .7], [.030, .038], [.052, .066], [.061, .088], [.060, .090, 1.7], [.057, .087, .9], [.045, .066, .8]], 16, at); s.ink(0x8f8a5e).turn([[.045, .066], [0, .066]], 14, at); } },
  // 灯盏：一只小陶碟，里面有油和灯芯；火苗（比 1 还亮的颜色在 bhikkhu.js 里自己发光）。灯架：矮木几，上面几只没点的
  lamp(s) { s.ink(0xa0674a).turn([[0, .002, .5], [.026, 0, .6], [.044, .014], [.052, .028], [.050, .031, 1.15], [.045, .026, .8], [.028, .014, .5]], 16); s.ink(0x4a3014).turn([[.040, .021], [0, .021]], 12); s.ink(0x2a1c12).rod([.018, .021, 0], [.044, .036, 0], .0025, .002, 5); for (const [r0, y0, r1, y1, c] of [[.0015, .036, .0075, .048, 0xffb45a], [.0075, .048, .005, .064, 0xffe2a0], [.005, .064, .0004, .084, 0xffd080]]) s.ink(c).rod([.044, y0, 0], [.044, y1, 0], r0, r1, 7, 1.6, 1.6); },
  stand(s) { s.ink(0x6a4c31).block([-.26, .627, -.17], [.26, .660, .17], .010); for (const x of [-1, 1]) { for (const z of [-1, 1]) s.rod([x * .215, .632, z * .125], [x * .225, 0, z * .135], .018, .016, 7, .8, .7); s.rod([x * .220, .16, -.13], [x * .220, .16, .13], .011, .011, 6, .7, .7); } for (const [x, z] of [[-.17, -.08], [-.17, .06], [.18, -.07], [.17, .08], [-.06, .10]]) { s.ink(0x7a4a33).turn([[0, 0, .5], [.026, 0, .6], [.052, .028], [.050, .031, 1.15], [.045, .026, .8], [.028, .014, .5]], 14, [x, .660, z]); s.ink(0x4a3014).turn([[.040, .021], [0, .021]], 10, [x, .660, z]); } },
  // 梵夹：长条的叶子一叠，两片木板夹着，绳绕两道
  folio(s) { s.ink(0x5b3520).block([-.235, -.020, -.040], [.235, -.013, .040], .003); s.ink(0xd8c7a0); for (let i = 0; i < 4; i++) s.block([-.228 + .002 * (i % 2), -.013 + i * .0052, -.036 + .001 * (i % 3)], [.228 - .002 * (i % 3), -.0085 + i * .0052, .036], .001, .82 + .06 * (i % 3)); s.ink(0x2c241c); for (let k = 0; k < 5; k++) for (const [a, b] of [[-.205, -.075], [-.055, .062], [.082, .205]]) { const z = -.026 + k * .013; s.v([a, .0092, z], [0, 1, 0]); s.v([b - .02 * (k % 2), .0092, z], [0, 1, 0]); s.v([b - .02 * (k % 2), .0092, z + .0035], [0, 1, 0]); s.v([a, .0092, z + .0035], [0, 1, 0]); const n = s.P.length / 3 - 4; s.F.push(n, n + 2, n + 1, n, n + 3, n + 2); } },
  leaves(s) { for (let i = 0; i < 90; i++) { const a = s.rnd() * 6.283, r = .46 * sqrt(s.rnd()), h = .13 * (1 - (r / .5) ** 2) * (.5 + .5 * s.rnd()) + .008, t = s.rnd() * 6.283, l = .05 + .035 * s.rnd(), w = l * .36, x = cos(a) * r, z = sin(a) * r, c = cos(t), e = sin(t), q = .02 * (s.rnd() - .3), n = [(s.rnd() - .5) * .7, 1, (s.rnd() - .5) * .7]; s.ink([0xa9783a, 0x8a5c30, 0xc79a48, 0x74572f, 0x8f8a42][i % 5]); const p = [s.v([x - c * l, h, z - e * l], n, .8), s.v([x - e * w, h + q, z + c * w], n), s.v([x + c * l, h + q * .4, z + e * l], n, .9), s.v([x + e * w, h + q, z - c * w], n)]; s.F.push(p[0], p[1], p[2], p[0], p[2], p[3]); } },
};
// list：这一处要哪几件（同一件可以有两份）。回传合好的网格；which：每一点属于第几件，小数是透多少（÷ .4）
export const THREAD = Object.freeze([.045, .304]);
export function buildProps(list) {
  const parts = list.map((n) => { const s = shaper(); PROPS[n](s); return s; }), V = parts.reduce((n, s) => n + s.P.length / 3, 0), o = { position: new Float32Array(V * 3), normal: new Float32Array(V * 3), color: new Float32Array(V * 3), which: new Float32Array(V), clear: parts.some((s) => s.alpha < 1), index: new Uint16Array(parts.reduce((n, s) => n + s.F.length, 0)) }; let v = 0, f = 0;
  parts.forEach((s, k) => { o.position.set(s.P, v * 3); o.normal.set(s.N, v * 3); o.color.set(s.C.map((c) => Math.min(c > 1.5 ? 2 : 1, c)), v * 3); o.which.fill(k + (1 - s.alpha) * .4, v, v + s.P.length / 3); s.F.forEach((i, j) => { o.index[f + j] = i + v; }); v += s.P.length / 3; f += s.F.length; });
  return o;
}
