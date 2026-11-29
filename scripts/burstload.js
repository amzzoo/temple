// 静山寺 · 突发连接的压测（#200 第 5 项、#72，维护者 2026-11-28 22:54 UTC）：很多连线在很短的时间（--window，默认 1 秒）内一起来。
// 一层一层量，分得出是压测机发不出去、网络 / 内核丢了、握手被拒，还是应用在排队：
//   --mode tcp     只建 TCP 连线（不送任何东西），拿着 --hold 毫秒再关。量 connect 成功 / 失败 / 逾时、connect 花多久
//   --mode ws      WebSocket 握手（GET /ws 升级），不送 hello；拿着 --hold 毫秒（要小于服务器的 hello 逾时 10 秒）再正常关。握手成功不等于入寺
//   --mode join    真的入寺：新的 token 送 hello，量到收到入寺快照花多久（含在山门外排队 queue{pos}）、bye 的原因、逾时
//   --mode rejoin  先照 --warm 毫秒慢慢入寺（不是突发），在 --burst-at（绝对时间，几个进程一起）全部断线，再在 --window 内用同一个 token 重连：
//                  量重连花多久、座位和名字有没有变（宽限期 GRACE_MS 内应该都不变）
// 每个模拟访客一个 X-Forwarded-For（10.x，和 loadtest.js 分开的号段；压测模式的服务器只在连线来自本机、内网时才相信）。
// 只连本机或内网；wss:// 只对内网的自签凭证放宽检查（--insecure），公网一律不连。
// 参数：--url ws://172.26.13.151:3911/ws  --mode join  --n 1000  --window 1000  --hold 5000  --timeout 30000  --stay 20000
//        --shard i/n  --start-at <毫秒>  --base 0（token、IP 的起点，同一批不同组要分开）  --warm 60000  --burst-at <毫秒>  --insecure  --snap-ms 15000  --connect-ms 45000
// 结束印一行 RESULT {...}（JSON）：实际发出的时间范围（实际速率）、成功数、延迟 p50 / p95 / p99 / max、失败分类、逾时、排队、座位一致、
// 真的浏览器会不会自己重连（wouldRetry：有一段超过 --snap-ms 没听到服务器，入寺、重连两种模式才有）。
// wouldRetryOpen：浏览器改成 WebSocket 打开以后才开始算 --snap-ms、打开之前另等 --connect-ms 时（#270 做法 D），会自己重连的人数。
// 退出码：检查没过 2；服务器回 bye:version（PROTOCOL 不一样）3；否则 0（0 只表示跑完，不表示通过验收）。
import net from 'node:net';
import tls from 'node:tls';
import { WebSocket } from 'ws';
import { PROTOCOL } from '../shared/rules.js';
import { decode } from '../shared/wire.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, l) => (v.startsWith('--') ? [...a, [v.slice(2), l[i + 1] === undefined || l[i + 1].startsWith('--') ? 'true' : l[i + 1]]] : a), []));
const URL_WS = args.url || 'ws://127.0.0.1:3000/ws', MODE = args.mode || 'join';
const N = Number(args.n || 100), WINDOW = Number(args.window ?? 1000), HOLD = Number(args.hold ?? 5000), TIMEOUT = Number(args.timeout ?? 30_000);
const STAY = Number(args.stay ?? 20_000), WARM = Number(args.warm ?? 60_000), BASE = Number(args.base || 0), INSECURE = args.insecure === 'true';
const [SHARD, SHARDS] = String(args.shard || '0/1').split('/').map(Number);
const START = Number(args['start-at'] || 0), BURST_AT = Number(args['burst-at'] || 0);

