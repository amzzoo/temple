import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { Interest } from '../server/interest.js';
import { createAoi } from '../server/aoi.js';
import { NEAR, WORLD } from '../shared/rules.js';

const OPTS = { k: NEAR.k, exit: NEAR.exit, max: NEAR.max, cell: NEAR.cell, core: NEAR.core, stayX: NEAR.stayX, stayM: NEAR.stayM, regions: WORLD.regions, doorM: NEAR.doorM };
const sorted = (s) => [...s].sort();

// 假的 worker：和 server/aoi-worker.js 做一样的事，但什么时候回由测试决定（deliver），可以模拟回得慢、出错、卡住
function fakeWorker(opts) {
  const it = new Interest({ ...structuredClone(opts), reverse: false }), on = {}, queue = []; // 和 aoi-worker.js 一样：副本没有反向索引
  return {
    it, queue, terminated: false,
    on(ev, f) { on[ev] = f; },
    postMessage(msg) {
      const m = structuredClone(msg); // 和真的一样：送过去的是复本
      queue.push(() => { it.replay(m.ops); const s0 = it.stats.skipped; const diffs = m.viewers.length ? it.update(m.viewers, m.now) : []; return structuredClone({ seq: m.seq, diffs, n: m.viewers.length, skipped: it.stats.skipped - s0, ms: 0 }); });
    },
    deliver(n = Infinity) { while (n-- > 0 && queue.length && !this.terminated) on.message(queue.shift()()); },
    emit(ev, x) { on[ev]?.(x); },
    terminate() { this.terminated = true; },
  };
}

// 模拟寺里的人：走动、进来（hello）、离开、断线、鞠躬，每 100 毫秒重算一批。main.js 怎么用 Interest，这里就怎么用
function sim(seed, run) {
  let s = seed; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const hall = WORLD.zones.hall;
  const spot = () => (R() < 0.5 ? { x: hall.x0 + R() * (hall.x1 - hall.x0), z: hall.z0 + R() * (hall.z1 - hall.z0) } : { x: -35 + R() * 70, z: -40 + R() * 120 });
  const pos = new Map(), viewers = new Set(), slot = new Map(); let n = 0;
  return {
    pos, viewers, R,
    step(t, sides) { // sides：[{ it, refresh(vs, now) }]，每一边做一样的事
      const now = t * 100, ids = [...pos.keys()];
      for (const id of ids) if (R() < 0.15) { const p = pos.get(id); pos.set(id, { x: p.x + (R() - 0.5) * 4, z: p.z + (R() - 0.5) * 4 }); }
      for (let h = 0; h < (t < 5 ? 40 : 2); h++) { // 有人进来：先放进索引，名单直接在主线程算（hello）
        const id = 'p' + n++, at = spot(); pos.set(id, at); viewers.add(id); slot.set(id, n % 5);
        for (const x of sides) { x.it.place(id, at, true); x.it.update([id], now); }
      }
      if (t % 4 === 1 && ids.length) { const id = ids[Math.floor(R() * ids.length)]; if (pos.has(id)) { pos.delete(id); viewers.delete(id); for (const x of sides) x.it.forget(id); } } // 离开
      if (t % 5 === 2 && ids.length) { const id = ids[Math.floor(R() * ids.length)]; if (viewers.has(id)) { viewers.delete(id); for (const x of sides) x.it.stopViewing(id); } } // 断线，人还在
      if (t % 6 === 3) for (let i = 0; i < 30; i++) { const a = ids[Math.floor(R() * ids.length)], b = ids[Math.floor(R() * ids.length)]; if (pos.has(a) && viewers.has(b)) for (const x of sides) x.it.force(b, a, now + 800); } // 鞠躬
      const vs = [...viewers].filter((v) => slot.get(v) === t % 5);
      for (const x of sides) { x.it.index(new Map(pos)); x.refresh(vs, now); }
      run?.(t);
    },
  };
}
// 副本没有反向索引（reverse: false）：照它的名单反过来算，谁看得到 id
const revOf = (it, id) => [...it.sets].filter(([, x]) => x.has(id)).map(([v]) => v);
// 每一轮每个人看得到的每一个都查，一项测试上百万次：先判断，错了才组说明文字（事先组好占了大半时间）
const honest = (it, pos) => { for (const [v, set] of it.sets) for (const id of set) { if (!pos.has(id)) assert.fail(`${v} 的名单里有已经离开的 ${id}`); if (!it.audience(id).has(v)) assert.fail('反向索引一致'); } };

