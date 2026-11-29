// #200 方案 A 的实测：经过测试用 Nginx 开 n 条 /ws，每条送 hello，记下结果（入寺 snapshot / bye:原因 / HTTP 503 或 429 / 错误 / 逾时）
//   node perip.mjs --url ws://host:port/ws --n 100 [--spread 0] [--hold 3000] [--ip one|distinct|v6] [--xff 1.2.3.4] [--v 22]
// --ip distinct：每条带不同的 X-Test-IP（测试用 Nginx 照它当来源 IP，模拟很多人各自一个 IP）；v6：同一个 /64 里不同的位址
// --xff：每条另外带一个伪造的 X-Forwarded-For（检查 Nginx 有没有把它盖掉）
// 只连内网的压测模式服务器
import ws from '/home/ubuntu/w3lt/WSDIR/node_modules/ws/index.js';
const { WebSocket } = ws;
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
const URL_ = arg('url'), N = +arg('n', 20), SPREAD = +arg('spread', 0), HOLD = +arg('hold', 3000), IP = arg('ip', 'one'), XFF = arg('xff', ''), V = +arg('v', 22);
const out = {}, add = (k) => { out[k] = (out[k] || 0) + 1; };
const t0 = Date.now(), lat = [];
let done = 0;
await new Promise((resolve) => {
  for (let i = 0; i < N; i++) setTimeout(() => {
    const headers = {};
    if (IP === 'distinct') headers['X-Test-IP'] = `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`;
    if (IP === 'v6') headers['X-Test-IP'] = `2001:db8:1:2::${(i + 1).toString(16)}`;
    if (XFF) headers['X-Forwarded-For'] = XFF.replace('{i}', i);
    const ws = new WebSocket(URL_, { headers, handshakeTimeout: 10000 });
    let fin = false; const s = Date.now();
    const end = (k) => { if (fin) return; fin = true; add(k); lat.push(Date.now() - s); setTimeout(() => { try { ws.close(); } catch {} }, k === 'snapshot' ? HOLD : 0); if (++done === N) setTimeout(resolve, HOLD + 500); };
    ws.on('unexpected-response', (req, res) => { end('http:' + res.statusCode); req.destroy(); });
    ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: V, token: ('pt' + i + 'abcdefghijklmnopqrstuvwxyz0123').slice(0, 24) })));
    ws.on('message', (d, bin) => {
      if (!bin) { try { const m = JSON.parse(String(d)); if (m.t === 'bye') return end('bye:' + m.reason); } catch {} }
      else end('snapshot'); // 二进制：入寺的快照（或排队）
    });
    ws.on('error', (e) => end('error:' + (e.code || e.message).slice(0, 30)));
    setTimeout(() => end('timeout'), 15000);
  }, N > 1 ? (SPREAD * i) / (N - 1) : 0);
});
lat.sort((x, y) => x - y);
console.log('RESULT ' + JSON.stringify({ n: N, spreadMs: SPREAD, ip: IP, xff: !!XFF, out, p50: lat[lat.length >> 1], max: lat.at(-1), ms: Date.now() - t0 }));
process.exit(0);
