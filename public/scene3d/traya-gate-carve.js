// 静山寺 · 忉利天南门（访客走进来的那一座），高精度的形体（#783）。经（长阿含经卷二十忉利天品）：
//   「城高百由旬，上廣六十由旬。城門高六十由旬，廣三十由旬」：高 30、厚 18、门洞 9 × 18，照旧；「金城銀門」：墙、墩是金的，门扇、券的一圈是银的；「其城門有五百鬼神」不画。起世经六「其門兩邊，並有樓櫓」：上面的楼。
// 轮廓、尺寸、原点照 traya-gate.js（烘在图里的那一座）；门楼、藻井、宝相花、门钉、斗栱是设计。券洞的藻井、一排排边饰、两间各两扇的门扇分格和尺寸，取自 Codex 的 H10（98b003d）；表面的錾花、花瓣、宝石、明暗是这里另做的，只留这一个版本。只算数字，放在 worker 里也能跑。
import { GATE } from '../shared/trayastrimsa.js';
import { LAYER, Profile, Shape, TAU, circle, maps, mix, rect } from './carve-kit.js';
import { DEEP, GEMS, ICE, LAMP, LAPIS, ROSE, RUBY, SHELL, TEAL, along, archFill, archWay, around, bloom, cast, chased, facing, foil, gem, jewel, leaf, nail, pane, plank, plate, rail, roof, set, shift, silver, storey, upright, window, worn } from './traya-house-carve.js';

const { PI, sin, cos, sqrt } = Math, K = GATE.high / 20; // 原来照高 20 摆，放大 K 倍
export const MID = (GATE.z0 + GATE.z1) / 2; // 原点：门洞正中的地面
const A = GATE.half, R = 3.05 * K, CY = 8.95 * K, WALL = 3.4 * K, VR = 3.445 * K, VY = 8.955 * K, FACE = 9.9, WIDE = 7.98, PX = 11.34, PW = 3.36, PD = 12.87; // 门洞的半宽、拱的半径和圆心；洞里的墙、藻井的半径和圆心；正面的墙面、墩的边、墩的中心和半宽半深

