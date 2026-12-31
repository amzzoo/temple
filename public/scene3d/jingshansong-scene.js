// 静山寺 · 南宋径山寺（#736）的画面。位置和尺寸只从 shared/jingshansong.js 读；出处、推、设计见 docs/sutra/places/jingshan-song.md。
// 僧堂在 jingshansong-hall.js，其余房舍在 jingshansong-yard.js，山、溪、草木在 jingshansong-hill.js，木作的构件在 jingshansong-wood.js，光、雾、材质在 jingshansong-look.js。
// 镜头、访客、点地面由 realm.js 做。僧堂里的两位（巡堂、点茶）在 jingshansong-monks.js，看不到大家时不画；圣僧的座、匾额都空着。
import * as T from '../vendor/three.module.min.js';
import { elevation, FOOT, PATHS, GATE, COURT, HALL, YUETAI, REAR, DHARMA, BELL, KITCHEN, SENG, OUTER, CORRIDOR, LAMPS, BURNER, WELL, LONGWANG, SAINT, HEARTH, DANS } from '../shared/jingshansong.js';
import { createBhikkhus } from './bhikkhu.js';
import { MONKS, THINGS, FLAT, play } from './jingshansong-monks.js';
import { contact } from './foguang-look.js';
import { Batch, flat, place, rnd, reseed } from './foguang-kit.js';
import { Site, bracket, rafterForm, eaveTile } from './jingshansong-wood.js';
import { SUN, textures, uniforms, materials, sky, fog, mist, water } from './jingshansong-look.js';
import { sengtang } from './jingshansong-hall.js';
import * as Y from './jingshansong-yard.js';
import * as N from './jingshansong-hill.js';

