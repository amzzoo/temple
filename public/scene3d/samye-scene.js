// 静山寺 · 桑耶寺（吐蕃，779 年前后）的画面。位置和尺寸只从 shared/samye.js 读；依据、哪些是设计见 docs/sutra/places/samye.md。
// 大殿在 samye-hall.js，院子（墙、门、洲、塔、柳）在 samye-yard.js，拼构件的工具 samye-kit.js，地、河、山、天、光和材质 samye-look.js；这里只管摆在哪里。
// 镜头、访客、点地面由 realm.js 做；不放像：佛堂里的座空着；两位比丘（右绕、看经）在 samye-monks.js，看不到大家时不画。能走的地方膝盖到头顶之间不放东西。
import * as T from '../vendor/three.module.min.js';
import { UTSE, GATE, WALL, LANDS, ISLES, SUNMOON, STUPAS, PILLAR, HEAPS, TREES, elevation } from '../shared/samye.js';
import { createBhikkhus } from './bhikkhu.js';
import { MONKS, THINGS, FLAT, play } from './samye-monks.js';
import { reseed, rnd, span } from './naga-parts.js';
import { BUCKETS, Form, Yard, cloud } from './samye-kit.js';
import { facing, miniStupa, willow } from './samye-yard.js';
import { REACH } from './samye-hall.js';
import * as L from './samye-look.js';

const PI = Math.PI, SLICE = 10; // 建场景分成一小段一小段，每段这么多毫秒，中间让出主线程