test('worker 马上回：每一轮的名单和只在主线程算完全一样', () => {
  const main = new Interest(OPTS), ref = new Interest(OPTS); let w;
  const aoi = createAoi({ interest: main, spawn: () => (w = fakeWorker(OPTS)), onDiffs: () => {} });
  aoi.start(); assert.ok(aoi.usingWorker);
  const S = sim(11);
  for (let t = 0; t < 40; t++) {
    S.step(t, [{ it: main, refresh: (vs, now) => { aoi.refresh(vs, now); w.deliver(); } }, { it: ref, refresh: (vs, now) => ref.update(vs, now) }]);
    for (const v of S.viewers) assert.deepEqual(sorted(main.visible(v)), sorted(ref.visible(v)), `第 ${t} 次、${v}`);
    honest(main, S.pos);
  }
  assert.ok(aoi.usingWorker && aoi.stats.sent >= 40);
});

test('worker 回得慢（晚 0–3 批才回）：主线程的名单只有真实的人；都送完以后两边的名单一模一样', () => {
  const main = new Interest(OPTS); let w;
  const aoi = createAoi({ interest: main, spawn: () => (w = fakeWorker(OPTS)), alive: (v) => S.viewers.has(v), onDiffs: (diffs) => { for (const d of diffs) for (const id of d.enter) assert.ok(S.pos.has(id), `送出 join 的 ${id} 要还在寺里`); } });
  aoi.start();
  const S = sim(29);
  for (let t = 0; t < 80; t++) {
    S.step(t, [{ it: main, refresh: (vs, now) => aoi.refresh(vs, now) }]);
    if (S.R() < 0.4) w.deliver(1 + Math.floor(S.R() * 2));
    honest(main, S.pos);
  }
  w.deliver(); aoi.refresh([], 99_000); w.deliver(); // 送完剩下的操作
  assert.equal(main.ops.length, 0);
  for (const v of new Set([...main.sets.keys(), ...w.it.sets.keys()])) assert.deepEqual(sorted(main.visible(v)), sorted(w.it.visible(v)), `${v} 两边要一样`);
  for (const id of new Set([...main.watchers.keys(), ...[...w.it.sets.values()].flatMap((x) => [...x])])) assert.deepEqual(sorted(main.audience(id)), sorted(revOf(w.it, id))); // 主线程的反向索引 = 副本名单反过来
  assert.ok(aoi.stats.dropped > 0, `有结果因为观看者断线、离开、重新 hello 而不用（${aoi.stats.dropped}）`);
});

test('结果还在路上时有人向你鞠躬（续 pin）：副本要把你移掉的这个人，主线程不移除、副本加回来；pin 期间一直看得到（#129 Codex P2）', () => {
  const main = new Interest(OPTS); let w;
  const aoi = createAoi({ interest: main, spawn: () => (w = fakeWorker(OPTS)), onDiffs: () => {} });
  aoi.start();
  const pos = new Map([['v', { x: 0, z: 0 }], ['a', { x: 1, z: 0 }]]);
  for (let i = 0; i < 70; i++) pos.set('n' + i, { x: 2 + (i % 10) * 0.3, z: 1 + Math.floor(i / 10) * 0.3 }); // v 身边挤满人
  main.index(new Map(pos)); main.place('v', pos.get('v')); main.update(['v'], 0);
  aoi.refresh(['v'], 0); w.deliver();
  assert.ok(main.visible('v').has('a') && w.it.visible('v').has('a'));
  pos.set('a', { x: 60, z: 0 }); // a 走远：这一批副本会把他移出 v 的名单
  main.index(new Map(pos)); aoi.refresh(['v'], 100);
  main.force('v', 'a', 5000); // 结果回来之前，a 向 v 鞠躬：主线程还看得到他，只续 pin
  w.deliver();
  assert.ok(main.visible('v').has('a'), '主线程：刚向你鞠躬的人不移除');
  for (let t = 2; t < 10; t++) { main.index(new Map(pos)); aoi.refresh(['v'], t * 100); w.deliver(); } // 位置都不动：增量可能跳过
  assert.ok(main.visible('v').has('a') && w.it.visible('v').has('a'), 'pin 期间两边都看得到');
  assert.deepEqual(sorted(main.visible('v')), sorted(w.it.visible('v')));
  main.index(new Map(pos)); aoi.refresh(['v'], 6000); w.deliver(); // pin 到期：照距离
  assert.ok(!main.visible('v').has('a') && !w.it.visible('v').has('a'));
});

