// 静山寺 · 桑奇大塔（#771）的画面：公元一世纪，四座塔门刚立好。位置和尺寸只从 shared/sanchi.js 读；哪些有依据、哪些是设计见 docs/sutra/places/sanchi.md。
// 塔、石栏、石柱、三号塔 sanchi-stupa.js，塔门 sanchi-gate.js，门上的浮雕 sanchi-relief.js，山丘、岩石、草木 sanchi-hill.js，光、天、平原、材质 sanchi-look.js。
// 镜头、访客、点地面由 realm.js 做。不放佛像：只有菩提树、空座、法轮、足迹、塔；不点灯（点灯是笈多的铭文才有）。三位比丘（右绕、供花礼塔）在 sanchi-monks.js，看不到大家时不画。
import * as T from '../vendor/three.module.min.js';
import { elevation, land, solid, railAt, GATES, STUPA, THIRD, PILLAR, SEAT, BODHI, SHADE, STONES } from '../shared/sanchi.js';
import { contact } from './foguang-look.js';
import { Batch, flat, place, rnd, reseed } from './foguang-kit.js';
import { SUN, textures, uniforms, materials, sky, fog, mist, shafts } from './sanchi-look.js';
import { pacer } from './warm.js';
import * as S from './sanchi-stupa.js';
import { torana, capitals } from './sanchi-gate.js';
import { capital, bracket, ashoka, stamp, FAR, FINE, PHONE } from './sanchi-capital.js';
import { relief } from './sanchi-relief.js';
import * as N from './sanchi-hill.js';
import { createBhikkhus } from './bhikkhu.js';
import { MONKS, THINGS, play } from './sanchi-monks.js';

// 镜头不钻进塔里、石栏里：圆的东西拆成一条条框，横着、竖着各排一遍
function solids() {
  const out = [], box = (x0, x1, z0, z1, y0, y1) => out.push({ x0, x1, z0, z1, y0, y1 }), disc = (o, r, y0, y1, n) => { const s = 2 * r / n; for (let i = 0; i < n; i++) { const a = -r + s * i, w = Math.sqrt(Math.max(0, r * r - Math.max(Math.abs(a), Math.abs(a + s)) ** 2)); if (w > .2) { box(o.x + a, o.x + a + s, o.z - w, o.z + w, y0, y1); box(o.x - w, o.x + w, o.z + a, o.z + a + s, y0, y1); } } }, O = { x: 0, z: 0 };
  disc(O, 20.85, -1, 2.4, 44); disc(O, 20.5, 2.4, 4.5, 40); disc(O, 18.15, 4.5, 10, 40); disc(O, 14, 10, 14, 16); disc(O, 7, 14, 16.6, 8); disc(THIRD, 7.6, -1, 2.2, 20); disc(THIRD, 6.35, 2.2, 5, 18); disc(THIRD, 4.2, 5, 8.3, 8);
  const posts = (r, n, h, skip, o = O) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; if (skip(a)) continue; const R = typeof r === 'function' ? r(a) : r, x = o.x + R * Math.sin(a), z = o.z + R * Math.cos(a); box(x - .42, x + .42, z - .42, z + .42, -.5, h); } }; posts(railAt, 170, 3.1, (a) => GATES.some((g) => Math.abs(Math.atan2(Math.sin(a - g.a), Math.cos(a - g.a))) < .08)); posts(THIRD.rail, 78, 2.3, (a) => a < .14 || a > 6.14, THIRD); return out;
}

