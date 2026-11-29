// #282：运营统计本身的耗时（微基准）：每个 10 秒窗口一次 activity() + window()，满 opstats.ms 时 aggregate + JSON + 写一行
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const R = process.argv[2]; const { activity, createOpStats } = await import(R + '/server/opstats.js');
const acts = ['worship', 'bow', 'gassho', 'bell', 'beads'];
const roomOf = (n) => { const people = new Map(); for (let i = 0; i < n; i++) { const k = i % 10; people.set(i, { online: k !== 9, away: k === 8, sitting: k === 7, x: i % 97, z: i % 89, dx: k < 3 ? i % 97 + 5 : i % 97, dz: i % 89, mt: k < 3 ? 1e9 - 500 : 0, act: k === 6 ? { a: acts[i % 5], t0: 1e9 - 100 } : null }); }
  return { people, actions: Object.fromEntries(acts.map((a) => [a, { dur: 3000 }])) }; };
const keys = (p, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [p + i, { n: 50, totalMs: 12.3, max: 1.2, p99: 0.9 }]));
const win = () => ({ windowSec: 10, cpuPct: 55, loopMs: { p50: 1, p99: 12, max: 40 }, msgsInPerSec: 900, msgsOutPerSec: 9000, framesOutPerSec: 20000, bytesOutPerSec: 5e6, slowKicked: 0, host: { busyPct: 60, stealPct: 1 }, near: { skippedPct: 3 },
  timings: keys('t', 18), kinds: Object.fromEntries(Array.from({ length: 16 }, (_, i) => ['k' + i, { n: 1000, bytes: 50000 }])), counts: Object.fromEntries(Array.from({ length: 25 }, (_, i) => ['c' + i, 7])) });
const ms = (f, reps) => { for (let i = 0; i < 20; i++) f(); const t = process.hrtime.bigint(); for (let i = 0; i < reps; i++) f(); return Number(process.hrtime.bigint() - t) / 1e6 / reps; };
for (const n of [1000, 2000, 5000, 10000]) {
  const room = roomOf(n);
  const a = ms(() => activity(room, 1e9), 200);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'opb-')); let t = Date.parse('2026-11-29T00:00:00Z');
  const s = createOpStats({ dir, ms: 60000, source: 'loadtest', now: () => t, meta: () => ({ sha: 'x', cfgRev: 'y', seats: 1000, machine: {} }),
    sample: () => ({ ...activity(room, 1e9), connections: n, watchers: 0, queue: 0, leases: 0, regions: { hall: 100, lecture1: 20 }, aoi: 'worker', memMB: { rss: 1, heap: 1 } }) });
  // 每个窗口（不写）与写的那个窗口分开量
  let wNo = 0, wYes = 0, reps = 300;
  for (let i = 0; i < reps; i++) { const t0 = process.hrtime.bigint(); t += 10000; s.window(win(), t - 10000, t); const d = Number(process.hrtime.bigint() - t0) / 1e6; if ((i + 1) % 6 === 0) wYes += d; else wNo += d; }
  await s.flushed(); s.stopSync();
  const line = fs.readFileSync(fs.readdirSync(dir).map((f) => path.join(dir, f)).find((f) => f.endsWith('.jsonl')), 'utf8').split('\n')[0];
  console.log(JSON.stringify({ n, activityMs: +a.toFixed(3), windowMs: +(wNo / (reps * 5 / 6)).toFixed(3), writeWindowMs: +(wYes / (reps / 6)).toFixed(3), lineBytes: line.length, perMinMs: +((wNo / (reps * 5 / 6)) * 5 + wYes / (reps / 6)).toFixed(2) }));
  fs.rmSync(dir, { recursive: true });
}
