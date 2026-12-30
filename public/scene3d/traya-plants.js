// 静山寺 · 忉利天的树、花（#710）。叶子不照光的方向一片片算：法线从一簇的中心朝外，一团一团地受光。
import { CITY, GARDENS, GARDEN_HALF, GROUND_HALF as G, NAGA, POOL, ROWS, STONE_OFF, STONE_R, TREE } from '../shared/trayastrimsa.js';
import { roadGap } from './traya-land.js';
import { C, K, Mould, TAU, V, rnd, seedAt, span } from './traya-mould.js';

// 金树银叶、银树金叶、水精树琉璃叶……配对照长阿含
export const PAIRS = [[C.gold, C.silver], [C.silver, C.gold], [C.crystal, 0x3f8fd0], [0x3f7fc4, C.crystal], [C.ruby, 0xe0945c], [C.agate, C.ruby], [C.shell, C.rose]];
const list = (o) => [o.x, o.y, o.z];

const CLUMPS = [[0, 4.7, 0, .95], [.95, 3.7, .2, .9], [-.75, 3.95, .7, .85], [-.35, 3.4, -.95, .9], [.55, 4.1, -.75, .75], [-1.05, 3.15, -.1, .7], [.2, 3.2, 1.05, .75]]; // 一团团叶 [x, y, z, 半径]
export function treeWood(lod) { // 干高 4.8 米，放大到两倍左右用
  const m = new Mould(lod), k = [3, 5, 9][lod]; m.dyed(() => {
    m.tube([V(0, 0, 0), V(.05, .7, .02), V(-.04, 1.9, .05), V(.05, 3, 0), V(0, 4.4, 0)].filter((_, i) => lod || i !== 1), lod ? [.27, .17, .14, .1, .03] : [.2, .14, .1, .03], 0xffffff, k);
    if (lod > 1) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; m.tube([V(Math.cos(a) * .1, .6, Math.sin(a) * .1), V(Math.cos(a) * .25, .16, Math.sin(a) * .25), V(Math.cos(a + .2) * .5, .02, Math.sin(a + .2) * .5)], [.06, .07, .02], 0xffffff, 4); } // 树脚的根
    if (lod) CLUMPS.slice(1).forEach(([x, y, z], i) => { // 枝从主干斜着起、到半路往上弯，正好托着一团叶；近看再分两小枝
      const y0 = y - 1.7 + i * .06, mid = V(x * .62, y - .75, z * .62), end = V(x, y - .1, z); m.tube([V(0, y0, 0), mid, end], [.09, .06, .02], 0xffffff, lod > 1 ? 5 : 3);
      if (lod > 1) for (const s of [-1, 1]) m.tube([mid, V(x * .95 - z * .42 * s, y + .12, z * .95 + x * .42 * s)], [.045, .012], 0xffffff, 3);
    });
  }); return m.done(0);
}
function tuft(m, c, r, flat, count, base, grow) { // 朝外的叶片，里深外亮；近看的一片分两段往下弯，叶形、叶脉由材质画（traya-look.js 的 leaf）
  for (let i = 0; i < count; i++) {
    const y = 1 - (i + .5) / count * 2, q = Math.sqrt(1 - y * y), a = i * 2.39996 + rnd() * .5, d = V(Math.cos(a) * q, y * flat, Math.sin(a) * q), p = d.clone().multiplyScalar(r * span(.72, 1.05)).add(c), s = r * span(.36, .52) * grow;
    const u = V(-Math.sin(a), span(-.3, .3), Math.cos(a)).normalize(), v = V(Math.cos(a) * .8, span(-.75, .1), Math.sin(a) * .8).normalize(), k = base * (.55 + .5 * (y * .5 + .5) + span(-.12, .14)), w = d.multiplyScalar(s * .22), n = list(p.clone().sub(c).normalize());
    if (m.lod > 1) { // 叶柄在里、叶尖在外，尖往下垂
      const at = (e, t) => list(p.clone().addScaledVector(v, t * s).addScaledVector(u, e * s * .56).addScaledVector(d, s * (t < 0 ? .02 : t ? -.3 : .2)).setY(p.y + v.y * t * s + u.y * e * s * .56 + d.y * s * .2 - (t > 0 ? s * .34 : 0))), nn = [n, n, n, n];
      m.as([K.leaf, 1, 1], () => { for (const [t0, t1] of [[-1, 0], [0, 1]]) m.quad(at(-1, t0), at(1, t0), at(1, t1), at(-1, t1), [k, k, k], 1, [[-1, t0], [1, t0], [1, t1], [-1, t1]], nn); }); continue;
    }
    m.quad(list(p.clone().addScaledVector(v, -s)), list(p.clone().addScaledVector(u, s * .55).add(w)), list(p.clone().addScaledVector(v, s)), list(p.clone().addScaledVector(u, -s * .55).add(w)), [k, k, k], 1, null, [n, n, n, n]);
  }
}
export function treeCrown(lod) {
  seedAt(11); const m = new Mould(lod), n = [4, 30, 62][lod], grow = [2.1, .88, .66][lod];
  m.dyed(() => { for (const [x, y, z, r] of CLUMPS) tuft(m, V(x, y, z), r, .66, n, 1, grow); }); return m.done(0);
}
export function cloudTuft(lod) {
  seedAt(31); const m = new Mould(lod), n = [16, 46, 96][lod], grow = [1.9, 1.15, .82][lod];
  m.dyed(() => { tuft(m, V(), 1, .55, n, 1, grow); tuft(m, V(), .7, .5, Math.round(n * .3), .6, grow); }); return m.done(0);
}
export function blossom() { // 贴地的花：不过膝（「眾花積聚，花至于膝」）
  const m = new Mould(0); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, P = (r, y, d) => [Math.cos(a + d) * r, y, Math.sin(a + d) * r]; m.quad(P(.02, .17, 0), P(.16, .215, .6), P(.26, .19, 0), P(.16, .215, -.6), [1, 1, 1]); }
  for (let i = 0; i < 3; i++) { const P = (k) => [Math.cos(k * 2.094) * .07, .2, Math.sin(k * 2.094) * .07]; m.tri(P(i + 1), P(i), [0, .27, 0], [1.1, .75, .25]); } return m.done(0);
}

