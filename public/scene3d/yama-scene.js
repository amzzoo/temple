// 静山寺 · 夜摩天的画面（#706，#710 照 docs/sutra/scale.md 放大重做）。三片云：云处游行地、一切观察山峰、山树具足地。
// 位置和尺寸只从 shared/yama.js 读；经文依据、哪些是设计见 docs/sutra/places/yama.md。人物、镜头、点地面由 realm.js 做。
// 分工：yama-forms 拼形、yama-light 天光和材质、yama-mural 塔里的壁画、near-far 远近粗细。
import * as T from '../vendor/three.module.min.js';
import { elevation, LANDS, PONDS, GROVES, PEAK, POOL, HORN, STUPA } from '../shared/yama.js';
import { createFinish } from './finish.js';
import { createSwaps } from './near-far.js';
import { paintDestinies } from './yama-mural.js';
import { Mould, useFinish, SEVEN, HILLS, TAU, seedAt, rnd, span, crag, ranges, tree, lotus, pad, flower, curbs, shrine, horn, stupa, pearls, falls, cumulus, outside, land, cloudRows, muralWall } from './yama-forms.js';
import { materials, noiseTexture, dome, sprites, petals, birds } from './yama-light.js';

const [GOLD, SILVER, LAPIS, TEAL, SHELL, RUBY, DIAMOND] = SEVEN, tone = new T.Color();
// 云处游行地两边的七宝峰（卷三十七「多有百千種種山峰，其峰高峻，種種七寶」），中间是山谷。[x, z, 半径, 高, 转角]
export const PEAKS = [[-104, 100, 22, 40, 0], [-108, 158, 24, 46, 2.1], [-62, 74, 15, 30, 4], [104, 104, 23, 44, 1.2], [112, 158, 25, 48, 3.3], [58, 70, 14, 27, 5]];
// 山大、看得远：realm.js 的镜头只画到 330 米，画之前在这里放宽
export const VIEW = { near: .12, far: 1100, fov: 60 };

