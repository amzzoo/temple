import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Interest } from '../server/interest.js';
import { NEAR, WORLD } from '../shared/rules.js';

let seed = 3;
const R = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const crowd = (n, w = 28, h = 30, z0 = -9) => { const m = new Map(); for (let i = 0; i < n; i++) m.set('p' + i, { x: -w / 2 + R() * w, z: z0 + R() * h }); return m; };
const sorted = (s) => [...s].sort();
const HALL = { hall: { poly: [[-10, -20], [10, -20], [10, 0], [-10, 0]], door: { x: 0, z: 0, w: 6, nx: 0, nz: 1 } } }; // 殿：x −10…10、z −20…0，门在南墙中间

// ---------- 慢的参考实现：照 server/interest.js 开头的规则，每次逐一比较全部的人（不用格子索引） ----------
const inPoly = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
function refList(pos, regions, o, v, cur) {
  const regs = Object.values(regions);
  const info = (id) => {
    const p = pos.get(id); let r = -1, door = -1;
    regs.forEach((R2, i) => { if (r < 0 && inPoly(p.x, p.z, R2.poly)) r = i; if (door < 0 && R2.door && Math.hypot(p.x - R2.door.x, p.z - R2.door.z) <= o.doorM) door = i; });
    const g = r + 1, C = g ? o.cellIn : o.cellOut;
    return { x: p.x, z: p.z, r, door, g, cx: Math.floor(p.x / C), cz: Math.floor(p.z / C) };
  };
  const a = info(v), see = (b) => a.r === b.r || (a.door >= 0 && a.door === b.door && (a.r === a.door || b.r === a.door) && (a.r === -1 || b.r === -1));
  const cand = new Set(), all = []; let inner = 0;
  for (const id of pos.keys()) {
    if (id === v) continue;
    const b = info(id), ex = b.x - a.x, ez = b.z - a.z, d2 = ex * ex + ez * ez;
    if (see(b)) all.push({ id, d2 });
    if (b.g === a.g) { const d = Math.max(Math.abs(b.cx - a.cx), Math.abs(b.cz - a.cz)); if (d <= 1) { cand.add(id); inner++; } else if (d <= 2 && cur.has(id)) cand.add(id); }
    else if (a.door >= 0 && b.door === a.door && see(b)) { cand.add(id); inner++; }
  }
  const byDist = (x, y) => x.d2 - y.d2 || (x.id < y.id ? -1 : 1);
  if (inner < o.core) for (const { id } of all.sort(byDist).slice(0, o.core)) cand.add(id);
  const kIn = o.max - Math.floor(o.max / 4), kOut = kIn + Math.floor((o.max - kIn) / 2);
  if (cand.size <= kIn) return cand;
  // 人太密：身边 core 人一定在；原来就看得到的人，还在前 kOut 名、或离你不超过 max(stayX × 第 kIn 名的距离, 第 kIn 名 + stayM 米) 就留着；不到 kIn 人才补新的
  const d2 = new Map(all.map((c) => [c.id, c.d2]));
  const arr = [...cand].map((id) => ({ id, d2: Math.sqrt(d2.get(id)) })).sort(byDist), out = new Set();
  const dK = arr[kIn - 1].d2, limit = Math.max(o.stayX * dK, dK + o.stayM);
  for (const c of arr.slice(0, o.core)) if (out.size < o.max) out.add(c.id);
  for (const c of arr.slice(0, kOut)) if (out.size < o.max && cur.has(c.id)) out.add(c.id);
  for (const c of arr.slice(kOut)) if (out.size < o.max && cur.has(c.id) && c.d2 <= limit) out.add(c.id);
  for (const c of arr.slice(0, kOut)) if (out.size < kIn) out.add(c.id);
  return out;
}
const OPTS = { max: NEAR.max, core: NEAR.core, cellIn: NEAR.cellIn, cellOut: NEAR.cellOut, stayX: NEAR.stayX, stayM: NEAR.stayM, doorM: NEAR.doorM };