export function carve(low = false, size = low ? 512 : 1024) { // size：花纹一张多大
  const N = (a, b) => (low ? b : a), q2 = N(2, 1), q1 = N(1, 0), wall = new Shape(), hall = new Shape(), tower = new Shape();

  // ---------- 门面：里外一样，朝 +z 画一次，转过去再画一次 ----------
  const facade = (m) => {
    const ARCH = archWay(A, 0, CY, R, N(15, 9));
    m.tag('券边', () => { // 券：里圈金、一道联珠，中间一圈银地浮着宝相花，外圈磨亮的金
      m.at(upright(0, 0, FACE), () => m.sweep(new Profile(.001, .1, cast).to(.001, -.9), ARCH).sweep(new Profile(1.45, 0, cast).to(1.42, .13, worn).to(1.28, .18).to(1.2, .1, cast).to(1.17, .05, N(plate('scroll', 1.18, 'parcel'), plate('scroll', 1.18, 'parcel'))).to(.36, .05).to(.32, .12, chased('frieze')).to(.1, .15).to(.06, .18, worn).to(.001, .1), ARCH));
      const k = N(15, 7); for (let i = 0; i < k; i++) { const p = along(ARCH, (i + .5) / k), big = !(i & 1); m.at(facing(p.x + p.dx * .77, p.y + p.dy * .77, FACE + .06, Math.atan2(p.dx, p.dy)), () => bloom(m, big ? .5 : .3, { q: big && p.y < 5 ? q2 : p.y < 8 ? q1 : 0, h: p.y < 3.6 ? .1 : big ? .2 : .12, n: big ? 8 : 6, inner: leaf(big ? SHELL : ROSE), heart: GEMS[(i >> 1) % 4] })); }
    });
    m.tag('券上的宝', () => { const n = N(9, 5); for (let i = 0; i < n; i++) { const a = PI * (.02 + .96 * i / (n - 1)), top = i === (n - 1) / 2, r = R + 1.62; m.at(facing(cos(a) * r, CY + sin(a) * r, FACE + .02, PI / 2 - a), () => { m.at({ o: [0, 0, .12], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, .55] }, () => jewel(m, top ? 1.7 : .95, [ICE, ROSE, ICE, RUBY][i % 4], top ? q1 : 0)); }); } });
    m.tag('金墙', () => { // 拱两旁、拱上面
      const gold = plate('diaper', .42), cut = R + 1.4, n = N(12, 6); for (const s of [-1, 1]) pane(m, s < 0 ? -WIDE : A + 1.4, 0, s < 0 ? -A - 1.4 : WIDE, CY, FACE, gold, { ao: [.75, 1] });
      m.sheet(n, 1, (u, v) => { const x = (u * 2 - 1) * cut, y = v ? 21.4 : CY + sqrt(Math.max(0, cut * cut - x * x)); return { p: [x, y, FACE], n: [0, 0, 1], uv: [x, y], ao: v ? .8 : .7 }; }, { ink: gold }); for (const s of [-1, 1]) pane(m, s < 0 ? -WIDE : cut, CY, s < 0 ? -cut : WIDE, 21.4, FACE, gold); pane(m, -WIDE, 21.4, WIDE, 30, FACE, cast, { ao: [.7, .5] });
      for (const s of [-1, 1]) { // 银的壁柱、拱肩上的大花
        plank(m, s * 6.42 - .42, 3.9, FACE, s * 6.42 + .42, 25.2, FACE + .3, silver, { skip: '-z-y', face: plate('scroll', 1 / .84, 'parcel') }); for (const y of [3.45, 25.2]) plank(m, s * 6.42 - .52, y, FACE, s * 6.42 + .52, y + .56, FACE + .4, worn, { skip: '-z', face: set(RUBY, 'frieze') });
        m.at(facing(s * 6.42, 17.9, FACE + .3), () => bloom(m, .95, { q: q1, h: .3, mid: leaf(TEAL), heart: RUBY }));
      }
    });
    m.tag('匾带', () => { // 琉璃地，金的缠枝从地上浮起来，五朵大宝相花
      m.at(upright(0, 23, FACE), () => m.sweep(new Profile(0, .05, cast).to(.06, .2, worn).to(.2, .24, chased('frieze')).to(.42, .16).to(.46, .05, worn).to(.46, 0), rect(5.55, 1.2)));
      pane(m, -5.55, 21.8, 5.55, 24.2, FACE + .05, set(LAPIS, 'scroll'), { ao: [.85, .8] }); for (let j = -2; j <= 2; j++) m.at(facing(j * 2.32, 23, FACE + .06), () => bloom(m, j ? .86 : 1.12, { q: q1, fold: 1, n: j ? 8 : N(10, 8), h: .32, mid: leaf(j ? (j & 1 ? ROSE : TEAL) : RUBY), inner: leaf(SHELL), heart: j ? (j & 1 ? RUBY : LAPIS) : RUBY }));
      if (!low) for (const j of [-1.5, -.5, .5, 1.5]) for (const s of [-1, 1]) m.tube(Array.from({ length: 5 }, (_, i) => { const t = i / 4; return [j * 2.32 + (t - .5) * .9, 23 + s * (.32 + .42 * sin(t * PI)), FACE + .09 + .06 * sin(t * PI)]; }), [.02, .06, .06, .06, .02], worn, 3); // 连着花的藤
    });
    m.tag('檐口', () => { // 联珠、垂的宝、斗栱挑出来的平台
      plank(m, -WIDE, 25.9, FACE, WIDE, 26.9, FACE + .55, worn, { skip: '-z-x+x', face: chased('frieze'), ao: [.95, .75] }); plank(m, -WIDE, 26.9, FACE, WIDE, 28.3, FACE + .3, silver, { skip: '-z-x+x', face: plate('scroll', 1 / 1.4, 'parcel'), ao: [.9, .5] });
      const n = N(14, 10); for (let i = 0; i < n; i++) m.at(shift((i + .5) / n * 15.4 - 7.7, 25.05, FACE + .34), () => m.sweep(new Profile(0, 0, gem([ICE, ROSE][i & 1])).to(.15, .26).to(.09, .5, worn).to(.03, .6).to(.03, .86), circle(4)));
      const sun = m.sun; m.sun = .3; for (let i = 0, k = N(9, 5); i < k; i++) m.at(shift((i + .5) / k * 15.6 - 7.8, 28.35, FACE + .2), () => { plank(m, -.3, 0, 0, .3, .4, .55, gem(i & 1 ? TEAL : RUBY), { skip: '-z', ao: [.9, .6] }); plank(m, -.72, .42, 0, .72, .82, .5, cast, { skip: '-z', ao: [.8, .5] }); plank(m, -.17, .42, 0, .17, .82, 1.3, worn, { skip: '-z', ao: [.8, .5] }); for (const x of [-.55, .55]) plank(m, x - .17, .84, .1, x + .17, 1.2, .5, gem(i & 1 ? RUBY : TEAL), { skip: '-z', ao: [.6, .4] }); plank(m, -.8, .84, .8, .8, 1.24, 1.3, worn, { ao: [.8, .5] }); }); m.sun = sun;
    });
  };
  for (const t of [0, PI]) wall.at(shift(0, 0, 0, t), () => facade(wall));

  // ---------- 两边的墩：从里到外一整条 ----------
  for (const s of [-1, 1]) wall.at(shift(s * PX, 0, 0), () => {
    wall.tag('墩', () => {
      around(wall, PW, PD, 0, new Profile(.33, 0, plate('grain', .5, 'stone', SHELL)).to(.33, .94).to(.26, 1, worn).to(.26, 1.06, set(LAPIS, 'frieze')).to(.26, 1.42).to(.33, 1.5, worn).to(.33, 1.62).to(.18, 1.7, chased('frieze')).to(.12, 2.15).to(0, 2.25, worn).to(0, 25.6, cast).to(.1, 25.7, worn).to(.24, 25.86, chased('frieze')).to(.24, 26.8).to(.3, 26.9, worn).to(.3, 27.06).to(.14, 27.2, cast).to(.14, 29.2, plate('scroll', .5, 'parcel')).to(.2, 29.3, worn).to(.16, 29.5, set(SHELL, 'frieze')).to(.16, 30.8).to(.3, 30.95, worn).to(.3, 32.05, plate('scroll', 1 / 1.1)).to(.24, 32.1, worn).to(-PW, 32.1, plate('diaper', .3)));
      for (const f of [0, PI]) wall.at(shift(0, 0, 0, f), () => { // 墩的正面：上金下银两个拱龛，三朵花，两边立的边饰
        for (const [y, h, fill] of [[5, 8.3, plate('scroll', 1 / 1.75, 'parcel')], [15.2, 8.2, plate('scroll', 1 / 1.75)]]) wall.at(shift(0, y, PD), () => window(wall, 2.3, h, { q: q1, fill, out: .2, rim: set(LAPIS, 'frieze') })); for (const [y, r] of [[3.65, .62], [14.25, .62], [24.55, .62]]) wall.at(facing(0, y, PD), () => bloom(wall, r, { q: y < 5 ? q1 : 0, h: .2, mid: y < 5 ? leaf(TEAL) : null, inner: leaf(ROSE), heart: LAPIS }));
        for (const x of [-1, 1]) { const c = x * (PW - .38); plank(wall, c - .3, 2.3, PD, c + .3, 25.55, PD + .13, worn, { skip: '-z-y+y', face: plate('scroll', 1 / .6) }); const n = N(2, 0); for (let i = 0; i < n; i++) wall.at(facing(c, 4.2 + i * 6.2, PD + .13), () => wall.at(upright(0, 0, 0), () => wall.gem({ rx: .2, h: .15, c: GEMS[(i + (x > 0 ? 2 : 0)) % 4], n: 6, dome: 1, gold: worn }))); }
      });
      for (const z of [-8, 0, 8]) wall.at(shift(s * PW, 0, z, s * PI / 2), () => { wall.at(shift(0, 5, 0), () => window(wall, 3.4, 9, { q: 0, fill: plate('scroll', .5, 'inlay', z ? TEAL : LAPIS), out: .16 })); wall.at(shift(0, 16, 0), () => window(wall, 3.4, 8, { q: 0, fill: plate('diaper', .5, 'inlay', z ? RUBY : TEAL), out: .16 })); }); // 外侧
    });
  });

  // ---------- 门洞里：天光照不到，靠灯 ----------
  hall.sun = .22;
  hall.tag('肋', () => { for (const z of [-8.55, -3, 3, 8.55]) { // 四道券：两边金线，当中琉璃地金花，浮着小宝相花
    const W = archWay(A, 0, CY, R, N(12, 7)), L = W[0].at(-1).s; hall.at(upright(0, 0, z), () => hall.sweep(new Profile(.6, .45, set(RUBY, 'scroll', Math.round(L / .5))).to(.1, .45).to(.05, .45, worn).to(.001, .4).to(.001, .33).to(.04, .3, set(z > 0 ? LAPIS : TEAL, 'scroll', Math.round(L / .62))).to(.04, -.3).to(.001, -.33, worn).to(.001, -.4).to(.05, -.45).to(.1, -.45, set(RUBY, 'scroll', Math.round(L / .5))).to(.6, -.45), W));
    const n = N(11, 3); for (let i = 0; i < n; i++) { const p = along(W, (i + .5) / n); hall.at({ o: [p.x + p.dx * .04, p.y + p.dy * .04, z], x: [0, 0, 1], y: [-p.dy, p.dx, 0], z: [-p.dx, -p.dy, 0] }, () => bloom(hall, .27, { q: p.y < 6 ? q1 : 0, n: 6, h: .1, inner: leaf(i & 1 ? ROSE : SHELL), heart: i & 1 ? LAPIS : RUBY })); }
  } });
  hall.tag('藻井', () => { for (let b = 0; b < 3; b++) { const z0 = -9 + b * 6 + .45, z1 = z0 + 5.1, t0 = -Math.acos(WALL / VR) + .02, rows = 8, cols = 3; for (let i = 0; i < rows; i++) { // 弯过去的方格，格里一朵花；格和格之间是金的支条
    const a0 = mix(t0, PI - t0, i / rows), a1 = mix(t0, PI - t0, (i + 1) / rows), at = (a, r) => [cos(a) * r, VY + sin(a) * r], g = .012; if (i) { const e = .11, d = .16, P = (da, r, z) => { const [x, y] = at(a0 + da, r); return [x, y, z]; }; hall.sheet(1, 1, (u, v) => ({ p: P((v - .5) * 2 * e / VR, VR - d, mix(z0, z1, u)), n: [-cos(a0), -sin(a0), 0], uv: [u * 10, v * .3] }), { ink: worn }); for (const s of [-1, 1]) hall.sheet(1, 1, (u, v) => ({ p: P(s * e / VR, VR - d * (1 - v), mix(z0, z1, u)), n: [-sin(a0) * s, cos(a0) * s, 0], uv: [u * 6, v * .3], ao: v ? .4 : .9 }), { ink: cast }); }
    for (let c = 0; c < cols; c++) { const za = mix(z0, z1, c / cols), zb = mix(z0, z1, (c + 1) / cols), am = (a0 + a1) / 2, [x, y] = at(am, VR), odd = (i + c + b) & 1; hall.sheet(2, 1, (u, v) => { const a = mix(a0, a1, u), [X, Y] = at(a, VR); return { p: [X, Y, mix(za, zb, v)], n: [-cos(a), -sin(a), 0], uv: [u, v], ao: .8 }; }, { ink: plate('diaper', 1, 'inlay', odd ? LAPIS : TEAL) }); hall.at({ o: [x * .985, VY + (y - VY) * .985, (za + zb) / 2], x: [0, 0, 1], y: [-sin(am), cos(am), 0], z: [-cos(am), -sin(am), 0] }, () => bloom(hall, .7, { q: q1, fold: 1, n: 6, h: .24, outer: foil(odd ? 'metal' : 'bright'), inner: leaf(odd ? ICE : ROSE), heart: odd ? RUBY : LAMP })); }
  }
    for (let c = 1; c < cols; c++) { const z = mix(z0, z1, c / cols); hall.at(upright(0, 0, z), () => hall.sweep(new Profile(0, .11, cast).to(-.14, .11).to(-.14, -.11, worn).to(0, -.11, cast), [archWay(WALL, VY + VR * sin(t0), VY, VR, N(10, 6))[0].slice(1, -1)])); } } });

  // 门扇：银的，錾出缠枝，花鎏金；横的银带上一排门钉，带座；当中一只门环
  const door = (m, w, h, turn) => { const a = w / 2, rows = 5, H = 1.78, F = .1; plank(m, -a, 0, 0, a, h, F, silver, { skip: '-z-y' });
    for (const s of [-1, 1]) plank(m, s * (a - .07) - .07, 0, F, s * (a - .07) + .07, h, F + .05, silver, { skip: '-z-y', face: plate('scroll', 1 / .14, 'silver') });
    for (let i = 0; i <= rows; i++) { const y = .12 + i * H; plank(m, -a + .14, y, F, a - .14, y + .32, F + .035, silver, { skip: '-z-x+x', face: plate('scroll', 1 / .32, 'silver') }); const near = i === 1 && !low; for (let j = 0; j < 4; j++) m.at(facing((j - 1.5) * (w - .5) / 3.4, y + .16, F + .035), () => nail(m, .085, near ? 2 : i < 3 ? q1 : 0)); if (i === rows) break;
      const y0 = y + .4, y1 = y + H - .08, hw = a - .24, c = (y0 + y1) / 2, hh = (y1 - y0) / 2; m.at(upright(0, c, F), () => m.sweep(new Profile(-.05, .004, silver).to(-.03, .03, worn).to(.01, .035).to(.05, 0, silver), rect(hw, hh))); const ink = i & 1 ? plate('diaper', 1 / 1.1, 'parcel') : plate('scroll', 1 / (hh * 2), 'parcel'); m.sheet(1, 1, (u, v) => ({ p: [mix(-hw, hw, u), mix(y0, y1, v), F + .004], n: [0, 0, 1], uv: i & 1 ? [(u - .5) * hw * 2, (v - .5) * hh * 2] : [turn * (u - .5) * hw * 2 + hh, v * hh * 2], ao: .92 }), { ink }); }
    m.at(facing(0, h - .85, F), () => bloom(m, .56, { q: 0, h: .13, outer: foil('silver'), mid: foil('metal'), inner: leaf(ROSE), heart: LAPIS })); // 顶上一朵：银瓣金心
    m.at(facing(0, .12 + H * .5 + .16, F + .01), () => { bloom(m, .36, { q: q1, h: .09, mid: leaf(LAPIS), heart: RUBY }); if (!low) m.tube(Array.from({ length: 11 }, (_, i) => { const t = i / 10 * TAU; return [sin(t) * .15, -.13 - cos(t) * -.15, .075 + .012 * cos(t)]; }), [.018], worn, 4); });
  };
  for (const s of [-1, 1]) for (let b = 0; b < 3; b++) hall.at(shift(s * WALL, 0, -6 + b * 6, -s * PI / 2), () => {
    const w = 2.55; hall.tag('洞壁', () => { plank(hall, -w, 0, 0, w, .5, .16, worn, { skip: '-z-x+x-y', face: set(LAPIS, 'frieze') }); pane(hall, -w, .5, w, 12.6, 0, plate('diaper', .7, 'inlay', DEEP), { ao: [.7, .55] }); plank(hall, -w, 11.85, 0, w, 12.5, .3, worn, { skip: '-z-x+x', face: set(RUBY, 'frieze'), ao: [.95, .7] }); });
    if (b !== 1) hall.tag('门扇', () => { for (const e of [-1, 1]) hall.at(shift(e * 1.24, .52, .03), () => door(hall, 2.36, 11.2, -e)); });
    else hall.tag('灯龛', () => { // 当中一间：灯龛，一盏长明的灯
      hall.at(shift(0, 1.1, .01), () => window(hall, 3.5, 6.6, { q: q2, fill: plate('scroll', 1 / 1.75, 'parcel'), out: .2, rim: set(RUBY, 'frieze') })); hall.at({ o: [0, 1.12, .3], x: [.68, 0, 0], y: [0, 1, 0], z: [0, 0, .68] }, () => { hall.sweep(new Profile(.42, 0, cast).to(.44, .1, worn).to(.2, .3, cast).to(.1, .7).to(.13, .95, worn).to(.1, 1.2, cast).to(.5, 1.62, foil('metal')).to(.52, 1.7, worn).to(.4, 1.64, cast).to(0, 1.6), circle(N(12, 6))); hall.sweep(new Profile(.1, 1.62, { k: 'glow', c: LAMP }).to(.27, 1.95).to(.22, 2.3).to(.08, 2.75).to(0, 3), circle(N(8, 5))); });
      for (const e of [-1, 1]) for (const [y, r] of N([[1.9, .3], [4.2, .3]], [[1.9, .3], [4.2, .3], [6.5, .3]])) hall.at(facing(e * 2.22, y, 0), () => bloom(hall, r, { q: q1, n: 6, h: .1, heart: e > 0 ? RUBY : LAPIS })); hall.at(facing(0, 9.7, 0), () => bloom(hall, 1.3, { q: q1, h: .34, mid: leaf(TEAL), heart: RUBY })); for (const e of [-1, 1]) hall.at(facing(e * 1.85, 9.7, 0), () => bloom(hall, .5, { q: q1, h: .14, inner: leaf(ROSE), heart: LAPIS }));
    });
  });
  hall.tag('地', () => { const y = .045, flat = (x0, z0, x1, z1, h, ink, uv) => hall.sheet(1, 1, (u, v) => ({ p: [mix(x0, x1, u), h, mix(z0, z1, v)], n: [0, 1, 0], uv: uv(u, v) }), { ink }); flat(-WALL, -FACE, WALL, FACE, y, plate('grain', .5, 'stone', DEEP), (u, v) => [u * 10.2, v * 19.8]);
    for (const s of [-1, 1]) for (const [x, w, ink] of [[3.75, .3, set(RUBY, 'scroll')], [2.95, .06, worn], [4.3, .06, worn]]) flat(s * x - w, -FACE, s * x + w, FACE, y + .006, ink, (u, v) => (ink === worn ? [u, v * 20] : [v * 33, u]));
    for (const z of [-6, 0, 6]) for (const [n, r, w, ink, t] of [[12, 2.35, .62, foil('metal'), 0], [12, 1.75, .42, leaf(ICE), .5], [8, .75, .26, leaf(ROSE), 0]]) for (let i = 0; i < n; i++) { const a = (i + t) / n * TAU; hall.at({ o: [sin(a) * r * .2, y + .008 + (2.35 - r) * .003, z + cos(a) * r * .2], x: [cos(a), 0, -sin(a)], y: [sin(a), 0, cos(a)], z: [0, 1, 0] }, () => hall.petal({ w, L: r * .8, belly: .004, cup: 0, ink, nu: 2, nv: 2, ao: .8 })); } });
  hall.tag('吊灯', () => { const sun = hall.sun; for (const z of [-6, 0, 6]) hall.at(shift(0, 0, z), () => { hall.sweep(new Profile(.03, 14.7, cast).to(.03, VY + VR), circle(3)); hall.sweep(new Profile(0, 12.3, gem(RUBY)).to(.14, 12.5).to(.05, 12.7, worn).to(.62, 13.0, foil('metal')).to(.66, 13.08, worn).to(.78, 13.55, { k: 'glow', c: LAMP }).to(.66, 14.02).to(.7, 14.08, worn).to(1.12, 14.1, chased('frieze', 6)).to(.5, 14.45, foil('metal')).to(.1, 14.75, worn).to(0, 14.8), circle(N(10, 6))); for (let i = 0; i < N(6, 0); i++) { const a = i / 6 * TAU; hall.at(shift(cos(a) * 1.08, 13.66, sin(a) * 1.08), () => hall.sweep(new Profile(0, 0, gem(ICE)).to(.05, .12).to(.014, .22, worn).to(.014, .44), circle(4))); } if (!low) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; hall.tube([[cos(a) * .67, 13.06, sin(a) * .67], [cos(a) * .8, 13.55, sin(a) * .8], [cos(a) * .68, 14.05, sin(a) * .68]], [.025], worn, 3); } }); hall.sun = sun; });

  // ---------- 门楼：两重。原来里外两面各摆一座、前后错开 4.5 米，这里合成一座 ----------
  tower.tag('平台', () => { around(tower, 12.3, 11.4, 30, new Profile(-1, 0, cast).to(.2, .1).to(.2, .5, chased('frieze')).to(.36, .62, worn).to(.36, 1.1, set(TEAL, 'scroll')).to(.42, 1.2, worn).to(-4.4, 1.2, plate('grain', .5, 'stone', SHELL))); for (let s = 0; s < 4; s++) tower.at(shift(0, 31.2, 0, s * PI / 2), () => { const W = s % 2 ? 11.4 : 12.3, D = s % 2 ? 12.3 : 11.4; tower.at(shift(0, 0, D + .2), () => rail(tower, -W - .2, W + .2, 1.18, N(4.8, 6), { q: q1, last: false })); }); });
  const TILE = plate('tile', 1, 'inlay', 0x1f9a8c);
  tower.tag('下层', () => tower.at(shift(0, 31.2, 0), () => storey(tower, { hw: 8.28, hd: 7.35, h: 6.6, bays: N([5, 3], [3, 3]), q: q2, faces: N([1, 0, 1, 0], [0, 0, 0, 0]), railing: 0, wall: plate('diaper', .6), slab: .45, core: .82, out: 1.35, hat: 1.2 })));
  tower.tag('下檐', () => roof(tower, { ex: 12.18, ez: 11.25, tx: 7.705, tz: 7.284, tx0: 8.1, tz0: 7.2, y0: 38.28, y1: 41.055, lift: .92, bow: 1.42, flare: .062 }, { q: q1, tile: TILE, under: 0x1d8070, thick: .4, tip: .5, roll: N(.75, 1.2), tiles: .55, inner: .2, sides: [0, 2] }));
  tower.tag('上层', () => tower.at(shift(0, 40.75, 0), () => storey(tower, { hw: 6.95, hd: 6.53, h: 6.55, bays: N([5, 3], [3, 3]), q: q1, faces: [0, 0, 0, 0], railing: 0, wall: plate('diaper', .6), slab: .5, core: .82, out: .8, hat: 1.65, post: RUBY })));
  tower.tag('上层', () => { around(tower, 7.9, 7.45, 40.45, new Profile(-.4, -.1, cast).to(.26, .1, worn).to(.26, .8, set(TEAL, 'frieze')).to(.3, .95, worn).to(-1.2, .95, cast)); for (let s = 0; s < 4; s++) tower.at(shift(0, 41.4, 0, s * PI / 2), () => { const W = s % 2 ? 7.45 : 7.9, D = s % 2 ? 7.9 : 7.45; tower.at(shift(0, 0, D + .22), () => rail(tower, -W - .2, W + .2, 1.15, 6, { q: 0, last: false })); }); });
  tower.tag('上檐', () => { roof(tower, { ex: 10.855, ez: 10.434, tx: 3.27, tz: 3, tx0: 6.9, tz0: 6.5, y0: 48.46, y1: 54.1365, lift: 1.42, bow: 1.54, flare: .062 }, { q: q1, tile: TILE, under: 0x1d8070, thick: .4, tip: .5, roll: N(.75, 1.2), tiles: .55, inner: 0, sides: [0, 2] });
    around(tower, 3.27, 3, 54.1, new Profile(-.1, -.2, cast).to(.16, -.05, worn).to(.16, .3, chased('frieze')).to(.22, .36, worn).to(-3, .36, plate('diaper', .5))); for (const [x, z, h, c] of [[0, 0, 3.55, ROSE], [-2.6, 0, 2.7, ICE], [2.6, 0, 2.7, ICE], [0, -2.3, 2.7, ICE], [0, 2.3, 2.7, ICE]]) tower.at(shift(x, 54.45, z), () => jewel(tower, h, c, h > 3 ? q1 : 0)); });

  return { parts: { wall: wall.done(), hall: hall.done(), tower: tower.done() }, map: maps(size, Object.keys(LAYER), ['grain', 'scroll', 'diaper', 'frieze', 'petal', 'tile']), faces: wall.faces + hall.faces + tower.faces, stats: { ...wall.stats, ...hall.stats, ...tower.stats } };
}
