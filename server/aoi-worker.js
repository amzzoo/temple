// 静山寺 · 兴趣范围的副本（#122 第 2 步，在另一个核上跑）：照主线程送来的操作改位置和名单、重建索引，再重算这一批观看者。见 server/aoi.js
import { parentPort, workerData } from 'node:worker_threads';
import { Interest } from './interest.js';

const it = new Interest(workerData);
parentPort.on('message', ({ seq, ops, viewers, now }) => {
  const t0 = performance.now();
  it.replay(ops);
  const s0 = it.stats.skipped, diffs = viewers.length ? it.update(viewers, now) : [];
  parentPort.postMessage({ seq, diffs, n: viewers.length, skipped: it.stats.skipped - s0, ms: performance.now() - t0 });
});
