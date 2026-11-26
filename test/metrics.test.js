import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMetrics, summary, RESOLUTION_MS } from '../server/metrics.js';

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
