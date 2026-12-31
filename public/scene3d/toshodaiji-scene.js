// 静山寺 · 唐招提寺（#777）的画面：约弘仁元年（810），秋天下午。位置和尺寸只从 shared/toshodaiji.js 读；哪些有依据、哪些是设计见 docs/sutra/places/toshodaiji.md。
// 房子 toshodaiji-wood.js，金堂、讲堂、经藏、宝藏、东塔 toshodaiji-hall.js（Codex 的 T1–T4），地、草木、石 toshodaiji-yard.js，光、天、材质 toshodaiji-look.js。
// 镜头、访客、点地面由 realm.js 做。不放佛像、不放鉴真的像、不点灯。两位比丘（合掌立在前廊、回廊里缓步）在 toshodaiji-monks.js，看不到大家时不画。
import * as T from '../vendor/three.module.min.js';
import { elevation, KONDO, XS, ZS, KODO, CHUMON, NANDAIMON, CORRIDOR, PAGODA, KURA, KAIDAN, YARD, PINES, SEAT, edges } from '../shared/toshodaiji.js';
import { contact } from './foguang-look.js';
import { contacting } from './ground-shadow.js';
import { Batch, flat, place, rnd, reseed } from './foguang-kit.js';
import { rafterForm, eaveTile } from './jingshansong-wood.js';
import { SUN, textures, uniforms, materials, sky, fog } from './toshodaiji-look.js';
import { pacer } from './warm.js';
import * as W from './toshodaiji-wood.js';
import { hall, stores, pagoda, reach3 } from './toshodaiji-hall.js';
import * as N from './toshodaiji-yard.js';
import { createBhikkhus } from './bhikkhu.js';
import { MONKS, THINGS, play } from './toshodaiji-monks.js';

// 立在平地上的：台基、回廊的台、塔、校仓、戒坛、墙。脚下一条接触暗（#787）
const FOOTINGS = (() => {
  const C = CORRIDOR, w = C.aisle + C.out, Y = YARD, out = [{ x: 0, z: 0, hx: KONDO.px + KONDO.ledge, hz: KONDO.pz + KONDO.ledge }], span = (x0, x1, z0, z1) => out.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 }), both = (x0, x1, z0, z1) => { span(x0, x1, z0, z1); span(-x1, -x0, z0, z1); };
  for (const h of [KODO, CHUMON, NANDAIMON]) out.push({ x: 0, z: h.z, hx: h.hw + h.side, hz: h.hd + h.out });
  both(C.from, C.x + w, C.z0 - w, C.z0 + w); both(C.x - w, C.x + w, C.z0 - w, C.z1 + w); both(C.to, C.x + w, C.z1 - w, C.z1 + w);
  out.push({ x: PAGODA.x, z: PAGODA.z, hx: PAGODA.half, hz: PAGODA.half }, { x: KAIDAN.x, z: KAIDAN.z, hx: KAIDAN.half, hz: KAIDAN.half }, ...KURA.map((k) => ({ x: k.x, z: k.z, hx: k.hx - .3, hz: k.hz - .3 })));
  const t = .6, o = Y.wall; span(Y.x0 - o - t, Y.x0 - o + t, Y.z0 - o, NANDAIMON.z); span(Y.x1 + o - t, Y.x1 + o + t, Y.z0 - o, NANDAIMON.z); span(Y.x0 - o, Y.x1 + o, Y.z0 - o - t, Y.z0 - o + t); span(Y.x0 - o, -NANDAIMON.hw, NANDAIMON.z - t, NANDAIMON.z + t); span(NANDAIMON.hw, Y.x1 + o, NANDAIMON.z - t, NANDAIMON.z + t); return out;
})();

