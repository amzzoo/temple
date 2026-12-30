import './_static-cache.js'; // 起服务器的共用压好的静态档
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import http from 'node:http';
import zlib from 'node:zlib';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { start, ipKey, safeSend, BUFFER_LIMIT, isPrivate, trusted } from '../server/main.js';
import { PROTOCOL, WORLD, setWorld, SEATS } from '../shared/rules.js';
import { walkable, clearPath } from '../shared/room.js';
import { COURTS } from '../shared/world.js';
import { decode } from '../shared/wire.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// 测试建的临时文件夹（包括压测模式的服务器自己建的）都记下来，全部测试结束时删掉
const made = [];
const tmp = (prefix) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix)); made.push(d); return d; };
let app, port, dataDir;
const tok = (s) => (s + 'abcdefghijklmnopqrstuvwxyz').slice(0, 24);

async function boot(extra = {}) {
  const a = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dataDir, ...extra });
  await new Promise((r) => a.server.once('listening', r));
  return a;
}
function raw(text) { // 原样发送，不经过任何客户端的网址规范化
  return new Promise((resolve) => {
    const s = net.connect(port, '127.0.0.1', () => s.write(text));
    let buf = ''; s.on('data', (d) => { buf += d; }); s.on('close', () => resolve(buf)); s.on('error', () => resolve(buf));
    setTimeout(() => s.destroy(), 800);
  });
}
async function alive() { const r = await fetch(`http://127.0.0.1:${port}/health`); return r.status === 200; }
const rip = () => `10.${(Math.random() * 250) | 0}.${(Math.random() * 250) | 0}.${(Math.random() * 250) | 0}`;
function client({ token, v = PROTOCOL, origin, hello = true, ip = rip() } = {}) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { 'X-Forwarded-For': ip }, ...(origin ? { origin } : {}) });
  const msgs = [];
  const waiters = [];
  ws.on('message', (d, isBinary) => { for (const m of decode(d, isBinary)) { msgs.push(m); for (const w of [...waiters]) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.res(m); } } });
  ws.on('error', () => {});
  const c = {
    ws, msgs,
    next(pred, ms = 2000) {
      const hit = msgs.find(pred); if (hit) return Promise.resolve(hit);
      return new Promise((res, rej) => { const w = { pred, res }; waiters.push(w); setTimeout(() => rej(new Error('timeout waiting')), ms); });
    },
    send(o) { ws.send(JSON.stringify(o)); },
    closed: new Promise((r) => ws.on('close', (code) => r(code))),
  };
  if (hello) ws.on('open', () => c.send({ t: 'hello', v, token: token || tok('t' + Math.random().toString(36).slice(2)) }));
  return c;
}

