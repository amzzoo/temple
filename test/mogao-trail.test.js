// 松风院南边到莫高窟的小路（#738）：地面和现有模型一样平、路上没有东西挡着、两头换图；窟里镜头不钻进墙
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { SANDWAY, STOPS, buildMountain, elevation } from '../shared/land.js';
import { C285, C45, CELLS, buildMogao, elevation as cave } from '../shared/mogao.js';
import { Room, edgeAt, findPath, walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const { unpack, drawn } = await import('../public/scene3d/landscape.js');
const { trailGeometry, trailMesh } = await import('../public/scene3d/mogao-trail.js');
const { arrivalYaw, armLength } = await import('../public/scene3d/geom.js');
const M = buildMountain(), W = buildMogao(), GO = M.objects.toMogao, BACK = W.objects.toMountain;

test('路的高低和现有模型一样；路面露在地面上；路上没有树、石头挡着', () => {
  const land = unpack(readFileSync(new URL('../art/jingshan.bin', import.meta.url)).buffer.slice(0)), mesh = (name) => { const { geometry, x, y, z } = land.get(name), m = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })); m.position.set(x, y, z); m.updateMatrixWorld(); return m; };
  const g = trailGeometry(), solid = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide })), floors = [...land.keys()].filter((n) => /^(terrain|court|platform|forecourt|path|pass)/.test(n)).map(mesh), others = [...land.keys()].filter((n) => /^(scrub|forest|leaves|tree|wall|cloister|garden)/.test(n)).map(mesh), ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0);
  assert.ok(g.attributes.position.count / 3 < 3000); const real = trailMesh(solid.material); assert.ok(drawn('mogao-trail', real.position.x, STOPS.find((s) => s.key === 'pines').x));
  for (let z = SANDWAY.z0 + .2; z < SANDWAY.z1; z += .31) for (const s of [-1, .1, 1]) {
    const x = SANDWAY.x + s, y = elevation(x, z), top = new T.Vector3(x, y + 1.9, z); ray.set(top, down); ray.far = 4; const floor = ray.intersectObjects(floors)[0], way = ray.intersectObject(solid)[0];
    assert.ok(Math.abs(floor.distance - 1.9) < .12, `模型 ${x},${z} ${floor.distance}`); assert.ok(way && Math.abs(way.distance - 1.9) < .16 && way.distance < floor.distance + .01, `路面 ${x},${z} ${way?.distance} ${floor.distance}`); ray.far = 1.7; assert.ok(!ray.intersectObjects(others)[0], `有东西挡在 ${x},${z}`);
  }
});

test('两头互通：走得到、落在带子外面、刚到时朝里看', () => {
  const pines = STOPS.find((s) => s.key === 'pines'), room = new Room({ now: () => 1e9, maps: { mountain: M, mogao: W } });
  assert.ok(findPath(pines, GO, M)); assert.ok(findPath(W.spawn, BACK, W)); assert.equal(edgeAt(GO, M), 'toMogao'); assert.equal(edgeAt(BACK, W), 'toMountain');
  for (const at of [M.arrive.mogao, pines]) assert.equal(edgeAt(at, M), null); assert.ok(walkable(M.arrive.mogao.x, M.arrive.mogao.z, M)); assert.ok(!walkable(-38, 20, M) && !walkable(-44, 20, M)); assert.equal(arrivalYaw(M.arrive.mogao, M), 0);
  const p = room.join('mogaoabcdefghijklmnopqr').person; Object.assign(p, { map: 'mountain', x: GO.x, dx: GO.x, z: GO.z, dz: GO.z }); assert.equal(room.go(p.id, 'mogao').from, 'mountain'); assert.ok(Math.hypot(p.x - W.spawn.x, p.z - W.spawn.z) < 3);
  const back = new Room({ now: () => 2e9, maps: { mogao: W, mountain: M } }), q = back.join('mogaoabcdefghijklmnopqr').person; Object.assign(q, { x: BACK.x, dx: BACK.x, z: 30, dz: 30 }); assert.equal(back.go(q.id, 'mountain').from, 'mogao'); assert.ok(Math.hypot(q.x - M.arrive.mogao.x, q.z - M.arrive.mogao.z) < 2);
});

test('在两座窟里，镜头一直在窟里；场景放掉以后不留东西', async () => {
  const { buildScene } = await import('../public/scene3d/mogao-scene.js'), scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: true }), solid = ['caves', 'rock'].map((n) => new T.Mesh(built.root.children.find((o) => o.name === n).geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }))), ray = new T.Raycaster(); let n = 0;
  const spots = [[C285.way - .6, C285.z], [-56.6, C285.z - 2], [-59, C285.z + 1.8], [C285.hall - .8, C285.z], [C45.way - 1, C45.z], [-57.6, C45.z + 1.6], [C45.hall - .8, C45.z], [-50.8, C285.z + 1], [CELLS[1].x, CELLS[1].z - .4]];
  for (const [x, z] of spots) { assert.ok(walkable(x, z, W), `${x},${z}`); for (const eye of Math.abs(z - C285.z) > 3.3 && x < C285.way ? [1] : [1, 1.5]) for (let yaw = 0; yaw < 6.28; yaw += .2) { const f = new T.Vector3(x, cave(x, z) + eye, z), arm = armLength(f, yaw, .155, 6.6, built.solids, .15), d = new T.Vector3(Math.sin(yaw) * Math.cos(.155), Math.sin(.155), Math.cos(yaw) * Math.cos(.155)); if (arm < .6) continue; ray.set(f, d); ray.far = arm; const h = ray.intersectObjects(solid)[0]; assert.ok(!h, `${x},${z} 转 ${yaw.toFixed(1)} 臂长 ${arm.toFixed(2)} 碰到 ${h?.point.toArray().map((v) => v.toFixed(2))}`); n++; } }
  assert.ok(n > 200); built.dispose(); assert.equal(scene.userData.ground, undefined); assert.equal(scene.children.length, 0);
});
