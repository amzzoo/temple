// 忉利天的地图（#672，#710 放大）：方位照长阿含经卷二十，尺寸照 docs/sutra/scale.md，处处走得到、走得回来
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrayastrimsa, elevation, GARDENS, PALACE, HALL, POOL, TREE, STAIRS, STONE_R, CITY, GROUND_HALF, FLY, NAGA, GARDEN_HALF, COMPOUNDS, MARKETS, VILLAGES } from '../shared/trayastrimsa.js';
import { walkable, clearPath, findPath } from '../shared/room.js';
import { cpuMs } from './_cpu-ms.js';

const w = buildTrayastrimsa(), cube = (yojana) => 6.5 * Math.cbrt(yojana);

test('方位照经文：宫在堂北；东麤涩、南画乐、西杂、北大喜；池在东园南园之间，树在西园北园之间', () => {
  assert.ok(PALACE.z < HALL.z && Math.abs(PALACE.z) < CITY.half);
  const g = GARDENS;
  assert.ok(g.east.x > 0 && g.south.z > 0 && g.west.x < 0 && g.north.z < 0);
  assert.ok(POOL.x > 0 && POOL.z > 0); assert.ok(TREE.x < 0 && TREE.z < 0);
  for (const x of Object.values(g)) assert.equal(x.stones.length, 2);
});

test('大小照 scale.md：米数 = 6.5 × 由旬数的立方根，差不到两厘米一米', () => {
  for (const [m, yojana, what] of [[CITY.half * 2, 60000, '城'], [CITY.height, 100, '墙高'], [CITY.half - CITY.inner, 100 * .6 ** 3, '墙宽 = 高的六成'], [CITY.gateHeight, 60, '门高'], [CITY.gateWidth, 60 / 8, '门广 = 高的一半'], [HALL.half * 2, 100, '善法堂'], [HALL.height, 100, '中柱'],
    [PALACE.half * 2, 1000, '帝释宫'], [GARDEN_HALF * 2, 1000, '园'], [STONE_R * 2, 50, '石垛'], [POOL.half * 2, 100, '难陀池'], [NAGA.half * 2, 6000, '龙宫']]) assert.ok(Math.abs(m / cube(yojana) - 1) < .02, `${what} ${m} / ${cube(yojana).toFixed(1)}`);
});

test('堂、宫前、四园、池边、树下、龙宫前、别的天宫前、三道宝阶都走得到，也走得回来；最长的一条路找得快', () => {
  const goals = [[4.4, 8], [0, -28], [169.5, 0], [0, 169.5], [-169.5, 0], [0, -169.5], [169.5, 150], [-160, -160], [137, -168], [205, -137], [48, 48], [-48, 96], ...STAIRS.lanes.map((l) => [STAIRS.x1 - 1, l.z]), ...[...MARKETS, ...VILLAGES].map((l) => [l.x, l.z + l.hz + 1.5])];
  for (const [x, z] of goals) {
    const g = { x, z }; assert.ok(walkable(x, z, w), `${x},${z}`);
    for (const [a, b] of [[w.spawn, g], [g, w.spawn], [w.arrive.yama, g]]) {
      const path = findPath(a, b, w); assert.ok(path, `${x},${z}`);
      let at = a; for (const q of path) { assert.ok(clearPath(at, q, w)); at = q; }
    }
  }
  const t = cpuMs(); for (let i = 0; i < 5; i++) assert.ok(findPath({ x: -205, z: 205 }, { x: 137, z: -168 }, w)); const ms = (cpuMs() - t) / 5;
  console.log(`最长的一条路（对角）找一次 ${ms.toFixed(1)} 毫秒`); assert.ok(ms < 250);
});

test('从南门一条直路走进善法堂，1 到 1.5 分钟（每秒 2.4 米）', () => {
  const to = { x: 0, z: HALL.half - 2 }; assert.ok(clearPath(w.spawn, to, w)); const s = (w.spawn.z - to.z) / 2.4; assert.ok(s >= 60 && s <= 90, String(s));
});

test('城墙只能从门进出；中柱、池水、树干、天宫、宝阶之间的栏杆不能走', () => {
  assert.ok(!clearPath({ x: 24, z: 140 }, { x: 24, z: 80 }, w));
  for (const u of CITY.gates) for (const s of [-1, 1]) for (const [a, b] of [[[u, s * 130], [u, s * 107]], [[s * 130, u], [s * 107, u]]]) assert.ok(clearPath({ x: a[0], z: a[1] }, { x: b[0], z: b[1] }, w), `${a}`);
  for (const [x, z] of [[0, 0], [POOL.x, POOL.z], [TREE.x, TREE.z], [NAGA.x, NAGA.z], [28, 100], [250, 43.8], [250, 52.2], ...[...COMPOUNDS, ...MARKETS, ...VILLAGES].map((c) => [c.x, c.z])]) assert.ok(!walkable(x, z, w), `${x},${z}`);
});

test('能飞；飞行的边界包得住整张地图', () => {
  assert.equal(w.fly, true); const fb = w.flyBounds, b = { x0: fb[0][0], x1: fb[1][0], z0: fb[0][1], z1: fb[2][1] }; for (const [x, z] of w.walk) assert.ok(x > b.x0 + 10 && x < b.x1 - 10 && z > b.z0 + 10 && z < b.z1 - 10); assert.ok(FLY > GROUND_HALF && FLY >= NAGA.x + NAGA.half);
});

test('宝阶往东一路往下，别处是平的；往下走时琉璃在右（南）、玛瑙在左（北）', () => {
  assert.equal(elevation(0), 0); assert.equal(elevation(STAIRS.x0), 0); assert.equal(elevation(STAIRS.x1), -STAIRS.drop);
  const [l, m, r] = STAIRS.lanes; assert.ok(l.z < m.z && m.z < r.z);
  assert.deepEqual([l.stone, m.stone, r.stone], ['玛瑙', '阎浮檀金', '琉璃']);
});
