// 实体蒲团（#344）：布局（shared/cushions.js）和服务器权威占用（Room）。一个蒲团同时只有一个人；起身、离寺、被踢、宽限期到了放掉；
// 断线宽限期、同一个 token 回来、重启都留着；蒲团以外照旧自由静坐；蒲团数不碰入寺容量 SEATS
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, walkable, clearPath, findPath } from '../shared/room.js';
import { SEATS, GRACE_MS, WORLD, WALK_SPEED, setWorld } from '../shared/rules.js';
import { buildWorld } from '../shared/world.js';
import { cushionLayout, cushionAt, cushionKey, CUSHION_RADIUS } from '../shared/cushions.js';

function setup() {
  const clock = { t: Date.UTC(2026, 11, 1, 10, 0, 0) };
  let seed = 3;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const room = new Room({ now: () => clock.t, rand });
  let n = 0;
  const join = () => { const r = room.join(('cushion' + String(n++).padStart(4, '0') + 'xxxxxxxxxxxxx').slice(0, 24)); assert.ok(r.person); return r.person.id; };
  return { room, clock, join };
}
// 真的走过去：照寻路一段一段 move，时钟跟着走路时间前进
function walkTo(room, clock, id, target) {
  const legs = findPath(room.where(id), target);
  assert.ok(legs, `走不到 ${JSON.stringify(target)}`);
  for (const leg of legs) {
    const from = room.where(id), r = room.move(id, leg.x, leg.z);
    assert.equal(r.events.at(-1)?.a, 'move', JSON.stringify(r.reply));
    clock.t += Math.ceil(Math.hypot(leg.x - from.x, leg.z - from.z) / WALK_SPEED * 1000) + 1000;
  }
}
const sit = (room, id) => room.setState(id, { sitting: true });
const hallCushions = () => cushionLayout(WORLD).find((r) => r.id === 'hall').points;

test('布局：每个院落数都一样、坐标到公分、查得到；都走得到；面向殿里或讲坛；不碰障碍', () => {
  for (const courts of [0, 1, 4, 7]) {
    const world = setWorld({ courts });
    try {
      const layout = cushionLayout(world);
      assert.equal(layout, cushionLayout(world), '同一份 world 只算一次');
      assert.equal(layout.length, 1 + courts);
      assert.equal(layout.reduce((n, r) => n + r.points.length, 0), 144 + 20 * courts + 30 * Math.min(courts, 2)); // 前两间讲堂 50 个（temple-front#143）
      const keys = new Set();
      for (const r of layout) for (const p of r.points) {
        assert.equal(Math.round(p.x * 100) / 100, p.x); assert.equal(Math.round(p.z * 100) / 100, p.z);
        assert.equal(p.key, cushionKey(p.x, p.z)); assert.ok(!keys.has(p.key)); keys.add(p.key);
        assert.equal(cushionAt(world, p.x, p.z), p); assert.equal(cushionAt(world, p.x + 0.01, p.z), null, '差一公分就不是');
        assert.ok(walkable(p.x, p.z));
        const legs = findPath(world.spawn, p); assert.ok(legs);
        let prev = world.spawn; for (const next of legs) { assert.ok(clearPath(prev, next)); prev = next; }
        assert.ok(Math.hypot(prev.x - p.x, prev.z - p.z) <= 0.011, '寻路的终点就是蒲团');
        const front = r.id === 'hall' ? { x: 0, z: -70 } : world.regions[r.id].lecture;
        assert.ok(Math.sin(p.yaw) * (front.x - p.x) + Math.cos(p.yaw) * (front.z - p.z) > 0, '面向佛座 / 讲坛');
        for (const poly of Object.values(world.blocks)) {
          const xs = poly.map((q) => q[0]), zs = poly.map((q) => q[1]), m = CUSHION_RADIUS + 0.29;
          assert.ok(p.x <= Math.min(...xs) - m || p.x >= Math.max(...xs) + m || p.z <= Math.min(...zs) - m || p.z >= Math.max(...zs) + m);
        }
      }
      const yaws = new Set(layout.find((r) => r.id === 'hall').points.map((p) => p.yaw.toFixed(6)));
      assert.equal(yaws.size, 1, '同一个房间朝向一样');
      if (courts) assert.notEqual(layout.find((r) => r.id === 'lecture1').points[0].yaw.toFixed(6), [...yaws][0], '大殿和讲堂朝向不同');
    } finally { setWorld({}); }
  }
  assert.equal(cushionAt(buildWorld(), NaN, 0), null);
});

