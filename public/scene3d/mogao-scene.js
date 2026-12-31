// 静山寺 · 敦煌莫高窟（唐代的一段崖面）的画面。位置和尺寸只从 shared/mogao.js 读；依据、哪些是设计见 docs/sutra/places/mogao.md。
// 崖在 mogao-cliff.js，两座窟 mogao-caves.js，壁画 mogao-paint.js，窟檐和栈道 mogao-wood.js，地、河、树 mogao-land.js，光和材质 mogao-look.js；这里只管摆在哪里、进窟时眼睛怎么适应。
// 镜头、访客、点地面由 realm.js 做；不放像：龛和窟中间都空着；两位比丘（供灯、扫沙）在 mogao-monks.js，看不到大家时不画。能走的地方膝盖到头顶之间不放东西。
import * as T from '../vendor/three.module.min.js';
import { C285, C45, CELLS, CELL, FLIGHTS, DECK, TREES, WATER, streamX, elevation } from '../shared/mogao.js';
import { Batch, bx, smooth, reseed, rnd, span, noise, fbm } from './foguang-kit.js';
import { createBhikkhus } from './bhikkhu.js';
import { MONKS, THINGS, FLAT, play } from './mogao-monks.js';
import { Skin, cliff, rockX } from './mogao-cliff.js';
import { cave, LAMPS } from './mogao-caves.js';
import { eave, platforms, walkway, remains } from './mogao-wood.js';
import { land, terrain, stream, stones, pebble, poplar, bush, trodden } from './mogao-land.js';
import { wallPainter } from './mogao-paint.js';
import * as L from './mogao-look.js';

const PI = Math.PI, SLICE = 10; // 建场景分成一小段一小段，每段这么多毫秒，中间让出主线程
const LIGHT = { sun: 4.6, air: 1.75, out: .95, in: 2.75 }; // 太阳、天光；窟外、窟里适应以后的曝光