// 本机或内网地址（和 scripts/loadtest.js、服务器的 isPrivate 一样）；公网一律不连
const isPrivate = (h) => { const m = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(h); if (!m) return false; const [x, y] = [+m[1], +m[2]]; return x === 10 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168); };
const u = (() => { try { return new URL(URL_WS); } catch { return null; } })();
const host = u?.hostname.replace(/^\[|\]$/g, '');
if (!u || !['ws:', 'wss:'].includes(u.protocol) || !(['127.0.0.1', '::1', 'localhost'].includes(host) || isPrivate(host))) {
  console.error('只能对本机或内网压测（ws:// 或 wss://，127.0.0.1 / ::1 / localhost / 10.x / 172.16–31.x / 192.168.x），不连公网。'); process.exit(2);
}
if (!['tcp', 'ws', 'join', 'rejoin'].includes(MODE)) { console.error(`--mode 要是 tcp / ws / join / rejoin：${MODE}`); process.exit(2); }
const TLS = u.protocol === 'wss:', port = Number(u.port || (TLS ? 443 : 80));
const wsOpts = (ip) => ({ headers: { 'X-Forwarded-For': ip }, handshakeTimeout: TIMEOUT, ...(TLS && INSECURE ? { rejectUnauthorized: false } : {}) });

const mine = []; for (let i = SHARD; i < N; i += SHARDS) mine.push(i);
const ipOf = (i) => { const j = BASE + i + 1; return `10.${200 + ((j >> 16) & 31)}.${(j >> 8) & 255}.${j & 255}`; }; // 10.200–231.x：loadtest.js 用 10.0–?.x
const tokenOf = (i) => ('bu' + (BASE + i) + 'x'.repeat(24)).slice(0, 24);
const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))]); };

// wouldRetry：真的浏览器等快照只等 SNAP_MS（public/conn.js 的 15 秒，收到 queue{pos} 重新计时）。从开连线起、或两次 queue 之间、或最后一次 queue 到快照，
// 有一段超过 SNAP_MS 没听到服务器，真的浏览器就会自己断掉重连（压测程序照样等，只是记下来）。gapMax：最长的那一段
const SNAP_MS = Number(args['snap-ms'] ?? 15_000);
// wouldRetryOpen（#270 的做法 D）：浏览器改成「WebSocket 打开以后才开始算 SNAP_MS；打开之前另外等 CONNECT_MS」时，会自己重连的人数。
// 打开之前：连线可能还排在服务器的 listen 队列里，服务器没办法告诉它排在第几位。openMs：从开连线到打开
const CONNECT_MS = Number(args['connect-ms'] ?? 45_000);
// 逾时（--timeout）先到、还看不出来会不会照新的规则重连的（还没打开但不到 CONNECT_MS、打开了但不到 SNAP_MS），另外记 openCensored，不算成不重连（#271 Codex）
const fresh = () => ({ tried: 0, ok: 0, ms: [], fail: {}, timeout: 0, byes: {}, queued: 0, queueMax: 0, closedEarly: 0, first: Infinity, last: 0, wouldRetry: 0, gaps: [], wouldRetryOpen: 0, openCensored: 0, gapsOpen: [], openMs: [], perSec: new Map() });
const R = { ...fresh(), sameSeat: 0, changedSeat: 0 };
const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };
const sec = (t) => { const k = Math.floor((t - T0) / 1000); let s = R.perSec.get(k); if (!s) R.perSec.set(k, (s = { tried: 0, ok: 0, fail: 0 })); return s; };
let T0 = 0;

