// 静山寺 · 忉利天帝释宫，高精度的形体（#783）。经（长阿含经卷二十忉利天品）：「善見堂北有帝釋宮殿，縱廣千由旬。宮牆七重，七重欄楯、七重羅網、七重行樹，周匝校飾，以七寶成」；俱舍论十一说殊胜殿「蔽餘天宮」。
// 轮廓、尺寸、原点照 traya-palaces.js 的 sakraPalace()：三层台、五重正殿、四角四座楼、飞廊、门厅，「七宝」落在金、银、琉璃、赤珠、砗磲、水精和青上。柱、门、楣、斗栱、栏楯的样子经文没有写，是设计。
// 正面（朝南，对着善法堂）细，两侧、背后、高处粗，全部只用南门那几种件重复摆（traya-house-carve.js），所以比原来那座近看的面还少。不放像。只算数字，放在 worker 里也能跑。
import { PALACE } from '../shared/trayastrimsa.js';
import { LAYER, Profile, Shape, circle, maps, mix } from './carve-kit.js';
import { DEEP, ICE, LAMP, LAPIS, ROSE, RUBY, SHELL, TEAL, around, bloom, cast, chased, facing, finial, foil, gem, jewel, lattice, leaf, nail, pane, plank, plate, rail, roof, set, shift, storey, studs, window, worn } from './traya-house-carve.js';

