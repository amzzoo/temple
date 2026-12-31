// 静山寺 · 夜摩天的迦那迦牟尼佛塔，高精度的形体（#783）。经（正法念处经卷四十七）：「閻浮那陀金寶妙塔，真珠網覆，有七寶柱而為莊嚴，種種雜寶、種種光明」。
// 轮廓、尺寸、原点、门的方向照 yama-forms.js 的 stupa() 和 pearls()，走近换上时不跳；细部（线脚、龛楣、莲瓣、卷草、嵌宝）是设计。只算数字，放在 worker 里也能跑。
import { STUPA, POSTS } from '../shared/yama.js';
import { Profile, Shape, TAU, circle, clamp, facets, maps, mix, rect, smooth } from './carve-kit.js';

const PI = Math.PI, OUT = STUPA.room + STUPA.wall, IN = STUPA.room, H = 5.2, GAP = Math.asin(STUPA.door / OUT), GIN = Math.asin(STUPA.door / IN), DOME = { y: 7.6, r: 6.7, h: 6.1 };
const domeR = (t) => DOME.r * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - .1) / .9) ** 2.1));
// 料：金是暖的、不亮黄（线性的颜色）；七宝的次序同原来：金、银、琉璃、颇梨、砗磲、赤珠、金刚
const GOLD = [.86, .50, .165], SILVER = [.60, .66, .72], BLUE = 0x1d4f9c, TEAL = 0x17705f, SHELL = 0xe6d8c0, RUBY = 0x9c2a34, ICE = 0x6fc0d8, SEVEN = [GOLD, SILVER, BLUE, TEAL, SHELL, RUBY, ICE];
const cast = { c: GOLD, rep: .9 }, wall = { k: 'bright', c: GOLD, map: 'diaper', rep: 1.05 }, worn = { k: 'bright', c: GOLD, rep: .9 }, net = { c: GOLD, map: 'diaper', rep: 1.15 }, set = (c, map, turns) => ({ k: 'inlay', c, map, fit: true, turns }), chased = (map, turns) => ({ c: GOLD, map, fit: true, turns });

