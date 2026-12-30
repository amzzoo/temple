// 静山寺 · 莫高窟两座窟的壁面：纹样全部在这里用算式画（忍冬、联珠、团花、莲花、套斗、垂幔、云气、山峦、飘带），一张大图，不用、不描任何照片。
// 佛、菩萨、禅僧、故事、经变的位置只留背光、宝座和素色块，不画脸、不画身；飞天只有远看的飘带剪影。剥落、褪色、烟熏在 mogao-look.js 的着色器里。
// 哪些有依据、哪些是设计见 docs/sutra/places/mogao.md。
export const INK = {
  lime: [226, 214, 188], cream: [236, 226, 202], clay: [181, 150, 112], green: [84, 142, 118], pale: [146, 182, 156], deep: [44, 92, 80], blue: [66, 96, 134], lapis: [42, 64, 112], sky: [136, 160, 176],
  red: [152, 66, 44], rust: [116, 48, 36], rose: [198, 128, 98], ochre: [196, 152, 88], brown: [84, 58, 46], dark: [50, 36, 33], white: [242, 236, 218], grey: [150, 140, 124],
};
const C = INK, PI = Math.PI, TAU = PI * 2, { sin, cos, abs, hypot, max, min, sqrt, floor } = Math;
// 每一块：[左, 下, 宽, 高]（像素，照 2048 宽算）和它的实际大小（米）
export const ATLAS = { w: 2048, h: 3072 };
export const SPOTS = {
  west285: [0, 0, 1024, 480, 6.4, 3], north285: [0, 480, 1024, 480, 6.4, 3], south285: [0, 960, 1024, 480, 6.4, 3], east285: [0, 1440, 1024, 480, 6.4, 3],
  slopeE: [1024, 0, 1024, 390, 6.4, 2.43], slopeN: [1024, 390, 1024, 390, 6.4, 2.43], slopeW: [1024, 780, 1024, 390, 6.4, 2.43], slopeS: [1024, 1170, 1024, 390, 6.4, 2.43],
  crown285: [1024, 1568, 536, 536, 2.3, 2.3], niche285: [1568, 1568, 480, 536, 1.9, 2.12],
  west45: [0, 1920, 1024, 480, 5.5, 3.1], side45: [0, 2400, 1024, 480, 5.5, 3.1], slope45: [1024, 2112, 1024, 440, 5.5, 2.24], crown45: [1024, 2560, 512, 512, 2, 2], niche45: [1544, 2560, 504, 512, 3, 3.05],
  band: [0, 2888, 800, 56, 5, .35], beads: [0, 2952, 800, 40, 5, .25], brick: [832, 2888, 176, 176, .34, .34], cloth: [0, 3000, 800, 68, 5, .42],
};
export const uvOf = (name, x, y) => { const [a, b, w, h, W, H] = SPOTS[name], p = 1.5; return [(a + p + (w - 2 * p) * x / W) / ATLAS.w, (b + p + (h - 2 * p) * y / H) / ATLAS.h]; };

