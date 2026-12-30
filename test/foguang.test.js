// 佛光寺的地图：从山门一路走上陡阶，进东大殿，绕佛坛一圈；尺寸和查到的资料对得上
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFoguang, elevation, HALL, ROWS, LINES, BAY, END, COLUMN, ALTAR, TOP, FLOOR, STAIR, KILN, MID, TERRACE, GATE, PILLAR857, PILLAR877, PAGODA, WENSHU } from '../shared/foguang.js';
import { walkable, clearPath, findPath } from '../shared/room.js';

const w = buildFoguang();
const length = (path, from) => path.reduce(([d, a], b) => [d + Math.hypot(b.x - a.x, b.z - a.z), b], [0, from])[0];

test('院落、陡阶、高台、殿里、佛坛后面、祖师塔都走得到，也走得回来；从落脚点到佛坛前不到一分钟', () => {
  for (const [x, z] of [[GATE.x, 0], [-30, -10], [-15, 11], [0, 0], [16, 0], [24, 0], [31.5, 0], [33, 22], [ROWS[1] + 1, 0], [ALTAR.x0 - 1, 9], [HALL.x, HALL.hz - 2.1], [HALL.x, -HALL.hz + 2.1], [ROWS[4] - 2, 0], [57, 22], [57, -22], [PAGODA.x - 2.6, PAGODA.z]]) {
    const g = { x, z }; assert.ok(walkable(x, z, w), `${x},${z}`);
    for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) { const path = findPath(a, b, w); assert.ok(path, `${x},${z}`); assert.ok(length(path, a) / 2.4 < 75, `${x},${z} 太远`); let at = a; for (const q of path) { assert.ok(clearPath(at, q, w)); at = q; } }
  }
  assert.ok(length(findPath(w.spawn, { x: ALTAR.x0 - 1, z: 0 }, w), w.spawn) / 2.4 < 60);
});

test('墙、柱、佛坛、幢、塔穿不过去；台基只能从中间的踏道上；阶两边走不出去', () => {
  for (const [x, z] of [[HALL.x, 0], [HALL.x, HALL.hz], [ROWS[4], 0], [ROWS[1], LINES[2]], [ROWS[0], LINES[3]], [ROWS[0], HALL.hz - 2], [PILLAR857.x, 0], [PILLAR877.x, PILLAR877.z], [PAGODA.x, PAGODA.z], [24, 2.2], [20, 8], [WENSHU.x, WENSHU.z]]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  assert.ok(!clearPath({ x: 38, z: 10 }, { x: 41, z: 10 }, w)); assert.ok(!clearPath({ x: HALL.x, z: 24 }, { x: HALL.x, z: 15 }, w));
});

test('尺寸：面阔约 34 米、进深约 17.66 米、佛坛高 74 厘米、高台高 12–13 米、37 级坡度过 45 度、台沿到殿约 10 米、幢高', () => {
  assert.ok(Math.abs(5 * BAY + 2 * END - 34) < .3); assert.ok(Math.abs(4 * END - 17.66) < .05); assert.ok(Math.abs(COLUMN - 5) < .1); assert.equal(ALTAR.h, .74); assert.ok(Math.abs(ALTAR.x1 - ALTAR.x0 - 1.5 * END) < .5);
  assert.ok(TOP - MID.y > 12 && TOP - MID.y < 13); assert.equal(STAIR.n, 37); assert.ok(STAIR.rise > STAIR.tread); assert.ok(Math.abs(HALL.x - HALL.hx - HALL.out - TERRACE.x0 - 10) < .01); assert.equal(PILLAR857.h, 3.24); assert.equal(PILLAR877.h, 4.9);
});

test('高低：中轴上一路往上，没有断开的台阶；殿朝西，正面在 x 小的一边', () => {
  let last = 0; for (let x = GATE.x; x <= ROWS[4]; x += .05) { const y = elevation(x, 0); assert.ok(y >= last - 1e-9 && y - last < .12, `${x.toFixed(2)}`); last = y; } assert.equal(last, FLOOR);
  assert.equal(elevation(KILN.x0 + 1, 0), KILN.y); assert.ok(ROWS[0] < ROWS[4] && ALTAR.x0 > ROWS[1]);
});

test('接进网站：云顶塔院西边的山路走得到尽头，两边的带子互通，回来落在山路口（#714）', async () => {
  const { buildMountain, STOPS, TRAIL, trailZ, elevation: hill } = await import('../shared/land.js'), { Room, edgeAt } = await import('../shared/room.js');
  const M = buildMountain(), up = M.objects.toFoguang, out = w.objects.toMountain, room = new Room({ now: () => 1e9, maps: { mountain: M, foguang: w } });
  for (const s of STOPS) assert.ok(findPath(s, { x: up.x, z: up.z }, M), s.key);
  assert.ok(findPath(M.arrive.foguang, STOPS[0], M)); assert.ok(findPath(w.spawn, { x: out.x, z: out.z }, w));
  assert.equal(edgeAt(M.arrive.foguang, M), null); assert.equal(edgeAt(w.spawn, w), null);
  let last = 15; for (let x = TRAIL.x0; x >= TRAIL.x1; x -= .1) { const y = hill(x, trailZ(x)); assert.ok(y >= last - 1e-6 && y - last < .12, String(x)); last = y; }
  const p = room.join('foguangabcdefghijklmnop').person; p.map = 'mountain'; p.x = p.dx = up.x; p.z = p.dz = up.z; assert.equal(edgeAt(p, M), 'toFoguang');
  assert.equal(room.go(p.id, 'foguang').from, 'mountain'); assert.ok(Math.hypot(p.x - w.spawn.x, p.z) < 3); assert.equal(w.fly, undefined);
  p.x = p.dx = out.x; p.z = p.dz = out.z; p.last.go = 0; assert.equal(edgeAt(p, w), 'toMountain');
  assert.equal(room.go(p.id, 'mountain').from, 'foguang'); assert.ok(Math.hypot(p.x - M.arrive.foguang.x, p.z - M.arrive.foguang.z) < 2);
});
