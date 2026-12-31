// 南宋径山寺的地图：从双径走上来，过五凤楼、长廊进僧堂，沿单走一圈；僧堂的尺寸和图上写的对得上
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildJingshansong, elevation, CHI, SEAT, DAN, BOX, SENG, OUTER, DANS, PLACES, SAINT, HEARTH, GATE, HALL, DHARMA, BELL, KITCHEN, WELL, LONGWANG, PATHS, FOOT, YUETAI, SIDE, pathX } from '../shared/jingshansong.js';
import { walkable, clearPath, findPath } from '../shared/room.js';

const w = buildJingshansong(), Z = SENG.z;
const length = (path, from) => path.reduce(([d, a], b) => [d + Math.hypot(b.x - a.x, b.z - a.z), b], [0, from])[0];

test('山门、院子、月台、法堂前、井、钟楼、僧堂里里外外都走得到，也走得回来；从山脚到僧堂不到一分钟', () => {
  for (const [x, z] of [[0, 43], [0, 31.5], [3, 20], [-24, 12], [24, -4], [0, 3], [14, -.6], [0, -30], [6, -38.5], [36, -39], [30, 6], [-32, -4], [-37, Z], [-43, Z], [-50.6, -1], [-43, Z + 6], [-58, -6], [-57, Z], [-50.6, -23]]) {
    const g = { x, z }; assert.ok(walkable(x, z, w), `${x},${z}`);
    for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) { const path = findPath(a, b, w); assert.ok(path, `${x},${z}`); assert.ok(length(path, a) / 2.4 < 75, `${x},${z} 太远`); let at = a; for (const q of path) { assert.ok(clearPath(at, q, w), `${x},${z}`); at = q; } }
  }
  assert.ok(length(findPath(w.spawn, { x: -43, z: Z }, w), w.spawn) / 2.4 < 60);
});

test('双径：两条都通，中间的小丘走不进去', () => {
  for (const s of [-1, 1]) for (let z = PATHS.z1 - .2; z > PATHS.z0; z -= .3) assert.ok(walkable(pathX(z, s), z, w), `${s} ${z.toFixed(1)}`);
  for (const z of [50, 53, 56]) assert.ok(!walkable(0, z, w)); assert.ok(!clearPath({ x: pathX(53, -1), z: 53 }, { x: pathX(53, 1), z: 53 }, w));
});

test('单、圣僧的位置、围炉、柱、墙、殿、楼、井、龙王殿穿不过去', () => {
  for (const d of DANS) assert.ok(!walkable((d.x0 + d.x1) / 2, (d.z0 + d.z1) / 2, w));
  for (const [x, z] of [[SAINT.x, SAINT.z], [HEARTH.x, HEARTH.z], [SENG.rows[1], Z + SENG.bay / 2], [SENG.rows[0], Z], [SENG.rows[3], Z + 8], [-48, Z + SENG.half], [OUTER.x1, Z + 8], [HALL.x, HALL.z], [DHARMA.x, DHARMA.z], [BELL.x, BELL.z], [KITCHEN.x, KITCHEN.z], [WELL.x, WELL.z], [LONGWANG.x, LONGWANG.z], [LONGWANG.burner.x, LONGWANG.burner.z], [GATE.half + 2, GATE.z], [-25.9, 5]]) assert.ok(!walkable(x, z, w), `${x},${z}`);
});

test('僧堂的尺寸是《大宋名蓝图》上写的：柱间 20.6 尺和 24.6 尺、柱径 1.4 尺、单深 7 尺、足 1.6 尺、函柜 2.02×2.63×2.2 尺、窗 6.25 尺；一间的正中一窗对一人', () => {
  const shaku = (v, n) => assert.ok(Math.abs(v / CHI - n) < .01, `${v / CHI} ${n}`);
  shaku(SENG.bay, 20.6); shaku(SENG.deep, 24.6); shaku(2 * SENG.col, 1.4); shaku(DAN.deep, 7); shaku(DAN.h, 1.6); shaku(DAN.rim, 1); shaku(BOX.w, 2.02); shaku(BOX.d, 2.63); shaku(BOX.h, 2.2); shaku(SENG.window, 6.25); shaku(OUTER.dan, 3);
  assert.ok(BOX.w < SEAT); assert.equal(PLACES, DANS.reduce((n, d) => n + d.seats, 0)); assert.equal(PLACES, 178);
  for (const d of DANS) { const l = d.face === 'e' || d.face === 'w' ? d.z1 - d.z0 : d.x1 - d.x0; assert.ok(Math.abs(l / d.seats - SEAT) < 1e-9); }
});

test('高低：两条路、中轴、两旁的石阶都是一步一步上去的，没有断开', () => {
  const walk = (pts) => { let y = null; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .05); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n, v = elevation(x, z); assert.ok(y === null || Math.abs(v - y) < .16, `${x.toFixed(2)},${z.toFixed(2)} ${y}→${v}`); y = v; } } return y; };
  assert.equal(walk([[0, 65], [0, 60], [3.1, 59], [3.1, 45], [0, 40], [0, 20], [0, YUETAI.z1 - 1], [0, 0]]), HALL.y); assert.equal(elevation(0, 62), FOOT.y);
  const s = (SIDE.x0 + SIDE.x1) / 2; assert.equal(walk([[s, 0], [s, -26], [0, -27], [0, DHARMA.z1 - 1]]), DHARMA.y); assert.equal(walk([[-20, Z], [-27, Z], [-31, Z], [-45, Z]]), SENG.y); assert.equal(walk([[20, 12], [30, 12]]), 1);
});

test('接进网站：佛塔后面的山路走得到尽头，两边的带子互通，回来落在山路口（#736）', async () => {
  const { buildMountain, STOPS, NTRAIL, trailX, elevation: hill } = await import('../shared/land.js'), { Room, edgeAt } = await import('../shared/room.js');
  const M = buildMountain(), up = M.objects.toJingshansong, out = w.objects.toMountain, room = new Room({ now: () => 1e9, maps: { mountain: M, jingshansong: w } });
  for (const s of STOPS) assert.ok(findPath(s, { x: up.x, z: up.z }, M), s.key);
  assert.ok(findPath(M.arrive.jingshansong, STOPS[0], M)); assert.ok(findPath(w.spawn, { x: out.x, z: out.z }, w));
  assert.equal(edgeAt(M.arrive.jingshansong, M), null); assert.equal(edgeAt(w.spawn, w), null);
  let last = 4; for (let z = NTRAIL.z0; z >= NTRAIL.z1; z -= .1) { const y = hill(trailX(z), z); assert.ok(y >= last - 1e-6 && y - last < .12, String(z)); last = y; }
  const p = room.join('jingshanabcdefghijklmnop').person; p.map = 'mountain'; p.x = p.dx = up.x; p.z = p.dz = up.z; assert.equal(edgeAt(p, M), 'toJingshansong');
  assert.equal(room.go(p.id, 'jingshansong').from, 'mountain'); assert.ok(Math.hypot(p.x - w.spawn.x, p.z - w.spawn.z) < 3); assert.equal(w.fly, undefined);
  p.x = p.dx = out.x; p.z = p.dz = out.z; p.last.go = 0; assert.equal(edgeAt(p, w), 'toMountain');
  assert.equal(room.go(p.id, 'mountain').from, 'jingshansong'); assert.ok(Math.hypot(p.x - M.arrive.jingshansong.x, p.z - M.arrive.jingshansong.z) < 2);
});
