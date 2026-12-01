// 公共菜园（#366）：菜畦的状态机、水缸、并发只算一次、站在旁边才行、存档后接着长、地图上走得到
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Garden, GARDEN } from '../shared/garden.js';
import { Room, approachPoint, findPath, nearObject, walkable } from '../shared/room.js';
import { WORLD, setWorld } from '../shared/rules.js';
import { buildWorld } from '../shared/world.js';

const tok = (s) => (s + 'abcdefghijklmnopqrstuvwxyz').slice(0, 24);

test('菜畦：空地 → 播种 → 浇水 → 照服务器时间长 → 成熟 → 收了回到空地；在长的不能动', () => {
  const g = new Garden({ plots: 2, growMs: 1000, tankCap: 3, tankStart: 3 });
  assert.equal(g.work(0, 0, 10, () => 0.5).step, 'sow');
  assert.deepEqual(g.pubPlot(0, 10), [1, 10, 1]);
  assert.equal(g.work(0, 1, 20).step, 'water');
  assert.equal(g.tank, 2);
  assert.equal(g.work(0, 2, 500).reason, 'growing');
  assert.equal(g.stage(0, 1019), 2);
  assert.equal(g.stage(0, 1020), 3, '浇水后 growMs 就成熟，不用计时器');
  assert.equal(g.work(0, 3, 1020).step, 'harvest');
  assert.deepEqual(g.pubPlot(0, 1020), [0, 1020, 0]);
  assert.equal(g.work(0, 0, 1030).step, 'sow', '收了可以再种');
  assert.equal(g.work(5, 0, 1030).reason, 'target');
});

test('同一块畦：访客看到的状态不对（别人刚做了）就回 changed、什么都不改：重复点不会收两次', () => {
  const g = new Garden({ plots: 1, growMs: 10, tankStart: 8 });
  g.work(0, 0, 0); g.work(0, 1, 0);
  assert.equal(g.work(0, 3, 50).step, 'harvest');
  assert.equal(g.work(0, 3, 50).reason, 'changed', '第二个人也照"成熟"点：不会再收一次');
  assert.equal(g.work(0, 0, 50).step, 'sow');
  assert.equal(g.work(0, 0, 50).reason, 'changed', '两个人同时播种：只种一次');
  assert.equal(g.work(0, 1, 50).step, 'water');
  assert.equal(g.work(0, 1, 50).reason, 'changed', '两个人同时浇：只用一份水');
  assert.equal(g.tank, 6, '设定时浇过一次、这里又浇一次');
});

test('水缸：一次浇一份，没水就如实说 dry；加水最多到满，不会凭空多出来', () => {
  const g = new Garden({ plots: 3, tankCap: 2, tankStart: 1 });
  for (const i of [0, 1, 2]) g.work(i, 0, 0);
  assert.equal(g.work(0, 1, 0).step, 'water');
  assert.equal(g.work(1, 1, 0).reason, 'dry');
  assert.equal(g.stage(1, 0), 1, '没水就还是要浇水的样子');
  assert.equal(g.fill(5), 2);
  assert.equal(g.tank, 2);
  assert.equal(g.fill(1), 0, '满了加不进去');
});

test('存档：长着的菜照原来的时间接着长（停机也算），坏资料当空地，水量夹在 0..上限', () => {
  const g = new Garden({ plots: 3, growMs: 1000 });
  g.work(0, 0, 0); g.work(0, 1, 100); g.work(1, 0, 200);
  const d = JSON.parse(JSON.stringify(g.toJSON()));
  const h = new Garden({ plots: 3, growMs: 1000 });
  h.restore(d, 5000);
  assert.equal(h.stage(0, 5000), 3, '停机期间长熟了');
  assert.equal(h.stage(1, 5000), 1);
  assert.equal(h.tank, g.tank);
  const bad = new Garden({ plots: 3 });
  bad.restore({ plots: [[2, 99999, 0], [7, 0, 0], [1, 0, 99]], tank: 1e9 }, 1000);
  assert.deepEqual(bad.plots.map((p) => p.s), [0, 0, 0], '未来的时间、没有的状态、没有的菜都当空地');
  assert.equal(bad.tank, GARDEN.tankCap);
  bad.restore({ tank: -5 }, 1000);
  assert.equal(bad.tank, 0);
});

test('Room：要站在那块畦旁边、每人有冷却；结果是给所有人的 ev，先停下再弯腰；存档读回来照旧', () => {
  let now = 1_000_000;
  const room = new Room({ now: () => now, rand: () => 0.1 });
  const { id } = room.join(tok('garden')).person;
  assert.equal(room.act(id, 'garden', { n: 0, s: 0 }).reply[0].reason, 'far', '在山门不能种');
  const at = approachPoint('plot0', room.where(id));
  const p = room.people.get(id);
  p.x = p.dx = at.x; p.z = p.dz = at.z; p.mt = now;
  assert.ok(nearObject('plot0', at));
  assert.equal(room.act(id, 'garden', { n: 9, s: 0 }).reply[0].reason, 'target');
  assert.equal(room.act(id, 'garden', { n: 0, s: '0' }).reply[0].reason, 'changed', '状态要是数字');
  const r = room.act(id, 'garden', { n: 0, s: 0 });
  assert.deepEqual(r.reply, []);
  const ev = r.events.at(-1);
  assert.equal(ev.a, 'garden'); assert.equal(ev.step, 'sow'); assert.equal(ev.by, id); assert.equal(ev.n, 0); assert.equal(ev.t0, now);
  assert.deepEqual(ev.plot, [1, now, 0]);
  now += 500;
  assert.equal(room.act(id, 'garden', { n: 0, s: 1 }).reply[0].reason, 'cooldown');
  now += GARDEN.cooldown;
  assert.equal(room.act(id, 'garden', { n: 0, s: 1 }).events.at(-1).tank, GARDEN.tankStart - 1);
  assert.deepEqual(room.snapshot(id).garden.plots[0], [2, now, 0]);
  const back = new Room({ now: () => now + GARDEN.growMs });
  back.restore(JSON.parse(JSON.stringify(room.toJSON())));
  assert.equal(back.garden.stage(0, now + GARDEN.growMs), 3);
  assert.equal(back.garden.tank, GARDEN.tankStart - 1);
});

