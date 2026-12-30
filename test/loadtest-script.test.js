import './_static-cache.js'; // 起服务器的共用压好的静态档
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url'; // 不用 .pathname：Windows 上是 /C:/…，spawn 找不到目录（ENOENT），测试失败又没关掉服务器，整个 npm test 卡住
import { WebSocketServer } from 'ws';
import { PROTOCOL } from '../shared/rules.js';
import { record, concat } from '../shared/wire.js';

// 四项都是另开进程照真实时间跑十几、二十几秒，几乎都在等：各有各的服务器和端口，一起跑，时间只算最久的那一项
describe('压测程序', { concurrency: true }, () => {
// scripts/loadtest.js 自己的统计（#176 ChatGPT）：观礼的连线被服务器直接断开（没有 bye），要算意外断线、数据不完整。
// 假的服务器：一般的 hello 回 bye:full（寺里满了）；观礼的 hello 回观礼快照，过一下就直接断开
test('压测程序：观礼的连线意外断开算意外断线，数据不完整', async () => {
  const srv = http.createServer((req, res) => {
    if (req.url === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ loadtest: true, protocol: PROTOCOL, seats: 1 })); }
    res.writeHead(404); res.end();
  });
  let watchers = 0; const tokens = [];
  const wss = new WebSocketServer({ server: srv, path: '/ws' });
  wss.on('connection', (ws) => ws.on('message', (data) => {
    const m = JSON.parse(String(data));
    if (m.t !== 'hello') return;
    if (!m.watch) { ws.send(JSON.stringify({ t: 'bye', reason: 'full' })); return ws.close(); }
    watchers++; tokens.push(m.token);
    ws.send(concat([record({ t: 'snapshot', watch: true, you: null, free: 0, people: [], count: 1, now: Date.now() })]));
    setTimeout(() => ws.terminate(), 300); // 没有 bye，直接断
  }));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const p = spawn(process.execPath, ['scripts/loadtest.js', '--url', `ws://127.0.0.1:${port}/ws`, '--n', '1', '--minutes', '0.1', '--scenario', 'churn', '--stay', '30', '--gap', '0', '--report', '2'], { cwd: fileURLToPath(new URL('..', import.meta.url)) });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  const code = await new Promise((r) => p.on('exit', r));
  wss.close(); srv.close();
  assert.ok(watchers >= 2, `断了以后换一个新访客再来观礼：${watchers} 次\n${out}`);
  assert.equal(new Set(tokens).size, tokens.length, `每次都是新的身份（新的 token）：${tokens}`);
  const lost = +out.match(/没有 bye 的意外断线：(\d+)/)[1];
  assert.ok(lost >= 2 && lost <= watchers, `每次观礼断线都算一次（${lost} 次断线、${watchers} 次观礼）`);
  assert.match(out, /数据不完整：.*意外断线/, out);
  assert.equal(code, 1);
});

// 观礼后按"入寺"进来的人断线重连（--rejoin）：重连送一般的 hello，不是观礼的 hello（原来会当成"没拿回原座位"，#176 第二轮流动压测）。
// 假的服务器：每个 token 第一次一般的 hello 回 bye:full；观礼后发 watch{free:1}，再送一般的 hello 就入寺；入寺过的 token 再来就照原座位入寺
test('压测程序：观礼后入寺的人断线重连，送一般的 hello、拿回原座位', async () => {
  const srv = http.createServer((req, res) => {
    if (req.url === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ loadtest: true, protocol: PROTOCOL, seats: 1 })); }
    res.writeHead(404); res.end();
  });
  const seen = new Map(), entered = new Map(), afterEnter = []; let next = 1;
  const enter = (ws, token) => {
    if (!entered.has(token)) entered.set(token, next++);
    const id = 'p' + entered.get(token);
    ws.id = id;
    ws.send(concat([record({ t: 'snapshot', you: id, people: [{ id, seat: entered.get(token), color: 0, n: 7, sitting: false, away: false, x: 0, z: 0, dx: 0, dz: 0 }], count: 1, now: Date.now() })]));
  };
  const wss = new WebSocketServer({ server: srv, path: '/ws' });
  wss.on('connection', (ws) => ws.on('message', (data) => {
    const m = JSON.parse(String(data));
    if (m.t === 'move' && ws.id) return ws.send(concat([record({ t: 'ev', a: 'move', id: ws.id, x: m.x, z: m.z })])); // 照样确认，不让走路卡住时间
    if (m.t !== 'hello') return;
    if (entered.has(m.token)) { afterEnter.push(!!m.watch); if (!m.watch) return enter(ws, m.token); }
    if (m.watch) {
      ws.send(concat([record({ t: 'snapshot', watch: true, you: null, free: 0, people: [], count: 1, now: Date.now() })]));
      return setTimeout(() => ws.readyState === 1 && ws.send(concat([record({ t: 'watch', free: 1 }), record({ t: 'wq', pos: 1, hold: 20000 })])), 100); // 有空位、轮到了（#116 先来先得）
    }
    if (seen.has(m.token)) return enter(ws, m.token); // 观礼中按"入寺"
    seen.set(m.token, true); ws.send(JSON.stringify({ t: 'bye', reason: 'full' })); ws.close();
  }));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const p = spawn(process.execPath, ['scripts/loadtest.js', '--url', `ws://127.0.0.1:${port}/ws`, '--n', '1', '--minutes', '0.1', '--scenario', 'churn', '--stay', '1', '--gap', '0', '--rejoin', '1', '--rejoin-after', '0.2-0.3', '--report', '2'], { cwd: fileURLToPath(new URL('..', import.meta.url)) });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  await new Promise((r) => p.on('exit', r));
  wss.close(); srv.close();
  assert.ok(afterEnter.length >= 1, `入寺后至少断线重连一次\n${out}`);
  assert.deepEqual(afterEnter.filter(Boolean), [], `重连都是一般的 hello（不是观礼）\n${out}`);
  assert.match(out, /没拿回 0 /, out);
});

