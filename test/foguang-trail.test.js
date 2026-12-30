// 云顶塔院到佛光寺的山路（#714）：石板贴着现有模型的山坡，路上没有东西挡着；刚到时的朝向；镜头不钻进窑室的砖里
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { NTRAIL, TRAIL, buildMountain, elevation, northRise, trailX, trailZ, westRise } from '../shared/land.js';
import { KILN, STAIR, buildFoguang, elevation as temple } from '../shared/foguang.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const { unpack } = await import('../public/scene3d/landscape.js');
const { northTrail, trailGeometry, PINES } = await import('../public/scene3d/foguang-trail.js');
const { arrivalYaw, armLength } = await import('../public/scene3d/geom.js');
const M = buildMountain(), land = unpack(readFileSync(new URL('../art/jingshan.bin', import.meta.url)).buffer.slice(0));

test('西边山坡的算式和模型一样高；石板露在地面上；松树不挡路', () => {
  const { geometry, x, z } = land.get('terrain'), p = geometry.attributes.position; let n = 0;
  for (let i = 0; i < p.count; i++) { const a = Math.round(p.getX(i) + x), b = Math.round(p.getZ(i) + z); if (a > -90 || a < -112 || b < -10 || b > 20) continue; n++; assert.ok(Math.abs(p.getY(i) + .055 - elevation(a, b)) < .03, `${a},${b}`); }
  assert.ok(n > 500); assert.equal(westRise(-96, 0), 0);
  const g = trailGeometry(), solid = new T.Mesh(g, new T.MeshBasicMaterial()), ray = new T.Raycaster(); assert.ok(g.attributes.position.count / 3 < 12000, String(g.attributes.position.count / 3));
  for (let a = TRAIL.x0 - .3; a > TRAIL.x1; a -= .37) for (const s of [-1.1, .1, 1.1]) { const b = trailZ(a) + s, y = elevation(a, b); ray.set(new T.Vector3(a, y + 1.9, b), new T.Vector3(0, -1, 0)); const h = ray.intersectObject(solid)[0]; if (h && h.face.normal.y > .9) assert.ok(Math.abs(h.distance - 1.9) < .2, `${a.toFixed(2)},${b.toFixed(2)} ${h.distance - 1.9}`); }
  for (const [a, b, , s] of PINES) if (a > TRAIL.x1 - 4) assert.ok(!walkable(a, b, M) && Math.abs(b - trailZ(a)) > TRAIL.half + .5 * s, `${a},${b}`);
});

test('佛塔后面往径山寺的山路（#736）：算式和模型一样高，石板贴着山坡，人走的高度没有树枝挡着；刚到时的朝向', async () => {
  const { geometry, x, z } = land.get('terrain'), p = geometry.attributes.position; let n = 0;
  for (let i = 0; i < p.count; i++) { const a = Math.round(p.getX(i) + x), b = Math.round(p.getZ(i) + z); if (a < 86 || a > 102 || b < -46 || b > -28) continue; n++; assert.ok(Math.abs(p.getY(i) + .055 - elevation(a, b)) < .03, `${a},${b}`); }
  assert.ok(n > 250); assert.equal(northRise(90, -31), 0); assert.equal(northRise(120, -50), 0);
  const g = northTrail(), solid = new T.Mesh(g, new T.MeshBasicMaterial()), ray = new T.Raycaster(); let hits = 0;
  for (let b = NTRAIL.z0 - .3; b > NTRAIL.z1; b -= .37) for (const s of [-.9, .1, .9]) { const a = trailX(b) + s, y = elevation(a, b); ray.set(new T.Vector3(a, y + 1.9, b), new T.Vector3(0, -1, 0)); const h = ray.intersectObject(solid)[0]; if (h && h.face.normal.y > .9) { hits++; assert.ok(Math.abs(h.distance - 1.9) < .2, `${a.toFixed(2)},${b.toFixed(2)} ${h.distance - 1.9}`); } }
  assert.ok(hits > 60, String(hits)); const v = new T.Vector3();
  for (const [name, o] of land) { if (!/^(tree|forest|stupa|torana)/.test(name) || !o.geometry) continue; const q = o.geometry.attributes.position; for (let i = 0; i < q.count; i++) { v.set(q.getX(i) + o.x, q.getY(i) + (o.y || 0), q.getZ(i) + o.z); if (v.z > NTRAIL.z0 || v.z < NTRAIL.z1 || Math.abs(v.x - trailX(v.z)) > NTRAIL.half) continue; const h = v.y - elevation(v.x, v.z); assert.ok(h < .4 || h > 1.8, `${name} ${v.x.toFixed(1)},${v.z.toFixed(1)} ${h.toFixed(1)}`); } }
  const { buildJingshansong } = await import('../shared/jingshansong.js'), j = buildJingshansong(); assert.equal(arrivalYaw(M.arrive.jingshansong, M), Math.PI); assert.equal(arrivalYaw(j.spawn, j), 0);
});

test('刚到时朝里看；从窑室门洞出来，镜头一直在砖外面', async () => {
  const w = buildFoguang(); assert.equal(arrivalYaw(w.spawn, w), -Math.PI / 2); assert.equal(arrivalYaw(M.arrive.foguang, M), -Math.PI / 2); assert.equal(arrivalYaw(M.spawn, M), 0); assert.equal(arrivalYaw(M.arrive.sumeru, M), 0);
  globalThis.fetch = async (url) => { const b = readFileSync(new URL('../public' + url, import.meta.url)); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
  const { buildScene } = await import('../public/scene3d/foguang-scene.js'), scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: true });
  const { footing } = await import('../public/scene3d/ground-shadow.js'), g = scene.userData.ground;
  assert.ok(Math.abs(footing(g, STAIR.x0 + .1, 0) - KILN.y - .15) < .01); assert.equal(footing(g, 39.3, 10), temple(39.3, 10)); // 殿前踏道旁边是平地，不浮起来
  const bricks = []; built.root.traverse((o) => { if (o.name === 'bricks') bricks.push(o); }); const ray = new T.Raycaster();
  for (const m of bricks) m.material = new T.MeshBasicMaterial({ side: T.DoubleSide });
  for (let x = 14.5; x < 24; x += .1) {
    const f = new T.Vector3(x, temple(x, 0) + 2.12, 0), arm = Math.max(1.2, armLength(f, -Math.PI / 2, .155, 6.6, built.solids, .15)), d = new T.Vector3(-Math.cos(.155), Math.sin(.155), 0);
    ray.set(f, d); ray.far = arm; assert.equal(ray.intersectObjects(bricks).length, 0, `x ${x.toFixed(1)} 臂长 ${arm.toFixed(2)}`);
  }
  built.dispose(); assert.equal(scene.userData.ground, undefined);
});