class Brush { // 一块地方，座标是米，y 朝上；形状都用「离边多远」画，边是柔的。每一笔先排进 q，由 wallPainter 一点一点画
  constructor(px, W, spot, k, q) { this.q = q; const [a, b, w, h, mw, mh] = spot; Object.assign(this, { px, W, x0: Math.round(a * k), y0: Math.round(b * k), w: Math.round(w * k), h: Math.round(h * k), mw, mh }); this.kx = this.w / mw; this.ky = this.h / mh; }
  fill(c, y0 = 0, y1 = this.mh) { const { px, W } = this, j0 = max(0, Math.round(y0 * this.ky)), j1 = min(this.h, Math.round(y1 * this.ky)); this.q.push(() => { for (let j = j0; j < j1; j++) for (let i = 0, o = ((this.y0 + j) * W + this.x0) * 4; i < this.w; i++, o += 4) { px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; } }); return this; }
  draw(...a) { this.q.push(() => this.stroke(...a)); return this; }
  stroke(x0, y0, x1, y1, far, c, a = 1) { // far(x, y)：里面是负的
    const { px, W, kx, ky } = this, i0 = max(0, floor(x0 * kx) - 1), i1 = min(this.w - 1, Math.ceil(x1 * kx) + 1), j0 = max(0, floor(y0 * ky) - 1), j1 = min(this.h - 1, Math.ceil(y1 * ky) + 1);
    for (let j = j0; j <= j1; j++) { const y = (j + .5) / ky; for (let i = i0; i <= i1; i++) { const q = .5 - far((i + .5) / kx, y) * kx; if (q <= 0) continue; const t = (q < 1 ? q : 1) * a, o = ((this.y0 + j) * W + this.x0 + i) * 4; px[o] += (c[0] - px[o]) * t; px[o + 1] += (c[1] - px[o + 1]) * t; px[o + 2] += (c[2] - px[o + 2]) * t; } }
  }
  disc(x, y, r, c, a) { return this.draw(x - r, y - r, x + r, y + r, (u, v) => hypot(u - x, v - y) - r, c, a); }
  oval(x, y, rx, ry, c, a) { const m = min(rx, ry); return this.draw(x - rx, y - ry, x + rx, y + ry, (u, v) => (hypot((u - x) / rx, (v - y) / ry) - 1) * m, c, a); }
  ring(x, y, r, t, c, a) { const q = r + t; return this.draw(x - q, y - q, x + q, y + q, (u, v) => abs(hypot(u - x, v - y) - r) - t, c, a); }
  box(x, y, hw, hh, c, a) { return this.draw(x - hw, y - hh, x + hw, y + hh, (u, v) => max(abs(u - x) - hw, abs(v - y) - hh), c, a); }
  poly(p, c, a) { // 凸多边形
    let s = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; s += q[0] * r[1] - r[0] * q[1]; }); const e = p.map((q, i) => { const r = p[(i + 1) % p.length], l = hypot(r[0] - q[0], r[1] - q[1]) || 1, g = s < 0 ? -1 : 1; return [(r[1] - q[1]) / l * g, -(r[0] - q[0]) / l * g, q]; }), X = p.map((q) => q[0]), Y = p.map((q) => q[1]);
    return this.draw(min(...X), min(...Y), max(...X), max(...Y), (u, v) => { let d = -9; for (const [nx, ny, q] of e) d = max(d, (u - q[0]) * nx + (v - q[1]) * ny); return d; }, c, a);
  }
  // 一笔：点连成线，w 是半宽（数字或随 t 变）
  line(p, w, c, a) {
    const f = typeof w === 'number' ? () => w : w, n = p.length - 1;
    for (let i = 0; i < n; i++) { const [ax, ay] = p[i], dx = p[i + 1][0] - ax, dy = p[i + 1][1] - ay, l = dx * dx + dy * dy || 1e-9, r0 = f(i / n), r1 = f((i + 1) / n), r = max(r0, r1); this.draw(min(ax, ax + dx) - r, min(ay, ay + dy) - r, max(ax, ax + dx) + r, max(ay, ay + dy) + r, (u, v) => { const t = max(0, min(1, ((u - ax) * dx + (v - ay) * dy) / l)); return hypot(u - ax - dx * t, v - ay - dy * t) - r0 - (r1 - r0) * t; }, c, a); }
    return this;
  }
  curve(f, n, w, c, a) { return this.line(Array.from({ length: n + 1 }, (_, i) => f(i / n)), w, c, a); }
  // 一瓣：从 (x, y) 朝 ang 长 l、最宽 w
  petal(x, y, ang, l, w, c, a, tip = .6) { const s = sin(ang), q = cos(ang), ex = x + q * l, ey = y + s * l; return this.draw(min(x, ex) - w, min(y, ey) - w, max(x, ex) + w, max(y, ey) + w, (u, v) => { const t = ((u - x) * q + (v - y) * s) / l, o = abs((v - y) * q - (u - x) * s); return t < 0 || t > 1 ? .02 : o - w * sin(PI * t ** tip) ** .8; }, c, a); }
}
let seed = 1; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; }, span = (a, b) => a + (b - a) * rnd(), pick = (l) => l[floor(rnd() * l.length)];