// 先建天、地、石板路和光，叫 first 就能走；然后塔、石栏、塔门，最后岩石和树（realm.js、warm.js）
export async function buildScene({ scene, renderer, lowPower, signal, first, more }) {
  signal?.throwIfAborted(); let tex = null, mat = null; const pause = pacer(signal), root = new T.Group(); root.name = 'sanchi';
  const old = { background: scene.background, fog: scene.fog }, free = () => { root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.name === 'contact') o.material.map.dispose(); o.material?.dispose(); }); for (const x of [...Object.values(tex || {}), ...Object.values(mat || {})]) x?.dispose(); };
  try {
  tex = await textures(lowPower, pause); const U = uniforms(tex); mat = materials(tex, U, lowPower); await pause();
  const still = (o) => { if (!o.renderOrder) o.renderOrder = o.name === 'land' ? 2 : /leaf|forest|grass|litter/.test(o.name) ? 1 : 0; o.updateMatrix(); o.matrixAutoUpdate = false; return o; }; // 先画塔，再草木、地、天：挡住的不用算
  const add = (name, g, m, cast = true) => { const o = new T.Mesh(g, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; root.add(o); return still(o); };
  const many = (name, g, m, list, { cast = true, hue = null } = {}) => { if (!list.length) return g.dispose(); const o = new T.InstancedMesh(g, m, list.length), c = new T.Color(); o.name = name; list.forEach((q, i) => { o.setMatrixAt(i, q); if (hue) o.setColorAt(i, c.setRGB(...hue(rnd(), q.elements[12], q.elements[14]))); }); o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); o.userData.late = name === 'forest' ? 900 : 400; root.add(o); still(o); };

  // ---- 光：清晨，太阳在东偏南，低 ----
  const hemi = new T.HemisphereLight(0xa9b8d8, 0xb0835a, 1.75), sun = new T.DirectionalLight(0xffcf98, 5.4); sun.position.copy(SUN).multiplyScalar(150); sun.castShadow = true; sun.shadow.mapSize.setScalar(lowPower ? 2048 : 4096); sun.shadow.bias = -.0005; sun.shadow.normalBias = .05;
  Object.assign(sun.shadow.camera, { left: -70, right: 58, top: 40, bottom: -30, near: 10, far: 330 }); root.add(hemi, sun, sun.target);
  const kept = renderer && { on: renderer.shadowMap.enabled, auto: renderer.shadowMap.autoUpdate, type: renderer.shadowMap.type, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure };
  if (renderer) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true }); }
  scene.background = null; scene.fog = fog(); scene.add(root);

  // ---- 地、石板路 ----
  add('land', await N.terrain(lowPower, pause), mat.earth, false); await pause(); root.add(still(sky(U)), still(mist(U, N.MISTS)));
  const bins = (...k) => Object.fromEntries(k.map((n) => [n, new Batch()])), put = (key, b) => { for (const k of Object.keys(b)) if (b[k].tris) add(`${key}-${k}`, b[k].build(), mat[k]); };
  reseed(35); { const b = bins('pave'); await pause.run(S.paving(b.pave, lowPower)); add('path', b.pave.build(), mat.pave, false); } await pause();
  scene.userData.ground = { elevation, light: { dir: SUN.toArray(), cast: .5, soft: .1 } }; // 阶梯是弯的：每一级的高低写在 elevation 里
  // 柱头：离镜头最近、又够近的那座门用细的一份，别的用远看的；影子只画一次，那一格都用细的
  const lods = [], eye = new T.Vector3(0, 0, 80); let shown = null; root.getObjectByName('sky').onBeforeRender = (_r, _s, camera) => { eye.setFromMatrixPosition(camera.matrixWorld); };
  const unfold = (all) => { if (!lods.length) return; const best = lods.filter((l) => !l.solo).map((l) => ({ l, q: Math.hypot(eye.x - l.x, eye.z - l.z) / (lowPower ? 24 : 34) * (l === shown ? .93 : 1) })).sort((a, b) => a.q - b.q)[0]; shown = best.q < 1 ? best.l : null; for (const l of lods) { l.near.visible = all || (l.solo ? Math.hypot(eye.x - l.x, eye.z - l.z) < (l.near.visible ? 27 : 25) : l === shown); l.far.visible = !l.near.visible; } }; // solo：石柱自己算自己的
  const monks = createBhikkhus({ monks: MONKS, things: THINGS, play: (t) => { const r = play(t); for (const m of r.monks) m.seen = 0; r.things.fill(null); return r; }, lowPower, bounce: [.34, .23, .14] }); root.add(monks.group); // 三位先都不显示（2026-12-31，姿势和衣褶还在改；不显示就不下载），改好了把 play 直接传进去。 两位右绕、一位供花礼塔：看不到大家时不画（realm.js 管 npcs）
  const place3d = {
    root, sun, npcs: monks.group, solids: solids(), pitch: -.10, floor: solid, far: 400, // 刚到时往上看一点，塔顶在画面里
    update(tms, f) { U.tick.value = tms * .001 % 3600; monks.update(tms, f); unfold(!!renderer?.shadowMap.needsUpdate); },
    dispose() {
      monks.dispose(); root.removeFromParent(); free(); sun.shadow.dispose(); Object.assign(scene, old); delete scene.userData.ground;
      if (kept) { Object.assign(renderer.shadowMap, { enabled: kept.on, autoUpdate: kept.auto, type: kept.type }); renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure; }
    },
  };
  first?.(place3d); await pause(); // 灯、雾、影子、地都定好了，以后不再动

  // ---- 大塔和石栏、四座塔门、石柱、空座、三号塔 ----
  const sharp = async (it) => { flat.on = lowPower; try { for (;;) { flat.on = lowPower; const { done } = it.next(); flat.on = false; await pause(); if (done) return; } } finally { flat.on = false; } };
  reseed(3); { const b = bins('lime', 'pave', 'red'); await sharp(S.great(b, lowPower)); await sharp(S.railing(b, lowPower)); for (const k of Object.keys(b)) { add(`stupa-${k}`, b[k].build(), mat[k]).userData.together = 'stupa'; await pause(); } }
  await pause.run(relief([tex.relief, tex.reliefN])); await pause();
  { const b = bins('gate'); for (const g of GATES) await sharp(torana(b.gate, place(g.x, STUPA.pave - .02, g.z, g.a), g.key, lowPower)); put('torana', b); await pause(); }
  { const b = bins('red', 'lime', 'pave', 'gate'); S.pillar(b, lowPower); S.seat(b, lowPower, land(SEAT.x, SEAT.z)); await pause(); await sharp(S.third(b, lowPower)); await sharp(torana(b.gate, place(THIRD.x, STUPA.pave - .02, THIRD.z + THIRD.gate), 's', lowPower, true)); put('third', b); await pause(); }
  { const fine = {}, rough = {}, L = lowPower ? PHONE : FINE, arm = bracket(L); await pause(); const armFar = bracket(FAR), doors = [...GATES.map((g) => [g.key, place(g.x, STUPA.pave - .02, g.z, g.a), false]), ['third', place(THIRD.x, STUPA.pave - .02, THIRD.z + THIRD.gate), true]];
    for (const [key, m, bare] of doors) {
      const { kind, at, arms } = capitals(m, bare ? 's' : key, bare); if (!fine[kind]) { fine[kind] = capital(kind, L); await pause(); rough[kind] = capital(kind, FAR); await pause(); }
      const b = new Batch(), near = new T.Group(), far = new T.Group(); near.name = `capital-${key}`; far.name = `capital-${key}-far`; near.userData.together = far.userData.together = true; root.add(near, far);
      for (const [q, g, r] of [...at.map((q) => [q, fine[kind], rough[kind]]), ...arms.map((q) => [q, arm, armFar])]) { stamp(b, r, q); const o = new T.Mesh(g, mat.gate); o.name = 'capital'; o.applyMatrix4(q); near.add(o); } const o = new T.Mesh(b.build(), mat.gate); o.name = 'capital-far'; far.add(o);
      for (const g of [near, far]) { still(g); for (const o of g.children) { o.castShadow = o.receiveShadow = true; still(o); } } far.visible = false; const p = new T.Vector3().setFromMatrixPosition(m); lods.push({ x: p.x, z: p.z, near, far });
    } for (const g of [...Object.values(rough), armFar]) g.dispose(); await pause();
    const top = ['near', 'far'].map((k, i) => { const g = new T.Group(), o = new T.Mesh(ashoka(i || lowPower ? PHONE : FINE, S.CROWN.color), mat.red); g.name = `crown-${k}`; g.userData.together = true; o.name = 'crown'; o.castShadow = o.receiveShadow = true; g.add(o); root.add(g); o.applyMatrix4(place(PILLAR.x, S.CROWN.y, PILLAR.z, Math.PI / 4, 0, 0, S.CROWN.s)); still(o); still(g); return g; }); top[1].visible = false; lods.push({ x: PILLAR.x, z: PILLAR.z, near: top[0], far: top[1], solo: true }); await pause(); }
  more?.(); // 塔都齐了，先淡入，不等草木
  add('rocks', await pause.run(N.rocks(lowPower)), mat.rock); await pause();

  // ---- 草木、贴地的暗影、光 ----
  const p = await pause.run(N.plants(lowPower)); await pause(); reseed(77); const warm = (q) => { const k = .80 + .42 * q; return [k * (1 + .12 * q), k, k * .94]; }, grey = (q) => { const k = .84 + .30 * q; return [k, k, k]; }, stand = (l, lean = .03) => l.map(([x, y, z, s, w = 1], i) => place(x, y, z, i * 2.4 + 1, Math.sin(i * 3.7) * lean, Math.cos(i * 5.1) * lean, [s * w, s, s * w]));
  for (const k of ['bodhi', 'banyan', 'teak', 'palash']) { const t = N[k](lowPower); await pause(); many(`${k}-trunk`, t.trunk, mat.bark, stand(p[k], k === 'teak' ? .04 : .01), { hue: grey }); many(`${k}-leaf`, t.leaf, mat.leaf, stand(p[k], k === 'teak' ? .04 : .01), { hue: warm }); await pause(); }
  many('forest', N.farTree(), mat.leaf, stand(p.far, .05), { cast: false, hue: N.tone }); many('grass', N.tuft(), mat.leaf, stand(p.tufts), { cast: false, hue: warm }); many('litter', N.litter(), mat.leaf, stand(p.fallen, .06), { cast: false, hue: (q) => [.72 + .5 * q, .66 + .5 * q, .6 + .4 * q] }); await pause();
  const spot = (o, k) => [o.x, land(o.x, o.z) + .05, o.z, k, k]; // 树根、石、柱脚、门柱脚下的暗影
  root.add(still(contact([spot(BODHI, 4.2), ...SHADE.map((t) => spot(t, 3.6 * t.s)), ...STONES.map((s) => spot(s, 3.6 * s.r)), [PILLAR.x, STUPA.pave, PILLAR.z, 3.4, 3.4], [SEAT.x, land(SEAT.x, SEAT.z) + .05, SEAT.z, 2.6, 3.2], ...GATES.flatMap((g) => [-1, 1].map((s) => [g.x + s * 1.38 * Math.cos(g.a), STUPA.pave, g.z - s * 1.38 * Math.sin(g.a), 1.7, 1.7])), ...p.teak.concat(p.palash).slice(0, 40).map(([x, y, z, s]) => [x, y + .14, z, 1.5 * s, 1.5 * s])])));
  // 早上的光从东边石栏的空当、东门里斜斜地漏进来，落在绕塔的路上
  const rays = [], n = lowPower ? 14 : 30; for (let i = 0; i < n; i++) { const a = .62 + 1.75 * i / n, r = railAt(a) - .3; for (const y of [.95, 1.7]) rays.push([[r * Math.sin(a), y, r * Math.cos(a)], [0, .42, 0], 7, .035 * (.5 + rnd()) * (30 / n)]); }
  root.add(still(shafts(U, rays)));
  unfold(false); return place3d;
  } catch (e) { root.removeFromParent(); free(); throw e; }
}
