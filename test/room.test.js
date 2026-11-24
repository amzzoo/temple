import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, utcDay } from '../shared/room.js';
import { SEATS, GRACE_MS, ACTIONS } from '../shared/rules.js';

function setup(start = Date.UTC(2026, 10, 24, 10, 0, 0)) {
  const clock = { t: start };
  let seed = 1;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const room = new Room({ now: () => clock.t, rand });
  const tok = (i) => ('token' + String(i).padStart(4, '0') + 'xxxxxxxxxx');
  return { room, clock, tok };
}

test('入座、满员、无效 token', () => {
  const { room, tok } = setup();
  assert.equal(room.join('bad').error, 'hello');
  const seats = new Set();
  for (let i = 0; i < SEATS; i++) { const r = room.join(tok(i)); assert.ok(r.person); seats.add(r.person.seat); }
  assert.equal(seats.size, SEATS);
  assert.equal(room.join(tok(999)).error, 'full');
});

test('宽限期内重连：同一个座位、静坐状态保留；过期才离开', () => {
  const { room, clock, tok } = setup();
  const a = room.join(tok(1)).person;
  room.setState(a.id, { sitting: true });
  const ev = room.disconnect(a.id).events[0];
  assert.deepEqual([ev.a, ev.away], ['state', true]);
  assert.equal(room.presentCount(), 0);
  clock.t += GRACE_MS - 1000;
  assert.equal(room.tick().events.filter((e) => e.a === 'leave').length, 0);
  const r = room.join(tok(1));
  assert.ok(r.resumed);
  assert.equal(r.person.seat, a.seat);
  assert.equal(r.person.sitting, true);
  room.disconnect(a.id);
  clock.t += GRACE_MS;
  assert.deepEqual(room.tick().events.find((e) => e.a === 'leave'), { t: 'ev', a: 'leave', id: a.id });
  assert.equal(room.people.size, 0);
});

test('状态不变就不广播', () => {
  const { room, tok } = setup();
  const a = room.join(tok(1)).person;
  assert.equal(room.setState(a.id, { sitting: false }).events.length, 0);
  assert.equal(room.setState(a.id, { sitting: true }).events.length, 1);
  assert.equal(room.setState(a.id, { sitting: true }).events.length, 0);
});

test('冷却有 1 秒容差', () => {
  const { room, clock, tok } = setup();
  const a = room.join(tok(1)).person;
  assert.equal(room.act(a.id, 'worship').events.length, 1);
  clock.t += ACTIONS.worship.cooldown - 1500;
  assert.equal(room.act(a.id, 'worship').reply[0].reason, 'cooldown');
  clock.t += 600; // 冷却前 0.9 秒
  assert.equal(room.act(a.id, 'worship').events.length, 1);
});

test('全寺只有一口钟：别人刚敲过，要等', () => {
  const { room, clock, tok } = setup();
  const a = room.join(tok(1)).person, b = room.join(tok(2)).person;
  assert.equal(room.act(a.id, 'bell').events[0].a, 'bell');
  assert.equal(room.act(b.id, 'bell').reply[0].reason, 'room');
  clock.t += ACTIONS.bell.roomCooldown;
  assert.equal(room.act(b.id, 'bell').events.length, 1);
});

test('供奉物：每人同时一份，到时间熄灭，满了如实拒绝', () => {
  const { room, clock, tok } = setup();
  const a = room.join(tok(1)).person;
  const e = room.act(a.id, 'lamp').events[0];
  assert.equal(e.a, 'lamp');
  clock.t += ACTIONS.lamp.cooldown;
  assert.equal(room.act(a.id, 'lamp').reply[0].reason, 'mine');
  clock.t += ACTIONS.lamp.ttl;
  assert.ok(room.tick().events.some((x) => x.a === 'expire' && x.id === e.item.id));
  assert.equal(room.act(a.id, 'lamp').events.length, 1);
  // 灯位全满
  room.offerings.lamp = Array.from({ length: ACTIONS.lamp.slots }, (_, s) => ({ id: 'x' + s, slot: s, at: clock.t, by: 'other' }));
  const b = room.join(tok(2)).person;
  assert.equal(room.act(b.id, 'lamp').reply[0].reason, 'full');
});

test('鞠躬：同一对人 60 秒一次；回礼由服务器判断，不能伪造', () => {
  const { room, clock, tok } = setup();
  const a = room.join(tok(1)).person, b = room.join(tok(2)).person;
  assert.equal(room.act(a.id, 'bow', { to: a.id }).reply[0].reason, 'target');
  assert.equal(room.act(b.id, 'bow', { to: a.id, back: true }).events[0].back, false); // 没人鞠过躬，不是回礼
  clock.t += 5000;
  const e1 = room.act(a.id, 'bow', { to: b.id }).events[0];
  assert.equal(e1.back, true); // b 先鞠躬，a 才是回礼
  clock.t += 5000;
  assert.equal(room.act(a.id, 'bow', { to: b.id }).reply[0].reason, 'pair');
  clock.t += ACTIONS.bow.pairCooldown;
  const e2 = room.act(b.id, 'bow', { to: a.id }).events[0];
  assert.equal(e2.back, false); // a 的回礼不再要求回礼
});

test('念珠：人手速度封顶，回传实际接受数量；按 UTC 日归零', () => {
  const { room, clock, tok } = setup(Date.UTC(2026, 10, 24, 23, 59, 0));
  const a = room.join(tok(1)).person;
  assert.equal(room.act(a.id, 'beads', { n: 500 }).reply[0].n, ACTIONS.beads.burst);
  assert.equal(room.act(a.id, 'beads', { n: 10 }).reply[0].n, 0);
  clock.t += 1000;
  assert.equal(room.act(a.id, 'beads', { n: 10 }).reply[0].n, ACTIONS.beads.maxPerSec);
  assert.equal(room.beads.total, ACTIONS.beads.burst + ACTIONS.beads.maxPerSec);
  clock.t += 60_000; // 跨过 UTC 午夜
  const ev = room.tick().events.find((e) => e.t === 'total');
  assert.equal(ev.beads.total, 0);
  assert.equal(ev.beads.day, utcDay(clock.t));
});

test('不存在的动作、离线的人、原型链上的名字都被忽略', () => {
  const { room, tok } = setup();
  const a = room.join(tok(1)).person;
  for (const name of ['toString', '__proto__', 'constructor', 'fly']) assert.deepEqual(room.act(a.id, name), { events: [], reply: [] });
  room.disconnect(a.id);
  assert.deepEqual(room.act(a.id, 'bell'), { events: [], reply: [] });
});

test('存档与重启：所有人先算暂离，宽限期内能回原座位', () => {
  const { room, clock, tok } = setup();
  const a = room.join(tok(1)).person;
  room.setState(a.id, { sitting: true });
  room.act(a.id, 'incense');
  const saved = JSON.parse(JSON.stringify(room.toJSON()));
  const r2 = new Room({ now: () => clock.t + 5000 });
  r2.restore(saved);
  assert.equal(r2.presentCount(), 0);
  assert.equal(r2.offerings.incense.length, 1);
  const back = r2.join(tok(1));
  assert.ok(back.resumed);
  assert.equal(back.person.seat, a.seat);
  assert.equal(back.person.sitting, true);
});