// ---------- 纹样 ----------
function beadBand(b, x0, x1, y, h, ground = C.brown) { // 联珠
  b.box((x0 + x1) / 2, y, (x1 - x0) / 2, h / 2, ground); const n = max(1, Math.round((x1 - x0) / h));
  for (let i = 0; i < n; i++) { const x = x0 + (i + .5) * (x1 - x0) / n; b.disc(x, y, h * .36, C.white); if (h > .07) b.disc(x, y, h * .14, i % 2 ? C.red : C.blue); }
}
function honeysuckle(b, x0, x1, y, h, ground = C.cream, leaf = [C.green, C.blue, C.red], vine = C.brown) { // 忍冬：一条波浪的藤，每个弯里一枝四裂的叶
  b.box((x0 + x1) / 2, y, (x1 - x0) / 2, h / 2, ground); const n = max(2, Math.round((x1 - x0) / h / .95)), w = (x1 - x0) / n, A = h * .24; b.curve((t) => [x0 + (x1 - x0) * t, y + A * sin(t * n * PI)], n * 8, h * .035, vine);
  for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, x = x0 + (i + .32) * w, py = y - A * s * .9, c = leaf[i % leaf.length]; for (let k = 0; k < 4; k++) b.petal(x, py, s * (.25 + k * .5), h * (.62 - k * .09), h * (.095 - k * .008), c); b.disc(x, py, h * .06, vine); }
}
function rosette(b, x, y, r, pal = [[C.blue, C.sky], [C.green, C.pale], [C.red, C.rose]], n = 8) { // 团花：一层层的瓣，每层由浅到深（叠晕）
  b.disc(x, y, r, C.white, .92);
  pal.forEach(([dark, light], j) => { const q = r * (1 - j * .28); for (let i = 0; i < n; i++) { const a = (i + j * .5) / n * TAU, cx = x + cos(a) * q * .66, cy = y + sin(a) * q * .66; b.disc(cx, cy, q * .33, C.white).disc(cx, cy, q * .285, light).disc(cx - cos(a) * q * .05, cy - sin(a) * q * .05, q * .2, dark).disc(cx - cos(a) * q * .1, cy - sin(a) * q * .1, q * .09, C.white); } b.disc(x, y, q * .6, C.white); });
  b.disc(x, y, r * .23, C.ochre).disc(x, y, r * .16, C.red); for (let i = 0; i < 6; i++) b.disc(x + cos(i * 1.047) * r * .085, y + sin(i * 1.047) * r * .085, r * .03, C.white); b.disc(x, y, r * .032, C.white);
}
function lotus(b, x, y, r, a = C.green, c = C.red, n = 10) { // 藻井中心的大莲花，从上往下看
  b.disc(x, y, r, C.dark, .9);
  for (const [q, w, off, k, line] of [[1, .22, .5, C.rose, c], [.98, .21, 0, C.cream, a], [.66, .15, .5, C.pale, a]]) for (let i = 0; i < n; i++) { const t = (i + off) / n * TAU; b.petal(x, y, t, r * q, r * w, line, 1, 1.25).petal(x, y, t, r * q * .92, r * w * .74, k, 1, 1.25).petal(x + cos(t) * r * .3 * q, y + sin(t) * r * .3 * q, t, r * q * .5, r * w * .22, line, .8, 1.1); }
  b.disc(x, y, r * .3, C.ochre).ring(x, y, r * .3, r * .02, C.brown); for (let i = 0; i < 7; i++) { const t = i ? i / 6 * TAU : 0, q = i ? r * .18 : 0; b.disc(x + cos(t) * q, y + sin(t) * q, r * .05, C.green).ring(x + cos(t) * q, y + sin(t) * q, r * .05, r * .01, C.brown); }
}
function pennants(b, x0, x1, y, h, n, pal = [C.green, C.red, C.white, C.blue, C.brown]) { // 华盖垂下来的三角；y 是上沿
  const w = (x1 - x0) / n;
  for (const [o, k] of [[1, .78], [0, 1]]) for (let i = 0; i < n + o; i++) { const x = x0 + (i + (o ? 0 : .5)) * w, c = pal[(i * 2 + o * 3) % pal.length]; b.poly([[x - w * .5, y], [x + w * .5, y], [x, y - h * k]], C.dark).poly([[x - w * .42, y], [x + w * .42, y], [x, y - h * k * .88]], c).poly([[x - w * .2, y], [x + w * .2, y], [x, y - h * k * .5]], C.cream, .75); if (!o) b.disc(x, y - h * k * 1.02, w * .09, C.ochre); }
}
function drape(b, x0, x1, y, h, n) { // 帷幔：一兜一兜垂下来
  const w = (x1 - x0) / n; b.box((x0 + x1) / 2, y - h * .12, (x1 - x0) / 2, h * .12, C.green);
  for (let i = 0; i < n; i++) { const x = x0 + (i + .5) * w; for (let k = 0; k < 4; k++) b.curve((t) => [x + (t - .5) * w * .96, y - h * (.2 + .13 * k) - h * .3 * (1 - (2 * t - 1) ** 2)], 9, h * .07, [C.red, C.rose, C.red, C.rust][k]); b.line([[x - w / 2, y - h * .15], [x - w / 2 + h * .05, y - h * .6], [x - w / 2 - h * .04, y - h]], h * .06, C.pale); }
}
function cloud(b, x, y, s, dir, c, c2 = C.white) { // 云气：一个头、几条往后飘的尾
  for (let k = 0; k < 3; k++) b.curve((t) => [x - dir * t * s * (1.1 + k * .32), y + (k - 1) * s * .12 + sin(t * 5 + k * 1.7 + x * 3) * s * .1 * t], 9, (t) => s * .075 * (1 - t) + .002, k === 1 ? c2 : c);
  for (const [u, v, r] of [[0, 0, .15], [.12, .09, .1], [.14, -.07, .1], [-.05, .14, .08]]) b.disc(x + dir * u * s, y + v * s, r * s, c).disc(x + dir * u * s, y + v * s, r * s * .55, c2);
}
function ribbon(b, x, y, s, dir, c, c2, body = C.brown) { // 飞天：只有远看的剪影，一笔弯的身子、几条长飘带；没有脸，没有五官
  const P = (u, v) => [x + dir * u * s, y + v * s];
  for (const [k, w, col] of [[0, .036, c2], [1, .03, c], [2, .022, c2]]) b.curve((t) => P(.2 - t * (1.35 + .22 * k), .3 - .12 * k + (.2 + .12 * k) * t + .13 * sin(t * 7.5 + k * 1.3) * (.3 + t)), 20, (t) => s * w * (.55 + .6 * sin(PI * t)) * (1.05 - t), col); // 往后飘的长带
  b.curve((t) => P(.19 + .3 * cos(-.6 + t * 4.2), .3 + .29 * sin(-.6 + t * 4.2)), 16, s * .02, c2); // 头上绕起来的一圈
  b.curve((t) => P(.05 - t * .62, .02 + .05 * t + .3 * t ** 2.2), 12, (t) => s * (.085 - .07 * t), c).curve((t) => P(.03 - t * .5, -.02 - .03 * t + .16 * t ** 2.4), 10, (t) => s * (.07 - .058 * t), c2 === C.white ? c : c2); // 裙：两股往后上方翘
  b.curve((t) => P(.02 + .15 * t, .02 + .2 * t), 5, (t) => s * (.06 - .012 * t), body).curve((t) => P(.16 + .2 * t, .2 + .02 * sin(t * PI) - .1 * t), 5, (t) => s * (.026 - .008 * t), body).curve((t) => P(.15 - .16 * t, .21 + .12 * t), 5, (t) => s * (.024 - .008 * t), body); // 身、两臂
  b.disc(...P(.215, .315), s * .105, C.pale).disc(...P(.215, .315), s * .056, body).disc(...P(.2, .385), s * .026, body); // 头光、头、髻
}
function blossoms(b, n, x0, x1, y0, y1, r = .03) { for (let i = 0; i < n; i++) { const x = span(x0, x1), y = span(y0, y1), c = pick([C.red, C.green, C.blue]); for (let k = 0; k < 4; k++) b.disc(x + cos(k * 1.57) * r * .5, y + sin(k * 1.57) * r * .5, r * .42, c); b.disc(x, y, r * .3, C.white); if (rnd() > .5) b.line([[x, y], [x - r * 1.6, y + r * .8]], r * .12, C.brown); } }
function hills(b, x0, x1, y, h, w, rows = 2) { // 山峦：北朝那种一座挨一座的小山头，青、绿、赭、白轮着
  for (let j = rows - 1; j >= 0; j--) for (let x = x0 - w * .5 + (j % 2) * w * .45; x < x1 + w; x += w * .72) {
    const k = span(.7, 1.15) * h, c = pick([C.green, C.blue, C.red, C.ochre, C.pale]), top = y + j * h * .42, lean = span(-.2, .2) * w;
    for (const [q, col] of [[1, C.dark], [.92, c], [.62, C.cream], [.5, c]]) b.draw(x - w * .75, y - .01, x + w * .75, top + k, (u, v) => { const t = (v - top) / (k * (q > .9 ? q : q * .9)); if (t > 1) return .02; const o = abs(u - x - lean * max(0, t) ** 2); return o - w * .5 * q * sqrt(max(0, 1 - max(0, t) ** 1.7)); }, col, q === .62 ? .5 : 1);
  }
}
function halo(b, x, y, w, h, { flame = true, seat = true } = {}) { // 背光：一圈圈的火焰纹、头光；中间留空，只有莲座（不画像）
  if (flame) { b.oval(x, y + h * .5, w * .5, h * .54, C.rust); for (let i = 0; i < 26; i++) { const a = -.5 + i / 25 * (PI + 1), px = x + cos(a) * w * .38, py = y + h * .5 + sin(a) * h * .42; b.petal(px, py, a + (a < PI / 2 ? .7 : -.7), w * .17, w * .035, i % 2 ? C.green : C.rose); } }
  for (const [k, c] of [[.8, C.green], [.72, C.cream], [.68, C.blue], [.56, C.pale], [.5, C.red]]) b.oval(x, y + h * .47, w * .5 * k, h * .5 * k, c); b.oval(x, y + h * .44, w * .2, h * .2, C.rose);
  for (const [k, c] of [[.25, C.white], [.225, C.green], [.17, C.cream], [.14, C.red], [.09, C.ochre]]) b.disc(x, y + h * .7, w * k, c);
  if (seat) { b.poly([[x - w * .34, y], [x + w * .34, y], [x + w * .28, y + h * .1], [x - w * .28, y + h * .1]], C.brown); for (let i = -3; i <= 3; i++) b.petal(x + i * w * .085, y + h * .08, PI / 2 - i * .16, h * .12, w * .05, i % 2 ? C.green : C.rose); }
}
function canopy(b, x, y, w) { b.poly([[x - w * .5, y], [x + w * .5, y], [x + w * .3, y + w * .2], [x - w * .3, y + w * .2]], C.red).disc(x, y + w * .25, w * .06, C.ochre); beadBand(b, x - w * .5, x + w * .5, y, w * .07); pennants(b, x - w * .5, x + w * .5, y - w * .03, w * .13, 9); }
function tree(b, x, y, h) { b.curve((t) => [x + sin(t * 3) * h * .03, y + t * h * .7], 6, (t) => h * .022 * (1.3 - t), C.brown); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = h * .17 * sqrt(i / 9); b.disc(x + cos(a) * q, y + h * .75 + sin(a) * q * 1.1, h * .085, i % 3 ? C.green : C.deep); } }
function lintel(b, x, y, half, rise, G) { // 龛楣：尖拱，里面一圈火焰、一圈联珠；y 是拱脚，half 半宽，rise 拱高，G 往外多宽
  const fill = (g, tip, c) => { const w = half + g, h = rise + g; b.draw(x - w, y, x + w, y + h + tip, (u, v) => { const a = abs(u - x), t = (v - y) / (h + tip * max(0, 1 - a / (w * .42)) ** 1.6); return (hypot(a / w, max(0, t)) - 1) * min(w, h); }, c); };
  fill(G, G * 1.1, C.dark); fill(G * .93, G * 1.02, C.red); for (let i = 0; i < 25; i++) { const a = i / 24 * PI, r = 1 + G * .55 / half, px = x + cos(a) * half * r, py = y + sin(a) * (rise + G * .55); b.petal(px, py, a + (a < PI / 2 ? .6 : -.6), G * .52, G * .1, i % 2 ? C.pale : C.green).petal(px, py, a, G * .3, G * .05, C.cream); }
  fill(G * .5, G * .2, C.cream); fill(G * .43, G * .16, C.green); for (let i = 0; i <= 19; i++) { const a = i / 19 * PI; b.disc(x + cos(a) * (half + G * .24), y + sin(a) * (rise + G * .24), G * .1, i % 2 ? C.white : C.rose); } fill(G * .07, 0, C.brown);
}
function wash(b, n, a = .12) { for (let i = 0; i < n; i++) b.oval(span(0, b.mw), span(0, b.mh), span(.2, .8), span(.1, .4), pick([C.rose, C.clay, C.grey, C.cream]), a * rnd()); } // 底色不匀
function frame(b, m, s, r, w, fn) { // 沿方框的一边画一条带：先画在一小块里，再照方向贴回去
  const W = Math.round(2 * r * b.kx), H = Math.round(w * b.ky), px = new Uint8Array(W * H * 4), R = r * b.kx; for (let i = 0; i < W * H; i++) px.set(C.dark, i * 4); fn(new Brush(px, W, [0, 0, W, H, 2 * r, w], 1, b.q));
  b.q.push(() => { for (let j = 0; j < H; j++) for (let i = max(0, j - 1); i < min(W, W - j + 1); i++) { const u = i - W / 2 + .5, v = R - j - .5, [x, y] = [[u, v], [v, -u], [-u, -v], [-v, u]][s], a = floor(m * b.kx + x), c = floor(m * b.ky + y); if (a >= 0 && c >= 0 && a < b.w && c < b.h) for (let k = 0; k < 3; k++) b.px[((b.y0 + c) * b.W + b.x0 + a) * 4 + k] = px[(j * W + i) * 4 + k]; } });
}