test('地图：每种院落数，菜畦和水缸都从山门走得到、站得到旁边，菜园不占说法场', () => {
  const was = WORLD;
  try {
    for (const courts of [0, 1, 2, 4, 7, 12]) {
      const w = setWorld({ courts });
      const A = w.zones.assembly;
      for (let i = 0; i < GARDEN.plots; i++) {
        const o = w.objects[`plot${i}`];
        assert.ok(o.x - 1.25 > A.x1, `courts ${courts} plot${i} 在说法场外`);
        const at = approachPoint(`plot${i}`, w.spawn);
        assert.ok(at && walkable(at.x, at.z) && nearObject(`plot${i}`, at), `courts ${courts} plot${i} 站得到旁边`);
        assert.ok(findPath(w.spawn, at), `courts ${courts} plot${i} 从山门走得到`);
      }
      const t = approachPoint('tank', w.spawn);
      assert.ok(t && findPath(w.spawn, t), `courts ${courts} 水缸走得到`);
      const wl = approachPoint('well', w.spawn);
      assert.ok(wl && findPath(w.spawn, wl) && findPath(wl, t), `courts ${courts} 水井走得到、井到缸有路（#369）`);
      assert.ok(w.objects.well.x - 0.9 > A.x1, `courts ${courts} 水井在说法场外`);
    }
  } finally { setWorld({ courts: was.courts }); }
});

test('挑水（#369）：井边打两桶 → 走到缸边倒进去（发给所有人）；满了照样挑着；只剩一份就倒一份；井边再按是倒回井里', () => {
  let now = 2_000_000;
  const room = new Room({ now: () => now });
  const { id } = room.join(tok('water')).person;
  const p = room.people.get(id);
  const put = (key) => { const at = approachPoint(key, room.where(id)); p.x = p.dx = at.x; p.z = p.dz = at.z; p.mt = now; };
  const step = () => { now += GARDEN.cooldown + 1; };
  assert.equal(room.act(id, 'water').reply[0].reason, 'far');
  put('tank');
  assert.equal(room.act(id, 'water').reply[0].reason, 'empty', '没挑着水不能倒');
  room.garden.tank = GARDEN.tankCap - 1; // 缸里只剩一个空位
  put('well'); step();
  let r = room.act(id, 'water');
  assert.deepEqual(r.events[0], { t: 'ev', a: 'state', id, sitting: false, away: false, w: GARDEN.carry });
  assert.equal(room.snapshot(id).people.find((q) => q.id === id).w, GARDEN.carry, '快照里看得到他挑着水');
  put('tank'); step();
  r = room.act(id, 'water');
  assert.equal(room.garden.tank, GARDEN.tankCap);
  assert.equal(p.carry, GARDEN.carry - 1, '只倒得进一份，另一份照样挑着');
  assert.deepEqual(r.events.find((e) => e.a === 'garden'), { t: 'ev', a: 'garden', by: id, t0: now, step: 'pour', tank: GARDEN.tankCap });
  step();
  assert.equal(room.act(id, 'water').reply[0].reason, 'full', '满了如实说、照样挑着');
  assert.equal(p.carry, GARDEN.carry - 1);
  put('well'); step();
  room.act(id, 'water');
  assert.equal(p.carry, 0, '井边再按：倒回井里');
  assert.equal(room.stateEv(p).w, undefined, '没挑的人不写 w');
});

test('挑水（#369）：断线就倒回井里，缸里不多；重启不留着；冷却', () => {
  const now = 3_000_000;
  const room = new Room({ now: () => now });
  const { id } = room.join(tok('water2')).person;
  const p = room.people.get(id);
  const at = approachPoint('well', room.where(id)); p.x = p.dx = at.x; p.z = p.dz = at.z; p.mt = now;
  room.act(id, 'water');
  assert.equal(room.act(id, 'water').reply[0].reason, 'cooldown');
  assert.equal(p.carry, GARDEN.carry);
  const saved = JSON.parse(JSON.stringify(room.toJSON()));
  const before = room.garden.tank;
  const ev = room.disconnect(id).events[0];
  assert.equal(ev.w, undefined); assert.equal(p.carry, 0); assert.equal(room.garden.tank, before);
  const back = new Room({ now: () => now });
  back.restore(saved);
  assert.ok(!back.people.get(id).carry, '重启后没挑着');
});
