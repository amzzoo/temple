import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Interest } from '../server/interest.js';
import { NEAR } from '../shared/rules.js';

let seed = 3;
const R = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const crowd = (n, w = 28, h = 30) => { const m = new Map(); for (let i = 0; i < n; i++) m.set('p' + i, { x: -w / 2 + R() * w, z: -9 + R() * h }); return m; };
const brute = (pos, v, n) => [...pos].filter(([id]) => id !== v).map(([id, p]) => ({ id, d: Math.hypot(p.x - pos.get(v).x, p.z - pos.get(v).z) })).sort((a, b) => a.d - b.d).slice(0, n).map((c) => c.id);

test('兴趣范围：每人看到的正好是离自己最近的 k 人（和逐一比较的结果一样）', () => {
  const pos = crowd(500);
  const it = new Interest({ k: NEAR.k, exit: NEAR.exit, cell: NEAR.cell });
  it.index(pos);
  const viewers = [...pos.keys()];
  it.update(viewers);
  for (const v of viewers.slice(0, 80)) {
    const got = it.visible(v);
    assert.equal(got.size, NEAR.k);
    assert.deepEqual([...got].sort(), brute(pos, v, NEAR.k).sort(), v);
    assert.ok(!got.has(v), '名单里不含自己');
  }
  // 反向索引一致：A 看得到 B ⇔ B 的观看者里有 A
  for (const v of viewers) for (const id of it.visible(v)) assert.ok(it.audience(id).has(v));
});

test('nearest：任何 n 都和逐一比较一样，由近到远；人不够就全部', () => {
  const pos = crowd(300);
  const it = new Interest({ k: 60, exit: 70, cell: 2 });
  it.index(pos);
  for (const n of [1, 5, 12, 60, 70, 299, 400]) {
    for (const v of ['p0', 'p17', 'p150']) {
      const got = it.nearest(v, n);
      assert.deepEqual(got.map((c) => c.id), brute(pos, v, n), `n=${n} v=${v}`);
      for (let i = 1; i < got.length; i++) assert.ok(got[i].d >= got[i - 1].d);
    }
  }
  // 挤在一起（同一格好几百人）
  const dense = crowd(800, 4, 4);
  it.index(dense);
  assert.deepEqual(it.nearest('p3', 70).map((c) => c.id), brute(dense, 'p3', 70));
});

test('粘性迟滞：最近 core 人一定在；已经看得到的人走开一点（还没超过 stayX × 第 k 名、或第 k 名 + stayM 米）就留着', () => {
  // 观看者在原点，p1..p20 在 1..20 米；k = 5、exit = 5（只按名次就没有迟滞）、core = 2
  const line = () => { const m = new Map([['me', { x: 0, z: 0 }]]); for (let i = 1; i <= 20; i++) m.set('p' + i, { x: i, z: 0 }); return m; };
  const it = new Interest({ k: 5, exit: 5, max: 10, cell: 2, core: 2, stayX: 2, stayM: 3 });
  const m = line(); it.index(m); it.update(['me']);
  assert.deepEqual([...it.visible('me')].sort(), ['p1', 'p2', 'p3', 'p4', 'p5']);
  // p3 走到 9 米：第 5 名在 6 米，留着的范围是 max(12, 9) = 12 米 → 留着；6 米的 p6 补不进来（已经 5 人）
  m.set('p3', { x: 9, z: 0 }); it.index(m); let d = it.update(['me']);
  assert.ok(it.visible('me').has('p3'), '走开一点还留着');
  assert.equal(d.length, 0, '没有换人');
  // p3 走到 13 米：超过 12 米 → 移除，6 米的 p6 补进来
  m.set('p3', { x: 13, z: 0 }); it.index(m); d = it.update(['me']);
  assert.deepEqual(d[0], { v: 'me', enter: ['p6'], exit: ['p3'] });
  // 最近 core 人一定在：新来一个贴身的人，就算名单已经满了 k 也加进来
  m.set('close', { x: 0.5, z: 0 }); it.index(m); d = it.update(['me']);
  assert.ok(it.visible('me').has('close'));
  assert.ok(it.visible('me').size <= 10);
  // stayX = stayM = 0：和只按名次一样
  const flat = new Interest({ k: 5, exit: 5, max: 10, cell: 2, core: 2, stayX: 0, stayM: 0 });
  const m2 = line(); flat.index(m2); flat.update(['me']);
  m2.set('p3', { x: 9, z: 0 }); flat.index(m2); flat.update(['me']);
  assert.ok(!flat.visible('me').has('p3'));
});

test('粘性迟滞：大家都在走时换人的次数比只按名次少（1,000 人挤在一起，模拟 10 秒）', () => {
  const run = (stayX, stayM) => {
    seed = 11;
    const pos = crowd(1000, 28, 6), it = new Interest({ k: 60, exit: 70, max: 80, cell: 2, stayX, stayM });
    const ids = [...pos.keys()], dest = new Map(ids.map((id) => [id, { x: -14 + R() * 28, z: -9 + R() * 6 }]));
    let churn = 0;
    for (let t = 0; t < 20; t++) {
      for (const id of ids) { const p = pos.get(id), q = dest.get(id), dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz); if (L < 1.2) dest.set(id, { x: -14 + R() * 28, z: -9 + R() * 6 }); else pos.set(id, { x: p.x + dx / L * 1.2, z: p.z + dz / L * 1.2 }); }
      it.index(pos);
      const out = it.update(ids.slice(0, 100), t * 500);
      if (t >= 2) for (const d of out) churn += d.enter.length + d.exit.length;
    }
    return churn;
  };
  const rank = run(0, 0), sticky = run(NEAR.stayX, NEAR.stayM);
  assert.ok(sticky < rank * 0.6, `粘性 ${sticky} 次，只按名次 ${rank} 次`);
});

