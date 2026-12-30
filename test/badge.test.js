// #579 线上开发、测试访客的身份标识：后台签一次性短期票，hello 新建人物时兑换，人物带 tg（1 测试、2 维护）
import './_static-cache.js'; // 起服务器的共用压好的静态档
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { createBadges } from '../server/badges.js';
import { start } from '../server/main.js';
import { Room } from '../shared/room.js';
import { PROTOCOL } from '../shared/rules.js';
import { record, concat, decode, REC } from '../shared/wire.js';
import { activity } from '../server/opstats.js';
import { parseArgs, remoteCommand } from '../scripts/badge.mjs';

const tok = (s) => (s + 'abcdefghijklmnopqrstuvwxyz').slice(0, 24);

test('#579 票：一次性、10 分钟作废、待用最多 20 张、只认 test / maint', () => {
  let t = 1000;
  const b = createBadges({ now: () => t });
  assert.deepEqual(b.issue('admin'), { error: 'kind' });
  for (const k of ['toString', '__proto__', 'constructor', { toString: null }, ['test'], 1, null, undefined]) assert.deepEqual(b.issue(k), { error: 'kind' }, '继承名、非字符串一律拒绝、不抛错（#583 Codex）');
  const a = b.issue('test'), m = b.issue('maint');
  assert.match(a.ticket, /^[A-Za-z0-9_-]{22}$/); assert.equal(a.redeemBy, 1000 + 600_000);
  assert.notEqual(a.ticket, m.ticket);
  assert.equal(b.peek(a.ticket), 1); assert.equal(b.peek(m.ticket), 2);
  assert.equal(b.peek(a.ticket), 1, 'peek 不消掉');
  assert.equal(b.take(a.ticket), 1); assert.equal(b.take(a.ticket), 0, '只能用一次');
  for (const bad of [undefined, null, 42, '', 'x', a.ticket + 'x', {}]) assert.equal(b.peek(bad), 0);
  t += 600_000; assert.equal(b.take(m.ticket), 0, '10 分钟没用作废');
  for (let i = 0; i < 20; i++) assert.ok(b.issue('test').ticket);
  assert.deepEqual(b.issue('test'), { error: 'full' }, '待用最多 20 张');
  t += 600_000; assert.ok(b.issue('test').ticket, '作废的不占名额'); assert.equal(b.size(), 1);
});

test('#579 Room：tag 只给新建的人物，pub 带 tg，普通访客不带；存档带 tg（7414595932 a）', () => {
  const r = new Room({ seats: 10 });
  const a = r.join(tok('a'), 2), b = r.join(tok('b')), x = r.join(tok('x'), 7);
  assert.equal(a.person.tg, 2); assert.equal(a.events[0].p.tg, 2);
  assert.equal('tg' in b.person, false); assert.equal('tg' in b.events[0].p, false);
  assert.equal('tg' in x.person, false, '只认 1、2');
  const again = r.join(tok('b'), 1); assert.equal(again.resumed, true); assert.equal('tg' in again.person, false, '回来的人不换标识');
  assert.equal(r.join(tok('a')).person.tg, 2, '断线回来照旧');
  const saved = r.toJSON().people; assert.equal(saved.find((p) => p.token === tok('a')).tg, 2); assert.ok(saved.filter((p) => p.token !== tok('a')).every((p) => !('tg' in p)));
  const o = activity(r, r.now()); assert.equal(o.online, 3); assert.equal(o.maint, 1); assert.equal(o.test, 0); assert.equal(o.visitors, 2); assert.equal(o.npc, 0);
});

test('#579 wire：带 tg 的 join 照样是紧凑记录（旗标 16 / 32），普通访客的字节和以前一样', () => {
  const p = { id: 'abcd1234', seat: 3, color: 5, n: 77, sitting: true, away: false, x: 1.5, z: -2.25, dx: 3, dz: 4 };
  const plain = record({ t: 'ev', a: 'join', p }), at = 2 + 8;
  assert.equal(plain[0], REC.JOIN); assert.equal(plain.length, at + 22); assert.equal(plain[at + 5], 1, '旗标只有静坐，和 #579 以前一样');
  assert.equal('tg' in decode(concat([plain]), true)[0].p, false);
  for (const tg of [1, 2]) {
    const r = record({ t: 'ev', a: 'join', p: { ...p, tg }, l: 2 });
    assert.equal(r[0], REC.JOIN); assert.equal(r.length, plain.length, '不多字节');
    assert.equal(r[at + 5], 1 | (2 << 2) | (tg << 4));
    const ev = decode(concat([r]), true)[0];
    assert.deepEqual(ev, { t: 'ev', a: 'join', p: { ...p, tg }, l: 2 });
  }
  assert.equal(record({ t: 'ev', a: 'join', p: { ...p, tg: 3 } })[0], REC.JSON, '不认得的值走 JSON，意思不变');
});

