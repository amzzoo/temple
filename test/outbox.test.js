import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOutbox } from '../server/outbox.js';
import { record, jsonRecord, concat, decode, REC } from '../shared/wire.js';

const hex = (u8) => Buffer.from(u8).toString('hex');

test('发送队列：多笔记录合并成一条二进制消息；顺序不变，拆开后和原来的消息一样（#72）', () => {
  const sent = [];
  const ob = createOutbox((key, data, n) => sent.push([key, data, n]));
  const a = {}, b = {};
  const move = { t: 'ev', a: 'move', id: 'abcdefgh', x: 1.25, z: -2 }, count = { t: 'count', n: 3 };
  ob.push(a, record(move)); ob.push(a, record(count)); ob.push(b, record({ t: 'pong' }));
  assert.equal(ob.pending(a), 2);
  assert.equal(sent.length, 0, '还没到时间，不发');
  ob.flushAll();
  assert.equal(sent.length, 2, '每个连接一帧');
  const [, da, na] = sent.find((s) => s[0] === a);
  assert.equal(na, 2);
  assert.deepEqual(decode(da, true), [move, count]);
  assert.deepEqual(decode(sent.find((s) => s[0] === b)[1], true), [{ t: 'pong' }]);
  ob.flushAll();
  assert.equal(sent.length, 2, '空的不发');
});

test('发送队列：flushAll 回传这一轮排最久的那笔等了多久', () => {
  let t = 0;
  const ob = createOutbox(() => {}, () => t);
  ob.push('a', jsonRecord('{}')); t = 30; ob.push('b', jsonRecord('{}')); ob.push('a', jsonRecord('{}')); t = 100;
  assert.equal(ob.flushAll(), 100, 'a 的第一笔从 0 等到 100');
  assert.equal(ob.flushAll(), 0, '空的');
});

test('发送队列：flush 一个连接只发它的；drop 丢掉；flushAll 里再 push 的排到下一轮', () => {
  const sent = [];
  const r1 = jsonRecord('{"t":"1"}'), r2 = jsonRecord('{"t":"2"}'), rx = jsonRecord('{"t":"x"}'), ry = jsonRecord('{"t":"y"}');
  let ob;
  ob = createOutbox((key, data) => { sent.push([key, decode(data, true)[0].t]); if (key === 'a' && data === r1) ob.push('a', r2); });
  ob.push('a', r1); ob.push('b', rx); ob.push('c', ry);
  ob.flush('a');
  assert.deepEqual(sent, [['a', '1']]);
  assert.equal(ob.pending('a'), 1, 'write 里 push 的留在队列');
  ob.drop('c');
  ob.flushAll();
  assert.deepEqual(sent, [['a', '1'], ['b', 'x'], ['a', '2']]);
});

test('线上格式：测试向量（服务器、浏览器、压测程序共用 shared/wire.js，改格式要改这里）', () => {
  // move：类型 1、id 长度 8、"abcdefgh"、x = 125 公分、z = -200 公分（大端）
  assert.equal(hex(record({ t: 'ev', a: 'move', id: 'abcdefgh', x: 1.25, z: -2 })), '0108' + '6162636465666768' + '0000007d' + 'ffffff38');
  // leave：类型 3、id
  assert.equal(hex(record({ t: 'ev', a: 'leave', id: 'ab' })), '03026162');
  // join：类型 2、id、seat 300、color 5、n 1234、旗标（静坐 1 + 暂离 2）、x z dx dz
  const p = { id: 'ab', seat: 300, color: 5, n: 1234, sitting: true, away: true, x: 0.01, z: -0.01, dx: 10, dz: -10.5 };
  assert.equal(hex(record({ t: 'ev', a: 'join', p })), '0202' + '6162' + '012c' + '05' + '04d2' + '03' + '00000001' + 'ffffffff' + '000003e8' + 'fffffbe6');
  // join 带层（#137）：层 2 放在旗标的第 2、3 位（3 | 2 << 2 = 0b1011）
  assert.equal(hex(record({ t: 'ev', a: 'join', p, l: 2 })), '0202' + '6162' + '012c' + '05' + '04d2' + '0b' + '00000001' + 'ffffffff' + '000003e8' + 'fffffbe6');
  // tier：类型 5、id、层
  assert.equal(hex(record({ t: 'ev', a: 'tier', id: 'ab', l: 1 })), '0502' + '6162' + '01');
  for (const o of [{ t: 'ev', a: 'join', p, l: 1 }, { t: 'ev', a: 'tier', id: 'ab', l: 0 }]) assert.deepEqual(decode(record(o)), [o], '拆开后一样');
  assert.equal(record({ t: 'ev', a: 'join', p, l: 0 })[0], REC.JSON, '近处的 join 不写 l；写了 0 就照 JSON 发（意思不变）');
  // JSON：类型 0、u32 长度、UTF-8
  assert.equal(hex(jsonRecord('{"t":"pong"}')), '00' + '0000000c' + Buffer.from('{"t":"pong"}').toString('hex'));
  assert.equal(REC.MOVE, 1);
  // crowd（#116，PROTOCOL 19）：类型 6、格子 200 公分、旗标（小格式 2）、2 格、每格 i8 cx、i8 cz、u8 n、u8 a
  assert.equal(hex(record({ t: 'crowd', s: 2, c: [[1, -2, 3, 1], [-128, 127, 255, 0]] })), '06' + '00c8' + '02' + '0002' + '01fe0301' + '807fff00');
  // 放不进小格式（cx 200、n 300）：每格 i16、i16、u16、u16；full 是旗标 1
  assert.equal(hex(record({ t: 'crowd', s: 1.5, full: true, c: [[200, -3, 300, 2]] })), '06' + '0096' + '01' + '0001' + '00c8fffd012c0002');
  assert.equal(hex(record({ t: 'crowd', s: 2, full: true, c: [] })), '06' + '00c8' + '03' + '0000');
});