test('pin 排在粘性保留之前：附近越来越挤，向你鞠躬的人在 pinMs 内也一直看得到（#89 Codex P2）', () => {
  // 观看者在原点；60 人在 1–3 米；鞠躬的人在 3.9 米；之后陆续进来 12、7、1 个更近的人
  const pos = new Map([['me', { x: 0, z: 0 }]]);
  const ring = (prefix, n, r0, r1) => { for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI + r0, r = r0 + ((r1 - r0) * i) / n; pos.set(prefix + i, { x: r * Math.cos(a), z: r * Math.sin(a) }); } };
  ring('p', 60, 1, 3);
  pos.set('bower', { x: 3.9, z: 0 });
  const it = new Interest({ k: NEAR.k, exit: NEAR.exit, max: NEAR.max, cell: NEAR.cell, core: NEAR.core, stayX: NEAR.stayX, stayM: NEAR.stayM });
  it.index(pos); it.update(['me'], 0);
  it.force('me', 'bower', NEAR.pinMs);
  assert.ok(it.sees('me', 'bower'));
  let t = 0;
  for (const [prefix, n, r0, r1] of [['a', 12, 0.5, 0.9], ['b', 7, 0.3, 0.45], ['c', 1, 0.2, 0.25]]) {
    ring(prefix, n, r0, r1); t += 600;
    it.index(pos); it.update(['me'], t);
    assert.ok(it.sees('me', 'bower'), `进来 ${prefix} 之后（${t} ms）还要看得到鞠躬的人`);
    assert.ok(it.visible('me').size <= NEAR.max);
  }
  it.index(pos); it.update(['me'], NEAR.pinMs - 1);
  assert.ok(it.sees('me', 'bower'), '到期前一直在');
  it.update(['me'], NEAR.pinMs + 1);
  assert.ok(it.visible('me').size <= NEAR.max, '到期后照粘性规则，名单不超过 max');
});

test('增量重算：和每次全部重算的结果完全一样；附近没人动就跳过（一半人不动、一半在走，鞠躬 pin 也在）', () => {
  seed = 21;
  // 一半（偶数号）在大殿（z −9 到 −3）不动；一半（奇数号）在远处（z 12 到 21）走动，有时候走进大殿附近
  const pos = new Map(); for (let i = 0; i < 600; i++) pos.set('p' + i, { x: -14 + R() * 28, z: i % 2 ? 12 + R() * 9 : -9 + R() * 6 });
  const ids = [...pos.keys()];
  const full = new Interest({ k: 60, exit: 70, max: 80, cell: 2, incremental: false });
  const inc = new Interest({ k: 60, exit: 70, max: 80, cell: 2 });
  const spot = () => ({ x: -14 + R() * 28, z: R() < 0.1 ? -2 + R() * 4 : 12 + R() * 9 });
  const walkers = ids.filter((_, i) => i % 2 === 1), dest = new Map(walkers.map((id) => [id, spot()]));
  for (let t = 0; t < 30; t++) {
    for (const id of walkers) { const p = pos.get(id), q = dest.get(id), dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz); if (L < 1.2) dest.set(id, spot()); else pos.set(id, { x: p.x + dx / L * 1.2, z: p.z + dz / L * 1.2 }); }
    if (t === 10) { const m = new Map(pos); m.delete('p4'); pos.clear(); for (const [k, v] of m) pos.set(k, v); full.forget('p4'); inc.forget('p4'); } // 有人离开
    if (t === 12) { pos.set('new', { x: 0, z: 0 }); } // 有人进来
    if (t === 15) { full.force('p0', 'p599', 9000); inc.force('p0', 'p599', 9000); } // 鞠躬 pin
    const viewers = [...pos.keys()].filter((_, i) => i % 5 === t % 5); // 分 5 批
    full.index(new Map(pos)); inc.index(new Map(pos));
    full.update(viewers, t * 100); inc.update(viewers, t * 100);
    for (const v of viewers) assert.deepEqual([...inc.visible(v)].sort(), [...full.visible(v)].sort(), `第 ${t} 次、${v}`);
  }
  assert.ok(inc.stats.skipped > 0, '不动的人附近没人动时会跳过');
  // 一个人都不动：第二次全部跳过
  const still = crowd(300), it = new Interest({ k: 60, exit: 70, max: 80, cell: 2 }), vs = [...still.keys()];
  it.index(new Map(still)); it.update(vs);
  it.index(new Map(still)); const before = it.stats.skipped; assert.deepEqual(it.update(vs), []);
  assert.ok(it.stats.skipped - before >= vs.length * 0.95, `跳过 ${it.stats.skipped - before} / ${vs.length}（角落的人范围太大就照算，是保守的做法）`);
});

