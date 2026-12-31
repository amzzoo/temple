// 夜摩天的地图：三处各成一片，云路相连，从最低的云走到最高的塔，走得到、也走得回来
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildYama, elevation, LANDS, PONDS, GROVES, PEAK, POOL, HORN, STUPA, POSTS, GATES, GATE, MASTS, STANDS, PATH, pathX, NORTH, FLY_BOUNDS, DEVA } from '../shared/yama.js';
import { walkable, clearPath, findPath, edgeAt, flyRoute } from '../shared/room.js';

const w = buildYama();
const length = (a, path) => path.reduce((s, q) => { const d = Math.hypot(q.x - a.x, q.z - a.z); a = q; return s + d; }, 0);

test('走路范围在 200×400 米以内；三片云互不重叠，越往北越高', () => {
  const xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]);
  assert.ok(Math.max(...xs) - Math.min(...xs) < 200 && Math.max(...zs) - Math.min(...zs) < 400);
  const { roam, peak, stupa } = LANDS;
  assert.ok(roam.z - roam.rz > peak.z + peak.rz && peak.z - peak.rz > stupa.z + stupa.rz);
  assert.ok(elevation(0, 132) < elevation(0, -12) && elevation(0, -12) < elevation(0, -160));
  for (let z = 182; z > -212; z -= .5) assert.ok(elevation(0, z - .5) - elevation(0, z) <= .25 && elevation(0, z - .5) >= elevation(0, z)); // 坡不陡、不往下
});

test('池边、林里、绕山一圈、塔里都走得到，也走得回来；全程在 4 分钟以内', () => {
  const goals = [[0, 110], [60, 134], [-40, 105], [10, 60], [14, 8], [-34, 40], [-88, -12], [-34, -62], [14, -80], [24, -118], [24, -148], [24, -164], [24, -168.5], [70, -158], [-15, -168], [NORTH.land.x, NORTH.land.z], [NORTH.x, NORTH.z]];
  for (const [x, z] of goals) {
    const g = { x, z }; assert.ok(walkable(x, z, w), `${x},${z}`);
    for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) {
      const path = findPath(a, b, w); assert.ok(path, `${x},${z}`);
      let at = a; for (const q of path) { assert.ok(clearPath(at, q, w)); at = q; }
      assert.ok(length(a, path) / 2.4 < 240);
    }
  }
});

test('水池、山峰、角峰、树干、塔壁、七宝柱、云边以外不能走；塔只有南边一个门', () => {
  for (const [x, z] of [...PONDS, PEAK, HORN, { x: POOL.x + 38, z: POOL.z }, { x: 60, z: 20 }, { x: 0, z: 184 }].map((p) => [p.x, p.z]).concat(...Object.values(GROVES), POSTS, MASTS, STANDS, GATES.map(([x, z]) => [x + GATE.half, z]))) assert.ok(!walkable(x, z, w), `${x},${z}`);
  assert.ok(clearPath({ x: STUPA.x, z: -146 }, { x: STUPA.x, z: STUPA.z }, w));
  for (const [x, z] of [[STUPA.x + 9, STUPA.z], [STUPA.x - 9, STUPA.z], [STUPA.x, STUPA.z - 9]]) assert.ok(!clearPath({ x, z }, { x: STUPA.x, z: STUPA.z }, w));
});

test('主线从落脚处通到最北边，路中间没有东西；每 20–30 米一处可看的', () => {
  for (let z = 180; z > -211; z -= .5) if (Math.hypot(pathX(z) - STUPA.x, z - STUPA.z) > 11) for (const s of [-PATH.half, 0, PATH.half]) assert.ok(walkable(pathX(z) + s, z, w), `${pathX(z) + s},${z}`);
  for (let x = PATH.cross.x0; x < PATH.cross.x1; x += .5) assert.ok(walkable(x, PATH.cross.z, w), `${x}`);
  const see = [167, 146, ...[...GATES, ...MASTS, ...STANDS].map((p) => p[1]), PATH.cross.z, HORN.z, STUPA.z, NORTH.z].sort((a, b) => b - a); see.forEach((z, i) => assert.ok(!i || see[i - 1] - z <= 30, `${z}`));
});

test('树的大小差三倍以上', () => { const r = Object.values(GROVES).flat().map((t) => t[2]); assert.ok(Math.max(...r) / Math.min(...r) > 2.5); });

test('最北边上兜率天：从落脚处走得到；回来落的地方不在带子里', () => {
  assert.ok(findPath(w.spawn, w.objects.toTushita, w)); assert.equal(edgeAt(w.objects.toTushita, w), 'toTushita'); assert.equal(edgeAt(w.arrive.tushita, w), null); assert.ok(walkable(w.arrive.tushita.x, w.arrive.tushita.z, w));
});

test('角峰立在爱见池里、在山峰外面；和山峰一样高（经：都是五百由旬）', () => {
  const d = Math.hypot(HORN.x - POOL.x, HORN.z - POOL.z);
  assert.ok(d + HORN.r < POOL.r && d - HORN.r > PEAK.r); assert.equal(HORN.height, PEAK.height);
});

test('落脚点不在回忉利天的带子里；沿着南边走到尽头就碰到', () => {
  assert.equal(edgeAt(w.spawn, w), null); assert.ok(walkable(w.spawn.x, w.spawn.z, w)); assert.ok(w.spawn.z + w.spawn.r < 172);
  assert.equal(edgeAt({ x: 0, z: 180.8 }, w), 'toTrayastrimsa'); assert.ok(walkable(0, 180.8, w));
});

test('大小照 scale.md：山峰、角峰、塔、树和天人的比例；塔比山矮得多（经里山是塔的五十倍）', () => {
  assert.equal(DEVA, 8.2); const wide = (STUPA.room + STUPA.wall) * 2, cube = (r) => 6.5 * Math.cbrt(r / 2) * DEVA / 6.5; // 经：山高五百由旬、塔广十由旬、夜摩天人二由旬
  assert.ok(Math.abs(PEAK.height / cube(500) - 1) < .02, String(cube(500))); assert.ok(Math.abs(wide / cube(10) - 1) < .02, String(cube(10)));
  assert.ok(STUPA.height <= 20 && PEAK.height > STUPA.height * 2.5);
});

test('飞的范围（#718）：能走的地方都在里面；从落脚处飞得到每一片云、最北边', () => {
  assert.deepEqual(w.flyBounds, FLY_BOUNDS.map((p) => [...p])); const inside = (x, z) => { let c = false; const p = w.flyBounds; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  for (const [x, z] of w.walk) assert.ok(inside(x, z), `${x},${z}`);
  for (const [x, z] of [[14, 8], [-88, -14], [24, -140], [NORTH.land.x, NORTH.land.z], [60, 134]]) assert.ok(flyRoute(w.spawn, { x, z }, w), `${x},${z}`);
});