// 一个连线：回传 promise，结束时 resolve。kind：tcp / ws / join。seat：rejoin 第二段要比对的座位和名字
function one(i, kind, { keep = false, seat = null } = {}) {
  const t = Date.now(); R.tried++; sec(t).tried++; R.first = Math.min(R.first, t); R.last = Math.max(R.last, t);
  const ok = (x = {}) => { R.ok++; R.ms.push(Date.now() - t); sec(Date.now()).ok++; return x; };
  const fail = (why) => { bump(R.fail, why); sec(Date.now()).fail++; };
  return new Promise((resolve) => {
    let done = false; const end = (v) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } };
    let settle = null; // 入寺、重连：这个连线结束时把最长没听到服务器的一段记下来（成功、bye、逾时、提早断都算，只算一次）
    const timer = setTimeout(() => { R.timeout++; sec(Date.now()).fail++; settle?.(true); try { s?.destroy?.(); ws?.terminate?.(); } catch {} end(null); }, TIMEOUT);
    let s = null, ws = null;
    if (kind === 'tcp') {
      s = TLS ? tls.connect({ host, port, rejectUnauthorized: !INSECURE }) : net.connect({ host, port });
      s.once(TLS ? 'secureConnect' : 'connect', () => { clearTimeout(timer); ok(); setTimeout(() => { s.end(); end(true); }, HOLD); });
      s.once('error', (e) => { if (!done) { fail(e.code || 'error'); clearTimeout(timer); end(null); } });
      return;
    }
    ws = new WebSocket(URL_WS, wsOpts(ipOf(i)));
    ws.on('unexpected-response', (q, res) => { fail('http' + res.statusCode); res.resume(); q.destroy(); end(null); }); // 有这个监听时 ws 不自己关，要自己关
    ws.on('error', (e) => { if (!done) { fail(e.code || 'error'); end(null); } });
    if (kind === 'ws') {
      ws.on('open', () => { clearTimeout(timer); ok(); setTimeout(() => { ws.close(1000); end(true); }, HOLD); });
      ws.on('close', () => { if (!done) { R.closedEarly++; end(null); } });
      return;
    }
    let queued = false, heard = t, gap = 0, settled = false, openAt = 0, heardO = 0, gapO = 0;
    const hear = () => { const now = Date.now(); gap = Math.max(gap, now - heard); heard = now; if (openAt) { gapO = Math.max(gapO, now - heardO); heardO = now; } };
    settle = (timedOut = false) => {
      if (settled) return; settled = true; hear(); R.gaps.push(gap); if (gap > SNAP_MS) R.wouldRetry++;
      const om = (openAt || Date.now()) - t; R.openMs.push(om); R.gapsOpen.push(gapO);
      if (om > CONNECT_MS || gapO > SNAP_MS) R.wouldRetryOpen++;
      else if (timedOut) R.openCensored++; // 还没到新规则的期限就被逾时切掉：不知道
    };
    ws.on('open', () => { openAt = heardO = Date.now(); ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: tokenOf(i) })); });
    ws.on('message', (data, bin) => {
      for (const m of decode(data, bin)) {
        if (m.t === 'queue') { hear(); if (!queued) { queued = true; R.queued++; } R.queueMax = Math.max(R.queueMax, m.pos | 0); }
        else if (m.t === 'bye') { if (m.reason === 'version') { console.error(`!! 服务器回 bye:version：服务器和压测程序的 PROTOCOL 不一样（压测程序是 ${PROTOCOL}），停止`); process.exit(3); } bump(R.byes, m.reason); settle(); } // 服务器说话了（满了、繁忙…）：浏览器照 bye 处理，不是等不到快照
        else if (m.t === 'snapshot' && !m.watch && !done) {
          clearTimeout(timer); ok(); settle();
          const me = m.people.find((p) => p.id === m.you);
          if (seat) { if (me && me.seat === seat.seat && me.n === seat.n) R.sameSeat++; else R.changedSeat++; }
          const info = { seat: me?.seat, n: me?.n };
          if (keep) end({ ws, info }); else setTimeout(() => { ws.close(1000); end(info); }, STAY);
        }
      }
    });
    ws.on('close', () => { if (!done) { R.closedEarly++; settle(); end(null); } });
  });
}

// 照 --window 平均排开：第 k 个在 start + k / 人数 × window
async function burst(start, kind, list, opts = () => ({})) {
  const ps = [];
  for (let k = 0; k < list.length; k++) {
    const at = start + (list.length > 1 ? (k / list.length) * WINDOW : 0);
    const d = at - Date.now(); if (d > 1) await sleep(d);
    ps.push(one(list[k], kind, opts(list[k])));
  }
  return Promise.all(ps);
}

