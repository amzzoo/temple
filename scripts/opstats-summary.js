#!/usr/bin/env node
// 运营统计的每日短汇总（#282）：读 DATA_DIR/opstats 的 JSONL，每天一段：有几行、覆盖了多少时间、人数、活动比例、CPU、事件次数。
// 只在本机读档案，不连网络。真的访客（live）和压测（loadtest）分开算，不混在一起。
//   node scripts/opstats-summary.js /var/lib/jingshan/opstats [--days 7] [--json]
import fs from 'node:fs';
import path from 'node:path';

export function summarize(records) {
  const out = {};
  for (const r of records) {
    const k = `${r.end ? new Date(r.end).toISOString().slice(0, 10) : '?'} ${r.source}`;
    const d = out[k] || (out[k] = { day: k.split(' ')[0], source: r.source, records: 0, partial: 0, sec: 0, epochs: new Set(), shas: new Set(), onlineMax: 0, onlineSum: 0, samples: 0, moving: 0, sitting: 0, away: 0, cpuSec: 0, cpuMax: 0, stealMax: 0, loopP99Max: 0, counts: {} });
    d.records++; if (r.partial) d.partial++; d.sec += r.sec || 0; d.epochs.add(r.epoch); if (r.sha) d.shas.add(r.sha.slice(0, 7));
    const a = r.at || {};
    if (a.online) { d.onlineMax = Math.max(d.onlineMax, a.online.max); d.onlineSum += a.online.mean * (a.samples || 1); d.samples += a.samples || 1; }
    for (const k of ['moving', 'sitting', 'away']) if (a[k]) d[k] += a[k].mean * (a.samples || 1);
    d.cpuSec += ((r.cpuPct || 0) * (r.sec || 0)) / 100; d.cpuMax = Math.max(d.cpuMax, r.cpuPctMax || 0);
    d.stealMax = Math.max(d.stealMax, r.host?.stealPctMax || 0);
    d.loopP99Max = Math.max(d.loopP99Max, ...(r.loopP99s || []).filter((x) => typeof x === 'number'));
    for (const [k, n] of Object.entries(r.counts || {})) d.counts[k] = (d.counts[k] || 0) + n;
  }
  return Object.values(out).sort((a, b) => (a.day + a.source < b.day + b.source ? -1 : 1)).map((d) => {
    const pct = (x) => (d.onlineSum ? +((100 * x) / d.onlineSum).toFixed(1) : null);
    return { day: d.day, source: d.source, records: d.records, partial: d.partial, coveragePct: +((100 * d.sec) / 86400).toFixed(1), restarts: d.epochs.size - 1, shas: [...d.shas],
      onlineMean: d.samples ? +(d.onlineSum / d.samples).toFixed(1) : 0, onlineMax: d.onlineMax, movingPct: pct(d.moving), sittingPct: pct(d.sitting), awayPct: pct(d.away),
      cpuMeanPct: d.sec ? +((100 * d.cpuSec) / d.sec).toFixed(1) : 0, cpuMaxPct: d.cpuMax, stealMaxPct: d.stealMax, loopP99MaxMs: d.loopP99Max, counts: d.counts };
  });
}

export function read(dir, days = 7) {
  const files = fs.readdirSync(dir).filter((n) => /^opstats-\d{4}-\d{2}-\d{2}\.jsonl$/.test(n)).sort().slice(-days);
  const recs = []; let bad = 0;
  for (const n of files) for (const l of fs.readFileSync(path.join(dir, n), 'utf8').split('\n')) { if (!l) continue; try { recs.push(JSON.parse(l)); } catch { bad++; } } // 坏行（例如断电写了一半）跳过、数出来
  return { recs, bad, files };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), dir = a.find((x) => !x.startsWith('--')) || 'data/opstats';
  const days = Number(a[a.indexOf('--days') + 1]) || 7;
  const { recs, bad, files } = read(dir, days), s = summarize(recs);
  if (a.includes('--json')) console.log(JSON.stringify({ files, bad, days: s }, null, 2));
  else {
    console.log(`${dir}：${files.length} 个文件、${recs.length} 行${bad ? `、${bad} 行坏的（跳过）` : ''}`);
    if (!s.length) console.log('还没有记录');
    for (const d of s) {
      console.log(`\n${d.day} ${d.source}：${d.records} 行（覆盖一天的 ${d.coveragePct}%${d.restarts ? `，重启 ${d.restarts} 次` : ''}，版本 ${d.shas.join(' ') || '不明'}）`);
      console.log(`  在线 平均 ${d.onlineMean}、最多 ${d.onlineMax}；走动 ${d.movingPct}%、静坐 ${d.sittingPct}%、暂离 ${d.awayPct}%（占在线的）`);
      console.log(`  CPU 平均 ${d.cpuMeanPct}%、最高 ${d.cpuMaxPct}%（占一个核）；steal 最高 ${d.stealMaxPct}%；事件循环 p99 最高 ${d.loopP99MaxMs} ms`);
      const top = Object.entries(d.counts).sort((x, y) => y[1] - x[1]).slice(0, 12).map(([k, n]) => `${k} ${n}`).join('、');
      console.log(`  事件：${top || '没有'}`);
    }
  }
}