test('#579 签票脚本：只连网站机本机的后台，kind 只能是 test / maint', () => {
  assert.throws(() => parseArgs([]), /--ssh/);
  assert.throws(() => parseArgs(['--ssh', 'ubuntu@1.2.3.4', '--kind', "x';rm"]), /kind/);
  assert.throws(() => parseArgs(['--ssh', 'u@h;ls']), /--ssh/);
  const o = parseArgs(['--kind', 'maint'], { JINGSHAN_SSH: 'ubuntu@10.0.0.5', JINGSHAN_KEY: 'k.pem' });
  assert.deepEqual(o, { ssh: 'ubuntu@10.0.0.5', key: 'k.pem', kind: 'maint', json: false });
  assert.match(remoteCommand('test'), /http:\/\/127\.0\.0\.1:3001\/api\/badge$/);
  assert.match(remoteCommand('test'), /"kind":"test"/);
});

test('#579 线上验收脚本 badge-check：url 只收 ws(s)://主机/ws，判定四项', async () => {
  const { parseArgs: checkArgs, judge } = await import('../scripts/badge-check.mjs');
  assert.equal(checkArgs(['--ssh', 'ubuntu@10.0.0.5']).url, 'wss://jingshan.org/ws');
  assert.equal(checkArgs(['--ssh', 'ubuntu@10.0.0.5', '--url', 'ws://127.0.0.1:3100/ws', '--kind', 'maint']).kind, 'maint');
  assert.throws(() => checkArgs(['--ssh', 'ubuntu@10.0.0.5', '--url', 'https://x/ws']), /--url/);
  assert.throws(() => checkArgs(['--ssh', 'ubuntu@10.0.0.5', '--url', 'wss://a b/ws']), /--url/);
  const snap = (you, people) => ({ t: 'snapshot', you, people });
  const join = (p) => ({ t: 'ev', a: 'join', p });
  const good = {
    A: { me: 'a', msgs: [snap('a', [{ id: 'a', tg: 1 }]), join({ id: 'b' }), join({ id: 'c' })] },
    B: { me: 'b', msgs: [snap('b', [{ id: 'a', tg: 1 }, { id: 'b' }])] },
    C: { me: 'c', msgs: [snap('c', [{ id: 'c' }])] },
  };
  assert.equal(judge(good, 'test').ok, true);
  assert.equal(judge(good, 'maint').ok, false, '要维护票却是测试票');
  const reused = structuredClone(good); reused.A.msgs[2] = join({ id: 'c', tg: 1 });
  assert.deepEqual(judge(reused, 'test').checks, { aSelf: true, bSeesA: true, bPlain: true, cReused: false });
  const missing = structuredClone(good); missing.A.msgs = [snap('a', [{ id: 'a', tg: 1 }])];
  assert.equal(judge(missing, 'test').ok, false, '没收到 B 的 join 不算通过');
});

// ---------- 整个服务器：后台签票 → hello 带票入寺 ----------
let app, port, adminPort, dataDir;
before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jingshan-badge-'));
  app = start({ ADMIN_PORT: '0', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dataDir, ALLOWED_ORIGINS: '' });
  await Promise.all([new Promise((r) => app.server.once('listening', r)), new Promise((r) => (app.admin.listening ? r() : app.admin.once('listening', r)))]);
  port = app.server.address().port; adminPort = app.admin.address().port;
});
after(async () => { await app.stop(); fs.rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });

const issue = (body, headers = {}) => fetch(`http://127.0.0.1:${adminPort}/api/badge`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
function enter(token, badge) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { 'X-Forwarded-For': `10.9.${(Math.random() * 250) | 0}.${(Math.random() * 250) | 0}` } });
  const msgs = [];
  const snap = new Promise((res, rej) => {
    ws.on('message', (d, bin) => { for (const m of decode(d, bin)) { msgs.push(m); if (m.t === 'snap' || m.people) res(m); } });
    ws.on('error', rej); setTimeout(() => rej(new Error('timeout')), 3000);
  });
  ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token, ...(badge !== undefined ? { badge } : {}) })));
  return { ws, msgs, snap };
}