// 昼度树：「圍七由旬，高百由旬，枝葉四布五十由旬」：高 30.2 米，向四面伸出 15.1；「花葉繁茂如大寶雲」，树冠做成一层层的云
export const CROWN = { height: 30.2, reach: 15.1 };
export function dayTree(lod) {
  seedAt(23); const m = new Mould(lod), clouds = [], bark = 0xa9713d, k = [4, 6, 14][lod], S = CROWN.height / 36, tube = (pts, r, n) => m.tube(pts, r, bark, n);
  m.at(0, 0, 0, 0, () => {
    tube([V(0, 0, 0), V(.1, 1.2, 0), V(-.2, 4, .2), V(.4, 9, -.2), V(-.2, 15, .3), V(.2, 22, 0), V(0, 29, 0)], [2.3, 1.75, 1.45, 1.2, .9, .5, .12], k);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; tube([V(Math.cos(a) * .9, 3, Math.sin(a) * .9), V(Math.cos(a) * 1.7, 1.1, Math.sin(a) * 1.7), V(Math.cos(a + .15) * 2.4, .05, Math.sin(a + .15) * 2.4)], [.5, .55, .2], lod > 1 ? 7 : 4); }
    [[8, .92, 8], [13.5, .8, 8], [19, .64, 7], [24.5, .44, 5], [29.5, .22, 3]].forEach(([y, wide, n], t) => { for (let i = 0; i < n; i++) {
      const a = i / n * TAU + t * .8 + span(-.2, .2), R = 18 * wide * span(.8, 1), h = y + span(-1, 1.2), dir = V(Math.cos(a), 0, Math.sin(a)), bend = V(-dir.z, 0, dir.x).multiplyScalar(span(-1.4, 1.4)), out = (q) => dir.clone().multiplyScalar(R * q);
      tube([V(0, y - 2.4, 0), out(.3).add(bend).setY(y - .6), out(.62).addScaledVector(bend, .6).setY(h - .2), out(.9).setY(h + .7)], [.6 - t * .08, .38 - t * .05, .22 - t * .03, .05], lod > 1 ? 7 : 3);
      for (const [q, s, dy] of [[.94, 2.5, 1.2], [.66, 3, 1.5], [.4, 2.5, 1.7]]) { const p = out(q).addScaledVector(bend, .5); clouds.push([p.x + span(-.6, .6), h + dy, p.z + span(-.6, .6), s * span(.85, 1.15)]); }
      const b = a + span(.24, .34); clouds.push([Math.cos(b) * R * .78, h + .9, Math.sin(b) * R * .78, 2.1 * span(.85, 1.2)]);
    } });
  }, S);
  clouds.push([0, 32.5, 0, 3], [1.6, 30.8, 1, 2.4], [-1.7, 31, -.8, 2.4]);
  return { wood: m.done(), clouds: clouds.map((q) => q.map((v) => v * S)) };
}