// ---------- 第 285 窟（西魏） ----------
function preaching(b, x, y, w, h, i) { // 一铺：华盖、背光、莲座；两边的位置只留两列素色块
  b.box(x, y + h / 2, w / 2, h / 2, C.brown).box(x, y + h / 2, w / 2 - .012, h / 2 - .012, C.white).box(x, y + h / 2, w / 2 - .03, h / 2 - .03, [C.cream, C.rose, C.cream, C.pale][i % 4]); tree(b, x - w * .33, y + h * .3, h * .62); tree(b, x + w * .33, y + h * .3, h * .62);
  halo(b, x, y + h * .13, w * .42, h * .62); canopy(b, x, y + h * .84, w * .44);
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const u = x + s * w * (.27 + k * .13); b.ring(u, y + h * .5 - k * .02, w * .042, .006, C.green).disc(u, y + h * .5 - k * .02, w * .036, C.rose).poly([[u - w * .045, y + h * .12], [u + w * .045, y + h * .12], [u + w * .028, y + h * .44], [u - w * .028, y + h * .44]], [C.red, C.green, C.blue, C.ochre][(i + k) % 4], .85); }
  b.box(x, y + h * .05, w / 2 - .04, h * .028, C.rust);
}
function dado(b, h = .42) { b.fill(C.clay, 0, h); hills(b, 0, b.mw, 0, h * .62, .34, 1); for (let x = .2, i = 0; x < b.mw; x += .4, i++) b.oval(x, h * .62, .07, .1, [C.red, C.green, C.brown, C.blue][i % 4], .75).disc(x, h * .86, .035, C.rose); b.box(b.mw / 2, h, b.mw / 2, .012, C.brown); }
export const CELL_X = [1.1, 2.5, 3.9, 5.3]; // 禅室口离东壁多远（和 shared/mogao.js 的 CELLS 一样）
function side285(b, north) { // 南北壁：下面四间禅室的龛楣，中间说法图或山水，上面一排飘带
  b.fill(C.lime); wash(b, 26); dado(b); const at = (d) => (north ? d : b.mw - d);
  if (north) for (let i = 0; i < 7; i++) preaching(b, .47 + i * .91, 1.86, .86, .74, i);
  else {
    b.fill(C.cream, 1.92, 2.52); hills(b, 0, b.mw, 1.92, .22, .3, 2); for (let i = 0; i < 9; i++) tree(b, .4 + i * .72, 2 + (i % 2) * .05, .4);
    for (let i = 0; i < 6; i++) { const x = .72 + i * 1.02; b.poly([[x - .16, 2.12], [x + .16, 2.12], [x + .16, 2.3], [x, 2.38], [x - .16, 2.3]], C.red).box(x, 2.19, .13, .07, C.white).box(x + .3, 2.2, .035, .1, [C.green, C.blue, C.ochre][i % 3], .9).box(x + .4, 2.19, .03, .09, C.rust, .9); } blossoms(b, 30, 0, b.mw, 2.3, 2.5, .02);
  }
  for (const d of CELL_X) lintel(b, at(d), 1.05, .45, .45, .26);
  for (let i = 0; i < 5; i++) { const x = at(.4 + i * 1.4); b.disc(x, 1.5, .09, C.green).disc(x, 1.5, .07, C.cream).disc(x, 1.5, .045, C.red).curve((t) => [x + sin(t * 9) * .05, .55 + t * .8], 14, .018, i % 2 ? C.green : C.red); cloud(b, x, .62, .2, i % 2 ? 1 : -1, C.blue); }
  b.box(b.mw / 2, 1.84, b.mw / 2, .012, C.brown);
  if (north) for (let i = 0; i < 6; i++) ribbon(b, .7 + i * 1.02, 2.72, .3, 1, i % 2 ? C.green : C.blue, C.red);
  else { b.fill(C.lime, 2.53, 2.9); for (let i = 0; i < 6; i++) ribbon(b, b.mw - .7 - i, 2.66, .42, -1, [C.green, C.blue, C.red][i % 3], [C.white, C.ochre][i % 2]); blossoms(b, 26, 0, b.mw, 2.58, 2.86, .022); }
  honeysuckle(b, 0, b.mw, 2.945, .11);
}
function west285(b) { // 西壁：正中大龛、两边小龛（开口在几何里挖）
  b.fill(C.red); wash(b, 20, .2); b.fill(C.rose, 2, 3); dado(b, .45); const x = b.mw / 2;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 16; i++) { const u = .2 + i * .4 + (j % 2) * .2; if (abs(u - x) < 1.5 || abs(abs(u - x) - 2.2) < .72 && j < 3) continue; const y = 1 + j * .48; b.disc(u, y, .12, C.green).disc(u, y, .1, C.cream).disc(u, y, .07, [C.blue, C.red, C.deep][(i + j) % 3]).oval(u, y - .16, .075, .07, [C.ochre, C.pale, C.rust][(i + j) % 3], .85); }
  for (const s of [-1, 1]) { const u = x + s * 2.2; lintel(b, u, 1.62, .4, .4, .26); for (let k = 0; k < 3; k++) cloud(b, u + s * (.1 - k * .3), 2.42 + (k % 2) * .16, .3, s, [C.blue, C.green, C.white][k], C.cream); ribbon(b, x + s * 1.55, 2.5, .5, -s, C.green, C.white); ribbon(b, x + s * 2.65, 2.72, .36, -s, C.blue, C.cream); }
  lintel(b, x, 1.8, .85, .85, .34); blossoms(b, 40, 0, b.mw, 2.1, 2.85, .024); honeysuckle(b, 0, b.mw, 2.945, .11, C.brown, [C.green, C.pale, C.rose], C.cream);
}
function east285(b) { // 东壁：窟门在几何里挖；两边各一大铺，门上三个背光
  b.fill(C.lime); wash(b, 20); dado(b); b.box(b.mw / 2, 1.3, 1, 1.33, C.rust).box(b.mw / 2, 1.3, .95, 1.3, C.cream); for (const s of [-1, 1]) preaching(b, b.mw / 2 + s * 2.1, .5, 1.9, 1.9, 0); for (let i = -1; i <= 1; i++) halo(b, b.mw / 2 + i * .42, 2.64, .26, .22, { flame: false });
  for (let i = 0; i < 6; i++) if (i !== 2 && i !== 3) ribbon(b, .6 + i * 1.04, 2.64, .4, i < 3 ? 1 : -1, C.green, C.red); honeysuckle(b, 0, b.mw, 2.945, .11);
}
function slope285(b, i) { // 四披：下沿群山，山里一排小龛（只留素色块）；上面云气、飘带、天花
  b.fill(C.cream); wash(b, 24, .14); hills(b, 0, b.mw, 0, .3, .3, 3); const dir = i % 2 ? 1 : -1;
  for (let k = 0; k < 9; k++) { const x = .36 + k * .71, arch = (r) => (u, v) => (v < .27 ? max(abs(u - x) - r, .23 - r - v) : hypot(u - x, v - .27) - r); b.draw(x - .13, .1, x + .13, .42, arch(.13), C.dark).draw(x - .112, .11, x + .112, .4, arch(.112), C.white).poly([[x - .085, .12], [x + .085, .12], [x + .04, .27], [x - .04, .27]], [C.rust, C.green, C.brown, C.ochre][(k + i) % 4], .9).disc(x, .29, .045, C.pale); }
  let n = i; for (const [row, y] of [.62, 1.08, 1.54, 1.98].entries()) { // 一排一排错开：飘带、云气、连鼓
    const half = b.mw / 2 - y / b.mh * 2.05 - .3, m = max(2, floor(half * 2 / .92)); for (let k = 0; k < m; k++, n++) {
      const x = b.mw / 2 + (k + .5 + (row % 2 ? .18 : -.12)) / m * 2 * half - half, v = y + span(-.07, .07), c = [C.blue, C.green, C.red, C.deep][n % 4];
      if (n % 9 === 4) { const r = .15; b.ring(x, v, r, .02, C.brown); for (let q = 0; q < 9; q++) b.disc(x + cos(q * .7) * r * 1.3, v + sin(q * .7) * r * 1.3, .034, C.red).disc(x + cos(q * .7) * r * 1.3, v + sin(q * .7) * r * 1.3, .018, C.white); b.disc(x, v, r * .6, C.green).disc(x, v, r * .35, C.cream); }
      else if (n % 3) ribbon(b, x + dir * .16, v - .06, span(.4, .5), dir, c, n % 2 ? C.white : C.ochre, pick([C.brown, C.rust])); else cloud(b, x, v, span(.34, .46), dir, c, C.white);
    }
  }
  blossoms(b, 60, .3, b.mw - .3, .55, 2.2, .026); for (let k = 0; k < 16; k++) { const x = span(.4, b.mw - .4), y = span(.6, 2.1); b.curve((t) => [x - dir * t * .5, y + .05 * sin(t * 7)], 8, (t) => .012 * (1 - t) + .001, pick([C.blue, C.green, C.brown])); }
}
function crown285(b) { // 华盖式藻井：莲花、三层套斗、忍冬边
  const m = b.mw / 2, turned = (r, c) => b.poly([[m + r, m], [m, m + r], [m - r, m], [m, m - r]], c), sq = (r, c) => b.box(m, m, r, r, c); b.fill(C.brown); sq(1.13, C.green); sq(1.1, C.cream);
  for (let s = 0; s < 4; s++) frame(b, m, s, 1.08, .17, (q) => honeysuckle(q, .02, 2.14, .085, .15, C.red, [C.pale, C.cream, C.green], C.dark)); sq(.91, C.dark); sq(.885, C.cream);
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = m + sx * .67, y = m + sy * .67; b.disc(x, y, .17, C.red); for (let k = 0; k < 8; k++) b.petal(x, y, k * .785, .16, .035, k % 2 ? C.pale : C.white); b.disc(x, y, .045, C.ochre); }
  turned(.89, C.dark); turned(.865, C.green); turned(.8, C.white); turned(.77, C.blue); sq(.44, C.dark); sq(.425, C.rose); sq(.4, C.dark); sq(.385, C.green); lotus(b, m, m, .37);
  for (let s = 0; s < 4; s++) { const a = s * PI / 2; for (const u of [-.5, .5]) b.petal(m + cos(a) * .47 - sin(a) * u * .1, m + sin(a) * .47 + cos(a) * u * .1, a + u * 1.8, .17, .035, C.cream); b.disc(m + cos(a) * .52, m + sin(a) * .52, .045, C.red); }
}
function niche285(b) { b.fill(C.rust); wash(b, 10, .2); const m = b.mw / 2; for (let i = 0; i < 30; i++) { const a = i / 29 * PI; b.petal(m + cos(a) * .7, .9 + sin(a) * .86, a + (a < PI / 2 ? .5 : -.5), .3, .05, i % 2 ? C.green : C.rose); } halo(b, m, .12, 1.25, 1.75, { seat: false }); for (let i = 0; i < 6; i++) b.disc(.12 + (i % 2) * (b.mw - .24), .4 + floor(i / 2) * .42, .1, C.green).disc(.12 + (i % 2) * (b.mw - .24), .4 + floor(i / 2) * .42, .075, C.cream); }