test('增量重算：再小的移动也算（一步跨过名次的边界、或很多小步累积起来），结果和全部重算一样（#92 Codex）', () => {
  const mk = () => new Interest({ k: 1, exit: 1, max: 1, cell: 2, core: 1, stayX: 0, stayM: 0 });
  // 一步：b 从 1.001 米走到 0.999 米，比 1 米的 a 近了
  const full = mk(); full.incremental = false; const inc = mk();
  const pos = new Map([['me', { x: 0, z: 0 }], ['a', { x: 1, z: 0 }], ['b', { x: 0, z: 1.001 }]]);
  for (const it of [full, inc]) { it.index(new Map(pos)); it.update(['me']); }
  assert.deepEqual([...inc.visible('me')], ['a']);
  pos.set('b', { x: 0, z: 0.999 });
  for (const it of [full, inc]) { it.index(new Map(pos)); it.update(['me']); }
  assert.deepEqual([...full.visible('me')], ['b']);
  assert.deepEqual([...inc.visible('me')], ['b'], '一步不到 5 公厘也要重算');
  // 很多小步：c 每次只走 1 公厘，从 3 米走到 0.5 米
  const full2 = mk(); full2.incremental = false; const inc2 = mk();
  const p2 = new Map([['me', { x: 0, z: 0 }], ['a', { x: 1, z: 0 }], ['c', { x: 0, z: 3 }]]);
  for (let z = 3; z > 0.5; z -= 0.001) {
    p2.set('c', { x: 0, z });
    for (const it of [full2, inc2]) { it.index(new Map(p2)); it.update(['me']); }
  }
  assert.deepEqual([...full2.visible('me')], ['c']);
  assert.deepEqual([...inc2.visible('me')], ['c'], '小步累积起来也要算到');
});

test('区域（#75）：殿里的人只看得到殿里的人，外面的只看得到外面的；门里门外 3 米内互相看得到；人数照实算', () => {
  // 殿：x −10…10、z −20…0，门在南墙中间（0, 0），朝外 +z
  const regions = { hall: { poly: [[-10, -20], [10, -20], [10, 0], [-10, 0]], door: { x: 0, z: 0, w: 6, nx: 0, nz: 1 } } };
  const pos = new Map([
    ['in1', { x: -5, z: -10 }], ['in2', { x: 5, z: -10 }], ['inDoor', { x: 0, z: -1.5 }],
    ['out1', { x: -5, z: 8 }], ['out2', { x: 5, z: 8 }], ['outDoor', { x: 0.5, z: 1.5 }],
  ]);
  const it = new Interest({ k: 10, exit: 10, max: 12, cell: 2, regions });
  it.index(pos); it.update([...pos.keys()]);
  const sees = (v) => [...it.visible(v)].sort();
  assert.deepEqual(sees('in1'), ['in2', 'inDoor'], '殿里只看得到殿里');
  assert.deepEqual(sees('out1'), ['out2', 'outDoor'], '外面只看得到外面');
  assert.deepEqual(sees('inDoor'), ['in1', 'in2', 'outDoor'], '门里 3 米内：也看得到门外 3 米内的人');
  assert.deepEqual(sees('outDoor'), ['inDoor', 'out1', 'out2']);
  assert.deepEqual(it.counts, { hall: 3 });
  assert.equal(it.regionOf('in1'), 'hall'); assert.equal(it.regionOf('out1'), null);
  // 门外的人走进殿里：外面的人看不到他了，殿里的人看得到
  pos.set('out2', { x: 5, z: -5 }); it.index(pos); it.update([...pos.keys()]);
  assert.ok(!it.visible('out1').has('out2') && it.visible('in1').has('out2'));
  assert.deepEqual(it.counts, { hall: 4 });
  // 向你鞠躬（pin）照样看得到，不管区域
  it.force('out1', 'in1', 1000); it.update(['out1'], 10);
  assert.ok(it.visible('out1').has('in1'));
});

test('区域：人数只算在线的（和全寺人数同一个标准，#101）；人少的区域只扫那个区域，不动就跳过、和全部重算一样', () => {
  const regions = { hall: { poly: [[-10, -20], [10, -20], [10, 0], [-10, 0]], door: { x: 0, z: 0, w: 6, nx: 0, nz: 1 } } };
  // 人数：离线（宽限期内）的人不算
  const pos = new Map([['a', { x: -5, z: -10 }], ['b', { x: 5, z: -10 }], ['c', { x: 0, z: -5 }], ['out', { x: 0, z: 10 }]]);
  const it = new Interest({ k: 10, exit: 10, max: 12, cell: 2, regions });
  it.index(pos, (id) => id !== 'b');
  assert.deepEqual(it.counts, { hall: 2 }, 'b 离线：不算');
  it.index(pos); assert.deepEqual(it.counts, { hall: 3 }, '没给就全部算');
  // 人少的区域（5 人，少于 exit）：殿里的人只扫殿，reach 有限，外面的人走动时殿里的人跳过；结果和全部重算一样
  seed = 41;
  const big = new Map(); for (let i = 0; i < 5; i++) big.set('in' + i, { x: -8 + i * 4, z: -10 }); for (let i = 0; i < 300; i++) big.set('o' + i, { x: -40 + R() * 80, z: 5 + R() * 60 });
  const full = new Interest({ k: 60, exit: 70, max: 80, cell: 2, regions, incremental: false }), inc = new Interest({ k: 60, exit: 70, max: 80, cell: 2, regions });
  const ids = [...big.keys()], inside = ids.filter((id) => id.startsWith('in'));
  for (let t = 0; t < 8; t++) {
    for (const id of ids.filter((x) => x.startsWith('o')).slice(1, 101)) { const p = big.get(id); big.set(id, { x: p.x + 0.8, z: p.z }); } // 外面的人在走（o0 不算：他在第 5 次走进殿，之后不动）
    if (t === 5) big.set('o0', { x: 0, z: -15 }); // 有人走进殿
    full.index(new Map(big)); inc.index(new Map(big));
    const s0 = inc.stats.skipped;
    full.update(ids, t); inc.update(ids, t);
    for (const v of ids) assert.deepEqual([...inc.visible(v)].sort(), [...full.visible(v)].sort(), `第 ${t} 次、${v}`);
    if (t >= 1 && t !== 5) assert.ok(inc.stats.skipped - s0 >= inside.length, `第 ${t} 次：殿里的人（外面的人在走，殿里没变）都跳过`);
  }
  assert.ok(inc.visible('in0').has('o0'), '走进殿的人，殿里的人看得到');
});