const steps = function* (f, S) { const r = f(S); if (r?.next) yield* r; }; // 大的房舍自己分成几步，小的一步做完
const SLICE = 10; // 建场景分成一小段一小段，中间让出主线程：过场的画面不会停住
export async function buildScene({ scene, renderer, lowPower, signal }) {
  signal?.throwIfAborted(); let since = performance.now(), tex = null, mat = null; const root = new T.Group(); root.name = 'jingshansong';
  const free = () => { root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.name === 'contact') o.material.map.dispose(); o.material?.dispose(); }); for (const x of [...Object.values(tex || {}), ...Object.values(mat || {})]) x.dispose(); };
  const pause = async () => { if (performance.now() - since < SLICE) return; await new Promise((r) => setTimeout(r)); since = performance.now(); if (signal?.aborted) { free(); signal.throwIfAborted(); } };
  pause.run = async (steps) => { for (;;) { const { done, value } = steps.next(); if (done) return value; await pause(); } };
  tex = await textures(pause); await pause(); const U = uniforms(tex); mat = materials(tex, U, lowPower); const old = { background: scene.background, fog: scene.fog };
  const add = (name, g, m, cast = true) => { const o = new T.Mesh(g, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; root.add(o); return o; };
  const many = (name, g, m, list, { cast = true, hue = null } = {}) => { if (!list.length) return g.dispose(); const o = new T.InstancedMesh(g, m, list.length), c = new T.Color(); o.name = name; list.forEach((q, i) => { o.setMatrixAt(i, q); if (hue) o.setColorAt(i, c.setRGB(...hue(rnd(), q.elements[12], q.elements[14]))); }); o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); root.add(o); };

  // ---- 房舍：南、中、北、僧堂四片，每片每种材质画一次；镜头外的一片不画 ----
  const forms = [bracket(true, lowPower), bracket(false, lowPower), rafterForm(), eaveTile(lowPower)], grey = (q) => { const k = .84 + .30 * q; return [k, k, k]; }, rock = new Batch(), bare = ['floor', 'lattice', 'glow', 'mats', 'signs'];
  for (const [key, parts] of Object.entries({ south: [Y.gate, Y.ground, (S) => Y.things(S, rock)], middle: [Y.corridors, Y.hall], north: [Y.dharma, Y.bell, Y.kitchen, Y.longwang], sengtang: [sengtang] })) {
    const S = new Site(lowPower); for (const f of parts) for (const it = steps(f, S); ;) { flat.on = lowPower; let end; try { end = it.next().done; } finally { flat.on = false; } await pause(); if (end) break; }
    for (const k of Object.keys(mat)) if (S[k]?.tris) { add(`${key}-${k}`, S[k].build(), mat[k], !bare.includes(k)); await pause(); }
    reseed(3); for (const [i, k] of ['full', 'lite', 'rafters', 'tiles'].entries()) { many(`${key}-${k}`, forms[i].clone(), k === 'tiles' ? mat.roof : mat.wood, S[k], { hue: grey, cast: k !== 'rafters' }); await pause(); }
  }
  forms.forEach((g) => g.dispose()); add('rocks', rock.build(), mat.rock); await pause();

  // ---- 山、水、草木 ----
  add('land', await N.terrain(lowPower, pause), mat.earth, false); await pause(); root.add(water(U, N.stream()), sky(U), mist(U, N.MISTS)); await pause();
  const p = N.plants(lowPower), c = N.cedar(lowPower), b = N.bamboo(lowPower), warm = (q) => { const k = .78 + .44 * q; return [k * (1 + .12 * q), k, k * .92]; }; await pause(); reseed(77);
  const stand = (l) => l.map(([x, y, z, s, w = 1], i) => place(x, y, z, i * 2.4, Math.sin(i * 3.7) * .02, Math.cos(i * 5.1) * .02, [s * w, s, s * w]));
  many('cedar-trunk', c.trunk, mat.wood, stand(p.near), { hue: grey }); many('cedar-leaf', c.leaf, mat.leaf, stand(p.near), { hue: warm }); many('bamboo-trunk', b.trunk, mat.wood, stand(p.clumps), { hue: grey }); many('bamboo-leaf', b.leaf, mat.leaf, stand(p.clumps), { hue: warm }); await pause();
  many('forest', N.farTree(), mat.leaf, stand(p.far), { cast: false, hue: N.tone }); many('ferns', N.fern(), mat.leaf, stand(p.ferns), { cast: false, hue: warm }); await pause();
  // 贴地的暗影：树根、灯、井、香炉、房舍的墙脚、单的四周
  root.add(contact([...p.near.map(([x, y, z, s]) => [x, y + .12, z, 4 * s, 4 * s]), ...LAMPS.map((l) => [l.x, elevation(l.x, l.z), l.z, 1.5, 1.5]), [BURNER.x, 1, BURNER.z, 2.2, 2.2], [WELL.x, 3, WELL.z, 3.6, 3.6], [LONGWANG.x, 3, LONGWANG.z, 9.6, 7.8], [LONGWANG.burner.x, 3, LONGWANG.burner.z, 1.9, 1.9], [SAINT.x, SENG.y, SAINT.z, 3.6, 3.6], [HEARTH.x, SENG.y, HEARTH.z, 3.4, 3.4], [HALL.x, HALL.y, HALL.z, 35, 22],
    ...[-1, 1].map((s) => [s * (GATE.half + 6), 1, GATE.z, 14, 14]), ...DANS.map((d) => [(d.x0 + d.x1) / 2, SENG.y, (d.z0 + d.z1) / 2, d.x1 - d.x0 + 1.5, d.z1 - d.z0 + 1.5])]));

  // ---- 光：东南的早晨 ----
  const hemi = new T.HemisphereLight(0xd6dcd6, 0x948f72, 2.75), sun = new T.DirectionalLight(0xffdfb4, 4.5); sun.target.position.set(-6, 0, 4); sun.position.copy(SUN).multiplyScalar(130).add(sun.target.position); sun.castShadow = true; sun.shadow.mapSize.setScalar(lowPower ? 2048 : 4096); sun.shadow.bias = -.0005; sun.shadow.normalBias = .05;
  Object.assign(sun.shadow.camera, { left: -74, right: 74, top: 66, bottom: -62, near: 10, far: 270 }); root.add(hemi, sun, sun.target);
  const kept = renderer && { on: renderer.shadowMap.enabled, auto: renderer.shadowMap.autoUpdate, type: renderer.shadowMap.type, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure };
  if (renderer) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.24; Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true }); }
  root.traverse((o) => { if (o.isMesh && !o.renderOrder) o.renderOrder = o.name === 'land' ? 2 : /leaf|forest|ferns/.test(o.name) ? 1 : o.name.endsWith('signs') ? 4 : 0; o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true); // 先画房舍，再草木、地、天：挡住的不用算
  scene.background = null; scene.fog = fog(); scene.add(root);
  const foot = GATE.z + 5 + GATE.out; scene.userData.ground = { elevation, light: { dir: SUN.toArray(), cast: .5, soft: .12 }, flights: [ // 看得见的石阶：访客踩在那一级上
    { axis: 'z', from: PATHS.z0, to: PATHS.z1, y0: 0, y1: FOOT.y, n: PATHS.n }, { axis: 'z', from: foot, to: foot + GATE.step, y0: GATE.y, y1: 0, n: 6, half: GATE.half + .3 },
    { axis: 'z', from: YUETAI.z1, to: YUETAI.z1 + YUETAI.run, y0: HALL.y, y1: COURT.y, n: 12, half: YUETAI.half }, { axis: 'z', from: DHARMA.z1, to: DHARMA.z1 + DHARMA.run, y0: DHARMA.y, y1: REAR.y, n: 7, half: DHARMA.half }] };
  // 镜头不钻进墙里：僧堂四面的墙、外堂、长廊后墙、门道两边、普光明殿
  const E = SENG.rows, H = SENG.half, y = SENG.y, box = (x0, x1, z0, z1, y0, y1) => ({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0, y1 }), wall = -CORRIDOR.wall, solids = [
    box(E[0] - .4, E[0] + .1, SENG.z - H, SENG.z + H, y, y + 9), box(2.7 - HALL.px, HALL.px - 2.7, HALL.z - 8.4, HALL.z + 8.4, 3, 12), box(wall - .4, wall + .35, CORRIDOR.z0, SENG.z - 1.8, 1, 5), box(wall - .4, wall + .35, SENG.z + 1.8, CORRIDOR.z1, 1, 5),
    box(-wall - .35, -wall + .4, CORRIDOR.z0, 10.2, 1, 5), box(-wall - .35, -wall + .4, 13.8, CORRIDOR.z1, 1, 5), box(BELL.x - 4.5, BELL.x + 4.5, BELL.z - 4.5, BELL.z + 4.5, 1, 7), box(KITCHEN.x - KITCHEN.hw, KITCHEN.x + KITCHEN.hw, KITCHEN.z - KITCHEN.hd, KITCHEN.z + KITCHEN.hd, 3, 7), box(LONGWANG.x - 3.2, LONGWANG.x + 3.2, LONGWANG.z - 2.3, LONGWANG.z + 2.3, 3, 7), box(-13.6, 13.6, DHARMA.z - 5.9, DHARMA.z + 5.9, 4, 10),
    ...[-1, 1].flatMap((s) => [box(s * (GATE.half + .3), s * 18.3, GATE.z - 5.1, GATE.z + 5.1, 1, 6), box(s * 20.2, s * 27, 29.6, 46.1, -3, 4.2), box(E[0], OUTER.x1, SENG.z + s * (H - .1), SENG.z + s * (H + .3), y, y + 5), box(E[3] - .1, E[3] + .1, SENG.z + s * 3.2, SENG.z + s * H, y, y + 5), box(OUTER.x1 - .1, OUTER.x1 + .15, SENG.z + s * 2.3, SENG.z + s * H, y, y + 4.2)])];
  const amb = hemi.intensity, monks = createBhikkhus({ monks: MONKS, things: THINGS, play, lowPower, flat: FLAT, bounce: [.05, .045, .035] }); root.add(monks.group);
  return {
    first: /^(land|water|sky|mist|rocks|(south|middle|north)-stone)$/, together: (name) => /^(south|middle|north|sengtang)-/.exec(name)?.[1], // 石阶、铺地是主路，先出；一处房舍要一起出来（realm.js）
    root, sun, solids, npcs: monks.group,
    update(tms, focus) { // 进了僧堂：照访客的天光暗下来，房子自己的明暗在材质里算
      U.tick.value = tms * .001 % 3600; const k = 1 - (focus && Math.abs(focus.z - SENG.z) < H ? .30 * Math.max(0, Math.min(1, (OUTER.x1 + .6 - focus.x) / 2.5)) : 0); hemi.intensity = amb * k; U.ambK.value = 1 / k; monks.update(tms, focus);
    },
    dispose() {
      monks.dispose(); root.removeFromParent(); free(); sun.shadow.dispose(); Object.assign(scene, old); delete scene.userData.ground;
      if (kept) { Object.assign(renderer.shadowMap, { enabled: kept.on, autoUpdate: kept.auto, type: kept.type }); renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure; }
    },
  };
}
