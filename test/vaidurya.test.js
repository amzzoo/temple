// 净琉璃世界的地图（#794）：城外走进城门、上中台、绕日月两阁都走得到、走得回来；经没有写的东西不在里面；飞的时候碰得到房子
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildVaidurya, elevation, CORDS, RING, ROAD, AVENUE, TERRACE, THRONE, PALACES, CORNERS, SUN, MOON, LIBRARY, GATE, QUE, FLY_HIGH, PAVILION, PAVILION_POSTS, WINGS, GALLERY, wingPost } from '../shared/vaidurya.js';
import { walkable, clearPath, findPath, edgeAt, glide } from '../shared/room.js';

const w = buildVaidurya(), at = (x, z) => ({ x, z });

test('从城外到城里每一处走得到、走得回来；大道从落脚处一直通到座前', () => {
  assert.equal(edgeAt(w.spawn, w), null); assert.equal(edgeAt(at(-155, 2), w), 'toMountain');
  const goals = { gate: at(-60, 0), seat: at(-4, 0), behind: at(8, 3), sun: at(0, 36), moon: at(0, -36), sunBack: at(0, 57), library: at(38, 0), east: at(56, 20), ne: at(47, -47), sw: at(-47, 47), gallery: at(-30, 55.4), ropes: at(-36, 36) };
  for (const [name, g] of Object.entries(goals)) { assert.ok(walkable(g.x, g.z, w), name); for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) { const path = findPath(a, b, w); assert.ok(path, name); let p = a; for (const q of path) { assert.ok(clearPath(p, q, w), name); p = q; } } }
  assert.ok(clearPath(w.spawn, at(-4, 0), w), '笔直的一条');
});

test('房子、座、柱挡路；中台四面有踏道，别处上不去；座不会被踩到', () => {
  for (const [x, z] of [...PALACES, ...CORNERS, [SUN.x, SUN.z], [MOON.x, MOON.z], [LIBRARY.x, 0], [THRONE.x, 0], [QUE.x, QUE.z], [GATE.x, 8], ...PAVILION_POSTS, ...WINGS.flatMap((g) => Array.from({ length: GALLERY.n + 1 }, (_, i) => wingPost(g, i)))]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) assert.ok(clearPath(at(x * 20, z * 20), at(x * 9.4, z * 9.4), w)); assert.ok(!clearPath(at(-14, 7), at(-6, 7), w));
  assert.equal(elevation(0, 5), TERRACE.y); assert.equal(elevation(-30, 0), 0); for (let x = -14; x < -9; x += .05) assert.ok(Math.abs(elevation(x, 0) - elevation(x + .05, 0)) < .17);
});

test('金绳只有主道、两道边、几道横的和中台外一圈，左右对称；没有经文没写的水、树、莲、鸟', () => {
  assert.ok(CORDS.length <= 16); const key = (c) => [c[0], Math.min(c[1], c[3]), c[2], Math.max(c[1], c[3])].join(); const all = new Set(CORDS.map(key)); for (const [a, b, c, d] of CORDS) assert.ok(all.has(key([a, -b, c, -d])), String([a, b, c, d])); assert.ok(RING > TERRACE.foot && AVENUE < ROAD); for (const [a, b, c, d] of CORDS) if (a === c && Math.abs(a) > 10) assert.equal(b, -d);
  assert.ok(!/pool|tree|lotus|bird|lake|lamp/i.test(Object.keys(w.blocks).join() + Object.keys(w.objects).join())); assert.deepEqual(Object.keys(w.objects), ['toMountain']);
});

test('飞：最高飞得过阁顶；中台高阁、双阙要绕，城墙上面过得去，门洞里过得去', () => {
  const go = (a, b, h) => glide({ ...a, h }, { ...b, h }, w).clear; assert.ok(FLY_HIGH > PAVILION.top + 8);
  assert.ok(!go(at(-40, 0), at(40, 0), 22)); assert.ok(go(at(-40, 0), at(40, 0), 66)); assert.ok(!go(at(-73, 50), at(-73, -50), 14)); assert.ok(go(at(-30, 40), at(-30, 90 - 8), 20)); assert.ok(!go(at(-30, 40), at(-30, 80), 6)); assert.ok(go(at(-90, 0), at(-50, 0), 3)); assert.ok(!go(at(-90, 0), at(-50, 0), 12));
});
