// 静山寺 · 龙宫大殿的师子座，高精度的形体（#783）。经（海龙王经请佛品）：「立師子之座……皆以眾寶而合成，敷無數百千天繒，以為綩綖」。
// 轮廓、尺寸、原点、方向照 naga-parts.js 的 throne() 和场景里叠在上面的三层天缯（原来放大 1.7 倍，这里已经乘进去）；线脚、莲瓣、嵌宝、师子的样子、天缯的褶子是设计。座空着，不放像；师子是兽。
import { Profile, Shape, TAU, add, circle, clamp, dot, maps, mix, model, rect, rounded, smooth, sub } from './carve-kit.js';

export const SCALE = 1.7;
const PI = Math.PI, GOLD = [.74, .345, .06], DARK = [.40, .165, .028], DULL = [.52, .23, .038], NAVY = 0x123a86, BLUE = 0x1b52a4, TEAL = 0x17706e, JADE = 0x8fc0a4, SHELL = 0xf0e4d0, CORAL = 0xb52a30, AGATE = 0x7a2430, ICE = 0x8fd0dc;
const cast = { c: GOLD, rep: 1.4 }, worn = { k: 'bright', c: GOLD, rep: 1.4 }, set = (c, map, turns) => ({ k: 'inlay', c, map, fit: true, turns }), pearl = { k: 'pearl', c: SHELL };

