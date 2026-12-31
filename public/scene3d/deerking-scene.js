// 静山寺 · 九色鹿本生（#794）的画面：恒水南岸的一段河谷，清晨。沿河走一圈，五处就是《佛说九色鹿经》的先后。
// 位置只从 shared/deerking.js 读；哪些有依据、哪些是设计见 docs/sutra/places/deerking.md。
// 地、河、山 deerking-land.js，草木 deerking-plants.js（大树用 sanchi-hill.js 的），光、水、材质 deerking-look.js，鹿和人 deerking-cast.js、deerking-story.js，车 deerking-car.js。
import * as T from '../vendor/three.module.min.js';
import { BOW, DRINK, KING, KNOLLS, RESCUE, RIVER, SHADE, SLEEP, STONES, TREES, elevation, midstream } from '../shared/deerking.js';
import { contact } from './foguang-look.js';
import { Batch, place, reseed, rnd } from './foguang-kit.js';
import { SUN, fog, materials, mist, river, sky, textures, uniforms } from './deerking-look.js';
import { ground, hills, knolls, range, stones, terrain, water } from './deerking-land.js';
import { banyan, bodhi } from './sanchi-hill.js';
import * as N from './deerking-plants.js';
import { chariot } from './deerking-car.js';
import { createStory } from './deerking-story.js';
import { pacer } from './warm.js';