test('线上格式：远处人群用紧凑的记录 6，拆开和原来一样；放不进的照 JSON（#116）', () => {
  const ok = [{ t: 'crowd', s: 2, c: [[0, 0, 1, 0], [-40, 33, 12, 5]] }, { t: 'crowd', s: 2.5, full: true, c: [[1000, -1000, 9000, 9000]] }, { t: 'crowd', s: 2, full: true, c: [] }];
  for (const o of ok) { const r = record(o); assert.equal(r[0], REC.CROWD); assert.deepEqual(decode(r), [o]); }
  const big = { t: 'crowd', s: 2, c: Array.from({ length: 500 }, (_, i) => [i % 50 - 25, Math.floor(i / 50) - 5, 1 + (i % 7), i % 3]) };
  assert.ok(record(big).length < JSON.stringify(big).length / 2.5, `500 格：${record(big).length} 字节，JSON ${JSON.stringify(big).length}`);
  assert.deepEqual(decode(record(big)), [big]);
  for (const o of [{ t: 'crowd', s: 2, c: [[0.5, 0, 1, 0]] }, { t: 'crowd', s: 2, c: [[0, 0, -1, 0]] }, { t: 'crowd', s: 2, full: false, c: [] }, { t: 'crowd', s: 0.001, c: [] }, { t: 'crowd', s: 2, c: [[0, 0, 1]] }, { t: 'crowd', s: 2, c: [], x: 1 }]) {
    const r = record(o); assert.equal(r[0], REC.JSON, JSON.stringify(o) + '：照 JSON'); assert.deepEqual(decode(r), [o]);
  }
  const r = record(ok[1]); assert.deepEqual(decode(r.subarray(0, r.length - 1)), [], '截断的丢掉');
  assert.deepEqual(decode(concat([record(ok[0]), record({ t: 'ev', a: 'leave', id: 'ab' })])), [ok[0], { t: 'ev', a: 'leave', id: 'ab' }], '后面的记录照样拆得开');
});

test('线上格式：拆开后和原来的对象完全一样；放不进紧凑格式的用 JSON，意思不变', () => {
  const msgs = [
    { t: 'ev', a: 'move', id: 'k3j9x0aa', x: -13.9, z: 16 },
    { t: 'ev', a: 'leave', id: 'k3j9x0aa' },
    { t: 'ev', a: 'join', p: { id: 'zz', seat: 0, color: 0, n: 0, sitting: false, away: false, x: 0, z: 0, dx: 0, dz: 0 } },
    { t: 'ev', a: 'join', p: { id: 'zz', seat: 7, color: 1, n: 2, sitting: false, away: false, x: 1, z: 2, dx: 3, dz: 4, act: { a: 'bow', t0: 5, to: 'q' } } }, // 带 act：JSON
    { t: 'ev', a: 'move', id: 'zz', x: 1.234, z: 0 }, // 不是公分：JSON
    { t: 'ev', a: 'move', id: 'zz', x: 1, z: 0, extra: 1 }, // 多了栏位：JSON
    { t: 'ev', a: 'move', id: '静', x: 1, z: 0 }, // id 不是 ASCII：JSON
    { t: 'snapshot', you: 'x', people: [], 名: '静山寺' },
    { t: 'count', n: 1000 },
  ];
  const recs = msgs.map((m) => record(m));
  assert.deepEqual(recs.map((r) => r[0]), [REC.MOVE, REC.LEAVE, REC.JOIN, REC.JSON, REC.JSON, REC.JSON, REC.JSON, REC.JSON, REC.JSON]);
  assert.deepEqual(decode(concat(recs), true), msgs);
  assert.ok(record(msgs[0]).length <= JSON.stringify(msgs[0]).length / 3, `move ${record(msgs[0]).length} 字节，JSON ${JSON.stringify(msgs[0]).length} 字节：最多三分之一`);
  // Node 的 Buffer（可能在共用的大缓冲区里，byteOffset 不是 0）也拆得开
  const pooled = Buffer.concat([Buffer.alloc(7), Buffer.from(concat(recs))]).subarray(7);
  assert.deepEqual(decode(pooled, true), msgs);
  // ArrayBuffer（浏览器 binaryType = 'arraybuffer'）
  const ab = concat(recs).slice().buffer;
  assert.deepEqual(decode(ab, true), msgs);
});

