// 候补接上服务器（#326，方案 A 第二段）：真的 server/main.js、真的 WebSocket / HTTP。
// 复现 #144 7286464517 的 3.2–3.5（改之前在 main 上失败，改之后通过），租约超时的原因、离开只当不在，以及 I1–I4 在服务器上成立。
// 参考 Fable 的 waitlist-races.mjs（窗口 1 的 C:\temple\audit-2026-12-01\）。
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
const until = async (f, ms = 4000) => { const t = Date.now(); while (!(await f())) { if (Date.now() - t > ms) throw new Error('timeout'); await sleep(20); } };

async function boot(env = {}, dir = tmp('js-wl-')) {
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', AOI_WORKER: 'off', DATA_DIR: dir, MAX_PER_IP: '1000', WATCH_MS: '100', ...env });
  await new Promise((r) => app.server.once('listening', r));
  app.port = app.server.address().port; app.dir = dir;
  return app;
}
function client(app, token, hello = {}, ip = rip()) {
  const ws = new WebSocket(`ws://127.0.0.1:${app.port}/ws`, { headers: { 'X-Forwarded-For': ip } });
  const c = { ws, msgs: [], waiters: [] };
  ws.on('message', (d, bin) => { for (const m of decode(d, bin)) { c.msgs.push(m); for (const w of [...c.waiters]) if (w.f(m)) { c.waiters.splice(c.waiters.indexOf(w), 1); w.res(m); } } });
  ws.on('error', () => {});
  c.send = (o) => ws.send(JSON.stringify(o));
  c.open = new Promise((r) => ws.once('open', () => { if (token) c.send({ t: 'hello', v: PROTOCOL, token, ...hello }); r(); }));
  c.next = (f, ms = 3000) => { const hit = c.msgs.find(f); if (hit) return Promise.resolve(hit); return new Promise((res, rej) => { c.waiters.push({ f, res }); setTimeout(() => rej(new Error('timeout waiting')), ms); }); };
  c.last = (f) => c.msgs.filter(f).at(-1);
  c.closed = new Promise((r) => ws.on('close', (code) => r(code)));
  return c;
}
// 方案 A 第三段：观礼的人自己按「排队入寺」（{t:'wait'}）才发号；等到服务器回位置
const queueUp = async (c) => { const n = c.msgs.length; c.send({ t: 'wait' }); await c.next((m) => c.msgs.indexOf(m) >= n && m.t === 'wq'); };
const wpos = (c) => c.last((m) => m.t === 'wq' || (m.t === 'snapshot' && m.watch))?.pos;
const lease = async (app, body, ip = rip()) => {
  const r = await fetch(`http://127.0.0.1:${app.port}/watch/lease`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(body) });
  return { status: r.status, j: r.status === 204 ? null : await r.json().catch(() => null) };
};
// I1、I2、I4（#144 7286464517 第 2 节）：每一步都要成立
function invariants(app) {
  if (!app.waitlist) return; // 改之前的 main 没有（只看可观察的结果）
  const { room } = app, w = app.waitlist, free = room.seats - room.people.size;
  assert.ok(room.people.size <= room.seats && room.presentCount() <= room.seats, 'I1：人数不超过座位数');
  assert.ok(w.offered + app.gate().qNew <= Math.max(0, free), `I2：轮到的 ${w.offered} + 山门排队的新访客 ${app.gate().qNew} ≤ 空位 ${free}`);
  for (const t of w.byToken.keys()) assert.ok(!room.byToken.has(t), 'I4：在寺的人没有票');
  let last = 0; for (const e of w.list) if (!e.dead) { assert.ok(e.seq > last, 'I3：照顺序号排'); last = e.seq; }
}

test('3.4 承诺的记账（I2）：在山门排队的新访客不会被后来的观礼者越过；排到了一定进得来', async () => {
  const app = await boot({ LOADTEST: '1', LOADTEST_SEATS: '5', JOIN_RATE: '1' });
  const all = [];
  try {
    for (let i = 1; i <= 5; i++) { const c = client(app, tok('fresh' + i)); all.push(c); await c.open; await sleep(20); }
    await sleep(150);
    if (app.gate) assert.equal(app.gate().qNew, 4, '1 个马上入寺，4 个在山门排队');
    const w = client(app, tok('watcher'), { watch: true }); all.push(w); await w.open; // 比 5 个新访客都晚到
    await w.next((m) => m.t === 'snapshot' && m.watch);
    const iv = setInterval(() => { try { invariants(app); } catch (e) { iv.err = e; } }, 25);
    await until(() => all.slice(0, 5).every((c) => c.last((m) => (m.t === 'snapshot' && !m.watch) || m.t === 'bye')), 8000);
    clearInterval(iv); if (iv.err) throw iv.err;
    const out = all.slice(0, 5).map((c) => (c.last((m) => m.t === 'snapshot' && !m.watch) ? 'in' : 'bye:' + c.last((m) => m.t === 'bye')?.reason));
    assert.deepEqual(out, ['in', 'in', 'in', 'in', 'in'], '5 个新访客都入寺（改之前第 5 个收到 bye:full）');
    assert.ok(!w.msgs.some((m) => m.t === 'wq' && m.hold > 0), '晚到的观礼者没有被请（没有空位给他）');
    assert.equal(app.room.people.size, 5);
  } finally { for (const c of all) c.ws.close(); await app.stop(); }
});

