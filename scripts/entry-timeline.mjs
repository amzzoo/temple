#!/usr/bin/env node
// 入寺慢、入寺失败的日志对照（#588）：在网站机上读 Nginx access log 和 opstats，只印汇总（访客用加盐 hash，不印 IP、token、查询字串）。
//   sudo node scripts/entry-timeline.mjs [--day 04/Dec/2026] [--from 13:00] [--to 15:00] [--all]
//     --day   Nginx 日志里的日期（默认今天 UTC）；读 /var/log/nginx/access.log 和 access.log.1（可用 --log 改，可给多次）
//     --all   连 HeadlessChrome 也算（默认只看真浏览器）；--opstats <资料夹> 默认 /var/lib/jingshan/opstats
// 怎么判断「入寺」（2026-12-04 的前端行为，前端改了要跟着核）：每次载入页面开机时抓一次 cfg.json 和 lectures.json，
// 拿到入寺快照以后再抓一次 lectures.json。所以「cfg.json 之后的第二次 lectures.json」= 入寺的时刻，和 opstats 的 join.* 落在同一分钟。
// Nginx 的 /ws 那一行是连线关掉时才写的；WebSocket 请求一到 Nginx 就一定会留一行（101 / 502 / 499 …），一行都没有 = 请求没到 Nginx。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const LINE = /^(\S+) \S+ \S+ \[(\d{2}\/\w{3}\/\d{4}):(\d{2}):(\d{2}):(\d{2}) [^\]]*\] "(\S+) (\S+)[^"]*" (\d{3}) (\d+) "[^"]*" "([^"]*)"/;
export function parseLine(s) {
  const m = LINE.exec(s); if (!m) return null;
  return { ip: m[1], day: m[2], sec: +m[3] * 3600 + +m[4] * 60 + +m[5], method: m[6], path: m[7].replace(/\?.*/, ''), status: +m[8], bytes: +m[9], ua: m[10] };
}
export const hms = (sec) => [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60].map((n) => String(n).padStart(2, '0')).join(':');
const isWs = (p) => p === '/ws';
const isLectures = (p) => /^\/r\/[0-9a-f]{16}\/lectures\.json$/.test(p);

// lines（文字）→ [{ src, loads: [{ at, cold, entry (秒或 null), ws: ['502@11:22:05', …], overlap }], wsCloses }]
// 来源 = IP + User-Agent（同一个网络后面的不同浏览器分开算，#599 Codex）。先不按时间筛、把整天的行分好，再只留「载入时刻」在 from–to 里的载入：
// 载入在窗口里、连线到窗口外才关的，第二次 lectures.json 和 /ws 那一行照样算进来（#599 Codex）。
// 窗口里有载入的来源都列，一次 /ws 都没有的也列（卡在开 WebSocket 之前就是这样，#588 13:50）。
// 同一个来源 30 秒内又载入、前一次还没入寺：可能是刷新，也可能是同一种浏览器开了两个分页，分不开，两次都标 overlap。
export function timeline(lines, { day, from = 0, to = 86400, all = false, salt = crypto.randomBytes(8).toString('hex') } = {}) {
  const bySrc = new Map();
  for (const s of lines) {
    const e = parseLine(s);
    if (!e || (day && e.day !== day)) continue;
    if (!/Mozilla/.test(e.ua) || (!all && /HeadlessChrome/.test(e.ua))) continue;
    const k = e.ip + '\n' + e.ua;
    if (!bySrc.has(k)) bySrc.set(k, []);
    bySrc.get(k).push(e);
  }
  const out = [];
  for (const [k, evs] of bySrc) {
    const loads = []; let cur = null, lastHome = null, wsCloses = 0;
    for (const e of evs) {
      if (e.path === '/' && e.method === 'GET') lastHome = e;
      else if (e.path === '/cfg.json') {
        const next = { at: e.sec, cold: !!lastHome && lastHome.status === 200 && e.sec - lastHome.sec <= 5, lectures: 0, entry: null, ws: [], overlap: false };
        if (cur && cur.entry === null && e.sec - cur.at <= 30) cur.overlap = next.overlap = true;
        loads.push(cur = next);
      } else if (cur && isLectures(e.path)) { if (++cur.lectures === 2) cur.entry = e.sec - cur.at; }
      else if (isWs(e.path)) { if (e.status === 101) wsCloses++; else if (cur) cur.ws.push(`${e.status}@${hms(e.sec)}`); }
    }
    const inWin = loads.filter((l) => l.at >= from && l.at <= to);
    if (!inWin.length) continue;
    const src = crypto.createHash('sha1').update(salt + k).digest('hex').slice(0, 4);
    out.push({ src, loads: inWin.map(({ lectures, ...l }) => l), wsCloses });
  }
  return out;
}

