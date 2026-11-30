// 静山寺 · 兴趣范围的副本（#122 第 2 步，在另一个核上跑）：照主线程送来的操作改位置和名单、重建索引，再重算这一批观看者。见 server/aoi.js
import { parentPort, workerData } from 'node:worker_threads';
import { Interest } from './interest.js';

const it = new Interest({ ...workerData, reverse: false }); // 副本只算名单，不转发事件：不用反向索引（#72 第二十七次）
it.tm = { near: 0, outer: 0 }; // 分项计时（#282 第二步）：近处名单、名单外两层各花多少；每个观看者量一次，不在每个关系上量
parentPort.on('message', ({ seq, ops, viewers, now }) => {
  const t0 = performance.now();
  it.replay(ops);
  const t1 = performance.now(); it.tm.near = 0; it.tm.outer = 0;
  const s0 = it.stats.skipped, i0 = it.stats.idle, diffs = viewers.length ? it.update(viewers, now) : [];
  const t2 = performance.now();
  parentPort.postMessage({ seq, diffs, n: viewers.length, skipped: it.stats.skipped - s0, idle: it.stats.idle - i0, ms: t2 - t0, t: { replay: t1 - t0, update: t2 - t1, near: it.tm.near, outer: it.tm.outer } });
});
