// 寺院地图（shared/world.js，#73）：院落数改了，地图照样完整
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld, COURTS, COURT, AVENUE } from '../shared/world.js';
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
    for (const k of Object.keys(w.objects)) assert.ok(w.blocks[k], `${courts} 座：物件 ${k} 有占地`);
    // 院落越多，寺越长（大道跟着变长）
    if (courts > 2) assert.ok(site.z1 > bounds(buildWorld({ courts: courts - 2 }).walk).z1, `${courts} 座：比 ${courts - 2} 座长`);
  }
});

test('院落的尺寸照 #73 的草图：24 × 26，讲堂 8 宽；大道宽 16', () => {
  const r = bounds(WORLD.regions.lecture1.poly);
  assert.equal(r.x1 - r.x0, COURT.lecture);
  assert.equal(r.z1 - r.z0, COURT.d);
  assert.equal(AVENUE * 2, 16);
  assert.ok(WORLD.zones.assembly.x1 - WORLD.zones.assembly.x0 >= 50, '说法场够大');
});
