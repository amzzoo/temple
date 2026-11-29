#!/usr/bin/env node
// 运营统计的每日短汇总（#282）：读 DATA_DIR/opstats 的 JSONL，每天一段：有几行、覆盖了多少时间、人数、活动比例、CPU、事件次数。
// 只在本机读档案，不连网络。真的访客（live）和压测（loadtest）分开算，不混在一起。
// 人数分段（#282 第三步）：每一行（预设一分钟，关机时的可能不满）照那一行的平均在线人数归到一段，分钟数照每行实际的秒数加起来（#292 Codex），每段的 CPU、事件循环、每人下行和每人上行消息，
// 用来看「几个人、在做什么」对应多少成本（同一台机器、同一个版本才好比，所以每段也列版本）。
//   node scripts/opstats-summary.js /var/lib/jingshan/opstats [--days 7] [--json]
import fs from 'node:fs';
import path from 'node:path';

export const BANDS = [0, 1, 10, 100, 500, 1000, 2000, 5000];
export const bandOf = (n) => { let b = 0; for (const x of BANDS) if (n >= x) b = x; return b; };
const bandName = (b) => { const i = BANDS.indexOf(b), hi = BANDS[i + 1]; return b === 0 ? '0' : hi ? `${b}–${hi - 1}` : `${b}+`; };

function bands(recs) {
  const by = new Map();
  for (const r of recs) {
    const on = r.at?.online?.mean ?? 0, b = bandOf(on), sec = r.sec || 0;
    const d = by.get(b) || { band: bandName(b), min: b, records: 0, sec: 0, cpuSec: 0, loopP99Max: 0, personSec: 0, bytesOut: 0, msgsIn: 0, moving: 0, sitting: 0, samples: 0, shas: new Set() };
    by.set(b, d);
    d.records++; d.sec += sec; d.cpuSec += ((r.cpuPct || 0) * sec) / 100; d.personSec += on * sec; d.bytesOut += r.bytesOut || 0; d.msgsIn += r.msgsIn || 0;
    d.loopP99Max = Math.max(d.loopP99Max, ...(r.loopP99s || []).filter((x) => typeof x === 'number'));
    if (on) { d.moving += (r.at?.moving?.mean || 0) * sec; d.sitting += (r.at?.sitting?.mean || 0) * sec; }
    if (r.sha) d.shas.add(r.sha.slice(0, 7));
  }
  return [...by.values()].sort((a, b) => a.min - b.min).map((d) => ({
    band: d.band, records: d.records, minutes: +(d.sec / 60).toFixed(1), cpuMeanPct: d.sec ? +((100 * d.cpuSec) / d.sec).toFixed(1) : 0, loopP99MaxMs: d.loopP99Max,
    onlineMean: d.sec ? +(d.personSec / d.sec).toFixed(1) : 0,
    // 每人：除以「人 × 秒」，没有人的那段是 null（不是 0：空寺也在发，例如人数、钟声）
    downKBps: d.personSec ? +(d.bytesOut / d.personSec / 1024).toFixed(2) : null, upMsgPerSec: d.personSec ? +(d.msgsIn / d.personSec).toFixed(2) : null,
    movingPct: d.personSec ? +((100 * d.moving) / d.personSec).toFixed(1) : null, sittingPct: d.personSec ? +((100 * d.sitting) / d.personSec).toFixed(1) : null,
    shas: [...d.shas],
  }));
}

export function summarize(records) {
  const out = {};
  for (const r of records) {
    const k = `${r.end ? new Date(r.end).toISOString().slice(0, 10) : '?'} ${r.source}`;
    const d = out[k] || (out[k] = { day: k.split(' ')[0], source: r.source, recs: [], records: 0, partial: 0, sec: 0, epochs: new Set(), shas: new Set(), onlineMax: 0, onlineSum: 0, samples: 0, moving: 0, sitting: 0, away: 0, cpuSec: 0, cpuMax: 0, stealMax: 0, loopP99Max: 0, counts: {} });
    d.recs.push(r); d.records++; if (r.partial) d.partial++; d.sec += r.sec || 0; d.epochs.add(r.epoch); if (r.sha) d.shas.add(r.sha.slice(0, 7));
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
      cpuMeanPct: d.sec ? +((100 * d.cpuSec) / d.sec).toFixed(1) : 0, cpuMaxPct: d.cpuMax, stealMaxPct: d.stealMax, loopP99MaxMs: d.loopP99Max, counts: d.counts, bands: bands(d.recs) };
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
      console.log(`  在线 平均 ${d.onlineMean}、最多 ${d.onlineMax}；` + (d.movingPct == null ? '没有人在线' : `走动 ${d.movingPct}%、静坐 ${d.sittingPct}%、暂离 ${d.awayPct}%（占在线的）`));
      console.log(`  CPU 平均 ${d.cpuMeanPct}%、最高 ${d.cpuMaxPct}%（占一个核）；steal 最高 ${d.stealMaxPct}%；事件循环 p99 最高 ${d.loopP99MaxMs} ms`);
      const top = Object.entries(d.counts).sort((x, y) => y[1] - x[1]).slice(0, 12).map(([k, n]) => `${k} ${n}`).join('、');
      console.log(`  事件：${top || '没有'}`);
      for (const b of d.bands) console.log(`  ${b.band} 人：${b.minutes} 分钟；CPU 平均 ${b.cpuMeanPct}%、事件循环 p99 最高 ${b.loopP99MaxMs} ms` + (b.downKBps == null ? '' : `；每人下行 ${b.downKBps} KB/s、上行 ${b.upMsgPerSec} 条/秒；走动 ${b.movingPct}%、静坐 ${b.sittingPct}%`) + `（版本 ${b.shas.join(' ') || '不明'}）`);
    }
  }
}