test('区域 + 增量重算：大家走进走出殿，结果和每次全部重算完全一样', () => {
  seed = 33;
  const regions = { hall: { poly: [[-10, -20], [10, -20], [10, 0], [-10, 0]], door: { x: 0, z: 0, w: 6, nx: 0, nz: 1 } } };
  const pos = new Map(); for (let i = 0; i < 300; i++) pos.set('p' + i, { x: -14 + R() * 28, z: -20 + R() * 40 });
  const full = new Interest({ k: 30, exit: 35, max: 40, cell: 2, regions, incremental: false }), inc = new Interest({ k: 30, exit: 35, max: 40, cell: 2, regions });
  const ids = [...pos.keys()], dest = new Map(ids.map((id) => [id, { x: -14 + R() * 28, z: -20 + R() * 40 }]));
  for (let t = 0; t < 25; t++) {
    for (const id of ids.filter((_, i) => i % 3 === 0)) { const p = pos.get(id), q = dest.get(id), dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz); if (L < 1.2) dest.set(id, { x: -14 + R() * 28, z: -20 + R() * 40 }); else pos.set(id, { x: p.x + dx / L * 1.2, z: p.z + dz / L * 1.2 }); }
    const viewers = ids.filter((_, i) => i % 5 === t % 5);
    full.index(new Map(pos)); inc.index(new Map(pos)); full.update(viewers, t); inc.update(viewers, t);
    for (const v of viewers) assert.deepEqual([...inc.visible(v)].sort(), [...full.visible(v)].sort(), `第 ${t} 次、${v}`);
    assert.deepEqual(inc.counts, full.counts);
  }
});

test('增量重算 + 鞠躬（pin）：有 pin 的人照样可以跳过，结果和每次全部重算一样；新的 pin、到期的 pin 一定重算', () => {
  seed = 51;
  const pos = new Map(); for (let i = 0; i < 400; i++) pos.set('p' + i, { x: -20 + R() * 40, z: -20 + R() * 40 });
  const ids = [...pos.keys()], walkers = ids.filter((id) => pos.get(id).x > 14); // 只有东边角落的人在走
  const full = new Interest({ k: 30, exit: 35, max: 40, cell: 2, incremental: false }), inc = new Interest({ k: 30, exit: 35, max: 40, cell: 2 });
  let skippedAfterBows = 0;
  for (let t = 0; t < 40; t++) {
    const now = t * 500;
    for (const id of walkers) { const p = pos.get(id); pos.set(id, { x: Math.max(14, p.x + (R() - 0.5)), z: p.z + (R() - 0.5) }); }
    if (t % 10 === 3) for (let i = 0; i < 150; i++) { const a = ids[(i * 7) % ids.length], b = ids[(i * 13 + 5) % ids.length]; full.force(b, a, now + 3000); inc.force(b, a, now + 3000); } // 一轮鞠躬：pin 3 秒
    full.index(new Map(pos)); inc.index(new Map(pos));
    // 先重算有 pin 的人（量他们跳过了几个），再重算其他人；两边顺序一样
    const pinned = ids.filter((v) => inc.pins.get(v)?.size), rest = ids.filter((v) => !inc.pins.get(v)?.size);
    const s0 = inc.stats.skipped;
    full.update(pinned, now); inc.update(pinned, now);
    if (t % 10 === 5) skippedAfterBows += inc.stats.skipped - s0; // 鞠躬之后、pin 还没到期的时候：有 pin 的人里跳过了几个
    full.update(rest, now); inc.update(rest, now);
    for (const v of ids) assert.deepEqual([...inc.visible(v)].sort(), [...full.visible(v)].sort(), `第 ${t} 次、${v}`);
  }
  assert.ok(skippedAfterBows > 0, `鞠躬之后、pin 还没到期时，有 pin、附近又没人动的人照样跳过（跳过 ${skippedAfterBows}）`);
});

