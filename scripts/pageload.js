// 静山寺 · 页面载入的压测（#322 第 2 项）：照 --rate 每秒开始几次「页面载入」，每次一条 HTTP/2 连线（和浏览器一样），同时要 --paths 列的档。
//   --mode first    首访：没有快取，每个档都整个下载（Accept-Encoding: br, gzip，Nginx 给部署时压好的 .br / .gz）
//   --mode revisit  重访：先各要一次记下 ETag / Last-Modified，之后每次载入都带 If-None-Match / If-Modified-Since（照样 200 的就是没快取到）
// --paths 是一个档，一行一个路径（例如 /、/cfg.json、/r/<前缀>/app.js）；空行和 # 开头的不算。
// 只连本机或内网；https:// 只对内网的自签凭证放宽检查（--insecure）。http:// 是不加密的 HTTP/2（h2c，测试用）。
// 参数：--base https://172.26.13.151:3911  --paths list.txt  --mode first  --rate 10  --seconds 60  --timeout 30000  --max-inflight 500
//        --shard i/n（几个进程分摊同一个速率）  --start-at <毫秒>  --insecure
// 结束印一行 RESULT {...}（JSON）：实际速率、完成 / 失败 / 逾时 / 因为同时进行太多而没开始的次数、每次载入花多久 p50 / p95 / p99 / max、
// 收到的字节（每次、合计、每秒）、各个状态码的次数。退出码：参数不对 2；否则 0（0 只表示跑完，不表示通过验收）。
import http2 from 'node:http2';
import fs from 'node:fs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, l) => (v.startsWith('--') ? [...a, [v.slice(2), l[i + 1] === undefined || l[i + 1].startsWith('--') ? 'true' : l[i + 1]]] : a), []));
const BASE = args.base || 'http://127.0.0.1:3000', MODE = args.mode || 'first';
const RATE = Number(args.rate ?? 10), SECONDS = Number(args.seconds ?? 60), TIMEOUT = Number(args.timeout ?? 30_000);
const MAX_INFLIGHT = Number(args['max-inflight'] ?? 500), INSECURE = args.insecure === 'true', START = Number(args['start-at'] || 0);
const [SHARD, SHARDS] = String(args.shard || '0/1').split('/').map(Number);

const isPrivate = (h) => { const m = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(h); if (!m) return false; const [x, y] = [+m[1], +m[2]]; return x === 10 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168); };
const fail = (msg) => { console.error(msg); process.exit(2); };
const u = (() => { try { return new URL(BASE); } catch { return null; } })();
const host = u?.hostname.replace(/^\[|\]$/g, '');
if (!u || !['http:', 'https:'].includes(u.protocol) || !(['127.0.0.1', '::1', 'localhost'].includes(host) || isPrivate(host))) fail('只能对本机或内网压测（http:// 或 https://，127.0.0.1 / ::1 / localhost / 10.x / 172.16–31.x / 192.168.x），不连公网。');
if (!['first', 'revisit'].includes(MODE)) fail(`--mode 要是 first / revisit：${MODE}`);
if (!(RATE > 0) || !(SECONDS > 0) || !(SHARDS >= 1) || !(SHARD >= 0 && SHARD < SHARDS)) fail('--rate、--seconds 要大于 0，--shard 要是 i/n、0 ≤ i < n');
if (!args.paths) fail('要给 --paths（一行一个路径）');
const PATHS = fs.readFileSync(args.paths, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith('#'));
if (!PATHS.length || PATHS.some((p) => !p.startsWith('/'))) fail('--paths 里每一行都要是 / 开头的路径');
const ORIGIN = `${u.protocol}//${u.host}`;