// ---------- 师子：蹲着，朝 +z，约九十厘米高（放大前） ----------
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const egg = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = Math.sqrt(x * x + y * y + z * z), a = x / r[0], b = y / r[1], c1 = z / r[2], g = Math.sqrt(a * a + b * b + c1 * c1); return g < 1e-6 ? -Math.min(...r) : k * (k - 1) / g; };
const limb = (p, a, b, r, s) => { const d = sub(b, a), q = sub(p, a), t = clamp(dot(q, d) / dot(d, d)), e = add(q, d, -t); return Math.sqrt(dot(e, e)) - mix(r, s, t); };
const CURLS = []; for (const [z, r, n, s, o] of [[.215, .150, 11, .040, 0], [.150, .184, 13, .046, .5], [.070, .196, 13, .050, 0], [-.015, .176, 11, .052, .5], [-.085, .118, 8, .054, 0]]) for (let i = 0; i < n; i++) { const a = -PI / 2 + (i + o) / n * TAU; CURLS.push([Math.cos(a) * r, .645 + Math.sin(a) * r * 1.0, z, s]); }
for (const [y, n, z] of [[.43, 4, .185], [.375, 3, .205], [.32, 2, .205]]) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * .066; CURLS.push([x, y, z - x * x * 3, .038]); }
function beast(p) { // → 离表面多远、毛、口里
  const x = Math.abs(p[0]), q = [x, p[1], p[2]];
  let d = limb(q, [0, .19, -.2], [0, .5, .05], .145, .135); d = smin(d, egg(q, [0, .42, .09], [.135, .15, .125]), .06); d = smin(d, egg(q, [.105, .165, -.15], [.085, .15, .175]), .045); // 身、胸、后腿
  d = smin(d, egg(q, [.155, .036, .0], [.05, .036, .1]), .03); d = smin(d, limb(q, [.105, .42, .09], [.122, .21, .14], .07, .055), .05); d = smin(d, limb(q, [.122, .21, .14], [.12, .06, .19], .053, .045), .02); d = smin(d, egg(q, [.12, .037, .222], [.062, .039, .072]), .02);
  for (const t of [-.032, 0, .032]) { d = smin(d, egg(q, [.12 + t * 1.15, .028, .274], [.02, .026, .03]), .005); d = smin(d, egg(q, [.155 + t, .024, .088], [.016, .022, .024]), .006); } // 趾
  const t = [p[0], p[1], p[2]]; let tail = limb(t, [0, .1, -.33], [.09, .27, -.405], .026, .028); tail = smin(tail, limb(t, [.09, .27, -.405], [.075, .45, -.405], .028, .03), .02); d = smin(d, tail, .02); let tuft = egg(t, [.03, .57, -.375], [.05, .115, .05]); tuft -= .008 * Math.sin(p[1] * 90 + Math.atan2(p[2] + .375, p[0] - .03) * 3);
  let hair = smin(egg(q, [0, .645, .06], [.185, .185, .165]), tuft, .001); for (const [cx, cy, cz, r] of CURLS) { const a = p[0] - cx, b = p[1] - cy, c = p[2] - cz, l = Math.sqrt(a * a + b * b + c * c); if (l > r * 2.2) { hair = Math.min(hair, l - r * 1.1); continue; } const w = Math.sqrt(a * a + b * b), g = l - r - .0045 * Math.cos(w / r * 7.5 - Math.atan2(b, a) * (cx < 0 ? -1 : 1)); hair = smin(hair, g, .007); } // 一卷一卷的鬣
  let head = egg(q, [0, .665, .17], [.125, .12, .118]); head = smin(head, egg(q, [.046, .606, .292], [.06, .05, .076]), .02); head = smin(head, egg(q, [0, .662, .28], [.048, .046, .092]), .025); head = smin(head, egg(q, [0, .647, .37], [.042, .026, .022]), .008); // 头、吻、鼻
  head = smin(head, limb(q, [.02, .712, .292], [.105, .772, .2], .025, .019), .016); head = smin(head, egg(q, [.1, .62, .2], [.045, .055, .065]), .03); head = Math.max(head, -egg(q, [.06, .69, .29], [.03, .017, .03])); // 眉（往外挑）、颊、眼窝
  const jaw = egg(q, [0, .53, .255], [.062, .026, .085]); head = smin(head, jaw, .008); const mouth = egg(q, [0, .567, .335], [.066, .017, .1]); head = Math.max(head, -mouth); head = smin(head, limb(q, [.13, .8, .1], [.148, .868, .1], .036, .016), .012); head = Math.max(head, -egg(q, [.14, .83, .125], [.018, .036, .022]));
  return [Math.min(smin(d, hair, .012), smin(head, hair, .008)), hair - Math.min(d, head), mouth];
}
const CUT = new Map(); // 前面一对、后面一对各刻一次
export function lion(m, low, h) {
  const body = { k: 'bright', c: GOLD, rep: 1.6 }, hair = { k: 'bright', c: DARK, rep: 1.6 }, red = { k: 'stone', c: CORAL };
  if (!CUT.has(h)) CUT.set(h, model((p) => beast(p)[0], [[-.29, -.03, -.47], [.29, .93, .43]], h, (p) => { const [, h, w] = beast(p); return { ink: !low && w < .012 ? red : h < .004 ? hair : body }; })); m.stamp(CUT.get(h));
  for (const s of [-1, 1]) { const y = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }; m.at({ o: [s * .058, .691, .266], ...y }, () => m.ball(.0215, { k: 'gem', c: 0xc87818 }, low ? 5 : 8, low ? 3 : 5)); m.at({ o: [s * .06, .69, .2795], ...y }, () => m.ball(.011, { k: 'stone', c: 0x0a0806 }, 6, 3)); // 琥珀的眼
    if (!low) for (const [x, v, l] of [[.036, .578, -.026], [.034, .552, .022]]) m.at({ o: [s * x, v, .335], x: [1, 0, 0], y: [0, l / .0085, 0], z: [0, 0, 1] }, () => m.ball(.0085, { k: 'stone', c: SHELL }, 4, 3)); } // 牙
}

