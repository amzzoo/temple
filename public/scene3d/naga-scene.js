// 静山寺 · 龙宫的画面：海边、三道宝阶、海底的城和大殿。位置和尺寸只从 shared/naga.js 读；经文依据、哪些是设计见 docs/sutra/places/naga.md。
// 水、光、海面、鱼在 naga-water.js；一件件东西的形体在 naga-parts.js；这里只管摆在哪里。
// 镜头、访客、点地面由 realm.js 做；人物还没有做，座位空着。
// 能走的地方膝盖到头顶之间不放东西；珊瑚、海草、礁石在栏楯外和城墙外。
import * as T from '../vendor/three.module.min.js';
import { unpack } from './landscape.js';
import { SEA, FLOOR, REST, STAIRS, CITY, HALL, PILLARS, THRONE, ROWS, BANNERS, LAMPS, TOWERS, CORAL, PEARLS, SIDES, TREE, elevation } from '../shared/naga.js';
import { coarse } from './near-far.js';
import { bubbles, dome, fish, halos, materials, motes, petals, rays, surface, textures, waterline } from './naga-water.js';
import * as P from './naga-parts.js';
import { createFinish } from './finish.js';

const PARTS = ['banner', 'silkCanopy', 'silkLayers', 'meal'];
const HY = FLOOR + HALL.rise, FRONT = HALL.z + HALL.hd, PI = Math.PI;
const { land, fbm, reseed, rnd, span, smooth } = P, tone = new T.Color();

