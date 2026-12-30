// 山水寺院藏寺前院到桑耶寺的石板路（#737）：坡照现有模型、石板贴地、两头换图；大殿里镜头不钻进墙
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { SPUR, STOPS, buildMountain, eastDrop, elevation } from '../shared/land.js';
import { SEAT, UTSE, buildSamye, elevation as temple } from '../shared/samye.js';
import { Room, edgeAt, findPath, walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const { unpack, drawn } = await import('../public/scene3d/landscape.js');
const { trailGeometry, trailMesh } = await import('../public/scene3d/samye-trail.js');
const { arrivalYaw, armLength } = await import('../public/scene3d/geom.js');
const M = buildMountain(), W = buildSamye(), GO = M.objects.toSamye, BACK = W.objects.toMountain;

test('路的高低和现有模型一样；石板露在地面上；路上没有灌木、石头挡着', () => {
  const land = unpack(readFileSync(new URL('../art/jingshan.bin', import.meta.url)).buffer.slice(0)), mesh = (name) => { const { geometry, x, y, z } = land.get(name), m = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })); m.position.set(x, y, z); m.updateMatrixWorld(); return m; };
  const ground = mesh('terrain'), others = [...land.keys()].filter((n) => /^(scrub|forest|leaves|tree|wall|chorten|lha)/.test(n)).map(mesh), g = trailGeometry(), solid = new T.Mesh(g, new T.MeshBasicMaterial()), ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0);
  assert.ok(g.attributes.position.count / 3 < 3000, String(g.attributes.position.count / 3)); assert.equal(eastDrop(154.9, SPUR.z), 0);
  const real = trailMesh(solid.material), box = new T.Box3().setFromObject(real); assert.ok(drawn('samye-trail', real.position.x, 147) && box.min.x > 154 && box.max.x < 165, '站在藏寺前院要看得到路');
  for (let x = SPUR.x0 + .2; x < SPUR.x1; x += .31) for (const s of [-1, .1, 1]) {
    const z = SPUR.z + s, y = elevation(x, z), top = new T.Vector3(x, y + 1.9, z); ray.set(top, down); ray.far = 4;
    const floor = ray.intersectObject(ground)[0], stone = ray.intersectObject(solid)[0]; assert.ok(Math.abs(floor.distance - 1.9) < .4, `模型 ${x.toFixed(1)},${z} ${floor.distance}`); assert.ok(stone, `缺石板 ${x},${z}`); if (stone.face.normal.y > .9) assert.ok(Math.abs(stone.distance - 1.9) < .22, `石板 ${x},${z} ${stone.distance - 1.9}`);
    if (stone.face.normal.y > .9) assert.ok(stone.distance < floor.distance + .03, `被土盖住 ${x},${z} ${stone.distance} ${floor.distance}`);
    ray.far = 1.6; const h = ray.intersectObjects(others)[0]; assert.ok(!h, `有东西挡在 ${x.toFixed(1)},${z}`);
  }
});

test('两头互通：走得到、落在带子外面、刚到时朝里看', () => {
  const tibet = STOPS.find((s) => s.key === 'tibet'), room = new Room({ now: () => 1e9, maps: { mountain: M, samye: W } });
  assert.ok(findPath(tibet, GO, M)); assert.ok(findPath(W.spawn, BACK, W)); assert.equal(edgeAt(GO, M), 'toSamye'); assert.equal(edgeAt(BACK, W), 'toMountain');
  for (const at of [M.arrive.samye, tibet]) assert.equal(edgeAt(at, M), null); assert.equal(edgeAt(W.arrive.mountain, W), null); assert.ok(walkable(M.arrive.samye.x, M.arrive.samye.z, M)); assert.ok(!walkable(158, 15, M) && !walkable(158, 10, M));
  assert.equal(arrivalYaw(W.spawn, W), Math.PI / 2); assert.equal(arrivalYaw(M.arrive.samye, M), Math.PI / 2);
  const p = room.join('samyeabcdefghijklmnopqr').person; Object.assign(p, { map: 'mountain', x: GO.x, dx: GO.x, z: GO.z, dz: GO.z }); assert.equal(room.go(p.id, 'samye').from, 'mountain'); assert.ok(Math.hypot(p.x - 85.5, p.z) < 3);
  const back = new Room({ now: () => 2e9, maps: { samye: W, mountain: M } }), q = back.join('samyeabcdefghijklmnopqr').person; Object.assign(q, { x: BACK.x, dx: BACK.x, z: 0, dz: 0 }); assert.equal(back.go(q.id, 'mountain').from, 'samye'); assert.ok(Math.hypot(q.x - M.arrive.samye.x, q.z - SPUR.z) < 2);
});

test('在廊里、经堂里，镜头一直在屋里', async () => {
  const { buildScene } = await import('../public/scene3d/samye-scene.js'), scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: true }), lime = built.root.children.find((o) => o.name === 'lime'), solid = new T.Mesh(lime.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })), ray = new T.Raycaster(); let n = 0;
  const spots = [[13.8, 8], [0, 13.8], [-13.8, 0], [9, -13.8], [6, 0], [2.5, 6], [-3.5, 0], [SEAT.x, 6]];
  for (const [x, z] of spots) for (let yaw = 0; yaw < 6.28; yaw += .2) {
    assert.ok(walkable(x, z, W), `${x},${z}`); const f = new T.Vector3(x, temple(x, z) + 2.12, z), arm = Math.max(1.2, armLength(f, yaw, .155, 6.6, built.solids, .15)), d = new T.Vector3(Math.sin(yaw) * Math.cos(.155), Math.sin(.155), Math.cos(yaw) * Math.cos(.155));
    ray.set(f, d); ray.far = arm; const h = ray.intersectObject(solid)[0]; assert.ok(!h, `${x},${z} 转 ${yaw.toFixed(1)} 臂长 ${arm.toFixed(2)} 碰到 ${h?.point.toArray().map((v) => v.toFixed(2))}`); n++;
  }
  assert.ok(n > 200 && UTSE.hw === 17); built.dispose(); assert.equal(scene.userData.ground, undefined);
});
