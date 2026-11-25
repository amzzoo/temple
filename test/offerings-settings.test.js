// 后台改了供奉物的寿命或位置数之后，已经供上的照原来的承诺留着（Codex 评审 #43）；鞠躬的站位跟着鞠躬距离
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, findPath, approachPoint, approachPerson } from '../shared/room.js';
import { ACTIONS, WALK_SPEED } from '../shared/rules.js';
import { actionsFrom, effective } from '../shared/settings.js';

const MIN = 60_000;
function setup(actions = ACTIONS, t0 = Date.UTC(2026, 10, 25, 10, 0, 0)) {
  const clock = { t: t0 };
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const room = new Room({ now: () => clock.t, rand, actions });
  return { room, clock };
}
const tok = (i) => ('token' + String(i).padStart(4, '0') + 'xxxxxxxxxx');
function lightLamp(room, clock, i) {
  const p = room.join(tok(i)).person;
  for (const leg of findPath(room.where(p.id), approachPoint('lampstand', room.where(p.id)))) {
    const from = room.where(p.id); room.move(p.id, leg.x, leg.z);
    clock.t += Math.ceil((Math.hypot(leg.x - from.x, leg.z - from.z) / WALK_SPEED) * 1000) + 300;
  }
  return { p, r: room.act(p.id, 'lamp') };
}
const withSettings = (s) => actionsFrom(effective(s).values);

test('改了灯的寿命：已经点的照原来一小时，之后点的才用新的', () => {
  const a = setup();
  const { r } = lightLamp(a.room, a.clock, 1);
  assert.equal(r.events[0].a, 'lamp');
  const saved = JSON.parse(JSON.stringify(a.room.toJSON()));
  // 重启：后台把灯的寿命改成 1 分钟
  const b = setup(withSettings({ 'lamp.ttl': MIN }), a.clock.t + 2 * MIN);
  b.room.restore(saved);
  assert.equal(b.room.offerings.lamp.length, 1, '点了 2 分钟的灯不会因为改成 1 分钟就熄掉');
  b.clock.t = a.clock.t + ACTIONS.lamp.ttl - 1000;
  assert.equal(b.room.tick().events.filter((e) => e.a === 'expire').length, 0, '还没到一小时');
  b.clock.t = a.clock.t + ACTIONS.lamp.ttl + 1000;
  assert.equal(b.room.tick().events.filter((e) => e.a === 'expire').length, 1, '满一小时才熄');
  // 新点的灯用 1 分钟
  const { r: r2 } = lightLamp(b.room, b.clock, 2);
  assert.equal(r2.events[0].a, 'lamp');
  assert.equal(b.room.offerings.lamp[0].ttl, MIN);
  // 改长也一样：已经点的不会被延长
  const c = setup(withSettings({ 'lamp.ttl': 3 * 60 * MIN }), a.clock.t + MIN);
  c.room.restore(saved);
  c.clock.t = a.clock.t + ACTIONS.lamp.ttl + 1000;
  assert.equal(c.room.tick().events.filter((e) => e.a === 'expire').length, 1);
});

test('旧存档的供奉物没有 ttl：照规则表原来的寿命', () => {
  const a = setup();
  lightLamp(a.room, a.clock, 1);
  const saved = JSON.parse(JSON.stringify(a.room.toJSON()));
  for (const o of saved.offerings.lamp) delete o.ttl;
  const b = setup(withSettings({ 'lamp.ttl': MIN }), a.clock.t + 5 * MIN);
  b.room.restore(saved);
  assert.equal(b.room.offerings.lamp.length, 1);
  assert.equal(b.room.offerings.lamp[0].ttl, ACTIONS.lamp.ttl);
});

test('把灯台的位置数改小：已经点的不会被拿掉，满了就如实拒绝新的', () => {
  const a = setup();
  lightLamp(a.room, a.clock, 1);
  a.room.offerings.lamp[0].slot = 59; // 点在最后一个位置
  const saved = JSON.parse(JSON.stringify(a.room.toJSON()));
  const b = setup(withSettings({ 'lamp.slots': 1 }), a.clock.t + MIN);
  b.room.restore(saved);
  assert.equal(b.room.offerings.lamp.length, 1, '位置 59 的灯还在');
  assert.equal(b.room.offerings.lamp[0].slot, 59);
  const { r } = lightLamp(b.room, b.clock, 2);
  assert.equal(r.reply?.[0]?.reason, 'full', '已经有 1 盏，位置数是 1：满了');
});

test('把座位数改小：已经在寺里的人重启后都还在（同样的座位、名字），人数到了座位数才说满', () => {
  const a = setup();
  const people = [1, 2, 3, 4, 5].map((i) => a.room.join(tok(i)).person);
  const saved = JSON.parse(JSON.stringify(a.room.toJSON()));
  const b = { clock: { t: a.clock.t + 1000 } };
  b.room = new Room({ now: () => b.clock.t, rand: Math.random, seats: 3, actions: ACTIONS });
  b.room.restore(saved);
  assert.equal(b.room.people.size, 5, '5 个人都还在');
  for (const p of people) {
    const q = b.room.people.get(p.id);
    assert.ok(q, `${p.id} 还在`); assert.equal(q.seat, p.seat); assert.equal(q.n, p.n);
  }
  assert.equal(b.room.join(tok(9)).error, 'full', '已经 5 人，座位数 3：满了');
  assert.ok(b.room.join(tok(1)).person, '原来的人重连照样回得来');
});

test('座位数没有上限（维护者决定，#43）：座位号超过 1000 的人重启后照样在', () => {
  const clock = { t: Date.UTC(2026, 10, 25, 10, 0, 0) };
  const a = new Room({ now: () => clock.t, rand: Math.random, seats: 2000 });
  const p = a.join(tok(1)).person;
  a.people.get(p.id).seat = 1500;
  const b = new Room({ now: () => clock.t + 1000, rand: Math.random, seats: 2000 });
  b.restore(JSON.parse(JSON.stringify(a.toJSON())));
  assert.equal(b.people.get(p.id)?.seat, 1500);
});

test('鞠躬距离改小：走过去站的位置在距离以内', () => {
  const target = { x: 0, z: 0 }, from = { x: 0, z: 10 };
  for (const reach of [0.1, 0.5, 1, 1.4, ACTIONS.bow.reach, 8, 50]) {
    const spot = approachPerson(target, from, reach);
    assert.ok(spot, `reach ${reach} 找得到站的位置`);
    assert.ok(Math.hypot(spot.x - target.x, spot.z - target.z) <= reach, `reach ${reach}：站在 ${JSON.stringify(spot)}`);
  }
  assert.deepEqual(approachPerson(target, from), approachPerson(target, from, ACTIONS.bow.reach), '默认照规则表');
});
