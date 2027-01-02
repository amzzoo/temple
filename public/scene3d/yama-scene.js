// 静山寺 · 夜摩天的画面（#706，#710 照 docs/sutra/scale.md 放大重做）。三片云：云处游行地、一切观察山峰、山树具足地。
// 位置和尺寸只从 shared/yama.js 读；经文依据、哪些是设计见 docs/sutra/places/yama.md。人物、镜头、点地面由 realm.js 做。
// 分工：yama-forms 拼形、yama-light 天光和材质、yama-mural 塔里的壁画、near-far 远近粗细。
import * as T from '../vendor/three.module.min.js';
import { elevation, LANDS, PONDS, GROVES, PEAK, POOL, HORN, STUPA, POSTS, ROADS, ROAD_HALF, GATE, GATES, MASTS, STANDS, PATH, pathX } from '../shared/yama.js';
import { visitorMirror } from './visitor-mirror.js';
import { createFinish } from './finish.js';
import { createSwaps } from './near-far.js';
import { tinge } from './tree-far.js';
import { footMap } from './tushita-nature.js';
import { createHeroes, lotusBeds, whole } from './hero.js';
import { FAR as LOTUS_FAR, WAS as LOTUS } from './lotus-far.js';
import { paintDestinies } from './yama-mural.js';
import { Mould, useFinish, SEVEN, HILLS, TAU, seedAt, rnd, span, crag, ranges, lotus, pad, curbs, shrine, horn, stupa, pearls, PEARL, falls, cumulus, outside, land, cloudRows, muralWall } from './yama-forms.js';
import { paintLeaves, paintFloor } from './yama-paint.js';
import { gemTree, KINDS, flowerBed, gate, gateNet, mast, mastCloth, stand, rail, RAIL, kiosk, gallery } from './yama-build.js';
import { AIR, materials, noiseTexture, dome, sprites, petals, birds } from './yama-light.js';

const [GOLD, SILVER, LAPIS, TEAL, SHELL, RUBY, DIAMOND] = SEVEN, tone = new T.Color();
// 云处游行地两边的七宝峰（卷三十七「多有百千種種山峰，其峰高峻，種種七寶」），中间是山谷。[x, z, 半径, 高, 转角]
export const PEAKS = [[-104, 100, 22, 40, 0], [-108, 158, 24, 46, 2.1], [-62, 74, 15, 30, 4], [104, 104, 23, 44, 1.2], [112, 158, 25, 48, 3.3], [58, 70, 14, 27, 5]];
// 山大、看得远：realm.js 的镜头只画到 330 米，画之前在这里放宽
export const VIEW = { near: .12, far: 1100, fov: 54 };