const report = setInterval(() => {
  const k = Math.floor((Date.now() - T0) / 1000) - 1, s = R.perSec.get(k);
  if (s) console.log(`[${k} 秒] 发起 ${s.tried}、成功 ${s.ok}、失败 ${s.fail}；累计成功 ${R.ok}/${R.tried}、逾时 ${R.timeout}、排队过 ${R.queued}（最长第 ${R.queueMax} 位）`);
}, 1000);

if ((MODE === 'join' || MODE === 'rejoin') && TIMEOUT < CONNECT_MS + SNAP_MS) console.error(`注意：--timeout ${TIMEOUT} 比 --connect-ms + --snap-ms（${CONNECT_MS + SNAP_MS}）短，逾时的连线看不出会不会照新规则重连，记在 openCensored`);
if (START > Date.now()) await sleep(START - Date.now());
T0 = Date.now();
console.log(`突发连接压测：${URL_WS}，模式 ${MODE}，全部 ${N} 人、这个进程 ${mine.length} 人（${SHARD}/${SHARDS}），在 ${WINDOW} ms 内发出；hold ${HOLD} ms、逾时 ${TIMEOUT} ms`);
if (MODE === 'rejoin') {
  // 第一段：照 --warm 慢慢入寺（不是要量的），拿到座位和名字
  const seats = new Map();
  const warm = await (async () => { const ps = []; for (let k = 0; k < mine.length; k++) { const at = T0 + (k / mine.length) * WARM; if (at > Date.now()) await sleep(at - Date.now()); ps.push(one(mine[k], 'join', { keep: true })); } return Promise.all(ps); })();
  warm.forEach((r, k) => { if (r) seats.set(mine[k], r); });
  console.log(`第一段：入寺 ${seats.size}/${mine.length} 人`);
  Object.assign(R, fresh()); // 第一段（暖身）的不算
  const at = BURST_AT || Date.now() + 5000; if (at > Date.now()) await sleep(at - Date.now());
  for (const r of seats.values()) r.ws.terminate(); // 全部同时断线（不送 close，像断网）
  T0 = Date.now();
  await burst(T0, 'join', [...seats.keys()], (i) => ({ seat: seats.get(i).info }));
} else {
  await burst(T0, MODE, mine);
}
clearInterval(report);
const spread = R.tried ? R.last - R.first : 0;
console.log('RESULT ' + JSON.stringify({
  mode: MODE, n: N, mine: mine.length, shard: `${SHARD}/${SHARDS}`, window: WINDOW, tls: TLS,
  tried: R.tried, ok: R.ok, sentMs: spread, sentPerSec: spread > 0 ? Math.round((R.tried - 1) / (spread / 1000)) : null,
  msP50: pct(R.ms, 0.5), msP95: pct(R.ms, 0.95), msP99: pct(R.ms, 0.99), msMax: R.ms.length ? Math.max(...R.ms) : null,
  fail: R.fail, timeout: R.timeout, closedEarly: R.closedEarly, byes: R.byes, queued: R.queued, queueMax: R.queueMax,
  ...(MODE === 'join' || MODE === 'rejoin' ? { wouldRetry: R.wouldRetry, snapMs: SNAP_MS, gapP99: pct(R.gaps, 0.99), gapMax: R.gaps.length ? Math.max(...R.gaps) : null,
    wouldRetryOpen: R.wouldRetryOpen, openCensored: R.openCensored, connectMs: CONNECT_MS, openP99: pct(R.openMs, 0.99), openMax: R.openMs.length ? Math.max(...R.openMs) : null, gapOpenMax: R.gapsOpen.length ? Math.max(...R.gapsOpen) : null } : {}),
  ...(MODE === 'rejoin' ? { sameSeat: R.sameSeat, changedSeat: R.changedSeat } : {}),
}));
process.exit(0);
