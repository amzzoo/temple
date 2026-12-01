// 搬砖（#367）：砖堆抱一块 → 走到工地放下 → 工地的砖数多一块（所有人看到）；没抱砖、满了、太远如实说；断线放回去；存档只存工地的砖数；地图上走得到
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Bricks, BRICKS } from '../shared/bricks.js';
import { Room, approachPoint, findPath, nearObject, walkable } from '../shared/room.js';
import { WORLD, setWorld } from '../shared/rules.js';
import { buildWorld } from '../shared/world.js';

const tok = (s) => (s + 'abcdefghijklmnopqrstuvwxyz').slice(0, 24);
function setup() {
  let now = Date.UTC(2026, 11, 1, 10, 0, 0);
  const room = new Room({ now: () => now });
  const join = (s) => room.join(tok(s)).person.id;
  const put = (id, key) => { const p = room.people.get(id), at = approachPoint(key, room.where(id)); p.x = p.dx = at.x; p.z = p.dz = at.z; p.mt = now; };
  return { room, join, put, step: (ms) => { now += ms; }, now: () => now };
}
const brick = (room, id) => room.act(id, 'brick');

test('工地的砖数：放一块多一块，满了就不收；坏存档当 0、超过上限夹在上限', () => {
  const b = new Bricks({ cap: 2 });
  assert.equal(b.put(), true); assert.equal(b.put(), true); assert.equal(b.put(), false); assert.equal(b.count, 2);
  assert.deepEqual(b.pub(), { count: 2, cap: 2 });
  b.restore({ count: 99 }); assert.equal(b.count, 2);
  b.restore({ count: 'x' }); assert.equal(b.count, 0);
  b.restore(null); assert.equal(b.count, 0);
});

test('砖堆抱一块 → 工地放下：工地多一块、发给所有人；抱着的状态跟着 ev:state（b）', () => {
  const { room, join, put, step } = setup();
  const a = join('brickA');
  put(a, 'brickpile');
  const r1 = brick(room, a);
  assert.equal(room.people.get(a).brick, 1);
  const st = r1.events.find((e) => e.a === 'state');
  assert.equal(st.b, 1, '抱着砖：ev:state 带 b');
  assert.equal(room.pub(room.people.get(a)).b, 1, '快照 / join 也带 b');
  assert.ok(!r1.events.some((e) => e.a === 'brick'), '抱砖不发给全寺');
  step(BRICKS.cooldown); put(a, 'bricksite');
  const r2 = brick(room, a);
  const ev = r2.events.find((e) => e.a === 'brick');
  assert.deepEqual({ step: ev.step, count: ev.count, by: ev.by }, { step: 'put', count: 1, by: a });
  assert.equal(room.people.get(a).brick, 0);
  assert.equal(r2.events.find((e) => e.a === 'state').b, undefined, '放下了：不再写 b');
  assert.equal('b' in room.pub(room.people.get(a)), false, '没抱砖的人 join 照旧（紧凑记录）');
  assert.deepEqual(room.snapshot(a).bricks, { count: 1, cap: BRICKS.cap });
});

test('如实说：工地没抱砖 empty、满了 full（照样抱着）、别处 far、太快 cooldown；砖堆旁抱着再点 = 放回去', () => {
  const { room, join, put, step } = setup();
  const a = join('brickB');
  put(a, 'bricksite');
  assert.equal(brick(room, a).reply[0].reason, 'empty');
  step(BRICKS.cooldown); put(a, 'brickpile'); brick(room, a);
  assert.equal(brick(room, a).reply[0].reason, 'cooldown');
  step(BRICKS.cooldown); brick(room, a);
  assert.equal(room.people.get(a).brick, 0, '砖堆旁抱着再点：放回去（不想搬了）');
  step(BRICKS.cooldown); brick(room, a);
  room.bricks.count = room.bricks.cap;
  step(BRICKS.cooldown); put(a, 'bricksite');
  assert.equal(brick(room, a).reply[0].reason, 'full');
  assert.equal(room.people.get(a).brick, 1, '满了：照样抱着');
  const p = room.people.get(a); p.x = p.dx = WORLD.spawn.x; p.z = p.dz = WORLD.spawn.z;
  step(BRICKS.cooldown);
  assert.equal(brick(room, a).reply[0].reason, 'far');
});

test('断线就放回砖堆；重启不存抱着的状态，工地的砖数照存档', () => {
  const { room, join, put, step, now } = setup();
  const a = join('brickC');
  put(a, 'brickpile'); brick(room, a);
  step(BRICKS.cooldown); put(a, 'bricksite'); brick(room, a);
  step(BRICKS.cooldown); put(a, 'brickpile'); brick(room, a);
  assert.equal(room.people.get(a).brick, 1);
  const saved = JSON.parse(JSON.stringify(room.toJSON()));
  assert.deepEqual(saved.bricks, { count: 1 });
  room.disconnect(a);
  assert.equal(room.people.get(a).brick, 0, '断线：放回砖堆');
  const r2 = new Room({ now });
  r2.restore(saved);
  assert.equal(r2.bricks.count, 1, '工地的砖数照存档');
  assert.ok(!r2.people.get(a)?.brick, '重启：不留着抱着的砖');
});

test('地图：0 / 1 / 2 / 4 / 7 / 12 个院落，砖堆、工地都从山门走得到、站得到旁边，砖堆到工地有路，不占说法场和菜园', () => {
  for (const courts of [0, 1, 2, 4, 7, 12]) {
    const w = setWorld({ courts });
    try {
      const pile = approachPoint('brickpile', w.spawn), site = approachPoint('bricksite', w.spawn);
      assert.ok(pile && site, `courts=${courts}`);
      assert.ok(walkable(pile.x, pile.z) && walkable(site.x, site.z));
      assert.ok(nearObject('brickpile', pile) && nearObject('bricksite', site));
      assert.ok(findPath(w.spawn, pile), '山门到砖堆');
      assert.ok(findPath(pile, approachPoint('bricksite', pile)), '砖堆到工地');
      const a = w.zones.assembly;
      for (const k of ['brickpile', 'bricksite']) {
        const o = w.objects[k];
        assert.ok(o.x < a.x0, '在说法场西边，不进说法场');
        assert.ok(o.x < 0, '和东边的菜园分开');
      }
    } finally { setWorld({}); }
  }
});