export async function buildScene({ scene, renderer, lowPower, first, signal, bring, after }) {
  signal?.throwIfAborted(); seedAt(11); const fin = createFinish({ renderer, lowPower, signal }); useFinish(fin);
  const peek = { value: new T.Vector4() }, clock = { value: 0 }, grain = { value: noiseTexture() }, mat = materials({ peek, clock, grain, finTex: { value: fin.texture }, finFine: { value: fin.fine }, leaves: { value: paintLeaves(T, lowPower) }, clouds: { value: paintFloor(T, 'clouds', lowPower) }, lotus: { value: paintFloor(T, 'lotus', lowPower) } }, lowPower), root = new T.Group(), swaps = createSwaps(); root.name = 'yama';
  const look = { background: scene.background, fog: scene.fog, onBeforeRender: scene.onBeforeRender }; scene.background = null; scene.fog = null; scene.add(root); scene.userData.ground = { elevation };
  const reflection = visitorMirror(mat.ground.uniforms, LANDS.stupa.y, lowPower);
  scene.onBeforeRender = (_r, _s, camera, target) => {
    if (camera.isPerspectiveCamera && camera.far !== VIEW.far) { Object.assign(camera, VIEW); camera.updateProjectionMatrix(); }
    if (target !== null) return; // realm 预排和预编译不画
    const p = peek.value, { x, z, rx, rz } = LANDS.stupa;
    const d = Math.hypot((p.x - x) / rx, (p.z - z) / rz);
    reflection.draw(_r, scene, camera, p.w * (1 - T.MathUtils.smoothstep(d, .94, 1.04)));
  };
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; }
  const soft = new T.DirectionalLight(0xfff0d2, 2); soft.position.set(-.52, .62, .587); root.add(new T.HemisphereLight(0xf2f4ee, 0xe0bd80, 1.9), soft); // 只照访客

  const add = (name, geometry, material, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geometry, material); m.name = name; m.position.set(x, y, z); root.add(m); return m; };
  const pose = new T.Object3D();
  const many = (name, geometry, material, rows, tint) => { // rows: [x, y, z, 转角, sx, sy, sz]
    const m = new T.InstancedMesh(geometry, material, rows.length); m.name = name;
    rows.forEach(([x, y, z, ry = 0, sx = 1, sy = sx, sz = sx], i) => { pose.position.set(x, y, z); pose.rotation.set(0, ry, 0); pose.scale.set(sx, sy, sz); pose.updateMatrix(); m.setMatrixAt(i, pose.matrix); if (tint) m.setColorAt(i, tint[0].length ? tone.setRGB(...tint[i % tint.length]) : tone.setHex(tint[i % tint.length])); });
    m.computeBoundingSphere(); root.add(m); return m;
  };

  // 天、云、地
  await fin.rest(); root.add(dome(mat.make));
  { // 脚下的接触暗和背光一面的淡影（#787）。無影林（clear）「有名無影」（正法念处经卷四十），不放
    const trees = Object.entries(GROVES).filter(([k]) => k !== 'clear').flatMap(([, v]) => v), AWAY = [.6633, -.7487], legs = GATES.flatMap(([x, z]) => [-1, 1].map((s) => [x + s * GATE.half, z]));
    mat.ground.uniforms.foot.value = footMap([...trees.map(([x, z, r]) => [x, z, r, 1.4 + r, .95]), ...legs.map(([x, z]) => [x, z, 1.1, 1.7, .95]), ...MASTS.map(([x, z]) => [x, z, .9, 1.5, .95]), ...STANDS.map(([x, z]) => [x, z, 1.1, 1.6, .95]), ...POSTS.map(([x, z]) => [x, z, .5, 1.1, .9]), [STUPA.x, STUPA.z, STUPA.room + STUPA.wall, 3, .95, false, { a: Math.PI / 2, hw: STUPA.door }]], lowPower ? 1024 : 2048,
      [...trees.flatMap(([x, z, r]) => [[x, z, r, 8 * r, .45, .5], [x + AWAY[0] * 7.5 * r, z + AWAY[1] * 7.5 * r, 4.4 * r, 0, .36, 2.6 * r]]), ...legs.map(([x, z]) => [x, z, 1, 8, .42, .4]), ...MASTS.map(([x, z]) => [x, z, .8, 9, .42, .4]), [STUPA.x, STUPA.z, 9.4, 13, .45, 1.4, true]], AWAY);
  }
  add('ground', await fin.rest.run(land(lowPower ? 3 : 2.7)), mat.ground); await fin.rest(); first?.({ update(tms, at) { clock.value = tms / 1000 % 36000; if (at) peek.value.set(at.x, at.y, at.z, 1); } });
  const { rim, under, far } = cloudRows(lowPower), puff = lowPower ? 2 : 3;
  for (const [name, rows, detail] of [['cloud-rim', rim, puff], ['cloud-under', under, 1], ['cloud-far', far, 2]]) { for (const k of [0, 1]) { seedAt(rows.length * 7 + k); await fin.rest(); many(`${name}-${k}`, cumulus(k ? 2 : detail), mat.cloud, rows.filter((_, i) => i % 2 === k)); } await fin.rest(); }
  seedAt(9); const mist = [];
  for (const [x, y, z, , s] of [...rim.filter((_, i) => i % 4 === 0), ...far.filter((_, i) => i % 3 === 0)]) { const q = s * span(1.3, 1.9); if (outside(x, z) > q * .5) mist.push([x, y - s * .1, z, q]); }
  for (const [y, q, n, w] of [[15, 31, 7, 15], [31, 25, 6, 13]]) for (let i = 0; i < n; i++) { const a = i / n * TAU + y; mist.push([PEAK.x + Math.cos(a) * q, LANDS.peak.y + y + span(-1.5, 1.5), PEAK.z + Math.sin(a) * q, w * span(.8, 1.2)]); } // 山腰的云带
  for (const h of HILLS) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; mist.push([h.x + Math.cos(a) * h.r * .9, h.y + h.h * .38 + span(-4, 4), h.z + Math.sin(a) * h.r * .9, h.r * span(.5, .75)]); }
  for (const [x, y, z, w] of [[-150, 14, -60, 60], [-150, 4, 30, 50], [140, 12, -40, 56], [150, 4, 50, 46], [-40, 26, -250, 60], [70, 30, -330, 70], [-120, 34, -230, 60]]) mist.push([x, y, z, w]);
  root.add(sprites('mist', mist, mat.make)); await fin.rest();

  // 山。远近高低都是石柱并起来的（crag）；柱顶接树、接流水
  const { roam, peak, stupa: high } = LANDS, stone = { refine: 0, shade: .72, crease: 34, voxels: 2.5e5 }, woods = [], kiosks = [];
  const massif = (name, seed, spec, x, y, z) => { seedAt(seed); const m = new Mould(), tops = crag(m, spec); add(name, m.done({ ...stone, ground: 0 }), mat.rock, x, y, z); return tops.map((t) => ({ ...t, x: t.x + x, y: t.y + y, z: t.z + z })); };
  seedAt(3); const n = lowPower ? 11 : 17, watch = massif('peak', 17, { y: -2, cols: ranges(PEAK.r * .98, PEAK.height / 1.03 + 1.9, n, [LAPIS, TEAL, LAPIS, SHELL, TEAL, LAPIS, GOLD, TEAL, SILVER, LAPIS, RUBY, TEAL, DIAMOND]), sides: lowPower ? 11 : 15, rows: lowPower ? 10 : 15 }, PEAK.x, peak.y, PEAK.z);
  await fin.rest();
  for (const [i, h] of HILLS.entries()) { seedAt(40 + i); const tops = massif('hill-' + h.key, 50 + i, { y: -30, cols: ranges(h.r, h.h + 30, lowPower ? 9 : 14, [LAPIS, TEAL, LAPIS, SILVER, TEAL, LAPIS, GOLD, TEAL]), sides: lowPower ? 9 : 12, rows: lowPower ? 9 : 12, foot: .5 }, h.x, h.y, h.z); woods.push(...tops.map((t) => ({ ...t, hill: h.key }))); await fin.rest(); }
  // 七宝峰一份几何，每座自己的颜色；四大山（卷三十六：清净、无垢、大清净、内像，高万由旬）在最远处，压成一百四十米
  { seedAt(5); const m = new Mould(), white = [0xffffff, 0xd8dde0, 0xffffff, 0xe8e0d0]; crag(m, { y: -.35, cols: ranges(1, 1.35, lowPower ? 7 : 8, white), sides: lowPower ? 8 : 11, rows: 11, foot: .4 }); await fin.rest(); many('peaks', m.done({ ...stone, ground: null }), mat.rock, PEAKS.map(([x, z, r, h, a]) => [x, elevation(x, z) - 4, z, a, r, h, r]), [TEAL, LAPIS, 0xc9a45c, LAPIS, TEAL, 0x9a5a52]); await fin.rest(); }
  { seedAt(90); const m = new Mould(); crag(m, { y: -.4, cols: ranges(1, 1.42, lowPower ? 6 : 9, [SHELL, SILVER, DIAMOND, SILVER]), sides: lowPower ? 8 : 10, rows: 9, foot: .2 }); await fin.rest(); many('great-mountains', m.done({ ...stone, ground: null }), mat.rock, [[-330, -30, -330, 0, 120, 170, 120], [300, -30, -390, 2, 130, 176, 130], [-400, -40, 60, 4, 125, 180, 125], [390, -40, 40, 1, 120, 172, 120], ...(lowPower ? [] : [[-166, -26, -78, 1.2, 56, 118, 56], [-172, -30, 26, 3, 44, 84, 44], [150, -26, -40, 5, 50, 108, 50], [160, -30, 52, .6, 38, 74, 38]]), [60, -30, -400, 2.6, 74, 120, 74]], [0x9fc0cc, 0x86a9c4, 0xb8c6c0, 0x93b4b8, 0x4f93ad, 0x5aa394, 0x4a86b0, 0x62a89a, 0x93b4b8]); await fin.rest(); }
  // 主峰两边、后面的群峰（卷三十六「多有千異山」）：和四大山同一份几何，近的浓、远的淡，走不到
  // 山腰的栏道和楼阁（设计）
  { const m = root.getObjectByName('peak'), g = gallery(m, lowPower); await fin.rest(); add('gallery', g.geometry, mat.gem, PEAK.x, peak.y, PEAK.z); await fin.rest();
    kiosks.push(...g.homes.map(([x, y, z, a, k]) => [PEAK.x + x, peak.y + y, PEAK.z + z, a, k])); }
  await fin.rest(); add('horn', horn(), mat.gem, HORN.x, peak.y, HORN.z); await fin.rest();
  await fin.rest(); add('falls', falls(watch.filter((t) => t.h > 9 && t.h < 34 && t.d > PEAK.r * .42).slice(0, 6).map((t) => { return { x: t.x - PEAK.x, z: t.z - PEAK.z, b: t.body, y: t.y - peak.y - .6, w: span(2.6, 4), a: t.a }; })), mat.fall, PEAK.x, peak.y, PEAK.z).renderOrder = 3;
  root.add(birds(lowPower ? 10 : 18, mat.make));

  // 池：云处游行地四处、常影林五处、爱见池
  const all = [...PONDS, { key: 'pool', x: POOL.x, z: POOL.z, rx: POOL.r, rz: POOL.r }], rimOf = (p) => (p.key === 'pool' ? [SHELL, SHELL, SHELL, TEAL] : p.key === 'pondRoam0' ? [SILVER, SILVER, SILVER, LAPIS] : p.key.startsWith('pondShade') ? [LAPIS, LAPIS, LAPIS, GOLD] : [GOLD, GOLD, GOLD, RUBY]);
  await fin.rest(); add('curbs', curbs(all.map((p) => ({ ...p, y: elevation(p.x, p.z), colors: rimOf(p) }))), mat.gem);
  await fin.rest(); many('waters', new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), mat.water, all.map((p) => [p.x, elevation(p.x, p.z) - .45, p.z, 0, p.rx - .4, 1, p.rz - .4]));
  seedAt(31); const flowers = [], pads = [], put = (x, y, z, s) => { flowers.push([x, y - .4, z, rnd() * TAU, s]); for (let k = 0; k < 2; k++) { const a = rnd() * TAU; pads.push([x + Math.cos(a) * s * .7, y - .5 + k * .02, z + Math.sin(a) * s * .7, rnd() * TAU, s * span(.8, 1.2), 1, s]); } };
  for (const p of PONDS) { const c = Math.round(p.rx * (lowPower ? .8 : 1.3)); for (let i = 0; i < c; i++) { const a = i * 2.4, q = Math.sqrt((i + .5) / c) * (p.rx < 8 ? .66 : .78), big = p.rx < 8 ? .6 : 1; put(p.x + Math.cos(a) * p.rx * q, elevation(p.x, p.z), p.z + Math.sin(a) * p.rz * q, span(1.5, 3) * big); } }
  for (let i = 0; i < (lowPower ? 22 : 34); i++) { const a = i / (lowPower ? 22 : 34) * TAU + span(-.06, .06), q = span(29, 38), x = POOL.x + Math.cos(a) * q, z = POOL.z + Math.sin(a) * q; if (Math.hypot(x - HORN.x, z - HORN.z) > HORN.r + 2.6) put(x, peak.y, z, span(1.6, 3.2)); }
  await fin.rest(); many('lotus', lotus(), mat.gem, flowers, LOTUS_FAR.yama); await fin.rest(); many('pads', pad(), mat.gem, pads); await fin.rest();

  // 四种宝树，大小差三倍多。根枝一色、叶另一色（「金樹銀葉，銀樹毘琉璃葉，珊瑚樹白銀為葉，雜寶樹雜寶為葉」）
  const kinds = { play: [[0xd9a441, 0xb9d2cf], [0xb9c4cc, 0x5b97bd], [0xa85a48, 0xe0dcc0], [0xd9a441, 0x4a9f7c], [0xa9713d, 0xd9a83e]], pool: [[0xb9c4cc, 0x46a08a], [0xd9a441, 0x86b98a], [0xd8cdb8, 0x3f93a4]], shade: [[0x7fa9cc, 0x5b9fcb], [0x6f9cc4, 0x4fb0b4], [0x8fb2cc, 0x7ab6d4]], clear: [[0xc3ced4, 0xcfdedb], [0xb9c6cf, 0xb7d3d6], [0xd6cdb6, 0xe2d6b4]], blue: [[0x1f5ca8, 0xb9c4c0], [0x1b6f8c, 0xd9b04a], [0x1f5ca8, 0x3f86b0]] };
  const size = (r) => (r > 1.5 ? 'great' : r > 1.2 ? 'tier' : r > .8 ? 'weep' : 'bloom'), forest = Object.fromEntries(Object.keys(KINDS).map((k) => [k, []]));
  seedAt(58); for (const [k, list] of Object.entries(GROVES)) list.forEach(([x, z, r], i) => forest[size(r)].push([x, elevation(x, z), z, kinds[k][i % kinds[k].length], span(.92, 1)]));
  const around = (l, c, k, key, skip) => { for (let i = 0; i < c; i++) { const a = (i + span(.15, .85)) / c * TAU, x = l.x + Math.cos(a) * (l.rx + k), z = l.z + Math.sin(a) * (l.rz + k); if (outside(x, z) > 1.8 && !skip(x, z)) forest[['tier', 'great', 'weep', 'tier', 'bloom'][i % 5]].push([x, elevation(x, z) - 1, z, kinds[key][i % kinds[key].length], span(.85, 1.1)]); } }; // 云边外的
  around(roam, 26, 4, 'play', (x, z) => z > 166 || Math.abs(x - pathX(z)) < 24 || PEAKS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 5)); around(peak, 20, 4, 'pool', (x, z) => x > -24 && z > 20 || Math.abs(x - pathX(z)) < 20 && z < 0); around(high, 15, 4, 'shade', (x, z) => x > 8 || z > -118); around(high, 15, 4, 'clear', (x, z) => x < 40 || z > -118);
  const lod = lowPower ? 1 : 2, reach = lowPower ? 18 : 40;
  for (const [k, list] of Object.entries(forest)) { const near = gemTree(k, lod), rough = gemTree(k, 0), rows = list.map(([x, y, z, , s]) => [x, y, z, rnd() * TAU, s]), bark = list.map((t) => t[3][0]), leaf = list.map((t) => t[3][1]);
    swaps.near(many('tree-trunk-' + k, near.wood, mat.bark, rows, bark), reach); swaps.far(many('tree-trunk-far-' + k, rough.wood, mat.bark, rows, bark), reach); swaps.near(many('tree-crown-' + k, near.crown, mat.leaf, rows, leaf), reach); swaps.far(many('tree-crown-far-' + k, rough.crown, mat.leaf, rows, leaf), reach); await fin.rest(); }
  // 二妙山上的四树林（「於彼山中有四樹林」），膩青影林里的殿舍放青光（「色如青雲」）；别的山头上几座楼阁
  seedAt(77); const wood = [], woodTint = [], homes = [];
  for (const t of woods) { const blue = t.hill === 'west'; if (blue && t.h < 95 && homes.length < 3 && t.r > 3) { homes.push([t.x, t.y - 1, t.z, Math.atan2(STUPA.x - t.x, STUPA.z - t.z), Math.min(1.1, t.r / 6.4)]); continue; } if (!blue && kiosks.length < (lowPower ? 6 : 9) && t.h < 85 && t.r > 3) { kiosks.push([t.x, t.y - .6, t.z, 0, 1.5]); continue; }
    for (let i = 0; i < (lowPower ? +(woods.indexOf(t) % 9 > 0) : 2); i++) { const a = rnd() * TAU, d = i * t.r * .8, set = blue ? kinds.blue : kinds.play; wood.push([t.x + Math.cos(a) * d, t.y - 1.4 - i * 1.5, t.z + Math.sin(a) * d, rnd() * TAU, span(.55, .85)]); woodTint.push(set[wood.length % set.length][1]); } }
  { const w = gemTree('tier', 0); w.wood.dispose(); await fin.rest(); many('wood', w.crown, mat.leaf, wood, woodTint); } many('shrines', shrine(), mat.gem, homes); await fin.rest(); many('kiosks', kiosk(), mat.gem, kiosks); await fin.rest();

  // 主线上每二三十米一处：宝门、宝幢、莲花座上的宝珠；云路两边的七宝栏楯
  const on = (list, turn = 0) => list.map(([x, z]) => [x, elevation(x, z), z, turn]);
  await fin.rest(); many('gates', gate(lowPower), mat.gem, on(GATES)); await fin.rest(); many('gate-nets', gateNet(), mat.leaf, on(GATES)); await fin.rest();
  await fin.rest(); many('masts', mast(lowPower), mat.gem, on(MASTS)); await fin.rest(); many('mast-cloth', mastCloth(), mat.leaf, on(MASTS), [0xb5483f, 0xb5483f, 0x2f68a8, 0x2f68a8, 0x1f8073, 0x1f8073]); await fin.rest(); many('stands', stand(), mat.gem, on(STANDS)); await fin.rest();
  { const rows = []; for (const [x0, z0, x1, z1] of ROADS) { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / RAIL); for (let i = 0; i < n; i++) { const pair = [-1, 1].map((s) => { const o = s * (ROAD_HALF + .5), P = (t) => { const x = x0 + (x1 - x0) * t + o, z = z0 + (z1 - z0) * t; return [x, elevation(x, z), z]; }, a = P(i / n), b = P((i + 1) / n); return outside(a[0], a[2]) > .25 && outside(b[0], b[2]) > .25 && [a, b]; }); if (pair[0] && pair[1]) rows.push(...pair); } }
    const m = many('rails', rail(), mat.gem, rows.map(() => [0, 0, 0])), q = new T.Matrix4(); rows.forEach(([a, b], i) => { const l = b.map((v, k) => (v - a[k]) / RAIL), h = Math.hypot(l[0], l[2]); q.set(l[0], 0, -l[2] / h, (a[0] + b[0]) / 2, l[1], 1, 0, (a[1] + b[1]) / 2, l[2], 0, l[0] / h, (a[2] + b[2]) / 2, 0, 0, 0, 1); m.setMatrixAt(i, q); }); m.computeBoundingSphere(); } // 顺着坡斜上去，柱子仍是直的
  // 花丛：主线两边、池边，不过膝
  seedAt(63); const beds = [], bed = (x, z, s = 1) => { if (outside(x, z) < -.8 && Math.abs(elevation(x, z - .5) - elevation(x, z + .5)) < .08) beds.push([x, elevation(x, z), z, rnd() * TAU, s * span(.85, 1.1), span(.8, 1.05), s * span(.85, 1.1)]); };
  for (let z = 176; z > -206; z -= lowPower ? 3.4 : 1.25) if (Math.hypot(pathX(z) - STUPA.x, z - STUPA.z) > 17 && Math.abs(z - PATH.cross.z) > 4) for (const s of [-1, 1]) if (Math.sin(z * .35) > -.2) bed(pathX(z) + s * (4.4 + span(0, .5)), z);
  for (const p of PONDS) { const c = Math.round(p.rx * (lowPower ? 1.2 : 2.4)); for (let i = 0; i < c; i++) if (i % 6 < 4) { const a = i / c * TAU; bed(p.x + Math.cos(a) * (p.rx + 1.1), p.z + Math.sin(a) * (p.rz + 1.1), .9); } }
  await fin.rest(); many('flowers', flowerBed(), mat.leaf, beds, [0x6fb98a, 0x82c48a, 0x5fae9c]);

  // 迦那迦牟尼佛塔、真珠网、五道的画面
  await fin.rest(); add('stupa', tinge(T, stupa(), [1.27, 1.08, .77]), mat.gem, STUPA.x, high.y, STUPA.z); await fin.rest();
  const pearl = new Mould().lathe(0, 0, 0, [[.001, -1], [1, 0, PEARL, 1.02], [.001, 1, PEARL, 1.05]], 4, .5).done();
  await fin.rest(); many('pearls', pearl, mat.gem, pearls(lowPower).map(([x, y, z, s]) => [STUPA.x + x, high.y + y, STUPA.z + z, 0, s]));
  await fin.rest(); add('mural', muralWall(), mat.mural(paintDestinies(T, lowPower)));
  root.add(sprites('halo', [[STUPA.x, high.y + 11, STUPA.z, 25], [STUPA.x, high.y + STUPA.height - .6, STUPA.z, 4.5], [HORN.x, peak.y + HORN.height - 2, HORN.z, 13], [PEAK.x, peak.y + 32, PEAK.z, 52], ...homes.map((h) => [h[0], h[1] + 7, h[2], 17]), ...STANDS.map(([x, z]) => [x, elevation(x, z) + 3.1, z, 3.4]), ...GATES.map(([x, z]) => [x, elevation(x, z) + 15.2, z, 4.5]), ...kiosks.map((k) => [k[0], k[1] + 5 * k[4], k[2], 9 * k[4]])], mat.make, true));
  root.add(petals(lowPower ? 90 : 220, mat.make));
  root.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true);
  const heroes = createHeroes({ root, lowPower, signal, bring, after }); // 走近时佛塔换上高精度的（#783）
  heroes.add(whole({ key: 'stupa', file: 'stupa-hero.js', at: { x: STUPA.x, y: high.y, z: STUPA.z }, reach: [12, 22, 12], near: 27, far: 32, fade: 900, tiers: { hero: { slots: 1, faces: 60000 }, mid: { slots: 1, faces: 22500 } }, was: () => root.children.filter((o) => ['stupa', 'pearls'].includes(o.name)) }));
  heroes.soon(async () => (await import('./native-hero.js')).horn({ at: { x: HORN.x, y: peak.y, z: HORN.z }, was: () => root.children.filter((o) => o.name === 'horn') })); // 角峰：七宝的节、七重枸栏
  heroes.soon(() => lotusBeds({ place: 'yama', slots: { mid: 6 }, air: AIR, low: lowPower, own: { peek, clock }, was: () => root.children.filter((o) => ['lotus', 'pads'].includes(o.name)), // 池里的四色莲花，荷叶一起换
    list: flowers.map(([x, y, z, turn, s], i) => { const [kind, tone] = LOTUS.yama.kinds[i % 5]; return { kind, tone, x, y, z, turn, size: s * LOTUS.yama.r }; }),
    keep: (x, z) => { const r = Math.hypot(x - POOL.x, z - POOL.z); return PONDS.some((p) => Math.hypot((x - p.x) / (p.rx - 1.2), (z - p.z) / (p.rz - 1.2)) < 1) || r > 28 && r < POOL.r - 1.2 && Math.hypot(x - HORN.x, z - HORN.z) > HORN.r + 2.6; } }));

  return {
    root, heroes,
    update(tms, focus, camera) { clock.value = tms / 1000 % 36000; if (focus) { peek.value.set(focus.x, focus.y, focus.z, 1); swaps.update(focus); } else peek.value.w = 0; heroes.update(tms, focus, camera); },
    dispose() {
      reflection.dispose(); heroes.dispose();
      const done = new Set(), free = (o) => { if (o && !done.has(o)) { done.add(o); o.dispose(); } };
      root.traverse((o) => { free(o.geometry); if (o.isInstancedMesh) free(o); if (o.material) { free(o.material); for (const u of Object.values(o.material.uniforms || {})) if (u.value?.isTexture) free(u.value); } });
      scene.remove(root); delete scene.userData.ground; Object.assign(scene, look);
    },
  };
}