// ---------- 第 45 窟（盛唐）：团花、卷草；千佛的位置只留一格一格的圆光和素色块 ----------
function scroll(b, x0, x1, y, h, ground = C.rust) { // 卷草：藤打圈，圈里一朵小团花
  b.box((x0 + x1) / 2, y, (x1 - x0) / 2, h / 2, ground); const n = max(1, Math.round((x1 - x0) / h / 1.15)), w = (x1 - x0) / n; b.curve((t) => [x0 + (x1 - x0) * t, y + h * .3 * cos(t * n * PI)], n * 10, h * .04, C.pale);
  for (let i = 0; i < n; i++) { const x = x0 + (i + .5) * w, c = [C.blue, C.green, C.rose][i % 3], s = i % 2 ? 1 : -1; for (let k = 0; k < 6; k++) b.disc(x + cos(k * 1.047) * h * .19, y + sin(k * 1.047) * h * .19, h * .12, C.white).disc(x + cos(k * 1.047) * h * .19, y + sin(k * 1.047) * h * .19, h * .095, c); b.disc(x, y, h * .13, C.white).disc(x, y, h * .08, C.red); b.petal(x + w * .5, y - s * h * .32, s * .9, h * .4, h * .08, C.green).petal(x + w * .5, y - s * h * .32, PI - s * .9, h * .4, h * .08, C.green); }
}
function side45(b) { // 南北壁：经变没有画，只留素壁和边饰
  b.fill(C.lime); wash(b, 40, .2); b.fill(C.clay, 0, .5); b.box(b.mw / 2, .5, b.mw / 2, .014, C.brown); for (let i = 0; i < 7; i++) { const x = .4 + i * .785; b.draw(x - .28, .08, x + .28, .42, (u, v) => { const a = abs(u - x) / .28; return a > 1 ? .02 : abs(v - .25) - .14 * (1 - a * a) ** .6 - .02; }, C.rust, .7).disc(x, .25, .06, C.green, .8); }
  scroll(b, 0, b.mw, 2.98, .22); beadBand(b, 0, b.mw, 2.83, .06); scroll(b, 0, b.mw, .62, .16, C.deep);
  for (const x of [.1, b.mw - .1]) { b.box(x, 1.76, .1, 1.05, C.rust); for (let i = 0; i < 10; i++) b.disc(x, .82 + i * .2, .07, C.white).disc(x, .82 + i * .2, .055, i % 2 ? C.green : C.blue).disc(x, .82 + i * .2, .02, C.red); }
}
function west45(b) { // 西壁：大龛外面一圈团花边，两边各留一个背光的位置
  side45(b); const x = b.mw / 2; b.box(x, 1.8, 1.72, 1.2, C.rust).box(x, 1.8, 1.68, 1.16, C.cream); for (const s of [-1, 1]) for (let y = .75; y < 2.95; y += .26) rosette(b, x + s * 1.6, y + .1, .1, [[C.blue, C.sky], [C.red, C.rose]], 6); for (let k = 0; k < 13; k++) rosette(b, x - 1.5 + k * .25, 2.96, .1, [[C.green, C.pale], [C.red, C.rose]], 6);
  for (const s of [-1, 1]) { const u = x + s * 2.18; b.box(u, 1.65, .4, .95, C.rose, .6); halo(b, u, .85, .72, 1.5); canopy(b, u, 2.5, .62); }
}
function slope45(b) {
  b.fill(C.rose); let j = 0; for (let y = .34; y < 1.95; y += .235, j++) for (let i = 0, x = .13; x < b.mw; x += .235, i++) { const c = (i + j) % 4; b.box(x, y + .1, .107, .107, [C.cream, C.pale, C.cream, C.rose][c]).disc(x, y + .125, .07, [C.green, C.red, C.blue, C.rust][c]).disc(x, y + .125, .052, C.cream).oval(x, y + .055, .055, .05, [C.rust, C.green, C.brown, C.blue][c]).box(x, y + .008, .07, .012, C.ochre); }
  b.fill(C.brown, 0, .3); scroll(b, 0, b.mw, .16, .24); drape(b, .9, b.mw - .9, 2.24, .3, 13);
}
function crown45(b) {
  const m = b.mw / 2, sq = (r, c) => b.box(m, m, r, r, c); b.fill(C.dark);
  for (let s = 0; s < 4; s++) { frame(b, m, s, .99, .13, (q) => scroll(q, 0, 1.98, .065, .13)); frame(b, m, s, .85, .07, (q) => beadBand(q, 0, 1.7, .035, .065)); frame(b, m, s, .77, .16, (q) => { q.fill(C.green); for (let i = 0; i < 9; i++) rosette(q, .09 + i * .17, .08, .07, [[C.red, C.rose], [C.blue, C.sky]], 6); }); frame(b, m, s, .6, .05, (q) => beadBand(q, 0, 1.2, .025, .045, C.rust)); }
  sq(.55, C.lapis); sq(.535, C.blue); rosette(b, m, m, .43, [[C.green, C.pale], [C.red, C.rose], [C.blue, C.sky]], 10); for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) rosette(b, m + x * .43, m + y * .43, .1, [[C.red, C.rose], [C.green, C.pale]], 6);
}
function niche45(b) { b.fill(C.rose); wash(b, 16, .2); const m = b.mw / 2; for (const [u, k] of [[-1, .7], [-.55, .82], [.55, .82], [1, .7]]) halo(b, m + u, .4, .5 * k, 1.5 * k, { flame: false, seat: false }); halo(b, m, .25, 1, 1.9, { seat: false }); drape(b, 0, b.mw, 3.02, .4, 9); for (let i = 0; i < 6; i++) ribbon(b, m + (i - 2.5) * .48, 2.42 - abs(i - 2.5) * .05, .36, i < 3 ? 1 : -1, [C.green, C.blue][i % 2], C.white); }