test('#579 后台 /api/badge：查 Origin 和 JSON，签了才给票；日志不写票', async () => {
  assert.equal((await fetch(`http://127.0.0.1:${adminPort}/api/badge`, { method: 'POST', body: '{"kind":"test"}' })).status, 415, '不是 application/json');
  assert.equal((await issue({ kind: 'test' }, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await issue({ kind: 'root' })).status, 400);
  assert.equal((await issue({ kind: { toString: null } })).status, 400, '对象当种类不弄倒服务器');
  const r = await issue({ kind: 'test' }); assert.equal(r.status, 200);
  const d = await r.json(); assert.match(d.ticket, /^[A-Za-z0-9_-]{22}$/); assert.ok(d.redeemBy > Date.now());
  assert.equal('link' in d, false, '没设 ALLOWED_ORIGINS：不编网址');
});

test('#579 hello 带有效的票：新建人物带 tg，票用过就没了；无效、用过、回来的人照普通访客', async () => {
  const { ticket } = await (await issue({ kind: 'maint' })).json();
  const a = enter(tok('badge-a'), ticket), sa = await a.snap;
  const pa = sa.people.find((q) => q.tg); assert.ok(pa, '自己带 tg'); assert.equal(pa.tg, 2);
  assert.equal(app.room.people.get(pa.id).tg, 2);
  const b = enter(tok('badge-b'), ticket), sb = await b.snap; // 同一张票再用一次：普通访客，不回错误
  assert.equal(sb.count, 1, '公开人数不算带标识的 a（7414595932 b）'); assert.equal(Object.values(sb.mc).reduce((x, y) => x + y, 0), 1);
  const mine = [...app.room.people.values()].find((p) => p.token === tok('badge-b'));
  assert.ok(mine); assert.equal('tg' in mine, false);
  assert.ok(!b.msgs.some((m) => m.t === 'no' || m.t === 'bye'), '不提示票对不对');
  const c = enter(tok('badge-c'), 'not-a-real-ticket'); await c.snap;
  assert.equal('tg' in [...app.room.people.values()].find((p) => p.token === tok('badge-c')), false);
  // 已经在寺里的普通访客拿新票重新 hello（换分页）：不改标识，票也不消掉
  const { ticket: t2 } = await (await issue({ kind: 'test' })).json();
  b.ws.close(); await new Promise((r) => setTimeout(r, 100));
  const b2 = enter(tok('badge-b'), t2); await b2.snap;
  assert.equal('tg' in [...app.room.people.values()].find((p) => p.token === tok('badge-b')), false);
  const h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
  assert.deepEqual(h.kinds, { visitors: 2, test: 0, maint: 1, npc: 0 }); assert.equal(h.present, 3, '实际在线含带标识的人');
  const d = enter(tok('badge-d'), t2); const sd = await d.snap; // 没消掉的票还能给新的人用
  assert.equal([...app.room.people.values()].find((p) => p.token === tok('badge-d')).tg, 1);
  assert.ok(sd.people.some((q) => q.tg === 2), '入寺快照里看得到别人的标识');
  for (const x of [a, b2, c, d]) x.ws.close();
});

// 7414595932 验收 1：带票进寺 → 部署（重启）→ 同一个分页重连：还是 tg，公开人数不算他
test('#579 a：带票进寺 → 重启 → 同一个 token 重连还是 tg；count、mc、/health 的 kinds 都对', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jingshan-badge-restart-'));
  const boot = async () => {
    const s = start({ ADMIN_PORT: '0', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir, ALLOWED_ORIGINS: '' });
    await Promise.all([new Promise((r) => s.server.once('listening', r)), new Promise((r) => (s.admin.listening ? r() : s.admin.once('listening', r)))]);
    return s;
  };
  const join = (s, token, badge) => {
    const ws = new WebSocket(`ws://127.0.0.1:${s.server.address().port}/ws`, { headers: { 'X-Forwarded-For': `10.8.${(Math.random() * 250) | 0}.${(Math.random() * 250) | 0}` } });
    const snap = new Promise((res, rej) => { ws.on('message', (d, bin) => { for (const m of decode(d, bin)) if (m.people) res(m); }); ws.on('error', rej); setTimeout(() => rej(new Error('timeout')), 3000); });
    ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token, ...(badge ? { badge } : {}) })));
    return { ws, snap };
  };
  let s = await boot();
  try {
    const { ticket } = await (await fetch(`http://127.0.0.1:${s.admin.address().port}/api/badge`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"kind":"test"}' })).json();
    const a = join(s, tok('rs-a'), ticket); await a.snap;
    const v = join(s, tok('rs-v')); const sv = await v.snap;
    assert.equal(sv.count, 1, '公开人数只数普通访客');
    a.ws.close(); v.ws.close();
    await new Promise((r) => setTimeout(r, 100));
    await s.stop();
    s = await boot(); // 部署 = 重启：读存档
    const a2 = join(s, tok('rs-a')); const sa = await a2.snap; // 同一个分页重连：不带票
    const me = sa.people.find((q) => q.id === sa.you);
    assert.equal(me.tg, 1, '重启后还是测试标识');
    const v2 = join(s, tok('rs-v')); const sv2 = await v2.snap;
    assert.equal(sv2.count, 1); assert.equal(Object.values(sv2.mc).reduce((x, y) => x + y, 0), 1);
    const h = await (await fetch(`http://127.0.0.1:${s.server.address().port}/health`)).json();
    assert.deepEqual(h.kinds, { visitors: 1, test: 1, maint: 0, npc: 0 }); assert.equal(h.present, 2);
    a2.ws.close(); v2.ws.close();
  } finally { await s.stop(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});