before(async () => { dataDir = tmp('jingshan-'); app = await boot(); port = app.server.address().port; });
after(async () => {
  await app.stop();
  for (const d of made) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

test('畸形网址不会让服务器崩溃，未知路径一律 404', async () => {
  for (const p of ['/%', '//', '/%00', '/%E4%B8', '/..%2fserver%2fmain.js', '/../shared/room.js', '/data/state.json', '/public2/x']) {
    const r = await raw(`GET ${p} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`);
    assert.match(r, /^HTTP\/1\.1 (400|404)/, p);
  }
  const up = await raw('GET // HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n');
  assert.equal(up, '');
  assert.ok(await alive());
});

test('固定路由：网页和共享规则可以取到，带安全标头；/health 只对本机开放', async () => {
  const r = await fetch(`http://127.0.0.1:${port}/`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  for (const p of ['/shared/rules.js', '/shared/room.js', '/walk.js', '/conn.js', '/watch.js', '/httpwatch.js', '/commands.js', '/app.js', '/scene3d/index.js', '/vendor/three.module.min.js']) assert.equal((await fetch(`http://127.0.0.1:${port}${p}`)).status, 200, p);
  // 压缩：浏览器说能收 gzip 才给压缩版；ETag 分开，不会把压缩版当成原版
  const raw = await new Promise((res, rej) => http.get(`http://127.0.0.1:${port}/vendor/three.core.min.js`, (r) => { const b = []; r.on('data', (d) => b.push(d)); r.on('end', () => res({ h: r.headers, body: Buffer.concat(b) })); }).on('error', rej));
  assert.equal(raw.h['content-encoding'], undefined);
  assert.equal(raw.h.vary, 'Accept-Encoding');
  const gz = await new Promise((res, rej) => http.get(`http://127.0.0.1:${port}/vendor/three.core.min.js`, { headers: { 'Accept-Encoding': 'gzip, br' } }, (r) => { const b = []; r.on('data', (d) => b.push(d)); r.on('end', () => res({ h: r.headers, body: Buffer.concat(b) })); }).on('error', rej));
  assert.equal(gz.h['content-encoding'], 'gzip');
  assert.ok(gz.body.length < raw.body.length / 3, `压缩后 ${gz.body.length} 字节`);
  assert.deepEqual(zlib.gunzipSync(gz.body), raw.body);
  assert.notEqual(gz.h.etag, raw.h.etag);
  const again = await fetch(`http://127.0.0.1:${port}/vendor/three.core.min.js`, { headers: { 'If-None-Match': gz.h.etag, 'Accept-Encoding': 'gzip' } });
  assert.equal(again.status, 304);
  const h = await fetch(`http://127.0.0.1:${port}/health`, { headers: { 'X-Forwarded-For': '1.2.3.4' } });
  assert.equal(h.status, 404);
});

test('两个人：快照、动作同步、回礼由服务器判断', async () => {
  const a = client(), b = client();
  const sa = await a.next((m) => m.t === 'snapshot');
  const sb = await b.next((m) => m.t === 'snapshot');
  assert.ok(sa.you && sb.you && sa.you !== sb.you);
  a.send({ t: 'do', a: 'gassho' });
  assert.equal((await b.next((m) => m.t === 'ev' && m.a === 'gassho')).by, sa.you);
  a.send({ t: 'do', a: 'bell' }); // 站在山门内，离钟楼太远：服务器拒绝，旁人什么都收不到
  assert.equal((await a.next((m) => m.t === 'no' && m.a === 'bell')).reason, 'far');
  b.send({ t: 'do', a: 'bow', to: sa.you, back: true });
  const e = await a.next((m) => m.t === 'ev' && m.a === 'bow');
  assert.equal(e.back, false); // 客户端声称是回礼也没用
  a.ws.close(); b.ws.close();
});

test('移动：大家收到目的地；走不进去的地方被拒绝，并告诉本人实际位置', async () => {
  const a = client(), b = client();
  const sa = await a.next((m) => m.t === 'snapshot'); await b.next((m) => m.t === 'snapshot');
  const me = sa.people.find((p) => p.id === sa.you);
  a.send({ t: 'move', x: me.x, z: me.z - 2 });
  const ev = await b.next((m) => m.t === 'ev' && m.a === 'move' && m.id === sa.you);
  assert.deepEqual([ev.x, ev.z], [me.x, Math.round((me.z - 2) * 100) / 100]);
  a.send({ t: 'move', x: 0, z: 3 }); // 香炉里面
  const no = await a.next((m) => m.t === 'no' && m.a === 'move');
  assert.equal(no.reason, 'blocked');
  assert.equal(typeof no.x, 'number');
  a.send({ t: 'move', x: { valueOf: 1 }, z: '__proto__' });
  assert.equal((await a.next((m) => m.t === 'no' && m.a === 'move' && m !== no)).reason, 'blocked');
  await sleep(100);
  assert.equal(b.msgs.filter((m) => m.a === 'move').length, 1);
  a.ws.close(); b.ws.close();
});

test('后进来的人在快照里看到别人正在做的动作（act 带服务器开始时间）', async () => {
  const a = client();
  const sa = await a.next((m) => m.t === 'snapshot');
  a.send({ t: 'do', a: 'worship' });
  const ev = await a.next((m) => m.t === 'ev' && m.a === 'worship');
  await sleep(300);
  const b = client();
  const sb = await b.next((m) => m.t === 'snapshot');
  const pa = sb.people.find((p) => p.id === sa.you);
  assert.equal(pa.act.a, 'worship');
  assert.ok(sb.now - pa.act.t0 >= 300 && sb.now - pa.act.t0 < 3000, `进度 ${sb.now - pa.act.t0} 毫秒`);
  assert.ok(ev);
  a.ws.close(); b.ws.close();
});

test('走动中礼拜时，双方先收到停止位置再收到礼拜', async () => {
  const a = client(), b = client();
  try {
    const sa = await a.next((m) => m.t === 'snapshot');
    await b.next((m) => m.t === 'snapshot');
    const me = sa.people.find((p) => p.id === sa.you);
    const target = { x: me.x, z: Math.round((me.z - 4) * 100) / 100 };
    const move = (m) => m.t === 'ev' && m.a === 'move' && m.id === sa.you;
    const worship = (m) => m.t === 'ev' && m.a === 'worship' && m.by === sa.you;
    a.send({ t: 'move', ...target });
    await b.next((m) => move(m) && m.z === target.z);
    a.send({ t: 'do', a: 'worship' });
    for (const c of [a, b]) {
      const animation = await c.next(worship);
      const events = c.msgs.filter((m) => move(m) || worship(m));
      const stop = events[1];
      assert.deepEqual(events.map((m) => m.a), ['move', 'move', 'worship']);
      assert.equal(events[2], animation);
      assert.equal(stop.x, me.x);
      assert.ok(stop.z <= me.z && stop.z > target.z);
    }
    a.send({ t: 'move', ...target });
    const rejected = await a.next((m) => m.t === 'no' && m.a === 'move');
    assert.equal(rejected.reason, 'worship');
  } finally {
    a.ws.close(); b.ws.close();
  }
});

// 可中断的三拜（#246）：中断要经服务器确认；被拒绝的中断不发给任何人、礼拜照样继续；确认了就发 ev:move 给自己和看得到他的人
test('三拜中：拒绝的中断照样拜；确认的中断（点地 / Esc）自己和别人都收到 ev:move，后进来的人看不到礼拜', async () => {
  const a = client(), b = client();
  try {
    const sa = await a.next((m) => m.t === 'snapshot');
    await b.next((m) => m.t === 'snapshot');
    const me = sa.people.find((p) => p.id === sa.you);
    const move = (m) => m.t === 'ev' && m.a === 'move' && m.id === sa.you;
    a.send({ t: 'do', a: 'worship' });
    for (const c of [a, b]) await c.next((m) => m.t === 'ev' && m.a === 'worship' && m.by === sa.you);
    a.send({ t: 'do', a: 'worship' }); // 还在拜：不能重开
    const again = await a.next((m) => m.t === 'no' && m.a === 'worship');
    assert.equal(again.reason, 'worship');
    assert.ok(again.wait > 15_000 && again.wait <= 18_000, `还剩 ${again.wait} 毫秒`);
    a.send({ t: 'move', interruptWorship: true, x: 1000, z: 1000 }); // 走不到：拒绝
    assert.equal((await a.next((m) => m.t === 'no' && m.a === 'move' && m.reason === 'blocked')).x, me.x);
    a.send({ t: 'move', interruptWorship: 'yes', x: me.x, z: me.z }); // 不是 true 不算
    assert.equal((await a.next((m) => m.t === 'no' && m.a === 'move' && m.reason === 'worship')).x, me.x);
    await sleep(300);
    for (const c of [a, b]) assert.equal(c.msgs.filter(move).length, 0, '拒绝的中断不发 ev:move');
    const c = client();
    const sc = await c.next((m) => m.t === 'snapshot');
    assert.equal(sc.people.find((p) => p.id === sa.you).act?.a, 'worship', '被拒绝之后还在拜');
    c.ws.close();
    a.send({ t: 'move', interruptWorship: true, x: me.x, z: me.z }); // Esc：原地
    for (const v of [a, b]) assert.deepEqual(await v.next(move), { t: 'ev', a: 'move', id: sa.you, x: me.x, z: me.z });
    const d = client();
    const sd = await d.next((m) => m.t === 'snapshot');
    assert.equal(sd.people.find((p) => p.id === sa.you).act, undefined, '中断了：后进来的人不播礼拜');
    d.ws.close();
  } finally {
    a.ws.close(); b.ws.close();
  }
});

test('三拜到一半重连：快照照服务器时间带 act，进度接得上，之后照样能中断', async () => {
  const token = tok('worship-back');
  const a = client({ token });
  const sa = await a.next((m) => m.t === 'snapshot');
  a.send({ t: 'do', a: 'worship' });
  const ev = await a.next((m) => m.t === 'ev' && m.a === 'worship');
  await sleep(400);
  a.ws.close(); await a.closed;
  const a2 = client({ token });
  try {
    const s2 = await a2.next((m) => m.t === 'snapshot');
    assert.equal(s2.you, sa.you);
    const self = s2.people.find((p) => p.id === s2.you);
    assert.deepEqual(self.act, { a: 'worship', t0: ev.t0 });
    assert.ok(s2.now - self.act.t0 >= 400 && s2.now - self.act.t0 < 6000, `进度 ${s2.now - self.act.t0} 毫秒（第一拜）`);
    a2.send({ t: 'move', interruptWorship: true, x: self.x, z: self.z });
    assert.equal((await a2.next((m) => m.t === 'ev' && m.a === 'move' && m.id === s2.you)).x, self.x);
  } finally {
    a2.ws.close();
  }
});

test('兴趣范围：只收到最近的人的动作和移动；人数是全寺的；远处的人向你鞠躬，你先收到他的 join', async () => {
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: tmp('js-near-'), NEAR_K: '1', NEAR_K_EXIT: '1', INTEREST_MS: '50', NEAR_STAY_X: '0', NEAR_STAY_M: '0', NEAR_FAR: '0' }); // 名单外两层另外测 // 只按名次（粘性迟滞另外测）
  await new Promise((r) => s.server.once('listening', r));
  const saved = port;
  port = s.server.address().port;
  const all3 = [];
  try {
  const a = client(), b = client(), c = client(); all3.push(a, b, c);
  const [sa, sb, sc] = await Promise.all([a, b, c].map((x) => x.next((m) => m.t === 'snapshot')));
  const place = (id, x, z) => { const p = s.room.people.get(id); p.x = p.dx = x; p.z = p.dz = z; };
  // c 在 3 米外：比 b 远（a 看不到 c），但在鞠躬的 reach（4 米）以内
  place(sa.you, 0, 10); place(sb.you, 1, 10); place(sc.you, 3, 10);
  // a 只看得到最近的 b（不论是快照里就有，还是后来收到 join）
  const seen = (id) => { let on = sa.people.some((p) => p.id === id); for (const m of a.msgs) if (m.t === 'ev' && ((m.a === 'join' && m.p.id === id) || (m.a === 'leave' && m.id === id))) on = m.a === 'join'; return on; };
  for (let i = 0; i < 250 && !(seen(sb.you) && !seen(sc.you)); i++) await sleep(20); // 等到名单更新为止（最多 5 秒）：机器忙的时候固定等 300 毫秒不够（#624 同步前误红过）
  assert.ok(seen(sb.you), 'a 应该看得到 b');
  assert.ok(!seen(sc.you), 'a 不该看得到 c');
  const n0 = a.msgs.length;
  c.send({ t: 'do', a: 'gassho' }); b.send({ t: 'do', a: 'gassho' });
  await a.next((m) => m.t === 'ev' && m.a === 'gassho' && m.by === sb.you);
  c.send({ t: 'move', x: 3, z: 12 }); // 走完还在 a 的 reach 以内（3.6 米），c 最近的人仍然是 b
  await c.next((m) => m.t === 'ev' && m.a === 'move');
  await sleep(100);
  assert.equal(a.msgs.slice(n0).filter((m) => m.by === sc.you || m.id === sc.you).length, 0, '远处的 c 的动作和移动不该送到 a');
  if (sa.count !== 3) await a.next((m) => m.t === 'count' && m.n === 3); // 人数照样是全寺 3 人（最多晚 count.ms）
  assert.equal(a.msgs.filter((m) => m.t === 'count').at(-1)?.n ?? sa.count, 3);
  // c 向 a 鞠躬：a 先收到 c 的 join，再收到鞠躬
  c.send({ t: 'do', a: 'bow', to: sa.you });
  const bow = await a.next((m) => m.t === 'ev' && m.a === 'bow' && m.by === sc.you);
  const joinAt = a.msgs.findIndex((m, i) => i >= n0 && m.t === 'ev' && m.a === 'join' && m.p.id === sc.you);
  assert.ok(joinAt >= 0 && joinAt < a.msgs.indexOf(bow), '鞠躬之前要先收到对方的资料');
  // 双向看不到：c 的名单里只有 b（看不到 a），c 照样收到自己的鞠躬事件（确认 + 动画）
  const cSees = (id) => { let on = sc.people.some((p) => p.id === id); for (const m of c.msgs) if (m.t === 'ev' && ((m.a === 'join' && m.p.id === id) || (m.a === 'leave' && m.id === id))) on = m.a === 'join'; return on; };
  assert.ok(!cSees(sa.you), 'c 看不到 a');
  const own = await c.next((m) => m.t === 'ev' && m.a === 'bow' && m.by === sc.you);
  assert.equal(own.to, sa.you);
  assert.equal(typeof own.t0, 'number');
  } finally {
    for (const x of all3) x.ws.close();
    await s.stop();
    port = saved;
  }
});

test('远处人群（#116 第 3 项）：快照带完整的格子，之后只发有变化的格子；所有人共用一笔；CROWD_MS=0 关掉', async () => {
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: tmp('js-crowd-'), CROWD_MS: '100' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const cs = [];
  try {
    const a = client(); cs.push(a); const sa = await a.next((m) => m.t === 'snapshot');
    await new Promise((r) => setTimeout(r, 250));
    const b = client(); cs.push(b); const sb = await b.next((m) => m.t === 'snapshot');
    assert.equal(sb.crowd.s, 2);
    assert.equal(sb.crowd.c.reduce((n, c) => n + c[2], 0), 1, '快照里的格子：a 一个人（b 自己还没算进去）');
    // 把 b 放到 20 米外：之后收到的只有变化的格子，两个人收到同一份
    const p = s.room.people.get(sb.you); p.x = p.dx = WORLD.spawn.x + 20; p.z = p.dz = WORLD.spawn.z;
    const want = (m) => m.t === 'crowd' && m.c.some((c) => c[0] === Math.floor((WORLD.spawn.x + 20) / 2) && c[2] === 1);
    const [ma, mb] = await Promise.all([a.next(want), b.next(want)]);
    assert.deepEqual(ma, mb, '大家收到同一笔');
    assert.ok(ma.c.length <= 3, '只发有变化的格子');
  } finally { for (const c of cs) c.ws.close(); await s.stop(); port = saved; }
  const off = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: tmp('js-crowd-off-'), CROWD_MS: '0' });
  await new Promise((r) => off.server.once('listening', r));
  const saved2 = port; port = off.server.address().port;
  try { const c = client(); const sn = await c.next((m) => m.t === 'snapshot'); assert.equal(sn.crowd, null, '关掉了：快照不带'); c.ws.close(); }
  finally { await off.stop(); port = saved2; }
});

test('#323 殿里的人不收远处人群：进殿发一笔清空，之后的变化不发；出殿马上补一笔完整的', async () => {
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: tmp('js-crowd-in-'), CROWD_MS: '100', INTEREST_MS: '100' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const cs = [];
  try {
    const a = client(); cs.push(a); await a.next((m) => m.t === 'snapshot');
    const b = client(); cs.push(b); const sb = await b.next((m) => m.t === 'snapshot');
    const poly = WORLD.regions.hall.poly, cx = poly.reduce((n, p) => n + p[0], 0) / poly.length, cz = poly.reduce((n, p) => n + p[1], 0) / poly.length;
    const pb = s.room.people.get(sb.you); pb.x = pb.dx = cx; pb.z = pb.dz = cz; // 直接放进殿里
    const clear = await b.next((m) => m.t === 'crowd' && m.full && m.c.length === 0);
    assert.ok(clear, '进殿：一笔清空');
    assert.equal(s.interest.regionOf(sb.you), 'hall');
    b.msgs.length = 0;
    const pa = s.room.people.get([...s.room.people.keys()].find((k) => k !== sb.you));
    pa.x = pa.dx = WORLD.spawn.x + 20; pa.z = pa.dz = WORLD.spawn.z; // a 在外面走动：a 收到变化，b 不收
    await a.next((m) => m.t === 'crowd' && !m.full && m.c.some((c) => c[0] === Math.floor((WORLD.spawn.x + 20) / 2)));
    await sleep(300);
    assert.ok(!b.msgs.some((m) => m.t === 'crowd'), '在殿里：不收人群的变化');
    pb.x = pb.dx = WORLD.spawn.x; pb.z = pb.dz = WORLD.spawn.z; // 出殿
    const full = await b.next((m) => m.t === 'crowd' && m.full && m.c.length > 0);
    assert.ok(full.c.some((c) => c[0] === Math.floor((WORLD.spawn.x + 20) / 2) && c[2] >= 1), '出殿：完整的一份，看得到 a');
  } finally { for (const c of cs) c.ws.close(); await s.stop(); port = saved; }
});