// 镜头不钻进墙里、屋顶里
function solids() {
  const out = [], box = (x0, x1, z0, z1, y0, y1) => out.push({ x0, x1, z0, z1, y0, y1 }), both = (x0, x1, z0, z1, y0, y1) => { for (const s of [-1, 1]) box(min(s * x0, s * x1), Math.max(s * x0, s * x1), z0, z1, y0, y1); }, { min } = Math, K = KONDO, L = KODO, C = CORRIDOR, top = K.y + K.column;
  for (let i = 0; i < 5; i++) box(-K.hw - 3.1 + i * 1.95, K.hw + 3.1 - i * 1.95, -K.hd - 3.1 + i * 1.95, K.hd + 3.1 - i * 1.95, top + 1.45 + i * .95, top + 2.6 + i * .95); // 屋顶
  both(XS[6], K.hw + .3, ZS[3] - .3, ZS[3] + .3, 0, top + 1.4); both(K.hw - .3, K.hw + .3, -K.hd, ZS[3], 0, top + 1.4); both(XS[4], K.hw, -K.hd - .3, -K.hd + .3, 0, top + 1.4); box(-K.hw, K.hw, ZS[3] - .2, ZS[3] + .2, K.y + 3.8, top + 1.4); XS.forEach((x) => box(x - .4, x + .4, ZS[4] - .4, ZS[4] + .4, 0, top + 1));
  const lt = L.y + L.column, X = edges(L.bays); for (let i = 0; i < 5; i++) box(-L.hw - 2.45 + min(i, 2) * 1.5, L.hw + 2.45 - min(i, 2) * 1.5, L.z - L.hd - 2.45 + i * 1.8, L.z + L.hd + 2.45 - i * 1.8, lt + .75 + i, lt + 1.9 + i); both(L.hw - .3, L.hw + .3, L.z - L.hd, L.z + L.hd, 0, lt + 1); both(X[5], L.hw, L.z - L.hd - .3, L.z - L.hd + .3, 0, lt + 1); both(X[7], L.hw, L.z + L.hd - .3, L.z + L.hd + .3, 0, lt + 1); box(-L.hw, L.hw, L.z + L.hd - .2, L.z + L.hd + .2, L.y + 3.8, lt + 1);
  for (const g of [CHUMON, NANDAIMON]) { const t = g.y + g.column, e = g === CHUMON ? .4 : 0; for (let i = 0; i < 4; i++) box(-g.hw - 1.7, g.hw + 1.7, g.z - g.hd - 1.5 + i * 1.3, g.z + g.hd + 1.5 - i * 1.3, t + e + .8 + i * .65, t + e + 1.6 + i * .65); both(g.step, g.hw + .3, g.z - .3, g.z + .3, 0, t + 1); both(g.hw - .2, g.hw + .3, g.z - g.hd, g.z + g.hd, 0, t + 1); }
  const h = C.y + C.h, e = C.aisle + 1; for (let i = 0; i < 3; i++) { const q = e - i * 1.4, a = h + .15 + i * .62, b = h + 1.0 + i * .62; both(C.from - .4, C.x, C.z0 - q, C.z0 + q, a, b); both(C.x - q, C.x + q, C.z0 - q, C.z1 + q, a, b); both(C.to, C.x, C.z1 - q, C.z1 + q, a, b); } both(C.from, C.x, C.z0 - .15, C.z0 + .15, 0, h + .6); both(C.x - .15, C.x + .15, C.z0, C.z1, 0, h + .6); both(C.to, C.x, C.z1 - .15, C.z1 + .15, 0, h + .6);
  for (let i = 0; i < 5; i++) { const y = [0, 5.4, 8.8, 12, 15.1][i], w = 3.3 - .33 * i; box(PAGODA.x - w, PAGODA.x + w, PAGODA.z - w, PAGODA.z + w, y, y + 3.7); box(PAGODA.x - w - 1.8, PAGODA.x + w + 1.8, PAGODA.z - w - 1.8, PAGODA.z + w + 1.8, [5, 8.4, 11.6, 14.7, 17.5][i], [5.6, 9, 12.2, 15.3, 18.6][i]); } for (const k of KURA) box(k.x - k.hx - .6, k.x + k.hx + .6, k.z - k.hz - .6, k.z + k.hz + .6, 0, k.floor + 5.2);
  const Y = YARD, w = Y.wall, g = NANDAIMON.hw, t = .6, z = NANDAIMON.z; box(Y.x0 - w - t, Y.x0 - w + t, Y.z0 - w, z, 0, 3); box(Y.x1 + w - t, Y.x1 + w + t, Y.z0 - w, z, 0, 3); box(Y.x0 - w, Y.x1 + w, Y.z0 - w - t, Y.z0 - w + t, 0, 3); box(Y.x0 - w, -g, z - t, z + t, 0, 3); box(g, Y.x1 + w, z - t, z + t, 0, 3); return out;
}

