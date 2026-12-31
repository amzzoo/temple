// 静山寺 · 五台山佛光寺的画面：山门、院落、石经幢、窑室的门洞、三十七级陡阶、高台、东大殿（857）、祖师塔、山和松林。
// 位置和尺寸只从 shared/foguang.js 读；哪些有来源、哪些是设计见 docs/sutra/places/foguang.md。
// 光和材质在 foguang-look.js；东大殿的构件在 foguang-hall.js；其余在 foguang-yard.js。镜头、访客、点地面由 realm.js 做；两位比丘（扫阶、经行）在 foguang-monks.js，看不到大家时不画；佛坛上只留座。
import * as T from '../vendor/three.module.min.js';
import { buildFoguang, elevation, KILN, MID, STAIR, STEP1, HALL, FLOOR, TOP, COLUMN, LINES, ROWS, PILLAR857, PILLAR877, PINES, PAGODA, BASES } from '../shared/foguang.js';
import { SUN, textures, uniforms, look, sky, fog, contact } from './foguang-look.js';
import * as H from './foguang-hall.js';
import * as Y from './foguang-yard.js';
import { place, round, rnd, reseed } from './foguang-kit.js';
import { pacer } from './warm.js';
import { createBhikkhus } from './bhikkhu.js';
import { MONKS, THINGS, play } from './foguang-monks.js';

