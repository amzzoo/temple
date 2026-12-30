// 静山寺 · 五台山佛光寺的画面：山门、院落、石经幢、窑室的门洞、三十七级陡阶、高台、东大殿（857）、祖师塔、山和松林。
// 位置和尺寸只从 shared/foguang.js 读；哪些有来源、哪些是设计见 docs/sutra/places/foguang.md。
// 光和材质在 foguang-look.js；东大殿的构件在 foguang-hall.js；其余在 foguang-yard.js。镜头、访客、点地面由 realm.js 做；人物还没有做，佛坛上只留座。
import * as T from '../vendor/three.module.min.js';
import { HALL, FLOOR, TOP, COLUMN, LINES, ROWS, PILLAR857, PILLAR877, PINES, PAGODA, BASES } from '../shared/foguang.js';
import { SUN, textures, uniforms, look, sky, fog, contact } from './foguang-look.js';
import * as H from './foguang-hall.js';
import * as Y from './foguang-yard.js';
import { place, round, rnd, reseed } from './foguang-kit.js';

const PI = Math.PI;
export async function buildScene({ scene, renderer, lowPower, signal }) {
  signal?.throwIfAborted();
  const tex = textures(), U = uniforms(tex), root = new T.Group(); root.name = 'foguang'; scene.add(root);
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
  const many = (name, g, m, list, { cast = true, tint = 0, hue = null } = {}) => { const o = new T.InstancedMesh(g, m, list.length), c = new T.Color(); o.name = name; list.forEach((q, i) => { o.setMatrixAt(i, q); if (tint) o.setColorAt(i, hue ? c.setHSL(0, 0, 1).setRGB(...hue(rnd())) : c.setScalar(1 - tint / 2 + rnd() * tint)); }); o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); root.add(o); return o; };

  const pause = async () => { if (renderer) await new Promise((r) => setTimeout(r)); signal?.throwIfAborted(); }; // 做一段让一让，画面不卡住

  // ---- 山、院落 ----
  root.add(sky(U)); add('land', Y.terrain(lowPower), mat.earth, { cast: false }); add('cliff', Y.cliff(), mat.rock); add('grounds', Y.grounds(), mat.earth, { cast: false }); add('paths', Y.paths(), mat.stone, { cast: false });
  add('steps', Y.steps(), mat.stone); add('walls', Y.walls(), mat.masonry); add('bricks', Y.bricks(), mat.brick); add('kiln-doors', Y.kilnBacks(), mat.wood, { cast: false });
  await pause(); const h = Y.houses(lowPower); add('house-wood', h.wood, mat.wood); add('house-roof', h.tiles, mat.roof); add('house-stone', h.stone, mat.stone); add('house-wall', h.wall, mat.wall);
  add('pillars', Y.pillars(), mat.stone); add('pagoda', Y.pagoda(), mat.stone);
  await pause();
  const trees = Y.forest(lowPower ? 420 : 900), nearPine = Y.pine(lowPower ? 200 : 430, 3, 1), stand = (l) => l.map(([x, y, z, s], i) => place(x, y, z, i * 2.4, 0, 0, s));
  many('pine-trunk', nearPine.trunk, mat.wood, stand(trees.near)); many('pine-leaf', nearPine.leaf, mat.leaf, stand(trees.near), { tint: .2 }); many('weeds', Y.grass(), mat.leaf, stand(Y.weeds(lowPower ? 260 : 700)), { cast: false, tint: 1, hue: (q) => [1.5 + q * 1.3, 1.45 + q * .6, .9] }); many('forest', Y.spruce(), mat.leaf, stand(trees.far), { cast: false, tint: 1, hue: (q) => (q < .72 ? [.7 + q * .5, .75 + q * .4, .8] : q < .9 ? [2.1, 1.35, .7] : [2.6, 1.05, .5]) });

  await pause();

  // ---- 东大殿 ----
  const at = { x: HALL.x, y: FLOOR, z: 0 }, up = (x, z) => COLUMN + H.rise(x, z);
  reseed(99); add('hall-timber', H.timber(), mat.wood, at); add('hall-masonry', H.masonry(), mat.wall, at); add('hall-plinth', H.plinth(), mat.stone, at); add('hall-floor', H.floors(), mat.paving, { ...at, cast: false }); add('hall-ceiling', H.ceiling(), mat.coffer, at); add('hall-boards', H.boards(), mat.wood, at); add('hall-roof', H.roof(lowPower), mat.roof, at);
  const outer = [], inner = [], heads = [], corners = [], mids = [], world = (x, y, z, ry = 0, sy = 1) => place(HALL.x + x, FLOOR + y, z, ry, 0, 0, [1, sy, 1]); // 局部 x 正向转到朝外
  const X = ROWS.map((x) => x - HALL.x), hx = HALL.hx, hz = HALL.hz, turn = (nx, nz) => Math.atan2(-nz, nx);
  X.forEach((x, i) => LINES.forEach((z, k) => { const ex = i === 0 || i === 4, ez = k === 0 || k === 7, tall = up(x, z); if (ex || ez) { outer.push(world(x, 0, z, 0, tall / COLUMN)); if (ex && ez) corners.push(world(x, tall, z, turn(Math.sign(x), Math.sign(z)) + PI / 4)); else heads.push(world(x, tall, z, ex ? turn(Math.sign(x), 0) : turn(0, Math.sign(z)))); return; }
    if (i === 2 && k > 1 && k < 6) return; inner.push(world(x, 0, z)); const cx = i === 2 ? 0 : -Math.sign(x), cz = k === 1 ? 1 : k === 6 ? -1 : 0; if (i === 2) mids.push(world(x, COLUMN, z, turn(0, cz))); else mids.push(world(x, COLUMN, z, turn(cx, 0))); if (i !== 2 && cz) mids.push(world(x, COLUMN, z, turn(0, cz)), world(x, COLUMN, z, turn(cx, cz))); }));
  const between = []; for (const s of [-1, 1]) { LINES.slice(0, 7).forEach((z, i) => { const m = (z + LINES[i + 1]) / 2; between.push(world(s * hx, up(hx, m), m, turn(s, 0))); }); X.slice(0, 4).forEach((x, i) => { const m = (x + X[i + 1]) / 2; between.push(world(m, up(m, hz), s * hz, turn(0, s))); }); }
  await pause(); const S = H.sets(lowPower); many('column', H.column(.54, lowPower), mat.wood, outer, { tint: .16 }); many('inner-column', H.column(.57, lowPower), mat.wood, inner, { tint: .16 }); many('base', H.base(lowPower), mat.stone, [...outer, ...inner].map((m) => { const p = new T.Vector3().setFromMatrixPosition(m); return place(p.x, p.y, p.z); }));
  many('bracket', S.head, mat.wood, heads, { tint: .2 }); many('bracket-mid', S.mid, mat.wood, between, { tint: .2 }); many('bracket-corner', S.corner, mat.wood, corners, { tint: .1 }); many('bracket-inner', S.inner, mat.wood, mids, { tint: .2 });
  const shift = new T.Matrix4().makeTranslation(HALL.x, FLOOR, 0); many('rafter', H.rafter(lowPower), mat.wood, H.rafters().map((m) => m.premultiply(shift)), { tint: .24 });
  const ridge = H.roofY(0, 0) - .15, tail = 1.5 * 17 * .298 + 1; many('chiwei', H.chiwei(), mat.roof, [-1, 1].map((s) => world(0, ridge, s * tail, s * PI / 2)));
  many('nail', new T.ConeGeometry(.036, .03, 5, 1, true).rotateX(PI / 2), mat.iron, H.nails().map(([x, y, z]) => { const s = LINES.some((l) => Math.abs(z - l - .69) < .02) ? 1 : -1; return world(x, y, z, s > 0 ? 0 : PI); }), { cast: false });

  // ---- 贴地的暗影：柱脚、墙脚、幢、松、塔 ----
  const pads = [...outer, ...inner].map((m) => { const p = new T.Vector3().setFromMatrixPosition(m); return [p.x, FLOOR, p.z, 2.1, 2.1]; });
  pads.push([PILLAR857.x, TOP, 0, 2.9, 2.9], [PILLAR877.x, .06, PILLAR877.z, 3.6, 3.6], [PAGODA.x, TOP, PAGODA.z, 6.4, 6.4], ...PINES.map((p) => [p.x, TOP, p.z, 2.4, 2.4]), ...BASES.map((b) => [b.x, 1.33, b.z, 2.5, 2.5])); for (const s of [-1, 1]) pads.push([HALL.x, FLOOR, s * hz, 21, 3.4], [ROWS[0] - 2, TOP, s * 11, 1.6, 21]); pads.push([ROWS[4], FLOOR, 0, 3.4, 40], [ROWS[2] + 1.4, FLOOR, 0, 12.5, 33]);
  root.add(contact(pads));

  root.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true); if (renderer) renderer.shadowMap.needsUpdate = true;
  const base = hemi.intensity;
  return {
    root, sun,
    update(_tms, focus) {
      if (!focus) { U.ambK.value = 1; hemi.intensity = base; return; }
      // 访客走进殿里：照访客的天光暗下来；殿本身的明暗在材质里算，乘回去，不跟着变
      const d = Math.min(1, Math.max(0, (focus.x - ROWS[0] + .6) / 3)) * (Math.abs(focus.z) < hz ? 1 : 0), k = 1 - .62 * d; hemi.intensity = base * k; U.ambK.value = 1 / k;
    },
    dispose() {
      root.removeFromParent(); root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material) { if (o.name === 'contact') o.material.map.dispose(); o.material.dispose(); } }); sun.shadow.dispose();
      for (const x of [...Object.values(tex), ...Object.values(mat)]) x.dispose(); Object.assign(scene, old); if (kept) Object.assign(renderer.shadowMap, { enabled: kept.on, autoUpdate: kept.auto, type: kept.type });
    },
  };
}
