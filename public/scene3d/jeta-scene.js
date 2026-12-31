// 静山寺 · 祇树给孤独园的画面。位置和尺寸只从 shared/jeta.js 读；经文依据、哪些是设计见 docs/sutra/places/jeta.md。
// 房舍的形体在 jeta-forms.js，树在 jeta-trees.js，地面、材质、天、水、光在 jeta-light.js；这里只管摆在哪里。
// 镜头、访客、点地面由 realm.js 做；四位比丘在 jeta-monks.js（做什么、走哪里）、bhikkhu.js（怎么画），主景出来以后才下载；座位都空着。
// 能走的地方膝盖到头顶之间不放东西。
import * as T from '../vendor/three.module.min.js';
import { GATE, GANDHA, KOSAMBA, MANGO, HALL, HALL_POSTS, SEAT, DINING, DINING_POSTS, KITCHEN, LOGS, LATRINE, POND, BATH, WELL, WALKWAY, PATH, GOLD, CART, TOWERS, HUTS, LAMPS, BODHI, TREES, PARK, MOAT, elevation } from '../shared/jeta.js';
import { reseed, rnd, span, fbm } from './naga-parts.js';
import { BUCKETS, Yard } from './jeta-forms.js';
import * as L from './jeta-light.js';
import { createBhikkhus } from './bhikkhu.js';
import { MONKS, THINGS, play } from './jeta-monks.js';
import { atlas, barkForm, foliage, grow, leafMaterial, nearFirst, shrub } from './jeta-trees.js';

const EAST = Math.PI / 2, PI = Math.PI;

const SLICE = 10; // 建场景分成一小段一小段，每段这么多毫秒，中间让出主线程：过场的画面不会停住

