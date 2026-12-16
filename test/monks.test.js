// 寺里的僧人（temple-front#146）：行程表（shared/monks.js）走得到、连续、不碰坐垫；留给他们的坐垫访客坐不了
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, walkable, clearPath } from '../shared/room.js';
import { WORLD } from '../shared/rules.js';
import { buildWorld } from '../shared/world.js';
import { buildBamboo } from '../shared/bamboo.js';
import { cushionLayout, cushionKey, matLayout, MAT_SIZE, CUSHION_RADIUS } from '../shared/cushions.js';
import { MONKS, monksAt, monkCushions, isMonkCushion, monkId, monkIndex } from '../shared/monks.js';

const T0 = Math.ceil(Date.UTC(2026, 11, 16, 12) / MONKS.cycleMs) * MONKS.cycleMs; // 一轮的开头
const STEP = 200;
const hall = (w) => cushionLayout(w).find((r) => r.id === 'hall').points;
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test('留给僧人的坐垫：8 个，大殿最靠近佛像那一排、中间走道左右各 4 个；竹林精舍没有僧人', () => {
  for (let courts = 0; courts <= 12; courts++) {
    const w = buildWorld({ courts }), seats = monkCushions(w), z = Math.min(...hall(w).map((p) => p.z));
    assert.deepEqual(seats.map((s) => s.x).sort((a, b) => a - b), [-9, -7, -5, -3, 3, 5, 7, 9]);
    assert.ok(seats.every((s) => s.z === z && isMonkCushion(w, s.key)));
    assert.equal(hall(w).filter((p) => isMonkCushion(w, p.key)).length, 8);
  }
  const bamboo = buildBamboo();
  assert.deepEqual(monkCushions(bamboo), []);
  assert.deepEqual(monksAt(bamboo, T0), []);
  assert.ok(cushionLayout(bamboo).every((r) => r.points.every((p) => !isMonkCushion(bamboo, p.key))));
});

test('一整轮：每一步都走得到、不瞬移、转身不跳、不踩别的坐垫和礼拜垫、彼此不重叠；院落 0–12 座都一样', () => {
  for (let courts = 0; courts <= 12; courts++) {
    const w = buildWorld({ courts }), seats = monkCushions(w), mats = matLayout(w), cushions = hall(w);
    let prev = monksAt(w, T0 - STEP), far = -Infinity;
    for (let t = T0; t <= T0 + MONKS.cycleMs; t += STEP) {
      const now = monksAt(w, t), at = `courts ${courts} t+${(t - T0) / 1000}s`;
      assert.equal(now.length, 8);
      now.forEach((m, i) => {
        const q = prev[i], step = Math.hypot(m.x - q.x, m.z - q.z);
        assert.ok(walkable(m.x, m.z, w), `${at} 第 ${i} 位站在走不到的地方 ${m.x},${m.z}`);
        if (step) assert.ok(clearPath(q, m, w), `${at} 第 ${i} 位穿过障碍`);
        assert.ok(step <= (MONKS.speed * STEP) / 1000 + 0.002, `${at} 第 ${i} 位一步 ${step} 米`);
        assert.ok(turn(m.yaw, q.yaw) < 0.45, `${at} 第 ${i} 位转身跳了 ${turn(m.yaw, q.yaw)}`);
        assert.ok(m.since <= t && m.since > t - MONKS.cycleMs, `${at} since`);
        if (m.st === 'sit') assert.equal(cushionKey(m.x, m.z), seats[i].key);
        far = Math.max(far, m.z);
        for (const c of cushions) if (c.key !== seats[i].key) assert.ok(Math.hypot(m.x - c.x, m.z - c.z) > CUSHION_RADIUS + 0.3, `${at} 第 ${i} 位踩到坐垫 ${c.key}`);
        for (const c of mats) assert.ok(Math.abs(m.x - c.x) > MAT_SIZE.w / 2 + 0.15 || Math.abs(m.z - c.z) > MAT_SIZE.d / 2 + 0.15, `${at} 第 ${i} 位踩到礼拜垫 ${c.key}`);
        for (let j = 0; j < i; j++) assert.ok(Math.hypot(m.x - now[j].x, m.z - now[j].z) > 1.2, `${at} 第 ${i}、${j} 位太近`);
      });
      prev = now;
    }
    assert.ok(far > w.regions.hall.door.z + 10, `courts ${courts}：走到大殿外面的林荫道`);
  }
});