export async function buildScene({ scene, renderer, lowPower, signal }) {
  signal?.throwIfAborted(); let since = performance.now(), mat = null; const root = new T.Group(); root.name = 'mogao';
  const breathe = async () => { // 中途离开：把做好的拿掉
    if (performance.now() - since < SLICE) return; await new Promise((r) => setTimeout(r)); since = performance.now();
    if (signal?.aborted) { root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); mat?.dispose(); signal.throwIfAborted(); }
  };
  mat = L.materials(lowPower); const { U } = mat, look = { background: scene.background, fog: scene.fog }; await breathe();
  const put = (name, geometry, material, cast = true) => { const m = new T.Mesh(geometry, material); m.name = name; m.castShadow = cast; m.receiveShadow = true; root.add(m); return m; };
  const pose = new T.Object3D(), tone = new T.Color(), many = (name, geometry, material, list, set, cast = false) => { const o = new T.InstancedMesh(geometry, material, list.length); o.name = name; o.castShadow = cast; o.receiveShadow = true; list.forEach((r, i) => { pose.position.set(0, 0, 0); pose.rotation.set(0, 0, 0); pose.scale.setScalar(1); tone.setHex(0xffffff); set(r, i); pose.updateMatrix(); o.setMatrixAt(i, pose.matrix); o.setColorAt(i, tone); }); o.computeBoundingSphere(); root.add(o); return o; };

  // ---- 崖、窟 ----
  const { rock, wall, doors } = await cliff(lowPower, breathe); put('rock', rock.done(), mat.rock); await breathe();
  const rooms = new Skin(); for (const [i, c] of [C285, C45].entries()) { cave(rooms, c, doors[i], lowPower); await breathe(); }
  // ---- 木作、石作 ----
  const wood = new Batch(), tile = new Batch(), rubble = new Batch(), planks = []; for (const c of [C285, C45]) { eave(wood, tile, rooms, c, lowPower); await breathe(); } platforms(wood, rubble); walkway(wood, planks, lowPower); await breathe(); remains(wood, tile, planks, rockX, lowPower); await breathe(); stones(rubble, lowPower); await breathe();
  for (const p of LAMPS) rubble.put(bx(.16, .05, .16, .02), 0x6b4a36, new T.Matrix4().makeTranslation(p.x, p.y - .075, p.z)); // 灯盏
  put('mouths', wall.done(), mat.mural, false); put('caves', rooms.done(), mat.mural); await breathe(); put('wood', wood.build(), mat.wood); await breathe(); put('tile', tile.build(), mat.tile); await breathe(); put('stones', rubble.build(), mat.stone); await breathe();
  const board = bx(1, 1, 1, 0).clone(); board.setAttribute('color', new T.BufferAttribute(new Float32Array(board.attributes.position.count * 3).fill(1), 3)); reseed(12);
  many('planks', board, mat.wood, planks, ([x, y, z, w, d]) => { const along = d > w; pose.position.set(x + (rnd() - .5) * .05, y + (rnd() - .5) * .012, z); pose.rotation.set((rnd() - .5) * .02, (rnd() - .5) * .05 / Math.max(w, 2), (rnd() - .5) * .008); pose.scale.set(w * (along ? 1 : span(.98, 1.03)), .06, d); tone.setHex([0x957c5b, 0x86704f, 0xa28a68, 0x7c674b][Math.floor(rnd() * 4)]); }, true); await breathe();

  // ---- 草木、卵石 ----
  reseed(64); const wild = []; for (let i = 0; i < 900 && wild.length < (lowPower ? 26 : 40); i++) { const z = span(-190, 190), s = rnd() < .5 ? -1 : 1, x = streamX(z) + s * (12 + rnd() ** 1.5 * 34); if (Math.abs(z) < 60 || x < -40 || noise(x * .06, z * .06 + 5) < .5 || wild.some((t) => Math.hypot(t.x - x, t.z - z) < 4)) continue; wild.push({ x, z, s: span(.75, 1.15) }); }
  for (const [name, list, low, kinds] of [['poplar', TREES, lowPower, [1, 2.7]], ['poplar-far', wild, true, [4.1]]]) for (const [k, kind] of kinds.entries()) {
    await breathe(); const { bark, leaf } = poplar(low, kind), own = list.filter((_, i) => i % kinds.length === k), set = (t) => { pose.position.set(t.x, land(t.x, t.z) - .08, t.z); pose.rotation.y = noise(t.x * 3, t.z * 3) * 14; pose.scale.set(t.s, t.s * (.94 + .12 * noise(t.z, t.x)), t.s); };
    many(`${name}-bark${k}`, bark, mat.bark, own, set, true); many(`${name}-leaf${k}`, leaf, mat.leaf, own, (t) => { set(t); tone.setHex([0xffffff, 0xfff0c8, 0xe6efcf][Math.floor(noise(t.x, t.z * 2) * 2.99)]); }, true);
  }
  const clear = (x, z) => x > -44 && !(x < -39 && Math.abs(z - C45.z) < 6) && trodden(x, z) < .25, spots = (n, most, ok) => { const out = []; for (let i = 0; i < n && out.length < most; i++) { const x = span(-46, 74), z = span(-62, 62); if (clear(x, z) && Math.abs(x - streamX(z)) > 5 && ok(x, z)) out.push([x, land(x, z), z]); } return out; };
  await breathe(); many('bush-leaf', bush(lowPower), mat.shrub, spots(9000, lowPower ? 90 : 170, (x, z) => fbm(x * .07 + 9, z * .07) > .56 && (Math.abs(x - 24) > 33 || Math.abs(z - 30) > 24 || noise(x, z) > .8) && x > -36), ([x, h, z]) => { pose.position.set(x, h, z); pose.rotation.y = rnd() * 6.3; pose.scale.setScalar(span(.7, 1.5) * (x > 60 || Math.abs(z) > 56 ? 1.5 : .48)); tone.setHex([0xfff0d0, 0xf0e8c0, 0xffe6bc, 0xe4e4c8][Math.floor(rnd() * 4)]); tone.r *= 1.3; tone.g *= 1.25; tone.b *= 2.4; }, true); // 晒干了的灰黄
  await breathe(); many('pebbles', pebble(), mat.tuft, spots(20000, lowPower ? 420 : 900, (x, z) => fbm(x * .16 + 20, z * .16) > .42 + rnd() * .3 || Math.abs(x - streamX(z)) < 11), ([x, h, z]) => { const s = .02 + .09 * rnd() ** 3; pose.position.set(x, h + s * .15, z); pose.rotation.set(rnd(), rnd() * 6.3, rnd()); pose.scale.set(s * span(.8, 1.5), s, s); tone.setHex([0x9d8c74, 0x7d7060, 0xb9a88c, 0x8a6f58][Math.floor(rnd() * 4)]); });
  await breathe(); put('land', terrain(lowPower), mat.soil, false); await breathe(); const water = L.river(U, stream()), heaven = L.sky(U); root.add(heaven, water);

  // ---- 光 ----
  const sun = new T.DirectionalLight(0xffd6a0, LIGHT.sun), air = new T.HemisphereLight(0xa9bfe0, 0xc79a68, LIGHT.air); sun.target.position.set(-6, 8, 0); sun.position.copy(L.SUN).multiplyScalar(110).add(sun.target.position); sun.castShadow = true; sun.shadow.mapSize.set(lowPower ? 2048 : 4096, lowPower ? 1024 : 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .04; sun.shadow.radius = 1.3;
  Object.assign(sun.shadow.camera, { left: -63, right: 63, top: 33, bottom: -24, near: 10, far: 220 }); sun.shadow.camera.updateProjectionMatrix(); root.add(sun, sun.target, air);
  const kept = renderer && { on: renderer.shadowMap.enabled, type: renderer.shadowMap.type, auto: renderer.shadowMap.autoUpdate, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure };
  if (renderer) { Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = LIGHT.out; }
  const beams = [L.shafts(U), L.motes(U, lowPower), L.flames(U)]; root.add(...beams);
  root.traverse((m) => { if (m.isMesh || m.isPoints) { m.renderOrder = m === heaven ? 4 : m === water ? 3 : m.name === 'land' || m.name === 'rock' ? 2 : /leaf|pebbles/.test(m.name) ? 1 : beams.includes(m) ? 5 : 0; m.updateMatrix(); m.matrixAutoUpdate = false; } }); root.updateMatrixWorld(true);

  // 镜头不钻进去的实心处：崖、两座窟的四壁和顶、屋顶
  const solids = [], solid = (x0, x1, z0, z1, y0, y1) => solids.push({ x0, x1, y0, y1, z0, z1 }), west = -70;
  for (const c of [C285, C45]) {
    const { z, y } = c, t = .1, top = y + c.top + 3, h = c.half - t, f = c.fore.half - t, p = c.pass.half - .05, wide = c.half + 2;
    solid(west, c.back + t, z - wide, z + wide, y - .3, top); solid(c.way - t, c.hall + t, z - wide, z - p, y, top); solid(c.way - t, c.hall + t, z + p, z + wide, y, top); solid(c.way - t, c.hall + t, z - p, z + p, y + c.pass.h - .08, top);
    for (const s of [-1, 1]) { const side = (x0, x1, a, b, y0 = y) => solid(x0, x1, Math.min(z + s * a, z + s * b), Math.max(z + s * a, z + s * b), y0, top); side(c.hall, c.front + .1, f, wide); if (c === C285) side(c.back, c.way, c.half + .1, wide, y + CELL.h - .1); else side(c.back, c.way, h, wide); if (c === C285) { side(c.back, c.way, c.half + CELL.depth - .1, wide); let x = c.way; for (const q of [...CELLS.filter((q) => q.s === s), { x: c.back - CELL.half }]) { side(q.x + CELL.half, x, c.half + .1, wide); x = q.x - CELL.half; } } }
    solid(c.back, c.way, z - wide, z + wide, y + c.wall + .55, top); solid(c.hall, c.front, z - wide, z + wide, y + c.fore.h - .1, top); solid(c.front, c.porch + 1.35, z - 3.7, z + 3.7, y + c.column + .55, y + c.column + 1.9);
    solid(west, c.front + .2, z - wide - .1, z - c.fore.half + .1, y, top); solid(west, c.front + .2, z + c.fore.half - .1, z + wide + .1, y, top);
  }
  solid(west, -49.75, -60, C285.z - C285.half - 2, -2, 30); solid(west, -49.75, C285.z + C285.half + 2, C45.z - C45.half - 2, -2, 30); solid(west, -49.4, C45.z + C45.half + 2, 60, -2, 30); solid(west, -49.75, -60, 60, 15.5, 40); solid(west, -49.75, C285.z - 6, C285.z + 6, -2, 7.7); solid(west, -49.75, C45.z - 6, C45.z + 6, 8, 40);
  const shade = new T.Color(L.AIR); scene.background = null; scene.fog = new T.Fog(L.AIR, 80, 620);
  const deck = { axis: 'z', half: (DECK.x1 - DECK.x0) / 2 }; scene.userData.ground = { elevation, flights: [...FLIGHTS.map((f) => ({ ...deck, ...f, n: f.n })), { axis: 'x', from: C45.steps.x1, to: C45.edge, y0: 0, y1: C45.y, n: C45.steps.n, half: C45.steps.half }], light: { dir: L.SUN.toArray(), cast: .5, soft: .09 } }; scene.add(root); // 全部做好才放进去

  // 进窟：眼睛慢慢适应。窟里的光是着色器自己算的，不跟着太阳变；曝光加大、太阳和天光收小，门外就只亮一点点，人也不会在暗处发光
  let eye = 0, last = null, painter = wallPainter(lowPower ? .5 : 1), walls = null; const inside = (p) => { let k = 0; for (const c of [C285, C45]) if (Math.abs(p.z - c.z) < c.half + 1.2 && p.y > c.y - .6 && p.y < c.y + 5.5) k = Math.max(k, smooth(-49.4, c.way - .4, p.x)); return k; };
  const adapt = (k) => { eye = k; const dim = 1 - .6 * k; sun.intensity = LIGHT.sun * dim; air.intensity = LIGHT.air * dim; U.day.value = dim; scene.fog.color.copy(shade).multiplyScalar(dim); if (renderer) renderer.toneMappingExposure = LIGHT.out + (LIGHT.in - LIGHT.out) * k; };
  const monks = createBhikkhus({ monks: MONKS, things: THINGS, play, lowPower, flat: FLAT, bounce: [.24, .17, .10], gain: (x, z) => (Math.abs(z - C45.z) < C45.half + 1 ? 1 - (.62 - .30 * eye) * smooth(-48.2, -52.4, x) : 1) }); root.add(monks.group); // 进了窟，外面看进去也暗下来
  return {
    first: /^(rock|mouths|caves|land|sky|river|stones|planks)$/, together: (name) => (/^(wood|tile)$/.test(name) ? 'eaves' : undefined), // 崖和洞口一起先出，不然洞口是一片天；窟檐的木、瓦一起（realm.js）
    root, solids, npcs: monks.group,
    update(tms, focus) {
      monks.update(tms, focus);
      const dt = last === null ? 9 : Math.min(9, Math.max(0, (tms - last) * .001)); last = tms; U.clock.value = tms * .001 % 3600;
      if (painter?.step(lowPower ? 3 : 4)) { walls = L.wallTexture(painter, lowPower); mat.own.push(walls); U.walls.value = walls; painter = null; } else if (walls && U.done.value < 1) U.done.value = Math.min(1, U.done.value + dt * 1.5); // 壁画：进来以后每一格画一点，画好了才淡入
      if (focus) { U.peek.value.set(focus.x, focus.y, focus.z, 1); const to = inside(focus); adapt(to + (eye - to) * Math.exp(-dt / (to > eye ? 1.5 : .6))); for (const o of beams) o.visible = focus.x < -40; } else U.peek.value.w = 0;
    },
    get painted() { return U.done.value === 1; },
    dispose() {
      monks.dispose(); root.removeFromParent(); root.traverse((m) => { m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose(); m.material?.dispose(); }); sun.shadow.dispose(); mat.dispose(); painter = null; Object.assign(scene, look); delete scene.userData.ground;
      if (renderer) { Object.assign(renderer.shadowMap, { enabled: kept.on, type: kept.type, autoUpdate: kept.auto }); renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure; }
    },
  };
}
export { WATER, rockX };
