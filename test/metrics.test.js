import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMetrics, summary, wireBytes, RESOLUTION_MS } from '../server/metrics.js';

test('wireBytes：估计一帧在线上的字节（WebSocket + TLS + TCP/IP 封包开销）', () => {
  assert.equal(wireBytes(70), 70 + 2 + 22 + 52, '小帧：一个封包');
  assert.equal(wireBytes(200), 200 + 4 + 22 + 52, '126 字节以上 WebSocket 标头 4 字节');
  assert.equal(wireBytes(3000), 3000 + 4 + 22 + 3 * 52, '超过一个封包装得下的，每个封包都有标头');
  assert.ok(wireBytes(70) / 70 > 2, '一帧一条小消息：开销比内容还多（所以要合并）');
});

test('按消息类型记条数和字节；转发给 n 个人算 n 份', () => {
  const m = createMetrics({ windowMs: 60_000 });
  try {
    m.kind('move', 50, 60); m.kind('move', 50); m.kind('join', 150);
    m.roll();
    const k = m.report().kinds;
    assert.deepEqual(Object.keys(k), ['move', 'join'], '字节多的排前面');
    assert.ok(Math.abs(k.move.bytesPerSec / k.move.perSec - 50) < 0.5, '每条 50 字节');
    assert.ok(Math.abs(k.move.perSec / k.join.perSec - 61) < 1, 'move 61 条、join 1 条');
  } finally { m.stop(); }
});

test('summary：次数、p50 / p99 / max、合计', () => {
  const a = Array.from({ length: 100 }, (_, i) => i + 1); // 1..100
  assert.deepEqual(summary(a), { n: 100, p50: 51, p99: 100, max: 100, totalMs: 5050 });
  assert.deepEqual(summary([2.345]), { n: 1, p50: 2.35, p99: 2.35, max: 2.35, totalMs: 2.35 });
});

test('/health 的各项耗时、帧数、名单重算；事件循环延迟已减掉取样间隔（#63）', () => {
  const m = createMetrics({ windowMs: 60_000 });
  try {
    m.time('handle', 1); m.time('handle', 3); m.time('flush', 0.5);
    m.near(4, 10);
    m.out(100, 3); m.out(50); // 一帧合并 3 条、一帧 1 条
    m.roll();
    const r = m.report();
    assert.deepEqual(r.timings.handle, { n: 2, p50: 3, p99: 3, max: 3, totalMs: 4 });
    assert.equal(r.timings.flush.n, 1);
    assert.equal(r.timings.near.totalMs, 4, 'near() 也算进耗时');
    assert.equal(r.near.maxMs, 4);
    assert.ok(r.msgsOutPerSec > r.framesOutPerSec, '消息数 4、帧数 2');
    assert.ok(r.loopMs.p50 >= 0 && r.loopMs.p50 < RESOLUTION_MS, `减掉取样间隔后不应该还有约 ${RESOLUTION_MS} ms 的底数：${r.loopMs.p50}`);
    m.roll();
    assert.deepEqual(m.report().timings, {}, '下一个窗口从零开始');
  } finally { m.stop(); }
});