// 一次页面载入：一条连线、所有档一起要（HTTP/2 多路复用），全部收完才算完成
function load(cond) {
  return new Promise((resolve) => {
    const t0 = performance.now(), out = { ok: true, bytes: 0, status: {}, err: null, ms: 0 };
    const s = http2.connect(ORIGIN, u.protocol === 'https:' && INSECURE ? { rejectUnauthorized: false } : {});
    let left = PATHS.length, done = false;
    const finish = (err) => {
      if (done) return; done = true; clearTimeout(timer);
      if (err) { out.ok = false; out.err = err; }
      out.ms = performance.now() - t0; s.destroy(); resolve(out);
    };
    const timer = setTimeout(() => finish('timeout'), TIMEOUT);
    s.on('error', (e) => finish(e.code || 'error'));
    for (const p of PATHS) {
      const h = { ':path': p, 'accept-encoding': 'br, gzip', ...(cond?.[p] || {}) };
      const r = s.request(h);
      r.on('response', (hd) => { const c = hd[':status']; out.status[c] = (out.status[c] || 0) + 1; if (c >= 400) out.ok = false; if (cond === null) learned[p] = hd; });
      r.on('data', (b) => { out.bytes += b.length; });
      r.on('end', () => { if (--left === 0) finish(null); });
      r.on('error', (e) => finish(e.code || 'stream'));
      r.end();
    }
  });
}

const learned = {};
const condHeaders = () => Object.fromEntries(PATHS.map((p) => [p, Object.fromEntries([
  ['if-none-match', learned[p]?.etag], ['if-modified-since', learned[p]?.['last-modified']]].filter(([, v]) => v))]));

const pct = (a, q) => (a.length ? Math.round(a[Math.min(a.length - 1, Math.floor(q * a.length))]) : null);
async function main() {
  let cond;
  const until = (t) => new Promise((r) => setTimeout(r, Math.max(0, t - Date.now())));
  // 重访的预热放在开始前 2 秒：中间若有部署换了首页，ETag 才不会是旧的（第四十六次第二轮全是 200 就是这样）
  if (MODE === 'revisit') { if (START) await until(START - 2000); const w = await load(null); if (!w.ok) fail(`重访的预热失败：${w.err || JSON.stringify(w.status)}`); cond = condHeaders(); }
  if (START) await until(START);
  const myRate = RATE / SHARDS, total = Math.round(myRate * SECONDS), gap = 1000 / myRate;
  const res = { started: 0, ok: 0, failed: 0, timeout: 0, skipped: 0, bytes: 0, status: {}, errors: {} }, ms = [];
  let inflight = 0; const t0 = performance.now(), all = [];
  for (let i = 0; i < total; i++) {
    const at = t0 + (i + SHARD / SHARDS) * gap; const wait = at - performance.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    if (inflight >= MAX_INFLIGHT) { res.skipped++; continue; }
    inflight++; res.started++;
    all.push(load(cond).then((o) => {
      inflight--; res.bytes += o.bytes;
      for (const [k, v] of Object.entries(o.status)) res.status[k] = (res.status[k] || 0) + v;
      if (o.ok) { res.ok++; ms.push(o.ms); } else if (o.err === 'timeout') res.timeout++; else { res.failed++; res.errors[o.err || 'status'] = (res.errors[o.err || 'status'] || 0) + 1; }
    }));
  }
  const sent = (performance.now() - t0) / 1000;
  await Promise.all(all);
  const secs = (performance.now() - t0) / 1000;
  ms.sort((a, b) => a - b);
  console.log('RESULT ' + JSON.stringify({ mode: MODE, shard: `${SHARD}/${SHARDS}`, paths: PATHS.length, rate: +(res.started / sent).toFixed(2), ...res,
    msP50: pct(ms, 0.5), msP95: pct(ms, 0.95), msP99: pct(ms, 0.99), msMax: pct(ms, 1), bytesPerLoad: res.started ? Math.round(res.bytes / res.started) : 0,
    mbPerSec: +(res.bytes / 1048576 / secs).toFixed(2), seconds: +secs.toFixed(1) }));
}
main();
