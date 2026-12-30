// 静山寺 · 普通观礼的压测（#200 第 4 部分第 5 项）：模拟很多人看共享画面、排入寺的候补。
//   每个模拟观礼者照共享画面的周期 every（加减 20%，和浏览器一样）拿一次 /watch.json（带 If-None-Match，没变就是 304）；
//   --lease 的比例的人另外拿候补租约（POST /watch/lease），照服务器说的 next（加减 10%）续。
//   只连本机或内网地址；先拿一次 /watch.json，里面有 loadtest: true（压测模式的服务器才有）才跑。
//   可以直接打 Node（压测模式的服务器），也可以打前面的 Nginx（量快取、限流）：同一个网址既是检查的、也是压的。
//
// 参数：--url http://127.0.0.1:3100  --n 1000  --minutes 3  --report 10  --lease 0.2  --sockets 500  --shard i/n  --start-at <毫秒>
//   --sockets：这个进程共用几条 keep-alive 连线（真的浏览器一人一条；十万条连线一台压测机开不出来，先量请求的量，连线数另外量）。
//   --age-sample：几成的回应解开来看快照多旧（默认 0.1，解压要花压测机的 CPU）。
//   --shard i/n：--n 是全部的人数，这个进程只开编号 ≡ i (mod n) 的；几个进程用同一个 --start-at 一起开始。
// 每个窗口印：每秒请求数（画面 / 租约）、状态（200、304、429、503、其他、连线错误）、延迟 p50 / p99、快照年龄 p50 / p99、每秒下行字节、有效租约。
//   快照年龄 = 收到时本机的钟 − 生成时间 t（两台机器的钟靠 NTP，差几毫秒）。
// 最后印一行 RESULT {...}（JSON），给分析用。退出码：检查没过 2；有连线错误 1；否则 0（0 只表示跑完，不表示通过验收）。
import http from 'node:http';
import zlib from 'node:zlib';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, l) => (v.startsWith('--') ? [...a, [v.slice(2), l[i + 1]]] : a), []));
const BASE = args.url || 'http://127.0.0.1:3000';
const N = Number(args.n || 1000), MIN = Number(args.minutes || 3), REPORT = Number(args.report || 10) * 1000;
const LEASE = Math.min(1, Math.max(0, Number(args.lease ?? 0.2))), SOCKETS = Number(args.sockets || 500), AGE_SAMPLE = Number(args['age-sample'] ?? 0.1);
const [SHARD, SHARDS] = String(args.shard || '0/1').split('/').map(Number);
const START = Number(args['start-at'] || 0);

// 本机或内网地址（和 scripts/loadtest.js、服务器的 isPrivate 一样）；公网一律不连
const isPrivate = (h) => { const m = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(h); if (!m) return false; const [x, y] = [+m[1], +m[2]]; return x === 10 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168); };
const url = (() => { try { return new URL(BASE); } catch { return null; } })();
if (!url || url.protocol !== 'http:' || !(['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname) || isPrivate(url.hostname))) {
  console.error('只能对本机或内网的 http 服务器压测（127.0.0.1 / ::1 / localhost / 10.x / 172.16–31.x / 192.168.x），不连公网。'); process.exit(2);
}
const agent = new http.Agent({ keepAlive: true, maxSockets: SOCKETS });
const host = url.hostname.replace(/^\[|\]$/g, ''), port = Number(url.port || 80);

// 每个模拟观礼者一个 X-Forwarded-For（和 scripts/loadtest.js 一样；压测模式的服务器只在连线来自本机、内网时才相信）。
// 经过 Nginx 时 Nginx 会换成真正的来源（压测机一个 IP），每个 IP 的限流、maxPerIp 要另外放宽
const ipOf = (i) => `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`;
function request(path, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((res) => {
    const t0 = performance.now();
    const r = http.request({ host, port, path, method, agent, headers: { 'accept-encoding': 'gzip', ...headers } }, (x) => {
      const parts = []; let n = 0;
      x.on('data', (d) => { parts.push(d); n += d.length; });
      x.on('end', () => res({ status: x.statusCode, headers: x.headers, bytes: n, body: Buffer.concat(parts), ms: performance.now() - t0 }));
      x.on('error', () => res({ status: 0, bytes: n, ms: performance.now() - t0 }));
    });
    r.setTimeout(15_000, () => r.destroy(new Error('timeout')));
    r.on('error', () => res({ status: 0, bytes: 0, ms: performance.now() - t0 }));
    r.end(body);
  });
}
const json = (r) => { try { return JSON.parse(r.headers?.['content-encoding'] === 'gzip' ? zlib.gunzipSync(r.body) : r.body); } catch { return null; } };

// 先确认：同一个网址拿到的共享画面里有 loadtest: true
const first = await request('/watch.json');
const j0 = first.status === 200 ? json(first) : null;
if (!j0 || j0.loadtest !== true) { console.error(`${BASE}/watch.json 不是压测模式的服务器（没有 loadtest: true，状态 ${first.status}），不跑。`); process.exit(2); }
let every = j0.every || 5000;

const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const newWin = () => ({ watch: {}, lease: {}, ms: [], leaseMs: [], age: [], bytes: 0 });
let win = newWin(); const total = { watch: {}, lease: {}, bytes: 0, errors: 0, ages: [], ms: [] };
const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };
// 一个窗口可能有几十万笔（十万人、每 5 秒一次）：不能用 push(...a)，超过函数参数的上限会 RangeError（Codex 在 #242 指出）
const append = (to, a) => { for (let i = 0; i < a.length; i++) to.push(a[i]); };
const fold = (w) => { append(total.ages, w.age); append(total.ms, w.ms); };
const leases = new Map(); // 第几个人 -> 租约 id
let stopping = false;

async function watcher(i) {
  let etag = '';
  const jitter = () => every * (0.8 + 0.4 * Math.random());
  await sleep(Math.random() * every); // 开始的时间错开，不要大家同一刻
  while (!stopping) {
    const r = await request('/watch.json', { headers: { 'x-forwarded-for': ipOf(i), ...(etag ? { 'if-none-match': etag } : {}) } });
    bump(win.watch, r.status); bump(total.watch, r.status); win.ms.push(r.ms); win.bytes += r.bytes; total.bytes += r.bytes;
    if (r.status === 0) total.errors++;
    if (r.status === 200) {
      etag = r.headers.etag || '';
      if (Math.random() < AGE_SAMPLE) { const j = json(r); if (j && typeof j.t === 'number') { win.age.push(Date.now() - j.t); if (j.every) every = j.every; } }
    }
    await sleep(r.status === 0 || r.status === 429 || r.status >= 500 ? Math.min(60_000, every * 2) : jitter());
  }
}
async function leaser(i) {
  await sleep(Math.random() * Math.min(5000, every)); // 开始观礼就拿（浏览器也是），同样错开
  while (!stopping) {
    const id = leases.get(i);
    const r = await request('/watch/lease', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ipOf(i) }, body: JSON.stringify(id ? { id } : {}) });
    bump(win.lease, r.status); bump(total.lease, r.status); win.leaseMs.push(r.ms);
    if (r.status === 0) total.errors++;
    let next = 30_000;
    if (r.status === 200) { const j = json(r); if (j?.id) { leases.set(i, j.id); next = j.next || next; } }
    else if (r.status === 404) { leases.delete(i); next = 1000; }
    else next = 10_000;
    await sleep(next * (0.9 + 0.2 * Math.random()));
  }
  const id = leases.get(i); if (id) await request('/watch/lease', { method: 'POST', headers: { 'x-forwarded-for': ipOf(i) }, body: JSON.stringify({ id, leave: true }) }); // 结束：让出位置
}
// 模拟观礼者的等待：时间到了（stop）马上醒，离开、让出租约；原来要等每个人睡到下一次续约（约 30 秒），结束总是拖满下面的 20 秒
const napping = new Set();
const sleep = (ms) => new Promise((r) => { const wake = () => { clearTimeout(t); napping.delete(wake); r(); }, t = setTimeout(wake, ms); napping.add(wake); });

