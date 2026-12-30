// 静山寺 · 夜摩天的画面。位置和尺寸只从 shared/yama.js 读；经文依据、哪些是设计见 docs/sutra/places/yama.md。
// 三片云各是经里的一处，不混用：云处游行地（金地、宝铃树、莲池、七宝峰）、一切观察山峰（爱见池、角峰）、山树具足地（迦那迦牟尼佛塔）。
// 全部在程序里拼，没有要下载的模型。没有日月，不画影子，也不用环境贴图：反光直接照天空的算式算，手机也便宜。
// 人物、镜头、点地面由 realm.js 做。能走的地方，膝盖到头顶之间只有共享地图里挡路的东西。
import * as T from '../vendor/three.module.min.js';
import { elevation, LANDS, PONDS, GROVE, PEAK, POOL, HORN, STUPA } from '../shared/yama.js';
import { createFinish } from './finish.js';
import { Mould, useFinish, SEVEN, TAU, seedAt, rnd, span, rgb, mountain, tree, lotus, pad, flower, curb, horn, stupa, pearls, falls, cumulus, outside, land, cloudRows, muralWall } from './yama-forms.js';
import { materials, noiseTexture, dome, sprites, petals, birds } from './yama-light.js';
import { paintDestinies } from './yama-mural.js';

const [GOLD, SILVER, LAPIS, TEAL, SHELL, RUBY, DIAMOND] = SEVEN;
const tone = new T.Color();

// 七宝峰（卷三十七「多有百千種種山峰，其峰高峻，種種七寶」）：分在两边，中间是山谷。[x, z, 半径, 高, 七宝第几]
export const PEAKS = [[-23, 27.5, 4.2, 15, 2], [-32.5, 36, 4.4, 12, 5], [-14.5, 24, 3, 9.5, 3], [22, 26, 4.2, 14, 5], [32.5, 34, 4.6, 16.5, 6], [14.6, 23.5, 2.6, 8, 0], [-33.5, 50, 3.6, 9, 1]];