const PI = Math.PI;
export async function buildScene({ scene, renderer, lowPower, signal, first }) {
  signal?.throwIfAborted();
  const pause = pacer(signal), tex = await pause.run(textures()), U = uniforms(tex), root = new T.Group(); root.name = 'foguang'; scene.add(root);
  const old = { background: scene.background, fog: scene.fog }; scene.background = null; scene.fog = fog();
  const kept = renderer && { on: renderer.shadowMap.enabled, auto: renderer.shadowMap.autoUpdate, type: renderer.shadowMap.type };
  if (renderer) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true }); }

  // ---- 光：斜阳、天光、地上映回来的暖光 ----
  const hemi = new T.HemisphereLight(0xc8d0d4, 0xb08d64, 2.1), sun = new T.DirectionalLight(0xffe4c2, 3.8); sun.position.copy(SUN).multiplyScalar(120).add(new T.Vector3(4, 0, 0)); sun.target.position.set(4, 0, 0);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(lowPower ? 2048 : 4096); sun.shadow.bias = -.0005; sun.shadow.normalBias = .045; Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 52, bottom: -34, near: 10, far: 250 }); root.add(hemi, sun, sun.target);

  const bump = (k) => (lowPower ? null : tex[k + 'N']);
  const mat = {
    wood: look(U, { kind: 'wood', map: tex.wood, normal: bump('wood'), scale: .8, bump: .7, rough: .82, detail: .9 }), roof: look(U, { kind: 'roof', map: tex.cloud, scale: .5, rough: .88, detail: .3, occ: false }),
    wall: look(U, { kind: 'wall', map: tex.cloud, normal: tex.cloudN, scale: .5, bump: .5, rough: .95, detail: .2 }), stone: look(U, { kind: 'stone', map: tex.cloud, normal: tex.cloudN, scale: .9, rough: .92, detail: .45 }), masonry: look(U, { kind: 'stone', map: tex.stone || tex.cloud, normal: bump('stone'), scale: .42, bump: 1.4, rough: .95, occ: false }),
    brick: look(U, { kind: 'brick', map: tex.brick || tex.cloud, normal: bump('brick'), scale: .62, bump: .35, detail: .5, rough: .95 }), paving: look(U, { kind: 'stone', map: tex.tile, normal: bump('tile'), scale: 1 / 1.4, bump: .5, rough: .9, detail: .9 }), rock: look(U, { kind: 'stone', map: tex.paving || tex.cloud, normal: bump('paving'), scale: .16, bump: 1.6, rough: .97, occ: false }), coffer: look(U, { kind: 'wood', map: tex.coffer, normal: bump('coffer'), scale: 1 / 1.2, bump: .8, detail: 1 }),
    earth: look(U, { kind: 'earth', map: tex.ground || tex.cloud, normal: bump('ground'), scale: .47, bump: .4, rough: .97, occ: false, detail: .45 }), leaf: look(U, { map: tex.leaf, alpha: .42, rough: .9, occ: false, side: T.DoubleSide }), iron: new T.MeshStandardMaterial({ color: 0x39332d, roughness: .6, metalness: .5 }),
  };
  const add = (name, g, m, { x = 0, y = 0, z = 0, cast = true, get = true } = {}) => { const o = new T.Mesh(g, m); o.name = name; o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = get; root.add(o); return o; };
  const many = (name, g, m, list, { cast = true, tint = 0, hue = null } = {}) => { const o = new T.InstancedMesh(g, m, list.length), c = new T.Color(); o.name = name; list.forEach((q, i) => { o.setMatrixAt(i, q); if (tint) o.setColorAt(i, hue ? c.setRGB(...hue(rnd(), q.elements[12], q.elements[14])) : c.setScalar(1 - tint / 2 + rnd() * tint)); }); o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); root.add(o); return o; };


  // ---- 山、院落 ----
  root.add(sky(U)); await pause(); add('land', Y.terrain(lowPower), mat.earth, { cast: false }); await pause(); add('cliff', Y.cliff(), mat.rock); await pause(); add('grounds', Y.grounds(), mat.earth, { cast: false }); await pause(); add('paths', Y.paths(), mat.stone, { cast: false }); first?.();
  await pause(); add('steps', Y.steps(), mat.stone); await pause(); add('walls', Y.walls(), mat.masonry); await pause(); add('bricks', Y.bricks(), mat.brick); await pause(); add('kiln-doors', Y.kilnBacks(), mat.wood, { cast: false });
  await pause(); const h = await pause.run(Y.houses(lowPower)); await pause(); add('house-wood', h.wood, mat.wood); await pause(); add('house-roof', h.tiles, mat.roof); await pause(); add('house-stone', h.stone, mat.stone); await pause(); add('house-wall', h.wall, mat.wall);
  await pause(); add('pillars', await pause.run(Y.pillars()), mat.stone); await pause(); add('pagoda', Y.pagoda(), mat.stone);
  await pause();
  const trees = Y.forest(lowPower ? 420 : 900), nearPine = Y.pine(lowPower ? 200 : 430, 3, 1), stand = (l) => l.map(([x, y, z, s], i) => place(x, y, z, i * 2.4, 0, 0, s));
  await pause(); many('pine-trunk', nearPine.trunk, mat.wood, stand(trees.near)); await pause(); many('pine-leaf', nearPine.leaf, mat.leaf, stand(trees.near), { tint: .2 }); await pause(); many('weeds', Y.grass(), mat.leaf, stand(Y.weeds(lowPower ? 260 : 700)), { cast: false, tint: 1, hue: (q) => [1.5 + q * 1.3, 1.45 + q * .6, .9] }); await pause(); many('forest', Y.spruce(), mat.leaf, trees.far.map(Y.treeShape), { cast: false, tint: 1, hue: (q, x, z) => Y.treeTone(x, z, q) });

  await pause();

  // ---- 东大殿 ----
  const at = { x: HALL.x, y: FLOOR, z: 0 }, up = (x, z) => COLUMN + H.rise(x, z);
  reseed(99); await pause(); add('hall-timber', H.timber(), mat.wood, at); await pause(); add('hall-masonry', H.masonry(), mat.wall, at); await pause(); add('hall-plinth', H.plinth(), mat.stone, at); await pause(); add('hall-floor', H.floors(), mat.paving, { ...at, cast: false }); await pause(); add('hall-ceiling', H.ceiling(), mat.coffer, at); await pause(); add('hall-boards', H.boards(), mat.wood, at); await pause(); add('hall-roof', H.roof(lowPower), mat.roof, at);
  const outer = [], inner = [], heads = [], corners = [], mids = [], world = (x, y, z, ry = 0, sy = 1) => place(HALL.x + x, FLOOR + y, z, ry, 0, 0, [1, sy, 1]); // 局部 x 正向转到朝外
  const X = ROWS.map((x) => x - HALL.x), hx = HALL.hx, hz = HALL.hz, turn = (nx, nz) => Math.atan2(-nz, nx);
  X.forEach((x, i) => LINES.forEach((z, k) => { const ex = i === 0 || i === 4, ez = k === 0 || k === 7, tall = up(x, z); if (ex || ez) { outer.push(world(x, 0, z, 0, tall / COLUMN)); if (ex && ez) corners.push(world(x, tall, z, turn(Math.sign(x), Math.sign(z)) + PI / 4)); else heads.push(world(x, tall, z, ex ? turn(Math.sign(x), 0) : turn(0, Math.sign(z)))); return; }
    if (i === 2 && k > 1 && k < 6) return; inner.push(world(x, 0, z)); const cx = i === 2 ? 0 : -Math.sign(x), cz = k === 1 ? 1 : k === 6 ? -1 : 0; if (i === 2) mids.push(world(x, COLUMN, z, turn(0, cz))); else mids.push(world(x, COLUMN, z, turn(cx, 0))); if (i !== 2 && cz) mids.push(world(x, COLUMN, z, turn(0, cz)), world(x, COLUMN, z, turn(cx, cz))); }));
  const between = []; for (const s of [-1, 1]) { LINES.slice(0, 7).forEach((z, i) => { const m = (z + LINES[i + 1]) / 2; between.push(world(s * hx, up(hx, m), m, turn(s, 0))); }); X.slice(0, 4).forEach((x, i) => { const m = (x + X[i + 1]) / 2; between.push(world(m, up(m, hz), s * hz, turn(0, s))); }); }
  await pause(); const S = H.sets(lowPower); await pause(); many('column', H.column(.54, lowPower), mat.wood, outer, { tint: .16 }); await pause(); many('inner-column', H.column(.57, lowPower), mat.wood, inner, { tint: .16 }); await pause(); many('base', H.base(lowPower), mat.stone, [...outer, ...inner].map((m) => { const p = new T.Vector3().setFromMatrixPosition(m); return place(p.x, p.y, p.z); }));
  await pause(); many('bracket', S.head, mat.wood, heads, { tint: .2 }); await pause(); many('bracket-mid', S.mid, mat.wood, between, { tint: .2 }); await pause(); many('bracket-corner', S.corner, mat.wood, corners, { tint: .1 }); await pause(); many('bracket-inner', S.inner, mat.wood, mids, { tint: .2 });
  const shift = new T.Matrix4().makeTranslation(HALL.x, FLOOR, 0); await pause(); many('rafter', H.rafter(lowPower), mat.wood, H.rafters().map((m) => m.premultiply(shift)), { tint: .24 });
  const ridge = H.roofY(0, 0) - .15, tail = 1.5 * 17 * .298 + 1; await pause(); many('chiwei', H.chiwei(), mat.roof, [-1, 1].map((s) => world(0, ridge, s * tail, s * PI / 2)));
  await pause(); many('nail', new T.ConeGeometry(.036, .03, 5, 1, true).rotateX(PI / 2), mat.iron, H.nails().map(([x, y, z]) => { const s = LINES.some((l) => Math.abs(z - l - .69) < .02) ? 1 : -1; return world(x, y, z, s > 0 ? 0 : PI); }), { cast: false });

  // ---- 贴地的暗影：柱脚、墙脚、幢、松、塔 ----
  const pads = [...outer, ...inner].map((m) => { const p = new T.Vector3().setFromMatrixPosition(m); return [p.x, FLOOR, p.z, 2.1, 2.1]; });
  pads.push([PILLAR857.x, TOP, 0, 2.9, 2.9], [PILLAR877.x, .06, PILLAR877.z, 3.6, 3.6], [PAGODA.x, TOP, PAGODA.z, 6.4, 6.4], ...PINES.map((p) => [p.x, TOP, p.z, 2.4, 2.4]), ...BASES.map((b) => [b.x, 1.33, b.z, 2.5, 2.5])); for (const s of [-1, 1]) pads.push([HALL.x, FLOOR, s * hz, 21, 3.4], [ROWS[0] - 2, TOP, s * 11, 1.6, 21]); pads.push([ROWS[4], FLOOR, 0, 3.4, 40], [ROWS[2] + 1.4, FLOOR, 0, 12.5, 33]);
  root.add(contact(pads));

  // 近的先画：后面被挡住的不用上色（three 自己是照材质的先后排，天、地先画了又全被盖住）。大片的地、殿里的地和天花排在房子后面，镂空的叶子再后面，天最后；画面不变
  const LATE = { 'hall-ceiling': 56, 'hall-floor': 57, cliff: 58, paths: 59, grounds: 60, land: 62, 'pine-leaf': 80, weeds: 81, forest: 82, sky: 90 }, sorted = [], box = new T.Box3(), one = new T.Matrix4();
  for (const o of root.children) {
    if (!o.isMesh || o.material.transparent) continue; if (LATE[o.name]) { o.renderOrder = LATE[o.name]; continue; }
    const g = o.geometry, boxes = []; g.computeBoundingBox();
    if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, one); boxes.push(box.copy(g.boundingBox).applyMatrix4(one).clone()); } else boxes.push(g.boundingBox.clone().translate(o.position));
    sorted.push([o, boxes]);
  }
  const from = new T.Vector3(1e9, 0, 0), nearFirst = (eye) => { if (from.distanceToSquared(eye) < .25) return; from.copy(eye); for (const [o, boxes] of sorted) { let d = 200; for (const b of boxes) d = Math.min(d, b.distanceToPoint(eye)); o.renderOrder = d / 4; } }; // 镜头走开半米才重排

  root.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true); if (renderer) renderer.shadowMap.needsUpdate = true;
  // 看得见的踏步：访客踩在那一级上，影子照着折（ground-shadow.js）
  const front = HALL.x - HALL.hx - HALL.out;
  scene.userData.ground = { elevation, flights: [
    { axis: 'x', from: STEP1.x0, to: STEP1.x1, y0: 0, y1: MID.y, n: STEP1.n, half: STEP1.half },
    { axis: 'x', from: KILN.stepX, to: KILN.x0, y0: MID.y, y1: KILN.y, n: KILN.steps, half: STAIR.half },
    { axis: 'x', from: STAIR.x0, to: STAIR.x0 + STAIR.n * STAIR.tread, y0: KILN.y, y1: TOP, n: STAIR.n, half: STAIR.half },
    { axis: 'x', from: front - HALL.steps * .35, to: front, y0: TOP, y1: FLOOR, n: HALL.steps, half: HALL.stepHalf },
  ] };
  // 镜头不钻进窑室的砖里（门洞的券顶、两边的砖墙），也不隔着东大殿的门扇、窗、山墙、后墙看人
  const walls = Object.entries(buildFoguang().blocks).filter(([k]) => /^(door|window|gable)/.test(k)).map(([, p]) => { const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); return { x0: Math.min(...xs) + .3, x1: Math.max(...xs) - .3, z0: Math.min(...zs) + .3, z1: Math.max(...zs) - .3, y0: FLOOR, y1: FLOOR + 4.4 }; });
  walls.push({ x0: ROWS[4] - .3, x1: ROWS[4] + .3, z0: -hz, z1: hz, y0: FLOOR, y1: FLOOR + 5 });
  const kiln = { x0: KILN.x0, x1: KILN.x1, y1: KILN.y + 4.1 }, solids = [{ ...kiln, y0: KILN.y + 3.55, z0: -KILN.half, z1: KILN.half }, ...[-1, 1].map((s) => ({ ...kiln, y0: KILN.y, z0: s < 0 ? -KILN.half : 1.6, z1: s < 0 ? -1.6 : KILN.half })), ...walls];
  const base = hemi.intensity, monks = createBhikkhus({ monks: MONKS, things: THINGS, play, lowPower, bounce: [.10, .08, .06] }); root.add(monks.group);
  return {
    root, sun, solids, npcs: monks.group,
    update(tms, focus, camera) {
      monks.update(tms, focus); if (camera) nearFirst(camera.position);
      if (!focus) { U.ambK.value = 1; hemi.intensity = base; return; }
      // 访客走进殿里：照访客的天光暗下来；殿本身的明暗在材质里算，乘回去，不跟着变
      const d = Math.min(1, Math.max(0, (focus.x - ROWS[0] + .6) / 3)) * (Math.abs(focus.z) < hz ? 1 : 0), k = 1 - .35 * d; hemi.intensity = base * k; U.ambK.value = 1 / k;
    },
    dispose() {
      monks.dispose(); delete scene.userData.ground; root.removeFromParent(); root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material) { if (o.name === 'contact') o.material.map.dispose(); o.material.dispose(); } }); sun.shadow.dispose();
      for (const x of [...Object.values(tex), ...Object.values(mat)]) x.dispose(); Object.assign(scene, old); if (kept) Object.assign(renderer.shadowMap, { enabled: kept.on, autoUpdate: kept.auto, type: kept.type });
    },
  };
}
