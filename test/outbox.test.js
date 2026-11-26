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
  // JSON：类型 0、u32 长度、UTF-8
  assert.equal(hex(jsonRecord('{"t":"pong"}')), '00' + '0000000c' + Buffer.from('{"t":"pong"}').toString('hex'));
  assert.equal(REC.MOVE, 1);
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