export async function buildScene({ scene, renderer, lowPower, signal }) {
  signal?.throwIfAborted(); let since = performance.now(), mat = null; const root = new T.Group(); root.name = 'samye';
  const breathe = async () => { // 中途离开：把做好的拿掉
    if (performance.now() - since < SLICE) return; await new Promise((r) => setTimeout(r)); since = performance.now();
    if (signal?.aborted) { root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); mat?.dispose(); signal.throwIfAborted(); }
  };
  const ground = await L.paint(lowPower ? 512 : 1024, breathe); mat = await L.materials(ground, lowPower, breathe); const { U } = mat, look = { background: scene.background, fog: scene.fog };
  const add = (name, geometry, material, cast = true) => { const m = new T.Mesh(geometry, material); m.name = name; m.castShadow = cast; m.receiveShadow = true; root.add(m); return m; };
  const pose = new T.Object3D(), tone = new T.Color(), many = (name, geometry, material, list, set, cast = false) => { const o = new T.InstancedMesh(geometry, material, list.length); o.name = name; o.castShadow = cast; o.receiveShadow = true; list.forEach((r, i) => { pose.position.set(0, 0, 0); pose.rotation.set(0, 0, 0); pose.scale.setScalar(1); tone.setHex(0xffffff); set(r, i); pose.updateMatrix(); o.setMatrixAt(i, pose.matrix); o.setColorAt(i, tone); }); o.computeBoundingSphere(); root.add(o); return o; };

  // ---- 房子、墙、塔 ----
  reseed(779); const y = new Yard(lowPower), put = async (p, ry, fn) => { await breathe(); y.at(p.x, 0, p.z, ry, fn); }, o = { x: 0, z: 0 };
  await put(o, 0, (q) => q.ground()); await put(o, 0, (q) => q.porch()); await put(o, 0, (q) => q.upper()); await put(o, 0, (q) => q.rampart());
  for (let s = 0; s < 4; s++) { const a = PI / 2 * (1 - s); await put({ x: Math.sin(a) * GATE.x, z: Math.cos(a) * GATE.x }, a, (q) => q.gate(s === 0)); }
  for (const p of LANDS) await put(p, facing(p), (q) => q.land(p)); for (const p of ISLES) await put(p, Math.abs(p.x) > Math.abs(p.z) ? -Math.sign(p.x) * PI / 2 : p.z > 0 ? PI : 0, (q) => q.isle(p)); for (const p of SUNMOON) await put(p, p.z > 0 ? PI : 0, (q) => q.orb(p)); for (const p of STUPAS) await put(p, 0, (q) => q.stupa(p));
  await put(PILLAR, 0, (q) => q.stele()); for (const p of HEAPS) await put(p, 0, (q) => q.heap(p.r));
  for (const k of BUCKETS) { await breathe(); add(k, y[k].done(), mat[k]); }
  // 墙头一百零八座小塔；白塔的方墙上也是一百零八座
  const minis = [], gap = 4.8 / WALL.r; for (let q = 0; q < 4; q++) for (let i = 0; i < 27; i++) { const a = q * PI / 2 + gap + (PI / 2 - gap * 2) * (i + .5) / 27; minis.push([Math.cos(a) * WALL.r, WALL.h + .18, Math.sin(a) * WALL.r, -a, 1]); }
  const white = STUPAS[0], e = white.r - .32; for (let s = 0; s < 4; s++) for (let i = 0; i < 27; i++) { const u = -e + e * 2 * i / 27, [a, b] = [[u, e], [e, -u], [-u, -e], [-e, u]][s]; minis.push([white.x + a, 1.8, white.z + b, 0, .52]); }
  await breathe(); many('mini-stupas', miniStupa(lowPower), mat.lime, minis, ([x, h, z, a, s]) => { pose.position.set(x, h, z); pose.rotation.y = a; pose.scale.setScalar(s); tone.setScalar(span(.86, 1.02)); }, true);

  // ---- 柳 ----
  const wild = []; for (let i = 0; i < 1500 && wild.length < (lowPower ? 32 : 42); i++) { const a = rnd() * PI * 2, r = 68 + rnd() ** 1.6 * 66, x = Math.cos(a) * r, z = Math.sin(a) * r, h = L.land(x, z); if (h < -.2 || h > 5 || x > 60 && Math.abs(z) < (x < 97 ? 17.4 : 24) || x > 62 && z > 0 && x + z * .4 < 128 || cloud(x * .05 + 60, z * .05) < .47 || wild.some((t) => Math.hypot(t.x - x, t.z - z) < 4.6)) continue; wild.push({ x, z, y: h - .1, s: span(.8, 1.3) }); }
  for (const [x, z, s] of [[72, -17.4, 1.05], [76, 17, .95], [82, 19.6, 1.15], [97, -13.5, 1.1], [100, 12.5, 1]]) wild.push({ x, z, s, y: 0 });
  const kinds = [1, 2.6]; for (const [name, list, low] of [['willow', TREES.map((t) => ({ ...t, y: 0 })), lowPower], ['willow-far', wild, true]]) for (const [k, seed] of kinds.entries()) {
    await breathe(); const { bark, leaf } = willow(low, seed), own = list.filter((_, i) => i % 2 === k), set = (t) => { pose.position.set(t.x, t.y, t.z); pose.rotation.y = cloud(t.x * 3, t.z * 3) * 14; pose.scale.setScalar(t.s); };
    many(`${name}-bark${k}`, bark, mat.bark, own, set, true); many(`${name}-leaf${k}`, leaf, mat.leaf, own, (t) => { set(t); tone.setHex([0xffffff, 0xeef4d8, 0xd9e6c4, 0xf6efc4][Math.floor(cloud(t.x, t.z * 2) * 7.9) % 4]); }, true);
  }

  // ---- 地 ----
  await breathe(); add('land', L.terrain(lowPower), mat.soil, false); root.add(L.sky(U), L.river(U));
  const { bare, damp } = ground.userData, blocks = [...LANDS, ...ISLES, ...SUNMOON, ...STUPAS], shut = (x, z) => Math.abs(x) < 25.5 && Math.abs(z) < 18.6 || blocks.some((p) => Math.abs(x - p.x) < p.r + .9 && Math.abs(z - p.z) < p.r + .9) || Math.abs(Math.hypot(x, z) - WALL.r) < 1.2 || Math.abs(x) > 59 && Math.abs(z) < 6 && Math.abs(x) < 67 || Math.abs(z) > 59 && Math.abs(x) < 6 && Math.abs(z) < 67;
  const spots = (n, most, ok) => { const out = []; for (let i = 0; i < n && out.length < most; i++) { const x = span(-64, 112), z = span(-66, 66); if (!shut(x, z) && ok(x, z)) out.push([x, L.land(x, z), z]); } return out; };
  const blade = new Form(); for (let i = 0; i < 5; i++) { const a = i * 1.26, h = .15 + .06 * (i % 3), d = .03 + .04 * (i * 2 % 5), c = Math.cos(a), s = Math.sin(a), P = (t, k) => [c * (d + t * t * .13) - s * k * .02 * (1 - t), t * h, s * (d + t * t * .13) + c * k * .02 * (1 - t)], n = [c * .3, 1, s * .3]; blade.ink(0xffffff, .7).face([P(0, -1), P(0, 1), P(.6, .5), P(.6, -.5)], [c, .4, s], { n: [n, n, n, n] }).ink(0xffffff).face([P(.6, -.5), P(.6, .5), P(1, 0)], [c, .4, s], { n: [n, n, n] }); }
  await breathe(); many('grass', blade.done(), mat.tuft, spots(30000, lowPower ? 600 : 850, (x, z) => bare(x, z) > .8 && damp(x, z) > .6 + rnd() * .1), ([x, h, z]) => { pose.position.set(x, h, z); pose.rotation.y = rnd() * 6.3; pose.scale.setScalar(span(.6, 1.3)); tone.setHex([0xc9bd7a, 0xdcc888, 0xaab06a, 0xd6b877][Math.floor(rnd() * 4)]); });
  const stone = new T.OctahedronGeometry(1, 0), sp = stone.attributes.position; stone.setAttribute('color', new T.BufferAttribute(new Float32Array(sp.count * 3).fill(1), 3)); for (let i = 0; i < sp.count; i++) { const k = .8 + .4 * cloud(sp.getX(i) * 3 + 9, sp.getZ(i) * 3 + sp.getY(i) * 5); sp.setXYZ(i, sp.getX(i) * k, sp.getY(i) * k * .6, sp.getZ(i) * k); } stone.computeVertexNormals();
  await breathe(); many('pebbles', stone, mat.tuft, spots(12000, lowPower ? 300 : 500, (x, z) => bare(x, z) > rnd() * .9), ([x, h, z]) => { const s = .02 + .085 * rnd() ** 3; pose.position.set(x, h + s * .15, z); pose.rotation.set(rnd(), rnd() * 6.3, rnd()); pose.scale.set(s * span(.8, 1.5), s, s); tone.setHex([0x9d8c74, 0x7d7060, 0xb9a88c, 0x8a6f58][Math.floor(rnd() * 4)]); });

  // ---- 光 ----
  await breathe(); const sun = new T.DirectionalLight(0xfff0d6, 5), air = new T.HemisphereLight(0xa9c9ee, 0xb89a70, 2.1); sun.target.position.set(9, 0, 0); sun.position.copy(L.SUN).multiplyScalar(140).add(sun.target.position); sun.castShadow = true; sun.shadow.mapSize.setScalar(lowPower ? 2048 : 4096); sun.shadow.bias = -.0005; sun.shadow.normalBias = .05; sun.shadow.radius = 1.4;
  Object.assign(sun.shadow.camera, { left: -78, right: 78, top: 62, bottom: -62, near: 20, far: 260 }); sun.shadow.camera.updateProjectionMatrix(); root.add(sun, sun.target, air);
  const kept = renderer && { on: renderer.shadowMap.enabled, type: renderer.shadowMap.type, auto: renderer.shadowMap.autoUpdate, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure };
  if (renderer) { Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .95; }
  const flames = L.flames(U), beams = L.beams(U); root.add(flames, beams);
  root.traverse((m) => { if (m.isMesh) { m.renderOrder = m.name === 'sky' ? 4 : m.name === 'river' ? 3 : m.name === 'land' ? 2 : /leaf|grass|pebbles/.test(m.name) ? 1 : m === flames || m === beams ? 5 : 0; m.updateMatrix(); m.matrixAutoUpdate = false; } }); root.updateMatrixWorld(true); // 先画房子和树干，再叶子、地、天：被挡住的不用算
  // 镜头不钻进去的实心处：大殿的墙、天花、四座门楼；院子里的洲和塔照样用网点透开（near-far.js）
  const u = UTSE, solids = [], solid = (x0, x1, z0, z1, y0, y1) => solids.push({ x0, x1, y0, y1, z0, z1 }), i = u.hw - u.t, c = u.core, d = u.core - u.wall, g = u.door + .1, top = 7.6, lintel = 4;
  solid(-u.hw - .6, -i, -u.hw, u.hw, 0, top); solid(-c, -d, -c, c, 0, top); for (const k of [-1, 1]) { const band = (x0, x1, a, b, y0 = 0, y1 = top) => solid(x0, x1, Math.min(k * a, k * b), Math.max(k * a, k * b), y0, y1); band(-u.hw, u.hw, i, u.hw + .6); band(-c, c, d, c); band(i, u.hw + .4, g, u.hw); band(d, c, g, c); band(u.split - .5, u.split + .5, u.bay, c); band(GATE.x - GATE.hd, GATE.x + GATE.hd, GATE.half, GATE.hw, 0, GATE.h); }
  solid(-u.hw, u.hw, -u.hw, u.hw, REACH.CEIL - .35, top); solid(i, u.hw + .4, -g, g, lintel, top); solid(d, c, -g, g, lintel, top); solid(u.hw, u.porch.x1, -u.porch.half, u.porch.half, 6, 7.4); solid(GATE.x - GATE.hd, GATE.x + GATE.hd, -GATE.half, GATE.half, 4.1, GATE.h);
  const s = UTSE.steps; scene.background = null; scene.fog = new T.Fog(L.AIR, 70, 480); scene.userData.ground = { elevation, flights: [{ axis: 'x', from: s.x1, to: UTSE.porch.x1, y0: 0, y1: UTSE.floor, n: s.n, half: s.half }], light: { dir: L.SUN.toArray(), cast: .55, soft: .07 } }; scene.add(root); // 全部做好才放进去
  const monks = createBhikkhus({ monks: MONKS, things: THINGS, play, lowPower, flat: FLAT, bounce: [.26, .20, .13] }); root.add(monks.group);
  return {
    together: (name) => (/^(lime|stone|wood|paint|bema|earth|metal)$/.test(name) ? 'temple' : undefined), // 殿、墙照材料分成几件，要一起出来（realm.js）
    root, solids, npcs: monks.group,
    update(tms, focus) { monks.update(tms, focus); U.clock.value = tms * .001 % 3600; if (focus) { U.peek.value.set(focus.x, focus.y, focus.z, 1); const near = Math.hypot(focus.x, focus.z) < 40; flames.visible = beams.visible = near; } else U.peek.value.w = 0; },
    dispose() {
      monks.dispose(); root.removeFromParent(); root.traverse((m) => { m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose(); m.material?.dispose(); }); sun.shadow.dispose(); mat.dispose(); Object.assign(scene, look); delete scene.userData.ground;
      if (renderer) { Object.assign(renderer.shadowMap, { enabled: kept.on, type: kept.type, autoUpdate: kept.auto }); renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure; }
    },
  };
}