// 先建天、地和光，叫 first 就能走；然后房子，最后草木（realm.js、warm.js）
export async function buildScene({ scene, renderer, lowPower, signal, first, more }) {
  signal?.throwIfAborted(); let tex = null, mat = null; const pause = pacer(signal), root = new T.Group(); root.name = 'toshodaiji';
  const old = { background: scene.background, fog: scene.fog }, free = () => { root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.name === 'contact') o.material.map.dispose(); o.material?.dispose(); }); for (const x of [...Object.values(tex || {}), ...Object.values(mat || {})]) x?.dispose(); };
  try {
  tex = await textures(pause); tex.groundMap = N.groundMap(lowPower); await pause(); { const { map, area } = await pause.run(contacting({ x0: -84, x1: 104, z0: -72, z1: 108 }, FOOTINGS, lowPower ? 512 : 1024)); tex.feet = map; map.userData.area = area; } await pause(); const U = uniforms(tex); mat = materials(tex, U, lowPower); await pause();
  const still = (o) => { if (!o.renderOrder) o.renderOrder = o.name === 'land' ? 2 : /leaf|forest|tuft|hagi/.test(o.name) ? 1 : 0; o.updateMatrix(); o.matrixAutoUpdate = false; return o; }; // 先画房子，再草木、地、天：挡住的不用算
  const add = (name, g, m, cast = true) => { const o = new T.Mesh(g, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; root.add(o); return still(o); };
  const many = (name, g, m, list, { cast = true, hue = null, late = 0, together = null } = {}) => { if (!list.length) return g.dispose(); const o = new T.InstancedMesh(g, m, list.length), c = new T.Color(); o.name = name; list.forEach((q, i) => { o.setMatrixAt(i, q); if (hue) o.setColorAt(i, c.setRGB(...hue(rnd(), q.elements[12], q.elements[14]))); }); o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); if (late) o.userData.late = late; if (together) o.userData.together = together; root.add(o); still(o); };

  // ---- 光：太阳在西南，低 ----
  const hemi = new T.HemisphereLight(0xb4c4d8, 0xbf9a6c, 1.7), sun = new T.DirectionalLight(0xffd6a0, 5.0); sun.position.copy(SUN).multiplyScalar(170).add(new T.Vector3(8, 0, 14)); sun.target.position.set(8, 0, 14); sun.castShadow = true; sun.shadow.mapSize.setScalar(lowPower ? 2048 : 4096); sun.shadow.bias = -.0005; sun.shadow.normalBias = .05;
  Object.assign(sun.shadow.camera, { left: -108, right: 108, top: 62, bottom: -62, near: 20, far: 330 }); root.add(hemi, sun, sun.target);
  const kept = renderer && { on: renderer.shadowMap.enabled, auto: renderer.shadowMap.autoUpdate, type: renderer.shadowMap.type, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure };
  if (renderer) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.10; Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true }); }
  scene.background = null; scene.fog = fog(); scene.add(root);

  add('land', await N.terrain(lowPower, pause), mat.earth, false); await pause(); root.add(still(sky(U)));
  const F = [], K = KONDO, L = KODO, down = (z, at, n, t, half, y) => F.push({ axis: 'z', from: z + at, to: z + at + Math.sign(at) * n * t, y0: y, y1: 0, half, n });
  down(0, K.pz, K.n, K.tread, K.step, K.y); down(0, -K.pz, K.n, K.tread, K.backStep, K.y); down(L.z, L.hd + L.out, L.n, L.tread, L.step, L.y); down(L.z, -L.hd - L.out, L.n, L.tread, L.backStep, L.y); for (const g of [CHUMON, NANDAIMON]) for (const s of [-1, 1]) down(g.z, s * (g.hd + g.out), g.n, g.tread, g.step, g.y);
  scene.userData.ground = { elevation, flights: F, light: { dir: SUN.toArray(), cast: .5, soft: .1 } };
  const monks = createBhikkhus({ monks: MONKS, things: THINGS, play, lowPower, bounce: [.10, .08, .06] }); root.add(monks.group);
  const place3d = {
    root, sun, solids: solids(), npcs: monks.group, pitch: .04, far: 460,
    update(tms, focus) { monks.update(tms, focus); if (focus) { const a = Math.abs(focus.x), v = focus.z - KODO.z, want = a < K.hw && focus.z > -K.hd && focus.z < ZS[3] ? .62 : a < KODO.hw && Math.abs(v) < KODO.hd ? .66 : 1; hemi.intensity += (1.7 * want - hemi.intensity) * .06; } }, // 进了堂里，天光少一些
    dispose() {
      monks.dispose(); root.removeFromParent(); free(); sun.shadow.dispose(); Object.assign(scene, old); delete scene.userData.ground;
      if (kept) { Object.assign(renderer.shadowMap, { enabled: kept.on, autoUpdate: kept.auto, type: kept.type }); renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure; }
    },
  };
  first?.(place3d); await pause(); // 灯、雾、影子、地都定好了，以后不再动

  // ---- 房子：从近到远；一座一组，材质各画一次 ----
  const sharp = async (it) => { try { for (;;) { flat.on = lowPower; const { done } = it.next(); flat.on = false; await pause(); if (done) return; } } finally { flat.on = false; } };
  const KEYS = ['wood', 'roof', 'wall', 'stone', 'floor', 'iron'], build = async (name, ...parts) => { const S = W.site(lowPower); S.iron = new Batch(); for (const f of parts) await sharp(f(S)); for (const k of KEYS) if (S[k].tris) { add(`${name}-${k}`, S[k].build(), mat[k]).userData.together = name; await pause(); } for (const [k, g, m, cast] of [['tri', W.triad(lowPower), mat.wood, true], ['reach', reach3(lowPower), mat.wood, true], ['pair', reach3(lowPower, 0xb15031, 0x82432a, 2), mat.wood, true], ['lite', reach3(true, 0xb15031, 0x82432a, 2), mat.wood, true], ['rafters', rafterForm(), mat.wood, false], ['tiles', eaveTile(lowPower), mat.roof, false]]) many(`${name}-${k}`, g, m, S[k], { cast, together: name }); await pause(); };
  reseed(11); await build('court', (S) => W.gate(S, NANDAIMON), W.precinct, W.chumon, W.corridor, function* (S) { N.stones(S, lowPower); W.platform(S); yield; }); reseed(13); await build('kondo', (S) => hall(S, false));
  more?.(); // 门、回廊、金堂都齐了，先淡入，不等后面的
  reseed(14); await build('kodo', function* (S) { const it = hall(S, true), m = place(0, 0, KODO.z); for (let done = false; !done;) { S.at(m, () => { done = it.next().done; }); if (!done) yield; } }); reseed(15); await build('east', pagoda, stores);

  // ---- 草木、贴地的暗影 ----
  const p = await pause.run(N.plants(lowPower, tex.cloud, tex.groundMap)); reseed(77); const stand = (l, lean = .03) => l.map(([x, y, z, s], i) => place(x, y, z, i * 2.4 + 1, Math.sin(i * 3.7) * lean, Math.cos(i * 5.1) * lean, s)), late = 400, soft = (q) => { const k = .82 + .36 * q; return [k * 1.03, k, k * .95]; };
  { const t = N.pine(lowPower); await pause(); many('pine-trunk', t.trunk, mat.wood, stand(p.pine), { hue: soft, late }); many('pine-leaf', t.leaf, mat.leaf, stand(p.pine), { hue: soft, late }); await pause(); }
  { const t = N.broad(lowPower); await pause(); many('broad-trunk', t.trunk, mat.wood, stand(p.broad), { late }); many('broad-leaf', t.leaf, mat.leaf, stand(p.broad), { late, hue: (q) => (q < .3 ? [.78, .42, .13] : q < .72 ? [.74, .54, .16] : [.62, .23, .10]) }); await pause(); }
  many('hagi', N.hagi(lowPower), mat.leaf, stand(p.hagi), { hue: soft, late }); many('tuft', N.tuft(), mat.leaf, stand(p.tuft, .1), { cast: false, hue: soft, late }); many('forest', N.farTree(), mat.leaf, stand(p.far, .02), { cast: false, late: 900, hue: (q, x) => { const k = .74 + .4 * q, e = q > .8 ? 1 : 0; return [k * (.62 + .5 * e), k * (.66 + .02 * e), k * (.40 - .1 * e)] ; } }); await pause();
  const dots = [...PINES.map((q) => [q.x, .02, q.z, 3.2 * q.s, 3.2 * q.s]), [SEAT.x, .02, SEAT.z, 2 * SEAT.hx + 1.1, 2 * SEAT.hz + 1.2], ...XS.map((x) => [x, K.y + .012, ZS[4], 1.7, 1.7]), ...KURA.map((k) => [k.x, .02, k.z, 2 * k.hx + 2.6, 2 * k.hz + 2.6]), [PAGODA.x, .02, PAGODA.z, 11.5, 11.5], [KAIDAN.x, .02, KAIDAN.z, 11, 11]]; root.add(still(contact(dots)));
  return place3d;
  } catch (e) { root.removeFromParent(); free(); throw e; }
}
