import './_static-cache.js'; // 起服务器的共用压好的静态档
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { createVisits, DAY_MS } from '../server/visits.js';
import { start } from '../server/main.js';
import { PROTOCOL } from '../shared/rules.js';
import { decode } from '../shared/wire.js';

const MIN = 60_000, T0 = Date.UTC(2026, 11, 16);
function setup(opts = {}) {
  const clock = { t: T0 }, here = new Set();
  const v = createVisits({ now: () => clock.t, ...opts });
  return { clock, here, v,
    come(tok, cc) { here.add(tok); v.enter(tok, cc ? { cc } : undefined); },
    drop(tok) { v.left(tok); },                          // 断线，还在宽限期
    gone(tok) { v.left(tok); here.delete(tok); v.sweep((x) => here.has(x)); },
    go(ms) { clock.t += ms; v.sweep((x) => here.has(x)); } };
}

test('#645 来访：几位、中位在线时间；还在寺里的算到此刻', () => {
  const s = setup();
  assert.deepEqual(s.v.stats().day, { n: 0, med: null, since: T0 }, '还没有人来过：中位数是 null，不写 0');
  s.come('a'); s.go(10 * MIN); s.gone('a');             // a 10 分钟
  s.come('b'); s.come('c'); s.go(20 * MIN); s.gone('b'); // b 20 分钟
  s.go(10 * MIN);                                        // c 还在，30 分钟
  assert.deepEqual(s.v.stats().day, { n: 3, med: 20 * MIN, since: T0 });
});

test('#645 断线后宽限期内回来是同一次；没回来的话，宽限期不算进在线时间；同一个分页再来算同一位、另一次', () => {
  const s = setup();
  s.come('a'); s.go(5 * MIN); s.drop('a'); s.go(30_000); s.come('a'); s.go(30_000 + 4 * MIN);
  assert.deepEqual(s.v.stats().day, { n: 1, med: 10 * MIN, since: T0 }, '同一次，10 分钟');
  s.drop('a'); s.go(MIN); s.here.delete('a'); s.go(1000); // 宽限期过了
  s.come('a'); s.go(20 * MIN);
  const r = s.v.stats().day;
  assert.equal(r.n, 1, '还是一位');
  assert.equal(r.med, 15 * MIN, '两次：10 分钟（不含断线的那一分钟）和 20 分钟');
});

test('#645 离开满 24 小时的不算进 day；还在寺里的算；since 最多退到 24 小时前', () => {
  const s = setup();
  s.come('long'); s.come('a'); s.go(MIN); s.gone('a');
  s.go(DAY_MS - 2 * MIN); assert.equal(s.v.stats().day.n, 2);
  s.go(3 * MIN);
  const r = s.v.stats().day;
  assert.equal(r.n, 1, 'a 离开满 24 小时，不算了；long 还在');
  assert.equal(r.since, s.clock.t - DAY_MS);
});

test('#645 存档：重启后接得上；重启时还在的人回来算同一次，没回来的算到存档那一刻；档里没有 token', () => {
  const s = setup();
  s.come('token-aaaa'); s.come('token-bbbb'); s.go(10 * MIN);
  const text = JSON.stringify(s.v);
  assert.ok(!text.includes('token-'), '存档里没有 token');
  const clock = { t: s.clock.t + 10_000 };
  const v = createVisits({ now: () => clock.t, saved: JSON.parse(text), tokens: ['token-aaaa', 'token-bbbb'] });
  v.enter('token-aaaa');
  clock.t += MIN; v.sweep((x) => x === 'token-aaaa');   // bbbb 没回来
  clock.t += 8 * MIN + 50_000;                          // aaaa 一共 20 分钟
  assert.deepEqual(v.stats().day, { n: 2, med: 15 * MIN, since: T0 });
});

test('#645 档案坏了或不认得：从现在重新算，不编数字', () => {
  for (const saved of [null, {}, { v: 9 }, { v: 1, salt: 'x', since: T0 + DAY_MS }, { v: 1, salt: 'x', since: T0, done: [['k', 5, 1], 'bad', ['k', 1, T0 + DAY_MS]], open: [null] }]) {
    assert.deepEqual(createVisits({ now: () => T0, saved }).stats().day, { n: 0, med: null, since: T0 });
  }
});

test('#645 来访太多：丢最旧的，since 往后移，如实说从什么时候算起', () => {
  const s = setup({ max: 10 });
  for (let i = 0; i < 12; i++) { s.come('t' + i); s.go(MIN); s.gone('t' + i); }
  s.go(MIN);
  const r = s.v.stats().day;
  assert.equal(r.n, 10); assert.equal(r.since, T0 + 2 * MIN);
});

test('front#158 每周、每月：不重复的人数（每天都来算一位）、各自的中位数和 since；过了那段时间就不算', () => {
  const s = setup();
  for (let d = 0; d < 3; d++) { s.come('daily'); s.go(10 * MIN); s.gone('daily'); s.go(DAY_MS - 10 * MIN); } // 连来 3 天，每次 10 分钟
  s.come('once'); s.go(40 * MIN); s.gone('once');
  let r = s.v.stats();
  assert.deepEqual(r.day, { n: 1, med: 40 * MIN, since: s.clock.t - DAY_MS }, '24 小时里只有 once');
  assert.deepEqual(r.week, { n: 2, med: 10 * MIN, since: T0 }, '4 次来访、2 位；记录不满 7 天，since 是开始记的时刻');
  assert.deepEqual(r.month, { n: 2, med: 10 * MIN, since: T0 });
  s.go(7 * DAY_MS);
  r = s.v.stats();
  assert.equal(r.week.n, 0); assert.equal(r.week.med, null, '一周里没人来：null，不写 0'); assert.equal(r.week.since, s.clock.t - 7 * DAY_MS);
  assert.equal(r.month.n, 2); assert.equal(r.month.med, 10 * MIN); assert.equal(r.month.since, T0);
  s.go(23 * DAY_MS);
  r = s.v.stats();
  assert.deepEqual(r.month, { n: 0, med: null, since: s.clock.t - 30 * DAY_MS }, '满 30 天删掉');
  assert.equal(JSON.parse(JSON.stringify(s.v)).done.length, 0);
});