// 每棵树、每朵花站在哪
export function planting(low) {
  seedAt(77); const trees = [], planters = [], flowers = [], k = low ? .45 : 1, add = (x, z, s, pair) => trees.push({ x, z, s, r: rnd() * 6.3, pair });
  const grove = { east: [0, 4, 0, 5], south: [0, 1, 2, 3, 4, 5, 6], west: [2, 3, 6, 1], north: [6, 6, 1, 6] }, at = (x, z) => (Math.abs(x) > Math.abs(z) ? (x > 0 ? 'east' : 'west') : z > 0 ? 'south' : 'north');
  ROWS.forEach(([x, z, hx, hz], j) => { // 行树：树种在台里，一棵金一棵银地间着
    const long = hx > hz, half = long ? hx : hz, n = Math.max(1, Math.round(half * 2 / 5.5)), step = half * 2 / n, city = Math.max(Math.abs(x), Math.abs(z)) < CITY.half, set = grove[at(x, z)];
    for (let i = 0; i < n; i++) { const u = -half + (i + .5) * step, X = x + (long ? u : 0), Z = z + (long ? 0 : u); planters.push([X, 0, Z, long ? 0 : Math.PI / 2, step / 5.5 * .97, 1, 1]); add(X, Z, span(1.75, 2.15) * (city ? 1.08 : 1), PAIRS[city ? (i + j) % 2 : set[(i + j) % set.length]]); }
  });
  const plant = (x, z, hex, s) => { if (roadGap(x, z) > .35) flowers.push([x, z, s, hex]); };
  const beds = { east: [0xf2b45c, 0xe8794a, 0xfff0d0], south: [0xe85d75, 0xf6c34a, 0x8fc4ea, 0xffffff, 0xb9a3e6, 0xf6a9b8], west: [0x7ea8f0, 0xbfe4f5, 0xf3d27a], north: [0xffd2dc, 0xffffff, 0xf59bb4] };
  for (const [key, g] of Object.entries(GARDENS)) {
    const bed = beds[key];
    for (const s of [-1, 1]) for (let ring = 0; ring < 5; ring++) for (let i = 0, n = 170 * k; i < n; i++) { // 每座石垛外面几圈花
      const a = (i + rnd() * .6) / n * TAU, R = STONE_R + .8 + ring * .6; if (Math.sin(a * 5 + ring * .5) < -.5) continue;
      plant((g.x || s * STONE_OFF) + Math.cos(a) * R, (g.z || s * STONE_OFF) + Math.sin(a) * R, bed[(ring + (i % 5 === 0 ? 1 : 0)) % bed.length], span(.7, 1.2));
    }
    for (let i = 0; i < 420 * k; i++) { const c = i % 12, a = c * 2.4 + g.x, R = GARDEN_HALF * (.45 + .5 * ((c * .618) % 1)); plant(g.x + Math.cos(a) * R + span(-2, 2), g.z + Math.sin(a) * R + span(-1.6, 1.6), bed[(i % 5 ? c : i) % bed.length], span(.65, 1.15)); }
  }
  const reach = (x, z) => Math.max(Math.abs(x), Math.abs(z)), shore = NAGA.x - NAGA.half, clear = (x, z) => reach(x, z) > CITY.half + 1 && reach(x, z) < G - 1 && !(x > shore - 1 && z < 1 - shore) && reach(x - POOL.x, z - POOL.z) > POOL.half + .5 && Object.values(GARDENS).every((g) => reach(x - g.x, z - g.z) > GARDEN_HALF);
  for (let i = 0; i < 900 * k; i++) { const u = i / (900 * k) * 4, r = POOL.half + 1.6 + span(-.8, .8), q = (u % 1 * 2 - 1) * r, [x, z] = [[q, r], [r, -q], [-q, -r], [-r, q]][Math.floor(u) % 4]; if (Math.sin(u * 28) > -.35) plant(POOL.x + x, POOL.z + z, beds.south[Math.floor(u * 5) % 6], span(1, 1.6)); } // 池边一圈：「其池四面復有園林」
  for (let i = 0; i < 300 * k; i++) { const x0 = span(-G, G), z0 = span(-G, G), hex = [0xffffff, 0xf7d98a, 0xf3b6c4, 0x9cc7f2][i % 4]; for (let j = 0; j < 18; j++) { const x = x0 + span(-2, 2), z = z0 + span(-1.3, 1.3); if (clear(x, z)) plant(x, z, j % 4 ? hex : 0xfff6e6, span(.6, 1.1)); } } // 城外软地上的花丛：成片，不均匀铺
  for (let i = 0; i < 700 * k; i++) { const a = rnd() * TAU, R = 6 + rnd() * 24; plant(TREE.x + Math.cos(a) * R, TREE.z + Math.sin(a) * R, [0xf08a7a, 0xf7c9a0, 0xe2607a][i % 3], span(1, 1.6)); } // 昼度树下的落花
  return { trees, planters, flowers };
}
