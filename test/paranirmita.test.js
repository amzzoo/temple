// 他化自在天的地图：约 400 米，像一只碗；大殿走得进去，每一处走得到、走得回来；两头和化乐天接得上；送过来的宝物只在自己的画面里
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildParanirmita, elevation, heightAt, HALL, THRONE, SEATS, SHRINES, KINDS, RIM_R, POSTS, LAKES, LAKE_R, SHORE, DEVA, FAR_FROM, LANE } from '../shared/paranirmita.js';
import { buildNirmanarati } from '../shared/nirmanarati.js';
import { walkable, clearPath, findPath, edgeAt, glide, Room } from '../shared/room.js';

const w = buildParanirmita(), at = (x, z) => ({ x, z });

test('约 400×400 米、可以飞；坡都走得上去；落在高处，大殿在碗底的台上；外面的走不到也飞不到', () => {
  for (const k of [0, 1]) { const v = w.walk.map((p) => p[k]), s = Math.max(...v) - Math.min(...v); assert.ok(s > 380 && s < 420, String(s)); }
  assert.equal(w.fly, true); assert.equal(w.flyHigh, 60); assert.equal(DEVA, 16.4); for (let r = 0; r < 260; r += .25) assert.ok(Math.abs(heightAt(r + .25) - heightAt(r)) / .25 < .36, String(r));
  assert.ok(elevation(0, 178) > elevation(0, 75) + 15 && elevation(HALL.x, HALL.z) === HALL.y); for (const [x, z] of SHORE) assert.ok(Math.hypot(x, z) < LANE - 8 && Math.hypot(x, z) < FAR_FROM - 40);
});

test('每一处都走得到、走得回来；大殿四面都能进、能穿过去', () => {
  const goals = { inHall: at(0, HALL.z + 12), behind: at(0, -100), east: at(130, HALL.z), west: at(-130, HALL.z), lake: at(LAKES[1][0] + LAKE_R + 3, LAKES[1][1]), ne: at(150, -120), north: at(0, -190), far: at(-190, 0) };
  for (const [name, g] of Object.entries(goals)) { assert.ok(walkable(g.x, g.z, w), name); for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) { const path = findPath(a, b, w); assert.ok(path, name); let p = a; for (const q of path) { assert.ok(clearPath(p, q, w), name); p = q; } } }
  for (const [x, z] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) assert.ok(clearPath(at(HALL.x + x * 60, HALL.z + z * 60), at(HALL.x + x * 12, HALL.z + z * 12), w), '门道从正面走得进去');
});

test('坡上的宝殿：四种样式都有，往上一圈比一圈密，互相不碰；最外面一重在范围外、远景里面', () => {
  const rings = [1, 2, 3].map((n) => SHRINES.filter((o) => o.ring === n)); assert.deepEqual(rings.map((r) => r.length), [14, 16, 37]); for (const r of rings) assert.ok(new Set(r.map((o) => o.kind)).size >= 3); assert.equal(new Set(SHRINES.map((o) => o.kind)).size, 4);
  const gap = (r) => Math.min(...r.map((o) => Math.min(...r.filter((q) => q !== o).map((q) => Math.hypot(o.x - q.x, o.z - q.z))))); const g = rings.map(gap); assert.ok(g[0] > g[1] && g[1] > g[2], g.join());
  const R = (o) => Math.hypot(KINDS[o.kind].w, KINDS[o.kind].d) * o.size; for (const [i, a] of SHRINES.entries()) for (const b of SHRINES.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > R(a) + R(b) - 4, `${a.x},${a.z} ${b.x},${b.z}`);
  for (const o of SHRINES) { const d = Math.hypot(o.x, o.z); if (o.ring < 3) assert.ok(d + R(o) < LANE - 8 || o.kind === 'round', `${d}`); else assert.ok(d - R(o) > LANE + 7 && d + KINDS[o.kind].d * o.size < FAR_FROM + 1, `${o.kind} ${d}`); } assert.equal(RIM_R > LANE, true);
});

test('座、殿、柱、湖挡路；一座在正中、八座在八方，都空着；落脚处不在带子里，走到最南边就碰到', () => {
  assert.equal(SEATS.length, 8); for (const [x, z] of [...SEATS, ...SHRINES.map((o) => [o.x, o.z]), ...POSTS, ...LAKES, [HALL.x, HALL.z]]) assert.ok(!walkable(x, z, w), `${x},${z}`); assert.ok(THRONE.r < HALL.room / 2);
  assert.equal(edgeAt(w.spawn, w), null); assert.equal(edgeAt(at(3, 190.5), w), 'toNirmanarati'); assert.ok(walkable(3, 190.5, w)); assert.deepEqual(Object.keys(w.objects), ['toNirmanarati'], '欲界最上一层，没有再往上的出口');
});

test('飞：大殿、坡上的宝殿要绕；空地上随便飞', () => {
  const go = (a, b, h) => glide({ ...a, h }, { ...b, h }, w).clear;
  assert.ok(!go(at(0, 120), at(0, -150), 40)); assert.ok(!go(at(-120, HALL.z), at(120, HALL.z), 40)); assert.ok(go(at(0, 178), at(0, 70), 40)); assert.ok(go(at(60, 80), at(-60, 85), 40)); assert.ok(go(at(0, 178), at(-92, 20), 55));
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
