// 龙宫的地图：照海龙王经卷三，三道宝阶从海边下到海底的大殿；处处走得到、走得回来
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildNaga, elevation, FLY_HIGH, SKY, SEA, FLOOR, STAIRS, REST, DECKS, DAIS, HALL, THRONE, CORAL, PEARLS, SIDES, SIDE_AT, KIOSK, CITY, TREE, SHORE, ROWS, PALACES, COLUMNS, GATE } from '../shared/naga.js';
import { walkable, clearPath, findPath, flyRoute, glide } from '../shared/room.js';
import { WALK_SPEED } from '../shared/rules.js';

const w = buildNaga();
const length = (path, from) => path.reduce(([d, a], b) => [d + Math.hypot(b.x - a.x, b.z - a.z), b], [0, from])[0];

test('三道宝阶、半路的平台、大道、大殿、师子座前、珊瑚园、明珠庭、侧殿、殿后的圆亭都走得到，也走得回来；走到殿里不到两分钟', () => {
  const goals = [...STAIRS.lanes.flatMap((l) => [[l.x, 35], [l.x, -40]]), [REST.half - 1, -18], [0, -126], [0, THRONE.z + THRONE.hd + 1], [13.6, -197], [-23, -205], [CORAL.x, CORAL.z + 10], [CORAL.x - 21, CORAL.z], [PEARLS.x, PEARLS.z + 11], [PEARLS.x + 21, PEARLS.z], ...SIDES.map((s) => [s.x + 4, s.z]), [0, -238], [0, KIOSK.z + 9], [95, -300], [-95, -90], [0, 63]];
  for (const [x, z] of goals) {
    const g = { x, z }; assert.ok(walkable(x, z, w), `${x},${z}`);
    for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) {
      const path = findPath(a, b, w); assert.ok(path, `${x},${z}`); assert.ok(length(path, a) / WALK_SPEED < (z > -220 && Math.abs(x) < 30 ? 120 : 170), `${x},${z}`);
      let at = a; for (const q of path) { assert.ok(clearPath(at, q, w)); at = q; }
    }
  }
});

test('栏楯、柱、座、珊瑚、宫、树不能穿过去；阶两边走不出去', () => {
  const [a] = SIDE_AT; for (const [x, z] of [[2.95, 35], [-2.95, -50], [HALL.hw, -190], [DAIS.hw, -170], [0, THRONE.z], [CORAL.x, CORAL.z], [PEARLS.x, PEARLS.z], [KIOSK.x, KIOSK.z], [GATE.x, GATE.z], [TREE.x, TREE.z], [SIDES[0].x + a.x, SIDES[0].z + a.z], [8, 35], [-9, 0], [CITY.half + 1, -140], ...[...ROWS, ...PALACES, ...COLUMNS].map((r) => [r.x, r.z])]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  assert.ok(!clearPath({ x: 0, z: -240 }, { x: 0, z: -205 }, w)); assert.ok(!clearPath({ x: 45, z: -170 }, { x: 20, z: -170 }, w)); // 上台、上殿只能走阶
});

test('一路往下：海边在海面以上，半路的平台和海底在海面以下；台比海底高，大殿又高一层', () => {
  assert.equal(elevation(0, w.spawn.z), 0); assert.ok(SEA < 0 && REST.y < SEA - 5); assert.equal(FLOOR, -48); assert.deepEqual([STAIRS.z0, STAIRS.z1, REST.z0, REST.z1, REST.y], [50, -86, -14, -22, -22]);
  let last = 0; for (let z = SHORE.z1; z >= STAIRS.z1; z -= .25) { const y = elevation(0, z); assert.ok(y <= last + 1e-9 && last - y < .15); last = y; }
  assert.equal(elevation(0, -120), FLOOR); assert.equal(elevation(0, HALL.z), FLOOR + HALL.high); assert.equal(elevation(34, HALL.z + 10), FLOOR + DAIS.high); assert.equal(elevation(45, -160), FLOOR);
  for (const d of DECKS) for (const [side, half, run] of d.steps) { const [ux, uz] = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] }[side], edge = ux ? d.hw : d.hd; for (const t of [0, half - .5]) for (let o = -.2, y0 = null; o <= run + .3; o += .1) { const y = elevation(d.x + ux * (edge + o) + Math.abs(uz) * t, d.z + uz * (edge + o) + Math.abs(ux) * t); if (y0 !== null) assert.ok(Math.abs(y - y0) < .08, `${d.key} ${side} ${o}`); y0 = y; } } // 阶上没有断口
});

test('飞：从半路的平台、城里都能起飞；升上去就过得了宫、大殿；城里最高头顶也在海面以下；海边和城里之间不能一段直着飞到', () => {
  assert.ok(w.fly && w.flyHigh === SKY && w.flyTop(0, 56) === SKY && w.flyTop(0, REST.z0) === FLY_HIGH && w.flyTop(0, -200) === FLY_HIGH); assert.ok(FLY_HIGH + 1.8 < SEA - 1); let seed = 7, tried = 0, went = 0; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const go = (a, b) => !!flyRoute({ x: a[0], z: a[1] }, { x: b[0], z: b[1] }, w);
  assert.ok(!go([0, 56], [0, -120])); assert.ok(!go([0, -120], [0, 40])); for (const [a, b] of [[[0, -18], [0, -120]], [[0, -120], [0, -18]], [[0, -120], [0, -165]], [[0, -165], [0, -240]], [[36, -126], [-36, -126]], [[45, -150], [45, -240]]]) assert.ok(go(a, b), `${a} → ${b}`);
  const low = { x: 0, z: -120, h: FLOOR + 4 }; assert.ok(!glide(low, { ...low, z: -240 }, w).clear, '低低地飞：大殿挡着'); assert.ok(glide({ ...low, h: FLY_HIGH }, { ...low, z: -240, h: FLY_HIGH }, w).clear, '升到顶：从大殿上面过');
  for (let i = 0; i < 1500; i++) { const [a, b] = [0, 1].map(() => [-99 + 198 * rnd(), -305 + 290 * rnd()]); if (!walkable(...a, w) || !walkable(...b, w) || Math.hypot(a[0] - b[0], a[1] - b[1]) < 20 || [a, b].some(([x, z]) => Math.abs(x) < 38 && Math.abs(z + 200) < 30 || Math.abs(Math.abs(x) - 73) < 14 && Math.abs(z + 194) < 18)) continue; // 殿檐下、侧殿里要先走出来
     tried++; if (go(a, b)) went++; }
  assert.ok(went / tried > .7, `${went}/${tried}`); console.log(`随便挑两处：${went}/${tried} 飞得到（到不了的多是紧贴着宫的墙脚）`);
});

test('左右照往下走的方向：中间金、右边（东）银、左边（西）琉璃；中间一道最宽', () => {
  const [l, m, r] = STAIRS.lanes; assert.ok(l.x < m.x && m.x < r.x && m.half > l.half);
  assert.deepEqual([l.stone, m.stone, r.stone], ['琉璃', '金', '银']);
  const xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]); assert.ok(Math.max(...xs) - Math.min(...xs) <= 202 && Math.max(...zs) - Math.min(...zs) <= 380);
});
