// 方案 A 第三段（#326，PROTOCOL 23）：观礼和排队入寺分开。只有自己按「排队入寺」才发号；有空位又没人在等就直接入寺；
// 轮到了没来就拿掉、如实说，不自动重排；I5：没有人要求时候补是空的，有空位时新来的访客一定进得来（7282230420 的锁门）
import './_static-cache.js'; // 起服务器的共用压好的静态档
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { start } from '../server/main.js';
import { PROTOCOL } from '../shared/rules.js';
import { decode } from '../shared/wire.js';

const made = [];
const tmp = (p) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), p)); made.push(d); return d; };
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tok = (s) => (s + '-aaaaaaaaaaaaaaaaaaaaaaaa').slice(0, 24);
const rip = () => `10.${(Math.random() * 250) | 0}.${(Math.random() * 250) | 0}.${(Math.random() * 250) | 0}`;

async function boot(env = {}) {
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', AOI_WORKER: 'off', DATA_DIR: tmp('js-wl3-'), MAX_PER_IP: '1000', WATCH_MS: '100', ...env });
  await new Promise((r) => app.server.once('listening', r));
  app.port = app.server.address().port;
  return app;
}
function client(app, token, hello = {}, ip = rip()) {
  const ws = new WebSocket(`ws://127.0.0.1:${app.port}/ws`, { headers: { 'X-Forwarded-For': ip } });
  const c = { ws, msgs: [], waiters: [] };
  ws.on('message', (d, bin) => { for (const m of decode(d, bin)) { c.msgs.push(m); for (const w of [...c.waiters]) if (w.f(m)) { c.waiters.splice(c.waiters.indexOf(w), 1); w.res(m); } } });
  ws.on('error', () => {});
  c.send = (o) => ws.send(JSON.stringify(o));
  c.open = new Promise((r) => ws.once('open', () => { if (token) c.send({ t: 'hello', v: PROTOCOL, token, ...hello }); r(); }));
  c.next = (f, ms = 3000) => { const hit = c.msgs.find(f); if (hit) return Promise.resolve(hit); return new Promise((res, rej) => { c.waiters.push({ f, res }); setTimeout(() => rej(new Error('timeout')), ms); }); };
  c.after = (f, ms = 3000) => { const n = c.msgs.length; return c.next((m) => c.msgs.indexOf(m) >= n && f(m), ms); };
  c.closed = new Promise((r) => ws.on('close', (code) => r(code)));
  return c;
}
const lease = async (app, body) => {
  const r = await fetch(`http://127.0.0.1:${app.port}/watch/lease`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': rip() }, body: JSON.stringify(body) });
  return { status: r.status, j: r.status === 204 ? null : await r.json().catch(() => null) };
};

test('#326 第三段 I5：只观礼、不要求入寺的人不锁门；有空位时新来的访客一定进得来', async () => {
  const app = await boot({ LOADTEST: '1', LOADTEST_SEATS: '1' });
  const cs = [];
  try {
    const a = client(app, tok('a')); cs.push(a); await a.next((m) => m.t === 'snapshot' && !m.watch);
    const w = client(app, tok('w'), { watch: true }); cs.push(w); // 寺里满了，来观礼
    const ws = await w.next((m) => m.t === 'snapshot' && m.watch);
    assert.equal(ws.pos ?? 0, 0, '观礼不会自动进候补');
    assert.equal(app.waitlist.size, 0, '没有人要求：候补是空的');
    a.ws.close(); await a.closed; // 在寺的人离开（断线后宽限期，座位还在）
    app.room.remove(app.room.byToken.get(tok('a'))); // 直接拿掉，空出座位
    await sleep(150);
    const n = client(app, tok('n')); cs.push(n);
    const sn = await n.next((m) => m.t === 'snapshot' || m.t === 'bye' || (m.t === 'queue'), 3000);
    assert.equal(sn.t, 'snapshot', `新来的访客进得来（原来：观礼者自动排队，空位留给不想入寺的人，新访客 bye:full）；收到 ${JSON.stringify(sn)}`);
  } finally { for (const c of cs) c.ws.close(); await app.stop(); }
});

test('#326 第三段：按「排队入寺」才发号；有空位又没人在等就直接入寺（wq{go}）；取消就拿掉', async () => {
  const app = await boot({ LOADTEST: '1', LOADTEST_SEATS: '1' });
  const cs = [];
  try {
    const a = client(app, tok('a')); cs.push(a); await a.next((m) => m.t === 'snapshot' && !m.watch);
    const w = client(app, tok('w'), { watch: true }); cs.push(w); await w.next((m) => m.t === 'snapshot' && m.watch);
    w.send({ t: 'wait' });
    const q = await w.after((m) => m.t === 'wq');
    assert.equal(q.pos, 1, '满了：发号、第 1 位');
    assert.equal(app.waitlist.size, 1);
    w.send({ t: 'wait' }); assert.equal((await w.after((m) => m.t === 'wq')).pos, 1, '再按一次：回原来的位置（I4）');
    w.send({ t: 'unwait' }); assert.equal((await w.after((m) => m.t === 'wq')).pos, 0);
    assert.equal(app.waitlist.size, 0, '取消就拿掉');
    app.room.remove(app.room.byToken.get(tok('a'))); await sleep(150); // 空出座位，没有人在等
    w.send({ t: 'wait' });
    const g = await w.after((m) => m.t === 'wq');
    assert.equal(g.go, true, '有空位又没人在等：直接入寺');
    assert.equal(app.waitlist.size, 0, '直接入寺不发号');
    w.send({ t: 'hello', v: PROTOCOL, token: tok('w') }); // 浏览器照一般的 hello 入寺
    const s = await w.after((m) => m.t === 'snapshot' || (m.t === 'no' && m.a === 'hello'));
    assert.equal(s.t, 'snapshot', '观礼的人有空位时入寺不会被回 no:full');
    assert.ok(!s.watch);
  } finally { for (const c of cs) c.ws.close(); await app.stop(); }
});

test('#326 第三段：轮到了没来就拿掉、如实说（wq reason timeout），不自动重排；租约：只有要求才拿、可以取消、超时 404 不自动重拿', async () => {
  const app = await boot({ LOADTEST: '1', LOADTEST_SEATS: '1', WATCH_HOLD_MS: '300' });
  const cs = [];
  try {
    const a = client(app, tok('a')); cs.push(a); await a.next((m) => m.t === 'snapshot' && !m.watch);
    const w = client(app, tok('w'), { watch: true }); cs.push(w); await w.next((m) => m.t === 'snapshot' && m.watch);
    w.send({ t: 'wait' }); await w.after((m) => m.t === 'wq' && m.pos === 1);
    app.room.remove(app.room.byToken.get(tok('a'))); // 空出座位：请 w
    await w.next((m) => m.t === 'wq' && m.hold > 0);
    const t = await w.next((m) => m.t === 'wq' && m.reason === 'timeout', 3000); // 没来入寺：300 ms 后拿掉
    assert.equal(t.pos, 0);
    await sleep(300);
    assert.equal(app.waitlist.size, 0, '不自动重排（原来：排到最后）');
    // 租约：自己要求才拿；满了才发号
    const b = client(app, tok('b')); cs.push(b); await b.next((m) => m.t === 'snapshot' && !m.watch); // 又满了
    const l = await lease(app, {});
    assert.equal(l.status, 200); assert.equal(l.j.pos, 1);
    assert.equal((await lease(app, { id: l.j.id, cancel: true })).status, 204);
    assert.equal(app.waitlist.size, 0, '共享画面也能取消');
    assert.equal((await lease(app, { id: l.j.id })).status, 404, '取消了的租约不能再续');
    app.room.remove(app.room.byToken.get(tok('b'))); await sleep(150);
    const d = await lease(app, {});
    assert.deepEqual(d.j, { go: true, pos: 0 }, '有空位又没人在等：租约直接回可以入寺，不发号');
  } finally { for (const c of cs) c.ws.close(); await app.stop(); }
});

test('#372 审计：同一个 token 两个观礼分页，在一个按「取消候补」，两个都收到不在候补了（不会一直显示第 N 位）', async () => {
  const app = await boot({ LOADTEST: '1', LOADTEST_SEATS: '1' });
  const cs = [];
  try {
    const a = client(app, tok('a')); cs.push(a); await a.next((m) => m.t === 'snapshot' && !m.watch);
    const t1 = client(app, tok('t'), { watch: true }); cs.push(t1); await t1.next((m) => m.t === 'snapshot' && m.watch);
    const t2 = client(app, tok('t'), { watch: true }); cs.push(t2); await t2.next((m) => m.t === 'snapshot' && m.watch);
    t1.send({ t: 'wait' }); await t1.after((m) => m.t === 'wq' && m.pos === 1);
    t2.send({ t: 'wait' }); await t2.after((m) => m.t === 'wq' && m.pos === 1); // 同一张票：两个分页都是第 1 位
    const w2 = t2.after((m) => m.t === 'wq' && m.pos === 0);
    t1.send({ t: 'unwait' });
    await t1.after((m) => m.t === 'wq' && m.pos === 0);
    assert.equal((await w2).pos, 0, '另一个分页也知道不在候补了');
    assert.equal(app.waitlist.size, 0);
  } finally { for (const c of cs) c.ws.close(); await app.stop(); }
});

test('#372 审计：同一个网路的票满了，但有空位又没人在等：直接入寺（go），不说排不进去', async () => {
  const app = await boot({ LOADTEST: '1', LOADTEST_SEATS: '1', MAX_PER_IP: '1' });
  const cs = [], ip = '10.9.9.9';
  try {
    const a = client(app, tok('a')); cs.push(a); await a.next((m) => m.t === 'snapshot' && !m.watch); // 寺里满了
    const x = client(app, tok('x'), { watch: true }, ip); cs.push(x); await x.next((m) => m.t === 'snapshot' && m.watch);
    x.send({ t: 'wait' }); await x.after((m) => m.t === 'wq' && m.pos === 1); // 同一个网路的人排上（这个网路的票满了：1 张）
    x.ws.close(); await x.closed; await sleep(100); // 断线：票留着（宽限期内），但人不在、不会被请
    app.room.remove(app.room.byToken.get(tok('a'))); await sleep(150); // 空出座位，现在在等的人没有
    const w = client(app, tok('w'), { watch: true }, ip); cs.push(w); await w.next((m) => m.t === 'snapshot' && m.watch);
    w.send({ t: 'wait' });
    const r = await w.after((m) => m.t === 'wq');
    assert.equal(r.go, true, `有空位又没人在等：不用排（原来先查票数，回 busy、说排不进去）；收到 ${JSON.stringify(r)}`);
  } finally { for (const c of cs) c.ws.close(); await app.stop(); }
});
