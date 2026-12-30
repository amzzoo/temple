// 莫高窟的地图：过河、进第 45 窟、上栈道、进第 285 窟和禅室、到观景台，都走得到、走得回来
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMogao, elevation, C285, C45, CELLS, TREES, ROCKS, JARS, VIEW, FORD, FLIGHTS, DECK, streamX, WATER } from '../shared/mogao.js';
import { walkable, clearPath, findPath, edgeAt } from '../shared/room.js';
import './_browser-paths.js';
const { arrivalYaw } = await import('../public/scene3d/geom.js');

const w = buildMogao(), length = (path, from) => path.reduce(([d, a], b) => [d + Math.hypot(b.x - a.x, b.z - a.z), b], [0, from])[0];
const room45 = { x: -56, z: C45.z }, room285 = { x: -54.6, z: C285.z }, view = { x: -44, z: -45 };

test('两座窟、八间禅室、栈道、观景台都走得到，也走得回来', () => {
  for (const g of [room45, room285, { x: -59, z: C285.z }, view, { x: -47, z: -6.5 }, { x: -30, z: -20 }, { x: 40, z: 10 }, ...CELLS.map((c) => ({ x: c.x, z: c.z + c.s * .5 }))]) {
    assert.ok(walkable(g.x, g.z, w), JSON.stringify(g));
    for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) { const path = findPath(a, b, w); assert.ok(path, JSON.stringify(g)); let p = a; for (const q of path) { assert.ok(clearPath(p, q, w)); p = q; } }
  }
});

test('从河边进两座窟、到观景台，再走回来：两到四分钟', () => {
  let at = w.spawn, sum = 0; for (const p of [room45, { x: C285.way - .8, z: C285.z }, { x: -59, z: C285.z }, { x: CELLS[5].x, z: CELLS[5].z + .5 }, view, w.spawn]) { const path = findPath(at, p, w); sum += length(path, at); at = p; }
  const s = sum / 2.4; console.log(`走一遍 ${Math.round(sum)} 米，${Math.round(s)} 秒`); assert.ok(s > 120 && s < 240, String(s));
});

test('崖、河、树、石头不能穿过去；过河只有踏脚石', () => {
  for (const [x, z] of [[-52, 5], [-52, -15], [-56, 10], [C45.back - .5, C45.z], [streamX(20), 20], [streamX(45), 45], [-48, 19.7 + 1], [JARS.x, JARS.z], ...[...TREES, ...ROCKS].map((p) => [p.x, p.z])]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  for (const x of [C285.way - .5, -56.6, C285.back + .5]) assert.ok(walkable(x, C285.z, w), '第 285 窟中间空着，没有坛'); assert.ok(!('altar' in w.blocks));
  assert.ok(FORD.top > WATER && elevation(streamX(20), 20) < WATER - .2);
});

test('栈道一级一级不陡，两头接得上；出口在东岸，刚到时面向崖', () => {
  const x = (DECK.x0 + DECK.x1) / 2; let last = elevation(x, 10.3); assert.ok(Math.abs(last) < .05); for (let z = 10.3; z > VIEW.z0; z -= .1) { const y = elevation(x, z); assert.ok(y - last < .06 && y >= last - .001, String(z)); last = y; } assert.equal(last, C285.y);
  for (const f of FLIGHTS) assert.ok((f.y1 - f.y0) / f.n <= .2);
  assert.equal(edgeAt({ x: 56.4, z: 40 }, w), 'toMountain'); assert.equal(edgeAt(w.arrive.mountain, w), null); assert.equal(arrivalYaw(w.spawn, w), Math.PI / 2);
  const xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]); assert.ok(Math.max(...xs) - Math.min(...xs) <= 130 && Math.max(...zs) - Math.min(...zs) <= 130);
});

test('去阿旃陀的路（#772）：从东岸、从阿旃陀回来的地方都走得到崖下北边的尽头；踩上去就是出口，刚回来不会又被送走', () => {
  for (const a of [w.spawn, w.arrive.ajanta]) { let p = a; const path = findPath(a, { x: -27.9, z: -36.8 }, w); assert.ok(path); for (const q of path) { assert.ok(clearPath(p, q, w)); p = q; } assert.equal(edgeAt(p, w), 'toAjanta'); }
  assert.ok(walkable(w.arrive.ajanta.x, w.arrive.ajanta.z, w)); assert.equal(edgeAt(w.arrive.ajanta, w), null); assert.equal(w.objects.toAjanta.to, 'ajanta'); assert.equal(edgeAt({ x: -34, z: -28 }, w), null);
});
