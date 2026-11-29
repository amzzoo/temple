// 运营统计的每日汇总放在另一个线程算（#282 第四步）：30 天的档案最多 64 MB，在主线程读、拆 JSON 会卡住事件循环。
// 一次读一个档案、汇总完就丢掉那些记录，记忆体只要一天份的量。只读档案，不写、不连网络。
import { parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { summarize } from '../scripts/opstats-summary.js';

const { dir, days } = workerData;
const DAY_RE = /^opstats-\d{4}-\d{2}-\d{2}\.jsonl$/;
try {
  const files = fs.readdirSync(dir).filter((n) => DAY_RE.test(n)).sort().slice(-days);
  let bad = 0, records = 0; const out = [];
  for (const n of files) {
    const recs = [];
    for (const l of fs.readFileSync(path.join(dir, n), 'utf8').split('\n')) { if (!l) continue; try { recs.push(JSON.parse(l)); } catch { bad++; } }
    records += recs.length; out.push(...summarize(recs));
  }
  parentPort.postMessage({ ok: true, files, bad, records, days: out });
} catch (e) {
  parentPort.postMessage(e.code === 'ENOENT' ? { ok: true, files: [], bad: 0, records: 0, days: [] } : { ok: false, error: e.message });
}
