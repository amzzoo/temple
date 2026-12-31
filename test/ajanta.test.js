// 阿旃陀的地图：河岸、石阶、平台、第 16、17、19 窟、绕塔、看瀑布的地方，都走得到、走得回来
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAjanta, elevation, at, C16, C17, C19, NAVE, STUPA, STAIR, TERRACE, TREES, ROCKS, EDGE, pillars, porchPosts, cellAt, inner, riverZ, WATER, ground } from '../shared/ajanta.js';
import { walkable, clearPath, findPath, edgeAt } from '../shared/room.js';
import './_browser-paths.js';
const { arrivalYaw } = await import('../public/scene3d/geom.js');

const w = buildAjanta(), P = ([x, z]) => ({ x, z }), length = (path, from) => path.reduce(([d, a], b) => [d + Math.hypot(b.x - a.x, b.z - a.z), b], [0, from])[0];
const left16 = P(at(C16, -8.4, 12)), hall17 = P(at(C17, 0, 12)), ante17 = P(at(C17, 0, inner(C17) + C17.deep + 1)), front19 = P(at(C19, 0, -4)), nave = P(at(C19, 0, 6)), behind = P(at(C19, 0, STUPA.d + 3)), view = { x: -45, z: 37 };

test('三座窟、小室、塔后面、看瀑布的地方都走得到，也走得回来', () => {
  const cells = [C16, C17].flatMap((c) => cellAt(c).flatMap((d) => [-1, 1].map((s) => P(at(c, s * (c.half + 1.6), d)))));
  const more = [...C17.backU.map((u) => P(at(C17, u, inner(C17) + C17.deep + 1.6))), ...[-1, 1].map((s) => P(at(C17, s * (C17.half + 1.6), C17.end)))]; assert.equal(cellAt(C17).length * 2 + C17.backU.length, 16); // 第 17 窟：大厅四周十六间、廊两端两间（F&B p. 309）
  for (const g of [left16, hall17, ante17, front19, nave, behind, view, { x: 37, z: STAIR.z }, { x: -15, z: 22 }, P(at(C17, -9, 2)), P(at(C17, 7.6, 2)), ...cells, ...more]) {
    assert.ok(walkable(g.x, g.z, w), JSON.stringify(g));
    for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) { const path = findPath(a, b, w); assert.ok(path, JSON.stringify(g)); let p = a; for (const q of path) { assert.ok(clearPath(p, q, w)); p = q; } }
  }
});

test('绕塔走得通：左边进、塔后面、右边出，离柱子和塔都有空', () => {
  let last = nave; for (const g of [[-2.95, 6], [-2.95, C19.apse], [0, STUPA.d + 3], [2.95, C19.apse], [2.95, 6], [0, 5]].map(([u, d]) => P(at(C19, u, d)))) { assert.ok(walkable(g.x, g.z, w), JSON.stringify(g)); assert.ok(length(findPath(last, g, w), last) < 9); last = g; }
});

test('从谷口进来，看三座窟、绕塔、看瀑布：两到四分钟，再走回去', () => {
  const run = (list) => { let at_ = w.spawn, sum = 0; for (const p of list) { const path = findPath(at_, p, w); sum += length(path, at_); at_ = p; } return sum; }, there = run([left16, hall17, front19, nave, behind, front19, view]), all = run([left16, hall17, front19, nave, behind, front19, view, w.spawn]);
  console.log(`看完 ${Math.round(there)} 米 ${Math.round(there / 2.4)} 秒，走回谷口共 ${Math.round(all)} 米 ${Math.round(all / 2.4)} 秒`); assert.ok(there / 2.4 > 110 && there / 2.4 < 240);
});

test('崖、河、柱、塔、树、石头、佛堂里面不能走', () => {
  for (const [x, z] of [[-4, -40], [-40, -30], [-56, 20], [0, riverZ(0)], [60, riverZ(60)], [30, -28], at(C17, 0, inner(C17) + C17.deep + 5), at(C16, 0, inner(C16) + C16.deep + 2), at(C19, 0, STUPA.d), at(C17, -3.7, 4.5), at(C17, C17.well[0], C17.well[1]), ...[C16, C17].flatMap((c) => [...pillars(c), ...porchPosts(c)].map(([u, d]) => at(c, u, d))), ...NAVE.map(([u, d]) => at(C19, u, d)), ...[...TREES, ...ROCKS].map((p) => [p.x, p.z])]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  assert.ok(ground(20, riverZ(20)) < WATER - .3);
});

test('石阶一级一级不陡，两头接得上；平台是平的；出口在谷口，刚到时面向崖', () => {
  let last = elevation(48.5, STAIR.z); for (let x = 48.5; x > 23; x -= .05) { const y = elevation(x, STAIR.z); assert.ok(y - last < .12 && y > last - .05, `${x} ${last} ${y}`); last = y; } assert.equal(last, TERRACE);
  for (const f of STAIR.flights) assert.ok((f.y1 - f.y0) / f.n <= .21);
  for (let x = -60; x < 93; x += .7) for (let z = -30; z < 41; z += .7) if (walkable(x, z, w) && walkable(x + .3, z, w) && clearPath({ x, z }, { x: x + .3, z }, w)) assert.ok(Math.abs(elevation(x + .3, z) - elevation(x, z)) < .3, `${x},${z}`);
  assert.equal(edgeAt({ x: 92, z: 8 }, w), 'toMogao'); assert.equal(edgeAt(w.arrive.mogao, w), null); assert.ok(Math.abs(arrivalYaw(w.spawn, w) - Math.PI / 2) < .3); assert.ok(EDGE.length > 5);
});