test('观礼（#116）：寺里满了可以选观礼：没有自己的小人、不算人数，看得到山门附近的真人、听得到钟声；离开马上拿掉；轮到了才能入寺', async () => {
  const dir = tmp('js-watch-'); fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ seats: 1 }));
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir, WATCH_MS: '100' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const all3 = [];
  try {
    const a = client(); all3.push(a);
    const sa = await a.next((m) => m.t === 'snapshot');
    const b = client(); all3.push(b);
    assert.equal(await b.closed, 1013, '没选观礼的照旧 bye:full');
    const w = client({ hello: false }); all3.push(w);
    await new Promise((r) => w.ws.on('open', r));
    w.send({ t: 'hello', v: PROTOCOL, token: tok('watcher'), watch: true });
    const sw = await w.next((m) => m.t === 'snapshot');
    assert.equal(sw.watch, true); assert.equal(sw.you, null, '没有自己的小人');
    assert.equal(sw.free, 0); assert.equal(sw.pos ?? 0, 0, '观礼不会自动进候补（方案 A 第三段）'); assert.equal(sw.hold, undefined);
    w.send({ t: 'wait' }); assert.equal((await w.next((m) => m.t === 'wq')).pos, 1, '自己按了「排队入寺」：候补第 1 位');
    assert.deepEqual(sw.people.map((p) => [p.id, p.l]), [[sa.you, 1]], '看得到寺里真的人（只有位置和状态）');
    assert.equal(s.room.people.size, 1); assert.equal(s.room.presentCount(), 1, '观礼的人不算人数');
    const h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(h.watchers, 1); assert.equal(h.present, 1);
    // 观礼的人只能看，不能做事
    w.send({ t: 'do', a: 'gassho' }); w.send({ t: 'move', x: 0, z: 0 });
    // 钟声照样听得到
    const bell = WORLD.objects.bell; const p = s.room.people.get(sa.you); p.x = p.dx = bell.x; p.z = p.dz = bell.z + 1;
    a.send({ t: 'do', a: 'bell' });
    await w.next((m) => m.t === 'ev' && m.a === 'bell', 2000);
    // 静坐中走动（先 state 再 move）：观礼的人照样收到新的目的地（#148 Codex P2）
    const here = { x: WORLD.spawn.x, z: WORLD.spawn.z }; p.x = p.dx = here.x; p.z = p.dz = here.z;
    a.send({ t: 'state', sitting: true });
    await w.next((m) => m.t === 'ev' && m.a === 'state' && m.id === sa.you && m.sitting === true, 2000);
    let to = null;
    for (let r = 1; r <= 4 && !to; r++) for (let i = 0; i < 16 && !to; i++) { const q = { x: Math.round((here.x + r * Math.cos(i * Math.PI / 8)) * 100) / 100, z: Math.round((here.z + r * Math.sin(i * Math.PI / 8)) * 100) / 100 }; if (walkable(q.x, q.z) && clearPath(here, q)) to = q; }
    assert.ok(to, '钟旁边找得到走得过去的点');
    a.send({ t: 'move', ...to });
    const mv = await w.next((m) => m.t === 'ev' && m.a === 'move' && m.id === sa.you && m.x === to.x && m.z === to.z, 2000);
    assert.ok(mv, '起身走动的目的地送到观礼的人');
    // 还是满的：观礼的人要入寺，如实说满了，留在观礼
    w.send({ t: 'hello', v: PROTOCOL, token: tok('watcher') });
    const no = await w.next((m) => m.t === 'no' && m.a === 'hello');
    assert.equal(no.reason, 'full');
    assert.equal(s.room.people.size, 1);
    // a 离开寺（座位让出来）：观礼的人马上看不到他，并收到有空位
    a.ws.close();
    await w.next((m) => m.t === 'ev' && m.a === 'state' && m.id === sa.you && m.away === true, 2000);
    s.room.remove(sa.you);
    const free = await w.next((m) => m.t === 'watch' && m.free === 1, 2000);
    assert.ok(free);
    const turn = await w.next((m) => m.t === 'wq' && m.hold > 0, 2000);
    assert.equal(turn.pos, 1); assert.ok(turn.hold <= 20_000, '座位替他留（预设 20 秒）');
    assert.ok(w.msgs.some((m) => m.t === 'ev' && m.a === 'leave' && m.id === sa.you), '离开的人拿掉，不留假人');
    // 轮到了：同一条连线入寺
    w.send({ t: 'hello', v: PROTOCOL, token: tok('watcher') });
    const sn = await w.next((m) => m.t === 'snapshot' && m.you);
    assert.ok(!sn.watch); assert.equal(s.room.people.size, 1);
    const h2 = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(h2.watchers, 0);
  } finally {
    for (const x of all3) x.ws.close();
    await s.stop(); port = saved;
  }
});

test('观礼的人轮到了、排队入寺时空位又没了（#156）：回到观礼（观礼快照 + no:hello/full），照原来的位置，连线不断、不占座位；没轮到的按入寺如实说满了', async () => {
  const dir = tmp('js-watchq-'); fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ seats: 1 }));
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir, WATCH_MS: '100', JOIN_RATE: '1' }); // 每秒放 1 人：入寺要排队
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const all = [];
  try {
    const a = client(); all.push(a);
    const sa = await a.next((m) => m.t === 'snapshot'); // 用掉山门的令牌
    const ws = [client({ hello: false }), client({ hello: false })]; all.push(...ws);
    const opened = ws.map((w) => new Promise((r) => w.ws.on('open', r)));
    for (const [i, w] of ws.entries()) { await opened[i]; w.send({ t: 'hello', v: PROTOCOL, token: tok('wq' + i), watch: true }); await w.next((m) => m.t === 'snapshot' && m.watch); w.send({ t: 'wait' }); await w.next((m) => m.t === 'wq' && m.pos === i + 1); }
    const until = async (f, ms = 3000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timeout'); await new Promise((r) => setTimeout(r, 20)); } };
    a.ws.close(); await until(() => !s.room.people.get(sa.you)?.online); s.room.remove(sa.you); // 空出一个座位
    await ws[0].next((m) => m.t === 'wq' && m.hold > 0); // 只有排在前面的轮到
    ws[1].send({ t: 'hello', v: PROTOCOL, token: tok('wq1') });
    assert.equal((await ws[1].next((m) => m.t === 'no' && m.a === 'hello')).reason, 'full', '没轮到：如实说满了');
    assert.ok(!ws[1].msgs.some((m) => m.t === 'wq' && m.hold > 0), '一个空位只请一个人');
    ws[0].send({ t: 'hello', v: PROTOCOL, token: tok('wq0') });
    await ws[0].next((m) => m.t === 'queue'); // 令牌还没回来：在山门排队
    s.room.join(tok('other')); // 排队时空位没了（例如座位改小）
    const after = ws[0].msgs.length, later = (pred) => (m) => ws[0].msgs.indexOf(m) >= after && pred(m);
    const back = await ws[0].next(later((m) => m.t === 'snapshot' && m.watch && m.you === null), 4000);
    assert.equal(back.free, 0, '回到观礼：没有空位'); assert.equal(back.pos, 1, '照原来的位置');
    assert.equal((await ws[0].next(later((m) => m.t === 'no' && m.a === 'hello'))).reason, 'full');
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(ws[0].ws.readyState, 1, '连线不断');
    assert.equal(s.room.people.size, 1, '不占座位');
    const h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(h.watchers, 2); assert.equal(h.queue, 0);
  } finally {
    for (const x of all) x.ws.close();
    await s.stop(); port = saved;
  }
});

test('观礼的人入寺先来先得（#116 维护者决定 A）：有空位只请排在最前面的人、座位替他留；新来的不能插队；轮到了没来就排到最后、请下一位；断线不取消、位置留到宽限期（#326，3.2）', async () => {
  const dir = tmp('js-watchfifo-'); fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ seats: 2 }));
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir, WATCH_MS: '100', WATCH_HOLD_MS: '600' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const all = [];
  const until = async (f, ms = 3000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timeout'); await new Promise((r) => setTimeout(r, 20)); } };
  const leave = async (c, id) => { c.ws.close(); await until(() => !s.room.people.get(id)?.online); s.room.remove(id); };
  try {
    const a = client(), b = client(); all.push(a, b);
    const sa = await a.next((m) => m.t === 'snapshot'), sb = await b.next((m) => m.t === 'snapshot');
    const w = []; // 照顺序开始观礼
    for (let i = 0; i < 4; i++) {
      const c = client({ hello: false }); all.push(c); w.push(c);
      await new Promise((r) => c.ws.on('open', r)); c.send({ t: 'hello', v: PROTOCOL, token: tok('fifo' + i), watch: true });
      assert.equal((await c.next((m) => m.t === 'snapshot' && m.watch)).pos ?? 0, 0, '观礼不会自动进候补');
      c.send({ t: 'wait' }); assert.equal((await c.next((m) => m.t === 'wq')).pos, i + 1, `第 ${i + 1} 个按「排队入寺」的，候补第 ${i + 1} 位`);
    }
    w[3].ws.close(); await until(() => s.room.people.size === 2 && w[3].ws.readyState === 3); // 断线：不取消，只当不在（#326，3.2）；不在的不被请，位置留着
    await leave(a, sa.you); // 空出一个座位
    const t0 = await w[0].next((m) => m.t === 'wq' && m.hold > 0);
    assert.equal(t0.pos, 1);
    const n = client(); all.push(n); // 新来的访客：空位不比排着的人多，不能插队
    assert.equal(await n.closed, 1013, '新来的照样 bye:full（可以去观礼、排到最后）');
    assert.equal(s.room.people.size, 1);
    w[0].send({ t: 'hello', v: PROTOCOL, token: tok('fifo0') });
    assert.ok((await w[0].next((m) => m.t === 'snapshot' && m.you)).you, '第一个先入寺');
    await w[1].next((m) => m.t === 'wq' && m.pos === 1 && !m.hold, 3000); // 前面的人进去了：位置往前
    await leave(b, sb.you); // 再空出一个
    await w[1].next((m) => m.t === 'wq' && m.hold > 0);
    // w[1] 不按入寺：600 ms 后拿掉、如实说（方案 A 第三段：不再自动排到最后），请下一位
    const t2 = await w[2].next((m) => m.t === 'wq' && m.hold > 0, 3000);
    assert.equal(t2.pos, 1, '下一位');
    assert.equal((await w[1].next((m) => m.t === 'wq' && m.reason === 'timeout', 3000)).pos, 0, '轮到了没来：退出候补，照样观礼');
    w[1].send({ t: 'hello', v: PROTOCOL, token: tok('fifo1') });
    assert.equal((await w[1].next((m) => m.t === 'no' && m.a === 'hello')).reason, 'full', '时间过了：如实说满了');
    w[2].send({ t: 'hello', v: PROTOCOL, token: tok('fifo2') });
    assert.ok((await w[2].next((m) => m.t === 'snapshot' && m.you)).you);
    const back = client({ hello: false }); all.push(back); await new Promise((r) => back.ws.on('open', r)); // w[3] 在宽限期内用同一个 token 回来：照原来的位置，排在 w[1] 前面
    back.send({ t: 'hello', v: PROTOCOL, token: tok('fifo3'), watch: true });
    assert.equal((await back.next((m) => m.t === 'snapshot' && m.watch)).pos, 1);
    assert.equal(s.room.people.size, 2);
    const h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(h.watchers, 2);
  } finally {
    for (const x of all) x.ws.close();
    await s.stop(); port = saved;
  }
});