// --scenario maps（#414 第 6 步）：对真的服务器（压测模式）跑：有人真的传送到竹林精舍，服务器 count 的各图人数（m）和脚本自己数的一样
test('压测程序：maps 场景真的传送，各图人数和服务器的一样', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { start } = await import('../server/main.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'js-ltmaps-'));
  const app = start({ LOADTEST: '1', LOADTEST_SEATS: '50', ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir });
  let out = '', code;
  try {
    await new Promise((r) => app.server.once('listening', r));
    const port = app.server.address().port;
    const p = spawn(process.execPath, ['scripts/loadtest.js', '--url', `ws://127.0.0.1:${port}/ws`, '--n', '10', '--minutes', '0.4', '--scenario', 'maps', '--hop', '3-6', '--report', '4'], { cwd: fileURLToPath(new URL('..', import.meta.url)) });
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
    code = await new Promise((r) => p.on('exit', r));
  } finally { await app.stop(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
  const lines = [...out.matchAll(/传送：发 (\d+) 到 (\d+)[^|]*\| 各图（服务器 m）([^（]*)（脚本自己数 ([^）]*)）/g)];
  assert.ok(lines.length >= 2, out);
  assert.ok(lines.reduce((n, m) => n + +m[2], 0) >= 4, `四成以上的人传送到了：\n${out}`);
  const last = lines.at(-1);
  assert.match(last[3], /bamboo [1-9]/, `竹林精舍有人：${last[0]}`);
  const parse = (t) => Object.fromEntries([...t.matchAll(/([a-z]+) (\d+)/g)].map((m) => [m[1], +m[2]]));
  const srv = parse(last[3]), mine = parse(last[4]);
  for (const k of Object.keys(mine)) assert.equal(srv[k], mine[k], `${k}：服务器 ${last[3]}、脚本 ${last[4]}`);
  assert.equal(code, 0, out);
});

// --scenario wasd（MOVE_MODE / #10）：照浏览器的 WASD 走，真的服务器都确认、不撞到移动的限流（每人两次至少隔 280 毫秒）
test('压测程序：wasd 场景照浏览器的节奏送 move，服务器都确认', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { start } = await import('../server/main.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'js-ltwasd-'));
  const app = start({ LOADTEST: '1', LOADTEST_SEATS: '50', ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir });
  let out = '', code;
  try {
    await new Promise((r) => app.server.once('listening', r));
    const port = app.server.address().port;
    const p = spawn(process.execPath, ['scripts/loadtest.js', '--url', `ws://127.0.0.1:${port}/ws`, '--n', '8', '--minutes', '0.3', '--scenario', 'wasd', '--turn', '0.3-1', '--report', '4'], { cwd: fileURLToPath(new URL('..', import.meta.url)) });
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
    code = await new Promise((r) => p.on('exit', r));
  } finally { await app.stop(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
  const moves = [...out.matchAll(/^\d+s wasd.*?移动：选目的地 [^ ]+ 发 [^ ]+ 确认 (\d+) 拒绝 (.+?) 无回音 (\d+)/gm)];
  assert.ok(moves.length >= 2, out);
  assert.ok(moves.reduce((n, m) => n + +m[1], 0) >= 20, `一直在转向、送 move：\n${out}`);
  // blocked 容许极少数：压测程序照自己推算的位置挑最远点，服务器从晚几十毫秒的位置检查，人刚好在墙角时会差几公分（离线量过：差 50–150 毫秒时每次 0.1–0.4%，#651 的 CI 碰到 1 次）
  let blocked = 0;
  for (const m of moves) { const rest = m[2].replace(/blocked (\d+)/, (_, n) => { blocked += +n; return '0'; }); assert.equal(rest, '0', `没有因为 rate 等别的原因被拒绝：${m[0]}`); assert.equal(m[3], '0', m[0]); }
  assert.ok(blocked <= Math.max(2, moves.reduce((n, m) => n + +m[1], 0) * 0.03), `blocked 太多（${blocked}）：\n${out}`);
  assert.equal(code, 0, out);
});
});
