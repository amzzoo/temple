// 第三步：额度花在哪。node scripts/quota/report.mjs [起] [止] [要哪几张表，逗号分开]
// 时间是 UTC 的 ISO 写法（2026-12-03T00:00Z）；不写就是 dump 的全部。表：day,win,cls,ctx,miss,small,compact,cold,turns
// 「点」= 估的周额度百分点（折算用量 × 每种模型的倍数，见 lib.mjs 的 loadRate）。
import { loadDump, loadRate, points, weighted, ctxOf, family } from './lib.mjs';

const dump = loadDump();
const rate = loadRate();
const from = process.argv[2] ? Date.parse(process.argv[2]) : dump.since;
const to = process.argv[3] ? Date.parse(process.argv[3]) : Date.now();
const what = (process.argv[4] || 'day,win,cls,ctx,miss,small,compact,cold').split(',');
// 刚清空的会话第一笔请求有多大（2026-12-08 量：静山寺 5.8 万）。冷启动能省多少照这个算。
const PREFIX = 58e3;

const q = r => points(r, rate);
const rows = dump.all.filter(r => r.ts >= from && r.ts < to);
const main = rows.filter(r => !r.sub);
const tot = rows.reduce((s, r) => s + q(r), 0);
const day = ts => new Date(ts).toISOString().slice(0, 10);
const pad = (v, n) => String(v).padStart(n);
console.log(`${new Date(from).toISOString().slice(0, 16)} → ${new Date(to).toISOString().slice(0, 16)}：请求 ${rows.length}，估周额度 ${tot.toFixed(1)} 点（倍数：${rate.from}）`);

function agg(list, keyFn, title, { top = 25, byKey = false } = {}) {
  const m = new Map();
  for (const r of list) {
    const k = keyFn(r);
    if (k == null) continue;
    const a = m.get(k) || { q: 0, n: 0, cr: 0, cw: 0, out: 0, turns: new Set() };
    a.q += q(r); a.n++; a.cr += r.cr; a.cw += r.cw1h + r.cw5m; a.out += r.out; a.turns.add(r.sid + ':' + r.tts);
    m.set(k, a);
  }
  console.log(`\n== ${title}\n   点   占比   请求   轮   读M    写M  输出k | 项`);
  const es = [...m.entries()].sort((x, y) => (byKey ? (x[0] < y[0] ? -1 : 1) : y[1].q - x[1].q)).slice(0, top);
  for (const [k, a] of es) console.log(`${pad(a.q.toFixed(2), 5)} ${pad((100 * a.q / tot).toFixed(1), 5)}% ${pad(a.n, 5)} ${pad(a.turns.size, 4)} ${pad((a.cr / 1e6).toFixed(1), 5)} ${pad((a.cw / 1e6).toFixed(2), 6)} ${pad((a.out / 1e3).toFixed(0), 5)} | ${k}`);
}

if (what.includes('day')) {
  const m = new Map();
  for (const r of main) {
    const a = m.get(day(r.ts)) || { n: 0, w: 0, c: 0, big: 0, q: 0 };
    a.n++; a.w += weighted(r); a.c += ctxOf(r); a.q += q(r); if (ctxOf(r) >= 150e3) a.big++;
    m.set(day(r.ts), a);
  }
  console.log('\n== 按天（主会话，不含子代理）\n日期        请求  折算M    点  平均上下文k  ≥15万的请求');
  for (const [d, a] of [...m.entries()].sort()) console.log(`${d} ${pad(a.n, 5)} ${pad((a.w / 1e6).toFixed(1), 6)} ${pad(a.q.toFixed(1), 5)} ${pad((a.c / a.n / 1e3).toFixed(0), 8)} ${pad((100 * a.big / a.n).toFixed(0), 10)}%`);
}
if (what.includes('win')) agg(rows, r => `${r.name} [${family(r.model)}${r.sub ? ' 子代理' : ''} ${r.effort || ''}]`, '按会话、模型');
if (what.includes('cls')) agg(rows, r => (r.sub ? '（子代理）' : r.cls || '（接上一份记录）'), '按这一轮是什么引起的');
if (what.includes('ctx')) agg(rows, r => { const c = ctxOf(r); return c < 60e3 ? '0 <6万' : c < 100e3 ? '1 6–10万' : c < 150e3 ? '2 10–15万' : c < 200e3 ? '3 15–20万' : c < 250e3 ? '4 20–25万' : '5 ≥25万'; }, '按请求当时的上下文大小', { byKey: true });
// 缓存没接上：这次写进缓存的 ≥3 万，而且比读的多（清空后第一笔、闲过 1 小时、压缩以后）
const rewrite = r => { const cw = r.cw1h + r.cw5m; return cw >= 30e3 && cw >= r.cr; };
if (what.includes('miss')) agg(rows, r => (rewrite(r) ? (ctxOf(r) < 70e3 ? '清空后或新会话的第一笔（<7万）' : '大上下文整段重写（≥7万）') + ' ' + family(r.model) : null), '缓存整段重写的请求');