test('结果在路上时鞠躬把名单加满：回来的 enter 不让名单超过 max，副本跟着主线程的名单（#129 窗口 1）', () => {
  const opts = { k: 3, exit: 3, max: 4, cell: 2, core: 1, stayX: 0, stayM: 0 };
  const main = new Interest(opts); let w;
  const aoi = createAoi({ interest: main, spawn: () => (w = fakeWorker(opts)), onDiffs: () => {} });
  aoi.start();
  const pos = new Map([['v', { x: 0, z: 0 }], ['n0', { x: 1, z: 0 }], ['n1', { x: 2, z: 0 }]]);
  main.index(new Map(pos)); main.place('v', pos.get('v')); main.update(['v'], 0);
  aoi.refresh(['v'], 0); w.deliver();
  assert.deepEqual(sorted(main.visible('v')), ['n0', 'n1']);
  pos.set('n3', { x: 0.5, z: 0 }); pos.set('b1', { x: 40, z: 0 }); pos.set('b2', { x: 50, z: 0 }); // 新来一个很近的人（这一批副本会让他进 v 的名单）和两个远处的人
  main.index(new Map(pos)); aoi.refresh(['v'], 100);
  main.force('v', 'b1', 5000); main.force('v', 'b2', 5000); // 结果回来之前两个人向 v 鞠躬：名单 2 + 2 = max
  assert.equal(main.visible('v').size, 4);
  w.deliver();
  assert.ok(main.visible('v').size <= opts.max, `名单 ${main.visible('v').size} 人，不超过 max`);
  assert.ok(main.visible('v').has('b1') && main.visible('v').has('b2'), '鞠躬的人照样看得到');
  for (let t = 2; t < 6; t++) { main.index(new Map(pos)); aoi.refresh(['v'], t * 100); w.deliver(); assert.ok(main.visible('v').size <= opts.max); }
  assert.deepEqual(sorted(main.visible('v')), sorted(w.it.visible('v')), '两边一样');
  for (const id of new Set([...main.watchers.keys(), ...[...w.it.sets.values()].flatMap((x) => [...x])])) assert.deepEqual(sorted(main.audience(id)), sorted(revOf(w.it, id))); // 主线程的反向索引 = 副本名单反过来
});

test('worker 出错：停掉它，改在主线程算，排着的那批也照算；名单只有真实的人', () => {
  const main = new Interest(OPTS); let w, failed = null, got = 0;
  const aoi = createAoi({ interest: main, spawn: () => (w = fakeWorker(OPTS)), alive: (v) => S.viewers.has(v), onDiffs: (d) => { got += d.length; }, onFail: (e) => { failed = e.message; } });
  aoi.start();
  const S = sim(5);
  for (let t = 0; t < 10; t++) { S.step(t, [{ it: main, refresh: (vs, now) => aoi.refresh(vs, now) }]); if (t % 3 === 0) w.deliver(1); }
  w.emit('error', new Error('炸了'));
  assert.equal(failed, '炸了'); assert.ok(w.terminated); assert.equal(aoi.usingWorker, false); assert.equal(main.ops, null);
  for (let t = 10; t < 20; t++) { const g0 = got; S.step(t, [{ it: main, refresh: (vs, now) => aoi.refresh(vs, now) }]); assert.ok(got >= g0); honest(main, S.pos); }
  const all = [...S.viewers]; aoi.refresh(all, 30_000); let again = null;
  const aoi2 = createAoi({ interest: main, onDiffs: (d) => { again = d; } }); aoi2.refresh(all, 30_000);
  assert.deepEqual(again, [], '主线程算到稳定：再算一次没有变化');
  // 退出也一样
  const m2 = new Interest(OPTS); let w2, f2 = null; const a2 = createAoi({ interest: m2, spawn: () => (w2 = fakeWorker(OPTS)), onDiffs: () => {}, onFail: (e) => { f2 = e.message; } });
  a2.start(); w2.emit('exit', 1); assert.match(f2, /退出/); assert.equal(a2.usingWorker, false);
});