test('远处的人搬到近处（#141 Codex P2）：tier 之后马上补发他最新的目的地，不等名单外的时间表', async () => {
  // 远处每 60 秒才重算、送一次位置：测试里等不到，搬到近处时只能靠 tier 后面补的 move
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: tmp('js-promote-'), NEAR_K: '1', NEAR_K_EXIT: '1', NEAR_MAX: '1', NEAR_FAR: '2', NEAR_FAR_MS: '60000', NEAR_DIST_MAX: '0', INTEREST_MS: '50', NEAR_STAY_X: '0', NEAR_STAY_M: '0' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const all3 = [];
  try {
    const a = client(), b = client(), c = client(); all3.push(a, b, c);
    const [sa, sb, sc] = await Promise.all([a, b, c].map((x) => x.next((m) => m.t === 'snapshot')));
    const place = (id, x, z) => { const p = s.room.people.get(id); p.x = p.dx = x; p.z = p.dz = z; };
    place(sa.you, 0, 10); place(sc.you, 1, 10); place(sb.you, 3, 10); // c 最近：近处
    await sleep(400);
    place(sc.you, 5, 10); // c 走到比 b 远：离开近处的人马上放到远处（tier 1）
    await a.next((m) => m.t === 'ev' && m.a === 'tier' && m.id === sc.you && m.l === 1, 2000);
    c.send({ t: 'move', x: 5, z: 12 }); // c 在远处走动：要等名单外的时间表（60 秒）才送给 a
    await sleep(300);
    const n0 = a.msgs.length;
    place(sb.you, 0, 40); // b 走远：c 又是最近的人，搬回近处
    await a.next((m) => m.t === 'ev' && m.a === 'tier' && m.id === sc.you && m.l === 0, 2000);
    await sleep(100);
    const mv = a.msgs.slice(n0).find((m) => m.t === 'ev' && m.a === 'move' && m.id === sc.you);
    assert.ok(mv, '搬到近处时补发 move');
    assert.deepEqual([mv.x, mv.z], [5, 12], '最新的目的地，画面不会停在旧位置');
  } finally {
    for (const x of all3) x.ws.close();
    await s.stop(); port = saved;
  }
});

test('名单外的远处一圈（#137）：join 带 l = 1，看不到他的动作，位置每 farMs 送一次，断线马上知道', async () => {
  // 近处只有 1 人（k = exit = max = 1），远处排到第 2 名，每 300 ms 送一次位置；更远那层关掉
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: tmp('js-far-'), NEAR_K: '1', NEAR_K_EXIT: '1', NEAR_MAX: '1', NEAR_FAR: '2', NEAR_FAR_MS: '300', NEAR_DIST_MAX: '0', INTEREST_MS: '50', NEAR_STAY_X: '0', NEAR_STAY_M: '0' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const all3 = [];
  try {
    const a = client(), b = client(), c = client(); all3.push(a, b, c);
    const [sa, sb, sc] = await Promise.all([a, b, c].map((x) => x.next((m) => m.t === 'snapshot')));
    const place = (id, x, z) => { const p = s.room.people.get(id); p.x = p.dx = x; p.z = p.dz = z; };
    place(sa.you, 0, 10); place(sb.you, 1, 10); place(sc.you, 3, 10); // b 最近（近处），c 第 2 名（远处）
    await sleep(800);
    const layer = (id) => { let l = sa.people.find((p) => p.id === id)?.l ?? (sa.people.some((p) => p.id === id) ? 0 : -1); for (const m of a.msgs) if (m.t === 'ev') { if (m.a === 'join' && m.p.id === id) l = m.l || 0; else if (m.a === 'leave' && m.id === id) l = -1; else if (m.a === 'tier' && m.id === id) l = m.l; } return l; };
    assert.equal(layer(sb.you), 0, 'b 在近处');
    assert.equal(layer(sc.you), 1, 'c 在远处一圈（join 带 l = 1，或换层 tier）');
    const n0 = a.msgs.length;
    c.send({ t: 'do', a: 'gassho' }); b.send({ t: 'do', a: 'gassho' });
    await a.next((m) => m.t === 'ev' && m.a === 'gassho' && m.by === sb.you);
    await sleep(150);
    assert.equal(a.msgs.slice(n0).filter((m) => m.t === 'ev' && m.a === 'gassho' && m.by === sc.you).length, 0, '远处的人的动作不送');
    c.send({ t: 'move', x: 3, z: 12 });
    // 只认新的目的地：换层时（sendTier）补发的 move 是旧位置，next() 会先翻已收到的消息
    const mv = await a.next((m) => m.t === 'ev' && m.a === 'move' && m.id === sc.you && m.x === 3 && m.z === 12, 2000);
    assert.deepEqual([mv.x, mv.z], [3, 12], '位置照样送到（每 farMs 一次，最新的目的地）');
    assert.equal(s.room.presentCount(), 3, '人数照样是全寺真的');
    c.ws.close(); // 断线：远处的观看者也马上知道（暂离）
    const st = await a.next((m) => m.t === 'ev' && m.a === 'state' && m.id === sc.you, 2000);
    assert.equal(st.away, true);
  } finally {
    for (const x of all3) x.ws.close();
    await s.stop(); port = saved;
  }
});

test('名单外的人 join 不带进行中的动作（#72 第十九次）：远处本来就不送动作，带了只会让紧凑记录变成 JSON', async () => {
  // 近处 1 人、远处排到第 2 名：a 看得到 b（近处）、d（远处），c 第 3 名看不到。c 合掌中，把 d 移走，c 就照 join 进到 a 的远处
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: tmp('js-farjoin-'), NEAR_K: '1', NEAR_K_EXIT: '1', NEAR_MAX: '1', NEAR_FAR: '2', NEAR_FAR_MS: '100', NEAR_DIST_MAX: '0', INTEREST_MS: '50', NEAR_STAY_X: '0', NEAR_STAY_M: '0' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const all = [];
  try {
    const a = client(), b = client(), c = client(), d = client(); all.push(a, b, c, d);
    const [sa, sb, sc, sd] = await Promise.all([a, b, c, d].map((x) => x.next((m) => m.t === 'snapshot')));
    const place = (id, x, z) => { const p = s.room.people.get(id); p.x = p.dx = x; p.z = p.dz = z; };
    place(sa.you, 0, 10); place(sb.you, 1, 10); place(sd.you, 2, 10); place(sc.you, 4, 10);
    await sleep(500);
    const seen = (id) => a.msgs.some((m) => m.t === 'ev' && m.a === 'join' && m.p.id === id) || sa.people.some((p) => p.id === id);
    const left = (id) => a.msgs.some((m) => m.t === 'ev' && m.a === 'leave' && m.id === id);
    assert.ok(!seen(sc.you) || left(sc.you), 'c 一开始看不到');
    c.send({ t: 'do', a: 'gassho' });
    await c.next((m) => m.t === 'ev' && m.a === 'gassho' && m.by === sc.you);
    assert.ok(s.room.pub(s.room.people.get(sc.you)).act, 'c 正在合掌（服务器的 pub 带 act）');
    const n0 = a.msgs.length;
    place(sd.you, 30, 10); // d 走远：c 变成第 2 名
    const j = await a.next((m) => m.t === 'ev' && m.a === 'join' && m.p.id === sc.you && a.msgs.indexOf(m) >= n0, 2000);
    assert.equal(j.l, 1, 'c 进到远处那一层');
    assert.equal(j.p.act, undefined, '远处的 join 不带进行中的动作');
    assert.deepEqual([j.p.x, j.p.z], [4, 10], '位置照样带');
  } finally {
    for (const x of all) x.ws.close();
    await s.stop(); port = saved;
  }
});

test('快照里名单外的人也不带进行中的动作（#137 ChatGPT）：近处照旧带，远处和 join 一样不带', async () => {
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: tmp('js-farsnap-'), NEAR_K: '1', NEAR_K_EXIT: '1', NEAR_MAX: '1', NEAR_FAR: '5', NEAR_FAR_MS: '100', NEAR_DIST_MAX: '0', INTEREST_MS: '50', NEAR_STAY_X: '0', NEAR_STAY_M: '0' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const all = [];
  try {
    const ta = tok('farsnap');
    const a = client({ token: ta }), b = client(), c = client(); all.push(a, b, c);
    const [sa, sb, sc] = await Promise.all([a, b, c].map((x) => x.next((m) => m.t === 'snapshot')));
    const place = (id, x, z) => { const p = s.room.people.get(id); p.x = p.dx = x; p.z = p.dz = z; };
    place(sa.you, 0, 10); place(sb.you, 1, 10); place(sc.you, 4, 10);
    await sleep(300);
    for (const x of [b, c]) x.send({ t: 'do', a: 'gassho' });
    await Promise.all([[b, sb], [c, sc]].map(([x, sx]) => x.next((m) => m.t === 'ev' && m.a === 'gassho' && m.by === sx.you)));
    a.ws.close(); await sleep(100);
    const a2 = client({ token: ta }); all.push(a2);
    const s2 = await a2.next((m) => m.t === 'snapshot');
    assert.equal(s2.you, sa.you, '断线回来还是同一个人');
    const pb = s2.people.find((p) => p.id === sb.you), pc = s2.people.find((p) => p.id === sc.you);
    assert.ok(pb && !pb.l && pb.act?.a === 'gassho', '近处的 b 照旧带进行中的合掌');
    assert.ok(pc && pc.l && pc.act === undefined, '远处的 c 带层、不带动作');
  } finally {
    for (const x of all) x.ws.close();
    await s.stop(); port = saved;
  }
});

test('观礼的快照不带进行中的动作（#137 ChatGPT）：和观礼收到的 join 一样', async () => {
  const dir = tmp('js-watchact-'); fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ seats: 1 }));
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir, WATCH_MS: '100' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const all = [];
  try {
    const a = client(); all.push(a);
    const sa = await a.next((m) => m.t === 'snapshot');
    a.send({ t: 'do', a: 'gassho' });
    await a.next((m) => m.t === 'ev' && m.a === 'gassho' && m.by === sa.you);
    const w = client({ hello: false }); all.push(w);
    await new Promise((r) => w.ws.on('open', r));
    w.send({ t: 'hello', v: PROTOCOL, token: tok('watchact'), watch: true });
    const sw = await w.next((m) => m.t === 'snapshot');
    const pa = sw.people.find((p) => p.id === sa.you);
    assert.ok(pa && pa.l === 1, '看得到 a');
    assert.equal(pa.act, undefined, '不带 a 进行中的合掌');
  } finally {
    for (const x of all) x.ws.close();
    await s.stop(); port = saved;
  }
});

