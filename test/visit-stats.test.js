// 后台的来访统计（#645）：server/visit-stats.js、geo.js、ua.js，和 /api/visits
import './_static-cache.js'; // 起服务器的共用压好的静态档
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { createVisitStats, HOUR_MS, DAY_MS, KEEP_HOURS, KEEP_DAYS } from '../server/visit-stats.js';
import { createVisits } from '../server/visits.js';
import { loadGeo, readGeo } from '../server/geo.js';
import { parseUa } from '../server/ua.js';
import { segments, pack } from '../scripts/build-geo.mjs';
import { start } from '../server/main.js';
import { PROTOCOL } from '../shared/rules.js';

const MIN = 60_000, NOON = Date.UTC(2026, 11, 16, 4), CN = { cc: 'CN', br: 'wechat', dv: 'iphone' }, SG = { cc: 'SG', br: 'chrome', dv: 'windows' }; // NOON：UTC+8 的中午 12 点
function setup(t = NOON, saved) {
  const clock = { t }, here = new Set(), now = () => clock.t;
  const s = createVisitStats({ now, saved: saved?.s }), v = createVisits({ now, saved: saved?.v, tokens: here, log: s });
  return { clock, s, v,
    come(tok, info) { here.add(tok); v.enter(tok, info); }, drop(tok) { v.left(tok); },
    gone(tok) { v.left(tok); here.delete(tok); v.sweep((x) => here.has(x)); },
    go(ms) { for (let left = ms; left > 0; left -= MIN) { clock.t += Math.min(MIN, left); v.sweep((x) => here.has(x)); } } };
}

test('#645 统计：每小时、每天的人数、同时最多、累计在线、最长最短；跨整点分开记', () => {
  const a = setup();
  a.go(30 * MIN); a.come('a', CN); a.go(10 * MIN); a.come('b', SG); a.go(10 * MIN); a.gone('b'); // b 10 分钟
  a.go(20 * MIN); a.gone('a');                                                                   // a 12:30–13:10，40 分钟
  const { hours, days, online } = a.s.view();
  assert.equal(online, 0);
  assert.equal(hours.length, 2);
  assert.deepEqual(hours[0], { t: NOON, n: 2, ms: 40 * MIN, peak: 2, v: 1, min: 10 * MIN, max: 10 * MIN, cov: 60 * MIN });
  assert.deepEqual(hours[1], { t: NOON + HOUR_MS, n: 1, ms: 10 * MIN, peak: 1, v: 1, min: 40 * MIN, max: 40 * MIN, cov: 10 * MIN }, 'a 待到下一个小时，那一格也算来过；来访记在离开的那一格');
  assert.deepEqual(days, [{ t: NOON - 12 * HOUR_MS, n: 2, ms: 50 * MIN, peak: 2, v: 2, min: 10 * MIN, max: 40 * MIN, cov: 70 * MIN, cc: { CN: 1, SG: 1 }, br: { wechat: 1, chrome: 1 }, dv: { iphone: 1, windows: 1 } }]);
});

test('#645 统计：同一位一天来两次算一位、两次来访；断线的那一段不算在线；没有人的小时照样有一格（0）', () => {
  const a = setup();
  a.come('a', CN); a.go(5 * MIN); a.drop('a'); a.go(MIN); a.come('a', CN); a.go(4 * MIN); a.gone('a');
  a.go(3 * HOUR_MS); a.come('a', CN); a.go(MIN); a.gone('a');
  const { hours, days } = a.s.view();
  assert.equal(days[0].n, 1); assert.equal(days[0].v, 2); assert.equal(days[0].ms, 10 * MIN); assert.deepEqual(days[0].cc, { CN: 1 });
  assert.deepEqual(hours.map((h) => h.n), [1, 0, 0, 1]);
  assert.deepEqual([hours[1].min, hours[1].max], [null, null], '没有人离开：没有最长最短，不写 0');
});

test('#645 统计：UTC+8 的 0 点换一天；跨夜还在的人两天都算，国家也算', () => {
  const a = setup(NOON + 11.5 * HOUR_MS); // 23:30
  a.come('a', CN); a.go(HOUR_MS);
  const { days } = a.s.view();
  assert.equal(days.length, 2); assert.equal(days[1].t, NOON + 12 * HOUR_MS);
  assert.deepEqual(days.map((d) => [d.n, d.peak, d.ms, d.cc.CN]), [[1, 1, 30 * MIN, 1], [1, 1, 30 * MIN, 1]]);
});