test('同一个蒲团两个人：先到的坐下、后到的被拒（taken）；不同蒲团各自坐下；起身就放掉', () => {
  const { room, clock, join } = setup();
  const [c1, c2] = hallCushions();
  const a = join(), b = join(), c = join();
  walkTo(room, clock, a, c1); walkTo(room, clock, b, c1); walkTo(room, clock, c, c2);
  const ra = sit(room, a), rb = sit(room, b), rc = sit(room, c);
  assert.deepEqual(ra.reply, [{ t: 'ok', a: 'state', sitting: true }]);
  assert.ok(ra.events.some((e) => e.a === 'state' && e.sitting === true));
  assert.deepEqual(rb.reply, [{ t: 'no', a: 'state', reason: 'taken' }]);
  assert.ok(!rb.events.some((e) => e.a === 'state'), '被拒的人没有 state 广播');
  assert.equal(room.people.get(b).sitting, false);
  assert.deepEqual(rc.reply, [{ t: 'ok', a: 'state', sitting: true }], '另一个蒲团照样坐下');
  assert.equal(room.cushions.get(c1.key), a); assert.equal(room.cushions.get(c2.key), c);
  assert.deepEqual(sit(room, a).reply, [{ t: 'ok', a: 'state', sitting: true }], '本来就坐着：照样确认（重连对齐）');
  // 出定：放掉，等着的人就坐得下
  room.setState(a, { sitting: false });
  assert.equal(room.cushions.has(c1.key), false);
  assert.deepEqual(sit(room, b).reply, [{ t: 'ok', a: 'state', sitting: true }]);
  // 走动 = 起身：放掉
  const away = findPath(room.where(b), { x: c1.x, z: c1.z + 1 })?.[0] ?? { x: c1.x, z: c1.z + 1 };
  clock.t += 2000; room.move(b, away.x, away.z);
  assert.equal(room.cushions.has(c1.key), false);
  assert.equal(room.people.get(b).sitting, false);
});

test('暂离、断线宽限期、同一个 token 回来都留着；宽限期到了、被踢就放掉', () => {
  const { room, clock, join } = setup();
  const [c1, c2] = hallCushions();
  const a = join(), b = join();
  const tokenA = room.people.get(a).token;
  walkTo(room, clock, a, c1); sit(room, a);
  room.setState(a, { away: true });
  assert.equal(room.cushions.get(c1.key), a, '暂离（分页在背景）照旧占着');
  room.disconnect(a);
  walkTo(room, clock, b, c1);
  assert.deepEqual(sit(room, b).reply, [{ t: 'no', a: 'state', reason: 'taken' }], '断线宽限期里照旧是他的');
  const back = room.join(tokenA);
  assert.equal(back.resumed, true); assert.equal(back.person.sitting, true);
  assert.equal(room.cushions.get(c1.key), a, '回来照样坐在原来的蒲团');
  room.disconnect(a);
  clock.t += GRACE_MS + 1000; room.tick();
  assert.equal(room.people.has(a), false);
  assert.equal(room.cushions.has(c1.key), false, '宽限期到了：放掉');
  assert.deepEqual(sit(room, b).reply, [{ t: 'ok', a: 'state', sitting: true }]);
  // 被踢（remove）：马上放掉
  const c = join(); walkTo(room, clock, c, c2); sit(room, c);
  room.remove(c);
  assert.equal(room.cushions.has(c2.key), false);
});

test('重启（存档）：照谁坐在哪个蒲团重建；锁之前的旧资料两个人同一个蒲团：只留一个坐着', () => {
  const { room, clock, join } = setup();
  const [c1] = hallCushions();
  const a = join(); walkTo(room, clock, a, c1); sit(room, a);
  const saved = JSON.parse(JSON.stringify(room.toJSON()));
  const r2 = new Room({ now: () => clock.t + 1000 });
  r2.restore(saved);
  assert.equal(r2.cushions.get(c1.key), a);
  assert.equal(r2.people.get(a).cushion, c1.key);
  // 旧资料：两个人都坐在同一个蒲团（#344 查到锁之前可以这样）
  const dup = { ...saved, people: [...saved.people, { ...saved.people[0], id: 'zzzzzzzz', token: 'dupdupdupdupdupdupdup000', seat: 7, n: 3 }] };
  const r3 = new Room({ now: () => clock.t + 1000 });
  r3.restore(dup);
  const sitters = [...r3.people.values()].filter((p) => p.sitting && cushionAt(WORLD, p.x, p.z));
  assert.equal(sitters.length, 1, '只留一个坐着');
  assert.equal(r3.cushions.size, 1);
});