test('一轮里打坐、起身、经行、站定、扫地、办事都有，大家至少有三分钟一起坐着；同一刻算几次都一样，隔一轮也一样', () => {
  const seen = new Set(); let together = 0;
  for (let t = T0; t < T0 + MONKS.cycleMs; t += 1000) { const a = monksAt(WORLD, t); a.forEach((m) => seen.add(m.st)); if (a.every((m) => m.st === 'sit')) together++; }
  assert.deepEqual([...seen].sort(), ['errand', 'rise', 'settle', 'sit', 'stand', 'sweep', 'walk']);
  assert.ok(together >= 180, `一起坐着 ${together} 秒`);
  const t = T0 + 90_000, a = monksAt(WORLD, t);
  assert.deepEqual(monksAt(WORLD, t), a);
  assert.deepEqual(monksAt(WORLD, t + MONKS.cycleMs).map(({ since, ...m }) => m), a.map(({ since, ...m }) => m));
  assert.deepEqual(monksAt(WORLD, NaN), []);
});

// 把人直接放到 (x, z)：只测坐垫的规则，不测走路
const put = (room, id, c) => Object.assign(room.people.get(id), { x: c.x, z: c.z, dx: c.x, dz: c.z });

test('访客坐不了僧人的坐垫（no:monk，僧人去经行时也一样）、不广播；旁边和后面的坐垫照常能坐；不算进人数', () => {
  let t = T0;
  const room = new Room({ now: () => t }), join = (k) => room.join(`monk${k}xxxxxxxxxxxxxxxxxxxxxxxx`.slice(0, 24)).person.id;
  const id = join('a'), b = join('b'), seat = monkCushions(WORLD)[0];
  put(room, id, seat);
  for (const dt of [0, 90_000, MONKS.cycleMs - 1000]) {
    t = T0 + dt;
    const r = room.setState(id, { sitting: true });
    assert.deepEqual(r, { events: [], reply: [{ t: 'no', a: 'state', reason: 'monk' }] });
    assert.equal(room.people.get(id).sitting, false);
  }
  const side = hall(WORLD).find((c) => c.z === seat.z && c.x === 11), back = hall(WORLD).find((c) => c.row === 6 && c.x === 3);
  for (const [who, c] of [[id, side], [b, back]]) { put(room, who, c); assert.deepEqual(room.setState(who, { sitting: true }).reply, [{ t: 'ok', a: 'state', sitting: true }]); }
  assert.equal(room.people.size, 2);
});

test('重启：存档里正好坐在僧人坐垫上的访客改成站着，坐在旁边的照旧坐着', () => {
  const room = new Room({ now: () => T0 }), a = room.join('monkrestoreaxxxxxxxxxxxx').person.id, b = room.join('monkrestorebxxxxxxxxxxxx').person.id;
  const seat = monkCushions(WORLD)[0], side = hall(WORLD).find((c) => c.z === seat.z && c.x === 11);
  put(room, a, seat); put(room, b, side);
  room.people.get(a).sitting = true; room.setState(b, { sitting: true });
  const again = new Room({ now: () => T0 + 1000 });
  again.restore(JSON.parse(JSON.stringify(room)));
  assert.equal(again.people.get(a).sitting, false); assert.equal(again.people.get(a).cushion, null);
  assert.equal(again.people.get(b).sitting, true); assert.equal(again.people.get(b).cushion, side.key);
  assert.ok(!again.cushions.has(seat.key));
});