// 一轮 = 同一条提示引出来的全部请求
function turns() {
  const t = new Map();
  for (const r of main) {
    const k = r.sid + ':' + r.tts;
    const a = t.get(k) || { n: 0, out: 0, q: 0, cls: r.cls, name: r.name, ts: r.tts, ctx: 0 };
    a.n++; a.out += r.out; a.q += q(r); a.ctx = Math.max(a.ctx, ctxOf(r));
    t.set(k, a);
  }
  return [...t.values()];
}
if (what.includes('small')) {
  // 小轮次：≤3 个请求、输出合计 <600 token，多半是「看一下、没事」
  const all = turns(), small = all.filter(a => a.n <= 3 && a.out < 600);
  const sq = small.reduce((s, a) => s + a.q, 0);
  console.log(`\n== 小轮次（≤3 个请求、输出 <600 token）：${small.length} 轮，${sq.toFixed(2)} 点（${(100 * sq / tot).toFixed(1)}%）；全部 ${all.length} 轮`);
  const m = new Map();
  for (const a of small) { const k = `${a.name} | ${a.cls}`; const b = m.get(k) || { q: 0, n: 0, ctx: 0 }; b.q += a.q; b.n++; b.ctx += a.ctx; m.set(k, b); }
  for (const [k, b] of [...m.entries()].sort((x, y) => y[1].q - x[1].q).slice(0, 12)) console.log(`${pad(b.q.toFixed(2), 5)} ${pad(b.n, 4)} 轮  平均上下文 ${(b.ctx / b.n / 1e3).toFixed(0)}k | ${k}`);
}
if (what.includes('turns')) {
  console.log('\n== 最贵的 15 轮');
  for (const a of turns().sort((x, y) => y.q - x.q).slice(0, 15)) console.log(`${pad(a.q.toFixed(2), 5)} 点 ${pad(a.n, 4)} 请求  ${new Date(a.ts).toISOString().slice(5, 16)}  ${a.name} | ${a.cls}`);
}

// 每个会话的请求照时间排，看相邻两笔
const bySession = new Map();
for (const r of main) { if (!bySession.has(r.name)) bySession.set(r.name, []); bySession.get(r.name).push(r); }
if (what.includes('compact')) {
  // 上下文一下子掉 3 万以上：接着的是「压缩续接」算压缩，别的算清空
  console.log('\n== 压缩和清空（上下文 k）');
  for (const [name, rs] of bySession) {
    const pre = [], post = [], cleared = [];
    let peak = 0;
    for (let i = 1; i < rs.length; i++) {
      const a = ctxOf(rs[i - 1]), b = ctxOf(rs[i]);
      peak = Math.max(peak, a);
      if (b >= a - 30e3) continue;
      if (rs[i].cls === '压缩续接' && rs[i].tts !== rs[i - 1].tts) { pre.push(Math.round(a / 1e3)); post.push(Math.round(b / 1e3)); } else cleared.push(Math.round(peak / 1e3));
      peak = 0;
    }
    if (pre.length + cleared.length) console.log(`${name.slice(0, 40)}：压缩 ${pre.length} 次（之前 ${pre.slice(0, 12).join(',')} → 之后 ${post.slice(0, 12).join(',')}）；清空 ${cleared.length} 次（之前的峰值 ${cleared.slice(0, 16).join(',')}）`);
  }
}
if (what.includes('cold')) {
  // 冷启动：和上一笔隔了 55 分钟以上（缓存 1 小时失效）、整段重写。先清空再闲着，只用重写固定开头那一段。
  const m = new Map();
  for (const rs of bySession.values()) for (let i = 1; i < rs.length; i++) {
    const r = rs[i], cw = r.cw1h + r.cw5m;
    if (r.ts - rs[i - 1].ts <= 55 * 60e3 || !rewrite(r)) continue;
    const c = ctxOf(r), k = `${family(r.model)} ${c < 70e3 ? '<7万' : c < 100e3 ? '7–10万' : c < 150e3 ? '10–15万' : '≥15万'}`;
    const b = m.get(k) || { n: 0, q: 0, save: 0 };
    b.n++; b.q += cw * 2 / 1e6 * rate[family(r.model)]; b.save += Math.max(0, cw - PREFIX) * 2 / 1e6 * rate[family(r.model)];
    m.set(k, b);
  }
  console.log('\n== 冷启动（闲过 55 分钟、整段重写）');
  for (const [k, b] of [...m.entries()].sort()) console.log(`${k.padEnd(14)} ${pad(b.n, 3)} 次，重写花 ${b.q.toFixed(2)} 点；先清空再闲着能省 ${b.save.toFixed(2)} 点`);
}