test('广播风暴：狂发消息的连接被断开，旁观者几乎收不到', async () => {
  const atk = client(), watcher = client();
  await atk.next((m) => m.t === 'snapshot'); await watcher.next((m) => m.t === 'snapshot');
  for (let i = 0; i < 300; i++) atk.send({ t: 'state', sitting: i % 2 === 0 });
  const bye = await atk.next((m) => m.t === 'bye');
  assert.equal(bye.reason, 'flood');
  await sleep(300);
  const states = watcher.msgs.filter((m) => m.t === 'ev' && m.a === 'state' && m.sitting !== undefined && !m.away);
  assert.ok(states.length <= 21, `watcher got ${states.length}`);
  watcher.ws.close();
});

test('版本不对、token 不对、来源不对都会被告知原因', async () => {
  const v = client({ v: 1 });
  assert.equal((await v.next((m) => m.t === 'bye')).reason, 'version');
  const old = client({ v: PROTOCOL - 1 }); // 上一版的页面（例如开着没刷新）也要刷新
  assert.equal((await old.next((m) => m.t === 'bye')).reason, 'version');
  const t = client({ token: 'x' });
  assert.equal((await t.next((m) => m.t === 'bye')).reason, 'hello');
  const strict = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: tmp('js-o-'), ALLOWED_ORIGINS: 'https://a.example, https://www.a.example' });
  await new Promise((r) => strict.server.once('listening', r));
  const sp = strict.server.address().port;
  const probe = (origin) => new Promise((res) => { const w = new WebSocket(`ws://127.0.0.1:${sp}/ws`, { origin }); w.on('message', (d, isBinary) => res(decode(d, isBinary).find((m) => m.t === 'bye')?.reason)); w.on('open', () => w.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: tok('origin') }))); w.on('error', () => res('error')); });
  assert.equal(await probe('https://evil.example'), 'origin');
  assert.equal(await probe('https://www.a.example'), undefined); // 第一条消息是 snapshot，没有 reason
  await strict.stop();
});

test('全寺人数最多每 count.ms 发一次，最后一定发最新的（#72）', async () => {
  const a = client(); const sa = await a.next((m) => m.t === 'snapshot');
  await sleep(1100); // 前面的测试刚发过人数：等过一个 count.ms
  const n0 = a.msgs.length, t0 = Date.now();
  const cs = Array.from({ length: 6 }, () => client());
  await Promise.all(cs.map((c) => c.next((m) => m.t === 'snapshot')));
  const want = app.room.presentCount();
  const last = await a.next((m) => m.t === 'count' && m.n === want); // 最后一定送到最新的人数
  const counts = a.msgs.slice(n0).filter((m) => m.t === 'count');
  assert.ok(counts.length <= 2, `1 秒多一点里来了 6 个人，收到 ${counts.length} 次人数`);
  assert.ok(Date.now() - t0 < 2500, '最新的人数最多晚约 1 秒');
  assert.equal(last.n, want); assert.ok(sa.count < want);
  cs.forEach((c) => c.ws.close()); a.ws.close();
  await sleep(200);
});

test('节流的那一段里进来的人：人数又回到上一次广播的值，也会收到最新的人数（#258 Codex：1 → 2 → 1）', async () => {
  await sleep(1100); // 前面的测试刚发过人数：等过一个 count.ms
  const a = client(); await a.next((m) => m.t === 'snapshot');
  await sleep(1100);
  const b = client(); await b.next((m) => m.t === 'snapshot');
  await a.next((m) => m.t === 'count' && m.n === app.room.presentCount()); // b 进来：马上广播（上一次已经过了 count.ms）
  const c = client(); const sc = await c.next((m) => m.t === 'snapshot'); // 节流中：c 从快照拿到新的人数
  b.ws.close(); await b.closed; // 人数回到上一次广播的值
  // 客户端看到关了，服务器不一定已经处理（慢的机器上常常还没有）：等服务器真的少了 b 才取 want，不然 want 还是含 b 的人数
  for (let i = 0; i < 50 && app.room.presentCount() === sc.count; i++) await sleep(20);
  const want = app.room.presentCount();
  assert.notEqual(sc.count, want);
  const got = await c.next((m) => m.t === 'count' && m.n === want, 2500);
  assert.equal(got.n, want, 'c 不会一直显示快照里的人数');
  a.ws.close(); c.ws.close(); await sleep(200);
});

test('同一 IP 超过上限：如实告知 busy', async () => {
  const ip = '10.99.99.1';
  const cs = Array.from({ length: 10 }, () => client({ ip }));
  await Promise.all(cs.map((c) => c.next((m) => m.t === 'snapshot')));
  const extra = client({ ip });
  assert.equal((await extra.next((m) => m.t === 'bye')).reason, 'busy');
  cs.forEach((c) => c.ws.close());
  await sleep(200);
});

test('换 token 也占不满座位：暂离的人也算进同一 IP 的上限；被踢的人立刻让座', async () => {
  const before = app.room.people.size;
  for (let i = 0; i < 14; i++) {
    const c = client({ ip: '10.88.88.1' });
    const m = await c.next((x) => x.t === 'snapshot' || x.t === 'bye');
    c.ws.close();
    if (i >= 10 + 0) assert.equal(m.reason, 'busy', `第 ${i + 1} 个应被拒绝`);
    await sleep(30);
  }
  assert.ok(app.room.people.size - before <= 10);
});

test('半关闭和异常断开：立刻显示暂离，不等 75 秒', async () => {
  const a = client(), b = client();
  const sa = await a.next((m) => m.t === 'snapshot'); await b.next((m) => m.t === 'snapshot');
  a.ws._socket.end(); // 只发 FIN
  const ev = await b.next((m) => m.t === 'ev' && m.a === 'state' && m.id === sa.you && m.away, 1500);
  assert.ok(ev);
  b.ws.close();
});

test('同一个 token 开新连接：接管座位，旧连接被告知 replaced', async () => {
  const T = tok('same');
  const a1 = client({ token: T, ip: '10.77.0.1' });
  const s1 = await a1.next((m) => m.t === 'snapshot');
  const a2 = client({ token: T, ip: '10.77.0.1' });
  const s2 = await a2.next((m) => m.t === 'snapshot');
  assert.equal(s2.you, s1.you);
  assert.equal((await a1.next((m) => m.t === 'bye')).reason, 'replaced');
  const me = s2.people.find((p) => p.id === s2.you);
  assert.equal(me.seat, s1.people.find((p) => p.id === s1.you).seat);
  a2.ws.close();
});

test('重启：大家收到 restart，回来后还是原来的座位和静坐状态', async () => {
  const T = tok('restart');
  const a = client({ token: T });
  const s1 = await a.next((m) => m.t === 'snapshot');
  a.send({ t: 'state', sitting: true });
  await a.next((m) => m.t === 'ev' && m.a === 'state' && m.sitting === true);
  const seat = s1.people.find((p) => p.id === s1.you).seat;
  await app.stop();
  assert.equal((await a.next((m) => m.t === 'bye')).reason, 'restart');
  app = await boot({ PORT: String(port) });
  const b = client({ token: T });
  const s2 = await b.next((m) => m.t === 'snapshot');
  const me = s2.people.find((p) => p.id === s2.you);
  assert.equal(s2.you, s1.you);
  assert.equal(me.seat, seat);
  assert.equal(me.sitting, true);
  b.ws.close();
});

test('慢连接：缓冲超过上限就断开（防止内存被撑爆），并记进指标', () => {
  let killed = false, slow = 0, out = 0;
  const m = { slow() { slow++; }, out(b) { out += b; } };
  const fake = { readyState: WebSocket.OPEN, bufferedAmount: BUFFER_LIMIT + 1, terminate() { killed = true; }, send() { throw new Error('should not send'); } };
  assert.equal(safeSend(fake, 'x', m), false);
  assert.ok(killed);
  assert.deepEqual([slow, out], [1, 0]);
  const ok = { readyState: WebSocket.OPEN, bufferedAmount: 0, send() {} };
  assert.equal(safeSend(ok, '静山', m), true);
  assert.equal(out, 6); // 按 UTF-8 字节计算
});