test('被鞠躬（pin）以后、下次重算之前就离开或断线：不留下"要重算"的记号（#102 Codex）', () => {
  const pos = new Map(); for (let i = 0; i < 1000; i++) pos.set('p' + i, { x: i % 40, z: Math.floor(i / 40) });
  const it = new Interest({ k: 5, exit: 6, max: 8, cell: 2 });
  it.index(pos);
  for (let i = 0; i < 1000; i += 2) it.force('p' + i, 'p' + (i + 1), 1000);
  assert.equal(it.pinDirty.size, 500);
  for (let i = 0; i < 500; i += 2) it.stopViewing('p' + i);   // 断线（人还在寺里）
  for (let i = 500; i < 1000; i += 2) it.forget('p' + i);     // 离开寺
  assert.equal(it.pinDirty.size, 0);
});

test('向你鞠躬的人原来就在名单上：只续 pin，不用为它重算；原来不在的才重算（#72 第十一次）', () => {
  const pos = new Map([['me', { x: 0, z: 0 }], ['near', { x: 1, z: 0 }], ['far', { x: 30, z: 0 }]]);
  for (let i = 0; i < 20; i++) pos.set('o' + i, { x: -5 + i * 0.3, z: 3 });
  const it = new Interest({ k: 5, exit: 6, max: 8, cell: 2 });
  it.index(new Map(pos)); it.update(['me'], 0);
  it.index(new Map(pos)); let s0 = it.stats.skipped; it.update(['me'], 10); assert.equal(it.stats.skipped - s0, 1, '没变就跳过');
  assert.ok(it.visible('me').has('near'));
  it.force('me', 'near', 5000); // 原来就看得到
  it.index(new Map(pos)); s0 = it.stats.skipped; it.update(['me'], 20);
  assert.equal(it.stats.skipped - s0, 1, '只续 pin：照样跳过');
  it.force('me', 'far', 5000); // 原来看不到
  it.index(new Map(pos)); s0 = it.stats.skipped; it.update(['me'], 30);
  assert.equal(it.stats.skipped - s0, 0, '新加进来的 pin：要重算');
  assert.ok(it.visible('me').has('far'));
  it.index(new Map(pos)); s0 = it.stats.skipped; it.update(['me'], 6000);
  assert.equal(it.stats.skipped - s0, 0, 'pin 到期：要重算');
});

test('用网格索引：算距离的次数远少于两两比较', () => {
  const pos = crowd(2000, 80, 80);
  const it = new Interest({ k: 60, exit: 70, cell: 2 });
  it.index(pos);
  it.update([...pos.keys()]);
  const pairs = pos.size * (pos.size - 1);
  assert.ok(it.stats.checked < pairs / 10, `算了 ${it.stats.checked} 次距离，两两比较是 ${pairs} 次`);
});

test('迟滞：前 k 名才加入，掉出前 exit 名才移除；变化以 enter / exit 返回', () => {
  // 观看者在原点，其他人排成一条线：第 i 个人在 i 米处
  const line = (shift = 0) => { const m = new Map([['me', { x: 0, z: 0 }]]); for (let i = 1; i <= 20; i++) m.set('p' + i, { x: i + (i === 7 ? shift : 0), z: 0 }); return m; };
  const it = new Interest({ k: 5, exit: 8, cell: 2 });
  it.index(line());
  let d = it.update(['me']);
  assert.deepEqual(d[0].enter.sort(), ['p1', 'p2', 'p3', 'p4', 'p5']);
  // p5 被挤到第 7 名（还在前 8 名）：留下
  const m = line(); m.set('p5', { x: 6.5, z: 0 }); m.set('p6', { x: 4.5, z: 0 }); m.set('p7', { x: 4.6, z: 0 });
  it.index(m); d = it.update(['me']);
  assert.ok(it.visible('me').has('p5'), '第 7 名还在 exit 以内，不移除');
  assert.deepEqual(d[0].enter, ['p6']); // 第 5 名加入
  assert.ok(!it.visible('me').has('p7'), '第 6 名原来不在名单里，没进前 k 名就不加入');
  // p5 走到第 9 名以外：移除
  m.set('p5', { x: 30, z: 0 }); it.index(m); d = it.update(['me']);
  assert.deepEqual(d[0].exit, ['p5']);
  // 没有变化就不返回
  assert.deepEqual(it.update(['me']), []);
});