const times = (f) => { const out = []; for (let t = T0; t < T0 + MONKS.cycleMs; t += 100) if (f(monksAt(WORLD, t))) out.push(t); return out; };
const same = (m) => ({ x: m.x, z: m.z });

test('停在林荫道上的两分钟：整队一起停、站着不动、面向大道；院落 0–12 座都一样', () => {
  for (let courts = 0; courts <= 12; courts++) {
    const w = buildWorld({ courts }); let first = null, n = 0;
    for (let t = T0; t < T0 + MONKS.cycleMs; t += 1000) {
      const a = monksAt(w, t), k = a.filter((m) => m.st === 'stand').length;
      assert.ok(k === 0 || k === 8, `courts ${courts}：只有 ${k} 位停下`);
      if (!k) continue;
      n++; first ??= a;
      assert.deepEqual(a.map(same), first.map(same));
      assert.ok(a.every((m) => m.z > w.regions.hall.door.z + 10 && m.since === a[0].since && m.since + MONKS.pauseMs > t));
      if (a[0].free) assert.ok(turn(a[0].yaw, Math.PI / 2) < 0.2, '领头的在西侧，面向东边的大道');
    }
    assert.equal(n, MONKS.pauseMs / 1000);
  }
});

test('向停着的僧人鞠躬：广播谁向哪位僧人鞠躬，走之前来得及回礼；太远、同一对太快照旧拒绝；不算进真人的回礼', () => {
  const free = times((a) => a.every((m) => m.free)), some = times((a) => a.some((m) => m.st === 'stand' && m.free));
  assert.deepEqual(free, some);
  const last = free.at(-1), bowed = monksAt(WORLD, last + MONKS.bowBackMs + MONKS.bowMs - 1);
  assert.ok(bowed.every((m, i) => m.st === 'stand' && m.yaw === monksAt(WORLD, last)[i].yaw), '最后一刻的鞠躬，回礼回完还没转身');
  let t = free[0];
  const room = new Room({ now: () => t }), id = room.join('monkbowaxxxxxxxxxxxxxxxx').person.id, far = room.join('monkbowbxxxxxxxxxxxxxxxx').person.id;
  const m = monksAt(WORLD, t)[3];
  put(room, id, { x: m.x + 2, z: m.z });
  assert.deepEqual(room.act(id, 'bow', { to: monkId(3) }), { events: [{ t: 'ev', a: 'bow', by: id, t0: t, to: 'monk3', back: false }], reply: [] });
  assert.equal(room.act(far, 'bow', { to: monkId(3) }).reply[0].reason, 'far');
  t += 10_000;
  assert.equal(room.act(id, 'bow', { to: monkId(3) }).reply[0].reason, 'pair');
  assert.equal(room.act(id, 'bow', { to: monkId(4) }).events[0].to, 'monk4');
  assert.equal(room.people.size, 2);
});

test('做事（第三步）：外侧 4 位出去，两位扫地、两位送东西，左右各一位；中间 4 位一直坐着；没有讲堂的小寺院少送东西的；院落 0–12 座都一样', () => {
  for (let courts = 0; courts <= 12; courts++) {
    const w = buildWorld({ courts }), spots = new Map(), jobs = new Map();
    for (let t = T0; t < T0 + MONKS.cycleMs; t += 500) {
      const a = monksAt(w, t);
      if (a.some((m) => m.job)) assert.ok(a.slice(0, 4).every((m) => m.st === 'sit'), '有人做事时，中间 4 位坐着');
      a.forEach((m, i) => {
        assert.equal(m.job !== null && m.st === 'sit', false);
        if (m.job) { assert.ok(Math.sign(m.x) === Math.sign(monkCushions(w)[i].x), '各走各的一边'); jobs.set(i, m.job); }
        if (m.st !== 'sweep' && m.st !== 'errand') return;
        assert.equal(m.job, m.st === 'sweep' ? 'sweep' : 'carry');
        if (m.st === 'errand') {
          const { door } = w.regions[m.x < 0 ? 'lecture1' : 'lecture2'];
          assert.ok(Math.abs(m.z - door.z) >= door.w / 2 + 0.4, `courts ${courts}：挡在讲堂门口`);
          if (m.free) assert.ok(turn(m.yaw, Math.atan2(door.x - m.x, door.z - m.z)) < 0.2, '面向门');
        }
        const k = `${i} ${m.x.toFixed(2)},${m.z.toFixed(2)}`; spots.set(k, (spots.get(k) || 0) + 0.5);
      });
    }
    const want = [[4, 'sweep'], [5, 'sweep'], ...(w.regions.lecture2 ? [[6, 'carry']] : []), ...(w.regions.lecture1 ? [[7, 'carry']] : [])];
    assert.deepEqual([...jobs].sort((a, b) => a[0] - b[0]), want, `courts ${courts}`);
    const count = (i) => [...spots].filter(([k]) => k.startsWith(i + ' '));
    for (const [i, job] of want) {
      assert.equal(count(i).length, job === 'sweep' ? 3 : 1);
      for (const [, s] of count(i)) assert.ok(Math.abs(s - (job === 'sweep' ? MONKS.sweepMs : MONKS.errandMs) / 1000) <= 1);
    }
  }
});