test('蒲团以外照旧自由静坐、不占任何东西（同一个地方两个人都坐得下）；蒲团数不碰入寺座位', () => {
  const { room, clock, join } = setup();
  const a = join(), b = join();
  const spot = { x: WORLD.spawn.x, z: WORLD.spawn.z };
  assert.equal(cushionAt(WORLD, spot.x, spot.z), null);
  walkTo(room, clock, a, spot); walkTo(room, clock, b, spot);
  assert.deepEqual(sit(room, a).reply, [{ t: 'ok', a: 'state', sitting: true }]);
  assert.deepEqual(sit(room, b).reply, [{ t: 'ok', a: 'state', sitting: true }]);
  assert.equal(room.cushions.size, 0);
  assert.equal(room.seats, SEATS, '蒲团不改入寺容量');
  // 还在走的路上要坐下：停在此刻的位置坐下（不是蒲团），照旧接受
  const [c1] = hallCushions(), c = join();
  const legs = findPath(room.where(c), c1); room.move(c, legs[0].x, legs[0].z); clock.t += 300;
  const r = sit(room, c);
  assert.deepEqual(r.reply, [{ t: 'ok', a: 'state', sitting: true }]);
  assert.ok(r.events.some((e) => e.a === 'move'), '告诉大家停在哪里');
  // 只改 away 的请求不回任何东西（不会多出回覆）
  assert.deepEqual(room.setState(a, { away: true }).reply, []);
  assert.deepEqual(room.setState(a, { sitting: false }).reply, []);
});

test('#359 佛前礼拜垫：3 个、在大殿中间走道尽头、面向佛像、走得到、不和蒲团重叠', async () => {
  const { matLayout, matAt, MAT_GAP } = await import('../shared/cushions.js');
  for (const courts of [0, 1, 4, 7]) {
    const world = setWorld({ courts });
    try {
      const mats = matLayout(world), altar = world.blocks.altar, front = Math.max(...altar.map((p) => p[1]));
      assert.equal(mats.length, 3);
      for (const m of mats) {
        assert.ok(walkable(m.x, m.z)); assert.ok(findPath(world.spawn, m), '从山门走得到');
        assert.equal(matAt(world, m.x, m.z), m); assert.equal(matAt(world, m.x, m.z + 0.01), null);
        assert.ok(Math.abs(m.z - front - MAT_GAP) < 0.011, '离佛座正面 MAT_GAP 米（留给三拜）');
        assert.ok(Math.sin(m.yaw) * (0 - m.x) + Math.cos(m.yaw) * (front - 2 - m.z) > 0, '面向佛像');
        assert.equal(cushionAt(world, m.x, m.z), null);
        for (const c of cushionLayout(world)[0].points) assert.ok(Math.hypot(c.x - m.x, c.z - m.z) > 1.2, '离蒲团够远');
      }
    } finally { setWorld({}); }
  }
});

test('#359 同一个礼拜垫：有人正在拜，后到的回 taken；不同垫子可以同时拜；拜完、走开就放掉；垫子以外照旧原地礼拜', async () => {
  const { matLayout } = await import('../shared/cushions.js');
  const { ACTIONS } = await import('../shared/rules.js');
  const { room, clock, join } = setup();
  const [m1, m2] = matLayout(WORLD);
  const a = join(), b = join(), c = join(), d = join();
  walkTo(room, clock, a, m1); walkTo(room, clock, b, m1); walkTo(room, clock, c, m2);
  const ra = room.act(a, 'worship');
  assert.ok(ra.events.some((e) => e.a === 'worship' && e.by === a));
  assert.deepEqual(room.act(b, 'worship').reply, [{ t: 'no', a: 'worship', reason: 'taken' }], '有人正在这个垫子上拜');
  assert.ok(room.act(c, 'worship').events.some((e) => e.a === 'worship'), '另一个垫子照样拜');
  clock.t += ACTIONS.worship.dur + 1;
  assert.ok(room.act(b, 'worship').events.some((e) => e.a === 'worship' && e.by === b), 'a 拜完了：b 拜得下去');
  // 拜的人走开：马上放掉
  clock.t += ACTIONS.worship.cooldown + 1;
  room.act(a, 'worship'); // a 站在 m1 旁边（被 b 占着）——会被拒；换 c 的垫子测走开
  clock.t += ACTIONS.worship.cooldown + 1;
  assert.ok(room.act(c, 'worship').events.some((e) => e.a === 'worship'));
  clock.t += ACTIONS.worship.dur + 1; // 礼拜中不能走：等拜完再走
  const away = findPath(room.where(c), { x: m2.x, z: m2.z + 2 })[0];
  room.move(c, away.x, away.z);
  walkTo(room, clock, d, m2);
  assert.ok(room.act(d, 'worship').events.some((e) => e.a === 'worship' && e.by === d), 'c 走开了：d 拜得下去');
  // 垫子以外：两个人站在同一个地方照样原地礼拜
  const e = join(), f = join(), spot = { x: WORLD.spawn.x, z: WORLD.spawn.z };
  walkTo(room, clock, e, spot); walkTo(room, clock, f, spot);
  assert.ok(room.act(e, 'worship').events.some((x) => x.a === 'worship'));
  assert.ok(room.act(f, 'worship').events.some((x) => x.a === 'worship'), '不在垫子上：不占任何东西');
});
