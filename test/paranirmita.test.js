// 他化自在天的地图：约 400 米，像一只碗；大殿走得进去，每一处走得到、走得回来；两头和化乐天接得上；送过来的宝物只在自己的画面里
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildParanirmita, elevation, heightAt, HALL, THRONE, SEATS, VAULTS, ROUNDS, POSTS, LAKES, LAKE_R, SHORE, DEVA, FAR_FROM, LANE } from '../shared/paranirmita.js';
import { buildNirmanarati } from '../shared/nirmanarati.js';
import { walkable, clearPath, findPath, edgeAt, flyPath, Room } from '../shared/room.js';

const w = buildParanirmita(), at = (x, z) => ({ x, z });

test('约 400×400 米、可以飞；坡都走得上去；落在高处，大殿在碗底的台上；外面的走不到也飞不到', () => {
  for (const k of [0, 1]) { const v = w.walk.map((p) => p[k]), s = Math.max(...v) - Math.min(...v); assert.ok(s > 380 && s < 420, String(s)); }
  assert.equal(w.fly, true); assert.equal(w.flyHigh, 40); assert.equal(DEVA, 16.4); for (let r = 0; r < 260; r += .25) assert.ok(Math.abs(heightAt(r + .25) - heightAt(r)) / .25 < .36, String(r));
  assert.ok(elevation(0, 178) > elevation(0, 75) + 15 && elevation(HALL.x, HALL.z) === HALL.y); for (const [x, z] of SHORE) assert.ok(Math.hypot(x, z) < LANE - 8 && Math.hypot(x, z) < FAR_FROM - 40);
});

test('每一处都走得到、走得回来；大殿四面都能进、能穿过去', () => {
  const goals = { inHall: at(0, HALL.z + 12), behind: at(0, -100), east: at(130, HALL.z), west: at(-130, HALL.z), lake: at(LAKES[1][0] + LAKE_R + 3, LAKES[1][1]), ne: at(150, -120), north: at(0, -190), far: at(-190, 0) };
  for (const [name, g] of Object.entries(goals)) { assert.ok(walkable(g.x, g.z, w), name); for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) { const path = findPath(a, b, w); assert.ok(path, name); let p = a; for (const q of path) { assert.ok(clearPath(p, q, w), name); p = q; } } }
  for (const [x, z] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) assert.ok(clearPath(at(HALL.x + x * 60, HALL.z + z * 60), at(HALL.x + x * 12, HALL.z + z * 12), w), '门道从正面走得进去');
});

test('座、殿、柱、湖挡路；一座在正中、八座在八方，都空着；落脚处不在带子里，走到最南边就碰到', () => {
  assert.equal(SEATS.length, 8); for (const [x, z] of [...SEATS, ...VAULTS, ...ROUNDS, ...POSTS, ...LAKES, [HALL.x, HALL.z]]) assert.ok(!walkable(x, z, w), `${x},${z}`); assert.ok(THRONE.r < HALL.room / 2);
  assert.equal(edgeAt(w.spawn, w), null); assert.equal(edgeAt(at(3, 190.5), w), 'toNirmanarati'); assert.ok(walkable(3, 190.5, w)); assert.deepEqual(Object.keys(w.objects), ['toNirmanarati'], '欲界最上一层，没有再往上的出口');
});

test('飞：大殿、坡上的宝殿要绕；空地上随便飞', () => {
  assert.ok(!flyPath(at(0, 120), at(0, -150), w)); assert.ok(!flyPath(at(-120, HALL.z), at(120, HALL.z), w)); assert.ok(flyPath(at(0, 178), at(0, 70), w)); assert.ok(flyPath(at(60, 80), at(-60, 85), w)); assert.ok(flyPath(at(0, 178), at(-92, 20), w));
});

test('和化乐天两头接得上：化乐天最北边走上来，他化自在天最南边走回去', () => {
  const N = buildNirmanarati(), up = N.objects.toParanirmita, room = new Room({ now: () => 1e9, maps: { nirmanarati: N, paranirmita: w } });
  assert.equal(edgeAt(up, N), 'toParanirmita'); assert.equal(edgeAt(N.arrive.paranirmita, N), null); assert.ok(findPath(N.spawn, up, N)); assert.ok(findPath(N.arrive.paranirmita, at(0, 194.5), N));
  const p = room.join('paraabcdefghijklmnopqrst').person; assert.equal(p.map, 'nirmanarati'); Object.assign(p, { x: up.x, dx: up.x, z: up.z, dz: up.z }); assert.equal(room.go(p.id, 'paranirmita').from, 'nirmanarati'); assert.ok(Math.hypot(p.x - w.arrive.nirmanarati.x, p.z - w.arrive.nirmanarati.z) < 3);
  const back = new Room({ now: () => 2e9, maps: { nirmanarati: N, paranirmita: w } }), q = back.join('parabcdefghijklmnopqrstu').person; Object.assign(q, { map: 'paranirmita', x: 0, dx: 0, z: 190.5, dz: 190.5 }); assert.equal(back.go(q.id, 'nirmanarati').from, 'paranirmita'); assert.ok(Math.hypot(q.x - N.arrive.paranirmita.x, q.z - N.arrive.paranirmita.z) < 3);
});

test('「他化」只在画面里：共享地图、协议、服务器里没有它', () => {
  for (const f of ['shared/paranirmita.js', 'shared/room.js', 'shared/rules.js', 'server/main.js']) assert.ok(!/createGifts|paranirmita-gifts/.test(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')), f);
});