test('格子订阅：名单和慢的参考实现每一轮都一样（真实地图、殿和讲堂、门口、有人走动进出）', () => {
  seed = 7;
  const regions = WORLD.regions, it = new Interest({ ...OPTS, regions, incremental: false });
  const xs = WORLD.walk.map((p) => p[0]), zs = WORLD.walk.map((p) => p[1]);
  const rnd = () => ({ x: Math.min(...xs) + R() * (Math.max(...xs) - Math.min(...xs)), z: Math.min(...zs) + R() * (Math.max(...zs) - Math.min(...zs)) });
  const hall = WORLD.zones.hall, door = WORLD.regions.hall.door;
  const pos = new Map();
  for (let i = 0; i < 400; i++) pos.set('p' + i, i % 3 === 0 ? { x: hall.x0 + R() * (hall.x1 - hall.x0), z: hall.z0 + R() * (hall.z1 - hall.z0) } : i % 7 === 0 ? { x: door.x + (R() - 0.5) * 8, z: door.z + (R() - 0.5) * 8 } : rnd());
  const ids = [...pos.keys()];
  for (let t = 0; t < 12; t++) {
    for (const id of ids) if (R() < 0.3) { const p = pos.get(id); pos.set(id, R() < 0.8 ? { x: p.x + (R() - 0.5) * 6, z: p.z + (R() - 0.5) * 6 } : rnd()); }
    it.index(new Map(pos));
    for (const v of ids.filter((_, i) => i % 4 === t % 4)) {
      const before = new Set(it.visible(v));
      it.update([v], t);
      assert.deepEqual(sorted(it.visible(v)), sorted(refList(pos, regions, OPTS, v, before)), `第 ${t} 次、${v}`);
      assert.ok(!it.visible(v).has(v), '名单里不含自己');
      assert.ok(it.visible(v).size <= OPTS.max);
    }
  }
  for (const v of ids) for (const id of it.visible(v)) assert.ok(it.audience(id).has(v), '反向索引一致');
});

test('3×3 格看得到；已经看得到的人还在 5×5 里就留着，出了 5×5 才移除（粘性）', () => {
  const o = { max: 80, core: 0, cellIn: 4, cellOut: 8 };
  const it = new Interest(o);
  const pos = new Map([['me', { x: 4, z: 4 }], ['a', { x: 12, z: 4 }], ['b', { x: 20, z: 4 }]]); // me 在格 (0,0)，a 在 (1,0)，b 在 (2,0)
  it.index(pos);
  let d = it.update(['me']);
  assert.deepEqual(d[0].enter, ['a'], '隔壁格看得到，隔两格看不到');
  pos.set('a', { x: 20, z: 4 }); it.index(pos); it.update(['me']);
  assert.ok(it.visible('me').has('a'), 'a 走到隔两格（5×5 以内）：留着');
  assert.ok(!it.visible('me').has('b'), 'b 原来就看不到，在 5×5 外圈也不加入');
  pos.set('a', { x: 28, z: 4 }); it.index(pos); d = it.update(['me']);
  assert.deepEqual(d[0].exit, ['a'], '出了 5×5：移除');
  assert.deepEqual(it.update(['me']), [], '没有变化就不返回');
});

test('人少的地方照样看得到最近的人（3×3 里不到 core 人就往外补）；人多了就只看周围几格', () => {
  const it = new Interest({ max: 80, core: 2, cellIn: 4, cellOut: 8 });
  const pos = new Map([['me', { x: 4, z: 4 }], ['far1', { x: 40, z: 4 }], ['far2', { x: 4, z: 60 }], ['far3', { x: 90, z: 90 }]]);
  it.index(pos); it.update(['me']);
  assert.deepEqual(sorted(it.visible('me')), ['far1', 'far2'], '附近没人：补到最近的 2 人');
  for (let i = 0; i < 3; i++) pos.set('n' + i, { x: 5 + i, z: 5 });
  it.index(pos); it.update(['me']);
  assert.deepEqual(sorted(it.visible('me')), ['n0', 'n1', 'n2'], '身边有人了：远处的人（5×5 外）移除');
});