export async function buildScene({ scene, renderer, lowPower, signal, night = false }) { // night：夜里（jeta-night.js），白天那四位不出来，材质和灯交给它改
  signal?.throwIfAborted(); let since = performance.now();
  const root = new T.Group(); root.name = 'jeta';
  const breathe = async () => { // 中途离开：把做好的拿掉
    if (performance.now() - since < SLICE) return;
    await new Promise((r) => setTimeout(r)); since = performance.now();
    if (signal?.aborted) { root.removeFromParent(); root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); mat?.dispose(); signal.throwIfAborted(); }
  };
  let mat = null; const ground = await L.paint(lowPower ? 512 : 1024, breathe); mat = await L.materials(ground, lowPower, breathe); const { U } = mat;
  const look = { background: scene.background, fog: scene.fog }; 
  const add = (name, geometry, material, cast = true) => { const m = new T.Mesh(geometry, material); m.name = name; m.castShadow = cast; m.receiveShadow = true; root.add(m); return m; };

  // ---- 房舍 ----
  reseed(17); const y = new Yard(lowPower), put = (p, ry, fn) => y.at(p.x, 0, p.z, ry, fn);
  y.wall(); y.bridge(); await breathe(); put(GATE, 0, (q) => q.gate()); await breathe(); put(GANDHA, EAST, (q) => q.gandhakuti());
  await breathe(); put(HALL, 0, (q) => { q.hall(HALL, HALL_POSTS, true); const rows = []; for (let i = 0; i < 5; i++) for (const x of [-8, -6.6, -3.2, -1.9, 1.9, 3.2, 6.6, 8]) rows.push([x, -1.9 + i * 1.45 + (Math.abs(x) > 5 ? .7 : 0), rnd()]); for (const [x, z, k] of rows) if (!HALL_POSTS.some((p) => Math.abs(p.x - HALL.x - x) < .8 && Math.abs(p.z - HALL.z - z) < .7)) q.mat(x, HALL.rise, z, .95, .8, .85 + .25 * k); });
  await breathe(); put(SEAT, 0, (q) => q.seat());
  await breathe(); put(DINING, 0, (q) => { q.hall(DINING, DINING_POSTS, false); for (const z of [-2.9, -.6, 1.5]) for (let i = 0; i < 9; i++) if (Math.abs(i - 4) > .5) q.mat(-6.6 + i * 1.65, DINING.rise, z, 1.1, .75, .85 + .2 * rnd()); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) q.jar(s * (8.3 - i * .1), DINING.rise, -3.6 + i * .6, .23); });
  await breathe(); put(KOSAMBA, 0, (q) => q.small(KOSAMBA.hw, KOSAMBA.hd, { door: 1.05, wall: 'lime', H: 2.7 })); await breathe(); put(KITCHEN, 0, (q) => { q.small(KITCHEN.hw, KITCHEN.hd, { H: 2.3 }); }); await breathe(); put(LATRINE, 0, (q) => q.small(LATRINE.hw, LATRINE.hd, { door: .85, H: 1.7, round: true }));
  await breathe(); put(LOGS, 0, (q) => q.logs());
  for (const p of TOWERS) { await breathe(); put(p, EAST, (q) => q.tower(p)); } for (const p of HUTS) { await breathe(); put(p, 0, (q) => q.hut(p)); }
  await breathe(); put(BATH, 0, (q) => q.bath()); await breathe(); put(WELL, 0, (q) => q.well()); await breathe(); put(WALKWAY, 0, (q) => q.walkway()); await breathe(); put(POND, 0, (q) => q.pond()); await breathe(); put(CART, .32, (q) => q.cart()); for (const p of LAMPS) put(p, 0, (q) => q.lamp());
  await breathe(); put(BODHI, 0, (q) => q.fence(BODHI.r - .1)); await breathe(); put(MANGO, 0, (q) => { q.fence(MANGO.r - .1); q.at(0, 0, 1.15, 0, (s) => s.stoneSeat()); }); y.at(57, 0, -205, 0, (q) => q.city());
  for (const s of [-1, 1]) for (let i = 0; i < 24; i++) { const x = PATH.x0 + (i + .5) * (PATH.x1 - PATH.x0) / 24, z = PATH.z + s * (PATH.half + .12); y.brick.ink('oldBrick', .85 + .2 * rnd()).slab(x - .56, -.1, z - .11, x + .56, .07 + .02 * rnd(), z + .11, .03); } // 经行道两边的砖
  for (const k of BUCKETS) { await breathe(); add(k, y[k].done(), mat[k]); }

  await breathe();
  // ---- 布金：方的金钱一片片铺开，最后剩一块没有铺满 ----
  const pose = new T.Object3D(), coins = []; for (let i = -24; i <= 24; i++) for (let j = -24; j <= 24; j++) { const x = i * .262, z = j * .262, d = Math.hypot(x, z), bare = Math.hypot(x - 3.6, z - 2.6) + fbm(x * 1.3 + 4, z * 1.3) * 1.6; if (d + fbm(x * .8, z * .8 + 9) * 1.4 < GOLD.r - .5 && bare > 2.9) coins.push([GOLD.x + x, GOLD.z + z]); }
  const coin = new Yard().plain; if (lowPower) coin.ink(0xffffff).box(-.112, 0, -.112, .112, .03, .112, false); else coin.ink(0xffffff).slab(-.112, 0, -.112, .112, .03, .112, .014); const step = lowPower ? 2 : 1, few = coins.filter((_, i) => i % step === 0), pay = new T.InstancedMesh(coin.done(), mat.gold, few.length + 26); pay.name = 'gold'; pay.receiveShadow = true;
  few.forEach(([x, z], i) => { pose.position.set(x + span(-.02, .02), .012, z + span(-.02, .02)); pose.rotation.set(0, span(-.16, .16), 0); pose.scale.setScalar(step > 1 ? 1.3 : 1); pose.updateMatrix(); pay.setMatrixAt(i, pose.matrix); });
  for (let i = 0; i < 26; i++) { pose.position.set(CART.x + span(-.9, .7), 1.02 + (i % 3) * .04, CART.z + span(-.35, .35)); pose.rotation.set(span(-.3, .3), rnd() * 3, span(-.3, .3)); pose.scale.setScalar(1.15); pose.updateMatrix(); pay.setMatrixAt(few.length + i, pose.matrix); } pay.computeBoundingSphere(); root.add(pay);

  // ---- 树 ----
  reseed(41); const bark = barkForm(), far = barkForm(), rows = [[], [], [], []];
  for (const t of TREES) { await breathe(); grow(bark, rows, t, lowPower ? .5 : 1); } grow(bark, rows, { ...MANGO, kind: 0, s: 1.05 }, lowPower ? .6 : 1.1); grow(bark, rows, { ...BODHI, kind: 3, s: .9 }, lowPower ? .6 : 1.15);
  const wild = [], open = (x, z) => x > 40 && Math.abs(z) < 26 || x > 50 && x < 64; // 门外的路和空地
  for (let i = 0; i < 900 && wild.length < (lowPower ? 80 : 135); i++) { const a = rnd() * PI * 2, q = span(0, 1), x = -10 + Math.cos(a) * (60 + q * 46), z = Math.sin(a) * (60 + q * 44), o = Math.max(PARK.x0 - x, x - PARK.x1, Math.abs(z) - PARK.z1); if (o < 3.4 || o > 5 && o < MOAT.x1 - PARK.x1 + 1.4 || open(x, z) || x > 66 && q > .5 || wild.some((t) => Math.hypot(t.x - x, t.z - z) < 6.2)) continue; wild.push({ x, z, y: L.land(x, z), kind: [0, 1, 1, 2, 0][i % 5], s: span(.9, 1.35) }); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) wild.push({ x: 39.7 + (i % 2) * .5, z: s * (12 + i * 8.2), kind: [1, 0, 2, 1, 0][i], s: span(.95, 1.15), y: 0 }); // 墙和堑中间
  wild.push({ x: 50.5, z: 17, kind: 2, s: 1.05, y: 0 }, { x: 66.5, z: -17, kind: 0, s: 1.1, y: 0 }, { x: 67.5, z: 16, kind: 1, s: 1.1, y: 0 }); for (const t of wild) { await breathe(); grow(far, rows, t, lowPower ? .18 : .3, true); }
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { shrub(rows, 41.4 + rnd() * .6, 0, s * (4.4 + i * 1.5 + rnd()), span(.7, 1.25), i % 4 ? 1 : 2); if (i < 13) { const x = 48 + rnd() * 15, z = s * (17.4 + rnd() * 3); if (ground.userData.free(x, z) > .6) shrub(rows, x, L.land(x, z) - .12, z, span(.7, 1.2), i % 3 ? 1 : 2); } }
  for (let i = 0; i < 200; i++) { const ring = i % 3, a = i / 200 * PI * 2, c = Math.cos(a), n = Math.sin(a), k = [1, 1.13, 1.9][ring] * span(1, 1.08) / Math.max(Math.abs(c) / 61, Math.abs(n) / 63), x = -10 + c * k, z = n * k; if (!open(x, z)) shrub(rows, x, L.land(x, z) - .3, z, ring === 2 ? span(8, 13) : span(2.8, 4.8), i % 5 ? 1 : 0); } // 园外的矮林，把天边遮住
  const roofed = ({ p }) => [HALL, DINING].some((b) => Math.abs(p.x - b.x) < b.hw + 1.6 && Math.abs(p.z - b.z) < b.hd + 1.6 && p.y < 7); rows.forEach((list, k) => { rows[k] = list.filter((r) => !roofed(r)); }); // 枝叶不伸进堂里
  const map = atlas(), leaf = leafMaterial(map, mat.shade); add('trees', bark.done(), mat.bark); add('trees-far', far.done(), mat.bark, false); const crowns = await foliage(rows, leaf, breathe), arrange = nearFirst(crowns); root.add(...crowns);

  // ---- 地 ----
  await breathe(); add('land', L.terrain(), mat.soil, false); await breathe(); root.add(L.sky(U), L.water(U)); reseed(5);
  const free = ground.userData.free, wet = (x, z) => L.land(x, z) < -.02 || Math.abs(x - POND.x) < POND.hw + .2 && Math.abs(z - POND.z) < POND.hd + .2, solid = [[GANDHA, GANDHA.hw + 2, GANDHA.hd], [HALL, HALL.hw, HALL.hd + 1.4], [DINING, DINING.hw, DINING.hd + 1], [WALKWAY, WALKWAY.hw + 2.3, WALKWAY.hd]], inside = (x, z) => solid.some(([p, a, b]) => Math.abs(x - p.x) < a + .2 && Math.abs(z - p.z) < b + .2);
  const spot = (i) => (i % 5 ? [span(PARK.x0 - 1, PARK.x1 + 2), span(PARK.z0 - 1, PARK.z1 + 1)] : [span(MOAT.x1, 78), span(-40, 40)]);
  // 草：矮矮的一片，五片弯的叶散开，长在路边和树下
  const blade = new Yard().plain; for (let i = 0; i < 5; i++) { const a = i * 1.26, h = .15 + .06 * (i % 3), w = .02, d = .04 + .05 * (i * 2 % 5), P = (t, s) => [Math.cos(a) * (d + t * t * .12) - Math.sin(a) * s * w * (1 - t), t * h, Math.sin(a) * (d + t * t * .12) + Math.cos(a) * s * w * (1 - t)], n = [Math.cos(a) * .3, 1, Math.sin(a) * .3]; blade.ink(0xffffff, .7).tri(P(0, -1), P(0, 1), P(.6, .4), [n, n, n]).ink(0xffffff, 1).tri(P(0, .2), P(.6, 1), P(1, 0), [n, n, n]); }
  const tufts = [], litter = [], tone = new T.Color(); for (let i = 0; i < 26000 && tufts.length < (lowPower ? 1000 : 3600); i++) { const [x, z] = spot(i); if (!wet(x, z) && !inside(x, z) && free(x, z) > .7 && ground.userData.moss(x, z) > .46 + rnd() * .1) tufts.push([x, L.land(x, z), z, span(.7, 1.3)]); }
  for (let i = 0; i < 12000 && litter.length < (lowPower ? 1300 : 3400); i++) { const [x, z] = spot(i); if (!wet(x, z) && !inside(x, z) && rnd() < .12 + free(x, z)) litter.push([x, z]); }
  for (const t of TREES) if (t.kind === 2) for (let i = 0; i < (lowPower ? 24 : 60); i++) { const a = rnd() * 6.3, q = 5 * Math.sqrt(rnd()), x = t.x + Math.cos(a) * q, z = t.z + Math.sin(a) * q; if (!wet(x, z) && !inside(x, z)) litter.push([x, z, 1]); } // 花树下落的花
  const many = (name, g, m, list, set) => { const o = new T.InstancedMesh(g, m, list.length); o.name = name; o.receiveShadow = true; list.forEach((r, i) => { set(r, i); pose.updateMatrix(); o.setMatrixAt(i, pose.matrix); o.setColorAt(i, tone); }); o.computeBoundingSphere(); root.add(o); };
  await breathe(); many('grass', blade.done(), mat.tuft, tufts, ([x, h, z, s]) => { pose.position.set(x, h, z); pose.rotation.set(0, rnd() * 6.3, 0); pose.scale.setScalar(s); tone.setHex([0x7d9a48, 0x96a853, 0x67873f, 0xa9a85c][Math.floor(rnd() * 4)]); });
  const flake = new Yard().plain; flake.ink(0xffffff); { const U3 = [[0, 1, .2], [0, 1, .2], [0, 1, .2]]; flake.tri([-.09, 0, 0], [0, .012, .035], [.09, .006, 0], U3).tri([-.09, 0, 0], [.09, .006, 0], [0, .004, -.035], U3); }
  await breathe(); many('litter', flake.done(), mat.tuft, litter, ([x, z, petal]) => { pose.position.set(x, .018 + rnd() * .02, z); pose.rotation.set(span(-.25, .25), rnd() * 6.3, span(-.25, .25)); pose.scale.setScalar(petal ? span(.35, .6) : span(.6, 1.25)); tone.setHex(petal ? [0xfff6e6, 0xffe9d0, 0xfff0f0][Math.floor(rnd() * 3)] : [0xa9783a, 0x8a5c30, 0xc79a48, 0x74572f, 0x8f8a42][Math.floor(rnd() * 5)]); });

  await breathe();
  // ---- 光 ----
  const sun = new T.DirectionalLight(0xffe3b4, 4.4), air = new T.HemisphereLight(0xcfdccb, 0x94906a, 3); sun.position.copy(L.SUN).multiplyScalar(130); sun.target.position.set(2, 0, 0); sun.position.add(sun.target.position); sun.castShadow = true; sun.shadow.mapSize.setScalar(lowPower ? 2048 : 4096); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; sun.shadow.radius = 1.6;
  Object.assign(sun.shadow.camera, { left: -72, right: 72, top: 62, bottom: -62, near: 20, far: 230 }); sun.shadow.camera.updateProjectionMatrix(); root.add(sun, sun.target, air);
  const kept = renderer && { on: renderer.shadowMap.enabled, type: renderer.shadowMap.type, auto: renderer.shadowMap.autoUpdate, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure };
  if (renderer) { Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1; }
  root.add(L.shafts(U, [[26, 3.4, .8, 15, .13], [17, -3.6, 1, 16, .11], [8, 3.6, .8, 15, .13], [-2, -4.2, 1.1, 16, .1], [22, -9, 1, 15, .1], [-36, 8, 1, 15, .1], [-34, -8, .9, 14, .1], [1, 12, 1, 14, .1], [-43, 26, 1, 15, .1], [-7, 30, 1, 14, .1]]), L.drift(U, lowPower ? 40 : 90));
  root.traverse((o) => { if (o.isMesh) o.renderOrder = o.name === 'sky' ? 4 : o.name === 'water' ? 3 : o.name === 'land' ? 2 : /^(leaves|grass|litter)/.test(o.name) ? 1 : 0; }); // 先画房舍和树干，再叶子、地、天：被挡住的不用算
  root.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true);
  scene.background = null; scene.fog = new T.Fog(L.AIR, 34, 235); scene.userData.ground = { elevation, light: { dir: L.SUN.toArray(), cast: .5, soft: .12 } }; scene.add(root); // 全部做好才放进去
  const monks = night ? null : createBhikkhus({ monks: MONKS, things: THINGS, play, lowPower }); if (monks) scene.add(monks.group);
  return {
    together: (name) => (/^(brick|wood|earth|thatch|plain|gold)$/.test(name) ? 'houses' : /^(trees|leaves-|shafts)/.test(name) ? 'grove' : undefined), // 房舍照材料分成几件，要一起出来；树、叶、林间的光也是（realm.js）
    root, mat, sun, air, npcs: monks?.group, // 看不到大家时由 realm.js 藏起来
    update(tms, focus) { monks?.update(tms, focus); U.clock.value = tms * .001 % 3600; if (focus) { U.peek.value.set(focus.x, focus.y, focus.z, 1); arrange(focus); } else U.peek.value.w = 0; },
    dispose() {
      monks?.dispose(); root.removeFromParent(); root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); o.material?.dispose(); }); sun.shadow.dispose(); mat.dispose(); map?.dispose(); Object.assign(scene, look); delete scene.userData.ground;
      if (renderer) { Object.assign(renderer.shadowMap, { enabled: kept.on, type: kept.type, autoUpdate: kept.auto }); renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure; }
    },
  };
}
