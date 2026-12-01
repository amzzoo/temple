// #414 第 2 步：Room 里按地图的东西收进 MapState（地图、蒲团、礼拜垫、供奉、钟的冷却、菜园、落叶、砖）。
// 两张图用同一份 world（同样的坐标、同样的物件）最容易串：这里证明不会串；只有一张图时存档和原来一模一样、旧存档照样读得进来。
// 还没有传送（第 3 步的 go{map}），测试直接改 p.map 把人放到第二张图。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, MapState, DEFAULT_MAP, EV_MAP, approachPoint } from '../shared/room.js';
import { WORLD, ACTIONS, GRACE_MS } from '../shared/rules.js';
import { cushionLayout, matLayout } from '../shared/cushions.js';

const tok = (s) => (s + 'abcdefghijklmnopqrstuvwxyz').slice(0, 24);
function setup(maps) {
  const clock = { t: Date.UTC(2026, 11, 2, 10, 0, 0) };
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const room = new Room({ now: () => clock.t, rand, maps });
  const join = (s, map) => { const p = room.join(tok(s)).person; if (map) p.map = map; return p; };
  const place = (p, pt) => { p.x = p.dx = pt.x; p.z = p.dz = pt.z; p.mt = clock.t; };
  return { room, clock, join, place };
}
const two = () => setup({ nalanda: WORLD, bamboo: WORLD });

test('只有一张图：默认是 nalanda，旧的 room.garden / offerings / cushions / world 都是它的；新来的人在默认地图', () => {
  const { room, join } = setup();
  assert.deepEqual(Object.keys(room.maps), [DEFAULT_MAP]);
  assert.ok(room.maps.nalanda instanceof MapState);
  const M = room.maps.nalanda;
  assert.equal(room.world, WORLD);
  assert.equal(room.garden, M.garden); assert.equal(room.offerings, M.offerings); assert.equal(room.cushions, M.cushions);
  assert.equal(room.mats, M.mats); assert.equal(room.leaves, M.leaves); assert.equal(room.bricks, M.bricks); assert.equal(room.roomLast, M.roomLast);
  room.roomLast = {}; assert.equal(room.roomLast, M.roomLast, '演示模式的 room.roomLast = {} 照旧改默认地图');
  assert.equal(join('one').map, DEFAULT_MAP);
});

test('两张图同一个坐标的蒲团：各坐各的，不会 taken；起身只放掉自己那张图的', () => {
  const { room, join, place } = two();
  const c = cushionLayout(WORLD).find((r) => r.id === 'hall').points[0];
  const a = join('ca'), b = join('cb', 'bamboo'), d = join('cd');
  place(a, c); place(b, c); place(d, c);
  assert.deepEqual(room.setState(a.id, { sitting: true }).reply, [{ t: 'ok', a: 'state', sitting: true }]);
  assert.deepEqual(room.setState(b.id, { sitting: true }).reply, [{ t: 'ok', a: 'state', sitting: true }], '别的图同一个坐标：坐得下');
  assert.equal(room.setState(d.id, { sitting: true }).reply[0].reason, 'taken', '同一张图照旧一个蒲团一个人');
  assert.equal(room.maps.nalanda.cushions.size, 1); assert.equal(room.maps.bamboo.cushions.size, 1);
  room.setState(b.id, { sitting: false });
  assert.equal(room.maps.bamboo.cushions.size, 0); assert.equal(room.maps.nalanda.cushions.get(a.cushion), a.id);
  // 礼拜垫（#359）也一样：两张图同一个垫子上同时礼拜，各占各的
  const m = matLayout(WORLD)[0], e = join('ce'), f = join('cf', 'bamboo'), g = join('cg');
  for (const p of [e, f, g]) place(p, m);
  assert.equal(room.act(e.id, 'worship').events.at(-1)?.a, 'worship');
  assert.equal(room.act(f.id, 'worship').events.at(-1)?.a, 'worship', '别的图同一个垫子：拜得了');
  assert.equal(room.act(g.id, 'worship').reply[0]?.reason, 'taken', '同一张图照旧有人在拜');
  assert.equal(room.maps.nalanda.mats.get(m.key).id, e.id); assert.equal(room.maps.bamboo.mats.get(m.key).id, f.id);
});