export async function buildScene({ scene, renderer, lowPower, signal }) {
  signal?.throwIfAborted(); seedAt(11); const fin = createFinish({ renderer, lowPower, signal }); useFinish(fin);
  const peek = { value: new T.Vector4() }, clock = { value: 0 }, grain = { value: noiseTexture() }, mat = materials({ peek, clock, grain, finTex: { value: fin.texture } }, lowPower), root = new T.Group(); root.name = 'yama';
  const look = { background: scene.background, fog: scene.fog }; scene.background = null; scene.fog = null; scene.add(root);
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; }
  const soft = new T.DirectionalLight(0xfff1da, 1.5); soft.position.set(-.44, .74, .51); root.add(new T.HemisphereLight(0xfff3e4, 0xc9b4ee, 1.9), soft); // 只照访客

  const add = (name, geometry, material, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geometry, material); m.name = name; m.position.set(x, y, z); root.add(m); return m; };
  const pose = new T.Object3D();
  const many = (name, geometry, material, rows, tint) => { // rows: [x, y, z, 转角, sx, sy, sz]
    const m = new T.InstancedMesh(geometry, material, rows.length); m.name = name;
    rows.forEach(([x, y, z, ry = 0, sx = 1, sy = sx, sz = sx], i) => { pose.position.set(x, y, z); pose.rotation.set(0, ry, 0); pose.scale.set(sx, sy, sz); pose.updateMatrix(); m.setMatrixAt(i, pose.matrix); if (tint) m.setColorAt(i, tone.setHex(tint[i % tint.length])); });
    m.computeBoundingSphere(); root.add(m); return m;
  };

  await fin.rest();
  // 天、云、地
  root.add(dome(mat.make)); add('ground', land(), mat.ground);
  const { rim, under, far } = cloudRows(lowPower);
  const clouds = (name, rows, detail) => { for (const k of [0, 1]) { seedAt(rows.length * 7 + k); many(`${name}-${k}`, cumulus(detail), mat.cloud, rows.filter((_, i) => i % 2 === k)); } };
  clouds('cloud-rim', rim, lowPower ? 3 : 4); clouds('cloud-under', under, lowPower ? 3 : 4); clouds('cloud-far', far, lowPower ? 3 : 4);
  seedAt(9); const mist = [];
  for (const [x, y, z, , s] of [...rim.filter((_, i) => i % 3 === 0), ...under.filter((_, i) => i % 4 === 0), ...far.filter((_, i) => i % 3 === 0)]) { const q = s * span(1.2, 1.7); if (outside(x, z) > q * .5) mist.push([x, y - s * .1, z, q]); }
  root.add(sprites('mist', mist, mat.make));

  await fin.rest();
  // 云处游行地：七宝峰、莲花池
  const { roam, peak, stupa: high } = LANDS;
  seedAt(5); for (const [k, list] of [['west', PEAKS.filter((p) => p[0] < 0)], ['east', PEAKS.filter((p) => p[0] > 0)]]) { const m = new Mould(); for (const [x, z, r, h, i] of list) mountain(m, { x, y: elevation(x, z) - 3, z, r, h: h + 3, n: 22, bend: .95, colors: [SEVEN[i], SEVEN[i], SEVEN[i], SEVEN[(i + 1) % 7]], fat: .24 }); add('peaks-' + k, m.done({ refine: 0, shade: .6 }), mat.gem); }
  const pool = (name, p, y, colors) => { add(name + '-water', new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(p.rx - .3, 1, p.rz - .3), mat.water, p.x, y - .32, p.z); add(name, curb(p.rx, p.rz, colors), mat.gem, p.x, y, p.z); };
  pool('pondWest', PONDS[0], roam.y, [SILVER, SILVER, SILVER, SILVER, SILVER, LAPIS]); pool('pondEast', PONDS[1], roam.y, [GOLD, GOLD, GOLD, GOLD, GOLD, RUBY]); pool('pool', { ...POOL, rx: POOL.r, rz: POOL.r }, peak.y, [SHELL, SHELL, SHELL, SHELL, SHELL, TEAL]);
  const flowers = [], pads = [], scatter = (n, spot, y) => { for (let i = 0; i < n; i++) { const [x, z] = spot(i), s = span(.8, 1.7); flowers.push([x, y - .26, z, rnd() * TAU, s]); for (let k = 0; k < 2; k++) { const a = rnd() * TAU; pads.push([x + Math.cos(a) * s * .7, y - .33 + k * .01, z + Math.sin(a) * s * .7, rnd() * TAU, s * span(.8, 1.2), 1, s]); } } };
  seedAt(31); for (const [p, n] of [[PONDS[0], 15], [PONDS[1], 9]]) scatter(n, (i) => { const a = i * 2.4, q = Math.sqrt((i + .5) / n) * .74; return [p.x + Math.cos(a) * p.rx * q, p.z + Math.sin(a) * p.rz * q]; }, roam.y);
  scatter(24, (i) => { const a = i / 24 * TAU + span(-.1, .1), q = i % 3 ? span(11, 12) : span(9.4, 10.4), x = POOL.x + Math.cos(a) * q, z = POOL.z + Math.sin(a) * q; return Math.hypot(x - HORN.x, z - HORN.z) < 2.6 ? [POOL.x + Math.cos(a) * 11.8, POOL.z - Math.sin(a) * 11.8] : [x, z]; }, peak.y);
  await fin.rest();
  many('lotus', lotus(), mat.gem, flowers, [0xffa9bd, 0xfff3ea, 0xffd06a, 0x9fb7ff, 0xff7f9a]); many('pads', pad(), mat.gem, pads);

  await fin.rest();
  // 树：能走的地方只种在共享地图挡路的那几处，其余种在云边以外。宝铃是云处游行地写的，只挂在那一处的树上
  seedAt(58); const spots = GROVE.map(([x, z]) => [x, elevation(x, z), z, 'roam']);
  const around = (l, n, k, skip, key) => { for (let i = 0; i < n; i++) { const a = (i + span(.2, .8)) / n * TAU, x = l.x + Math.cos(a) * (l.rx + k), z = l.z + Math.sin(a) * (l.rz + k); if (outside(x, z) > .8 && !skip(x, z)) spots.push([x, elevation(x, z) - .5, z, key]); } };
  around(roam, 24, 2, (x, z) => (Math.abs(x) < 14 && z > 45) || Math.abs(x) < 10 || PEAKS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + .6), 'roam');
  around(peak, 16, 1.9, (x, z) => x > -10 && z > 8, 'peak'); around(high, 20, 1.9, (x, z) => z > high.z + 12, 'high');
  const green = { roam: [0x35b3a2, 0xff9db0, 0x7fd0c4, 0xc9a2f0, 0xff7f8e], peak: [0xf6d9ea, 0x8fd8e4, 0xffffff, 0xbfc6ff], high: [0x3fb58c, 0xff8d7a, 0xffd27a, 0x55c0d6, 0xf4a6c8] }, bark = { roam: [SILVER, GOLD], peak: [SHELL, SILVER], high: [GOLD, RUBY] };
  const rows = [], leafTint = [], barkTint = [];
  spots.forEach(([x, y, z, k], i) => { rows.push([x, y, z, rnd() * TAU, i < GROVE.length ? span(1, 1.12) : span(.95, 1.45)]); leafTint.push(green[k][i % green[k].length]); barkTint.push(bark[k][i % 2]); });
  const plant = (name, on, bells) => { seedAt(21); const t = tree(lowPower ? 26 : 56, lowPower ? 6 : 8, bells), pick = (a) => a.filter((_, i) => (spots[i][3] === 'roam') === on); many(name + '-trunk', t.trunk, mat.gem, pick(rows), pick(barkTint)); many(name + '-crown', t.crown, mat.leaf, pick(rows), pick(leafTint)); };
  plant('bell-tree', true, true); plant('tree', false, false);

  await fin.rest();
  // 一切观察山峰、爱见池里的角峰、山上的流水、飞鸟
  seedAt(17); { const m = new Mould(); mountain(m, { r: PEAK.r, h: PEAK.height + 1.4, y: -1.4, n: 130, bend: 1.1, fat: .15 }); add('peak', m.done({ refine: 0, shade: .6 }), mat.gem, PEAK.x, peak.y, PEAK.z); }
  add('horn', horn(), mat.gem, HORN.x, peak.y, HORN.z); add('falls', falls(), mat.fall).renderOrder = 3; root.add(birds(lowPower ? 10 : 16, mat.make));

  await fin.rest();
  // 山树具足地：佛塔、真珠网、五道的画面；后面是同一处的伽那山
  add('stupa', stupa(), mat.gem, STUPA.x, high.y, STUPA.z);
  const pearl = new Mould().lathe(0, 0, 0, lowPower ? [[.001, -1], [1, 0, 0xfff6ec, 1.02], [.001, 1, 0xffffff, 1.05]] : [[.001, -1], [.86, -.5, 0xf0e2ee], [.86, .5, 0xfff6ec, 1.03], [.001, 1, 0xffffff, 1.06]], 4, .5).done();
  many('pearls', pearl, mat.gem, pearls(lowPower).map(([x, y, z, s]) => [STUPA.x + x, high.y + y, STUPA.z + z, 0, s]));
  await fin.rest();
  add('mural', muralWall(), mat.mural(paintDestinies(T, lowPower)));
  seedAt(40); { const m = new Mould(); mountain(m, { x: 36, y: 0, z: -84, r: 12, h: 25, n: 60, bend: 1, fat: .17 }); mountain(m, { x: -22, y: 0, z: -80, r: 7, h: 17, n: 26, bend: 1, fat: .2 }); add('gana', m.done({ refine: 0, shade: .6 }), mat.gem); }
  await fin.rest();
  root.add(sprites('halo', [[STUPA.x, high.y + 16, STUPA.z, 26], [STUPA.x, high.y + STUPA.height - .6, STUPA.z, 4.5]], mat.make, true));
  seedAt(63); const blossom = []; // 路边的小花，不过膝
  for (const l of [peak, high]) for (let i = 0; i < (lowPower ? 30 : 60); i++) { const a = rnd() * TAU, q = 1 - .13 * rnd(), x = l.x + Math.cos(a) * l.rx * q, z = l.z + Math.sin(a) * l.rz * q; if (outside(x, z) < -.3) blossom.push([x, elevation(x, z), z, rnd() * TAU, span(.8, 1.5)]); }
  many('flowers', flower(), mat.gem, blossom.filter((_, i) => lowPower || i % 12), [0xffffff, 0xffa8c0, 0xffd873, 0xa9b4ff, 0xff8a7a]);

  await fin.rest();
  // 四大山（卷三十六：清净、无垢、大清净、内像，高万由旬）：在很远的地方，只看得见淡淡的影子
  seedAt(90); { const m = new Mould(); mountain(m, { r: 1, h: 2.1, n: 46, bend: .9, fat: .22, colors: [DIAMOND, SHELL, SILVER] }); many('great-mountains', m.done({ refine: 0, shade: .6 }), mat.gem, [[-104, -46, -196, 0, 46], [150, -52, -170, 1, 50], [-210, -50, -40, 2, 44], [214, -60, 30, 3, 48]]); }
  root.add(petals(lowPower ? 70 : 150, mat.make));

  return {
    root,
    update(tms, focus) { clock.value = tms / 1000 % 36000; if (focus) peek.value.set(focus.x, focus.y, focus.z, 1); else peek.value.w = 0; },
    dispose() {
      const done = new Set(), free = (o) => { if (o && !done.has(o)) { done.add(o); o.dispose(); } };
      root.traverse((o) => { free(o.geometry); if (o.isInstancedMesh) free(o); if (o.material) { free(o.material); for (const u of Object.values(o.material.uniforms || {})) if (u.value?.isTexture) free(u.value); } });
      scene.remove(root); scene.background = look.background; scene.fog = look.fog;
    },
  };
}
