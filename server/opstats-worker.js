// 运营统计的每日汇总放在另一个线程算（#282 第四步）：30 天的档案最多 64 MB，在主线程读、拆 JSON 会卡住事件循环。
// 一次读一个档案、汇总完就丢掉那些记录，记忆体只要一天份的量。只读档案，不写、不连网络。
import { parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { summarize } from '../scripts/opstats-summary.js';

const { dir, days } = workerData;
const DAY_RE = /^opstats-\d{4}-\d{2}-\d{2}\.jsonl$/;
// 目录不存在 = 还没有档案；单一个档案在读的时候不见了（保留规则删掉最旧的）= 跳过那一个、数出来，其他照算（#296 Codex）
function run() {
  let files = [];
  try { files = fs.readdirSync(dir).filter((n) => DAY_RE.test(n)).sort().slice(-days); }
  catch (e) { if (e.code !== 'ENOENT') return { ok: false, error: e.message }; }
  let bad = 0, records = 0; const out = [], read = [], missing = [];
  for (const n of files) {
    let text;
    try { text = fs.readFileSync(path.join(dir, n), 'utf8'); } catch (e) { if (e.code === 'ENOENT') { missing.push(n); continue; } return { ok: false, error: e.message }; }
    const recs = [];
    for (const l of text.split('\n')) { if (!l) continue; try { recs.push(JSON.parse(l)); } catch { bad++; } }
    records += recs.length; out.push(...summarize(recs)); read.push(n);
  }
  return { ok: true, files: read, missing, bad, records, days: out };
}
let r;
try { r = run(); } catch (e) { r = { ok: false, error: e.message }; }
parentPort.postMessage(r);
