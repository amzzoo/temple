// #200 方案 A 的实测：经过测试用 Nginx 开 n 条 /ws，每条送 hello，记下结果（入寺 snapshot / bye:原因 / HTTP 503 或 429 / 错误 / 逾时）
//   node perip.mjs --url ws://host:port/ws --n 100 [--spread 0] [--hold 3000] [--ip one|distinct|v6] [--xff 1.2.3.4] [--v 22]
// --ip distinct：每条带不同的 X-Test-IP（测试用 Nginx 照它当来源 IP，模拟很多人各自一个 IP）；v6：同一个 /64 里不同的位址
// --xff：每条另外带一个伪造的 X-Forwarded-For（检查 Nginx 有没有把它盖掉）
// 只连内网的压测模式服务器
import ws from '/home/ubuntu/w3lt/WSDIR/node_modules/ws/index.js';
const { WebSocket } = ws;
import { decode } from '/home/ubuntu/w3lt/WSDIR/shared/wire.js'; // 二进制消息照线上格式拆开：排队（queue）不是入寺（#290 Codex）
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
const URL_ = arg('url'), N = +arg('n', 20), SPREAD = +arg('spread', 0), HOLD = +arg('hold', 3000), IP = arg('ip', 'one'), XFF = arg('xff', ''), V = +arg('v', 22);
const out = {}, add = (k) => { out[k] = (out[k] || 0) + 1; };
const t0 = Date.now(), lat = [], qlat = [];
const WAIT = +arg('wait', 30000); // 排队的人最多等多久入寺
let done = 0;
await new Promise((resolve) => {
  for (let i = 0; i < N; i++) setTimeout(() => {
    const headers = {};
    if (IP === 'distinct') headers['X-Test-IP'] = `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`;
    if (IP === 'v6') headers['X-Test-IP'] = `2001:db8:1:2::${(i + 1).toString(16)}`;
    if (XFF) headers['X-Forwarded-For'] = XFF.replace('{i}', i);
    const ws = new WebSocket(URL_, { headers, handshakeTimeout: 10000 });
    let fin = false; const s = Date.now();
    const end = (k) => { if (fin) return; fin = true; add(k); if (k.startsWith('snapshot')) lat.push(Date.now() - s); setTimeout(() => { try { ws.close(); } catch {} }, k.startsWith('snapshot') ? HOLD : 0) /* 排过队才入寺的也照样留 --hold（#291 Codex） */ + (0); if (++done === N) setTimeout(resolve, HOLD + 500); };
    ws.on('unexpected-response', (req, res) => { end('http:' + res.statusCode); req.destroy(); });
    ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: V, token: ('pt' + i + 'abcdefghijklmnopqrstuvwxyz0123').slice(0, 24) })));
    let queued = false;
    ws.on('message', (d, bin) => {
      for (const m of decode(d, bin)) {
        if (m.t === 'bye') return end((queued ? 'queued→' : '') + 'bye:' + m.reason);
        if (m.t === 'snapshot') return end(queued ? 'snapshot（排过队）' : 'snapshot');
        if (m.t === 'queue' && !queued) { queued = true; qlat.push(Date.now() - s); }
      }
    });
    ws.on('error', (e) => end('error:' + (e.code || e.message).slice(0, 30)));
    setTimeout(() => end(queued ? 'queued→timeout' : 'timeout'), WAIT);
  }, N > 1 ? (SPREAD * i) / (N - 1) : 0);
});
lat.sort((x, y) => x - y); qlat.sort((x, y) => x - y);
console.log('RESULT ' + JSON.stringify({ n: N, spreadMs: SPREAD, ip: IP, xff: !!XFF, out, snapP50: lat[lat.length >> 1], snapMax: lat.at(-1), queued: qlat.length, queueFirstMax: qlat.at(-1), ms: Date.now() - t0 }));
process.exit(0);
