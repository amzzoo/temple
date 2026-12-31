// 泰国森林道场的地图（#782）：会堂、井、六间茅篷的小院和经行道、厕所、出口，都走得到、走得回来
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildThaiForest, elevation, land, toSand, toWorld, HALL, HALL_POSTS, KUTI, KUTIS, WALKWAY, WELL, JARS, LATRINES, TREES, ALTAR, GATE } from '../shared/thaiforest.js';
import { buildBamboo, NORTH, STATUE } from '../shared/bamboo.js';
import { Room, walkable, clearPath, findPath, edgeAt } from '../shared/room.js';
import './_browser-paths.js';
const { arrivalYaw } = await import('../public/scene3d/geom.js');

const w = buildThaiForest(), B = buildBamboo(), P = ([x, z]) => ({ x, z }), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), length = (path, from) => path.reduce(([d, a], b) => [d + dist(a, b), b], [0, from])[0];
const hut = KUTIS[0], inside = P(toWorld(hut, 0, -.4)), porch = P(toWorld(hut, 0, 1.4)), hall = { x: 0, z: 0 }, well = { x: 9.4, z: 7.6 }, yards = KUTIS.map((k) => P(toWorld(k, 0, 3.6))), ends = KUTIS.flatMap(({ path: [x, z] }) => [-1, 1].map((s) => ({ x: x + s * (WALKWAY.half - .3), z })));
const reach = (g) => { assert.ok(walkable(g.x, g.z, w), JSON.stringify(g)); for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) { const path = findPath(a, b, w); assert.ok(path, JSON.stringify(g)); let p = a; for (const q of path) { assert.ok(clearPath(p, q, w)); p = q; } } };

test('会堂里、第一间茅篷里、井边、每间茅篷前、每条经行道两头、两处厕所前，都走得到也走得回来', () => { for (const g of [hall, { x: -1, z: 3 }, inside, porch, well, ...yards, ...ends, { x: 53.2, z: 20.4 }, { x: -58, z: 46.3 }, { x: GATE.x, z: 58 }]) reach(g); });

test('经行道一条十八米，从这头直直走得到那头，中间没有树；离自己的茅篷不远', () => {
  assert.equal(WALKWAY.half * 2, 18); assert.equal(KUTIS.length, 6);
  for (const k of KUTIS) { const [x, z] = k.path; assert.ok(clearPath({ x: x - 8.8, z }, { x: x + 8.8, z }, w), `${x},${z}`); assert.ok(Math.hypot(x - k.x, z - k.z) < 9); for (let u = -9; u <= 9; u += .5) assert.ok(Math.abs(elevation(x + u, z)) < .02); }
});

test('照资料的几样：屋不超过僧残第六条的上限、架高一米；茅篷两两隔开；厕所离屋和井都在二十五米以外', () => {
  assert.ok(KUTI.hw * 2 <= 1.75 && KUTI.wall - KUTI.back <= 3); assert.equal(KUTI.rise, 1);
  KUTIS.forEach((a, i) => KUTIS.forEach((b, j) => { if (j > i) assert.ok(dist(a, b) >= 30, `${i} ${j} ${dist(a, b).toFixed(1)}`); })); assert.equal(JARS.length, 3);
  for (const l of LATRINES) for (const o of [...KUTIS, HALL, WELL]) assert.ok(dist(l, o) >= 25, `${dist(l, o).toFixed(1)}`);
});

test('从林边进来，走到会堂、井边、绕一圈小径回来：两到四分钟', () => {
  let at = w.spawn, sum = 0; for (const p of [well, hall, { x: -43, z: 8 }, { x: -28, z: -36 }, { x: 15, z: -38.4 }, { x: 25, z: -7 }, w.spawn]) { const path = findPath(at, p, w); sum += length(path, at); at = p; }
  console.log(`一圈 ${Math.round(sum)} 米 ${Math.round(sum / 2.4)} 秒`); assert.ok(sum / 2.4 > 110 && sum / 2.4 < 240);
});

test('树、井、水缸、柱、供台、掩着门的茅篷不能走进去；沙地里没有树', () => {
  for (const [x, z] of [[WELL.x, WELL.z], [ALTAR.x, ALTAR.z], ...JARS.map((j) => [j.x, j.z]), ...HALL_POSTS, ...KUTIS.slice(1).map((k) => [k.x, k.z]), ...LATRINES.map((l) => [l.x, l.z]), ...TREES.map((t) => [t.x, t.z])]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  for (const t of TREES) assert.ok(toSand(t.x, t.z) > t.r); assert.ok(TREES.length > 140); assert.ok(TREES.filter((t) => t.kind < 2).every((t) => t.h >= 20 && t.h <= 30));
});

test('地不陡，走得到的地方脚下不会忽然高低；踏步两头接得上', () => {
  for (let x = -64.5; x < 65; x += .6) for (let z = -56.5; z < 58; z += .6) if (walkable(x, z, w) && walkable(x + .3, z, w) && clearPath({ x, z }, { x: x + .3, z }, w)) assert.ok(Math.abs(elevation(x + .3, z) - elevation(x, z)) < .34, `${x},${z}`);
  assert.equal(elevation(...toWorld(hut, 0, 0)), KUTI.rise); assert.equal(elevation(0, 0), HALL.rise); assert.ok(Math.abs(elevation(HALL.hw + HALL.run + .05, 0)) < .02); assert.ok(Math.abs(land(7, 4)) < .01);
});

test('出口：走出林边就回竹林精舍佛像亭后面；那边走进北边的小路就过来；刚到时不会又被送走', () => {
  let now = 1e6; const room = new Room({ now: () => now, maps: { bamboo: B, thaiforest: w } }), id = room.join('forestwalkerabcdefghijk').person.id;
  const cross = (map, key) => { const o = map.objects[key]; for (const q of findPath(room.where(id), { x: o.x, z: o.z }, map)) { const a = room.where(id); assert.ok(room.move(id, q.x, q.z).events.length); now += dist(a, q) / 2 * 1000 + 500; } assert.equal(edgeAt(room.where(id), map), key); now += 3000; assert.ok(room.go(id, o.to).from); return room.where(id); };
  assert.equal(edgeAt(cross(B, 'toThaiforest'), w), null); assert.equal(edgeAt(w.arrive.bamboo, w), null); assert.equal(arrivalYaw(w.spawn, w), 0);
  const back = cross(w, 'toBamboo'); assert.equal(edgeAt(back, B), null); assert.ok(back.z < STATUE.z && back.z > NORTH.z + 2);
  for (let x = -21; x <= 21; x += .5) for (let z = -52.9; z < -44; z += .5) if (walkable(x, z, B)) assert.equal(edgeAt({ x, z }, B), null, '在佛像亭四周走不会误入'); // 绕佛像走一圈不会被送走
});
