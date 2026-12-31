// 化乐天的地图：约 400 米见方、平的；几座宫殿都走得到、走得回来；变化出来的东西只在自己的画面里
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildNirmanarati, elevation, HALL, HALL_POSTS, VAULT, VAULT_POSTS, vaultAt, TOWER, CLOUD, GROVES, TREES, REACH, EDGE_S, FAR_FROM, DEVA } from '../shared/nirmanarati.js';
import { walkable, clearPath, findPath, edgeAt, glide } from '../shared/room.js';

const w = buildNirmanarati(), at = (x, z) => ({ x, z });

test('约 400×400 米、可以飞、平的；远处的宫殿飞不到', () => {
  for (const k of [0, 1]) { const v = w.walk.map((p) => p[k]), s = Math.max(...v) - Math.min(...v); assert.ok(s > 380 && s < 420, String(s)); }
  assert.equal(w.fly, true); assert.equal(w.flyHigh, 40); assert.ok(Math.hypot(REACH, REACH) < FAR_FROM); assert.equal(elevation(30, 40), 0); assert.equal(DEVA, 13);
});

test('每一处都走得到、走得回来；殿里、堂里走得进去；浮在空中的两座从底下走过去', () => {
  const [vx, vz] = vaultAt(0, 0), goals = { inHall: at(HALL.x + 14, HALL.z), behind: at(HALL.x, HALL.z - 44), vault: at(vx, vz), under: at(TOWER.x, TOWER.z), cloud: at(CLOUD.x, CLOUD.z), west: at(-190, 0), east: at(190, 0), north: at(0, -194), ...Object.fromEntries(GROVES.map((g, i) => ['grove' + i, at(g.x, g.z)])) };
  for (const [name, g] of Object.entries(goals)) { assert.ok(walkable(g.x, g.z, w), name); for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) { const path = findPath(a, b, w); assert.ok(path, name); let p = a; for (const q of path) { assert.ok(clearPath(p, q, w), name); p = q; } } }
  const [ax, az] = vaultAt(-40, 0), [bx, bz] = vaultAt(40, 0); assert.ok(clearPath(at(ax, az), at(bx, bz), w), '拱堂从中间穿得过去');
});

test('柱、大莲、树干挡路；落脚处不在带子里，走到最南边就碰到', () => {
  for (const [x, z] of [...HALL_POSTS, ...VAULT_POSTS, ...TREES, [HALL.x, HALL.z]]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  assert.equal(edgeAt(w.spawn, w), null); assert.equal(edgeAt(at(3, EDGE_S - 3), w), 'toTushita'); assert.ok(walkable(3, EDGE_S - 3, w));
});

test('飞：圆殿、拱堂、空中的两座要绕；空地上随便飞', () => {
  const go = (a, b, h) => glide({ ...a, h }, { ...b, h }, w).clear;
  assert.ok(!go(at(HALL.x, HALL.z + 90), at(HALL.x + 2, HALL.z - 80), 20)); assert.ok(!go(at(TOWER.x - 80, TOWER.z), at(TOWER.x + 85, TOWER.z), 38)); assert.ok(!go(at(CLOUD.x, CLOUD.z + 90), at(CLOUD.x, CLOUD.z - 40), 38));
  assert.ok(go(at(0, 178), at(-150, 60), 38)); assert.ok(go(at(0, 178), at(40, 20), 38)); assert.ok(go(at(TOWER.x - 8, TOWER.z), at(TOWER.x + 8, TOWER.z), 4), '底下低低地飞得过去');
});

test('「自化」只在画面里：共享地图、协议、服务器里没有它', () => {
  for (const f of ['shared/nirmanarati.js', 'shared/room.js', 'shared/rules.js', 'server/main.js']) assert.ok(!/createBloom|nirmanarati-bloom\.js'/.test(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')), f);
  assert.ok(Object.keys(w.blocks).every((k) => /^(post|pillar|tree)\d+$|^lotus$/.test(k)));
});