test('3.2 候补位置绑 token、不绑连线：断线一下用同一个 token 连回来，位置照旧', async () => {
  const app = await boot({ LOADTEST: '1', LOADTEST_SEATS: '1' });
  const all = [];
  try {
    const p = client(app, tok('inside')); all.push(p); await p.next((m) => m.t === 'snapshot');
    let a = client(app, tok('A'), { watch: true }); all.push(a); await a.next((m) => m.t === 'snapshot' && m.watch); await queueUp(a);
    const b = client(app, tok('B'), { watch: true }); all.push(b); await b.next((m) => m.t === 'snapshot' && m.watch); await queueUp(b);
    assert.deepEqual([wpos(a), wpos(b)], [1, 2]);
    a.ws.terminate(); await sleep(200); // A 的网络断了一下
    a = client(app, tok('A'), { watch: true }); all.push(a); await a.next((m) => m.t === 'snapshot' && m.watch);
    await sleep(1300); invariants(app);
    assert.deepEqual([wpos(a), wpos(b)], [1, 2], 'A 还是第 1 位（改之前 A 2、B 1）');
    // 有空位：照原来的顺序请 A
    p.ws.close(); await until(() => !app.room.people.get([...app.room.people.keys()][0])?.online); app.room.remove([...app.room.people.keys()][0]);
    assert.ok((await a.next((m) => m.t === 'wq' && m.hold > 0)).hold > 0);
    assert.ok(!b.msgs.some((m) => m.t === 'wq' && m.hold > 0));
    invariants(app);
  } finally { for (const c of all) c.ws.close(); await app.stop(); }
});

test('3.3 重启不打乱顺序：候补和 Room 存在同一个存档里；轮到的人重启后照样轮到；同一个 token 两边都有以 Room 为准', async () => {
  const dir = tmp('js-wl-restart-');
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ seats: 2 }));
  let app = await boot({}, dir);
  let all = [];
  const x = client(app, tok('inside1')); all.push(x); const sx = await x.next((m) => m.t === 'snapshot');
  const y = client(app, tok('inside2')); all.push(y); await y.next((m) => m.t === 'snapshot');
  const ws = [];
  for (const n of ['A', 'B', 'C']) { const c = client(app, tok(n), { watch: true }); all.push(c); ws.push(c); await c.next((m) => m.t === 'snapshot' && m.watch); await queueUp(c); }
  x.ws.close(); await until(() => !app.room.people.get(sx.you)?.online); app.room.remove(sx.you); // 空出一个：请 A
  await ws[0].next((m) => m.t === 'wq' && m.hold > 0);
  await app.stop(); for (const c of all) c.ws.close();
  const saved = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
  assert.ok(Array.isArray(saved.people) && saved.waitlist && Array.isArray(saved.waitlist.q), 'Room 和候补在同一个存档物件里');
  assert.deepEqual(saved.waitlist.q.map((q) => [q[0], !!q[2]]), [[tok('A'), true], [tok('B'), false], [tok('C'), false]]);
  app = await boot({}, dir); all = [];
  try {
    // 重启后照连回来的先后：C、B 先连回来，A 最后
    const order = [];
    for (const n of ['C', 'B', 'A']) { const c = client(app, tok(n), { watch: true }); all.push(c); order.push(c); await c.next((m) => m.t === 'snapshot' && m.watch); await sleep(30); }
    const [c, b, a] = order;
    await sleep(1200); invariants(app);
    assert.deepEqual([wpos(a), wpos(b), wpos(c)], [1, 2, 3], '顺序照重启前（改之前照连回来的先后：C 1、B 2、A 3）');
    assert.ok(a.last((m) => m.t === 'wq' || m.t === 'snapshot').hold > 0, '重启前轮到的 A：座位照样替他留着');
    assert.ok(!b.msgs.some((m) => m.hold > 0) && !c.msgs.some((m) => m.hold > 0), '不多给谁轮到');
    a.send({ t: 'hello', v: PROTOCOL, token: tok('A') });
    assert.ok((await a.next((m) => m.t === 'snapshot' && m.you)).you, 'A 入寺');
    invariants(app);
  } finally { for (const c of all) c.ws.close(); await app.stop(); }
  // 坏掉的存档：同一个 token 在 Room 里、又在候补里，以 Room 为准、票拿掉
  const bad = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
  const inRoom = bad.people[0].token; bad.waitlist.q.unshift([inRoom, 1]);
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify(bad));
  app = await boot({}, dir);
  try { assert.ok(!app.waitlist.byToken.has(inRoom), 'I4：以 Room 为准'); invariants(app); } finally { await app.stop(); }
});

