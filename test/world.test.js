// 寺院地图（shared/world.js，#73）：院落数改了，地图照样完整
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld, COURTS, COURT, AVENUE, STUPA_BAND } from '../shared/world.js';
import { walkable, clearPath, findPath } from '../shared/room.js';
import { cushionLayout } from '../shared/cushions.js';
import { WORLD } from '../shared/rules.js';

const bounds = (poly) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; };

test('rules.WORLD 就是默认院落数的地图', () => {
  assert.deepEqual(WORLD, buildWorld({ courts: COURTS }));
  assert.equal(WORLD.courts, COURTS);
});

test('院落数 0–9：区域 = 大殿 + 每座院落一间讲堂；西、东交替；都在寺的范围里；门在区域的边上、朝外', () => {
  for (const courts of [0, 1, 2, 3, 4, 7, 9]) {
    const w = buildWorld({ courts }), site = bounds(w.walk);
    assert.equal(Object.keys(w.regions).length, courts + 1, `${courts} 座：区域数`);
    assert.ok(w.regions.hall);
    for (let i = 1; i <= courts; i++) {
      const r = bounds(w.regions[`lecture${i}`].poly), side = i % 2 === 1 ? -1 : 1;
      assert.ok(side < 0 ? r.x1 < -AVENUE : r.x0 > AVENUE, `${courts} 座：第 ${i} 座在${side < 0 ? '西' : '东'}边，不占大道`);
    }
    for (const [k, reg] of Object.entries(w.regions)) {
      const b = bounds(reg.poly), d = reg.door;
      assert.ok(b.x0 >= site.x0 && b.x1 <= site.x1 && b.z0 >= site.z0 && b.z1 <= site.z1, `${courts} 座：${k} 在寺里`);
      const onEdge = (Math.abs(d.x - b.x0) < 1e-9 || Math.abs(d.x - b.x1) < 1e-9) ? d.nx !== 0 : (Math.abs(d.z - b.z0) < 1e-9 || Math.abs(d.z - b.z1) < 1e-9) && d.nz !== 0;
      assert.ok(onEdge, `${courts} 座：${k} 的门在边上`);
      const inX = d.x - d.nx, inZ = d.z - d.nz; // 往门里退一米，要在区域里面
      assert.ok(inX > b.x0 && inX < b.x1 && inZ > b.z0 && inZ < b.z1, `${courts} 座：${k} 的门朝外`);
      assert.ok(d.w > 2, `${courts} 座：${k} 的门够宽`);
    }
    for (const [k, poly] of Object.entries(w.blocks)) { assert.ok(poly.length >= 3, k); const b = bounds(poly); assert.ok(b.x0 >= site.x0 - 0.5 && b.x1 <= site.x1 + 0.5 && b.z0 >= site.z0 - 0.5 && b.z1 <= site.z1 + 0.5, `${courts} 座：${k} 在寺里`); }
    // 落叶（#368 leaf0…）只是地上的一处、不是障碍，没有占地（不挡路，test/sweep.test.js 查）；其他物件都有占地
    for (const k of Object.keys(w.objects)) assert.ok(w.blocks[k] || /^leaf\d+$/.test(k), `${courts} 座：物件 ${k} 有占地`);
    // 院落越多，寺越长（大道跟着变长）
    if (courts > 2) assert.ok(site.z1 > bounds(buildWorld({ courts: courts - 2 }).walk).z1, `${courts} 座：比 ${courts - 2} 座长`);
  }
});

test('换院落数（setWorld）：能不能走、寻路都跟着新的地图；讲堂有讲坛的位置，面向门', async () => {
  const rules = await import('../shared/rules.js');
  const { walkable, clearPath, findPath } = await import('../shared/room.js');
  try {
    const wall = (w, k) => { const b = bounds(w.blocks[k]); return { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 }; };
    const w6 = buildWorld({ courts: 6 }), p = wall(w6, 'court5N'); // 第 5 座院落的北墙
    assert.equal(rules.WORLD.courts, COURTS);
    assert.ok(!w6.blocks.court5N || !buildWorld({ courts: COURTS }).blocks.court5N, '默认的地图没有第 5 座');
    const before = walkable(p.x, p.z);
    rules.setWorld({ courts: 6 });
    assert.equal(rules.WORLD.courts, 6);
    assert.equal(walkable(p.x, p.z), false, '换了以后，第 5 座的墙站不了');
    assert.ok(before, '换之前那里是空地');
    const s = rules.WORLD.spawn, door5 = rules.WORLD.regions.lecture5.door;
    const inside = { x: door5.x - door5.nx * 2, z: door5.z - door5.nz * 2 };
    const path = findPath({ x: s.x, z: s.z }, inside);
    assert.ok(path, '走得到第 5 座的讲堂');
    let prev = { x: s.x, z: s.z }; for (const q of path) { assert.ok(clearPath(prev, q)); prev = q; }
    for (const [k, r] of Object.entries(rules.WORLD.regions)) {
      if (!k.startsWith('lecture')) continue;
      const L = r.lecture, d = r.door;
      assert.ok(L && Number.isFinite(L.x) && Number.isFinite(L.z) && L.y > 0, `${k} 有讲坛的位置`);
      const fx = Math.sin(L.yaw), fz = Math.cos(L.yaw), tx = d.x - L.x, tz = d.z - L.z;
      assert.ok(fx * tx + fz * tz > 0, `${k} 的讲经师面向门`);
    }
  } finally { rules.setWorld({ courts: COURTS }); }
  assert.ok(walkable(...Object.values((() => { const b = bounds(buildWorld({ courts: 6 }).blocks.court5N); return { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 }; })())), '换回来以后，那里又是空地');
});

