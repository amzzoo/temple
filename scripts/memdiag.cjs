// 压测用的内存诊断（#72 第二十次，维护者 2026-11-28 12:30）：用 NODE_OPTIONS=--require 载入，主线程和名单 worker 各跑一份。
// 不改服务器程序。环境变量：
//   MEMDIAG_DIR       输出目录（必须）
//   MEMDIAG_MS        每隔多少毫秒记一笔（默认 10000）：memoryUsage、v8 heap 统计、各 space、这段时间的 GC 次数和时间
//   MEMDIAG_HEAP      "从秒-到秒"（以本 isolate 启动起算）：这段时间开 V8 的取样 heap profiler，连 GC 收掉的也算（= 分配热点），到点写 .heapprofile
//   MEMDIAG_HEAP_INT  取样间隔（字节，默认 32768）
//   MEMDIAG_SNAP      触发文件：出现后每个 isolate 写一份完整的 heap snapshot（只在内存够的隔离环境用；内含访客 token，不外传）
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const v8 = require('node:v8');
const { PerformanceObserver, constants } = require('node:perf_hooks');
const wt = require('node:worker_threads');

const dir = process.env.MEMDIAG_DIR;
if (dir) {
  fs.mkdirSync(dir, { recursive: true });
  const who = wt.isMainThread ? 'main' : `worker${wt.threadId}`;
  const t0 = Date.now();
  const out = path.join(dir, `${who}-${process.pid}.jsonl`);
  const write = (o) => { try { fs.appendFileSync(out, JSON.stringify(o) + '\n'); } catch {} };
  const kinds = { [constants.NODE_PERFORMANCE_GC_MINOR]: 'minor', [constants.NODE_PERFORMANCE_GC_MAJOR]: 'major', [constants.NODE_PERFORMANCE_GC_INCREMENTAL]: 'incr', [constants.NODE_PERFORMANCE_GC_WEAKCB]: 'weak' };
  let gc = {};
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      const k = kinds[e.detail?.kind ?? e.kind] || 'other';
      const g = gc[k] || (gc[k] = { n: 0, ms: 0, max: 0 });
      g.n++; g.ms += e.duration; if (e.duration > g.max) g.max = e.duration;
    }
  }).observe({ entryTypes: ['gc'] });
  const MB = (x) => +(x / 1048576).toFixed(2);
  const sample = () => {
    const m = process.memoryUsage(), h = v8.getHeapStatistics();
    const sp = {};
    for (const s of v8.getHeapSpaceStatistics()) sp[s.space_name.replace(/_space$/, '')] = MB(s.space_used_size);
    for (const g of Object.values(gc)) { g.ms = +g.ms.toFixed(1); g.max = +g.max.toFixed(1); }
    write({ t: +((Date.now() - t0) / 1000).toFixed(1), who, rss: MB(m.rss), heapUsed: MB(m.heapUsed), heapTotal: MB(m.heapTotal), external: MB(m.external), arrayBuffers: MB(m.arrayBuffers),
      malloced: MB(h.malloced_memory), peakMalloced: MB(h.peak_malloced_memory), heapLimit: MB(h.heap_size_limit), contexts: h.number_of_native_contexts, spaces: sp, gc });
    gc = {};
  };
  setInterval(sample, +process.env.MEMDIAG_MS || 10000).unref();

  const m = /^(\d+)-(\d+)$/.exec(process.env.MEMDIAG_HEAP || '');
  if (m) {
    const inspector = require('node:inspector');
    const s = new inspector.Session();
    s.connect();
    const post = (method, params) => new Promise((ok, no) => s.post(method, params || {}, (err, r) => (err ? no(err) : ok(r))));
    setTimeout(() => {
      post('HeapProfiler.startSampling', { samplingInterval: +process.env.MEMDIAG_HEAP_INT || 32768, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true })
        .then(() => write({ t: +((Date.now() - t0) / 1000).toFixed(1), who, heapSampling: 'start' }), (e) => write({ who, heapSamplingError: String(e) }));
      setTimeout(() => {
        post('HeapProfiler.stopSampling').then(({ profile }) => {
          fs.writeFileSync(path.join(dir, `${who}-${process.pid}.heapprofile`), JSON.stringify(profile));
          write({ t: +((Date.now() - t0) / 1000).toFixed(1), who, heapSampling: 'written' });
        }, (e) => write({ who, heapSamplingError: String(e) }));
      }, (+m[2] - +m[1]) * 1000).unref();
    }, +m[1] * 1000).unref();
  }

  const snap = process.env.MEMDIAG_SNAP;
  if (snap) {
    let done = false;
    setInterval(() => {
      if (done || !fs.existsSync(snap)) return;
      done = true;
      const a = Date.now();
      const f = v8.writeHeapSnapshot(path.join(dir, `${who}-${process.pid}.heapsnapshot`));
      write({ t: +((Date.now() - t0) / 1000).toFixed(1), who, snapshot: path.basename(f), ms: Date.now() - a });
    }, 1000).unref();
  }
}