test('硬上限：很多人同时向一个人鞠躬，名单也不超过 max；满了就不再固定，新的 pin 优先', () => {
  // 观看者在原点，200 人排在远处；k = 3、exit = 4、max = 6
  const pos = new Map([['me', { x: 0, z: 0 }]]);
  for (let i = 1; i <= 200; i++) pos.set('p' + i, { x: i, z: 0 });
  const it = new Interest({ k: 3, exit: 4, max: 6, cell: 2 });
  it.index(pos); it.update(['me'], 0);
  assert.equal(it.visible('me').size, 3);
  let added = 0;
  for (let i = 200; i > 100; i--) if (it.force('me', 'p' + i, 1000 + i)) added++;
  assert.equal(added, 3, '名单满了（max = 6）就不再加');
  assert.equal(it.visible('me').size, 6);
  assert.equal(it.force('me', 'p150', 5000), false); // 满了：不加、不固定
  assert.ok(!it.sees('me', 'p150'));
  // 重算：前 k 名 + 固定的人，合起来仍然不超过 max
  it.update(['me'], 500);
  assert.ok(it.visible('me').size <= 6, `名单 ${it.visible('me').size} 人`);
  for (const id of it.visible('me')) assert.ok(it.audience(id).has('me'), '反向索引一致');
  // 迟滞留下的人占满 exit 时，新的 pin 优先于旧的（到期时间晚的先放）
  const it2 = new Interest({ k: 2, exit: 2, max: 3, cell: 2 });
  it2.index(pos); it2.update(['me'], 0);
  it2.pin('me', 'p100', 900); it2.pin('me', 'p101', 950);
  it2.update(['me'], 10);
  assert.deepEqual([...it2.visible('me')].sort(), ['p1', 'p101', 'p2']);
  // 每个观看者的名单都不超过 max（500 人挤在一起，大家都向同一个人鞠躬）
  const crowdPos = crowd(500);
  const it3 = new Interest({ k: NEAR.k, exit: NEAR.exit, max: NEAR.max, cell: NEAR.cell });
  it3.index(crowdPos); it3.update([...crowdPos.keys()], 0);
  for (const id of crowdPos.keys()) if (id !== 'p0') it3.force('p0', id, 10_000);
  it3.update([...crowdPos.keys()], 100);
  for (const v of crowdPos.keys()) assert.ok(it3.visible(v).size <= NEAR.max, `${v}：${it3.visible(v).size}`);
  assert.equal(it3.visible('p0').size, NEAR.max);
});

test('鞠躬的人一定看得到：force 立刻加入并保留到期；离开寺就从所有名单拿掉', () => {
  const pos = new Map([['a', { x: 0, z: 0 }], ['b', { x: 1, z: 0 }], ['far', { x: 20, z: 0 }]]);
  const it = new Interest({ k: 1, exit: 1, max: 3, cell: 2 });
  it.index(pos); it.update(['a', 'b', 'far']);
  assert.ok(!it.sees('a', 'far'));
  assert.equal(it.force('a', 'far', 1000), true);
  assert.equal(it.force('a', 'far', 1000), false); // 已经看得到
  assert.ok(it.sees('a', 'far') && it.audience('far').has('a'));
  it.update(['a'], 500); assert.ok(it.sees('a', 'far'), '还没到期');
  it.update(['a'], 1500); assert.ok(!it.sees('a', 'far'), '到期后按距离');
  assert.deepEqual(it.forget('b').sort(), ['a', 'far']);
  assert.ok(!it.sees('a', 'b') && !it.audience('b').size);
  // 不再观看（断线）：别人还看得到他
  it.index(new Map([['a', { x: 0, z: 0 }], ['far', { x: 20, z: 0 }]])); it.update(['a', 'far']);
  it.stopViewing('far');
  assert.equal(it.visible('far').size, 0);
  assert.ok(it.sees('a', 'far'));
});

test('hello 只把新来的人放进索引（place）：名单、区域、人数都和全部重建一样（#72 第十二次）', async () => {
  const { WORLD } = await import('../shared/rules.js');
  let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const P = WORLD.regions.hall.poly, hall = [Math.min(...P.map((q) => q[0])), Math.max(...P.map((q) => q[0])), Math.min(...P.map((q) => q[1])), Math.max(...P.map((q) => q[1]))];
  const spot = (i) => (i % 3 === 0 ? { x: hall[0] + R() * (hall[1] - hall[0]), z: hall[2] + R() * (hall[3] - hall[2]) } : { x: -30 + R() * 60, z: -70 + R() * 140 });
  for (let round = 0; round < 20; round++) {
    const pos = new Map();
    for (let i = 0; i < 300; i++) pos.set('p' + i, spot(i));
    const off = new Set(['p3', 'p6']); const counted = (id) => !off.has(id);
    const me = round % 2 ? 'p9' : 'new', at = spot(round); // 奇数轮：已经在寺里的人重连（换了位置）
    const a = new Interest({ k: NEAR.k, exit: NEAR.exit, max: NEAR.max, cell: NEAR.cell, regions: WORLD.regions });
    const b = new Interest({ k: NEAR.k, exit: NEAR.exit, max: NEAR.max, cell: NEAR.cell, regions: WORLD.regions });
    // 同一个人原来就在看（换连线时旧的还开着）：先照旧位置算一次名单，再换到新位置。两边的经过一样，结果要一样
    a.index(new Map(pos), counted); b.index(new Map(pos), counted);
    if (pos.has(me)) { a.update([me], 0); b.update([me], 0); }
    a.place(me, at, true); a.update([me], 10);
    const full = new Map(pos); full.set(me, at); b.index(full, counted); b.update([me], 10);
    assert.deepEqual([...a.visible(me)].sort(), [...b.visible(me)].sort(), `第 ${round} 轮名单`);
    assert.deepEqual(a.counts, b.counts, `第 ${round} 轮区域人数`);
    assert.equal(a.regionOf(me), b.regionOf(me));
    assert.equal([...a.grid.values()].reduce((n, c) => n + c.ids.slice(0, c.n).filter((x) => x === me).length, 0), 1, '只在一个格子里');
  }
});

// ---------- 名单外两层（#137） ----------
const line = (n, at = (i) => i) => { const m = new Map([['me', { x: 0, z: 0 }]]); for (let i = 1; i <= n; i++) m.set('p' + i, { x: at(i), z: 0 }); return m; };
const ids = (l, it, v = 'me') => [...(it.layers[l].get(v) || [])].sort();