test('worker 卡住（timeoutMs 内没回）：停掉它，这一批改在主线程算；spawn 失败就一开始在主线程算', () => {
  let clock = 0, w, failed = null, local = 0;
  const main = new Interest(OPTS);
  const aoi = createAoi({ interest: main, spawn: () => (w = fakeWorker(OPTS)), timeoutMs: 2000, clock: () => clock, soon: (f) => f(), later: () => 0, onDiffs: (d, info) => { if (info.workerMs === undefined) local++; }, onFail: (e) => { failed = e.message; } });
  aoi.start();
  main.index(new Map([['a', { x: 0, z: 0 }], ['b', { x: 1, z: 0 }]])); main.place('a', { x: 0, z: 0 }); main.update(['a']);
  aoi.refresh(['a'], 0); clock = 1500; aoi.refresh(['a'], 1500);
  assert.equal(failed, null, '还没超时：排着等');
  clock = 2600; aoi.refresh(['a'], 2600);
  assert.match(failed, /没有回/); assert.ok(w.terminated); assert.equal(aoi.usingWorker, false);
  assert.ok(local >= 1, '超时的那一批（和排着的）在主线程算');
  w.deliver(); // 停掉以后才回来的结果：不用
  const m3 = new Interest(OPTS); let f3 = null;
  const a3 = createAoi({ interest: m3, spawn: () => { throw new Error('没有 worker'); }, onDiffs: () => {}, onFail: (e) => { f3 = e.message; } });
  a3.start(); assert.equal(f3, '没有 worker'); assert.equal(a3.usingWorker, false); assert.equal(m3.ops, null);
});

test('#72 第十六次：主线程自己卡住、worker 的结果已经到了只是还没处理：不算超时', () => {
  let clock = 0, w, failed = null;
  const main = new Interest(OPTS);
  const aoi = createAoi({ interest: main, spawn: () => (w = fakeWorker(OPTS)), timeoutMs: 2000, clock: () => clock, soon: (f) => { w.deliver(); f(); }, onDiffs: () => {}, onFail: (e) => { failed = e.message; } });
  aoi.start();
  main.index(new Map([['a', { x: 0, z: 0 }], ['b', { x: 1, z: 0 }]])); main.place('a', { x: 0, z: 0 }); main.update(['a']);
  aoi.refresh(['a'], 0);
  clock = 2600; aoi.refresh(['a'], 2600); // 主线程卡了 2.6 秒：计时器先跑，结果排在后面（soon 里先处理完）
  assert.equal(failed, null, '结果到了：不是超时');
  assert.ok(aoi.usingWorker);
  aoi.stop();
});

test('#72 第十六次：worker 超时以后过一阵（退避）重开新的，位置和名单整份送过去，之后的名单和主线程一样；连续顺利退避回到最短；stop 以后不重开', () => {
  let clock = 0, w, timers = [], restarted = 0;
  const main = new Interest(OPTS), ref = new Interest(OPTS);
  const aoi = createAoi({ interest: main, spawn: () => (w = fakeWorker(OPTS)), timeoutMs: 2000, clock: () => clock, soon: (f) => f(), later: (f, ms) => { timers.push({ f, ms }); return timers.length; },
    restartMs: 5000, maxRestartMs: 20_000, okToReset: 3, onDiffs: () => {}, onRestart: () => { restarted++; main.resyncOps(); } });
  aoi.start();
  const S = sim(23), step = (t, deliver = true) => { S.step(t, [{ it: main, refresh: (vs, now) => aoi.refresh(vs, now) }, { it: ref, refresh: (vs, now) => ref.update(vs, now) }]); if (deliver) w.deliver(); };
  for (let t = 0; t < 5; t++) step(t);
  const stuck = w; clock = 10_000; step(5, false); clock = 13_000; step(6, false); // worker 卡住
  assert.equal(aoi.usingWorker, false); assert.ok(stuck.terminated); assert.equal(aoi.stats.fallbacks, 1);
  assert.equal(timers.length, 1); assert.equal(timers[0].ms, 5000, '第一次退避 5 秒');
  for (let t = 7; t < 10; t++) step(t, false); // 先在主线程算
  timers.shift().f(); // 时间到：重开
  assert.ok(aoi.usingWorker); assert.equal(restarted, 1); assert.equal(aoi.stats.restarts, 1); assert.notEqual(w, stuck);
  for (let t = 10; t < 30; t++) {
    step(t);
    // 卡住那段主线程少算了几批，名单有粘性，所以不和"一直只在主线程算"的比；比的是新的副本和主线程一模一样、名单只有真实的人
    for (const v of S.viewers) assert.deepEqual(sorted(main.visible(v)), sorted(w.it.visible(v)), `重开以后第 ${t} 次、${v}：新的副本和主线程一样`);
    honest(main, S.pos);
  }
  // 再卡一次：连续顺利过（okToReset 3），退避回到 5 秒；没有顺利就加倍
  clock = 50_000; step(30, false); clock = 53_000; step(31, false);
  assert.equal(timers.length, 1); assert.equal(timers[0].ms, 5000, '连续顺利过：退避回到最短');
  timers.shift().f(); clock = 60_000; step(32, false); clock = 63_000; step(33, false);
  assert.equal(timers[0].ms, 10_000, '刚重开又卡住：退避加倍');
  aoi.stop(); timers.shift().f();
  assert.equal(aoi.usingWorker, false, 'stop 以后时间到了也不重开');
  aoi.resume(); assert.ok(aoi.usingWorker, 'resume（后台改兴趣范围）照样开');
  aoi.stop();
});

