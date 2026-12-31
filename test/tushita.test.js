// 兜率天的地图：几处各有各的地方，都走得到、走得回来；尺寸照 docs/sutra/scale.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTushita, elevation, HILL, PALACE, WALL, WALL_OUT, wallRing, TOWER, GARDEN, CANAL, canalAngle, around, FLOWER_AT, PILLAR_AT, THRONE, MANI, TREES, SHORE, DEVA, MAITREYA, FLY_BOUNDS, FAR_FROM } from '../shared/tushita.js';
import { walkable, clearPath, findPath, edgeAt } from '../shared/room.js';

const w = buildTushita(), length = (a, path) => path.reduce((s, q) => { const d = Math.hypot(q.x - a.x, q.z - a.z); a = q; return s + d; }, 0);
const gate = (r) => around(PALACE, PALACE.gate, r);

test('约 500×500 米、可以飞、飞不到远景那里；几处互不重叠（座放在园外是设计，经文和宫、园、柱在一处）', () => {
  const xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]), b = FLY_BOUNDS;
  for (const v of [xs, zs]) { const s = Math.max(...v) - Math.min(...v); assert.ok(s > 460 && s < 520, String(s)); }
  assert.ok(Math.min(...xs) >= b.x0 && Math.max(...xs) <= b.x1 && Math.min(...zs) >= b.z0 && Math.max(...zs) <= b.z1); assert.ok(Math.hypot(b.x1, b.z0) < FAR_FROM);
  assert.equal(w.fly, true); assert.deepEqual([Math.min(...w.flyBounds.map((p) => p[0])), Math.max(...w.flyBounds.map((p) => p[0])), Math.min(...w.flyBounds.map((p) => p[1])), Math.max(...w.flyBounds.map((p) => p[1]))], [b.x0, b.x1, b.z0, b.z1]);
  const spots = [[HILL, 40], [PALACE, WALL_OUT], [TOWER, GARDEN], [THRONE, 15], [MANI, MANI.flat]];
  for (const [i, [a, ra]] of spots.entries()) for (const [c, rc] of spots.slice(i + 1)) assert.ok(Math.hypot(a.x - c.x, a.z - c.z) > ra + rc);
});

test('照经文：七重垣，高厚 62∶14 由旬；四十九重；八条渠；四朵花、四根宝柱；弥勒是天人的四倍由旬', () => {
  assert.equal(PALACE.rings, 7); assert.ok(Math.abs(WALL.height / WALL.thick - 62 / 14) < .02); assert.ok(wallRing(6).r0 === PALACE.court);
  assert.equal(TOWER.tiers, 49); assert.equal(CANAL.n, 8); assert.equal(FLOWER_AT.length, 4); assert.equal(PILLAR_AT.length, 4);
  assert.ok(Math.abs(MAITREYA / DEVA - 4 ** (1 / 3)) < .01); assert.equal(THRONE.height, DEVA);
});

test('每一处都走得到、走得回来，每一段都不碰东西；主景走一分钟以内到得了', () => {
  const goals = { gate: gate(WALL_OUT + 6), passage: gate(60), court: gate(PALACE.court - 4), behind: around(PALACE, PALACE.gate + Math.PI, PALACE.court - 5), throne: [THRONE.x, THRONE.z + 11], mani: [MANI.x - 14, MANI.z], maniEast: [MANI.x + 26, MANI.z],
    walk: around(TOWER, canalAngle(0, 42), 42), inner: around(TOWER, 1.2, 30), north: around(TOWER, -Math.PI / 2 + .2, 70), east: [205, 60], west: [-205, -110] };
  for (const [name, [x, z]] of Object.entries(goals)) {
    const g = { x, z }; assert.ok(walkable(x, z, w), name);
    for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) {
      const path = findPath(a, b, w); assert.ok(path, name); let p = a; for (const q of path) { assert.ok(clearPath(p, q, w), name); p = q; }
      if (name === 'gate') assert.ok(length(a, path) / 2.4 < 60); assert.ok(length(a, path) / 2.4 < 240, name);
    }
  }
});

test('垣、水、座、柱、树干挡路；门道一直线通到院子里；坡不陡', () => {
  for (const [x, z] of [around(PALACE, 0, 60), around(PALACE, 3, 90), [PALACE.x, PALACE.z], [TOWER.x, TOWER.z], around(TOWER, canalAngle(3, 70), 70), [THRONE.x, THRONE.z], [MANI.x, MANI.z], ...FLOWER_AT, ...PILLAR_AT, ...TREES]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  const [ax, az] = gate(WALL_OUT + 5), [bx, bz] = gate(PALACE.court - 4); assert.ok(clearPath({ x: ax, z: az }, { x: bx, z: bz }, w));
  for (let x = -230; x < 230; x += 3) for (let z = -240; z < 245; z += 3) if (walkable(x, z, w)) assert.ok(Math.hypot(elevation(x + .5, z) - elevation(x - .5, z), elevation(x, z + .5) - elevation(x, z - .5)) < .36, `${x},${z}`);
});

test('树、柱都立在岛上、不挡别的东西；落脚点不在带子里，走到最南边就碰到', () => {
  const rest = { ...w, blocks: Object.fromEntries(Object.entries(w.blocks).filter(([k]) => !k.startsWith('tree'))) };
  for (const [x, z] of TREES) for (let a = 0; a < 6.2; a += .5) assert.ok(walkable(x + Math.cos(a) * 4, z + Math.sin(a) * 4, rest), `${x},${z}`);
  assert.equal(edgeAt(w.spawn, w), null); assert.ok(walkable(w.spawn.x, w.spawn.z, w)); assert.equal(edgeAt({ x: 3, z: 246 }, w), 'toYama'); assert.ok(walkable(3, 246, w)); assert.ok(SHORE.length < 50);
});