const { PI } = Math, H = PALACE.half, F = PALACE.front, STEP = PALACE.steps, TOP = 6.2;
export function carve(low = false, size = low ? 512 : 1024) { // size：花纹一张多大
  const N = (a, b) => (low ? b : a), q2 = N(2, 1), q1 = N(1, 0), base = new Shape(), house = new Shape(), side = new Shape(), TILE = plate('tile', 1), SEA = 0x2a68cc, EAVE = { band: chased('frieze'), drip: cast, soffit: plate('lozenge', .28, 'inlay', 0xa8502c) }, PURE = plate('grain', .5, 'stone', 0xfffaf0), TREAD = plate('grain', .5, 'stone', 0xf3eee5);  // TREAD：白阶压暗一成，太阳底下不刺眼

  // ---------- 三层台：琉璃、金、银，一层比一层收；正面一圈立体的仰莲 ----------
  base.tag('台', () => { for (const [i, [r, y0, y1, ink]] of [[H, 0, 2.2, SEA], [H - 2.6, 2.2, 4.3, cast], [H - 5.2, 4.3, TOP, SHELL]].entries()) {
    const h = y1 - y0, e = h - .3, wall = i ? i > 1 ? PURE : chased('scroll') : plate('grain', .5, 'gem', 0x1c4c9c); // 最下面一层是整片的深蓝大莲瓣，第二层金，第三层白：和原来那座一样
    around(base, r - .3, r - .3, y0, new Profile(.24, 0, cast).to(.24, .1, worn).to(.06, .16, wall).to(.06, e - .06, wall).to(.24, e, cast).to(.3, e + .05, i > 1 ? PURE : cast).to(.3, h - .05, worn).to(.26, h, worn).to(i > 1 ? -15 : -3, h, plate(i > 1 ? 'diaper' : 'grain', .33, 'stone', 0xd0b07c)));
    if (!i) for (const t of [0, 1, 3]) base.at(shift(0, 0, 0, t * PI / 2), () => { const fine = !t && !low, n = Math.round((r - (t ? 0 : STEP)) / .8 / 2) * (t ? 2 : 1), L = e - .14; for (const s of t ? [0] : [-1, 1]) for (let k = 0; k < n; k++) { // 一瓣 1.6 米宽：金边、蓝瓣、当中一粒金座的宝
      const x = t ? mix(-r + .4, r - .4, (k + .5) / n) : s * mix(STEP + .2, r - .35, (k + .5) / n), w = (t ? r * 2 - .8 : r - STEP - .55) / n * .555; base.at({ o: [x, y0 + .1, r - .24], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => { base.petal({ w, L, belly: .1, cup: -.05, ink: worn, nu: 2, nv: fine ? 5 : 2, ao: .6 }); base.at(shift(0, .02, .025), () => base.petal({ w: w * .93, L: L * .955, belly: .15, cup: -.08, ink: { k: 'inlay', c: SEA, map: 'petal' }, nu: fine ? 4 : 2, nv: fine ? 6 : 2, ao: .75 })); });
      if (fine) base.at(facing(x, y0 + .1 + L * .46, r - .06), () => bloom(base, .2, { q: 1, h: .06, fold: 1, inner: null, heart: k & 1 ? RUBY : SHELL })); } });
    if (!low) for (const s of [-1, 1]) studs(base, s < 0 ? -r + .2 : STEP + .2, s < 0 ? -STEP - .2 : r - .2, y0 + h - .13, r - .03, .1, 3.6, { n: 6, inks: [RUBY, SHELL, LAPIS, SHELL] }); // 台口一排宝
    for (let t = 0; t < 4; t++) base.at(shift(0, y1, 0, t * PI / 2), () => { const edge = t || low ? .052 : .072; if (t && !i) plank(base, -STEP, -h + .3, r - .3, STEP, -.4, r + .06, chased('scroll'), { skip: '-z' }); /* 两侧、背面正中一块匾 */ for (const s of [-1, 1]) base.at(shift(0, 0, r - edge), () => rail(base, s < 0 ? -r + edge : STEP, s < 0 ? -STEP : r - edge, 1.15, t ? 11.7 : low ? 11.7 : 3.6, { q: t || low ? 0 : i ? 1 : 2, bud: [ICE, ROSE, ICE][i], pierced: true })); });
  } });
  base.tag('台阶', () => { const n = 18, L = F + 5.4, z = (k) => H + F - k * L / n; for (let i = 0; i < n; i++) plank(base, -STEP + .4, i ? i * TOP / n : 0, z(i + 1), STEP - .4, (i + 1) * TOP / n, z(i) - (i ? 0 : .045), i & 1 ? cast : TREAD, { skip: '-z-y-x+x', face: i & 1 ? chased('scroll') : null }); if (!low) studs(base, -STEP + .6, STEP - .6, TOP / n * .5, z(0) - .045, .11, .46, { flat: .85, n: 7, inks: [RUBY, SHELL, LAPIS, SHELL] }); // 一级金一级白，看得清
   
    for (const s of [-1, 1]) { base.sheet(N(6, 3), 1, (u, v) => ({ p: [s * (STEP - .4), v ? TOP * u : 0, H + F - L * u], n: [s, 0, 0], uv: [u * 5, v * 3 * u] }), { ink: plate('diaper', .6) }); // 垂带、望柱、斜的栏楯
      const slant = (y, w, h, ink) => { const a = [H + F - .4, y + .25], b = [H + F - 9.4, y + .25 + TOP * 9 / L], x = s * (STEP - .46); base.sheet(1, 3, (u, v) => { const j = Math.round(v * 3), [dx, dy] = [[-w, 0], [-w, h], [w, h], [w, 0]][j]; return { p: [x + dx * s, mix(a[1], b[1], u) + dy, mix(a[0], b[0], u)], n: j < 2 ? [-s, .4, 0] : [s, .4, 0], uv: [u * 9 / h, v] }; }, { ink }); }; slant(-.3, .1, .36, plate('scroll', 1 / .4, 'parcel')); // 望柱之间的垂带，和台阶的棱平
      for (let i = 0; i < 4; i++) { const zz = H + F - .4 - i * 3, y = TOP * i * 3 / L, x = s * (STEP - .3); base.at(shift(x, 0, zz), () => { around(base, .27, .27, 0, new Profile(.08, 0, cast).to(.08, y + .25).to(0, y + .3, worn).to(0, y + 1.25, plate('diaper', 1 / .6)).to(.08, y + 1.35, worn).to(.08, y + 1.55, cast).to(-.1, y + 1.7, foil('metal'))); base.at(shift(0, y + 1.66, 0), () => jewel(base, 1.05, ROSE, q1)); if (!low) base.at(facing(0, y + .78, .28), () => bloom(base, .22, { q: 1, h: .07, heart: RUBY })); }); } }
  });

  // ---------- 正殿五重 ----------
  const hall = (m, tiers, o) => { let y = 0; const last = tiers.length - 1; tiers.forEach(([hw, h, rise, hd = hw], i) => { // 和 traya-palaces.js 的 tower 同一条算式
    const up = tiers[i + 1], over = hw * .2 + h * .16, fine = !i && o.door, th = Math.max(.24, hw * .02), y0 = y + h + (fine ? h * .06 : 0), f = o.faces(i), tx = up ? up[0] * 1.02 : hw * .05, tz = up ? (up[3] ?? up[0]) * 1.02 : hd * .05;
    m.tag('楼' + (o.door ? i : ''), () => m.at(shift(0, y, 0), () => storey(m, { rich: true, hw, hd, h, bays: o.bays(i), posts: o.posts?.(i) ?? o.bays(i), core: .77, q: f[0], faces: f, wins: o.wins, light: o.light ?? LAMP, glaze: 1, arms: 1, sets: N(i > 2 ? 0 : o.sets ?? 2, 0), body: o.body, post: o.post, slab: h * .09, railing: (o.door ? i : !low) ? h * .17 : 0, door: fine, beam: LAPIS, heads: fine, out: h * .16, hat: h * .026 + y0 - y - h - th + rise * .24, edge: -.2, step: f[0] ? hw * .5 : hw * 2, lip: hd * .04, r: Math.min(hw * .035 + h * .012, .62) })));
    m.tag('檐' + (o.door ? i : ''), () => roof(m, { ex: hw + over, ez: hd + over, tx, tz, tx0: hw * .96, tz0: hd * .96, y0, y1: y + h + rise, bow: fine ? 1.62 : low && o.door ? 1.395 : 1.42, lift: rise * .28 + over * .12 }, { q: f[0], rest: fine ? N(1, 0) : 0, tile: TILE, ...EAVE, thick: th, roll: N(.75, 1.2), tiles: .6, inner: rise * .24, sides: [0], tip: .5, bell: i < 2, chime: th * 1.4 })); y += h + rise;
  }); const s = tiers[last][0] * .22 * o.top; m.at(shift(0, y - s * .3, 0), () => finial(m, s, o.gem, N(1, 0))); };
  house.at(shift(0, TOP, -2), () => (hall(house, [[19, 14, 5, 17], [15, 11, 4.6, 13.4], [11.4, 9.6, 4.4], [8, 8, 4], [5, 6.6, 6]], { door: true, body: 0xf2dfbd, post: RUBY, gem: ROSE, top: 1.7, wins: N(3, 1), bays: (i) => N([[9, 5], [7, 5], [5, 3], [3, 3], [3, 3]], [[5, 3], [5, 3], [3, 3], [3, 1], [1, 1]])[i], faces: (i) => (low ? [i ? 0 : 1, 0, 0, 0] : [[2, 0, 0, 0], [1, 0, 0, 0], [1, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]][i]) })));
  // 门厅：柱、门、楣、檐口一段，看得最近
  house.at(shift(0, TOP, 19.5), () => house.tag('门厅', () => {
    storey(house, { rich: true, hw: 7, hd: 3.4, h: 9.6, bays: [5, N(5, 1)], core: .6, q: q2, faces: N([2, 1, 0, 1], [1, 0, 0, 0]), wall: cast, post: LAPIS, slab: .86, railing: 0, door: true, beam: LAPIS, heads: true, out: 1.4, lip: .28, r: .36, glaze: q1 });
    roof(house, { ex: 9.2, ez: 5.2, tx: 4, tz: .3, tx0: 6.8, tz0: 3.2, y0: 9.95, y1: 14, lift: 1.4 }, { q: q2, rest: 0, tile: TILE, ...EAVE, thick: .42, roll: N(.5, 1), tiles: .5, inner: .2, sides: [0], tip: .5 }); house.at(shift(0, 13.8, 0), () => finial(house, .9, ICE, q1));
    for (const x of [-1, 0, 1]) house.at(facing(x * 4.3, 8.72, 3.4 - .2), () => bloom(house, x ? .5 : .66, { q: q1, h: .2, mid: leaf(TEAL), heart: x ? LAPIS : RUBY })); // 楣上的花
  }));

  // ---------- 四角的楼、飞廊 ----------
  for (const x of [-1, 1]) for (const z of [-1, 1]) side.at(shift(x * 23.6, TOP, z * 23.2 - .4), () => (hall(side, [[4, 9.4, 2.6], [3.2, 7.6, 2.4], [2.3, 6, 3.4]], { sets: z > 0 ? 2 : 0, body: 0xb4d6d6, post: LAPIS, gem: ICE, top: 1.5, high: true, wins: 1, posts: () => (z > 0 ? N([3, 3], [2, 2]) : [2, 2]), bays: () => (z > 0 && !low ? [2, 2] : [1, 1]), faces: (i) => (!low && z > 0 && !i ? [1, 0, 0, 0] : [0, 0, 0, 0]) })));
  for (const e of [-1, 1]) for (const [y, w, hh] of [[TOP, 19, 7], [18, 19, 5]]) side.at(shift(e * 23.6, y, -.4), () => side.tag('飞廊', () => {
    plank(side, -1.7, hh - .5, -w, 1.7, hh, w, cast, { face: set(RUBY, 'frieze') }); plank(side, -1.5, 0, -w, 1.5, .5, w, cast, { face: chased('scroll') });
    if (y < 7) for (const q of [-1, 1]) side.at(shift(q * 1.2, .5, 0, q * PI / 2), () => { pane(side, -w, 0, w, hh - 1, 0, plate('diaper', .6, 'inlay', SHELL), { ao: [.9, .5] }); for (let i = 0, n = N(7, 2); i < n; i++) side.at(shift(-w + (i + .5) * w * 2 / n, .3, 0), () => window(side, 2.4, hh - 2, { q: 0, fill: lattice(1), out: .12 })); });
    roof(side, { ex: 2.5, ez: w, tx: .2, tz: w - 1, tx0: 1.4, tz0: w - .4, y0: hh + .2, y1: hh + 1.8, lift: .12 }, { q: 0, tile: TILE, ...EAVE, thick: .2, roll: .6, inner: .1, tip: .15 });
  }));
  return { parts: { base: base.done(), house: house.done(), side: side.done() }, map: maps(size, Object.keys(LAYER).map((k) => (k === 'brocade' ? 'net' : k)).concat('lozenge'), ['grain', 'scroll', 'diaper', 'frieze', 'petal', 'net', 'tile', 'lozenge']), faces: base.faces + house.faces + side.faces, stats: { ...base.stats, ...house.stats, ...side.stats } };
}