test('#645 统计：重启接得上、同一天不重复算；停着的小时没有格；存档里没有 token；坏档从头开始', () => {
  const a = setup(); a.come('token-a', CN); a.go(10 * MIN);
  const text = JSON.stringify({ s: a.s, v: a.v }); assert.ok(!text.includes('token-'));
  const b = setup(a.clock.t + 3 * HOUR_MS, JSON.parse(text)); // 停了 3 小时：a 算 10 分钟后离开
  b.come('token-a', CN); b.go(MIN);
  const { hours, days, since } = b.s.view();
  assert.equal(since, NOON);
  assert.deepEqual(hours.map((h) => [h.t - NOON, h.n, h.v]), [[0, 1, 1], [3 * HOUR_MS, 1, 0]]);
  assert.equal(days[0].n, 1, '同一天、同一位'); assert.equal(days[0].ms, 11 * MIN); assert.equal(days[0].max, 10 * MIN);
  for (const bad of [{ v: 2 }, { v: 1, since: NOON + DAY_MS }, { v: 1, since: 1, hours: { rows: [{ t: 'x' }, null] } }]) assert.equal(createVisitStats({ now: () => NOON, saved: bad }).view().hours.length, 1);
});

test('#645 统计：机器睡着、时钟跳动的那一段不算；只留 31 天的小时、800 天', () => {
  const a = setup(); a.come('a', CN);
  a.clock.t += 2 * HOUR_MS; a.s.tick();
  assert.deepEqual(a.s.view().hours.map((h) => [h.t - NOON, h.ms]), [[0, 0], [2 * HOUR_MS, 0]]);
  a.clock.t -= HOUR_MS; a.s.tick(); a.go(MIN); assert.ok(a.s.view().hours.every((h) => h.ms >= 0 && h.ms <= HOUR_MS));
  const rows = Array.from({ length: KEEP_DAYS + 5 }, (_, i) => ({ t: NOON - 12 * HOUR_MS - (KEEP_DAYS + 5 - i) * DAY_MS, n: 1, ms: 1, peak: 1, v: 0, min: null, max: null, cov: 1, cc: {}, br: {}, dv: {} }));
  const b = createVisitStats({ now: () => NOON, saved: { v: 1, since: rows[0].t, hours: { rows: rows.map((r) => ({ ...r, t: NOON - r.n })) }, days: { rows } } });
  assert.equal(b.view().days.length, KEEP_DAYS); assert.equal(b.view().hours.length, KEEP_HOURS);
});

test('#645 国家对照表：段的边界、空档、IPv6 只看前 48 位', () => {
  const v4 = segments([[10n, 19n, 'CN'], [20n, 29n, 'CN'], [40n, 49n, 'SG']]);
  assert.deepEqual(v4, [[0n, ''], [10n, 'CN'], [30n, ''], [40n, 'SG'], [50n, '']]);
  const base = 0x20010db80001n << 80n;
  const v6 = segments([[base, base + 5n, 'JP'], [base + 6n, base + 9n, 'KR'], [base + (1n << 80n), base + (2n << 80n) - 1n, 'FR']], 80n);
  const g = readGeo(pack(v4, v6, '2026-12-16'));
  assert.deepEqual(['0.0.0.9', '0.0.0.10', '0.0.0.29', '0.0.0.30', '0.0.0.49', '::ffff:0.0.0.49', '255.255.255.255'].map(g.country), ['ZZ', 'CN', 'CN', 'ZZ', 'SG', 'SG', 'ZZ']);
  assert.deepEqual(['2001:db8:1::5', '2001:db8:1:0::/64', '2001:db8:2:ffff::1', '2001:db8:3::', '::1'].map(g.country), ['JP', 'JP', 'FR', 'ZZ', 'ZZ']);
  for (const x of ['', null, undefined, 'abc', '1.2.3', '999.1.1.1', 'zz::1']) assert.equal(g.country(x), 'ZZ');
});

test('#645 国家对照表：仓库里那一份读得出来、认得几个固定的 IP；档不见了不影响服务', () => {
  const g = loadGeo();
  assert.match(g.date, /^\d{4}-\d\d-\d\d$/);
  assert.deepEqual(['114.114.114.114', '202.96.128.86', '168.126.63.1', '133.11.0.1', '2001:da8::1', '127.0.0.1', '192.168.1.1'].map(g.country), ['CN', 'CN', 'KR', 'JP', 'CN', 'ZZ', 'ZZ']);
  const err = console.error; console.error = () => {};
  try { assert.equal(loadGeo(path.join(os.tmpdir(), 'no-such-geo.gz')).country('1.1.1.1'), 'ZZ'); } finally { console.error = err; }
});