test('#173 ChatGPT：重开时 worker 开不起来（spawn 出错）也照样退避再试；下一次开成了，副本整份送过去、和主线程一样', () => {
  let clock = 0, w = null, timers = [], restarted = 0, calls = 0, failures = [];
  const main = new Interest(OPTS);
  const spawn = () => { calls++; if (calls === 2 || calls === 3) throw new Error(`开不起来 ${calls}`); return (w = fakeWorker(OPTS)); };
  const aoi = createAoi({ interest: main, spawn, timeoutMs: 2000, clock: () => clock, soon: (f) => f(), later: (f, ms) => { timers.push({ f, ms }); return timers.length; },
    restartMs: 5000, maxRestartMs: 20_000, onDiffs: () => {}, onFail: (e) => failures.push(e.message), onRestart: () => { restarted++; main.resyncOps(); } });
  aoi.start();
  const S = sim(29), step = (t, deliver = true) => { S.step(t, [{ it: main, refresh: (vs, now) => aoi.refresh(vs, now) }]); if (deliver && aoi.usingWorker) w.deliver(); };
  for (let t = 0; t < 4; t++) step(t);
  clock = 10_000; step(4, false); clock = 13_000; step(5, false); // 卡住、回退
  assert.equal(aoi.usingWorker, false); assert.equal(timers.length, 1);
  timers.shift().f(); // 第一次重开：spawn 出错
  assert.equal(aoi.usingWorker, false); assert.match(failures.at(-1), /开不起来 2/);
  assert.equal(timers.length, 1, '开不起来也再排一次'); assert.equal(timers[0].ms, 10_000, '退避加倍');
  step(6); step(7); // 这段时间主线程自己算
  timers.shift().f(); // 第二次：又出错
  assert.equal(timers.length, 1); assert.equal(timers[0].ms, 20_000, '加倍到上限');
  timers.shift().f(); // 第三次：开成了
  assert.ok(aoi.usingWorker); assert.equal(restarted, 1); assert.equal(aoi.stats.restarts, 1); assert.equal(timers.length, 0);
  for (let t = 8; t < 20; t++) { step(t); for (const v of S.viewers) assert.deepEqual(sorted(main.visible(v)), sorted(w.it.visible(v)), `开成以后第 ${t} 次、${v}`); honest(main, S.pos); }
  // stop 以后：开不起来也不再排
  aoi.stop(); calls = 1; aoi.resume(); // resume 时 spawn 出错（calls 变成 2）
  assert.equal(aoi.usingWorker, false); assert.equal(timers.length, 1, 'resume 开不起来照样退避再试');
  aoi.stop(); assert.equal(timers.length, 1); timers.shift().f(); assert.equal(aoi.usingWorker, false, 'stop 以后时间到了也不开');
});