export function carve(low = false, size = low ? 512 : 1024) { // size：花纹一张多大
  const floor = new Shape(), body = new Shape(), crown = new Shape(), N = (hero, mid) => (low ? mid : hero);

  // ---------- 地：金边、琉璃地一圈嵌金卷草，塔里三重莲花 ----------
  floor.sweep(new Profile(10.8, -.5, cast).to(10.8, -.02).bow(-.05, .05, .018, 2).to(10.24, .035, chased('frieze', 60)).to(10.12, .035, worn).to(8.4, .035, set(BLUE, 'scroll', 34)).to(8.28, .035, worn).to(6.6, .035, cast).to(5.62, .035, cast).to(5.5, .035, worn).to(0, .035, { k: 'inlay', c: 0x7d5a24, map: 'grain', rep: .9 }), circle(N(76, 34), 8));
  floor.sun = 0; for (const [r, w, k, c, rim] of [[5.5, 3.2, 14, SHELL, GOLD], [3.6, 1.5, 10, RUBY, GOLD], [1.8, .3, 8, SHELL, GOLD]]) for (let i = 0; i < k; i++) {
    const t = i / k * TAU, d = [Math.cos(t), 0, Math.sin(t)]; floor.at({ o: [d[0] * w, .043 + (7 - r) * .003, d[2] * w], x: [d[2], 0, -d[0]], y: d, z: [0, 1, 0] }, () => floor.petal({ w: Math.sin(PI / k * .94) * (r + w) / 2, L: r - w, belly: .008, cup: .006, ao: .72, ink: { k: 'inlay', c, map: 'petal' }, nu: N(4, 2), nv: N(4, 3) }));
  }

  // ---------- 塔身：基座、宝龛、檐下一圈莲瓣 ----------
  const ring = [circle(N(52, 30), OUT, PI / 2 + GAP, PI / 2 - GAP + TAU)[0]], belt = N(80, 80);
  body.tag('wall', () => {
    body.sweep(new Profile(7.02, 0, cast).to(7.02, .06).to(7, .08).to(7, .46, set(BLUE, 'scroll', 90)).to(7.03, .5, cast).bow(0, .1, .02, N(3, 2), worn).to(7.02, .62).bow(0, .06, .014, N(2, 1)).to(7, .7), ring);
    body.sweep(new Profile(7, 4.4, cast).bow(.09, .07, -.02, 2).to(7.12, 4.48, worn).to(7.12, 4.92, chased('frieze', belt)).to(7.14, 4.94, worn).bow(0, .08, .018, N(3, 1)).to(7.12, 5.2, cast), ring);
  });
  const M = 13, wide = OUT * (TAU - 2 * GAP) / M, e = wide / 2, hw = .82, arch = (x) => 3 + Math.sqrt(Math.max(0, hw * hw - x * x)), J = N(14, 8);
  const line = [[-hw, 1, -1, 0], ...Array.from({ length: J + 1 }, (_, j) => { const a = PI - j / J * PI; return [Math.cos(a) * hw, 3 + Math.sin(a) * hw, Math.cos(a), Math.sin(a)]; }), [hw, 1, 1, 0]]; // 龛口：一边上去、绕过圆拱、另一边下来，带着往外的方向
  const frame = [[0, -.02], [0, .05], [.035, .078], [.075, .05], [.1, .042], [.135, .082], [.165, .06], [.18, -.012]], peak = (a) => 1 + 1.35 * Math.exp(-(((a - .5) / .085) ** 2)) + .25 * Math.exp(-(((a - .5) / .2) ** 2)); // 龛楣到顶上收成一个尖
  for (let i = 0; i < M; i++) {
    const t = PI / 2 + GAP + (TAU - 2 * GAP) * (i + .5) / M, hex = SEVEN[1 + i % 6], other = SEVEN[1 + (i + 3) % 6], shift = i * wide;
    body.bend(([x, y, z], n) => { const a = t - x / OUT, c = Math.cos(a), s = Math.sin(a); return [[c * (OUT + z), y, s * (OUT + z)], [c * n[2] + s * n[0], n[1], s * n[2] - c * n[0]]]; }, () => {
      const face = (nu, nv, f, ink = wall, ao = () => 1) => body.sheet(nu, nv, (u, v) => { const p = f(u, v); return { p, n: [0, 0, 1], uv: ink.map === 'scroll' ? [p[1], u] : [p[0] + shift, p[1]], ao: ao(u, v) }; }, { ink, flip: true });
      body.tag('wall', () => {
        for (const s of [-1, 1]) face(2, 1, (u, v) => [s < 0 ? mix(-e, -hw, u) : mix(hw, e, u), mix(.7, 4.4, v), 0]);
        face(4, 1, (u, v) => [mix(-hw, hw, u), mix(.7, 1, v), 0]); face(J, 1, (u, v) => { const x = -Math.cos(u * PI) * hw; return [x, mix(arch(x), 4.4, v), 0]; });
        if (i === 0 || i === M - 1) { // 门两边的立框
          const s = i ? -1 : 1, x = s * (e - .24); face(1, 1, (u, v) => [x + mix(-.2, .2, u), mix(.3, 4.38, v), .034], { ...set(BLUE, 'scroll'), rep: 1 }); for (const k of [-1, 1]) body.block(x + k * .22 - .022, .3, -.02, x + k * .22 + .022, 4.4, .046, worn, { b: .012, skip: '-z-y+y' }); body.block(x - .24, 0, -.02, x + .24, .3, .05, worn, { b: .02, skip: '-z-y' });
        }
        if (i < M - 1) { // 龛和龛中间一条：竖着一道卷草，上下有座有斗
          const w = .2, z = .036, ink = { ...set(i & 1 ? BLUE : TEAL, 'scroll'), rep: 1 }; face(1, 1, (u, v) => [-e + mix(-w, w, u), mix(.72, 4.38, v), z], ink); for (const s of [-1, 1]) body.sheet(1, 1, (u, v) => ({ p: [-e + s * w, mix(.72, 4.38, v), z * u], n: [s, 0, 0], uv: [v * 3, u * z] }), { ink: worn, flip: s > 0 });
          if (!low) for (const y of [.72, 4.2]) body.block(-e - w - .03, y, -.01, -e + w + .03, y + .16, .05, worn, { b: .02, skip: '-z' });
        }
      });
      body.tag('niche', () => {
        const all = line.length - 1; body.sheet(all, 1, (u, v) => { const q = line[Math.round(u * all)]; return { p: [q[0], q[1], -v * .16], n: [-q[2], -q[3], 0], uv: [u * 5, v * .16], ao: mix(.8, .3, v) }; }, { ink: cast }); body.sheet(1, 1, (u, v) => ({ p: [mix(-hw, hw, u), 1, mix(0, -.16, v)], n: [0, 1, 0], uv: [u * 2, v * .16], ao: mix(.9, .4, v) }), { ink: worn, flip: true });
        body.sheet(N(6, 4), N(4, 2), (u, v) => { const x = mix(-hw, hw, u), y = mix(1, arch(x), v), d = Math.min(hw - Math.abs(x), y - 1, hw + .02 - Math.hypot(x, Math.max(0, y - 3))); return { p: [x, y, -.16], n: [0, 0, 1], uv: [x, y], ao: mix(.3, .95, smooth(0, .34, d)) }; }, { ink: { k: 'inlay', c: hex, map: 'diaper', rep: 1.6 }, flip: true });
        const rows = low ? [0, 2, 5, 7] : [0, 1, 2, 4, 5, 7], F = [...rows].map((r) => frame[r]), nf = F.length - 1; body.sheet(all, nf, (u, v) => { const q = line[Math.round(u * all)], [d, z] = F[Math.round(v * nf)], k = d * peak((Math.round(u * all) - 1) / (all - 2)); return { p: [q[0] + q[2] * k, q[1] + q[3] * k, z], uv: [u * 6, d * 3], ao: z < .045 ? .6 : 1 }; }, { ink: worn, flip: true });
        if (!low) for (const s of [-1, 1]) body.block(s * .91 - .13, .88, -.02, s * .91 + .13, 1.03, .065, worn, { b: .025, skip: '-z' }); // 龛脚
        const stud = (x, y, z, o) => body.at({ o: [x, y, z], x: [1, 0, 0], y: [0, 0, 1], z: [0, -1, 0] }, () => body.gem({ gold: worn, ...o })); // 嵌在墙上，朝外
        stud(0, 4.0, .045, { rx: .065, ry: .09, h: .045, c: other, n: N(8, 5), dome: N(2, 1) });
        // 当中一块圆宝：金槽围着，外面十二瓣
        const k = N(10, 0); for (let j = 0; j < k; j++) { const a = j / k * TAU, c = Math.cos(a), s = Math.sin(a); body.at({ o: [c * .34, 2.5 + s * .34, -.13], x: [s, -c, 0], y: [c, s, 0], z: [0, 0, 1] }, () => body.petal({ w: .1, L: .27, belly: .04, cup: .2, curl: .02, ink: { c: GOLD, map: 'petal' }, nu: 2, nv: N(3, 2) })); }
        stud(0, 2.5, -.13, { rx: .325, h: .385, c: hex === ICE ? RUBY : ICE, n: N(14, 8), dome: N(3, 2), cut: true });
        if (!low) for (const [x, m] of [[-.24, 1], [0, 3], [.24, 1]]) for (let j = 0; j < m; j++) { const y = 2.03 - Math.abs(x) * -.35 - j * .15; body.at({ o: [x, y - .1, -.085], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => (j === m - 1 ? body.ball(.062, { k: 'gem', c: other }, N(6, 5), 3) : body.ball(.05, { k: 'pearl', c: SHELL }, N(6, 4), N(3, 2)))); }
      });
    });
  }

  // ---------- 门：琉璃的门柱嵌金卷草，上面一道横楣 ----------
  body.tag('door', () => {
    for (const s of [-1, 1]) { const a = s * 2.22, b = s * 2.72, x0 = Math.min(a, b), x1 = Math.max(a, b); body.block(x0, .3, 5.6, x1, 4.1, 6.5, worn, { b: .035, skip: '+x-x+z-z' }).block(x0 - .0, 0, 5.58, x1, .3, 6.53, worn, { b: .03 }); body.block(x0, 4.1, 5.58, x1, 4.3, 6.53, worn, { b: .04 });
      const vine = { ...set(BLUE, 'scroll'), rep: 1 }; for (const [p, q, n] of [[[a, 5.635], [a, 6.465], [-s, 0, 0]], [[x0 + .035, 6.5], [x1 - .035, 6.5], [0, 0, 1]], [[x0 + .035, 5.6], [x1 - .035, 5.6], [0, 0, -1]]]) body.sheet(1, 1, (u, v) => ({ p: [mix(p[0], q[0], u), mix(.3, 4.1, v), mix(p[1], q[1], u)], n, uv: [mix(.3, 4.1, v) * 1.6, u], ao: n[2] < 0 ? .7 : 1 }), { ink: vine }); }
    body.block(-2.95, 4.3, 5.5, 2.95, 4.42, 7.3, worn, { b: .04 }).block(-2.9, 4.42, 5.55, 2.9, 5.02, 7.24, cast, { b: .02, skip: '+z-y+y' }).block(-2.97, 5.02, 5.5, 2.97, 5.2, 7.31, worn, { b: .05 });
    body.sheet(1, 1, (u, v) => ({ p: [mix(-2.9, 2.9, u), mix(4.42, 5.02, v), 7.24], n: [0, 0, 1], uv: [u * 9, v], ao: .92 }), { ink: { k: 'inlay', c: BLUE, map: 'scroll' }, flip: true });
    for (let i = 0; i < 5; i++) body.at({ o: [(i - 2) * 1.16, 4.72, 7.235], x: [1, 0, 0], y: [0, 0, 1], z: [0, -1, 0] }, () => body.gem({ rx: .13, ry: .17, h: .075, c: SEVEN[[5, 3, 6, 3, 5][i]], n: N(14, 8), gold: worn }));
  });

  // ---------- 七宝柱：七宝各两根，柱身嵌金卷草，莲瓣的柱头 ----------
  POSTS.forEach(([px, pz], i) => body.tag('posts', () => body.at({ o: [px - STUPA.x, 0, pz - STUPA.z], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => {
    const j = Math.min(i, 13 - i), c = SEVEN[j], vine = { ...(j < 2 ? { c } : { k: 'inlay', c }), map: 'scroll', rep: .84, turns: 2 }, n = N(13, 6), P = new Profile(.52, 0, worn), arc = N(2, 1);
    P.to(.52, .08).bow(-.02, .15, .04, 2).bow(-.05, .1, -.025, arc, cast).bow(-.01, .1, .025, arc, worn).to(.375, .52, cast);
    P.to(.4, 1.72, vine).to(.375, 2.29, vine).to(.42, 2.3, worn).to(.43, 2.33).to(.43, 2.51, chased('frieze', 5)).to(.42, 2.54, worn).to(.36, 2.55, cast).to(.325, 3.98, vine);
    P.to(.37, 4, worn).bow(.0, .12, .06, arc).to(.35, 4.2, cast).bow(.35, .47, -.07, N(3, 2)).to(.73, 4.7, worn).to(.74, 4.9).to(.6, 4.92, cast); body.sweep(P, circle(n));
    const m = N(9, 5); for (let a = 0; a < m; a++) { const t = a / m * TAU, x = Math.cos(t), z = Math.sin(t); body.at({ o: [x * .37, 4.25, z * .37], x: [z, 0, -x], y: [x * .56, .83, z * .56], z: [x * .83, -.56, z * .83] }, () => body.petal({ w: .125, L: .48, belly: .03, cup: .22, curl: .07, ink: { ...(j < 2 ? { k: 'bright', c: j ? GOLD : SILVER } : { k: 'inlay', c }), map: 'petal' }, nu: 2, nv: N(3, 2) })); }
  })));

  // ---------- 塔里：上下两道边、藻井的莲花 ----------
  body.sun = 0; const back = [circle(N(48, 26), IN, PI / 2 + GIN, PI / 2 - GIN + TAU)[0]];
  body.tag('inside', () => {
    body.dim = .86; body.sweep(new Profile(6.1, 5.2, { k: 'inlay', c: BLUE }).to(6.1, 4.47, set(BLUE, 'scroll', 50)).to(6.06, 4.45, worn).bow(0, -.09, .02, N(3, 1)).to(6.05, 4.34).bow(0, -.08, .015, N(2, 1)).to(6.1, 4.25), back).sweep(new Profile(6.1, 4.25, cast).to(6.1, .7), back).sweep(new Profile(6.1, .7, worn).to(6.06, .69).bow(0, -.12, .02, N(3, 1)).to(6.1, .55).to(6.1, .05, set(BLUE, 'scroll', 68)).to(6.1, 0, worn), back);
    body.sweep(new Profile(6.12, H, { k: 'inlay', c: BLUE }).to(5.4, H, set(BLUE, 'scroll', 44)).to(5.3, H, worn).to(4.35, H, { k: 'inlay', c: 0x15356f, map: 'diaper', rep: 1.1 }).to(0, H), circle(N(36, 20), 5)); // 朝下
    for (const [r0, r1, k, y, c] of [[.6, 4.2, 16, .05, GOLD], [.2, 2.1, 10, .13, RUBY]]) for (let i = 0; i < k; i++) { const t = (i + .5) / k * TAU, x = Math.cos(t), z = Math.sin(t); body.at({ o: [x * r0, H - y, z * r0], x: [z, 0, -x], y: [x, 0, z], z: [0, -1, 0] }, () => body.petal({ w: Math.sin(PI / k) * (r0 + r1) * .52, L: r1 - r0, belly: .05, cup: .05, curl: .06, ao: .5, ink: { ...(c === GOLD ? { c } : { k: 'inlay', c }), map: 'petal' }, nu: 2, nv: N(5, 3) })); }
    body.at({ o: [0, H - .15, 0], x: [1, 0, 0], y: [0, -1, 0], z: [0, 0, 1] }, () => body.gem({ rx: .22, h: .14, c: ICE, n: N(14, 8), gold: worn, cut: true })); body.dim = 1; body.sun = 1;
  });

  // ---------- 檐、两重台、覆钵 ----------
  const around = circle(N(56, 34), 9);
  body.tag('eaves', () => {
    body.sweep(new Profile(6.98, 5.18, cast).to(7.5, 5.07).to(8.4, 4.88, set(BLUE, 'scroll', 52)).to(9.72, 4.88, net).bow(.18, 0, .02, 1, worn).bow(.2, .17, .03, 2).to(10.1, 5.07, cast).to(10.1, 5.38, set(BLUE, 'scroll', 200)).to(10.12, 5.4, worn).bow(.27, .13, -.04, 2).to(10.4, 5.57, worn).to(10.4, 5.83, chased('scroll', 180)).bow(-.04, .03, .01, 1, worn)
      .to(9.2, 5.89, chased('frieze', 50)).to(8.9, 5.9, cast).to(8.9, 6.28, set(TEAL, 'scroll', 120)).bow(.17, .08, -.02, 2, worn).to(9.1, 6.37).bow(0, .17, .025, N(2, 1)).bow(-.05, .04, .01, 1).to(7.92, 6.62, { k: 'inlay', c: SHELL, map: 'diaper', rep: 1.1 }).to(7.86, 6.62, worn).to(7.7, 7.16, set(RUBY, 'scroll', 74)).bow(.22, .1, -.03, 2, worn).to(7.95, 7.29).bow(0, .18, .025, N(2, 1)).to(6.9, 7.54, cast).to(6.7, 7.6), around);
    const k = 30; for (let i = 0; i < k; i++) { const t = (i + .5) / k * TAU, x = Math.cos(t), z = Math.sin(t), L = Math.hypot(1.3, .55), c = 1.3 / L, s = .55 / L; body.at({ o: [x * 6.6, 7.35, z * 6.6], x: [z, 0, -x], y: [x * c, s, z * c], z: [-x * s * -1, c * -1, -z * s * -1] }, () => body.petal({ w: .78, L: L - .11, belly: .1, cup: .1, curl: 0, ink: { c: GOLD, map: 'petal' }, nu: N(4, 2), nv: N(5, 3) })); } // 仰莲
    const g = N(24, 0); for (let i = 0; i < g; i++) { const t = (i + .5) / g * TAU, x = Math.cos(t), z = Math.sin(t); body.at({ o: [x * 10.1, 5.225, z * 10.1], x: [z, 0, -x], y: [x, 0, z], z: [0, -1, 0] }, () => body.gem({ rx: .085, ry: .1, h: .05, c: SEVEN[[5, 6, 3, 4][i % 4]], n: N(8, 5), dome: N(2, 1), gold: worn })); }
  });
  body.tag('dome', () => {
    const P = new Profile(domeR(0), DOME.y, cast), n = N(16, 9); let done = [.12, .3].map((t) => [t, false]);
    for (let i = 1; i <= n; i++) { const t = i / n; P.to(Math.max(1.6, domeR(t)), DOME.y + DOME.h * t, worn); } body.sweep(P, circle(N(50, 26), 6));
    for (const [t] of done) { const r = domeR(t), y = DOME.y + DOME.h * t; body.sweep(new Profile(r + .02, y - .15, worn).to(r + .09, y - .08, worn).to(r + .09, y + .07, set(BLUE, 'scroll', t < .2 ? 270 : 250)).to(r + .1, y + .09, worn).to(r - .05, y + .16), circle(N(50, 26), 6)); }
  });

  // ---------- 真珠网：覆钵上两组斜线交织，线结的地方嵌宝；檐下垂珠 ----------
  body.tag('pearls', () => {
    const pearl = { k: 'pearl', c: 0xfff0dc }, thread = { c: GOLD, rep: 3 }, S = N(20, 14), K = N(26, 18), pos = (i, way, t, d = .07) => { const r = domeR(t) + d, a = i / S * TAU + way * t * 1.25; return [Math.cos(a) * r, DOME.y + DOME.h * t, Math.sin(a) * r, a]; };
    for (const way of [-1, 1]) for (let i = 0; i < S; i++) {
      for (let k = 0; k <= K; k++) { const t = .02 + .9 * k / K, [x, y, z, a] = pos(i, way, t), knot = k % 5 === 0, s = (domeR(t - .01) - domeR(t + .01)) / (.02 * DOME.h), l = Math.hypot(1, s), o = [Math.cos(a) / l, s / l, Math.sin(a) / l], u = [-Math.sin(a), 0, Math.cos(a)], w = [o[1] * u[2] - o[2] * u[1], o[2] * u[0] - o[0] * u[2], o[0] * u[1] - o[1] * u[0]]; body.at({ o: [x, y, z], x: w, y: o, z: u.map((q) => -q) }, () => body.ball(knot ? .13 : .075, knot ? { k: 'gem', c: SEVEN[[5, 3, 6, 2][(i + k / 5) % 4]] } : pearl, knot ? N(4, 5) : N(5, 4), knot ? N(2, 1) : 1, { half: true })); }
      const n = N(13, 6); body.sheet(n, 1, (u, v) => { const t = .0 + .94 * u, [x, y, z] = pos(i, way, t, .035), a = pos(i, way, t)[3] + (v - .5) * .034 / domeR(t); return { p: [Math.cos(a) * Math.hypot(x, z), y, Math.sin(a) * Math.hypot(x, z)], n: [Math.cos(a), .4, Math.sin(a)], uv: [u * 8, v * .03] }; }, { ink: thread });
    }
    const E = N(56, 36); for (let i = 0; i < E; i++) { const a = i / E * TAU, n = 3 + Math.round((1 - Math.abs((i % 4) - 2) / 2) * 3), c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < n; k++) { const last = k === n - 1; body.at({ o: [c * 10.1, 4.95 - k * .18, s * 10.1], x: [1, 0, 0], y: [0, last ? 1.05 : 1, 0], z: [0, 0, 1] }, () => body.ball(last ? .115 : .07, last ? { k: 'gem', c: SEVEN[[6, 5, 3, 5][i % 4]] } : pearl, 5, last ? 3 : N(3, 2))); }
      body.sheet(1, 1, (u, v) => ({ p: [c * 10.1 - s * (u - .5) * .02, 4.96 - v * (n - 1) * .18, s * 10.1 + c * (u - .5) * .02], n: [c, 0, s] }), { ink: thread }); }
  });

  // ---------- 方龛、五重伞盖、金刚宝顶 ----------
  const top = DOME.y + DOME.h, y0 = top + 1.62, tall = STUPA.height - 1.3 - y0, sq = rect(0, 0);
  crown.sweep(new Profile(1.9, top - .35, worn).to(1.9, top - .3).to(1.86, top - .28, cast).to(1.86, top - .12, { c: GOLD, map: 'frieze', rep: 1 / .5 }).to(1.9, top - .1, worn).to(1.9, top - .05).to(1.45, top - .05, cast).to(1.45, top + .05, worn).to(1.42, top + .07, cast).to(1.42, top + 1, { c: GOLD, map: 'diaper', rep: 1.07 }).to(1.46, top + 1.03, worn).bow(.27, .13, -.04, N(3, 2)).to(1.75, top + 1.18).to(1.75, top + 1.4, { c: GOLD, map: 'scroll', rep: 1 / .22 }).to(1.72, top + 1.42, worn).to(1.35, top + 1.42, cast).to(1.35, top + 1.6, { k: 'inlay', c: RUBY, map: 'scroll', rep: 1 / .18 }).to(1.32, top + 1.62, worn).to(0, top + 1.62, cast), rect(1e-6, 1e-6).map((s) => s.map((q, i, a) => ({ ...q, s: i ? 2.8 : 0 }))));
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { crown.at({ o: [x * 1.42, top + .54, z * 1.42], x: [z, 0, -x], y: [x, 0, z], z: [0, -1, 0] }, () => { crown.gem({ rx: .24, h: .1, c: ICE, n: N(12, 8), gold: worn, cut: true }); const k = N(12, 0); for (let i = 0; i < k; i++) { const a = i / k * TAU, c = Math.cos(a), s = Math.sin(a); crown.at({ o: [c * .3, .012, s * .3], x: [s, 0, -c], y: [c, 0, s], z: [0, 1, 0] }, () => crown.petal({ w: .075, L: .2, belly: .025, cup: .1, ink: worn, nu: 2, nv: 2 })); } }); }
  const mast = new Profile(.24, y0, worn); for (let i = 0; i < 5; i++) { const h = y0 + tall * (i + .9) / 5, r = mix(.235, .165, (h - y0) / tall); mast.to(r, h - .34, cast).bow(0, .08, .03, N(3, 1), worn).to(r - .01, h - .24, cast); } mast.to(.16, y0 + tall, cast); crown.dim = .5; crown.sweep(mast, circle(N(8, 6))); crown.dim = 1;
  for (let i = 0; i < 5; i++) { const r = 1.95 - i * .29, h = y0 + tall * (i + .9) / 5; crown.sweep(new Profile(.18, h - .12, cast).to(r - .08, h - .19, { c: GOLD, map: 'petal', fit: true, turns: 16 }).to(r - .02, h - .21, worn).to(r + .02, h - .21).to(r + .05, h - .05, chased('frieze', Math.round(r * 32))).bow(-.07, .05, .02, 2, worn).to(r * .5, h + .16, { c: GOLD, map: 'petal', fit: true, turns: 16 }).bow(.12 - r * .5, .1, -.02, 2, cast), circle(N(28, 16), r)); if (!low) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, c = Math.cos(a), s = Math.sin(a); crown.at({ o: [c * r * .74, h + .045, s * r * .74], x: [s, 0, -c], y: [c * .3, .95, s * .3], z: [c, 0, s].map((q) => q) }, () => crown.ball(.045, { k: 'gem', c: SEVEN[[5, 6, 3, 2][k % 4]] }, 6, 2, { half: true })); } }
  const f = STUPA.height - 1.3, d = new Profile(.16, f, worn).to(.2, f + .03).to(.17, f + .08, worn); crown.sweep(d, circle(N(12, 8))); const cut = { k: 'glow', c: ICE, lift: 1.1 };
  crown.sweep(new Profile(.18, f + .08, cut).to(.5, f + .36).to(.5, f + .4).to(.36, f + .8).to(.001, f + 1.3), facets(12), { sharp: 2 }); // 切了面的金刚
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, c = Math.cos(a), s = Math.sin(a); crown.at({ o: [c * .17, f + .02, s * .17], x: [s, 0, -c], y: [c * .7, .71, s * .7], z: [c * .71, -.7, s * .71] }, () => crown.petal({ w: .12, L: .4, belly: .02, cup: .2, curl: 0, ink: { c: GOLD, map: 'petal' }, nu: 2, nv: N(4, 2) })); }

  return { parts: { floor: floor.done(), body: body.done(), crown: crown.done() }, map: maps(size, ['grain', 'scroll', 'diaper', 'frieze', 'petal']), stats: { ...body.stats, floor: floor.faces, body: body.faces, crown: crown.faces } };
}