test('3.5 同一个 IP 的上限合起来算：实时观礼的票 + 租约', async () => {
  const app = await boot({ LOADTEST: '1', LOADTEST_SEATS: '1', MAX_PER_IP: '2' });
  const all = [], ip = '10.9.9.9';
  try {
    const p = client(app, tok('inside')); all.push(p); await p.next((m) => m.t === 'snapshot');
    const w = client(app, tok('w'), { watch: true }, ip); all.push(w); await w.next((m) => m.t === 'snapshot' && m.watch); await queueUp(w);
    assert.equal((await lease(app, {}, ip)).status, 200);
    const r = await lease(app, {}, ip);
    assert.equal(r.status, 429, '同一个 IP 已经有 2 张票（1 个实时观礼 + 1 个租约）：改之前租约另外算，还拿得到');
    assert.equal(r.j.error, 'busy');
  } finally { for (const c of all) c.ws.close(); await app.stop(); }
});

test('租约：超时的回应带原因（状态码照旧 404）；离开（pagehide）只当不在，回来接着排；不在的人不被请、不挡新访客', async () => {
  const app = await boot({ LOADTEST: '1', LOADTEST_SEATS: '1', WATCH_HOLD_MS: '300', WATCH_LEASE_MS: '1000' });
  const all = [];
  try {
    const p = client(app, tok('inside')); all.push(p); const sp = await p.next((m) => m.t === 'snapshot');
    const l1 = (await lease(app, {})).j, l2 = (await lease(app, {})).j;
    assert.deepEqual([l1.pos, l2.pos], [1, 2]);
    // l1 关掉页面（sendBeacon {id, leave: true}）：不取消，只当不在
    assert.equal((await lease(app, { id: l1.id, leave: true })).status, 204);
    assert.equal((await (await fetch(`http://127.0.0.1:${app.port}/health`)).json()).leases, 1, '真实的普通观礼人数：不在的不算');
    const back = await lease(app, { id: l1.id });
    assert.equal(back.status, 200, '回来（例如页面从 bfcache 回来）接着排（改之前 404）'); assert.equal(back.j.pos, 1);
    await lease(app, { id: l1.id, leave: true });
    // 空出一个座位：l1 不在，跳过、不拿掉；请 l2
    p.ws.close(); await until(() => !app.room.people.get(sp.you)?.online); app.room.remove(sp.you);
    let r2; await until(async () => (r2 = await lease(app, { id: l2.id })).j?.hold > 0);
    assert.equal(r2.j.pos, 2, 'l1 的位置留着');
    // l2 轮到了不来：超时，回应带原因
    let gone; await until(async () => (gone = await lease(app, { id: l2.id })).status === 404, 6000);
    assert.equal(gone.j.error, 'gone'); assert.equal(gone.j.reason, 'timeout', '分得出轮到没来（改之前排到最后、照样 200）');
    assert.equal((await lease(app, { id: 'nope' })).j.reason, 'gone', '不认得的');
    invariants(app);
  } finally { for (const c of all) c.ws.close(); await app.stop(); }
});

test('代际：同一个 token 两个分页观礼，关掉一个不算离开；轮到了带票入寺、计数（opstats）', async () => {
  const app = await boot({ LOADTEST: '1', LOADTEST_SEATS: '1' });
  const all = [];
  try {
    const p = client(app, tok('inside')); all.push(p); const sp = await p.next((m) => m.t === 'snapshot');
    const t1 = client(app, tok('T'), { watch: true }); all.push(t1); await t1.next((m) => m.t === 'snapshot' && m.watch); await queueUp(t1);
    const t2 = client(app, tok('T'), { watch: true }); all.push(t2); await t2.next((m) => m.t === 'snapshot' && m.watch);
    assert.equal(app.waitlist.size, 1, '同一个 token 一张票（I4）');
    t1.ws.close(); await t1.closed; await sleep(100);
    assert.equal(app.waitlist.byToken.get(tok('T')).live, true, '另一个分页还连着：照样算在');
    p.ws.close(); await until(() => !app.room.people.get(sp.you)?.online); app.room.remove(sp.you);
    await t2.next((m) => m.t === 'wq' && m.hold > 0);
    t2.send({ t: 'hello', v: PROTOCOL, token: tok('T') });
    await t2.next((m) => m.t === 'snapshot' && m.you);
    assert.equal(app.waitlist.size, 0, '入寺那一刻票就消掉了');
    const h = await (await fetch(`http://127.0.0.1:${app.port}/health`)).json();
    assert.equal(h.waitlist.offers, 1); assert.equal(h.waitlist.taken, 1);
    invariants(app);
  } finally { for (const c of all) c.ws.close(); await app.stop(); }
});