export async function buildScene({ scene, renderer, lowPower, signal }) {
  const kit = new Map();
  await Promise.all(PARTS.map(async (n) => { const r = await fetch(new URL(`../models/sutra-${n}.bin`, import.meta.url).href, { signal }); if (!r.ok) throw new Error('Scene HTTP ' + r.status); for (const [k, v] of unpack(await r.arrayBuffer())) kit.set(k, P.dress(v.geometry)); }));
  signal?.throwIfAborted();
  const fin = createFinish({ renderer, lowPower, signal }), fine = (g, o) => fin.smooth(g, { ground: 0, refine: 0, glow: ['mat', 2], ...o }); P.useFinish(fin);
  await fin.rest(); const tex = await fin.rest.run(textures()); await fin.rest(); const mat = materials(tex, lowPower), { U } = mat, root = new T.Group(), lots = lowPower ? .5 : 1; root.name = 'naga'; scene.add(root);
  await fin.rest(); const look = { background: scene.background, fog: scene.fog }; scene.background = null; scene.fog = new T.Fog(0x0b4a63, 6, 140);
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; }
  // 场景的灯只照访客：景自己在着色器里算
  const hemi = new T.HemisphereLight(0xffffff, 0x556677, 2), sun = new T.DirectionalLight(0xffffff, 1.5); sun.position.set(.3, .84, .3); root.add(hemi, sun);

  const add = (name, geometry, material, x = 0, y = 0, z = 0, ry = 0, s = 1) => { const m = new T.Mesh(geometry, material); m.name = name; m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s); root.add(m); return m; };
  const pose = new T.Object3D();
  const many = (name, geometry, material, rows, tint) => { // rows: [x, y, z, 转角, sx, sy, sz]
    const m = new T.InstancedMesh(geometry, material, rows.length); m.name = name;
    rows.forEach(([x, y, z, ry = 0, sx = 1, sy = sx, sz = sx], i) => { pose.position.set(x, y, z); pose.rotation.set(0, ry, 0); pose.scale.set(sx, sy, sz); pose.updateMatrix(); m.setMatrixAt(i, pose.matrix); if (tint) m.setColorAt(i, tone.setHex(tint[i])); });
    m.computeBoundingSphere(); root.add(m); return m;
  };
  const glow = [], shine = (x, y, z, size, k = 1, c = [1, .86, .6]) => glow.push([x, y, z, size, c[0] * k, c[1] * k, c[2] * k]);
  const amber = [1, .62, .28];

  await fin.rest();
  // ---- 地 ----
  root.add(dome(U)); await fin.rest(); add('land', P.terrain(lowPower), mat.ground);
  const flat = (name, x0, x1, z0, z1, y) => add(name, new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), mat.ground);
  flat('court', -41, 41, -69, STAIRS.z1 + .02, FLOOR); flat('shore', -13.4, 13.4, STAIRS.z0, 66.2, 0); flat('hall-floor', -HALL.hw - .4, HALL.hw + .4, HALL.z - HALL.hd - .4, FRONT, HY);

  await fin.rest();
  // ---- 宝阶 ----
  await fin.rest(); add('stairs', await fine(P.stairs(), { ground: null }), mat.solid);
  const outer = [], inner = [], slope = 2; // 一间栏楯 2 米；中间两道两头留空，可以换道
  for (const [a, b] of P.FLIGHTS) for (let i = 0; i < (a - b) / slope; i++) { const z = a - i * slope, y = elevation(0, z); for (const s of [-1, 1]) { outer.push([s * 7.75, y, z, PI]); if ((a !== STAIRS.z0 || i) && (b !== STAIRS.z1 || z - slope > b + .9)) inner.push([s * 2.95, y, z, PI]); } }
  await fin.rest(); many('stair-rail', P.rail(slope, -REST.y * slope / (STAIRS.z0 - REST.z0), lowPower), mat.solid, [...outer, ...inner]);
  for (const r of [...outer, ...inner]) shine(r[0], r[1] + 1.27, r[2], .85, .34);
  const level = [], { hw, hd } = HALL;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) level.push([s * (REST.half + .4), REST.y, REST.z0 - i * 2, PI]);
    for (const z of [REST.z0 + .3, REST.z1 - .3]) for (let i = 0; i < 2; i++) level.push([s * (7.9 + i * 1.75), REST.y, z, s * PI / 2, 1, 1, .875]);
    for (let i = 0; i < 7; i++) level.push([s * 13.4, 0, 65 - i * 2.1, PI, 1, 1, 1.05]);
    for (let i = 0; i < 2; i++) level.push([s * (8.2 + i * 2.6), 0, STAIRS.z0 + .2, s * PI / 2, 1, 1, 1.3]);
    for (let i = 0; i < hd; i++) level.push([s * hw, HY, FRONT - i * 2, PI]); // 大殿的七宝栏楯
    for (let i = 0; i < 6; i++) level.push([s * (5.05 + i * 1.99), HY, FRONT, s * PI / 2]);
  }
  for (let i = 0; i < hw; i++) level.push([-hw + i * 2, HY, HALL.z - hd, PI / 2]);
  await fin.rest(); many('rail', await fine(P.rail(2, 0, lowPower)), mat.solid, level); for (const r of level) shine(r[0], r[1] + 1.27, r[2], .8, .22);
  const sr = (HALL.stepZ - FRONT) / 2; await fin.rest(); many('hall-step-rail', P.rail(sr, HALL.rise / 2, lowPower), mat.solid, [-1, 1].flatMap((s) => [0, 1].map((i) => [s * 5.1, HY - i * HALL.rise / 2, FRONT + i * sr])));
  const posts = [-7.75, -2.95, 2.95, 7.75].map((x) => [x, 0, STAIRS.z0 - .35]); await fin.rest(); many('stair-post', await fine(P.stairPost()), mat.solid, posts); for (const p of posts) shine(p[0], 4.42, p[2], 2.6, .5);

  await fin.rest();
  // ---- 大殿 ----
  await fin.rest(); add('hall', await fine(P.hall(), { refine: .22, shortest: 1.6 }), mat.solid, HALL.x, FLOOR, HALL.z);
  const coils = PILLARS.filter((p) => p.dragon), plain = PILLARS.filter((p) => !p.dragon);
  await fin.rest(); many('pillar', await fine(P.pillar(false, lowPower)), mat.solid, plain.map((p) => [p.x, HY, p.z])); await fin.rest(); many('dragon-pillar', await fine(P.pillar(true, lowPower)), mat.solid, coils.map((p) => [p.x, HY, p.z, 0, -Math.sign(p.x), 1, 1]));
  const webs = []; for (const s of [-1, 1]) { for (let i = 0; i < 12; i++) webs.push([(i - 5.5) * 2.5, FLOOR + 6.3, HALL.z + s * 10.1, 0]); for (let i = 0; i < 8; i++) webs.push([s * 15.1, FLOOR + 6.3, HALL.z + (i - 3.5) * 2.5, PI / 2]); }
  await fin.rest(); many('jewel-net', P.net(lowPower), mat.solid, webs);
  await fin.rest();
  await fin.rest(); add('throne', await fine(P.throne()), mat.solid, THRONE.x, HY, THRONE.z);
  await fin.rest(); many('silks', kit.get('silkLayers'), mat.solid, [0, 1, 2].map((i) => [0, HY + 1.98 + i * .19, THRONE.z + .15, 0, 1.2 - i * .1, 1, 1.75 - i * .14]));
  await fin.rest(); add('throne-canopy', P.dress(coarse(kit.get('silkCanopy'), .07)), mat.solid, 0, HY + 5.2, THRONE.z + .2, 0, .8);
  for (const high of [false, true]) many(high ? 'seats-high' : 'seats-low', await fine(P.seatRow(high)), mat.solid, ROWS.filter((r) => r.high === high).map((r) => [r.x, HY, r.z, r.x > 0 ? PI : 0]));
  await fin.rest(); many('meal', P.dress(coarse(kit.get('meal'), lowPower ? .07 : .045)), mat.solid, ROWS.flatMap((r) => [-2, -1, 0, 1, 2].map((i) => [r.x - Math.sign(r.x) * .98, HY + (r.high ? .62 : .26), r.z + i * 2.4, PI / 2, .95])));
  await fin.rest();
  await fin.rest(); many('banner', kit.get('banner'), mat.solid, BANNERS.map((p) => [p.x, FLOOR, p.z, 0, 1.05]));
  await fin.rest(); many('pearl-lamp', await fine(P.lamp()), mat.solid, LAMPS.map((p) => [p.x, FLOOR, p.z])); for (const p of LAMPS) shine(p.x, FLOOR + 3.08, p.z, 4.2, .55, [1, .93, .75]);
  shine(0, FLOOR + 16.6, HALL.z, 9, .55); shine(0, FLOOR + 5, HALL.z - 13.5, 62, .85, amber); shine(0, FLOOR + 4.4, FRONT - .5, 34, .42, amber); shine(0, HY + 4.05, THRONE.z - 1.2, 7, .35);

  await fin.rest();
  // ---- 城 ----
  const segs = [], q = CITY.half + 1.1;
  for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) segs.push([s * q, FLOOR, CITY.z0 - 4.15 - i * 7.5, -s * PI / 2, 7.5 / 8, 1, 1]); for (let i = 0; i < 4; i++) segs.push([s * (16.65 + i * 6.9), FLOOR, CITY.z0 + 1.1, PI, 6.9 / 8, 1, 1]); }
  for (let i = 0; i < 11; i++) segs.push([(i - 5) * 7.45, FLOOR, CITY.z1 - 1.1, 0, 7.45 / 8, 1, 1]);
  await fin.rest(); many('city-wall', await fine(P.wall(lowPower)), mat.solid, segs);
  await fin.rest();
  const spires = [...TOWERS.map((p) => [p.x, FLOOR, p.z, 0, 1]), ...[-1, 1].flatMap((s) => [CITY.z0 + 1.1, CITY.z1 - 1.1].map((z) => [s * (q + .3), FLOOR, z, 0, 1.15]))];
  await fin.rest(); many('tower', await fine(P.tower()), mat.solid, spires); for (const t of spires) { shine(t[0], FLOOR + 10.55 * t[4], t[2], 4, .5); shine(t[0], FLOOR + 5.6 * t[4], t[2], 6, .2, amber); }
  await fin.rest();
  const palace = P.sidePalace(); await fin.rest(); many('side-palace', await fine(P.sidePalace()), mat.solid, SIDES.map((p) => [p.x, FLOOR, p.z])); for (const p of SIDES) shine(p.x, FLOOR + 3, p.z + 5, 11, .22, amber);
  const away = [[-74, -58, .9], [-62, -98, 1.2], [-22, -112, 1.4], [34, -106, 1.2], [70, -88, 1.05], [80, -38, .9], [-84, -20, .8]]; // 远处诸龙的宫
  await fin.rest(); many('far-palace', P.lighter(palace, lowPower ? 1 : .6), mat.far, away.map(([x, z, s]) => [x, land(x, z) - .3, z, Math.atan2(-x, -40 - z), s * 1.2])); for (const [x, z, s] of away) shine(x, land(x, z) + 6, z, 24 * s, .32, amber);
  await fin.rest();
  await fin.rest(); add('pearl-chain', P.pearlChain(), mat.solid, 0, FLOOR, TOWERS[0].z);

  // ---- 珊瑚、宝珠、礁石、海草 ----
  reseed(29); const corals = P.corals(), sets = corals.map(() => [[], []]), HUE = [0xd8322c, 0xe8564a, 0xf2a08c, 0xf4e6d8, 0xc23a5a, 0xe89a3c, 0x7a5cb8, 0x3f9fa8];
  const plant = (k, x, y, z, s, hue = HUE[Math.floor(rnd() * HUE.length)], tall = span(.9, 1.15)) => { sets[k][0].push([x, y, z, rnd() * 6.3, s, s * tall, s]); sets[k][1].push(hue); };
  await fin.rest(); add('coral-bed', P.bed('aqua'), mat.solid, CORAL.x, FLOOR, CORAL.z); await fin.rest(); add('pearl-bed', P.bed('coral'), mat.solid, PEARLS.x, FLOOR, PEARLS.z);
  plant(3, CORAL.x, FLOOR + .6, CORAL.z, 4.1, 0xd42a26); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + .3; plant(i % 3 === 2 ? 2 : i % 2, CORAL.x + Math.cos(a) * 3, FLOOR + .5, CORAL.z + Math.sin(a) * 3, span(1.3, 2), [0xf4e6d8, 0xe8564a, 0xe89a3c, 0xf2a08c][i % 4]); }
  const shells = [[PEARLS.x, FLOOR + .55, PEARLS.z - .3, 0, 2.3]]; for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .5; shells.push([PEARLS.x + Math.cos(a) * 3.5, FLOOR + .45, PEARLS.z + Math.sin(a) * 3.5, Math.atan2(Math.cos(a), Math.sin(a)), .85]); }
  const city = (x, z) => z < -11 && z > -74 && Math.abs(x) < 47, free = (x, z) => !city(x, z) && Math.abs(x) > (z < 23 && z > 11 ? 13.6 : 10) && land(x, z) < -3.2; // 礁坡和城外
  await fin.rest();
  const rocks = [], weeds = [], green = [], count = () => sets.reduce((n, s) => n + s[0].length, 0);
  for (let i = 0; i < 900 && rocks.length < 20 + 70 * lots; i++) { const x = span(-70, 70), z = span(-110, 46), s = span(.7, 3.2); if (free(x, z) && Math.abs(x) > 15) rocks.push([x, land(x, z) - s * .15, z, rnd() * 6.3, s * span(.8, 1.5), s * span(.6, 1.5), s]); }
  for (let i = 0; i < 100 + 1500 * lots; i++) {
    const near = i % 2, z = near ? span(-10, 42) : span(-100, 44), x = near ? (rnd() < .5 ? -1 : 1) * span(10.5, 24) : span(-74, 74); if (!free(x, z)) continue;
    const y = land(x, z); if (fbm(x * .11 + 3, z * .11) < .53) { if (count() < (lowPower ? 80 : 180)) { const s = span(.8, 2.4); plant(Math.floor(rnd() * 3), x, y - .05, z, Math.min(s, (SEA - y) / 1.9)); } }
    else if (y < -7) { weeds.push([x, y - .1, z, rnd() * 6.3, span(.7, 1.3), span(.6, 1.5)]); green.push([0x3f8a5a, 0x2f7a6a, 0x6a8a3a, 0x7a5a3a][Math.floor(rnd() * 4)]); }
  }
  for (const s of [-1, 1]) for (let i = 0; i < 22 * lots; i++) { weeds.push([s * span(43, 47), FLOOR - .3, span(-70, -16), rnd() * 6.3, 1, span(.7, 1.6)]); green.push(0x2f7a6a); }
  for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, z = 4 - i * 6; shells.push([s * 12, land(s * 12, z) + .1, z, -s * 1.2, span(.8, 1.2)]); }
  for (let i = 0; i < 120 * lots; i++) { // 城里沙地上的小贝、小珊瑚：不到膝高
    const x = (rnd() < .5 ? -1 : 1) * span(21, 39), z = span(-66, -18), a = Math.abs(x); if (Math.hypot(a - 26, z + 31) < 8.6 || Math.abs(a - 32) < 6.4 && z < -47 && z > -59 || Math.abs(z + 31) < 2.6 || Math.abs(a - 28) < 4.6 && z < -31 && z > -50) continue;
    if (i % 5) plant(i % 3, x, FLOOR - .02, z, .26, HUE[i % HUE.length], i % 3 === 2 ? 1.1 : .65); else shells.push([x, FLOOR - .02, z, rnd() * 6.3, .34]);
  }
  corals.forEach((g, k) => many(['coral-bush', 'coral-fan', 'coral-tube', 'coral-great'][k], g, k === 1 ? mat.sway : mat.solid, ...sets[k])); await fin.rest(); many('clam', P.clam(), mat.solid, shells); for (const s of shells) shine(s[0], s[1] + .42 * s[4], s[2], 2.6 * s[4], .45, [1, .93, .8]);
  await fin.rest(); many('rock', P.rock(), mat.far, rocks, rocks.map((_, i) => [0x2e4048, 0x3c3a44, 0x2a4a48, 0x46383c][i % 4])); const kept = weeds.map((w, i) => lowPower || w[2] > -40 || i % 3 < 1); // 城后面远处的疏一点，让出口的光（exit-glow.js）也在 32 万面以内
  await fin.rest(); many('kelp', P.kelp(), mat.sway, weeds.filter((_, i) => kept[i]), green.filter((_, i) => kept[i]));
  // 沙地上一片片矮海草：阶的两边、平台下面看得最近
  reseed(47); const lawn = [], hue = []; for (let i = 0; i < 2600 && lawn.length < (lowPower ? 70 : 158); i++) { const x = (i % 2 ? 1 : -1) * span(9.6, 27), z = span(-10, 40); if (!free(x, z) || Math.abs(x) < (z < 23 && z > 11 ? 14 : 10.4) || fbm(x * .22 + 5, z * .22 + 9) < .52) continue; lawn.push([x, land(x, z) - .04, z, rnd() * 6.3, span(.95, 1.6), span(.85, 1.7)]); hue.push([0x6fae6a, 0x4f9a78, 0x8fae58, 0x5aa39a][i % 4]); }
  await fin.rest(); many('sea-grass', P.seagrass(), mat.sway, lawn, hue);

  await fin.rest();
  // ---- 海边 ----
  reseed(3); const t = P.tree(); await fin.rest(); add('tree', t.wood, mat.solid, TREE.x, 0, TREE.z); const blooms = t.tips.filter((_, i) => !lowPower || i % 2);
  await fin.rest(); many('blossom', P.tuft(), mat.solid, blooms.map((p) => [TREE.x + p.x, p.y + .1, TREE.z + p.z, rnd() * 6.3, span(.62, 1.05)]), blooms.map(() => [0xf7c6c4, 0xfbe6da, 0xf2a6ac, 0xffe2b8][Math.floor(rnd() * 4)]));
  const strand = []; for (let i = 0; i < 26; i++) { const x = (i % 2 ? 1 : -1) * span(16, 46), z = span(52, 78), k = span(.4, 1.5); strand.push([x, land(x, z) - k * .2, z, rnd() * 6.3, k * 1.3, k * .8, k]); }
  await fin.rest(); many('shore-rock', P.rock(), mat.far, strand, strand.map((_, i) => [0x6a6258, 0x7a7064, 0x5a5a58][i % 3]));

  await fin.rest();
  // ---- 水 ----
  const sea = surface(U, land, lowPower), line = waterline(U); root.add(sea, line); reseed(71);
  let now = 0, last = null, side = 0, burst = -1e9; const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  sea.onBeforeRender = (_r, _s, camera) => { // 镜头过了水面：从那一刻起水花散掉；离水面远、水花散完就不画这一片
    const h = camera.matrixWorld.elements[13] - SEA, to = h > 0 ? 1 : -1; if (side && to !== side) { burst = now; U.wash.value.y = to < 0 ? -1 : 1; } side = to;
    U.wash.value.x = reduced?.matches ? 0 : Math.max(0, 1 - (now - burst) / 1300); line.visible = Math.abs(h) < .45 || U.wash.value.x > 0;
  };
  const beams = []; for (let i = 0; i < (lowPower ? 14 : 30); i++) beams.push([(i % 2 ? 1 : -1) * span(1, 34) + 7, span(-52, 40), span(1.6, 4.6), span(16, 27)]); root.add(rays(U, beams));
  const shoal = []; /* 后面三群是远远的小鱼 */ [[-22, -9, -2, 13, 1], [24, -8, 6, 11, -1], [0, -8.5, -30, 24, 1], [-30, -14, -44, 9, -1], [31, -13, -42, 9, 1], [14, -5.5, 24, 8, 1],
    [-30, -10, 18, 12, 1], [44, -9, -34, 14, -1], [-12, -5, -66, 17, -1]].forEach(([x, y, z, r, way], k) => { const far = k > 5; for (let i = 0; i < (lowPower ? (far ? 12 : 10) : far ? 34 : 26); i++) shoal.push([x, y + span(-1.1, 1.1) * (far ? 1.6 : 1), z, r + span(-1.6, 1.6), k + rnd() * .9 + rnd() * .5, way * span(.75, .95) * (far ? .8 : 1), far ? span(.26, .46) : span(.55, 1), k % 3 === 2 ? 1 : 0]); }); root.add(fish(U, shoal));
  const fall = []; for (let i = 0; i < (lowPower ? 90 : 220); i++) { const inside = i % 3 === 0, x = inside ? span(-13, 13) : span(-15, 15), z = inside ? span(-60, -42) : span(-38, -17), h = inside ? 5.6 : span(8, 11); fall.push([x, (inside ? HY : FLOOR) + h, z, h, rnd(), span(.13, .22), Math.floor(rnd() * 5), span(.012, .022) * 8 / h]); } root.add(petals(U, fall));
  const lit = halos(U, tex, glow), dust = motes(U, tex, lowPower ? 180 : 520);
  const vents = []; for (const c of shells) if (Math.abs(c[0]) < 20 || c[4] > 2) vents.push([c[0], c[1] + .4 * c[4], c[2], c[4] > .5 ? 1.15 : .8]); // 贝
  for (const x of [-1, 1]) { for (const [z, a] of [[39, 10.6], [31, 11.4], [24, 13.2], [17, 14.6], [10, 12], [2, 10.4], [-7, 11.6], [35, 9.4], [19, 12.4], [15, 12.2], [6, 9.6]]) vents.push([x * a, land(x * a, z), z + x, 1]); vents.push([x * 15.6, FLOOR, -19.5, 1], [x * 20.4, FLOOR, FRONT + 1.5, 1.1], [x * 20.4, FLOOR, HALL.z - 9, 1], [x * 27, FLOOR, -40, .9]); } // 沙地、楼脚、殿脚
  for (const p of LAMPS) vents.push([p.x + Math.sign(p.x) * .62, FLOOR, p.z, .8]); vents.push([CORAL.x + 1.5, FLOOR + .7, CORAL.z + 3.6, 1.1], [CORAL.x - 2, FLOOR + .7, CORAL.z + 3, 1]); // 灯柱脚、珊瑚
  const air = bubbles(U, vents.filter((_, i) => !lowPower || i % 2 === 0), lowPower ? 14 : 26); root.add(lit, dust, air);
  const view = new T.Vector2(); lit.onBeforeRender = dust.onBeforeRender = air.onBeforeRender = (r, _s, _c, _g, m) => { m.uniforms.tall.value = r.getDrawingBufferSize(view).y; m.uniformsNeedUpdate = true; };

  root.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true);
  const pal = Object.fromEntries(Object.entries({ air: 0xf3d9bd, top: 0x3aa3ad, low: 0x0a3c5e, day: 0xfff4e2, wet: 0x9fe0ee, lamp: 0xffd9a0, g0: 0x6f6a62, g1: 0x1f4a5e, g2: 0x7a5230 }).map(([k, v]) => [k, new T.Color(v)]));
  return {
    root,
    update(tms, focus) {
      const step = last === null ? 0 : Math.min(.25, Math.max(0, tms - last) * .001); now = last = tms; U.clock.value = (U.clock.value + step * (reduced?.matches ? .15 : 1)) % 3600; // 减少动态：放慢到几乎不动
      if (!focus) { U.peek.value.w = 0; return; } U.peek.value.set(focus.x, focus.y, focus.z, 1);
      // 访客身上的光跟着走到哪里变：海面上是早晨的日光，水里越深越蓝，殿里是暖的
      const d = SEA - focus.y, wet = smooth(-.3, 1.2, d), deep = smooth(2, 20, d), home = (1 - smooth(9.5, 13, Math.abs(focus.z - HALL.z))) * (1 - smooth(15, 18, Math.abs(focus.x)));
      scene.fog.color.copy(pal.air).lerp(tone.copy(pal.top).lerp(pal.low, deep), wet); scene.fog.near = 30 - 24 * wet; scene.fog.far = 330 - 200 * wet;
      hemi.color.copy(pal.day).lerp(pal.wet, wet).lerp(pal.lamp, home); hemi.intensity = 2.3 - .7 * wet * deep + .5 * home; hemi.groundColor.copy(pal.g0).lerp(pal.g1, wet).lerp(pal.g2, home);
      sun.color.copy(pal.day).lerp(pal.wet, wet * .8); sun.intensity = (2.1 - 1.3 * wet * (.4 + .6 * deep)) * (1 - home * .7);
    },
    dispose() {
      root.removeFromParent(); root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); o.material?.dispose(); });
      for (const x of [...kit.values(), ...Object.values(tex), mat.solid, mat.far, mat.sway, mat.ground]) x.dispose(); Object.assign(scene, look);
    },
  };
}