test('#173 维护者采纳：第一次开 worker 就出错，也退避再试；开成以后整份送过去、照常算；没开成时不假报 worker 模式', () => {
  let clock = 0, w = null, timers = [], restarted = 0, calls = 0;
  const main = new Interest(OPTS);
  const spawn = () => { calls++; if (calls === 1) throw new Error('第一次开不起来'); return (w = fakeWorker(OPTS)); };
  const aoi = createAoi({ interest: main, spawn, timeoutMs: 2000, clock: () => clock, soon: (f) => f(), later: (f, ms) => { timers.push({ f, ms }); return timers.length; },
    restartMs: 5000, onDiffs: () => {}, onRestart: () => { restarted++; main.resyncOps(); } });
  aoi.start();
  assert.equal(aoi.usingWorker, false, '没开成：不假报 worker 模式'); assert.equal(timers.length, 1); assert.equal(timers[0].ms, 5000);
  const S = sim(31), step = (t) => { S.step(t, [{ it: main, refresh: (vs, now) => aoi.refresh(vs, now) }]); if (aoi.usingWorker) w.deliver(); };
  for (let t = 0; t < 6; t++) { step(t); honest(main, S.pos); } // 先在主线程算
  timers.shift().f(); // 再试：开成了
  assert.ok(aoi.usingWorker); assert.equal(restarted, 1, '开成以后整份送过去（resync）');
  for (let t = 6; t < 20; t++) { step(t); for (const v of S.viewers) assert.deepEqual(sorted(main.visible(v)), sorted(w.it.visible(v)), `第 ${t} 次、${v}`); honest(main, S.pos); }
  aoi.stop(); assert.equal(timers.length, 0, 'stop 以后不排');
});

test('#72 第十六次：worker 慢的时候，等着送的观看者一次最多送 maxBatch 人，其余留到下一批', () => {
  const main = new Interest(OPTS); let w; const sent = [];
  const aoi = createAoi({ interest: main, spawn: () => { w = fakeWorker(OPTS); const pm = w.postMessage.bind(w); w.postMessage = (m) => { sent.push(m.viewers.length); pm(m); }; return w; }, maxBatch: () => 2, onDiffs: () => {} });
  aoi.start();
  const pos = new Map(['a', 'b', 'c', 'd', 'e'].map((id, i) => [id, { x: i, z: 0 }]));
  main.index(new Map(pos)); for (const [id, q] of pos) main.place(id, q);
  aoi.refresh(['a'], 0);                    // 1 人：送出
  aoi.refresh(['b', 'c', 'd', 'e'], 100);   // 还在路上：排着
  w.deliver(1); w.deliver(1); w.deliver(1);
  assert.deepEqual(sent, [1, 2, 2], '排着的 4 人分两批送，每批最多 2 人');
  aoi.stop();
});

test('真的 worker（server/aoi-worker.js）：每一轮的名单和只在主线程算完全一样', async () => {
  const main = new Interest(OPTS), ref = new Interest(OPTS); let resolve = null;
  const aoi = createAoi({ interest: main, spawn: () => new Worker(new URL('../server/aoi-worker.js', import.meta.url), { workerData: OPTS }), onDiffs: () => resolve?.() });
  aoi.start();
  try {
    const S = sim(17);
    for (let t = 0; t < 25; t++) {
      let wait = null;
      S.step(t, [{ it: main, refresh: (vs, now) => { wait = new Promise((r) => { resolve = r; }); aoi.refresh(vs, now); } }, { it: ref, refresh: (vs, now) => ref.update(vs, now) }]);
      await wait; resolve = null;
      assert.ok(aoi.usingWorker, `第 ${t} 次还在用 worker（${aoi.stats.fallback}）`);
      for (const v of S.viewers) assert.deepEqual(sorted(main.visible(v)), sorted(ref.visible(v)), `第 ${t} 次、${v}`);
    }
  } finally { aoi.stop(); }
});

// ---------- 名单外两层（#137）也在 worker 上算 ----------
const OPTS3 = { ...OPTS, far: 120, farMs: 300, dist: [[30, 0.5], [60, 0.2]], distRest: 0.05, distMs: 700, distMax: 60 };
const layersOf = (it, v) => [0, 1, 2].map((l) => sorted(it.layers[l].get(v) || []));
const honest3 = (it, pos) => {
  for (const l of [0, 1, 2]) {
    const seen = new Map(), who = (id) => { let s = seen.get(id); if (!s) seen.set(id, s = it.audienceOf(l, id)); return s; }; // 查的时候名单不变：同一个人的 audienceOf 问一次就够（远处两层每问一次扫过所有观看者）
    for (const [v, set] of it.layers[l]) for (const id of set) { if (!pos.has(id)) assert.fail(`${v} 第 ${l} 层有已经离开的 ${id}`); if (!who(id).has(v)) assert.fail('反向索引一致'); }
  }
};