test('院落的尺寸照 #73 的草图：24 × 26，讲堂 8 宽、最北一排 13 宽；大道宽 16', () => {
  const r = bounds(WORLD.regions.lecture1.poly), r3 = bounds(WORLD.regions.lecture3.poly);
  assert.equal(r.x1 - r.x0, COURT.lecture + COURT.deep);
  assert.equal(r3.x1 - r3.x0, COURT.lecture);
  assert.equal(r.z1 - r.z0, COURT.d);
  assert.equal(AVENUE * 2, 16);
  assert.ok(WORLD.zones.assembly.x1 - WORLD.zones.assembly.x0 >= 50, '说法场够大');
});

test('绕塔（#360 实景反馈）：佛塔西边的地面往外扩，能走的地方至少 10 米宽；石栏挡住扩出来那块的角；东边台阶前有绕塔的柱子', () => {
  const side = COURT.x0 + COURT.w + COURT.deep + 6; // 石栏以北的边界
  for (const courts of [0, 1, 2, 3, 4, 7, 9, 12]) {
    const w = buildWorld({ courts }), s = bounds(w.blocks.stupa), cz = (s.z0 + s.z1) / 2, rail = bounds(w.blocks.railW);
    let edge = s.x0; while (walkable(edge - 0.05, cz, w) || edge === s.x0) edge -= 0.05;
    assert.ok(s.x0 - edge >= 9.9, `${courts} 座：佛塔西边能走 ${(s.x0 - edge).toFixed(2)} 米`);
    assert.ok(Math.abs(bounds(w.walk).x0 + side + STUPA_BAND) < 1e-9, `${courts} 座：西边界`);
    assert.ok(rail.x0 <= bounds(w.walk).x0, `${courts} 座：石栏延长到新的西边`);
    assert.equal(walkable(-side - 2, rail.z0 - 1, w), false, `${courts} 座：石栏以北没有扩`);
    assert.equal(clearPath({ x: -side - 0.5, z: rail.z1 + 0.6 }, { x: -side + 0.5, z: rail.z0 - 0.6 }, w), false, `${courts} 座：扩出来那块和北边之间的角走不过去`);
    const p = bounds(w.blocks.circuitpost), px = (p.x0 + p.x1) / 2, pz = (p.z0 + p.z1) / 2;
    assert.ok(px > s.x1 && Math.abs(pz - cz) < 1e-9, `${courts} 座：柱子在佛塔东边、正对着台阶`);
    const r = Math.hypot(6, 6) + 1.2;
    assert.ok(Math.abs(px - (-48 + r + 1.5)) < 1e-9 && walkable(-48 + r, cz, w), `${courts} 座：柱子离绕塔的圈 1.5 米，圈上的起点能站`);
  }
});

// 宽敞的地图（temple-front#143）：最北一排的两间讲堂加深、大道两旁种树
test('宽敞的地图：前两间讲堂深 13 米、50 个座位；0–8 座院落的树都不压到别的障碍、物件，每样东西从门口走得到', () => {
  for (let courts = 0; courts <= 8; courts++) {
    const w = buildWorld({ courts }), boxes = Object.entries(w.blocks).map(([k, p]) => [k, bounds(p)]);
    for (let n = 1; n <= courts; n++) {
      const b = bounds(w.regions[`lecture${n}`].poly);
      assert.equal(+(b.x1 - b.x0).toFixed(6), n <= 2 ? 13 : 8, `${courts} 座：lecture${n}`);
    }
    const trees = boxes.filter(([k]) => k.startsWith('shadeTree'));
    if (courts >= 3) assert.equal(trees.length, 20);
    for (const [k, a] of trees) {
      for (const [j, b] of boxes) assert.ok(j === k || a.x1 <= b.x0 || a.x0 >= b.x1 || a.z1 <= b.z0 || a.z0 >= b.z1, `${courts} 座：${k} 压到 ${j}`);
      for (const [j, o] of Object.entries(w.objects)) assert.ok(Math.hypot((a.x0 + a.x1) / 2 - o.x, (a.z0 + a.z1) / 2 - o.z) > 2, `${courts} 座：${k} 太靠近 ${j}`);
    }
    for (const room of cushionLayout(w)) {
      if (room.id === 'lecture1' || room.id === 'lecture2') assert.equal(room.points.length, 50);
      for (const p of room.points) assert.ok(walkable(p.x, p.z, w), `${courts} 座：${room.id} ${p.x},${p.z} 站不了`);
      if (courts === COURTS) for (const p of room.points) assert.ok(findPath(w.spawn, p, w), `${room.id} ${p.x},${p.z} 走不到`);
    }
    for (const [k, o] of Object.entries(w.objects)) {
      const near = Array.from({ length: 32 }, (_, i) => ({ x: o.x + o.reach * 0.95 * Math.cos(i * Math.PI / 16), z: o.z + o.reach * 0.95 * Math.sin(i * Math.PI / 16) }));
      assert.ok(near.some((p) => walkable(p.x, p.z, w) && findPath(w.spawn, p, w)), `${courts} 座：${k} 走得到`);
    }
  }
});