export async function buildScene({ scene, renderer, lowPower, signal }) {
  signal?.throwIfAborted(); seedAt(11); const fin = createFinish({ renderer, lowPower, signal }); useFinish(fin);
  const peek = { value: new T.Vector4() }, clock = { value: 0 }, grain = { value: noiseTexture() }, mat = materials({ peek, clock, grain, finTex: { value: fin.texture } }, lowPower), root = new T.Group(), swaps = createSwaps(); root.name = 'yama';
  const look = { background: scene.background, fog: scene.fog, onBeforeRender: scene.onBeforeRender }; scene.background = null; scene.fog = null; scene.add(root); scene.userData.ground = { elevation };
  scene.onBeforeRender = (_r, _s, camera) => { if (camera.isPerspectiveCamera && camera.far !== VIEW.far) { Object.assign(camera, VIEW); camera.updateProjectionMatrix(); } };
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; }
  const soft = new T.DirectionalLight(0xfff0d2, 2); soft.position.set(-.52, .62, .587); root.add(new T.HemisphereLight(0xe6eef2, 0xc09a5c, 1.5), soft); // 只照访客

  const add = (name, geometry, material, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geometry, material); m.name = name; m.position.set(x, y, z); root.add(m); return m; };
  const pose = new T.Object3D();
  const many = (name, geometry, material, rows, tint) => { // rows: [x, y, z, 转角, sx, sy, sz]
    const m = new T.InstancedMesh(geometry, material, rows.length); m.name = name;
    rows.forEach(([x, y, z, ry = 0, sx = 1, sy = sx, sz = sx], i) => { pose.position.set(x, y, z); pose.rotation.set(0, ry, 0); pose.scale.set(sx, sy, sz); pose.updateMatrix(); m.setMatrixAt(i, pose.matrix); if (tint) m.setColorAt(i, tone.setHex(tint[i % tint.length])); });
    m.computeBoundingSphere(); root.add(m); return m;
  };

  // 天、云、地
  root.add(dome(mat.make)); add('ground', land(lowPower ? 3 : 2.7), mat.ground); await fin.rest();
  const { rim, under, far } = cloudRows(lowPower), puff = lowPower ? 2 : 3;
  for (const [name, rows, detail] of [['cloud-rim', rim, puff], ['cloud-under', under, 2], ['cloud-far', far, 2]]) { for (const k of [0, 1]) { seedAt(rows.length * 7 + k); many(`${name}-${k}`, cumulus(detail), mat.cloud, rows.filter((_, i) => i % 2 === k)); } await fin.rest(); }
  seedAt(9); const mist = [];
  for (const [x, y, z, , s] of [...rim.filter((_, i) => i % 4 === 0), ...far.filter((_, i) => i % 3 === 0)]) { const q = s * span(1.3, 1.9); if (outside(x, z) > q * .5) mist.push([x, y - s * .1, z, q]); }
  root.add(sprites('mist', mist, mat.make)); await fin.rest();

  // 山。远近高低都是石柱并起来的（crag）；柱顶接树、接流水
  const { roam, peak, stupa: high } = LANDS, stone = { refine: 0, shade: .72, crease: 34, voxels: 2.5e5 }, woods = [];
  const massif = (name, seed, spec, x, y, z) => { seedAt(seed); const m = new Mould(), tops = crag(m, spec); add(name, m.done({ ...stone, ground: 0 }), mat.rock, x, y, z); return tops.map((t) => ({ ...t, x: t.x + x, y: t.y + y, z: t.z + z })); };
  seedAt(3); const n = lowPower ? 11 : 17, watch = massif('peak', 17, { y: -2, cols: ranges(PEAK.r * .98, PEAK.height / 1.03 + 1.9, n, [LAPIS, TEAL, LAPIS, SHELL, TEAL, LAPIS, GOLD, TEAL, SILVER, LAPIS, RUBY, TEAL, DIAMOND]), sides: lowPower ? 11 : 15, rows: lowPower ? 10 : 15 }, PEAK.x, peak.y, PEAK.z);
  await fin.rest();
  for (const [i, h] of HILLS.entries()) { seedAt(40 + i); const tops = massif('hill-' + h.key, 50 + i, { y: -30, cols: ranges(h.r, h.h + 30, lowPower ? 9 : 14, [LAPIS, TEAL, LAPIS, SILVER, TEAL, LAPIS, GOLD, TEAL]), sides: lowPower ? 9 : 12, rows: lowPower ? 9 : 12, foot: .5 }, h.x, h.y, h.z); woods.push(...tops.map((t) => ({ ...t, hill: h.key }))); await fin.rest(); }
  // 七宝峰一份几何，每座自己的颜色；四大山（卷三十六：清净、无垢、大清净、内像，高万由旬）在最远处，压成一百四十米
  { seedAt(5); const m = new Mould(), white = [0xffffff, 0xd8dde0, 0xffffff, 0xe8e0d0]; crag(m, { y: -.35, cols: ranges(1, 1.35, lowPower ? 7 : 9, white), sides: lowPower ? 8 : 11, rows: 11, foot: .4 }); many('peaks', m.done({ ...stone, ground: null }), mat.rock, PEAKS.map(([x, z, r, h, a]) => [x, elevation(x, z) - 4, z, a, r, h, r]), [TEAL, LAPIS, 0xc9a45c, LAPIS, TEAL, 0x9a5a52]); await fin.rest(); }
  { seedAt(90); const m = new Mould(); crag(m, { y: -.4, cols: ranges(1, 1.42, lowPower ? 9 : 13, [SHELL, SILVER, DIAMOND, SILVER]), sides: 11, rows: 11, foot: .2 }); many('great-mountains', m.done({ ...stone, ground: null }), mat.rock, [[-330, -30, -330, 0, 120, 170, 120], [300, -30, -390, 2, 130, 176, 130], [-400, -40, 60, 4, 125, 180, 125], [390, -40, 40, 1, 120, 172, 120]], [0x9fc0cc, 0x86a9c4, 0xb8c6c0, 0x93b4b8]); await fin.rest(); }
  add('horn', horn(), mat.gem, HORN.x, peak.y, HORN.z); await fin.rest();
  add('falls', falls(watch.filter((t) => t.h > 9 && t.h < 34 && t.d > PEAK.r * .42).slice(0, 6).map((t) => { const e = t.body * .82; return { x: t.x - PEAK.x + Math.cos(t.a) * e, z: t.z - PEAK.z + Math.sin(t.a) * e, y: t.y - peak.y - .6, w: span(2.6, 4), a: t.a }; })), mat.fall, PEAK.x, peak.y, PEAK.z).renderOrder = 3;
  root.add(birds(lowPower ? 10 : 18, mat.make));

  // 池：云处游行地四处、常影林五处、爱见池
  const all = [...PONDS, { key: 'pool', x: POOL.x, z: POOL.z, rx: POOL.r, rz: POOL.r }], rimOf = (p) => (p.key === 'pool' ? [SHELL, SHELL, SHELL, TEAL] : p.key === 'pondRoam0' ? [SILVER, SILVER, SILVER, LAPIS] : p.key.startsWith('pondShade') ? [LAPIS, LAPIS, LAPIS, GOLD] : [GOLD, GOLD, GOLD, RUBY]);
  add('curbs', curbs(all.map((p) => ({ ...p, y: elevation(p.x, p.z), colors: rimOf(p) }))), mat.gem);
  many('waters', new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), mat.water, all.map((p) => [p.x, elevation(p.x, p.z) - .45, p.z, 0, p.rx - .4, 1, p.rz - .4]));
  seedAt(31); const flowers = [], pads = [], put = (x, y, z, s) => { flowers.push([x, y - .4, z, rnd() * TAU, s]); for (let k = 0; k < 2; k++) { const a = rnd() * TAU; pads.push([x + Math.cos(a) * s * .7, y - .5 + k * .02, z + Math.sin(a) * s * .7, rnd() * TAU, s * span(.8, 1.2), 1, s]); } };
  for (const p of PONDS) { const c = Math.round(p.rx * (lowPower ? .8 : 1.3)); for (let i = 0; i < c; i++) { const a = i * 2.4, q = Math.sqrt((i + .5) / c) * (p.rx < 8 ? .66 : .78), big = p.rx < 8 ? .6 : 1; put(p.x + Math.cos(a) * p.rx * q, elevation(p.x, p.z), p.z + Math.sin(a) * p.rz * q, span(1.5, 3) * big); } }
  for (let i = 0; i < (lowPower ? 22 : 34); i++) { const a = i / (lowPower ? 22 : 34) * TAU + span(-.06, .06), q = span(29, 38), x = POOL.x + Math.cos(a) * q, z = POOL.z + Math.sin(a) * q; if (Math.hypot(x - HORN.x, z - HORN.z) > HORN.r + 2.6) put(x, peak.y, z, span(1.6, 3.2)); }
  many('lotus', lotus(), mat.gem, flowers, [0xf0a8a4, 0xfff0dc, 0xe8b850, 0x7f9fd8, 0xd87a80]); many('pads', pad(), mat.gem, pads); await fin.rest();

  // 树。路边、林里的照共享地图；其余在云边外。根枝一色、叶另一色（「金樹銀葉，銀樹毘琉璃葉，珊瑚樹白銀為葉，雜寶樹雜寶為葉」）
  const kinds = { play: [[GOLD, 0xc9d6dc], [SILVER, 0x2a66a8], [0xb5503f, 0xd8dedc], [GOLD, 0x2b8a6c], [0x9a6a3a, 0xd79a3c]], shade: [[0x1a4688, 0x1f5a9c], [0x173c78, 0x1b6f8c]], clear: [[0xa9b6c2, 0xc3ccc8], [0x9fb0c0, 0xb4c8cc]], peak: [[SILVER, 0x2f8f7a], [GOLD, 0x7fb08c], [SHELL, 0x357f96]], blue: [[0x1f5ca8, 0xb9c4c0], [0x1b6f8c, 0xd9b04a], [0x1f5ca8, 0x2f7fb0]] };
  seedAt(58); const spots = []; for (const [k, list] of Object.entries(GROVES)) for (const [x, z] of list) spots.push([x, elevation(x, z), z, k, span(.9, 1.12)]);
  const around = (l, c, k, key, skip) => { for (let i = 0; i < c; i++) { const a = (i + span(.15, .85)) / c * TAU, x = l.x + Math.cos(a) * (l.rx + k), z = l.z + Math.sin(a) * (l.rz + k); if (outside(x, z) > 1.8 && !skip(x, z)) spots.push([x, elevation(x, z) - 1, z, key, span(.8, 1.15)]); } };
  around(roam, 26, 3, 'play', (x, z) => z > 168 || PEAKS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 5)); around(peak, 20, 3, 'peak', (x, z) => x > -20 && z > 30); around(high, 15, 3, 'shade', (x, z) => x > 12 || z > -118); around(high, 15, 3, 'clear', (x, z) => x < 40 || z > -118);
  const row = ([x, y, z, , s]) => [x, y, z, rnd() * TAU, s], bark = spots.map(([, , , k], i) => kinds[k][i % kinds[k].length][0]), leaf = spots.map(([, , , k], i) => kinds[k][i % kinds[k].length][1]), rows = spots.map(row);
  seedAt(21); const near = tree({ fine: lowPower ? 1 : 2, hubs: lowPower ? 8 : 10, weep: lowPower ? 14 : 30 }), rough = tree({ fine: 1, hubs: 4, wide: 1.3 }), tuft = tree({ fine: 1, hubs: 2, wide: 1.5 }), reach = lowPower ? 26 : 46;
  many('tree-trunk', near.trunk, mat.gem, rows, bark); swaps.near(many('tree-crown', near.crown, mat.leaf, rows, leaf), reach); swaps.far(many('tree-crown-far', rough.crown, mat.leaf, rows, leaf), reach);
  // 云处游行地的树上有宝铃（「樹種種枝，具足寶鈴」）：只挂在这一处
  const bells = [], ring = new Mould().lathe(0, 0, 0, [[.36, 0], [.26, .34, GOLD, 1.02], [.14, .64, GOLD], [.001, .8, GOLD]], 6, 1).done(); seedAt(33);
  spots.forEach(([x, y, z, k, s]) => { if (k === 'play') for (let i = 0; i < (lowPower ? 5 : 8); i++) { const a = i / 8 * TAU + rnd(), d = span(5, 9.4) * s; bells.push([x + Math.cos(a) * d, y + span(6.6, 9) * s, z + Math.sin(a) * d, 0, span(.8, 1.2)]); } }); many('bells', ring, mat.gem, bells);
  // 二妙山上的四树林（「於彼山中有四樹林」），膩青影林里的殿舍放青光（「色如青雲」）
  seedAt(77); const wood = [], woodTint = [], homes = [];
  for (const t of woods) { const blue = t.hill === 'west'; if (t.hill !== 'gana' && t.h < 95 && homes.filter((h) => h[5] === t.hill).length < 3 && blue && t.r > 3) { homes.push([t.x, t.y - 1, t.z, Math.atan2(STUPA.x - t.x, STUPA.z - t.z), Math.min(1.1, t.r / 6.4), t.hill]); continue; } for (let i = 0; i < (lowPower ? 1 : 2); i++) { const a = rnd() * TAU, d = i * t.r * .8, set = blue ? kinds.blue : kinds.play; wood.push([t.x + Math.cos(a) * d, t.y - 1.4 - i * 1.5, t.z + Math.sin(a) * d, rnd() * TAU, span(.4, .62)]); woodTint.push(set[wood.length % set.length][1]); } }
  many('wood', tuft.crown, mat.leaf, wood, woodTint); many('shrines', shrine(), mat.gem, homes.map((h) => h.slice(0, 5))); await fin.rest();
  seedAt(63); const blossom = []; // 路边的小花，不过膝
  for (const l of Object.values(LANDS)) for (let i = 0; i < (lowPower ? 30 : 50); i++) { const a = rnd() * TAU, q = 1 - .16 * rnd(), x = l.x + Math.cos(a) * l.rx * q, z = l.z + Math.sin(a) * l.rz * q; if (outside(x, z) < -.3) blossom.push([x, elevation(x, z), z, rnd() * TAU, span(.9, 1.6)]); }
  many('flowers', flower(), mat.gem, blossom, [0xfff4e0, 0xe59a90, 0xe8b850, 0x8a9fd8, 0xd0685c]);

  // 迦那迦牟尼佛塔、真珠网、五道的画面
  add('stupa', stupa(), mat.gem, STUPA.x, high.y, STUPA.z); await fin.rest();
  const pearl = new Mould().lathe(0, 0, 0, lowPower ? [[.001, -1], [1, 0, 0xf6ead8, 1.02], [.001, 1, 0xffffff, 1.05]] : [[.001, -1], [.86, -.5, 0xd8ccc0], [.86, .5, 0xf6ead8, 1.03], [.001, 1, 0xffffff, 1.06]], 4, .5).done();
  many('pearls', pearl, mat.gem, pearls(lowPower).map(([x, y, z, s]) => [STUPA.x + x, high.y + y, STUPA.z + z, 0, s]));
  add('mural', muralWall(), mat.mural(paintDestinies(T, lowPower)));
  root.add(sprites('halo', [[STUPA.x, high.y + 11, STUPA.z, 25], [STUPA.x, high.y + STUPA.height - .6, STUPA.z, 4.5], [HORN.x, peak.y + HORN.height - 2, HORN.z, 13], ...homes.map((h) => [h[0], h[1] + 7, h[2], 17])], mat.make, true));
  root.add(petals(lowPower ? 90 : 220, mat.make));
  root.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true);

  return {
    root,
    update(tms, focus) { clock.value = tms / 1000 % 36000; if (focus) { peek.value.set(focus.x, focus.y, focus.z, 1); swaps.update(focus); } else peek.value.w = 0; },
    dispose() {
      const done = new Set(), free = (o) => { if (o && !done.has(o)) { done.add(o); o.dispose(); } };
      root.traverse((o) => { free(o.geometry); if (o.isInstancedMesh) free(o); if (o.material) { free(o.material); for (const u of Object.values(o.material.uniforms || {})) if (u.value?.isTexture) free(u.value); } });
      rough.trunk.dispose(); tuft.trunk.dispose(); scene.remove(root); delete scene.userData.ground; Object.assign(scene, look);
    },
  };
}
