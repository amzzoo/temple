import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { WebSocketServer } from 'ws';
import { PROTOCOL } from '../shared/rules.js';
import { record, concat } from '../shared/wire.js';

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
  const p = spawn(process.execPath, ['scripts/loadtest.js', '--url', `ws://127.0.0.1:${port}/ws`, '--n', '1', '--minutes', '0.1', '--scenario', 'churn', '--stay', '30', '--gap', '0', '--report', '2'], { cwd: new URL('..', import.meta.url).pathname });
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