if (START > Date.now()) await sleep(START - Date.now());
const mine = []; for (let i = SHARD; i < N; i += SHARDS) mine.push(i);
console.log(`普通观礼压测：${BASE}，全部 ${N} 人、这个进程 ${mine.length} 人（${SHARD}/${SHARDS}），${MIN} 分钟；周期 ${every} ms；拿租约的 ${Math.round(LEASE * 100)}%；共用连线 ${SOCKETS}`);
const tasks = [];
for (const i of mine) { tasks.push(watcher(i)); if (((i * 2654435761) >>> 0) / 4294967296 < LEASE) tasks.push(leaser(i)); }
const t0 = Date.now();
const fmt = (o) => Object.entries(o).map(([k, v]) => `${k === '0' ? '错误' : k} ${v}`).join('、') || '无';
const timer = setInterval(() => {
  const s = REPORT / 1000, w = win; win = newWin();
  const req = Object.values(w.watch).reduce((a, b) => a + b, 0), lreq = Object.values(w.lease).reduce((a, b) => a + b, 0);
  fold(w);
  console.log(`[${Math.round((Date.now() - t0) / 1000)} 秒] 画面 ${(req / s).toFixed(0)}/s（${fmt(w.watch)}）延迟 p50 ${pct(w.ms, 0.5)?.toFixed(0) ?? 'N/A'} / p99 ${pct(w.ms, 0.99)?.toFixed(0) ?? 'N/A'} ms；` +
    `年龄 p50 ${pct(w.age, 0.5) ?? 'N/A'} / p99 ${pct(w.age, 0.99) ?? 'N/A'} ms；下行 ${(w.bytes / s / 1024).toFixed(0)} KB/s；` +
    `租约 ${(lreq / s).toFixed(0)}/s（${fmt(w.lease)}）p99 ${pct(w.leaseMs, 0.99)?.toFixed(0) ?? 'N/A'} ms；有效租约 ${leases.size}`);
}, REPORT);
await sleep(MIN * 60_000);
stopping = true; clearInterval(timer); for (const wake of [...napping]) wake();
await Promise.race([Promise.all(tasks), sleep(20_000)]);
fold(win); // 最后一个不满一个窗口的也算进 RESULT 的百分位（Codex 在 #242 指出）
const n = (o) => Object.values(o).reduce((a, b) => a + b, 0);
console.log('RESULT ' + JSON.stringify({ n: N, mine: mine.length, shard: `${SHARD}/${SHARDS}`, minutes: MIN, every, watch: total.watch, lease: total.lease, bytes: total.bytes, errors: total.errors,
  watchPerSec: +(n(total.watch) / (MIN * 60)).toFixed(1), msP50: pct(total.ms, 0.5), msP99: pct(total.ms, 0.99), ageP50: pct(total.ages, 0.5), ageP99: pct(total.ages, 0.99) }));
process.exit(total.errors ? 1 : 0);