test('/health：事件循环延迟、每秒收发消息数、发出字节数、太慢被断开的连接数、连接数、内存、CPU', async () => {
  const s = start({ ADMIN_PORT: 'off', QUIET: '1', PORT: '0', HOST: '127.0.0.1', DATA_DIR: tmp('js-h-'), METRICS_MS: '300' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  try {
    const a = client();
    await a.next((m) => m.t === 'snapshot');
    for (let i = 0; i < 5; i++) a.send({ t: 'ping' });
    await sleep(700);
    const h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    for (const k of ['p50', 'p99', 'max']) assert.equal(typeof h.loopMs[k], 'number', k);
    assert.ok(h.msgsInPerSec >= 0 && h.msgsOutPerSec >= 0 && h.bytesOutPerSec >= 0);
    assert.equal(typeof h.cpuPct, 'number');
    assert.ok(h.memMB.rss > 0 && h.memMB.heap > 0);
    assert.equal(h.slowKickedTotal, 0);
    assert.equal(h.connections, 1);
    assert.equal(h.seats, SEATS); // 不是压测模式，座位就是规则的默认值
    assert.equal(h.loadtest, false);
    a.ws.close();
  } finally { await s.stop(); port = saved; }
});

test('压测模式：只有 LOADTEST=1 才放宽座位数；存档写进临时文件夹；正式环境的设定下拒绝启动', async () => {
  const dir = tmp('js-s-');
  const plain = start({ ADMIN_PORT: 'off', QUIET: '1', PORT: '0', HOST: '127.0.0.1', DATA_DIR: dir, LOADTEST_SEATS: '60' });
  await new Promise((r) => plain.server.once('listening', r));
  assert.equal(plain.room.seats, SEATS); // 没有 LOADTEST=1：LOADTEST_SEATS 不起作用
  await plain.stop();
  const before = fs.readdirSync(dir).map((n) => n + ':' + fs.statSync(path.join(dir, n)).mtimeMs).sort();

  const s = start({ ADMIN_PORT: 'off', QUIET: '1', PORT: '0', HOST: '127.0.0.1', DATA_DIR: dir, LOADTEST: '1', LOADTEST_SEATS: '60' });
  made.push(s.dataDir); // 压测模式自己建的临时存档，测试结束时删掉
  assert.notEqual(path.resolve(s.dataDir), path.resolve(dir));
  assert.ok(path.basename(s.dataDir).startsWith('jingshan-loadtest-'));
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  try {
    assert.equal(s.room.seats, 60);
    assert.equal((await (await fetch(`http://127.0.0.1:${port}/health`)).json()).loadtest, true);
    const a = client(); await a.next((m) => m.t === 'snapshot'); a.ws.close(); // 有人进出，会存档
  } finally { await s.stop(); port = saved; }
  const after = fs.readdirSync(dir).map((n) => n + ':' + fs.statSync(path.join(dir, n)).mtimeMs).sort();
  assert.deepEqual(after, before, '压测模式不碰 DATA_DIR');

  assert.throws(() => start({ ADMIN_PORT: 'off', QUIET: '1', PORT: '0', HOST: '127.0.0.1', LOADTEST: '1', ALLOWED_ORIGINS: 'https://a.example' }), /ALLOWED_ORIGINS/);
  for (const HOST of ['0.0.0.0', '::', '8.8.8.8', '172.32.0.1', 'example.com']) assert.throws(() => start({ ADMIN_PORT: 'off', QUIET: '1', PORT: '0', HOST, LOADTEST: '1' }), /只能监听本机或内网地址/, HOST);
  assert.equal(app.room.seats, SEATS);
});

test('IP 计数：IPv6 按 /64 网段合并', () => {
  assert.equal(ipKey('::ffff:1.2.3.4'), '1.2.3.4');
  assert.equal(ipKey('2001:db8:1:2:aaaa::1'), ipKey('2001:db8:1:2:bbbb:cccc:dddd:eeee'));
  assert.notEqual(ipKey('2001:db8:1:2::1'), ipKey('2001:db8:1:3::1'));
});

test('院落数（#73，后台设定 courts）：服务器照它换地图；/cfg.json 和快照的 cfg 都告诉浏览器', async () => {
  const s = start({ ADMIN_PORT: 'off', QUIET: '1', PORT: '0', HOST: '127.0.0.1', DATA_DIR: tmp('js-courts-'), COURTS: '2' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  try {
    assert.equal(WORLD.courts, 2);
    assert.equal(Object.keys(WORLD.regions).filter((k) => k.startsWith('lecture')).length, 2);
    const r = await fetch(`http://127.0.0.1:${port}/cfg.json`);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal((await r.json()).courts, 2);
    const a = client();
    const snap = await a.next((m) => m.t === 'snapshot');
    assert.equal(snap.cfg.courts, 2);
    a.ws.close();
  } finally { port = saved; await s.stop(); setWorld({ courts: COURTS }); } // 地图是全域的：换回默认的，后面的测试才对
  // COURTS=0 也要能用（设定表允许 0，#97 Codex）
  const z = start({ ADMIN_PORT: 'off', QUIET: '1', PORT: '0', HOST: '127.0.0.1', DATA_DIR: tmp('js-courts0-'), COURTS: '0' });
  await new Promise((r) => z.server.once('listening', r));
  try { assert.equal(WORLD.courts, 0); assert.equal(z.cfg.courts, 0); } finally { await z.stop(); setWorld({ courts: COURTS }); }
});

test('区域化（#75）：殿里、外面的人互相收不到动作；门口里外互相看得到；快照和 rc 是殿里的真实人数', async () => {
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: tmp('js-rg-'), INTEREST_MS: '50' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const all = [];
  try {
    const H = WORLD.regions.hall, d = H.door;
    const inside = { x: d.x, z: d.z - 8 }, outside = { x: d.x + 6, z: d.z + 10 };
    const place = (id, p) => { const q = s.room.people.get(id); q.x = q.dx = p.x; q.z = q.dz = p.z; };
    const a = client(), b = client(); all.push(a, b);
    const [sa, sb] = await Promise.all([a, b].map((x) => x.next((m) => m.t === 'snapshot')));
    assert.deepEqual(Object.keys(sa.rc).sort(), Object.keys(WORLD.regions).sort(), '快照里有每个区域的人数');
    place(sa.you, inside); place(sb.you, outside);
    const sees = (c, snap, id) => { let on = snap.people.some((p) => p.id === id); for (const m of c.msgs) if (m.t === 'ev' && ((m.a === 'join' && m.p.id === id) || (m.a === 'leave' && m.id === id))) on = m.a === 'join'; return on; };
    // 殿里有 1 个人：rc 告诉大家（最多每秒一次）
    await b.next((m) => m.t === 'rc' && m.n.hall === 1, 3000);
    await sleep(300);
    assert.ok(!sees(a, sa, sb.you) && !sees(b, sb, sa.you), '一个在殿里、一个在外面：互相看不到');
    const n0 = b.msgs.length;
    a.send({ t: 'do', a: 'gassho' });
    await a.next((m) => m.t === 'ev' && m.a === 'gassho' && m.by === sa.you);
    await sleep(300);
    assert.equal(b.msgs.slice(n0).filter((m) => m.by === sa.you).length, 0, '殿里的合掌不会送到外面');
    // 都走到门口（门里、门外各 1.5 米）：互相看得到
    place(sa.you, { x: d.x, z: d.z - 1.5 }); place(sb.you, { x: d.x + 0.5, z: d.z + 1.5 });
    await b.next((m) => m.t === 'ev' && m.a === 'join' && m.p.id === sa.you, 3000);
    await a.next((m) => m.t === 'ev' && m.a === 'join' && m.p.id === sb.you, 3000);
  } finally { for (const x of all) x.ws.close(); port = saved; await s.stop(); }
});

test('压测模式可以走内网：内网地址才算；平常只信本机（Nginx），压测模式再加内网（压测机）', () => {
  for (const a of ['10.0.0.1', '172.16.0.1', '172.26.8.25', '172.31.255.255', '192.168.1.5', '::ffff:172.26.4.119']) assert.equal(isPrivate(a), true, a);
  for (const a of ['127.0.0.1', '8.8.8.8', '172.15.0.1', '172.32.0.1', '192.169.0.1', '0.0.0.0', '::', '::1', '10.0.0.256', 'example.com', '', undefined]) assert.equal(isPrivate(a), false, String(a));
  assert.equal(trusted('127.0.0.1', false), true);
  assert.equal(trusted('172.26.4.119', false), false, '平常（正式服务）不信内网来的 X-Forwarded-For');
  assert.equal(trusted('172.26.4.119', true), true, '压测模式信内网的压测机');
  assert.equal(trusted('8.8.8.8', true), false, '公网一律不信');
});

test('入场限流（#116）：超过 joinRate 的人在山门外排队、知道自己第几位；有人走了后面的往前挪；按顺序进来', async () => {
  const a2 = await boot({ JOIN_RATE: '1', DATA_DIR: tmp('jingshan-queue-') });
  const keep = port; port = a2.server.address().port;
  try {
    const a = client(); await a.next((m) => m.t === 'snapshot');
    const b = client(); assert.equal((await b.next((m) => m.t === 'queue')).pos, 1);
    const c = client(); assert.equal((await c.next((m) => m.t === 'queue')).pos, 2);
    const d = client(); assert.equal((await d.next((m) => m.t === 'queue')).pos, 3);
    assert.ok(!b.msgs.some((m) => m.t === 'snapshot'), '排队的人还没入寺');
    const h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(h.queue, 3); assert.equal(h.present, 1, '排队的人不算在人数里');
    b.ws.close(); await b.closed; // 排第 1 的走了
    const cs = await c.next((m) => m.t === 'snapshot', 3000); // c 往前挪，下一个令牌就进来
    assert.equal(cs.count, 2);
    await d.next((m) => m.t === 'queue' && m.pos === 1, 2000); // d 收到新位置：第 1 位（每秒最多报一次）
    assert.ok(!d.msgs.some((m) => m.t === 'snapshot'), 'd 还在排');
    await d.next((m) => m.t === 'snapshot', 3000);
    assert.equal((await (await fetch(`http://127.0.0.1:${port}/health`)).json()).queue, 0);
    for (const x of [a, c, d]) x.ws.close();
  } finally { port = keep; await a2.stop(); }
});

test('山门实际放人（#270）：/health 的 gate 照有人排队的时间算实际每秒放几人；没人排队就是 null', async () => {
  const a2 = await boot({ JOIN_RATE: '2', METRICS_MS: '1500', DATA_DIR: tmp('js-gate-') });
  const keep = port; port = a2.server.address().port;
  const cs = [];
  try {
    const h0 = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.deepEqual(h0.gate, { rate: 2, actual: null }, '还没人排队');
    for (let i = 0; i < 8; i++) cs.push(client());
    await Promise.all(cs.map((c) => c.next((m) => m.t === 'snapshot' || m.t === 'queue')));
    await sleep(3200); // 至少一个整窗口都有人排队
    const h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(h.gate.rate, 2);
    assert.ok(h.gate.actual > 0.5 && h.gate.actual <= 3, `实际放人接近上限 2（${h.gate.actual}）`);
    assert.ok(h.gate.tickMs >= 90 && h.gate.tickMs < 300, `计时器约 100 ms 一次（${h.gate.tickMs}）`);
  } finally { for (const c of cs) c.ws.close(); port = keep; await a2.stop(); }
});

test('山门的令牌桶最多攒 joinBurstMs 毫秒的量（#270 第三十八次）：默认 100 一次只放 joinRate 的十分之一；1000 时计时器晚到也补得上', async () => {
  for (const [ms, want] of [[undefined, 1], ['1000', 8]]) {
    const a2 = await boot({ JOIN_RATE: '10', ...(ms ? { JOIN_BURST_MS: ms } : {}), DATA_DIR: tmp('js-burst-') });
    const keep = port; port = a2.server.address().port;
    const cs = [];
    try {
      for (let i = 0; i < 8; i++) cs.push(client());
      const first = await Promise.all(cs.map((c) => c.next((m) => m.t === 'snapshot' || m.t === 'queue')));
      const got = first.filter((m) => m.t === 'snapshot').length;
      // 默认：桶里一开始 1 个；8 条连线到齐之间每 100 毫秒多 1 个（CI 比较慢），所以只要求很少（#299 CI）
      if (ms) assert.equal(got, want, `joinBurstMs ${ms}：桶里一开始有 ${want} 个令牌`);
      else assert.ok(got <= 3, `默认一开始只放进很少的人（${got}）`);
      if (!ms) { // 事件循环卡 600 毫秒（计时器晚到）：默认不补，卡完以后最多多放 1 个（加上 sleep 那一小段补的）
        const before = cs.filter((c) => c.msgs.some((m) => m.t === 'snapshot')).length;
        const t = Date.now(); while (Date.now() - t < 600);
        await sleep(30);
        assert.ok(cs.filter((c) => c.msgs.some((m) => m.t === 'snapshot')).length - before <= 2, '晚掉的 600 毫秒不补');
      }
    } finally { for (const c of cs) c.ws.close(); port = keep; await a2.stop(); }
  }
});

test('空位都已经是排在前面的新访客的：新来的人马上收到 bye:full，不用排到前面才知道；有座位的人回来照样排（第二十八次）', async () => {
  const dir = tmp('js-fullq-'); fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ seats: 3 }));
  const a2 = await boot({ JOIN_RATE: '1', DATA_DIR: dir });
  const keep = port; port = a2.server.address().port;
  try {
    const a = client({ token: tok('fq-a') }); await a.next((m) => m.t === 'snapshot'); // 3 个座位用了 1 个
    const b = client(); assert.equal((await b.next((m) => m.t === 'queue')).pos, 1);
    const c = client(); assert.equal((await c.next((m) => m.t === 'queue')).pos, 2); // 剩下的 2 个空位是 b、c 的
    const t0 = Date.now(), d = client();
    assert.equal((await d.next((m) => m.t === 'bye' || m.t === 'queue')).reason, 'full', '没有空位了：如实说满了，不排队');
    assert.ok(Date.now() - t0 < 1000);
    b.ws.close(); await b.closed; // b 不排了：空出一个
    const e = client(); assert.equal((await e.next((m) => m.t === 'bye' || m.t === 'queue')).t, 'queue', '又有空位：照样排');
    a.ws.close(); await a.closed; await sleep(100);
    const a3 = client({ token: tok('fq-a') }); // a 回来（宽限期内座位还在）：照样排，不算满
    assert.equal((await a3.next((m) => m.t === 'bye' || m.t === 'queue' || m.t === 'snapshot')).t, 'queue');
    await c.next((m) => m.t === 'snapshot', 4000); await e.next((m) => m.t === 'snapshot', 4000); await a3.next((m) => m.t === 'snapshot', 4000);
    for (const x of [a3, c, e, d]) x.ws.close();
  } finally { port = keep; await a2.stop(); }
});

test('普通观礼的共享快照（#200 第 4 部分）：GET /watch.json 大家同一份；只有真实的人和人数、没有个人的东西；gzip、ETag / 304', async () => {
  const dir = tmp('js-shared-'); fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ seats: 1 }));
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir, WATCH_HTTP_MS: '200' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const all = [];
  try {
    const get = (h = {}) => new Promise((res, rej) => http.get({ host: '127.0.0.1', port, path: '/watch.json', headers: h }, (r) => { const b = []; r.on('data', (d) => b.push(d)); r.on('end', () => res({ status: r.statusCode, headers: r.headers, body: Buffer.concat(b) })); }).on('error', rej));
    let r = await get();
    assert.equal(r.status, 200); assert.match(r.headers['content-type'], /json/); assert.match(r.headers['cache-control'], /public/);
    let j = JSON.parse(r.body);
    assert.equal(j.v, PROTOCOL); assert.equal(j.count, 0); assert.equal(j.free, 1); assert.deepEqual(j.people, []);
    const a = client(); all.push(a); const sa = await a.next((m) => m.t === 'snapshot');
    await sleep(300);
    r = await get({ 'accept-encoding': 'gzip' });
    assert.equal(r.headers['content-encoding'], 'gzip');
    j = JSON.parse(zlib.gunzipSync(r.body));
    assert.equal(j.count, 1); assert.equal(j.free, 0); assert.equal(j.wait, 0);
    assert.deepEqual(j.people.map((p) => [p.id, p.l]), [[sa.you, 1]], '真实的人，带 l:1');
    assert.equal(j.people[0].act, undefined, '不带动作');
    const text = JSON.stringify(j);
    for (const k of ['token', 'you', 'pos', 'hold']) assert.ok(!text.includes(`"${k}"`), `没有个人的东西：${k}`);
    assert.ok(Date.now() - j.t < 2000 && j.every === 200, '带生成时间和周期');
    const same = await get({ 'if-none-match': r.headers.etag });
    assert.equal(same.status, 304, '没变就 304');
    await sleep(500);
    const later = JSON.parse((await get()).body);
    assert.ok(later.seq > j.seq, '照 watch.httpMs 更新');
  } finally {
    for (const x of all) x.ws.close();
    await s.stop(); port = saved;
  }
});

