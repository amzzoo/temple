// 山水寺院的日出台到净琉璃世界（#794）：台面平、铺满、没有东西挡着，台身伸到水里不悬空；两头互通
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { DAWN, STOPS, buildMountain, elevation } from '../shared/land.js';
import { buildVaidurya } from '../shared/vaidurya.js';
import { Room, edgeAt, findPath, walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const { unpack, drawn } = await import('../public/scene3d/landscape.js'), { clearDeck, dawnGeometry, dawnMesh } = await import('../public/scene3d/dawn-terrace.js'), { arrivalYaw } = await import('../public/scene3d/geom.js');
const M = buildMountain(), W = buildVaidurya(), GO = M.objects.toVaidurya, BACK = W.objects.toMountain;

test('台面平、没有缺口、没有东西挡着；台身一直到地里、水里', () => {
  const land = unpack(readFileSync(new URL('../art/jingshan.bin', import.meta.url)).buffer.slice(0)), mesh = (name) => { const { geometry, x, y, z } = land.get(name), m = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })); m.position.set(x, y, z); m.updateMatrixWorld(); return m; };
  for (const n of ['scrub138', 'scrub160']) { const p = land.get(n), all = (p.geometry.index?.count ?? p.geometry.attributes.position.count) / 3, cut = clearDeck(p); assert.ok(cut < all * .12, `${n} 拿掉 ${cut}/${all}`); assert.equal(clearDeck(p), 0); }
  const ground = mesh('terrain'), others = [...land.keys()].filter((n) => /^(scrub|forest|leaves|tree|wall|chorten|lha)/.test(n)).map(mesh), g = dawnGeometry(), solid = new T.Mesh(g, new T.MeshBasicMaterial()), ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0); ray.far = 14;
  assert.ok(g.attributes.position.count / 3 < 5000, String(g.attributes.position.count / 3)); const real = dawnMesh(solid.material); assert.ok(drawn('dawn-terrace', real.position.x, 147));
  for (let x = DAWN.x0 + .1; x < DAWN.x1; x += .23) for (let z = DAWN.z - DAWN.half + .1; z < DAWN.z + DAWN.half; z += .31) {
    const y = elevation(x, z); assert.equal(y, 5); ray.set(new T.Vector3(x, y + 1.9, z), down); const s = ray.intersectObject(solid)[0]; assert.ok(s && Math.abs(s.distance - 1.9) < .06 || s && s.distance < 2.15, `缺石板 ${x},${z} ${s?.distance}`);
    const f = ray.intersectObject(ground)[0]; assert.ok(!f || f.distance > s.distance - .02, `被土盖住 ${x},${z}`); const h = ray.intersectObjects(others)[0]; assert.ok(!h || h.distance > s.distance, `有东西挡在 ${x},${z}`);
  }
  for (let z = .3; z < 6.9; z += .37) for (const x of [154.6, 154.8]) { ray.set(new T.Vector3(x, 7, z), down); const h = ray.intersectObjects([solid, mesh('forecourt')])[0]; assert.ok(h && h.point.y > 4.95, `前院接缝露草 ${x},${z}`); }
  g.computeBoundingBox(); assert.ok(g.boundingBox.min.y < -3 && g.boundingBox.max.y < 6);
});

test('两头互通：走得到、落在带子外面、刚到时朝里看', () => {
  const tibet = STOPS.find((s) => s.key === 'tibet'), at = M.arrive.vaidurya;
  assert.ok(findPath(tibet, GO, M)); assert.ok(findPath(W.spawn, BACK, W)); assert.equal(edgeAt(GO, M), 'toVaidurya'); assert.equal(edgeAt(BACK, W), 'toMountain'); assert.equal(edgeAt(at, M), null); assert.equal(edgeAt(W.arrive.mountain, W), null);
  for (let a = 0; a < 6.28; a += .5) assert.ok(walkable(at.x + Math.cos(a) * at.r, at.z + Math.sin(a) * at.r, M)); assert.ok(!walkable(158, DAWN.z + 3, M) && !walkable(158, DAWN.z - 3, M));
  assert.ok(Math.sin(arrivalYaw(at, M)) > .9, '从东方回来，面向寺里'); assert.ok(Math.sin(arrivalYaw(W.arrive.mountain, W)) < -.9, '到净琉璃世界，面向城门');
  const room = new Room({ now: () => 1e9, maps: { mountain: M, vaidurya: W } }), p = room.join('vaiduryaabcdefghijklmno').person; Object.assign(p, { map: 'mountain', x: GO.x, dx: GO.x, z: GO.z, dz: GO.z }); assert.equal(room.go(p.id, 'vaidurya').from, 'mountain'); assert.ok(Math.hypot(p.x - W.arrive.mountain.x, p.z) < 3);
  const back = new Room({ now: () => 2e9, maps: { vaidurya: W, mountain: M } }), q = back.join('vaiduryaabcdefghijklmno').person; Object.assign(q, { x: BACK.x, dx: BACK.x, z: 0, dz: 0 }); assert.equal(back.go(q.id, 'mountain').from, 'vaidurya'); assert.ok(Math.hypot(q.x - at.x, q.z - at.z) < 2);
});
