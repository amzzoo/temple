// 菩提林北边到嵩岳寺的小路（#763）：地面和现有模型一样平、路上没有东西挡着、两头换图
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { HILLWAY as W, STOPS, buildMountain, elevation } from '../shared/land.js';
import { buildSongyue } from '../shared/songyue.js';
import { Room, edgeAt, findPath, walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const { unpack, drawn } = await import('../public/scene3d/landscape.js');
const { trailGeometry, trailMesh } = await import('../public/scene3d/songyue-trail.js');
const { arrivalYaw } = await import('../public/scene3d/geom.js');
const M = buildMountain(), S = buildSongyue(), GO = M.objects.toSongyue, BACK = S.objects.toMountain, HOME = M.arrive.songyue;

test('路的高低和现有模型一样；路面露在地面上；路上没有树、石头、屋挡着', () => {
  const land = unpack(readFileSync(new URL('../art/jingshan.bin', import.meta.url)).buffer.slice(0)), mesh = (name) => { const { geometry, x, y, z } = land.get(name), m = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })); m.position.set(x, y, z); m.updateMatrixWorld(); return m; };
  const g = trailGeometry(), solid = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide })), floors = [...land.keys()].filter((n) => /^(terrain|court|platform|forecourt|path|pass)/.test(n)).map(mesh), others = [...land.keys()].filter((n) => /^(scrub|forest|leaves|tree|wall|hut|bodhi|villa|walkingLane|wellHouse)/.test(n)).map(mesh), ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0);
  assert.ok(g.attributes.position.count / 3 < 3000); const real = trailMesh(solid.material); assert.ok(drawn('songyue-trail', real.position.x, HOME.x));
  for (let z = W.z0; z > W.z1; z -= .31) for (const s of [-1, .1, 1]) {
    const x = W.x + s, y = elevation(x, z), top = new T.Vector3(x, y + 1.9, z); ray.set(top, down); ray.far = 4; const floor = ray.intersectObjects(floors)[0]; assert.ok(floor && Math.abs(floor.distance - 1.9) < .14, `模型 ${x},${z} ${floor?.distance}`); ray.far = 1.7; assert.ok(!ray.intersectObjects(others)[0], `有东西挡在 ${x},${z}`);
  }
  let paved = 0, all = 0; for (let z = W.z0 - .5; z > W.z1; z -= .13) for (const s of [-.9, -.3, .4, 1]) { ray.set(new T.Vector3(W.x + s, 1.9, z), down); ray.far = 4; const way = ray.intersectObject(solid)[0]; all++; if (way && way.point.y > -.04 && way.point.y < .1) paved++; } assert.ok(paved / all > .75, `石板盖住 ${paved}/${all}`);
});

test('两头互通：走得到、落在带子外面；和别的入口不重叠', () => {
  const room = new Room({ now: () => 1e9, maps: { mountain: M, songyue: S } }); assert.ok(findPath(M.spawn, GO, M)); assert.ok(findPath(S.spawn, BACK, S)); assert.equal(edgeAt(GO, M), 'toSongyue'); assert.equal(edgeAt(BACK, S), 'toMountain');
  assert.equal(edgeAt(HOME, M), null); assert.ok(walkable(HOME.x, HOME.z, M)); assert.ok(!walkable(W.x - 2, -14, M) && !walkable(W.x + 2, -14, M)); assert.ok(Math.abs(Math.abs(arrivalYaw(HOME, M)) - Math.PI) < .3);
  for (const [k, o] of Object.entries(M.objects)) if (o.to && k !== 'toSongyue') assert.ok(Math.hypot(o.x - GO.x, o.z - GO.z) > 30, k); assert.ok(STOPS.length);
  const p = room.join('songyueabcdefghijklmnopq').person; Object.assign(p, { map: 'mountain', x: GO.x, dx: GO.x, z: GO.z, dz: GO.z }); assert.equal(room.go(p.id, 'songyue').from, 'mountain'); assert.ok(Math.hypot(p.x - S.spawn.x, p.z - S.spawn.z) < 3);
  const back = new Room({ now: () => 2e9, maps: { songyue: S, mountain: M } }), q = back.join('songyueabcdefghijklmnopq').person; Object.assign(q, { x: BACK.x, dx: BACK.x, z: BACK.z, dz: BACK.z }); assert.equal(back.go(q.id, 'mountain').from, 'songyue'); assert.ok(Math.hypot(q.x - HOME.x, q.z - HOME.z) < 2);
});