test('实时观礼满了（watch.max，#200 第 4 部分）：观礼的 hello 回 bye:watchfull（浏览器改看共享画面）；共享快照说实时观礼还有几个空位，并带画面要用的设定和供奉', async () => {
  const dir = tmp('js-watchmax-'); fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ seats: 1, 'watch.max': 1 }));
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir, WATCH_HTTP_MS: '100' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const all = [];
  const shared = async () => { await sleep(150); return (await fetch(`http://127.0.0.1:${port}/watch.json`)).json(); };
  try {
    const a = client(); all.push(a); await a.next((m) => m.t === 'snapshot');
    let j = await shared();
    assert.equal(j.live, 1); assert.equal(j.cfg.seats, 1); assert.ok(j.offerings && Array.isArray(j.offerings.lamp));
    const w = [client({ hello: false }), client({ hello: false })]; all.push(...w);
    await Promise.all(w.map((c) => new Promise((r) => c.ws.on('open', r))));
    w[0].send({ t: 'hello', v: PROTOCOL, token: tok('wm0'), watch: true });
    await w[0].next((m) => m.t === 'snapshot' && m.watch);
    j = await shared(); assert.equal(j.live, 0, '实时观礼满了');
    w[1].send({ t: 'hello', v: PROTOCOL, token: tok('wm1'), watch: true });
    assert.equal((await w[1].next((m) => m.t === 'bye')).reason, 'watchfull');
    assert.equal(s.room.people.size, 1);
    const h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(h.watchers, 1);
    s.applySettings({ seats: 1, 'watch.max': 2 }); // 马上生效
    j = await shared(); assert.equal(j.live, 1);
  } finally {
    for (const x of all) x.ws.close();
    await s.stop(); port = saved;
  }
});

test('普通观礼的候补（#200 第 4 部分第 3 步）：租约和实时观礼排同一列、先来先得；轮到了带租约入寺、改看实时都照原来的位置；没轮到的租约不能插队；候补满了、同一个 IP 太多都如实说', async () => {
  const dir = tmp('js-lease-'); fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ seats: 1, 'watch.max': 1 }));
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir, WATCH_MS: '100', WATCH_LEASE_MS: '1000' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const all = [];
  const until = async (f, ms = 4000) => { const t = Date.now(); while (!(await f())) { if (Date.now() - t > ms) throw new Error('timeout'); await new Promise((r) => setTimeout(r, 50)); } };
  const leave = async (c, id) => { c.ws.close(); await until(() => !s.room.people.get(id)?.online); s.room.remove(id); };
  const lease = async (id, ip = rip(), body = JSON.stringify(id ? { id } : {})) => {
    const r = await fetch(`http://127.0.0.1:${port}/watch/lease`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body });
    return { status: r.status, cache: r.headers.get('cache-control'), j: await r.json().catch(() => null) };
  };
  try {
    const a = client(); all.push(a); const sa = await a.next((m) => m.t === 'snapshot');
    const w0 = client({ hello: false }); all.push(w0); await new Promise((r) => w0.ws.on('open', r));
    w0.send({ t: 'hello', v: PROTOCOL, token: tok('l0'), watch: true });
    await w0.next((m) => m.t === 'snapshot' && m.watch);
    w0.send({ t: 'wait' }); assert.equal((await w0.next((m) => m.t === 'wq')).pos, 1, '按了「排队入寺」才排（方案 A 第三段）');
    const l1 = await lease(), l2 = await lease();
    assert.equal(l1.status, 200); assert.match(l1.cache, /no-store/, '租约是个人的，不缓存');
    assert.equal(l1.j.pos, 2, '排在实时观礼的人后面'); assert.equal(l2.j.pos, 3); assert.equal(l1.j.wait, 2); assert.equal(l2.j.wait, 3);
    assert.equal(l1.j.next, 2000, '排在前面的 2 秒续一次'); assert.equal(l1.j.hold, undefined);
    assert.ok(typeof l1.j.id === 'string' && l1.j.id.length >= 20);
    let h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(h.leases, 2, '真实的普通观礼人数 = 有效的租约数'); assert.equal(h.watchers, 1);
    const shared = await (await fetch(`http://127.0.0.1:${port}/watch.json`)).json();
    assert.ok(!JSON.stringify(shared).includes(l1.j.id), '共享画面里没有租约');
    assert.equal((await lease(undefined, rip(), 'x'.repeat(300))).status, 413);
    assert.equal((await lease(undefined, rip(), '{')).status, 400);
    assert.equal((await fetch(`http://127.0.0.1:${port}/watch/lease`)).status, 405);
    assert.equal((await lease('nope')).status, 404, '不认得（过期、重启）：浏览器重新排');
    // 空出一个座位：只请最前面的（实时观礼的 w0），租约没轮到
    await leave(a, sa.you);
    await w0.next((m) => m.t === 'wq' && m.hold > 0);
    assert.equal((await lease(l1.j.id)).j.hold, undefined, '还没轮到');
    // 没轮到的租约带着入寺：不算数，照新来的访客，不能插队
    const x = client({ hello: false }); all.push(x); await new Promise((r) => x.ws.on('open', r));
    x.send({ t: 'hello', v: PROTOCOL, token: tok('lx'), lease: l2.j.id });
    assert.equal(await x.closed, 1013, 'bye:full');
    assert.equal((await lease(l2.j.id)).status, 200, '租约还在、位置照旧');
    w0.send({ t: 'hello', v: PROTOCOL, token: tok('l0') });
    const s0 = await w0.next((m) => m.t === 'snapshot' && m.you);
    // 再空出一个：轮到第一个租约。他下次该来续的时候起再留 holdMs
    await leave(w0, s0.you);
    let r1; await until(async () => (r1 = await lease(l1.j.id)).j.hold > 0);
    assert.equal(r1.j.pos, 1); assert.ok(r1.j.hold > 15_000, '座位替他留');
    const e = client({ hello: false }); all.push(e); await new Promise((r) => e.ws.on('open', r));
    e.send({ t: 'hello', v: PROTOCOL, token: tok('l1'), lease: l1.j.id });
    assert.ok((await e.next((m) => m.t === 'snapshot' && m.you)).you, '带租约入寺');
    assert.equal((await lease(l1.j.id)).status, 404, '入寺了：租约用掉了');
    assert.equal((await lease(l2.j.id)).j.pos, 1, '下一位往前');
    // 改看实时：照原来的位置
    const v = client({ hello: false }); all.push(v); await new Promise((r) => v.ws.on('open', r));
    v.send({ t: 'hello', v: PROTOCOL, token: tok('l2'), watch: true, lease: l2.j.id });
    assert.equal((await v.next((m) => m.t === 'snapshot' && m.watch)).pos, 1);
    h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(h.leases, 0); assert.equal(h.watchers, 1);
    // 上限：候补满了、同一个 IP 太多，都如实说
    s.applySettings({ seats: 1, 'watch.max': 1, 'watch.queueMax': 1 });
    const ip = rip(), q1 = await lease(undefined, ip);
    assert.equal(q1.status, 200);
    const q2 = await lease(undefined, rip());
    assert.equal(q2.status, 503); assert.equal(q2.j.error, 'full');
    s.applySettings({ seats: 1, 'watch.max': 1, maxPerIp: 1 });
    assert.equal((await lease(undefined, ip)).status, 429, '同一个 IP 太多');
  } finally {
    for (const c of all) c.ws.close();
    await s.stop(); port = saved;
  }
});