test('名单外两层：远处一圈排到第 far 名、和近处不重叠；三层合起来才发 join / leave，换层只发 tier（#137）', () => {
  const it = new Interest({ k: 5, exit: 6, max: 8, cell: 2, core: 2, far: 15, farMs: 1000 });
  const pos = line(40);
  it.index(pos);
  let d = it.update(['me'], 0)[0];
  assert.deepEqual(ids(0, it), ['p1', 'p2', 'p3', 'p4', 'p5']);
  assert.deepEqual(ids(1, it), ['p10', 'p11', 'p12', 'p13', 'p14', 'p15', 'p6', 'p7', 'p8', 'p9']);
  assert.deepEqual(d.enter.sort(), [...ids(0, it), ...ids(1, it)].sort(), '一开始：三层合起来的人都 join');
  assert.equal(it.layerOf('me', 'p7'), 1); assert.equal(it.everyone('me').get('p2'), 0);
  // p3 走到 12.5 米：掉出近处（超过 max(2 × 6, 6 + 3) = 12 米），p6 补进近处。远处还没到重算的时间，照样不发 join / leave，只换层
  pos.set('p3', { x: 12.5, z: 0 }); it.index(pos);
  d = it.update(['me'], 100)[0];
  assert.deepEqual([d.enter, d.exit], [[], []], '只是换层：不 join、不 leave');
  assert.deepEqual(d.tier.sort(), [['p3', 1], ['p6', 0]]);
  assert.ok(it.audienceOf(1, 'p3').has('me') && it.audience('p6').has('me') && !it.audienceOf(1, 'p6').has('me'), '反向索引跟着换层');
  // p15 走到 30 米：远处重算时（每 farMs）掉出前 farOut（18）名，leave；p16 排进前 15 名，join
  pos.set('p15', { x: 30, z: 0 }); it.index(pos);
  assert.deepEqual(it.update(['me'], 500), [], '远处还没到重算的时间：近处没变就不回传');
  d = it.update(['me'], 1000)[0];
  assert.deepEqual([d.enter, d.exit], [['p16'], ['p15']]);
  // 离开寺：远处的观看者也马上收到（不能留下假人）
  assert.ok(it.forget('p7').includes('me')); assert.ok(!it.layers[1].get('me').has('p7'));
  // 远处的人向你鞠躬：搬到近处，不用再发 join（画面本来就看得到他）
  assert.equal(it.force('me', 'p8', 5000), false); assert.equal(it.layerOf('me', 'p8'), 0); assert.ok(it.sees('me', 'p8'));
  // 断线（不再观看）：名单外两层也清掉
  it.stopViewing('me');
  assert.equal(it.everyone('me').size, 0); assert.ok(!it.audienceOf(1, 'p9').has('me'));
});

const ids2 = (it, v) => [...(it.layers[2].get(v) || [])].sort();
test('更远的人：far 以外按距离稳定抽样，同一个人一直是他；最多 distMax 人；离开马上拿掉（#137）', () => {
  const opts = { k: 3, exit: 3, max: 3, cell: 2, core: 1, far: 5, farMs: 1000, dist: [[50, 0.5], [100, 0.2]], distRest: 0, distMs: 5000, distMax: 500 };
  const it = new Interest(opts);
  const pos = line(200, (i) => i * 0.75); // 0.75 … 150 米
  it.index(pos); it.update(['me'], 0);
  const want = (o, it2, P) => [...P.keys()].filter((id) => {
    if (id === 'me' || it2.layerOf('me', id) === 0 || it2.layerOf('me', id) === 1) return false;
    const d = Math.abs(P.get(id).x), q = d <= 50 ? 0.5 : d <= 100 ? 0.2 : 0;
    return it2.hashOf(id) < q;
  }).sort();
  assert.deepEqual(ids(2, it), want(opts, it, pos));
  const n50 = ids(2, it).filter((id) => pos.get(id).x <= 50).length, n100 = ids(2, it).filter((id) => pos.get(id).x > 50 && pos.get(id).x <= 100).length;
  assert.ok(n50 > n100 && ids(2, it).every((id) => pos.get(id).x <= 100), `越远抽得越少（50 米内 ${n50}、100 米内 ${n100}、再远 0）`);
  const first = ids(2, it);
  for (const [id, p] of pos) if (id !== 'me') pos.set(id, { x: p.x + 0.1, z: 0.2 }); // 大家都动一点（没有跨过 50 / 100 米）
  it.index(pos); it.update(['me'], 5000);
  assert.deepEqual(ids(2, it), first, '没人跨过 50 / 100 米：抽到的还是同一批人');
  assert.ok(it.forget(first[0]).includes('me') && !ids(2, it).includes(first[0]), '离开：马上拿掉');
  // distMax：太多就留哈希最小的
  const it3 = new Interest({ ...opts, distMax: 4 }); it3.index(pos); it3.update(['me'], 0);
  const all = [...pos.keys()].filter((id) => id !== 'me' && it3.layerOf('me', id) !== 0 && it3.layerOf('me', id) !== 1 && it3.hashOf(id) < (Math.abs(pos.get(id).x) <= 50 ? 0.5 : Math.abs(pos.get(id).x) <= 100 ? 0.2 : 0));
  assert.deepEqual(ids(2, it3), all.sort((a, b) => it3.hashOf(a) - it3.hashOf(b)).slice(0, 4).sort());
  // 没开（far = 0）：和原来一样，回传只有 enter / exit
  const off = new Interest({ k: 3, exit: 3, max: 3, cell: 2 }); off.index(line(10)); assert.deepEqual(Object.keys(off.update(['me'], 0)[0]).sort(), ['enter', 'exit', 'v']);
});