export function carve(low = false, size = low ? 512 : 1024) { // size：花纹一张多大
  const lower = new Shape(), upper = new Shape(), N = (hero, mid) => (low ? mid : hero), big = { o: [0, 0, 0], x: [SCALE, 0, 0], y: [0, SCALE, 0], z: [0, 0, SCALE] }, hw = 3, hd = 2.6;
  lower.at(big, (m) => {
    // ---------- 座身：叠涩、束腰、仰覆莲、嵌宝 ----------
    m.tag('tiers', () => {
      m.sweep(new Profile(0, 0, worn).to(0, .03).to(-.012, .035).to(-.012, .185, { k: 'inlay', c: NAVY, map: 'scroll', rep: 1 / .15 }).to(0, .19, worn).to(-.01, .22).to(-.06, .222, cast).bow(0, .098, .022, N(4, 2), worn).to(-.35, .325, { c: GOLD, map: 'frieze', rep: 1 / .29 }).to(-.35, .60, { k: 'inlay', c: BLUE, map: 'diaper', rep: 1.9 }).bow(.15, .025, -.01, 1, worn).to(-.2, .635).to(-.2, .72, { c: GOLD, map: 'frieze', rep: 1 / .085 }).to(-.22, .74, worn).to(-.78, .74, { k: 'bright', c: GOLD, map: 'diaper', rep: 1.7 }), rect(hw, hd));
      m.sweep(new Profile(-.75, .74, cast).to(-.75, 1.6, { k: 'inlay', c: NAVY, map: 'diaper', rep: 1.7 }).to(-.52, 1.6, cast).bow(.02, .12, .02, N(3, 1), worn).to(-.36, 1.725, cast).to(-.355, 1.74, worn).to(-.355, 1.845, set(CORAL, 'scroll', 160)).to(-.35, 1.86, worn).to(-.3, 1.865).bow(0, .09, .004, N(4, 2)).to(-1.6, 1.96, { c: GOLD, map: 'diaper', rep: 1.7 }), rect(hw, hd + .05));
    });
    const sides = [[1, 0, hw, hd], [0, 1, hd, hw], [-1, 0, hw, hd], [0, -1, hd, hw]]; // 往外的方向、离中心、半长
    m.tag('petals', () => sides.forEach(([nx, nz, off, half]) => {
      const T = [nz, 0, -nx], put = (u, y, o) => [nx * o + T[0] * u, y, nz * o + T[2] * u], n = nx ? N(11, 6) : N(13, 7), L = half - .78;
      for (const [row, y, up, c] of [[0, .745, 1, NAVY], [1, 1.595, -1, TEAL]]) for (let i = 0; i < n + 1; i++) for (const back of low ? [0] : [0, 1]) { const u = ((i + (back ? 1 : .5)) / (n + 1) * 2 - 1) * L; if ((back && i === n) || (row && nz >= 0 && Math.abs(u) < (nx ? 1.05 : 1.45))) continue; const w = L / (n + 1) * (back ? .8 : .97), k = back ? .02 : 0, len = back ? .37 : .385, o = off - .70 - k + (nz ? .03 : 0); // 仰莲、覆莲，后面再露一层；垂缯盖住的不画
        m.at({ o: put(u, y, o), x: T, y: [nx * .16, up * .99, nz * .16], z: [nx * .99, -up * .16, nz * .99] }, () => m.petal({ w, L: len, belly: .045, cup: .22, curl: .05, ao: .35, ink: back ? { c: GOLD, map: 'petal' } : { k: 'inlay', c, map: 'petal' }, nu: back ? 2 : N(4, 2), nv: back ? 3 : N(5, 3) })); }
      if (!low) for (let i = 0, k = Math.round(L / .26); i < k; i++) { const u = ((i + .5) / k * 2 - 1) * L; if (nz < 0 || Math.abs(u) > (nx ? 1.2 : 1.6)) m.at({ o: put(u, 1.17, off - .735 + (nz ? .05 : 0)), x: T, y: [nx, 0, nz], z: [0, -1, 0] }, () => m.gem({ rx: .034, h: .04, c: [CORAL, ICE, JADE][i % 3], n: 6, dome: 1, gold: worn })); }
      const k = N(nx ? 6 : 7, nx ? 3 : 4), E = half - .5; for (let i = 0; i < k; i++) { const u = ((i + .5) / k * 2 - 1) * E; m.at({ o: put(u, .47, off - .352), x: T, y: [nx, 0, nz], z: [0, -1, 0] }, () => m.gem({ rx: .1, ry: .075, h: .032, c: [CORAL, ICE, JADE, SHELL][i % 4], n: N(11, 6), dome: N(2, 1), gold: worn })); }
    }));
    m.tag('lions', () => { for (const s of [-1, 1]) for (const f of [-1, 1]) m.at({ o: [s * (hw - .5), .74, f * (hd - .6)], x: [s, 0, 0], y: [0, 1, 0], z: [0, 0, f] }, () => lion(m, low, f > 0 ? N(.0305, .049) : N(.05, .066))); });
  });

  upper.at(big, (m) => {
    // ---------- 背光：玛瑙的心、金莲、琉璃一圈嵌珠、外面一圈火焰 ----------
    const cy = 4.05, z = -hd + .75, on = (a, r, d = 0) => [Math.cos(a) * r, cy + Math.sin(a) * r * 1.12, z + d];
    m.tag('halo', () => {
      m.at({ o: [0, cy, z], x: [1, 0, 0], y: [0, 0, 1], z: [0, -1.12, 0] }, () => m.sweep(new Profile(0, -.05, { c: GOLD, map: 'diaper', rep: 1.6 }).to(1.68, -.05).to(1.72, -.03, worn).to(1.72, .03).bow(-.1, .0, .025, N(3, 2)).to(1.61, .012).to(1.31, .012, set(BLUE, 'scroll', 26)).to(1.3, .04, worn).bow(-.1, 0, .022, N(3, 2)).to(1.19, .015).to(.0, .02, { k: 'inlay', c: AGATE, map: 'diaper', rep: 1.7 }), circle(N(50, 26), 1)));
      for (const [n, r0, r1, c, d] of [[16, .3, 1.16, DULL, .035], [8, .1, .62, 0x8f7654, .06]]) /* 灯正照着，白瓣压深一点，纹才看得见 */ for (let i = 0; i < n; i++) { const a = i / n * TAU, c0 = Math.cos(a), s0 = Math.sin(a); m.at({ o: on(a, r0, d), x: [s0, -c0 * 1.12, 0], y: [c0, s0 * 1.12, 0], z: [0, 0, 1] }, () => m.petal({ w: Math.sin(PI / n) * r1 * .8, L: r1 - r0, belly: .035, cup: .1, curl: .0, ao: .5, ink: c === DULL ? { k: 'metal', c, map: 'petal' } : { k: 'inlay', c, map: 'petal' }, nu: N(4, 2), nv: N(5, 3) })); }
      m.at({ o: [0, cy, z + .06], x: [1, 0, 0], y: [0, 0, 1], z: [0, -1, 0] }, () => m.gem({ rx: .12, h: .07, c: CORAL, n: N(14, 8), gold: worn, cut: true }));
      for (let i = 0; i < 20; i++) { const a = i / 10 * PI; if (Math.sin(a) > -.86) m.at({ o: on(a, 1.46, .012), x: [1, 0, 0], y: [0, 0, 1], z: [0, -1, 0] }, () => m.gem({ rx: .066, h: .085, c: [SHELL, CORAL, ICE, TEAL][i % 4], k: i % 4 ? 'gem' : 'pearl', n: N(9, 5), dome: N(2, 1), gold: worn })); }
      for (let i = 0; i < 28; i++) { const a = i / 14 * PI; if (Math.sin(a) <= -.8) continue; const big = i % 2 ? .93 : 1; // 火焰：一条条往一边卷，中间起棱
        m.sheet(4, N(6, 3), (u, v) => { const r = 1.68 + .52 * big * v, c = a + .01 + .09 * (1 - (1 - v) ** 2.6), w = .108 * (1 - v) ** .9 * Math.exp(-1.1 * v), e = u * 2 - 1; return { p: on(c + e * w, r, .035 * (1 - e * e) * (1 - v * .6)), uv: [u, v], ao: mix(.5, 1, smooth(0, .3, v)) }; }, { ink: { k: 'inlay', c: i % 2 ? CORAL : 0xd98a2a, map: 'petal' }, flip: true }); }
    });
    // ---------- 背光的颈、扶手 ----------
    m.tag('arms', () => {
      m.block(-.35, 1.94, z - .12, .35, 2.6, z + .02, worn, { b: .025, skip: '+z-y' }); m.sheet(1, 1, (u, v) => ({ p: [mix(-.33, .33, u), mix(1.96, 2.58, v), z + .02], n: [0, 0, 1], uv: [v * 1.1, u] }), { ink: { k: 'inlay', c: NAVY, map: 'scroll' } });
      for (const s of [-1, 1]) {
        const x = s * 1.85, pts = [[1.9, 1.95], [1.93, 2.2], [1.95, 2.6], [1.83, 2.76], [1.71, 2.93], [1.6, 3.08]].map(([a, b]) => [s * a, b, z]); m.tube(low ? pts.filter((_, i) => i % 2 === 0 || i === 5) : pts, low ? [.09, .08, .06, .05] : [.088, .085, .08, .07, .06, .05], worn, N(9, 5)); m.at({ o: [s * 1.6, 3.085, z], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => m.ball(.06, { k: 'gem', c: CORAL }, N(9, 6), N(6, 3)));
        m.block(x - .1, 1.96, z, x + .1, 2.05, 2.1, worn, { b: .02, skip: '-y' }).block(x - .1, 2.33, z, x + .1, 2.42, 2.1, worn, { b: .03 }).block(x - .085, 2.05, 2.02, x + .085, 2.33, 2.085, worn, { b: .02, skip: '-y+y-z' });
        for (const t of [-1, 1]) { m.sheet(N(6, 3), 1, (u, v) => ({ p: [x + t * .075, mix(2.05, 2.33, v), mix(z, 2.03, u)], n: [t, 0, 0], uv: [mix(z, 2.03, u) / .28, v], ao: .85 }), { ink: { k: 'inlay', c: JADE, map: 'scroll' } }); if (!low) for (let i = 0; i < 6; i++) m.at({ o: [x + t * .098, 2.375, mix(-1.5, 1.8, i / 5)], x: [0, 0, 1], y: [t, 0, 0], z: [0, 1, 0] }, () => m.gem({ rx: .04, ry: .026, h: .02, c: [CORAL, ICE][i % 2], n: 6, dome: 1, gold: worn })); }
        for (let i = 0; i < N(8, 0); i++) { const a = i / 8 * TAU, c = Math.cos(a), e = Math.sin(a); m.at({ o: [x + c * .04, 2.415, 2.05 + e * .04 - .03], x: [e, 0, -c], y: [c * .62, .78, e * .62], z: [c * .78, -.62, e * .78] }, () => m.petal({ w: .05, L: .11, belly: .012, cup: .3, curl: .0, ink: { c: GOLD, map: 'petal' }, nu: 2, nv: 3 })); }
        m.at({ o: [x, 2.555, 2.04], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => m.ball(.125, pearl, N(14, 7), N(9, 5)));
      }
    });
    // ---------- 天缯：三层叠在座上，每层两重；又从座边垂下来，自然打褶 ----------
    const silk = (c, rep = 1.6) => ({ k: 'silk', c, map: 'brocade', rep });
    m.tag('silks', () => [[CORAL, 0xe3b24a], [NAVY, SHELL], [AGATE, 0xd9a040]].forEach(([c, b], i) => {
      const w = 1.506 - .1255 * i, d = 1.496 - .12 * i, y = 1.9625 + .19 * i, path = rounded(w, d, .06, N(3, 1)).map((s) => s.map((q) => ({ ...q, b: add(q.b, [0, 0, .147]) })));
      m.sweep(new Profile(-.03, y, silk(c, 2.6)).bow(0, .066, .03, N(4, 2)).to(-.045, y + .07, silk(b, 2.6)).bow(-.01, .05, .025, N(3, 2)).to(-.075, y + .125, silk(c, 2.6)).bow(-.02, .068, .03, N(4, 2)), path);
      const n = N(8, 4); m.sheet(n, n, (u, v) => { const a = u * 2 - 1, e = v * 2 - 1, k = Math.max(Math.abs(a), Math.abs(e)); return { p: [a * (w - .095), y + .193 - .004 * k ** 6 - (i === 2 ? .012 * Math.max(0, 1 - Math.hypot(a, e) * 1.2) : 0), .147 + e * (d - .095)], uv: [a * w * 1.1, e * d * 1.1] }; }, { ink: silk(c, 1) });
    }));
    m.tag('drapes', () => {
      const hang = (nx, nz, off, from, half, drop, c, hem, back, seed, folds) => { // off：座边；from：从座面哪里开始；drop：垂到多高
        const T = [nz, 0, -nx], crease = (u) => { const t = u * folds + .35 * Math.sin(u * 9 + seed) + .2 * Math.sin(u * 23 + seed * 2); return .5 + .5 * Math.sin(t * TAU) * (1 - .25 * Math.sin(t * TAU) ** 2) + .12 * Math.sin(t * TAU * 2 + seed); };
        const edge = 1.96, at = (u, v) => { const s = v * (off - from + edge - drop), flat = off - from; let o, y; if (s < flat) { o = from + s * (1 + .024 / flat); y = edge + .016 - back * .25; } else { const g = s - flat; o = off + .024; y = edge - g; } // 先铺在座面上，过了边就垂下去
          const fall = clamp((s - flat) / (edge - drop)), f = crease(u), end = fall ** 1.5 * .055 * Math.cos(u * folds / 3.4 * TAU + seed), swell = .004 + .108 * smooth(.15, 1, fall); if (s >= flat) { o -= swell * (1 - f) + (back ? .011 + swell * 1.4 : 0); y -= end - .0; } else y += .006 * f * (s / flat); const x = (u * 2 - 1) * half * (1 - .025 * fall) + .012 * fall * Math.cos((u * folds) * TAU); return { p: [nx * o + T[0] * x, y, nz * o + T[2] * x], uv: [u * half * 2, s], ao: s < flat ? .8 : mix(.42, 1, clamp(f) ** .8) * mix(1, .85, back * 8) }; };
        const nu = Math.round(folds * N(5, 3)), nv = N(8, 4), lip = (off - from) / (off - from + edge - drop), row = (t) => (t < .25 ? t / .25 * lip : lip + (t - .25) / .75 * (.93 - lip));
        m.sheet(nu, nv, (u, v) => at(u, row(v)), { ink: silk(c, 2.3), flip: true }).sheet(nu, 1, (u, v) => { const q = at(u, mix(.93, 1, v)); return { ...q, uv: [u * half * 2 / .16, v] }; }, { ink: { k: 'silk', c: hem, map: 'frieze' }, flip: true });
        if (!low && !back) for (let i = 0; i <= folds; i += 3) { const q = at(clamp(i / folds, .005, .995), 1).p; m.at({ o: add(q, [0, -.03, 0]), x: [1, 0, 0], y: [0, 1.3, 0], z: [0, 0, 1] }, () => m.ball(.022, pearl, 6, 4)); }
      };
      hang(0, 1, 2.35, 1.6, 1.74, .98, BLUE, 0xd9a040, .035, 1.7, 14); hang(0, 1, 2.35, 1.6, 1.52, 1.17, CORAL, 0xe3b24a, 0, .4, 12);
      for (const s of [-1, 1]) hang(s, 0, 2.7, 1.96, 1.3, 1.12, s > 0 ? JADE : JADE, 0xd9a040, 0, 2.2 + s, 9);
    });
  });
  return { parts: { lower: lower.done(), upper: upper.done() }, map: maps(size), stats: { ...lower.stats, ...upper.stats, lower: lower.faces, upper: upper.faces } };
}