function solids() { // 镜头不钻进山头、树干、车里
  const out = [], box = (x, z, r, y0, y1, d = r) => out.push({ x0: x - r, x1: x + r, z0: z - d, z1: z + d, y0, y1 }); for (const k of KNOLLS) { const y = elevation(k.x, k.z); box(k.x, k.z, k.r * .85, y - 1, y + k.h * .45); box(k.x, k.z, k.r * .45, y, y + k.h * .85); } box(SHADE.x, SHADE.z, 1.0, -1, 5); for (const t of TREES) box(t.x, t.z, t.s * .7, -1, 6); for (const s of STONES) box(s.x, s.z, s.r, -1, elevation(s.x, s.z) + s.r * .7); box(KING.x, KING.z, .9, -1, 2.4, .75); return out;
}
export async function buildScene({ scene, renderer, lowPower: low, signal, first, more }) {
  signal?.throwIfAborted(); let tex = null, mat = null, story = null, picture = null; const pause = pacer(signal), root = new T.Group(); root.name = 'deerking';
  const old = { background: scene.background, fog: scene.fog }, free = () => { story?.dispose(); root.traverse((o) => { if (o.isSkinnedMesh) return; o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.name === 'contact') o.material.map.dispose(); o.material?.dispose(); }); for (const x of [...Object.values(tex || {}), ...Object.values(mat || {}), picture]) x?.dispose(); };
  try {
  tex = await textures(low, pause); const U = uniforms(tex), coat = { tex: tex.coat }; mat = materials(tex, U, low); await pause();
  const cast = createStory({ U, low, signal, pause, coat: coat.tex }); cast.catch(() => {}); // 先下载，边建地边等
  const still = (o) => { if (!o.renderOrder) o.renderOrder = o.name === 'land' ? 2 : /leaf|forest|grass|reeds|flowers/.test(o.name) ? 1 : 0; o.updateMatrix(); o.matrixAutoUpdate = false; return o; };
  const add = (name, g, m, shade = true) => { const o = new T.Mesh(g, m); o.name = name; o.castShadow = shade; o.receiveShadow = true; root.add(o); return still(o); };
  const many = (name, g, m, list, { shade = true, hue = null, late = 400 } = {}) => { if (!list.length) return g.dispose(); const o = new T.InstancedMesh(g, m, list.length), c = new T.Color(); o.name = name; list.forEach((q, i) => { o.setMatrixAt(i, q); if (hue) o.setColorAt(i, c.setRGB(...hue(rnd(), q.elements[12], q.elements[14]))); }); o.castShadow = shade; o.receiveShadow = true; o.computeBoundingSphere(); o.userData.late = late; root.add(o); return still(o); };

  // ---- 光：清晨，太阳在东南，低 ----
  const hemi = new T.HemisphereLight(0xa8bfdc, 0xa9835c, 1.55), sun = new T.DirectionalLight(0xffd2a0, 4.9); sun.position.copy(SUN).multiplyScalar(110).add(new T.Vector3(-4, 0, -10)); sun.target.position.set(-4, 0, -10); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 2048 : 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035;
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 24, bottom: -22, near: 20, far: 220 }); root.add(hemi, sun, sun.target);
  const kept = renderer && { on: renderer.shadowMap.enabled, auto: renderer.shadowMap.autoUpdate, type: renderer.shadowMap.type, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure };
  if (renderer) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true }); }
  scene.background = null; scene.fog = fog(); scene.add(root);

  // ---- 地、河、山 ----
  add('land', terrain(low), mat.earth, false); await pause(); const rings = Array.from({ length: 4 }, () => new T.Vector4()); root.add(still(sky(U)), still(river(U, water(low), rings))); await pause();
  add('hills', range(hills(), low), mat.hill, false); await pause(); add('knolls', range(knolls(), low), mat.hill); await pause(); add('stones', await pause.run(stones(low)), mat.rock);
  root.add(still(mist(U, Array.from({ length: low ? 6 : 11 }, (_, i, a) => { const x = -70 + 145 * i / (low ? 5 : 10); void a; return [x, RIVER.water + .9 + .5 * (i % 3), midstream(x) - 4 - 5 * (i % 3), 34 + 9 * (i % 4), 2.6 + 1.1 * (i % 3)]; }))));
  scene.userData.ground = { elevation, light: { dir: SUN.toArray(), cast: .5, soft: .1 } };
  let blob = null; const draw = sun.shadow.updateMatrices; sun.shadow.updateMatrices = function (l) { story?.cast(); return draw.call(this, l); };
  const eye = new T.Vector3(-46, 2, -18); let shadow = 0;
  const place3d = {
    root, sun, solids: solids(), pitch: -.02, floor: elevation, far: 420, story: null,
    update(tms, f, camera) { U.tick.value = tms * .001 % 3600; if (blob) blob(); if (camera) eye.setFromMatrixPosition(camera.matrixWorld); if (!story) return; story.back(); const moved = story.update(tms * .001 % 36000, eye); shadow++; if (renderer && (moved === 2 || moved && shadow % (low ? 9 : 3) === 0)) renderer.shadowMap.needsUpdate = true; },
    dispose() {
      root.removeFromParent(); free(); sun.shadow.dispose(); Object.assign(scene, old); delete scene.userData.ground;
      if (kept) { Object.assign(renderer.shadowMap, { enabled: kept.on, autoUpdate: kept.auto, type: kept.type }); renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure; }
    },
  };
  first?.(place3d); await pause();

  // ---- 鹿、人、车 ----
  story = await cast; signal?.throwIfAborted(); for (const o of story.props) { o.material = mat.wood; still(o); } still(story.water); story.rings.forEach((r, i) => { rings[i] = r; }); root.getObjectByName('river').material.uniforms.rings.value = rings; root.add(story.root); place3d.story = story;
  { const m = add('chariot', chariot(low), mat.wood); m.position.set(KING.x, elevation(KING.x, KING.z), KING.z); m.rotation.y = KING.yaw; m.updateMatrix(); } { const o = RESCUE.log, b = new Batch(), g = new T.CylinderGeometry(.13, .19, 4.2, 9, 4).rotateZ(Math.PI / 2 - .10); b.put(g, 0x7b6650); g.dispose(); const s = new T.CylinderGeometry(.03, .06, .9, 6).rotateZ(-.7); b.put(s, 0x7b6650, place(.6, .35, .05)); s.dispose(); const m = add('log', b.build(), mat.bark); m.position.set(o.x, RIVER.water + .04, o.z); m.rotation.y = o.yaw; m.updateMatrix(); }
  if (typeof document !== 'undefined') new T.TextureLoader().load('/models/deerking-coat.webp', (t) => { if (signal?.aborted || !story) return t.dispose(); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; picture = t; story.deer.bow.meshes[1].material.userData.own.coatMap.value = t; }); // 毛色的图
  const spot = (o, k, d = k) => [o.x, ground(o.x, o.z) + .03, o.z, k, d]; const p = await pause.run(N.layout(low)); await pause();
  const dark = contact([spot(DRINK, 1.7), spot(BOW, 1.7, 1.2), spot(BOW.man, 1.3, 1.0), spot(SLEEP, 2.4, 1.5), spot(KING.deer, 2.1, 1.3), spot(KING.man, .9), spot({ x: KING.x, z: KING.z }, 2.2, 2.4), spot({ x: KING.x - 2.6, z: KING.z }, 2.4, 1.9), ...KING.men.map(([x, z]) => spot({ x, z }, .85)), spot(SHADE, 4.6), ...TREES.map((t) => spot(t, 3.4 * t.s)), ...STONES.map((s) => spot(s, 3.2 * s.r)), spot(DRINK.crow, 1.8)]); { const m = new T.Matrix4(), v = new T.Vector3(), k = new T.Vector3(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), e = new T.Vector3(); for (let i = 0; i < dark.count; i++) { dark.getMatrixAt(i, m); m.decompose(v, q, k); e.set(ground(v.x - .4, v.z) - ground(v.x + .4, v.z), .8, ground(v.x, v.z - .4) - ground(v.x, v.z + .4)).normalize(); dark.setMatrixAt(i, m.compose(v, q.setFromUnitVectors(up, e), k)); } dark.material.opacity = .62; dark.material.fog = false;
    const d = story.deer.drink.group, m0 = new T.Matrix4(); dark.getMatrixAt(0, m0); let was = 0; blob = () => { const go = Math.hypot(d.position.x - DRINK.x, d.position.z - DRINK.z) > .02 ? 1 : 0; if (!go && !was) return; was = go; m.copy(m0); if (go) { m.elements[12] += d.position.x - DRINK.x; m.elements[14] += d.position.z - DRINK.z; m.elements[13] = ground(m.elements[12], m.elements[14]) + .03; } dark.setMatrixAt(0, m); dark.instanceMatrix.needsUpdate = true; }; } /* 鹿走开，脚下的暗影跟着走 */ root.add(still(dark)); // 顺着坡贴

  more?.();

  // ---- 草木 ----
  reseed(77); const warm = (q) => { const k = .82 + .38 * q; return [k * (1 + .10 * q), k, k * .92]; }, green = (q) => { const k = .84 + .34 * q; return [k * (.86 + .22 * q * q), k * 1.03, k * .86]; }, grey = (q) => { const k = .84 + .30 * q; return [k, k, k]; }, root0 = (o) => ground(o.x, o.z) - .1;
  { const t = banyan(low), l = [place(SHADE.x, root0(SHADE), SHADE.z, SHADE.x, 0, 0, .62)]; await pause(); many('banyan-trunk', t.trunk, mat.bark, l, { late: 0 }); many('banyan-leaf', t.leaf, mat.leaf, l, { late: 0 }); await pause(); }
  { const t = bodhi(low), l = TREES.map((o) => place(o.x, root0(o), o.z, o.x, 0, 0, o.s)); await pause(); many('bodhi-trunk', t.trunk, mat.bark, l, { hue: grey }); many('bodhi-leaf', t.leaf, mat.leaf, l, { hue: warm }); await pause(); }
  many('forest', N.farTree(), mat.leaf, N.stand(p.far), { shade: false, hue: (q) => [.62 + .5 * q, .75 + .35 * q, .7 + .4 * (1 - q)], late: 900 }); many('reeds', N.reed(low), mat.blade, N.stand(p.reeds, .06), { shade: false, hue: warm }); await pause(); many('grass', N.grass(low), mat.grass, N.stand(p.grass), { shade: false, hue: green }); many('grass-low', N.turf(low), mat.grass, N.stand(p.turf, .02), { shade: false, hue: green }); await pause();
  many('flowers-daisy', N.flower(0, low), mat.blade, N.stand(p.daisies), { shade: false, hue: (q) => (q < .5 ? [1.0, .96, .88] : q < .8 ? [1.0, .72, .22] : [.95, .52, .50]) }); many('flowers-bell', N.flower(1, low), mat.blade, N.stand(p.bells), { shade: false, hue: (q) => (q < .5 ? [.50, .48, .95] : q < .8 ? [.85, .45, .78] : [.98, .95, .92]) });
  if (renderer) renderer.shadowMap.needsUpdate = true; return place3d;
  } catch (e) { root.removeFromParent(); free(); throw e; }
}