test('#645 浏览器和设备：套壳的先认；认不出就是 other', () => {
  const S = 'Mozilla/5.0 ', K = 'AppleWebKit/537.36 (KHTML, like Gecko) ';
  const cases = [
    [S + '(iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50 NetType/WIFI', 'wechat', 'iphone'],
    [S + '(iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', 'safari', 'iphone'],
    [S + '(iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1', 'chrome', 'iphone'],
    [S + '(Windows NT 10.0; Win64; x64) ' + K + 'Chrome/131.0.0.0 Safari/537.36 Edg/131.0', 'edge', 'windows'],
    [S + '(Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0', 'firefox', 'windows'],
    [S + '(Macintosh; Intel Mac OS X 10_15_7) ' + K + 'Chrome/131.0.0.0 Safari/537.36', 'chrome', 'mac'],
    [S + '(Linux; Android 14; SM-S918B) ' + K + 'SamsungBrowser/27.0 Chrome/125.0 Mobile Safari/537.36', 'samsung', 'androidPhone'],
    [S + '(Linux; Android 14; SM-X710) ' + K + 'Chrome/131.0.0.0 Safari/537.36', 'chrome', 'androidTablet'],
    [S + '(Phone; OpenHarmony 5.0) ' + K + 'Chrome/114.0 Safari/537.36 ArkWeb/4.1 Mobile HuaweiBrowser/5.0', 'huawei', 'harmony'],
    ['', 'other', 'other'], [undefined, 'other', 'other'], ['curl/8.0', 'other', 'other'],
  ];
  for (const [ua, br, dv] of cases) assert.deepEqual(parseUa(ua), { br, dv }, ua);
});

test('#645 服务器：入寺记一笔，/api/visits 看得到；存档和回应里没有 IP、User-Agent', { timeout: 20_000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jingshan-vs-'));
  const app = start({ QUIET: '1', PORT: '0', HOST: '127.0.0.1', DATA_DIR: dir, ADMIN_PORT: '0' });
  try {
    for (const s of [app.server, app.admin]) if (!s.listening) await new Promise((r) => s.once('listening', r));
    const ws = new WebSocket(`ws://127.0.0.1:${app.server.address().port}/ws`, { headers: { 'X-Forwarded-For': '114.114.114.114', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Firefox/133.0 secret-ua' } });
    await new Promise((r, j) => { ws.once('open', r); ws.once('error', j); });
    const got = new Promise((r) => ws.once('message', r));
    ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: 'visit-stats-token-0001' })); await got;
    const get = (p) => fetch(`http://127.0.0.1:${app.admin.address().port}${p}`);
    let d; for (let i = 0; i < 50; i++) { d = await (await get('/api/visits')).json(); if (d.online) break; await new Promise((r) => setTimeout(r, 100)); }
    assert.equal(d.online, 1); assert.ok(d.longest >= 0); assert.ok(d.geoDate);
    const day = d.days.at(-1); assert.deepEqual([day.n, day.cc, day.br, day.dv], [1, { CN: 1 }, { firefox: 1 }, { windows: 1 }]);
    const js = await get('/visits.js'); assert.equal(js.status, 200); new Function(await js.text()); // 语法没错
    ws.close(); await app.stop();
    const text = fs.readFileSync(path.join(dir, 'visit-stats.json'), 'utf8') + fs.readFileSync(path.join(dir, 'visits.json'), 'utf8') + JSON.stringify(d);
    for (const x of ['114.114', 'secret-ua', 'visit-stats-token']) assert.ok(!text.includes(x), x);
  } finally { await app.stop(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});

test('#651 服务器：没有人在线时也每分钟存一次，程序崩了不会少记「记了多久」', { timeout: 20_000 }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jingshan-vs-')), file = path.join(dir, 'visit-stats.json');
  t.mock.timers.enable({ apis: ['setInterval'] });
  const app = start({ QUIET: '1', PORT: '0', HOST: '127.0.0.1', DATA_DIR: dir, ADMIN_PORT: '0' });
  try {
    for (const s of [app.server, app.admin]) if (!s.listening) await new Promise((r) => s.once('listening', r));
    for (const n of [1, 2]) { // 第二次最要紧：第一次存过以后没有任何访客进出
      t.mock.timers.tick(60_000);
      for (let i = 0; i < 50 && !fs.existsSync(file); i++) await new Promise((r) => setTimeout(r, 50));
      assert.ok(fs.existsSync(file), `第 ${n} 分钟存了`); fs.rmSync(file);
    }
  } finally { await app.stop(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
});