test('名单外两层：worker 马上回时，三层每一轮都和只在主线程算完全一样（#137）', () => {
  const main = new Interest(OPTS3), ref = new Interest(OPTS3); let w;
  const aoi = createAoi({ interest: main, spawn: () => (w = fakeWorker(OPTS3)), onDiffs: () => {} });
  aoi.start();
  const S = sim(13);
  for (let t = 0; t < 30; t++) {
    S.step(t, [{ it: main, refresh: (vs, now) => { aoi.refresh(vs, now); w.deliver(); } }, { it: ref, refresh: (vs, now) => ref.update(vs, now) }]);
    for (const v of S.viewers) assert.deepEqual(layersOf(main, v), layersOf(ref, v), `第 ${t} 次、${v}`);
    honest3(main, S.pos);
  }
  assert.ok([...S.viewers].some((v) => main.layers[1].get(v)?.size) && [...S.viewers].some((v) => main.layers[2].get(v)?.size), '远处、更远确实有人（这项测试真的测到名单外两层）');
});

test('名单外两层：worker 回得慢时三层都只有真实的人；都送完以后三层一模一样（#137）', () => {
  const main = new Interest(OPTS3); let w;
  const aoi = createAoi({ interest: main, spawn: () => (w = fakeWorker(OPTS3)), alive: (v) => S.viewers.has(v), onDiffs: (diffs) => { for (const d of diffs) for (const id of d.enter) assert.ok(S.pos.has(id)); } });
  aoi.start();
  const S = sim(37);
  for (let t = 0; t < 60; t++) {
    S.step(t, [{ it: main, refresh: (vs, now) => aoi.refresh(vs, now) }]);
    if (S.R() < 0.4) w.deliver(1 + Math.floor(S.R() * 2));
    honest3(main, S.pos);
  }
  w.deliver(); aoi.refresh([], 99_000); w.deliver();
  for (const l of [0, 1, 2]) for (const v of new Set([...main.layers[l].keys(), ...w.it.layers[l].keys()])) assert.deepEqual(sorted(main.layers[l].get(v) || []), sorted(w.it.layers[l].get(v) || []), `第 ${l} 层、${v}`);
});

test('名单外两层：真的 worker，三层每一轮都和只在主线程算一样（#137）', async () => {
  const main = new Interest(OPTS3), ref = new Interest(OPTS3); let resolve = null;
  const aoi = createAoi({ interest: main, spawn: () => new Worker(new URL('../server/aoi-worker.js', import.meta.url), { workerData: OPTS3 }), onDiffs: () => resolve?.() });
  aoi.start();
  try {
    const S = sim(19);
    for (let t = 0; t < 15; t++) {
      let wait = null;
      S.step(t, [{ it: main, refresh: (vs, now) => { wait = new Promise((r) => { resolve = r; }); aoi.refresh(vs, now); } }, { it: ref, refresh: (vs, now) => ref.update(vs, now) }]);
      await wait; resolve = null;
      assert.ok(aoi.usingWorker, aoi.stats.fallback);
      for (const v of S.viewers) assert.deepEqual(layersOf(main, v), layersOf(ref, v), `第 ${t} 次、${v}`);
    }
  } finally { aoi.stop(); }
});

test('停掉 worker 马上开新的（#139 后台改参数）：旧的稍后才退出，它的 exit 不能把新的也停掉（#155 Codex P1）', async () => {
  const it = new Interest(OPTS);
  const spawned = [];
  const aoi = createAoi({ interest: it, onDiffs: () => {}, spawn: () => { const w = new Worker(new URL('../server/aoi-worker.js', import.meta.url), { workerData: OPTS }); spawned.push(w); return w; } });
  aoi.start();
  assert.equal(aoi.usingWorker, true);
  const old = spawned[0], gone = new Promise((r) => old.once('exit', r));
  aoi.stop(); aoi.start();
  assert.equal(spawned.length, 2);
  await gone; await new Promise((r) => setTimeout(r, 50));
  assert.equal(aoi.usingWorker, true, '旧的退出以后还在用新的 worker');
  assert.equal(aoi.stats.fallback, null);
  aoi.stop();
});

