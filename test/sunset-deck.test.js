// 山水寺院湖岸西头的落日台（#794）：走得到、和岸一样平、不陡；画的台面和服务器查的是同一处；西边留着口；两头互通；不和别的入口挤在一起
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { SUNSET as D, SPIT, SAIL, buildMountain, elevation } from '../shared/land.js';
import { buildSukhavati } from '../shared/sukhavati.js';
import { Room, clearPath, edgeAt, findPath, walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js'), { drawn, unpack } = await import('../public/scene3d/landscape.js'), { deckGeometry, deckMesh } = await import('../public/scene3d/sunset-deck.js'), { arrivalYaw } = await import('../public/scene3d/geom.js');
const M = buildMountain(), W = buildSukhavati(), GO = M.objects.toSukhavati, BACK = W.objects.toMountain, HOME = M.arrive.sukhavati;

test('台上处处有石面、和岸一样平；栏不挡口，走得到台边', () => {
  const m = new T.Mesh(deckGeometry(), new T.MeshBasicMaterial({ side: T.DoubleSide })), ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0); assert.ok(m.geometry.attributes.position.count / 3 < 16000);
  for (let x = D.x0 + .2; x < D.x1; x += .31) for (let z = D.z0 + .2; z < D.z1; z += .37) { assert.equal(elevation(x, z), elevation(75, 20)); ray.set(new T.Vector3(x, .5, z), down); ray.far = 1; const hits = ray.intersectObject(m); if (Math.abs(x - D.x0) > .4 && Math.abs(x - D.x1) > .4 && z < D.z1 - .4 && z > D.z0 + .4) assert.ok(hits[0] && hits[0].point.y < .06 && hits[0].point.y > -.21, `${x},${z}`); }
  const land = unpack(readFileSync(new URL('../art/jingshan.bin', import.meta.url)).buffer.slice(0)), rocks = [...land].filter(([k]) => !/^(terrain|lake|ridges)/.test(k)).map(([, { geometry, x, y, z }]) => { const o = new T.Mesh(geometry, m.material); o.position.set(x, y, z); o.updateMatrixWorld(); return o; }); // 桥、台、桥头没有石头、树挡着
  for (const [x0, x1, z0, z1] of [[D.bridge.x0, D.bridge.x1, 19, D.z0], [D.x0, D.x1, D.z0, D.z1]]) for (let x = x0; x <= x1; x += .4) for (let z = z0; z <= z1; z += .4) { ray.set(new T.Vector3(x, 1.9, z), down); ray.far = 1.6; assert.equal(ray.intersectObjects(rocks).length, 0, `有东西挡在 ${x.toFixed(1)},${z.toFixed(1)}`); }
  ray.far = 3; for (const h of [.3, .9, 1.4]) for (const s of [-1.5, 0, 1.5]) { ray.set(new T.Vector3(D.x0 + 2, h, D.z + s), new T.Vector3(-1, 0, 0)); assert.equal(ray.intersectObject(m).length, 0, '西边留着口'); }
  const real = deckMesh(m.material); assert.ok(drawn('sunset-deck', real.position.x, 0) && drawn('sunset-deck', real.position.x, HOME.x));
});

test('山水寺院和极乐世界两头互通；落在带子外面、面朝陆地；和别的入口分得开', () => {
  assert.ok(findPath(M.spawn, GO, M) && findPath(HOME, M.spawn, M)); assert.ok(walkable(HOME.x, HOME.z, M)); assert.equal(edgeAt(HOME, M), null); assert.equal(edgeAt(GO, M), 'toSukhavati'); assert.ok(clearPath({ x: D.x1 - 1, z: D.z }, GO, M)); assert.ok(GO.x < HOME.x, '往西走'); assert.ok(Number.isFinite(arrivalYaw(HOME, M)));
  for (const o of [SPIT, SAIL]) assert.ok(o.x - o.half - D.x1 > 6); assert.ok(!walkable(D.x0 - 1, D.z, M) && !walkable(D.x1 + 1, D.z, M) && !walkable(75, D.z1 + 1, M) && !walkable(D.bridge.x0 - 1, 24, M));
  const room = new Room({ now: () => 1e9, maps: { mountain: M, sukhavati: W } }), p = room.join('sukhavatiabcdefghijklmno').person; Object.assign(p, { map: 'mountain', x: GO.x, dx: GO.x, z: GO.z, dz: GO.z }); assert.equal(room.go(p.id, 'sukhavati').from, 'mountain'); assert.ok(Math.hypot(p.x - W.spawn.x, p.z - W.spawn.z) < 3);
  const back = new Room({ now: () => 2e9, maps: { sukhavati: W, mountain: M } }), q = back.join('sukhavatiabcdefghijklmno').person; Object.assign(q, { x: BACK.x, dx: BACK.x, z: BACK.z, dz: BACK.z }); assert.equal(back.go(q.id, 'mountain').from, 'sukhavati'); assert.ok(Math.hypot(q.x - HOME.x, q.z - HOME.z) < 2);
});