function strips(at) { // 窟檐阑额上的菱形、联珠；地上的莲花砖；没有画的灰泥
  const a = at('band'); a.fill(C.red); for (let i = 0; i < 10; i++) { const x = .25 + i * .5; a.poly([[x - .24, .175], [x, .33], [x + .24, .175], [x, .02]], C.white).poly([[x - .2, .175], [x, .3], [x + .2, .175], [x, .05]], i % 2 ? C.green : C.blue).disc(x, .175, .06, C.white).disc(x, .175, .04, C.red); } beadBand(at('beads'), 0, 5, .125, .25, C.rust);
  const f = at('brick'); f.fill([132, 116, 96]); f.box(.17, .17, .16, .16, [172, 156, 132]); for (let i = 0; i < 8; i++) f.petal(.17, .17, i * .785, .125, .032, [146, 128, 104]).petal(.17, .17, i * .785, .115, .022, [182, 166, 142]); f.disc(.17, .17, .036, [146, 128, 104]).disc(.17, .17, .026, [178, 162, 138]); for (const [x, y] of [[.03, .03], [.31, .03], [.03, .31], [.31, .31]]) f.disc(x, y, .035, [150, 134, 110]);
  const c = at('cloth'); c.fill(C.lime); wash(c, 20, .4);
}
// 一张图分很多笔画：每次叫 step(毫秒)，画完回传 true。k：1 是 2048 宽，.5 是手机。进了场景以后才在每一格里画一点，走到窟前早就画完了
export function wallPainter(k = 1) {
  const w = ATLAS.w * k, h = ATLAS.h * k, px = new Uint8Array(w * h * 4).fill(255), q = [], at = (n) => new Brush(px, w, SPOTS[n], k, q); let next = 0, i = 0;
  const jobs = [['west285', west285], ['north285', (b) => side285(b, true)], ['south285', (b) => side285(b, false)], ['east285', east285], ['slopeE', (b) => slope285(b, 0)], ['slopeN', (b) => slope285(b, 1)], ['slopeW', (b) => slope285(b, 2)], ['slopeS', (b) => slope285(b, 3)], ['crown285', crown285], ['niche285', niche285], ['west45', west45], ['side45', side45], ['slope45', slope45], ['crown45', crown45], ['niche45', niche45], [null, () => strips(at)]];
  return { px, w, h, step(ms) { const end = performance.now() + ms; for (;;) { if (i === q.length) { if (next === jobs.length) return true; q.length = i = 0; seed = 285 + next * 31; const [n, f] = jobs[next++]; f(n && at(n)); } q[i++](); if (i % 8 === 0 && performance.now() > end) return false; } } };
}