test('front#158 旧版（只留 24 小时）的存档：week、month 的 since 不早过 24 小时前，不把删掉的说成算过', () => {
  const now = T0 + 3 * DAY_MS;
  const saved = { v: 1, salt: 'x', since: T0, done: [['k1', now - 2 * 3600_000, now - 3600_000]], open: [] }; // 旧版：没有 keep
  const r = createVisits({ now: () => now, saved }).stats();
  assert.equal(r.week.since, now - DAY_MS); assert.equal(r.month.since, now - DAY_MS); assert.equal(r.week.n, 1);
  const again = createVisits({ now: () => now, saved: { ...saved, keep: 30 * DAY_MS } }).stats();
  assert.equal(again.week.since, T0, '新版存的（留 30 天）照原来的 since');
});

test('front#158 每周前 3 个国家：照不重复的人数大到小，一样多照代码；ZZ、不知道的不排；同一位算最后一次来访的国家；没有就不给', () => {
  const s = setup();
  s.come('x'); s.go(MIN);
  assert.equal(s.v.stats().week.cc, undefined, '不知道国家：不给 cc');
  const who = [['a', 'CN'], ['b', 'CN'], ['c', 'CN'], ['d', 'SG'], ['e', 'SG'], ['f', 'US'], ['g', 'JP'], ['h', 'ZZ'], ['i', 'ZZ'], ['j', 'ZZ'], ['k', 'ZZ']];
  for (const [t, cc] of who) { s.come(t, cc); s.go(MIN); s.gone(t); }
  s.come('a', 'JP'); s.go(MIN); s.gone('a');             // a 后来在日本：算 JP
  s.go(MIN);
  const r = s.v.stats();
  assert.deepEqual(r.week.cc, [['CN', 2], ['JP', 2], ['SG', 2]]);
  assert.equal(r.day.cc, undefined, '只有每周的排国家'); assert.equal(r.month.cc, undefined);
  const text = JSON.stringify(s.v), v = createVisits({ now: () => s.clock.t, saved: JSON.parse(text) });
  assert.deepEqual(v.stats().week.cc, [['CN', 2], ['JP', 2], ['SG', 2]], '重启后还在');
});

test('#661 存档里没有国家、一直在线的人：重连时补上国家；已有的不改', () => {
  const clock = { t: T0 + DAY_MS };
  const old = createVisits({ now: () => clock.t - 10 * MIN });
  old.enter('tok-long');                                  // 上线前进来的：没有国家
  const v = createVisits({ now: () => clock.t, saved: JSON.parse(JSON.stringify(old)), tokens: ['tok-long'] });
  v.enter('tok-long', { cc: 'SG' });                       // 部署重启后重连
  assert.deepEqual(v.stats().week.cc, [['SG', 1]], '补上了');
  v.left('tok-long'); v.enter('tok-long', { cc: 'JP' });  // 宽限期内回来，同一次来访
  clock.t += 11_000;
  assert.deepEqual(v.stats().week.cc, [['SG', 1]], '已有的不改');
});

test('#645 服务器：快照和 /watch.json 带 day；观礼的人不算；重启后人数还在', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jingshan-visits-'));
  const boot = async () => { const a = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir }); await new Promise((r) => a.server.once('listening', r)); return a; };
  const snap = (port, token, extra = {}) => new Promise((res, rej) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const timer = setTimeout(() => rej(new Error('等不到快照')), 5000);
    ws.on('error', rej);
    ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token, ...extra })));
    ws.on('message', (d, bin) => { for (const m of decode(d, bin)) if (m.t === 'snapshot') { clearTimeout(timer); res({ ws, m }); } });
  });
  let app;
  try {
    app = await boot();
    const before = Date.now();
    const a = await snap(app.server.address().port, 'visitorAAAAAAAAAAAAAAAAA');
    assert.equal(a.m.day.n, 1, '自己也算进去');
    assert.ok(a.m.day.med >= 0 && a.m.day.med < 5000); assert.ok(a.m.day.since <= before);
    const w = await snap(app.server.address().port, 'watcherAAAAAAAAAAAAAAAAA', { watch: true });
    assert.equal(w.m.watch, true); assert.equal(w.m.day.n, 1, '观礼的人不算');
    const j = await (await fetch(`http://127.0.0.1:${app.server.address().port}/watch.json`)).json();
    assert.equal(j.day.n, 1); assert.deepEqual(Object.keys(j.day).sort(), ['med', 'n', 'since'], '只有合计，没有个人的东西');
    assert.equal(j.week.n, 1); assert.equal(j.month.n, 1); assert.equal(w.m.week.n, 1, '快照也带 week、month'); assert.equal(a.m.month.n, 1);
    a.ws.close(); w.ws.close();
    await app.stop(); app = await boot();
    const b = await snap(app.server.address().port, 'visitorBBBBBBBBBBBBBBBBB');
    assert.equal(b.m.day.n, 2, '重启前的那一位还在'); assert.equal(b.m.day.since, a.m.day.since);
    b.ws.close();
  } finally { await app?.stop(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});
