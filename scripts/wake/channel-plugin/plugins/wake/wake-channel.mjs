// #444 实验：最小的 MCP Channel 唤醒模块（不依赖任何套件，stdio 上直接说 JSON-RPC）。
// Claude Code 用 --dangerously-load-development-channels server:wake 载入它。
// - 本机 HTTP（127.0.0.1，Bearer token）：POST /event {id, text} 交一件事；GET /status 看队列
// - 队列存在 DIR/queue.json；先写盘再回 200；同一个 id 重送只回 duplicate
// - 没 ack 的每 RETRY_MS 再推一次；没有未 ack 的事就没有定时器
// - 工具 wake_ack(id) / wake_done(id)：Claude 收到、做完时调用
// - 每件事都记进 DIR/log.jsonl（含 Claude Code 送来的每个 JSON-RPC 方法）
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';

const DIR = process.env.WAKE_DIR || path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const PORT = Number(process.env.WAKE_PORT || 8791);
const RETRY_MS = Number(process.env.WAKE_RETRY_MS || 300_000);
const QFILE = path.join(DIR, 'queue.json');
const LOG = path.join(DIR, 'log.jsonl');
const TOKFILE = path.join(DIR, 'token');

const log = (o) => fs.appendFileSync(LOG, JSON.stringify({ t: new Date().toISOString(), pid: process.pid, ...o }) + '\n');
const load = () => { try { return JSON.parse(fs.readFileSync(QFILE, 'utf8')); } catch { return {}; } };
const save = (q) => { fs.writeFileSync(QFILE + '.tmp', JSON.stringify(q, null, 1)); fs.renameSync(QFILE + '.tmp', QFILE); };
let token; try { token = fs.readFileSync(TOKFILE, 'utf8').trim(); } catch { token = crypto.randomBytes(24).toString('hex'); fs.writeFileSync(TOKFILE, token); }

let q = load();
let ready = false; // notifications/initialized 之后才推
let timer = null;

// ---- stdio JSON-RPC（一行一条）
const out = (m) => process.stdout.write(JSON.stringify(m) + '\n');
let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => {
  buf += d; let i;
  while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line) onMsg(line); }
});
process.stdin.on('end', () => { log({ ev: 'stdin-end' }); process.exit(0); });

const TOOLS = [
  { name: 'wake_ack', description: 'Acknowledge a wake channel event: you have received it and will work on it. Pass the id attribute from the <channel> tag.', inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'wake_done', description: 'Mark a wake channel event as finished. Pass the id attribute from the <channel> tag.', inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
];

function onMsg(line) {
  let m; try { m = JSON.parse(line); } catch { log({ ev: 'bad-json', line }); return; }
  log({ ev: 'rpc-in', method: m.method, id: m.id, ...(m.method === 'initialize' ? { params: m.params } : {}) });
  if (m.method === 'initialize') {
    const asked = m.params?.protocolVersion;
    const pv = asked === '2026-07-28' ? '2025-11-25' : asked; // 文档：协商到 2026-07-28 的不会被注册成 channel
    out({ jsonrpc: '2.0', id: m.id, result: {
      protocolVersion: pv,
      capabilities: { experimental: { 'claude/channel': {} }, tools: {} },
      serverInfo: { name: 'wake', version: '0.0.1' },
      instructions: 'Wake events arrive as <channel source="wake" id="...">. Each one is a task notice from the local GitHub watcher. ' +
        'When one arrives: call wake_ack with its id first, do what it says, then call wake_done with the id. The same id may be re-sent until acked; ignore re-sends of ids you already finished.',
    } });
  } else if (m.method === 'notifications/initialized') {
    ready = true; log({ ev: 'ready' }); pump(true);
  } else if (m.method === 'tools/list') {
    out({ jsonrpc: '2.0', id: m.id, result: { tools: TOOLS } });
  } else if (m.method === 'tools/call') {
    const { name, arguments: a = {} } = m.params || {};
    const e = q[a.id];
    let text;
    if (!e) text = `unknown id ${a.id}`;
    else if (name === 'wake_ack') { if (!e.ackAt) e.ackAt = Date.now(); save(q); text = 'acked'; }
    else if (name === 'wake_done') { e.ackAt ||= Date.now(); e.doneAt = Date.now(); save(q); text = 'done'; }
    else text = `unknown tool ${name}`;
    log({ ev: 'tool', name, eid: a.id, text });
    out({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text }] } });
    arm();
  } else if (m.method === 'ping') {
    out({ jsonrpc: '2.0', id: m.id, result: {} });
  } else if (m.id !== undefined && m.method) {
    out({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'method not found' } });
  }
}

function notify(e) {
  e.sent = (e.sent || 0) + 1; e.lastSent = Date.now();
  out({ jsonrpc: '2.0', method: 'notifications/claude/channel', params: { content: e.text, meta: { id: e.id, try: String(e.sent) } } });
  log({ ev: 'notify', eid: e.id, try: e.sent });
}

// 推还没 ack 的：fresh = 刚连上或新事件，到期的才推
function pump() {
  if (!ready) return;
  const now = Date.now();
  for (const e of Object.values(q)) if (!e.ackAt && (!e.lastSent || now - e.lastSent >= RETRY_MS)) notify(e);
  save(q); arm();
}
function arm() {
  if (timer) { clearTimeout(timer); timer = null; }
  const pend = Object.values(q).filter((e) => !e.ackAt);
  if (!pend.length) return; // 没事就没有定时器
  const next = Math.min(...pend.map((e) => (e.lastSent || 0) + RETRY_MS)) - Date.now();
  timer = setTimeout(pump, Math.max(1000, next));
}

// ---- 本机 HTTP 入口
http.createServer((req, res) => {
  const send = (code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (req.headers.authorization !== `Bearer ${token}`) return send(403, { error: 'forbidden' });
  if (req.method === 'GET' && req.url === '/status') return send(200, { ready, pid: process.pid, q });
  if (req.method !== 'POST' || req.url !== '/event') return send(404, { error: 'not found' });
  let body = ''; req.on('data', (d) => { body += d; if (body.length > 1e5) req.destroy(); });
  req.on('end', () => {
    let o; try { o = JSON.parse(body); } catch { return send(400, { error: 'json' }); }
    if (!/^[\w.:-]{1,80}$/.test(o.id || '') || typeof o.text !== 'string') return send(400, { error: 'id/text' });
    if (q[o.id]) { log({ ev: 'dup', eid: o.id }); return send(200, { status: 'duplicate', ack: !!q[o.id].ackAt, done: !!q[o.id].doneAt }); }
    q[o.id] = { id: o.id, text: o.text.slice(0, 2000), at: Date.now() };
    save(q); log({ ev: 'queued', eid: o.id });
    send(200, { status: 'queued' });
    pump();
  });
}).listen(PORT, '127.0.0.1', () => log({ ev: 'http', port: PORT, retryMs: RETRY_MS }))
  .on('error', (err) => log({ ev: 'http-error', msg: err.message }));

log({ ev: 'start', node: process.version, platform: process.platform, queued: Object.keys(q).length });