test('更远那层照哈希由小到大找、够了就停（#72 第十六次）：和全部抽完再留哈希最小的 distMax 人一模一样；改了比例、place 新来的人也照算', () => {
  const ref = (it, v, P) => { // 原来的做法：扫全寺、全部抽完，太多就照（哈希，id）留前 distMax 个
    const p = P.get(v), c = [];
    for (const [id, q] of P) { if (id === v || it.layerOf(v, id) === 0 || it.layerOf(v, id) === 1 || !it.canSee(v, id)) continue; if (it.hashOf(id) < it.distPct(Math.hypot(q.x - p.x, q.z - p.z))) c.push(id); }
    return c.sort((a, b) => it.hashOf(a) - it.hashOf(b) || (a < b ? -1 : 1)).slice(0, it.distMax).sort();
  };
  for (const distMax of [3, 40, 1000]) {
    const opts = { k: 8, exit: 10, max: 12, cell: 2, core: 2, far: 15, farMs: 1000, dist: [[20, 0.5], [60, 0.15]], distRest: 0.02, distMs: 1000, distMax };
    const it = new Interest(opts), P = crowd(800, 160, 150), vs = [...P.keys()].slice(0, 60);
    it.index(P); it.update(vs, 0);
    for (const v of vs) assert.deepEqual(ids2(it, v), ref(it, v, P), `distMax ${distMax}、${v}`);
    it.configure({ ...opts, dist: [[30, 0.8]], distRest: 0.3 }); it.update(vs, 2000); // 没有重新 index、比例改了：顺序要重排
    for (const v of vs) assert.deepEqual(ids2(it, v), ref(it, v, P), `改了比例以后、distMax ${distMax}、${v}`);
    const q = { x: P.get(vs[0]).x + 1, z: P.get(vs[0]).z }; it.place('new', q); // 没有 index、新来的人：也要抽得到
    it.update(vs, 4000);
    for (const v of vs) assert.deepEqual(ids2(it, v), ref(it, v, it.pos), `place 以后、distMax ${distMax}、${v}`);
  }
});

test('更远那层：比例是 0 的距离段照样是边界，不套用下一段的比例（#141 Codex P2）', () => {
  const it = new Interest({ k: 1, exit: 1, max: 1, cell: 2, far: 1, dist: [[50, 0], [100, 1]], distRest: 0, distMax: 10 });
  assert.equal(it.distPct(10), 0, '50 米内：0%');
  assert.equal(it.distPct(70), 1, '50–100 米：100%');
  assert.equal(it.distPct(150), 0, '再远：distRest');
  assert.ok(it.distOn);
  const off = new Interest({ k: 1, exit: 1, max: 1, cell: 2, far: 1, dist: [[50, 0], [100, 0]], distRest: 0, distMax: 10 });
  assert.equal(off.distOn, false, '每一段都是 0：更远那层关掉');
});

test('访客一直换（#152）：人数固定、id 一直换，每个表都跟着现在的人数（和格子数）走，不跟着来过的总人数长', () => {
  const opts = { k: 4, exit: 5, max: 6, cell: 2, core: 2, far: 8, farMs: 0, dist: [[20, 0.6], [60, 0.3]], distRest: 0.1, distMs: 0, distMax: 10 };
  const it = new Interest(opts);
  const spots = Array.from({ length: 40 }, (_, i) => ({ x: (i % 8) * 6 - 21, z: Math.floor(i / 8) * 9 - 18 })); // 固定的 40 个位置：格子数不变
  const pos = new Map(spots.map((q, i) => ['v' + i, q]));
  let n = 0, now = 0;
  const step = () => {
    const ids = [...pos.keys()], gone = ids[(n * 7) % ids.length], q = pos.get(gone);
    pos.delete(gone); it.forget(gone); pos.set('n' + n++, q); // 有人离开、新的人站到他的位置
    it.index(pos); it.update([...pos.keys()], (now += 1000));
  };
  const sizes = () => Object.fromEntries(Object.entries(it).flatMap(([k, v]) => (v instanceof Map || v instanceof Set ? [[k, v.size]] : Array.isArray(v) ? v.map((x, i) => (x instanceof Map || x instanceof Set ? [k + i, x.size] : null)).filter(Boolean) : [])));
  for (let i = 0; i < 100; i++) step();
  const early = sizes();
  for (let i = 0; i < 2900; i++) step();
  const late = sizes();
  for (const [k, v] of Object.entries(late)) assert.ok(v <= Math.max(early[k] ?? 0, pos.size + 1), `${k}：来过 ${n} 人之后 ${v}（一开始 ${early[k]}，现在 ${pos.size} 人）`);
  assert.ok([...it.layers[2].values()].some((s) => s.size > 0), '更远那层真的用到了（会算哈希）');
});