test('供奉、钟的冷却、菜园、落叶、砖都按地图；事件标着地图；不能向别的图的人鞠躬', () => {
  const { room, clock, join, place } = two();
  const a = join('oa'), b = join('ob', 'bamboo'), c = join('oc');
  // 点灯：每人一份照各自的图算，灯在各自的图上
  for (const p of [a, b]) place(p, approachPoint('lampstand', WORLD.spawn));
  const ea = room.act(a.id, 'lamp').events[0], eb = room.act(b.id, 'lamp').events[0];
  assert.equal(ea[EV_MAP], 'nalanda'); assert.equal(eb[EV_MAP], 'bamboo');
  assert.equal(room.maps.nalanda.offerings.lamp.length, 1); assert.equal(room.maps.bamboo.offerings.lamp.length, 1);
  assert.deepEqual(Object.keys(ea), ['t', 'a', 'item', 't0'], '标记不可列举：线上格式、JSON 看不到');
  // 钟：这张图刚敲过要等，别的图的钟不受影响
  for (const p of [a, b, c]) place(p, approachPoint('bell', WORLD.spawn));
  assert.equal(room.act(a.id, 'bell').events[0]?.a, 'bell');
  assert.equal(room.act(c.id, 'bell').reply[0]?.reason, 'room');
  assert.equal(room.act(b.id, 'bell').events[0]?.a, 'bell', '别的图的钟');
  // 菜园：同一块畦，各自的状态
  clock.t += 5000;
  for (const p of [a, b]) place(p, approachPoint('plot0', WORLD.spawn));
  assert.equal(room.act(a.id, 'garden', { n: 0, s: 0 }).events.at(-1).step, 'sow');
  assert.equal(room.maps.bamboo.garden.plots[0].s, 0, '别的图的菜畦还是空地');
  assert.equal(room.act(b.id, 'garden', { n: 0, s: 0 }).events.at(-1).step, 'sow');
  // 落叶
  for (const p of [a, b]) place(p, approachPoint('leaf0', WORLD.spawn));
  const n0 = room.maps.nalanda.leaves.spots[0][0];
  assert.equal(room.act(a.id, 'sweep', { n: 0, s: n0 }).events.at(-1).a, 'sweep');
  assert.equal(room.maps.bamboo.leaves.spots[0][0], n0, '别的图的落叶没少');
  // 砖：在这张图的砖堆抱起、在这张图的工地放下
  place(a, approachPoint('brickpile', WORLD.spawn)); clock.t += 5000; room.act(a.id, 'brick');
  place(a, approachPoint('bricksite', WORLD.spawn)); clock.t += 5000;
  assert.equal(room.act(a.id, 'brick').events.at(-1).step, 'put');
  assert.equal(room.maps.nalanda.bricks.count, 1); assert.equal(room.maps.bamboo.bricks.count, 0);
  // 鞠躬：就在旁边，但在别的图上 → target
  clock.t += 120_000; place(b, { x: a.dx + 1, z: a.dz }); place(c, { x: a.dx - 1, z: a.dz });
  assert.equal(room.act(a.id, 'bow', { to: b.id }).reply[0]?.reason, 'target');
  assert.equal(room.act(a.id, 'bow', { to: c.id }).events[0]?.a, 'bow', '同一张图照旧');
});

test('快照只放同一张图的人和那张图的供奉；没有 you（观礼）是默认地图；到期、离开寺的事件标着地图', () => {
  const { room, clock, join, place } = two();
  const a = join('sa'), b = join('sb', 'bamboo');
  place(b, approachPoint('lampstand', WORLD.spawn)); room.act(b.id, 'lamp');
  const sa = room.snapshot(a.id), sb = room.snapshot(b.id), sw = room.snapshot(null);
  assert.deepEqual(sa.people.map((p) => p.id), [a.id]); assert.deepEqual(sb.people.map((p) => p.id), [b.id]);
  assert.equal(sa.offerings.lamp.length, 0); assert.equal(sb.offerings.lamp.length, 1);
  assert.deepEqual(sw.people.map((p) => p.id), [a.id], '观礼看默认地图');
  assert.equal(sa.count, 2, '人数照旧是全寺的');
  clock.t += ACTIONS.lamp.ttl;
  const ex = room.tick().events.find((e) => e.a === 'expire');
  assert.equal(ex[EV_MAP], 'bamboo');
  room.disconnect(b.id); clock.t += GRACE_MS;
  const lv = room.tick().events.find((e) => e.a === 'leave');
  assert.equal(lv.id, b.id); assert.equal(lv[EV_MAP], 'bamboo');
  assert.equal(room.remove(a.id).events[0][EV_MAP], 'nalanda');
});