test('做事的僧人：停着扫地、停在讲堂门口时会回礼，回完才转身、才走；走路时如实回绝', () => {
  for (const i of [4, 5, 6, 7]) {
    const free = times((a) => a[i].job && a[i].free), last = free.filter((t) => !monksAt(WORLD, t + 100)[i].free);
    assert.equal(last.length, i < 6 ? 3 : 1);
    for (const t of last) { const m = monksAt(WORLD, t)[i], e = monksAt(WORLD, t + MONKS.bowBackMs + MONKS.bowMs - 1)[i]; assert.deepEqual([e.x, e.z, e.yaw, e.st], [m.x, m.z, m.yaw, m.st]); }
    for (const [t, ok] of [[free[0], true], [times((a) => a[i].job && a[i].st === 'walk')[50], false]]) {
      const room = new Room({ now: () => t }), id = room.join('monkbowexxxxxxxxxxxxxxxx').person.id, m = monksAt(WORLD, t)[i];
      put(room, id, { x: m.x + 1, z: m.z });
      const r = room.act(id, 'bow', { to: monkId(i) });
      if (ok) assert.equal(r.events[0]?.to, monkId(i)); else assert.deepEqual(r, { events: [], reply: [{ t: 'no', a: 'bow', reason: 'monk' }] });
    }
  }
});

test('一轮里至少有三成的时间，找得到会回礼的僧人（窗口1 Fable，#641）', () => {
  const k = times((a) => a.some((m) => m.free)).length / (MONKS.cycleMs / 100);
  assert.ok(k >= 0.3, `只有 ${(k * 100).toFixed(1)}%`);
});

test('打坐、经行、起身、准备坐下的时候不回应（no:monk），哪怕就站在旁边；不认得的编号、竹林精舍、别的有对象的动作都是 target', () => {
  for (const st of ['sit', 'walk', 'rise', 'settle']) {
    const t = times((a) => a[0].st === st)[0], room = new Room({ now: () => t }), id = room.join('monkbowcxxxxxxxxxxxxxxxx').person.id, m = monksAt(WORLD, t)[0];
    put(room, id, { x: m.x + 1, z: m.z });
    assert.deepEqual(room.act(id, 'bow', { to: 'monk0' }), { events: [], reply: [{ t: 'no', a: 'bow', reason: 'monk' }] }, st);
  }
  const t = times((a) => a[0].free)[0], room = new Room({ now: () => t }), id = room.join('monkbowdxxxxxxxxxxxxxxxx').person.id;
  for (const to of ['monk8', 'monk', 'monk00', 'monk-1']) assert.equal(room.act(id, 'bow', { to }).reply[0].reason, 'target', to);
  assert.deepEqual([monkIndex('monk7'), monkIndex('monk10'), monkIndex(null)], [7, -1, -1]);
});