// 约 12 秒：排在最前面的固定 2 秒续一次，要真的等过「还没满三个周期」（4.5 秒）和「满了」（再 7.5 秒）两段，缩短就分不出来
test('普通观礼的候补：照自己的续约间隔三个周期没续就不排了；关掉页面只当不在（#326）', async () => {
  const dir = tmp('js-lease2-');
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ seats: 1 })); // 寺里满了才发号（方案 A 第三段：有空位又没人在等就直接入寺）
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir, WATCH_LEASE_MS: '1000' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port; port = s.server.address().port;
  const inside = client(); await inside.next((m) => m.t === 'snapshot');
  try {
    const url = `http://127.0.0.1:${s.server.address().port}/watch/lease`;
    const j = await (await fetch(url, { method: 'POST', body: '{}' })).json();
    assert.equal((await (await fetch(`http://127.0.0.1:${s.server.address().port}/health`)).json()).leases, 1);
    assert.equal(j.next, 2000, '排在最前面：2 秒续一次');
    await sleep(4500);
    assert.equal((await fetch(url, { method: 'POST', body: JSON.stringify({ id: j.id }) })).status, 200, '照他自己的 2 秒算三个周期（6 秒）还没到');
    await sleep(7500);
    assert.equal((await fetch(url, { method: 'POST', body: JSON.stringify({ id: j.id }) })).status, 404);
    assert.equal((await (await fetch(`http://127.0.0.1:${s.server.address().port}/health`)).json()).leases, 0);
    // 关掉页面（sendBeacon {id, leave: true}）：马上不算普通观礼的人数，但不取消候补（#326：重载、bfcache 回来接着排；宽限期过了才拿掉）
    const k = await (await fetch(url, { method: 'POST', body: '{}' })).json();
    assert.equal((await fetch(url, { method: 'POST', body: JSON.stringify({ id: k.id, leave: true }) })).status, 204);
    assert.equal((await (await fetch(`http://127.0.0.1:${s.server.address().port}/health`)).json()).leases, 0);
    const again = await fetch(url, { method: 'POST', body: JSON.stringify({ id: k.id }) });
    assert.equal(again.status, 200); assert.equal((await again.json()).pos, 1, '回来接着排');
  } finally { inside.ws.close(); await s.stop(); port = saved; }
});

// 原样的 WebSocket 连线：握手、送一个 hello，之后不读也不回 close（不回应的客户端）。回传 socket 被服务器断掉花了几毫秒
function silentWs(p, hello) {
  return new Promise((resolve, reject) => {
    const s = net.connect(p, '127.0.0.1'); let got = '', t0 = 0, open = false;
    s.on('connect', () => s.write(`GET /ws HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nX-Forwarded-For: ${rip()}\r\n\r\n`));
    s.on('data', (d) => {
      got += d.toString('latin1');
      if (!open && got.includes('\r\n\r\n')) {
        open = true; assert.match(got, /^HTTP\/1\.1 101/);
        const body = Buffer.from(JSON.stringify(hello)), mask = Buffer.from([1, 2, 3, 4]); // 客户端的帧要加遮罩
        s.write(Buffer.concat([Buffer.from([0x81, 0x80 | body.length]), mask, Buffer.from(body.map((b, i) => b ^ mask[i % 4]))]));
        t0 = Date.now();
      }
    });
    s.on('close', () => resolve({ ms: Date.now() - t0, got }));
    s.on('error', reject);
    setTimeout(() => { s.destroy(); resolve({ ms: Infinity, got }); }, 8000);
  });
}

test('请连线离开后，对方不回 close 就照 closeMs 直接断，不占着连线（#200：ws 预设等 30 秒）；后台改了从新的连线开始用', async () => {
  const dir = tmp('jingshan-close-'), a = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir, CLOSE_MS: '300' });
  await new Promise((r) => a.server.once('listening', r));
  const p = a.server.address().port;
  try {
    assert.equal(a.cfg.closeMs, 300);
    let r = await silentWs(p, { t: 'hello', v: 0, token: tok('close1') }); // 版本不对：bye 之后等对方回 close
    assert.ok(r.got.includes('"reason":"version"'), '照样先送 bye');
    assert.ok(r.ms < 2000, `300 ms 后就断（实际 ${r.ms} ms）`);
    const out = a.applySettings({ closeMs: 1500 });
    assert.equal(out.restart, false, '马上生效，不用重启'); assert.equal(a.cfg.closeMs, 1500);
    r = await silentWs(p, { t: 'hello', v: 0, token: tok('close2') });
    assert.ok(r.ms >= 1400 && r.ms < 4000, `新的连线照 1,500 ms（实际 ${r.ms} ms）`);
  } finally { await a.stop(); }
});

test('#344 蒲团：两个人站在同一个蒲团上要坐下，只有先送的那个收到 ok，另一个收到 no:taken；/shared/cushions.js 浏览器拿得到', async () => {
  const { cushionLayout } = await import('../shared/cushions.js');
  const c1 = cushionLayout(WORLD).find((r) => r.id === 'hall').points[0];
  const a = client({ token: tok('cushionA') }), b = client({ token: tok('cushionB') });
  const sa = await a.next((m) => m.t === 'snapshot'), sb = await b.next((m) => m.t === 'snapshot');
  for (const id of [sa.you, sb.you]) { const p = app.room.people.get(id); p.x = p.dx = c1.x; p.z = p.dz = c1.z; }
  a.send({ t: 'state', sitting: true });
  assert.deepEqual(await a.next((m) => m.t === 'ok' && m.a === 'state'), { t: 'ok', a: 'state', sitting: true });
  b.send({ t: 'state', sitting: true });
  assert.equal((await b.next((m) => m.t === 'no' && m.a === 'state')).reason, 'taken');
  assert.equal(app.room.people.get(sb.you).sitting, false);
  a.send({ t: 'state', sitting: false });
  await a.next((m) => m.t === 'ev' && m.a === 'state' && m.id === sa.you && m.sitting === false);
  b.send({ t: 'state', sitting: true });
  await b.next((m) => m.t === 'ok' && m.a === 'state');
  assert.equal(app.room.cushions.get(c1.key), sb.you);
  const r = await fetch(`http://127.0.0.1:${port}/shared/cushions.js`);
  assert.equal(r.status, 200); assert.match(await r.text(), /export function cushionAt/);
  a.ws.close(); b.ws.close();
});

test('#366 菜园：一个人在菜畦旁播种，山门那边的人也收到同一个 ev（全寺共用）；快照带 garden；同一块畦两个人同时点只算一次', async () => {
  const { approachPoint } = await import('../shared/room.js');
  const a = client({ token: tok('gardenA') }), b = client({ token: tok('gardenB') }), far = client({ token: tok('gardenFar') });
  const sa = await a.next((m) => m.t === 'snapshot'), sb = await b.next((m) => m.t === 'snapshot');
  await far.next((m) => m.t === 'snapshot');
  assert.equal(sa.garden.plots.length, 8); assert.ok(Number.isInteger(sa.garden.tank));
  const at = approachPoint('plot3', WORLD.spawn);
  for (const id of [sa.you, sb.you]) { const p = app.room.people.get(id); p.x = p.dx = at.x; p.z = p.dz = at.z; p.mt = app.room.now(); }
  const s = app.room.garden.stage(3, app.room.now());
  a.send({ t: 'do', a: 'garden', n: 3, s }); b.send({ t: 'do', a: 'garden', n: 3, s });
  const ev = await far.next((m) => m.t === 'ev' && m.a === 'garden' && m.n === 3);
  assert.equal(ev.by, sa.you, '先到的那一下算');
  assert.equal((await b.next((m) => m.t === 'no' && m.a === 'garden')).reason, 'changed');
  const r = await fetch(`http://127.0.0.1:${port}/shared/garden.js`);
  assert.equal(r.status, 200); assert.match(await r.text(), /export class Garden/);
  a.ws.close(); b.ws.close(); far.ws.close();
});

test('#367 搬砖：砖堆抱一块、工地放下，山门那边的人也收到工地的砖数；快照带 bricks；/shared/bricks.js 拿得到', async () => {
  const { approachPoint } = await import('../shared/room.js');
  const a = client({ token: tok('brickA') }), far = client({ token: tok('brickFar') });
  const sa = await a.next((m) => m.t === 'snapshot'); await far.next((m) => m.t === 'snapshot');
  assert.ok(Number.isInteger(sa.bricks.count) && sa.bricks.cap > 0);
  const before = app.room.bricks.count, p = app.room.people.get(sa.you);
  const go = (key) => { const at = approachPoint(key, WORLD.spawn); p.x = p.dx = at.x; p.z = p.dz = at.z; p.mt = app.room.now(); };
  go('brickpile'); a.send({ t: 'do', a: 'brick' });
  await a.next((m) => m.t === 'ev' && m.a === 'state' && m.id === sa.you && m.b === 1);
  p.last.brick = 0; go('bricksite'); a.send({ t: 'do', a: 'brick' });
  const ev = await far.next((m) => m.t === 'ev' && m.a === 'brick' && m.step === 'put');
  assert.equal(ev.by, sa.you); assert.equal(ev.count, before + 1);
  const r = await fetch(`http://127.0.0.1:${port}/shared/bricks.js`);
  assert.equal(r.status, 200); assert.match(await r.text(), /export class Bricks/);
  a.ws.close(); far.ws.close();
});

test('temple-front#146 向寺里的僧人鞠躬：鞠躬的人和看得到鞠躬的人的访客都收到，人数不变；/shared/monks.js 浏览器拿得到', async () => {
  const { monksAt, MONKS } = await import('../shared/monks.js');
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: tmp('js-monk-'), INTEREST_MS: '50' });
  await new Promise((r) => s.server.once('listening', r));
  const saved = port, both = [];
  port = s.server.address().port;
  try {
    const a = client(), b = client(); both.push(a, b);
    const [sa, sb] = await Promise.all([a, b].map((x) => x.next((m) => m.t === 'snapshot')));
    // 房间的时钟往后拨到僧人停在林荫道上的时候（往后拨不超过一轮）
    const real = Date.now(); let t = real; while (!monksAt(WORLD, t)[0].free) t += 1000;
    s.room.now = () => Date.now() - real + t;
    const m = monksAt(WORLD, t)[0];
    for (const [i, id] of [sa.you, sb.you].entries()) { const p = s.room.people.get(id); p.x = p.dx = m.x + 2 + i; p.z = p.dz = m.z; }
    a.send({ t: 'do', a: 'bow', to: 'monk0' });
    for (const x of [a, b]) { const ev = await x.next((q) => q.t === 'ev' && q.a === 'bow'); assert.equal(ev.by, sa.you); assert.equal(ev.to, 'monk0'); assert.equal(ev.back, false); }
    assert.equal(s.room.people.size, 2);
    s.room.now = () => t + MONKS.pauseMs; // 走了
    b.send({ t: 'do', a: 'bow', to: 'monk0' });
    assert.equal((await b.next((q) => q.t === 'no' && q.a === 'bow')).reason, 'monk');
    const r = await fetch(`http://127.0.0.1:${port}/shared/monks.js`);
    assert.equal(r.status, 200); assert.match(await r.text(), /export function monksAt/);
  } finally { for (const x of both) x.ws.close(); await s.stop(); port = saved; }
});