test('线上格式：动作（合掌、鞠躬）用紧凑的记录 4，拆开和原来一样（#72 第十一次）', () => {
  // 测试向量：类型 4、动作名 "bow"、by "ab"、t0 = 1000（f64）、旗标 3（有 to、back）、to "cd"
  assert.equal(hex(record({ t: 'ev', a: 'bow', by: 'ab', t0: 1000, to: 'cd', back: true })), '04' + '03626f77' + '026162' + '408f400000000000' + '03' + '026364');
  const msgs = [
    { t: 'ev', a: 'gassho', by: 'k3j9x0aa', t0: 1764183000123 },
    { t: 'ev', a: 'bow', by: 'k3j9x0aa', t0: 1764183000456, to: 'zz000001', back: false },
    { t: 'ev', a: 'bow', by: 'a', t0: 0, to: 'b', back: true },
    { t: 'ev', a: 'bow', by: 'a', t0: 1.5 },                 // t0 不是整数：JSON
    { t: 'ev', a: 'bow', by: 'a', t0: 5, to: 'b' },          // 有 to 没有 back：JSON
    { t: 'ev', a: 'incense', item: { id: 'x', at: 1 }, t0: 5 }, // 供奉物：JSON
  ];
  const recs = msgs.map((m) => record(m));
  assert.deepEqual(recs.map((r) => r[0]), [REC.ACT, REC.ACT, REC.ACT, REC.JSON, REC.JSON, REC.JSON]);
  assert.deepEqual(decode(concat(recs), true), msgs);
  assert.ok(record(msgs[1]).length < JSON.stringify(msgs[1]).length / 2.5, `鞠躬 ${record(msgs[1]).length} 字节，JSON ${JSON.stringify(msgs[1]).length}`);
  // 截断的动作记录丢掉，前面拆好的照样回传
  const cut = record(msgs[1]);
  assert.deepEqual(decode(concat([recs[0], cut.subarray(0, cut.length - 4)]), true), [msgs[0]]);
});

test('线上格式：文字消息照旧（bye）；坏的、截断的丢掉，前面拆好的照样回传', () => {
  assert.deepEqual(decode('{"t":"bye","reason":"version"}'), [{ t: 'bye', reason: 'version' }]);
  assert.deepEqual(decode(Buffer.from('{"t":"bye","reason":"full"}'), false), [{ t: 'bye', reason: 'full' }]);
  assert.deepEqual(decode('not json'), []);
  assert.deepEqual(decode('[1,null,{"t":"ok"}]'), [{ t: 'ok' }]);
  const good = record({ t: 'ev', a: 'leave', id: 'ab' }), move = record({ t: 'ev', a: 'move', id: 'cd', x: 1, z: 2 });
  assert.deepEqual(decode(concat([good, move.subarray(0, move.length - 3)]), true), [{ t: 'ev', a: 'leave', id: 'ab' }], '截断的 move 丢掉');
  assert.deepEqual(decode(concat([good, Uint8Array.of(99, 1, 2)]), true), [{ t: 'ev', a: 'leave', id: 'ab' }], '不认得的类型：停下');
  assert.deepEqual(decode(concat([jsonRecord('[1]'), good]), true), [{ t: 'ev', a: 'leave', id: 'ab' }], 'JSON 不是对象就略过，后面照样拆');
  assert.deepEqual(decode(new Uint8Array(0), true), []);
});

test('线上格式：编码不另外新建暂存（#72 第二十次），边界值照样往返：负的坐标、最大的座位和名字、长 id、大的 t0', () => {
  const big = 'x'.repeat(64);
  const cases = [
    { t: 'ev', a: 'move', id: big, x: -21474836.47, z: 21474836.47 },
    { t: 'ev', a: 'join', p: { id: 'ab', seat: 65535, color: 255, n: 65535, sitting: true, away: true, x: -0.01, z: 0, dx: -123.45, dz: 99.99 }, l: 2 },
    { t: 'ev', a: 'tier', id: big, l: 0 },
    { t: 'ev', a: 'bow', by: 'ab', t0: Number.MAX_SAFE_INTEGER, to: big, back: false },
  ];
  for (const o of cases) { const r = record(o); assert.notEqual(r[0], REC.JSON, o.a); assert.deepEqual(decode(r), [o]); }
  assert.equal(record({ t: 'ev', a: 'move', id: 'x'.repeat(65), x: 1, z: 1 })[0], REC.JSON, 'id 太长就用 JSON');
  assert.equal(record({ t: 'ev', a: 'move', id: 'ab', x: 21474836.48, z: 1 })[0], REC.JSON, '坐标放不进 int32 就用 JSON');
});
