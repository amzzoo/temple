// 弥勒楼阁的地图（#794）：从园子走进门、绕着座、南北两座楼阁都走得到、走得回来；里外只从门里过，飞也一样
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMaitreya, elevation, DOOR, YARD, SEAT, SIDE, NEAR, CHILD, TOWER, FLY_HIGH, sidePosts } from '../shared/maitreya.js';
import { buildBorobudur } from '../shared/borobudur.js';
import { Room, walkable, clearPath, findPath, edgeAt, glide } from '../shared/room.js';

const w = buildMaitreya(), at = (x, z) => ({ x, z });

test('从园子到门里每一处走得到、走得回来；大路从落脚处一直通进门、通到座前', () => {
  assert.equal(edgeAt(w.spawn, w), null); assert.equal(edgeAt(at(YARD.west + 1, 2), w), 'toBorobudur');
  const goals = { yard: at(-15.4, 12), pool: at(-24, 19.4), door: at(-3, 0), inside: at(6, 0), seat: at(56, 0), behind: at(82, 0), side: at(SIDE.x, SIDE.z - 4.4), side2: at(SIDE.x, -SIDE.z + 4.4), round: at(SIDE.x, SIDE.z + 4.6), bow: at(CHILD.out.x - 1, CHILD.out.z) };
  for (const [name, g] of Object.entries(goals)) { assert.ok(walkable(g.x, g.z, w), name); for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) { const path = findPath(a, b, w); assert.ok(path, name); let p = a; for (const q of path) { assert.ok(clearPath(p, q, w), name); p = q; } } }
  assert.ok(clearPath(w.spawn, at(56, 0), w), '笔直的一条');
});
test('墙、座、柱、立在地上的楼阁走不进去；善财站的地方不会被踩到', () => {
  for (const [x, z] of [[0, 4], [0, -4], [TOWER.x, 14], [SEAT.x, 0], [SIDE.x, SIDE.z], [CHILD.out.x, CHILD.out.z], [CHILD.in.x, CHILD.in.z], ...sidePosts(1), ...sidePosts(-1), ...NEAR.filter((q) => !q[1]).map(([x, , z]) => [x, z])]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  assert.equal(elevation(-30, 0), YARD.y); assert.equal(elevation(-5, 0), 0); assert.equal(elevation(20, 0), 0); for (let x = -14; x < -9; x += .05) assert.ok(Math.abs(elevation(x, 0) - elevation(x + .05, 0)) < .2);
});
test('飞：门洞里过得去，墙上过不去；里面飞得到高处，碰得到楼阁', () => {
  const go = (a, b, h) => glide({ ...a, h }, { ...b, h }, w).clear; assert.ok(go(at(-8, 0), at(10, 0), 2.5)); assert.ok(!go(at(-8, 0), at(10, 0), 12)); assert.ok(!go(at(-8, 9), at(10, 9), 60)); assert.ok(go(at(20, 0), at(120, 0), 30)); const p = NEAR[0]; assert.ok(!go(at(p[0], p[2] - 9), at(p[0], p[2] + 12), 6)); assert.ok(FLY_HIGH > 60);
});
test('里面比外面大得多；经文没写名字的不挂牌子；和婆罗浮屠来回走得通', () => {
  assert.ok((134 - 1.8) * 116 > 20 * (2 * TOWER.half) ** 2); assert.deepEqual(Object.keys(w.objects), ['toBorobudur']); assert.ok(DOOR.lane < DOOR.half);
  const b = buildBorobudur(), room = new Room({ now: () => 1e9, maps: { borobudur: b, maitreya: w } }), p = room.join('maitreyaabcdefghijklmno').person, gate = b.objects.toMaitreya; assert.ok(walkable(gate.x, 0, b)); assert.ok(findPath(b.spawn, at(gate.x, 0), b)); assert.equal(edgeAt(b.arrive.maitreya, b), null);
  Object.assign(p, { map: 'borobudur', x: gate.x, dx: gate.x, z: 0, dz: 0 }); assert.equal(room.go(p.id, 'maitreya').from, 'borobudur'); assert.ok(Math.hypot(p.x - w.spawn.x, p.z) < 3); const r2 = new Room({ now: () => 2e9, maps: { maitreya: w, borobudur: b } }), q = r2.join('maitreyaabcdefghijklmno').person; Object.assign(q, { x: YARD.west + 1, dx: YARD.west + 1, z: 0, dz: 0 }); assert.equal(r2.go(q.id, 'borobudur').from, 'maitreya'); assert.ok(Math.hypot(q.x + 69.5, q.z) < 3);
});