test('存档：只有一张图时和原来的格式一样（没有 maps、人不带 map）；两张图的存得下、读得回来', () => {
  const one = setup();
  const p1 = one.join('j1'); one.place(p1, approachPoint('lampstand', WORLD.spawn)); one.room.act(p1.id, 'lamp');
  const j1 = one.room.toJSON();
  assert.deepEqual(Object.keys(j1), ['v', 'savedAt', 'people', 'offerings', 'garden', 'leaves', 'bricks']);
  assert.ok(!('map' in j1.people[0]));

  const { room, clock, join, place } = two();
  const a = join('ra'), b = join('rb', 'bamboo');
  place(b, approachPoint('lampstand', WORLD.spawn)); room.act(b.id, 'lamp');
  place(b, approachPoint('plot1', WORLD.spawn)); room.act(b.id, 'garden', { n: 1, s: 0 });
  const saved = JSON.parse(JSON.stringify(room.toJSON()));
  assert.equal(saved.people.find((p) => p.id === b.id).map, 'bamboo'); assert.ok(!('map' in saved.people.find((p) => p.id === a.id)));
  assert.equal(saved.offerings.lamp.length, 0, '最上层是默认地图的'); assert.equal(saved.maps.bamboo.offerings.lamp.length, 1);
  const r2 = new Room({ now: () => clock.t, maps: { nalanda: WORLD, bamboo: WORLD } });
  r2.restore(saved);
  assert.equal(r2.people.get(b.id).map, 'bamboo'); assert.equal(r2.people.get(a.id).map, 'nalanda');
  assert.equal(r2.maps.bamboo.offerings.lamp.length, 1); assert.equal(r2.maps.nalanda.offerings.lamp.length, 0);
  assert.equal(r2.maps.bamboo.garden.plots[1].s, 1); assert.equal(r2.maps.nalanda.garden.plots[1].s, 0);
  // 读档时那张图没有了（设定改了）：放到默认地图的山门、站着
  const r3 = new Room({ now: () => clock.t });
  const gone = { ...saved, people: saved.people.map((p) => (p.id === b.id ? { ...p, sitting: true } : p)) };
  r3.restore(gone);
  const q = r3.people.get(b.id);
  assert.equal(q.map, DEFAULT_MAP); assert.equal(q.sitting, false);
  assert.ok(Math.hypot(q.x - WORLD.spawn.x, q.z - WORLD.spawn.z) <= WORLD.spawn.r * Math.SQRT2 + 0.01, '在山门');
});

test('旧存档（还没有地图，#414 之前的格式）：人、菜园、落叶、砖、供奉、蒲团都读进默认地图', () => {
  const t = Date.UTC(2026, 11, 2, 10, 0, 0);
  const c = cushionLayout(WORLD).find((r) => r.id === 'hall').points[0];
  const old = {
    v: 2, savedAt: t - 1000,
    people: [
      { id: 'aaaa1111', token: tok('old1'), seat: 1, color: 2, n: 5, sitting: true, x: c.x, z: c.z },
      { id: 'bbbb2222', token: tok('old2'), seat: 2, color: 3, n: 6, sitting: false, x: WORLD.spawn.x, z: WORLD.spawn.z, leftAt: t - 2000 },
    ],
    offerings: { incense: [], lamp: [{ id: 'l1', slot: 3, at: t - 60_000, by: 'aaaa1111', ttl: ACTIONS.lamp.ttl }] },
    garden: { plots: [[2, t - 1000, 1]], tank: 4 },
    leaves: [[1, t - 5000]],
    bricks: { count: 7 },
  };
  for (const maps of [undefined, { nalanda: WORLD, bamboo: WORLD }]) {
    const room = new Room({ now: () => t, maps });
    room.restore(JSON.parse(JSON.stringify(old)));
    const M = room.maps.nalanda;
    assert.equal(room.people.get('aaaa1111').map, 'nalanda'); assert.equal(room.people.get('bbbb2222').map, 'nalanda');
    assert.equal(room.people.get('bbbb2222').leftAt, t - 2000);
    assert.equal(M.cushions.get(room.people.get('aaaa1111').cushion), 'aaaa1111');
    assert.equal(M.offerings.lamp.length, 1); assert.equal(M.offerings.lamp[0].slot, 3);
    assert.equal(M.garden.plots[0].s, 2); assert.equal(M.garden.tank, 4);
    assert.equal(M.bricks.count, 7);
    assert.deepEqual(M.leaves.spots[0], [1, t - 5000]);
    if (maps) { const B = room.maps.bamboo; assert.equal(B.offerings.lamp.length, 0); assert.equal(B.garden.plots[0].s, 0); assert.equal(B.bricks.count, 0); assert.equal(B.cushions.size, 0); }
    // 再存一次：只有一张图时和读进来的格式一样
    if (!maps) assert.deepEqual(Object.keys(room.toJSON()), ['v', 'savedAt', 'people', 'offerings', 'garden', 'leaves', 'bricks']);
  }
});