// opstats JSONL → 每分钟一行 { start, end, counts }，只留 join / leave / bye / 拒绝 有数字的
export function opsMinutes(lines, { fromMs = 0, toMs = Infinity } = {}) {
  const rows = [];
  for (const s of lines) {
    let o; try { o = JSON.parse(s); } catch { continue; }
    if (o.source !== 'live' || o.end < fromMs || o.start > toMs) continue;
    const c = Object.entries(o.counts || {}).filter(([k]) => /^(join|leave|bye|reject|full|busy)/.test(k));
    if (c.length) rows.push({ start: o.start, end: o.end, counts: Object.fromEntries(c), cpuMax: o.cpuPctMax, loopMax: o.loopMax });
  }
  return rows;
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function main(argv) {
  const now = new Date(), o = { day: `${String(now.getUTCDate()).padStart(2, '0')}/${MON[now.getUTCMonth()]}/${now.getUTCFullYear()}`, from: '00:00', to: '23:59', all: false, logs: [], opstats: '/var/lib/jingshan/opstats' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--all') o.all = true;
    else if (a === '--log') o.logs.push(argv[++i]);
    else if (['--day', '--from', '--to', '--opstats'].includes(a)) o[a.slice(2)] = argv[++i];
    else throw new Error('不认得的参数：' + a);
  }
  if (!o.logs.length) o.logs = ['/var/log/nginx/access.log.1', '/var/log/nginx/access.log'];
  const toSec = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 3600 + m * 60; };
  const lines = o.logs.flatMap((f) => { try { return fs.readFileSync(f, 'utf8').split('\n'); } catch { return []; } });
  const t = timeline(lines, { day: o.day, from: toSec(o.from), to: toSec(o.to) + 59, all: o.all });
  console.log(`== ${o.day} ${o.from}–${o.to} UTC 载入过的真浏览器来源（IP+浏览器；入寺 = 从 cfg.json 到第二次 lectures.json 的秒数；/ws 101 那一行连线关掉才写，还开着的不算）`);
  for (const s of t) {
    console.log(`来源 ${s.src}：窗口里 ${s.loads.length} 次载入，当天 ${s.wsCloses} 条 /ws 101 关掉`);
    for (const l of s.loads) console.log(`  ${hms(l.at)}${l.cold ? '（冷）' : ''}  入寺 ${l.entry === null ? '没有' : l.entry + ' s'}${l.ws.length ? '  /ws ' + l.ws.join(' ') : ''}${l.overlap ? '  （30 秒内又载入：刷新或两个分页，分不开）' : ''}`);
  }
  const [d, mon, y] = o.day.split('/'), base = Date.UTC(+y, MON.indexOf(mon), +d);
  const file = path.join(o.opstats, `opstats-${y}-${String(MON.indexOf(mon) + 1).padStart(2, '0')}-${d}.jsonl`);
  let ops = []; try { ops = fs.readFileSync(file, 'utf8').split('\n'); } catch { /* 没有就不印 */ }
  console.log(`== opstats（${path.basename(file)}）有 join / leave / bye 的分钟`);
  for (const r of opsMinutes(ops, { fromMs: base + toSec(o.from) * 1000, toMs: base + (toSec(o.to) + 59) * 1000 }))
    console.log(`  ${new Date(r.start).toISOString().slice(11, 19)}–${new Date(r.end).toISOString().slice(11, 19)} cpu≤${r.cpuMax}% loop≤${r.loopMax}ms ${Object.entries(r.counts).map(([k, v]) => k + '=' + v).join(' ')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(2); }
}