test('#151 ChatGPT：worker 要把远处的人升到近处、近处却已经被鞠躬加满：升层不做，他留在原来那层（不发 leave），反查表和副本都一致', () => {
  const opts = { k: 3, exit: 3, max: 4, cell: 2, core: 1, stayX: 0, stayM: 0, far: 6, farMs: 1000, dist: [[100, 1]], distMs: 1000, distMax: 5 };
  for (const [l, out] of [[1, 'l1Out'], [2, 'l2Out']]) {
    const main = new Interest(structuredClone(opts)); main.ops = [];
    const none = () => false;
    main.applyDiff({ v: 'v', nIn: ['n1', 'n2'], nOut: [], ...(l === 1 ? { l1In: ['A'] } : { l2In: ['A'] }) }, none, none); // 近处 2 人，A 在第 l 层
    assert.equal(main.layerOf('v', 'A'), l);
    main.force('v', 'b1', 5000); main.force('v', 'b2', 5000); // 结果在路上时两个人向 v 鞠躬：近处 4 人 = max
    assert.equal(main.visible('v').size, opts.max);
    main.ops = [];
    const r = main.applyDiff({ v: 'v', nIn: ['A'], nOut: [], [out]: ['A'] }, none, none); // worker 要把 A 从第 l 层升到近处
    assert.deepEqual([r.enter, r.exit, r.tier], [[], [], []], `第 ${l} 层：A 没有变化，不发 join / leave / tier`);
    assert.equal(main.layerOf('v', 'A'), l, `第 ${l} 层：A 留在原来那层`);
    assert.ok(main.audienceOf(l, 'A').has('v'), `第 ${l} 层：反查表里 v 还看得到 A`);
    assert.equal(main.visible('v').size, opts.max, '近处不超过 max');
    const r2 = main.ops.find((o) => o[0] === 'r' && o[1] === 'v'); // 少搬的人副本也照主线程的三层（_logR）：['r', v, 近处, pins, 第 1 层, 第 2 层, …]
    assert.ok(r2, '有同步给副本的整份名单');
    assert.deepEqual(r2[l + 3], ['A'], `副本的第 ${l} 层也有 A`);
    const rep = new Interest(structuredClone(opts)); rep.replay([r2]);
    assert.equal(rep.layerOf('v', 'A'), l, '副本照做以后 A 也在第 l 层');
  }
});

test('#154 ChatGPT：worker 模式下主线程的 pin 到期也清掉（不只名单移除）；结果在路上时续的 pin 不清', () => {
  const main = new Interest(OPTS); let w;
  const aoi = createAoi({ interest: main, spawn: () => (w = fakeWorker(OPTS)), onDiffs: () => {} });
  aoi.start();
  const pos = new Map([['v', { x: 0, z: 0 }], ['a', { x: 60, z: 0 }], ['b', { x: 61, z: 0 }], ['c', { x: 62, z: 0 }]]);
  main.index(new Map(pos)); main.place('v', pos.get('v')); main.update(['v'], 0);
  aoi.refresh(['v'], 0); w.deliver();
  main.force('v', 'a', 500); main.force('v', 'b', 500); // 两个人向 v 鞠躬，pin 到 500
  for (let t = 1; t < 4; t++) { main.index(new Map(pos)); aoi.refresh(['v'], t * 100); w.deliver(); }
  assert.deepEqual(sorted(main.pins.get('v').keys()), ['a', 'b'], 'pin 期间主线程留着');
  main.index(new Map(pos)); aoi.refresh(['v'], 1000);
  main.force('v', 'b', 5000); // 结果回来之前 b 又鞠躬：续到 5000
  w.deliver();
  assert.deepEqual(sorted(main.pins.get('v')?.keys() || []), ['b'], '到期的 a 清掉；结果在路上时续的 b 留着');
  main.index(new Map(pos)); aoi.refresh(['v'], 1100); w.deliver(); // 续的 pin（f 操作）跟着下一批送到副本
  assert.deepEqual([sorted(main.pins.get('v')?.keys() || []), sorted(w.it.pins.get('v')?.keys() || [])], [['b'], ['b']], '主线程和副本都只留着 b');
  main.index(new Map(pos)); aoi.refresh(['v'], 6000); w.deliver();
  assert.ok(!main.pins.has('v'), '都到期了：空的 Map 也不留');
});