test('人太密：照 #72 的粘性迟滞，原来就看得到的人先留着、不到 kIn 才补新的；身边的人、被鞠躬固定的人一定在', () => {
  const pos = new Map([['me', { x: 0.1, z: 0.1 }]]);
  for (let i = 1; i <= 10; i++) pos.set('p' + i, { x: 0.1 + i * 0.5, z: 0.2 }); // 全在同一格，第 i 个在 0.5 × i 米处
  const it = new Interest({ max: 5, core: 0, cellOut: 8 }); // kIn = 4
  it.index(pos); it.update(['me'], 0);
  assert.deepEqual(sorted(it.visible('me')), ['p1', 'p2', 'p3', 'p4'], '一开始补到 kIn 人');
  it.pin('me', 'p10', 900); it.pin('me', 'p9', 950);
  it.update(['me'], 10);
  assert.deepEqual(sorted(it.visible('me')), ['p1', 'p10', 'p2', 'p3', 'p9'], 'pin 先放，再按远近补满');
  // 粘性：max 8、kIn 6、kOut 7、core 1，同一格里的人排成一条线（第 i 个在 i 米处）
  const it2 = new Interest({ max: 8, core: 1, cellOut: 16, stayX: 2, stayM: 3 });
  const m = new Map([['me', { x: 0.1, z: 0.1 }]]); for (let i = 1; i <= 10; i++) m.set('q' + i, { x: 0.1 + i, z: 0.1 });
  it2.index(m); it2.update(['me']);
  assert.deepEqual(sorted(it2.visible('me')), ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'], '先补到 kIn');
  m.set('n', { x: 2.6, z: 0.1 }); it2.index(m); let d = it2.update(['me']); // 新来的人排第 3：名单已经有 kIn 人，老面孔都留着，他等空位
  assert.deepEqual(d, [], '新来的人不挤掉老面孔');
  m.set('n', { x: 0.6, z: 0.1 }); it2.index(m); d = it2.update(['me']); // 走到最近（core）：一定加入
  assert.deepEqual(d[0], { v: 'me', enter: ['n'], exit: [] });
  m.set('q6', { x: 15.1, z: 0.1 }); it2.index(m); d = it2.update(['me']); // q6 走到 15 米：掉出前 7 名，又超过 max(2 × 第 6 名, 第 6 名 + 3) = 10 米，移除
  assert.deepEqual(d[0], { v: 'me', enter: [], exit: ['q6'] }, '名单还有 kIn 人（n 和 q1–q5），不用补');
  m.set('q5', { x: 30.1, z: 0.1 }); it2.index(m); d = it2.update(['me']); // 再走掉一个：不到 kIn，由近到远补 q7
  assert.deepEqual(d[0], { v: 'me', enter: ['q7'], exit: ['q5'] });
});

test('区域（#75）：殿里的人只看得到殿里的人，外面的只看得到外面的；门里门外 3 米内互相看得到；人数照实算', () => {
  const pos = new Map([
    ['in1', { x: -5, z: -10 }], ['in2', { x: 5, z: -10 }], ['inDoor', { x: 0, z: -1.5 }],
    ['out1', { x: -5, z: 8 }], ['out2', { x: 5, z: 8 }], ['outDoor', { x: 0.5, z: 1.5 }],
  ]);
  const it = new Interest({ ...OPTS, regions: HALL });
  it.index(pos); it.update([...pos.keys()]);
  const sees = (v) => sorted(it.visible(v));
  assert.deepEqual(sees('in1'), ['in2', 'inDoor'], '殿里只看得到殿里');
  assert.deepEqual(sees('out1'), ['out2', 'outDoor'], '外面只看得到外面');
  assert.deepEqual(sees('inDoor'), ['in1', 'in2', 'outDoor'], '门里 3 米内：也看得到门外 3 米内的人');
  assert.deepEqual(sees('outDoor'), ['inDoor', 'out1', 'out2']);
  assert.deepEqual(it.counts, { hall: 3 });
  assert.equal(it.regionOf('in1'), 'hall'); assert.equal(it.regionOf('out1'), null);
  pos.set('out2', { x: 5, z: -5 }); it.index(pos); it.update([...pos.keys()]); // 门外的人走进殿里
  assert.ok(!it.visible('out1').has('out2') && it.visible('in1').has('out2'));
  assert.deepEqual(it.counts, { hall: 4 });
  it.force('out1', 'in1', 1000); it.update(['out1'], 10); // 向你鞠躬（pin）照样看得到，不管区域
  assert.ok(it.visible('out1').has('in1'));
  it.index(pos, (id) => id !== 'in2'); assert.deepEqual(it.counts, { hall: 3 }, '人数只算在线的（#101）');
});

test('增量重算：和每次全部重算的结果完全一样（走动、进出殿、有人来去、鞠躬 pin、hello、断线）；不动的人跳过', () => {
  seed = 21;
  const regions = WORLD.regions, hall = WORLD.zones.hall;
  const full = new Interest({ ...OPTS, regions, incremental: false }), inc = new Interest({ ...OPTS, regions });
  const both = (f) => { f(full); f(inc); };
  const spot = () => (R() < 0.5 ? { x: hall.x0 + R() * (hall.x1 - hall.x0), z: hall.z0 + R() * (hall.z1 - hall.z0) } : { x: -35 + R() * 70, z: -40 + R() * 120 });
  const pos = new Map(); let n = 0;
  for (let i = 0; i < 500; i++) pos.set('p' + n++, spot());
  const online = new Set(pos.keys()), cnt = (id) => online.has(id);
  for (let t = 0; t < 40; t++) {
    const now = t * 100, ids = [...pos.keys()];
    for (const id of ids.filter((_, i) => i % 10 === 1)) { const p = pos.get(id); if (R() < 0.6) pos.set(id, { x: p.x + (R() - 0.5) * 3, z: p.z + (R() - 0.5) * 3 }); } // 一成的人在走，其他不动
    if (t % 7 === 3) { const id = ids[Math.floor(R() * ids.length)]; pos.delete(id); online.delete(id); both((it) => it.forget(id)); } // 有人离开
    if (t % 5 === 1) for (let i = 0; i < 20; i++) { const a = ids[Math.floor(R() * ids.length)], b = ids[Math.floor(R() * ids.length)]; if (pos.has(a) && pos.has(b)) both((it) => it.force(b, a, now + 400)); } // 鞠躬
    if (t % 6 === 2) { const id = ids[Math.floor(R() * ids.length)]; if (pos.has(id)) { online.delete(id); both((it) => it.stopViewing(id)); } } // 断线（人还在）
    both((it) => it.index(new Map(pos), cnt));
    const viewers = [...pos.keys()].filter((_, i) => i % 5 === t % 5);
    both((it) => it.update(viewers, now));
    for (let h = 0; h < 3; h++) { const me = 'p' + n++, at = spot(); pos.set(me, at); online.add(me); both((it) => { it.place(me, at, true); it.update([me], now + h); }); } // hello
    for (const v of pos.keys()) assert.deepEqual(sorted(inc.visible(v)), sorted(full.visible(v)), `第 ${t} 次、${v}`);
    assert.deepEqual(inc.counts, full.counts);
  }
  assert.ok(inc.stats.skipped > 0, `附近没变动的人跳过（跳过 ${inc.stats.skipped} 次）`);
  // 大殿坐满、都不动：第二次全部跳过
  const still = crowd(400, 30, 20, -60), it = new Interest({ ...OPTS, regions }), vs = [...still.keys()];
  it.index(new Map(still)); it.update(vs);
  it.index(new Map(still)); const s0 = it.stats.skipped; assert.deepEqual(it.update(vs), []);
  // 人少（往外补）的、站在门口又名单满了的观看者保守起见每次都算，只有少数
  assert.ok(it.stats.skipped - s0 >= vs.length * 0.95, `都不动：几乎全部跳过（${it.stats.skipped - s0} / ${vs.length}）`);
});

test('增量重算：站在门口那一圈里走进、走出殿，门那一边的观看者照样重算（#124 Codex P2）', () => {
  // Codex 的例子：格子 1 米，殿外的观看者在 (-0.1, -43.1)、身边 12 人；有人在门口从 (2.5, -45.95) 走进殿里 (2.5, -46.05)
  const o = { ...OPTS, cellIn: 1, cellOut: 1, regions: WORLD.regions };
  const full = new Interest({ ...o, incremental: false }), inc = new Interest(o);
  const pos = new Map([['v', { x: -0.1, z: -43.1 }], ['mover', { x: 2.5, z: -45.95 }]]);
  for (let i = 0; i < 12; i++) pos.set('n' + i, { x: -0.6 + (i % 4) * 0.3, z: -42.6 - Math.floor(i / 4) * 0.3 });
  const both = (f) => { f(full); f(inc); };
  both((it) => { it.index(new Map(pos)); it.update(['v'], 0); });
  pos.set('mover', { x: 2.5, z: -46.05 });
  both((it) => { it.index(new Map(pos)); it.update(['v'], 10); });
  assert.equal(inc.regionOf('mover'), full.regionOf('mover'));
  assert.deepEqual(sorted(inc.visible('v')), sorted(full.visible('v')));
  // 很多人在每个门口小步进出，格子 1 米：每一轮都和全部重算一样
  seed = 61;
  const f2 = new Interest({ ...o, incremental: false }), i2 = new Interest(o), doors = Object.values(WORLD.regions).map((r) => r.door).filter(Boolean);
  const p2 = new Map(); for (let i = 0; i < 300; i++) { const d = doors[i % doors.length]; p2.set('q' + i, { x: d.x + (R() - 0.5) * 7, z: d.z + (R() - 0.5) * 7 }); }
  const ids = [...p2.keys()];
  for (let t = 0; t < 30; t++) {
    for (const id of ids) if (R() < 0.3) { const p = p2.get(id); p2.set(id, { x: p.x + (R() - 0.5) * 0.4, z: p.z + (R() - 0.5) * 0.4 }); }
    f2.index(new Map(p2)); i2.index(new Map(p2));
    const vs = ids.filter((_, i) => i % 3 === t % 3); f2.update(vs, t); i2.update(vs, t);
    for (const v of vs) assert.deepEqual(sorted(i2.visible(v)), sorted(f2.visible(v)), `第 ${t} 次、${v}`);
  }
});

test('被鞠躬的人一定看得到：force 立刻加入并保留到期；名单满了就不再固定；离开寺就从所有名单和格子拿掉', () => {
  const pos = new Map([['a', { x: 1, z: 1 }], ['b', { x: 2, z: 1 }], ['far', { x: 60, z: 1 }]]);
  const it = new Interest({ max: 3, core: 1, cellOut: 8 });
  it.index(pos); it.update(['a', 'b', 'far']);
  assert.ok(!it.sees('a', 'far'));
  assert.equal(it.force('a', 'far', 1000), true);
  assert.equal(it.force('a', 'far', 1000), false); // 已经看得到
  assert.ok(it.sees('a', 'far') && it.audience('far').has('a'));
  it.update(['a'], 500); assert.ok(it.sees('a', 'far'), '还没到期');
  it.update(['a'], 1500); assert.ok(!it.sees('a', 'far'), '到期后照格子');
  assert.deepEqual(it.forget('b').sort(), ['a', 'far']);
  assert.ok(!it.sees('a', 'b') && !it.audience('b').size);
  assert.equal([...it.cells.values()].reduce((k, s) => k + ([...s].some((q) => q.id === 'b') ? 1 : 0), 0), 0, '离开的人不在格子里');
  it.stopViewing('far'); // 不再观看（断线）：别人还看得到他
  assert.equal(it.visible('far').size, 0);
  // 硬上限：200 人同时向一个人鞠躬，名单也不超过 max
  const many = new Map([['me', { x: 1, z: 1 }]]); for (let i = 1; i <= 200; i++) many.set('p' + i, { x: 10 + i, z: 1 });
  const it2 = new Interest({ max: 6, core: 2, cellOut: 8 });
  it2.index(many); it2.update(['me'], 0);
  const before = it2.visible('me').size;
  let added = 0; for (let i = 200; i > 100; i--) if (it2.force('me', 'p' + i, 1000 + i)) added++;
  assert.equal(added, 6 - before, '只加到满为止');
  assert.equal(it2.visible('me').size, 6, '名单满了（max = 6）就不再加');
  assert.equal(it2.force('me', 'p150', 5000), false);
  it2.update(['me'], 500); assert.ok(it2.visible('me').size <= 6);
  for (const id of it2.visible('me')) assert.ok(it2.audience(id).has('me'), '反向索引一致');
});

test('pin：原来就看得到的人只续 pin、不为它重算；新 pin、到期的 pin 一定重算；离开或断线不留下"要重算"的记号（#102、#109）', () => {
  const pos = new Map([['me', { x: 1, z: 1 }], ['near', { x: 2, z: 1 }], ['far', { x: 60, z: 1 }]]);
  for (let i = 0; i < 20; i++) pos.set('o' + i, { x: 1 + i * 0.3, z: 3 });
  const it = new Interest({ max: 30, core: 5, cellOut: 8 });
  it.index(new Map(pos)); it.update(['me'], 0);
  it.index(new Map(pos)); let s0 = it.stats.skipped; it.update(['me'], 10); assert.equal(it.stats.skipped - s0, 1, '没变就跳过');
  it.force('me', 'near', 5000);
  it.index(new Map(pos)); s0 = it.stats.skipped; it.update(['me'], 20); assert.equal(it.stats.skipped - s0, 1, '只续 pin：照样跳过');
  it.force('me', 'far', 5000);
  it.index(new Map(pos)); s0 = it.stats.skipped; it.update(['me'], 30); assert.equal(it.stats.skipped - s0, 0, '新加进来的 pin：要重算');
  assert.ok(it.visible('me').has('far'));
  it.index(new Map(pos)); s0 = it.stats.skipped; it.update(['me'], 6000); assert.equal(it.stats.skipped - s0, 0, 'pin 到期：要重算');
  const big = new Map(); for (let i = 0; i < 1000; i++) big.set('p' + i, { x: i % 40, z: Math.floor(i / 40) });
  const it2 = new Interest({ max: 8, core: 2 });
  it2.index(big);
  for (let i = 0; i < 1000; i += 2) it2.force('p' + i, 'p' + (i + 1), 1000);
  assert.equal(it2.pinDirty.size, 500);
  for (let i = 0; i < 500; i += 2) it2.stopViewing('p' + i);
  for (let i = 500; i < 1000; i += 2) it2.forget('p' + i);
  assert.equal(it2.pinDirty.size, 0);
});

test('hello 只把一个人放进索引（place）：名单、区域、人数都和全部重建一样，换连线时（旧的还开着）位置变了也一样（#121）', () => {
  seed = 9;
  const hall = WORLD.zones.hall;
  const spot = (i) => (i % 3 === 0 ? { x: hall.x0 + R() * (hall.x1 - hall.x0), z: hall.z0 + R() * (hall.z1 - hall.z0) } : { x: -30 + R() * 60, z: -70 + R() * 140 });
  for (let round = 0; round < 20; round++) {
    const pos = new Map(); for (let i = 0; i < 300; i++) pos.set('p' + i, spot(i));
    const off = new Set(['p3', 'p6']), counted = (id) => !off.has(id);
    const me = round % 2 ? 'p9' : 'new', at = spot(round);
    const a = new Interest({ ...OPTS, regions: WORLD.regions }), b = new Interest({ ...OPTS, regions: WORLD.regions, incremental: false });
    a.index(new Map(pos), counted); b.index(new Map(pos), counted);
    if (pos.has(me)) { a.update([me], 0); b.update([me], 0); }
    a.place(me, at, true); a.update([me], 10);
    const all = new Map(pos); all.set(me, at); b.index(all, counted); b.update([me], 10);
    assert.deepEqual(sorted(a.visible(me)), sorted(b.visible(me)), `第 ${round} 轮名单`);
    assert.deepEqual(a.counts, b.counts, `第 ${round} 轮区域人数`);
    assert.equal(a.regionOf(me), b.regionOf(me));
    assert.equal([...a.cells.values()].reduce((k, s) => k + ([...s].some((q) => q.id === me) ? 1 : 0), 0), 1, '只在一个格子里');
  }
});

test('只看周围格子：看过的候选远少于两两比较', () => {
  const pos = crowd(2000, 120, 120);
  const it = new Interest(OPTS);
  it.index(pos); it.update([...pos.keys()]);
  const pairs = pos.size * (pos.size - 1);
  assert.ok(it.stats.checked < pairs / 10, `看了 ${it.stats.checked} 个候选，两两比较是 ${pairs} 次`);
});
