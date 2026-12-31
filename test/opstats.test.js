// 运营统计（#282 第一小步）：活动分类、一分钟的合计、轮转、写不进去、重启、和服务器接起来以后写出来的东西
import './_static-cache.js'; // 起服务器的共用压好的静态档
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { activity, aggregate, prune, createOpStats, dayOf, releaseSha } from '../server/opstats.js';
import { start } from '../server/main.js';
import { PROTOCOL } from '../shared/rules.js';

const made = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'jingshan-opstats-')); made.push(d); return d; };
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, ok) => { const t0 = Date.now(); while (!await ok()) { if (Date.now() - t0 > 30000) assert.fail('等不到：' + what); await sleep(30); } }; // 机器忙时几百毫秒够不够说不准：等到真的发生，不固定睡
const lines = (dir) => fs.readdirSync(dir).filter((n) => n.endsWith('.jsonl')).sort().flatMap((n) => fs.readFileSync(path.join(dir, n), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)));

test('#282 活动：在线的人分成互斥的四类（暂离 > 静坐 > 走动 > 站着），宽限期里的另外数，动作另外数、过期的不算', () => {
  const at = (x, z, o = {}) => ({ online: true, away: false, sitting: false, x, z, dx: x, dz: z, mt: 0, act: null, ...o });
  const people = [
    at(0, 0), // 站着
    at(0, 0, { dx: 10, dz: 0, mt: 900 }), // 走动（还没到）
    at(0, 0, { dx: 1, dz: 0, mt: 0 }), // 早就走到了：站着
    at(0, 0, { sitting: true, act: { a: 'worship', t0: 990 } }), // 静坐 + 礼拜进行中
    at(0, 0, { away: true, sitting: true }), // 暂离（优先于静坐）
    at(0, 0, { act: { a: 'bow', t0: 0 } }), // 鞠躬早就结束了：不算
    at(0, 0, { online: false }), // 宽限期
  ];
  const room = { people: new Map(people.map((p, i) => [i, p])), actions: { worship: { dur: 100 }, bow: { dur: 100 } } };
  assert.deepEqual(activity(room, 1000), { online: 6, visitors: 6, test: 0, maint: 0, npc: 0, grace: 1, away: 1, sitting: 1, moving: 1, standing: 3, acting: { worship: 1 } });
});

test('#282 一分钟的合计：次数、字节、时间加起来；p99 不平均，留每个窗口的；人数是取样那一刻的（平均、最少、最多）', () => {
  const w = (cpu, p99, inS, counts, near) => ({ windowSec: 10, cpuPct: cpu, loopMs: { p50: 1, p99, max: p99 + 5 }, msgsInPerSec: inS, msgsOutPerSec: 10, framesOutPerSec: 2, bytesOutPerSec: 100, slowKicked: 0,
    host: { busyPct: 20, stealPct: cpu / 10 }, near: { skippedPct: 50 }, timings: { near: { n: near, p50: 1, p99: near, max: near * 2, totalMs: near * 3 } }, kinds: { move: { perSec: 1.5, bytesPerSec: 30 } }, counts });
  const a = aggregate([
    { w: w(10, 4, 2, { 'join.new': 3 }, 5), start: 0, end: 10_000, at: { online: 4, moving: 1, acting: { bow: 2 }, memMB: { rss: 100 } } },
    { w: w(30, 40, 4, { 'join.new': 1, 'do.bow': 2 }, 7), start: 10_000, end: 20_000, at: { online: 6, moving: 3, acting: {}, memMB: { rss: 120 }, regions: { hall: 2 } } },
  ]);
  assert.equal(a.windows, 2); assert.equal(a.sec, 20);
  assert.equal(a.cpuPct, 20); assert.equal(a.cpuPctMax, 30);
  assert.deepEqual(a.loopP99s, [4, 40], 'p99 不平均'); assert.equal(a.loopMax, 45);
  assert.equal(a.msgsIn, 60); assert.equal(a.frames, 40); assert.equal(a.bytesOut, 2000);
  assert.deepEqual(a.counts, { 'join.new': 4, 'do.bow': 2 });
  assert.deepEqual(a.timings.near, { n: 12, totalMs: 36, max: 14, p99Max: 7 });
  assert.deepEqual(a.kinds.move, { n: 30, bytes: 600 });
  assert.deepEqual(a.at.online, { mean: 5, min: 4, max: 6 });
  assert.deepEqual(a.at.acting, { bow: 1 }, '动作：每次取样平均几个人');
  assert.deepEqual(a.at.regions, { hall: 2 }); assert.equal(a.rssMaxMB, 120);
  assert.deepEqual(a.host, { busyPct: 20, stealPct: 2, stealPctMax: 3 });
});

test('#326 候补的计数和在寺的人页面在背景多久：awaySec = 每个窗口那一刻暂离的人数 × 窗口长度；候补人数、轮到的人数照取样', () => {
  const w = (counts) => ({ windowSec: 10, cpuPct: 0, loopMs: { p50: 0, p99: 0, max: 0 }, msgsInPerSec: 0, msgsOutPerSec: 0, framesOutPerSec: 0, bytesOutPerSec: 0, slowKicked: 0, host: null, near: { skippedPct: 0 }, timings: {}, kinds: {}, counts });
  const a = aggregate([
    { w: w({ 'wl.offer': 2, 'wl.take': 1 }), at: { online: 5, away: 2, waitlist: 7, offered: 2 } },
    { w: w({ 'wl.offer': 1, 'wl.timeout': 1 }), at: { online: 5, away: 3, waitlist: 5, offered: 1 } },
  ]);
  assert.equal(a.at.awaySec, 50);
  assert.deepEqual(a.at.waitlist, { mean: 6, min: 5, max: 7 }); assert.deepEqual(a.at.offered, { mean: 1.5, min: 1, max: 2 });
  assert.deepEqual(a.counts, { 'wl.offer': 3, 'wl.take': 1, 'wl.timeout': 1 });
});

test('#282 轮转：超过 30 天的删；合起来超过上限从最旧的删，今天的不删', () => {
  const f = (day, size) => ({ name: `opstats-${day}.jsonl`, size });
  const files = [f('2026-10-01', 10), f('2026-10-31', 10), f('2026-11-28', 50), f('2026-11-29', 60), { name: 'instance', size: 17 }];
  assert.deepEqual(prune(files, '2026-11-29', { keepDays: 30, maxBytes: 1000 }).del, ['opstats-2026-10-01.jsonl']);
  assert.deepEqual(prune(files, '2026-11-29', { keepDays: 30, maxBytes: 80 }).del.sort(), ['opstats-2026-10-01.jsonl', 'opstats-2026-10-31.jsonl', 'opstats-2026-11-28.jsonl']);
  assert.deepEqual(prune(files, '2026-11-29', { keepDays: 30, maxBytes: 10 }).del.includes('opstats-2026-11-29.jsonl'), false, '今天的不删');
});

const win = () => ({ windowSec: 1, cpuPct: 1, loopMs: { p50: 0, p99: 1, max: 1 }, msgsInPerSec: 0, msgsOutPerSec: 0, framesOutPerSec: 0, bytesOutPerSec: 0, slowKicked: 0, host: null, near: { skippedPct: 0 }, timings: {}, kinds: {}, counts: { 'join.new': 1 } });

test('#282 写档：满一个周期写一行、按天一个文件；关机写不满的（partial）；重启后同一个匿名 id、读得到旧的', async () => {
  const dir = tmp(); let t = Date.parse('2026-11-29T23:59:58Z');
  const s = createOpStats({ dir, ms: 2000, source: 'loadtest', now: () => t, sample: () => ({ online: 1 }), meta: () => ({ sha: 'x' }) });
  s.window(win(), t - 1000, t); t += 1000; s.window(win(), t - 1000, t); // 两个窗口 = 2 秒：写一行（23:59:59）
  await s.flushed();
  t += 1000; s.window(win(), t - 1000, t); // 第二天，还不满：关机时写 partial
  s.stopSync();
  assert.deepEqual(fs.readdirSync(dir).filter((n) => n.endsWith('.jsonl')).sort(), ['opstats-2026-11-29.jsonl', 'opstats-2026-11-30.jsonl']);
  const [a, b] = lines(dir);
  assert.equal(a.source, 'loadtest'); assert.equal(a.v, 1); assert.equal(a.sha, 'x'); assert.equal(a.windows, 2); assert.equal(a.partial, undefined);
  assert.equal(a.counts['join.new'], 2); assert.match(a.inst, /^[0-9a-f]{16}$/);
  assert.equal(b.partial, true); assert.equal(b.windows, 1);
  assert.equal(s.status(1000).records, 2); assert.equal(s.status(1000).files, 2, '新的一天的档案也算进去');
  const s2 = createOpStats({ dir, ms: 1000, source: 'live', now: () => t });
  t += 1000; s2.window(win(), t - 1000, t); await s2.flushed();
  assert.equal(lines(dir).at(-1).inst, a.inst, '同一个文件夹：同一个匿名 id');
  assert.equal(lines(dir).length, 3);
});

test('#282 写不进去不影响服务：记下失败数、不丢出例外；写得慢时最多留 120 行；超过总上限不写、如实标 full', async () => {
  const dir = tmp(); let t = 1e12;
  const bad = createOpStats({ dir, ms: 1, source: 'live', now: () => t, fsp: { appendFile: () => Promise.reject(new Error('disk')) } });
  for (let i = 0; i < 3; i++) { t += 1000; bad.window(win(), t - 1000, t); }
  await bad.flushed();
  assert.equal(bad.status().failures, 3); assert.equal(bad.status().lastError, 'disk'); assert.equal(bad.status().records, 0);

  let release; const slow = createOpStats({ dir: tmp(), ms: 1, source: 'live', now: () => t, fsp: { appendFile: () => new Promise((r) => { release = r; }) } });
  for (let i = 0; i < 200; i++) { t += 1000; slow.window(win(), t - 1000, t); }
  assert.equal(slow.status().dropped, 200 - 1 - 120, '一行在写、120 行排着，其余丢最旧的');
  release();

  // 放不下新的一行：从最旧的档案删起（#284 Codex：昨天 9,900 字节、上限 10,000，今天的第一行不能因此丢掉）
  const ev = tmp(); fs.writeFileSync(path.join(ev, 'opstats-2026-11-27.jsonl'), 'x'.repeat(4900)); fs.writeFileSync(path.join(ev, 'opstats-2026-11-28.jsonl'), 'x'.repeat(5000));
  let te = Date.parse('2026-11-29T01:00:00Z');
  const evs = createOpStats({ dir: ev, ms: 1, source: 'live', now: () => te, maxBytes: 10_000 });
  te += 1000; evs.window(win(), te - 1000, te); await evs.flushed();
  assert.equal(evs.status().records, 1); assert.equal(evs.status().dropped, 0);
  assert.deepEqual(fs.readdirSync(ev).filter((n) => n.endsWith('.jsonl')).sort(), ['opstats-2026-11-28.jsonl', 'opstats-2026-11-29.jsonl'], '只删最旧的那一个');

  const small = createOpStats({ dir: tmp(), ms: 1, source: 'live', now: () => t, maxBytes: 10 });
  t += 1000; small.window(win(), t - 1000, t); await small.flushed();
  assert.equal(small.status().full, true); assert.equal(small.status().records, 0); assert.equal(small.status().dropped, 1);

  const off = createOpStats({ dir: tmp(), ms: 0, source: 'live', now: () => t });
  t += 1000; off.window(win(), t - 1000, t); assert.equal(off.status().on, false); assert.equal(off.status().windows, 0);
});

test('#282 提交 SHA：部署包里 version.txt 换好的就用它，工作目录照 .git 读', () => {
  const d = tmp(); fs.mkdirSync(path.join(d, 'server'));
  fs.writeFileSync(path.join(d, 'server/version.txt'), 'a'.repeat(40) + '\n');
  assert.equal(releaseSha(d), 'a'.repeat(40));
  fs.writeFileSync(path.join(d, 'server/version.txt'), '$Format:%H$\n');
  assert.equal(releaseSha(d), null);
  fs.mkdirSync(path.join(d, '.git/refs/heads'), { recursive: true });
  fs.writeFileSync(path.join(d, '.git/HEAD'), 'ref: refs/heads/main\n'); fs.writeFileSync(path.join(d, '.git/refs/heads/main'), 'b'.repeat(40) + '\n');
  assert.equal(releaseSha(d), 'b'.repeat(40));
  assert.equal(dayOf(Date.parse('2026-11-29T23:59:59Z')), '2026-11-29');
});

test('#282 服务器：每个周期写一行，事件次数和此刻的人数对得上，没有 IP、token、人物 id；/health 报得出记了几行', async () => {
  const dataDir = tmp(), statDir = tmp();
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dataDir, METRICS_MS: '100', OPSTATS_MS: '300', OPSTATS_DIR: statDir, MAX_PER_IP: '1' });
  await new Promise((r) => app.server.once('listening', r));
  const port = app.server.address().port, token = 'opstatsTokenABCDEFGHIJKL';
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { 'X-Forwarded-For': '10.9.8.7' } });
  await new Promise((r) => ws.on('open', r));
  ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token }));
  await until('进寺', () => app.room.people.size === 1);
  ws.send(JSON.stringify({ t: 'do', a: 'gassho' }));
  ws.send(JSON.stringify({ t: 'do', a: 'gassho' })); // 冷却中：被拒
  ws.send(JSON.stringify({ t: 'do', a: 'nonsense' }));
  const ws2 = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { 'X-Forwarded-For': '10.9.8.7' } }); ws2.on('error', () => {}); // 同一个 IP 第二个：bye:busy
  const parts = ['reindex', 'apply', 'diffs', 'w.replay', 'w.update', 'w.near'], written = () => { try { return lines(statDir); } catch { return []; } }; // 正写到一半的一行读不完整：下一次再看
  await until('每一样都记进档案', () => { const all = written(), has = (k) => all.some((l) => l.counts[k]); return has('bye.busy') && has('no.gassho.cooldown') && all.some((l) => l.at.online?.max === 1) && parts.every((k) => all.some((l) => l.timings[k])); });
  const h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
  assert.ok(h.opstats.records >= 1, '记了几行'); assert.equal(h.opstats.failures, 0); assert.equal(h.opstats.source, 'live');
  ws.close(); await app.stop();
  const all = lines(statDir), text = fs.readFileSync(path.join(statDir, fs.readdirSync(statDir).find((n) => n.endsWith('.jsonl'))), 'utf8');
  const sum = (k) => all.reduce((s, l) => s + (l.counts[k] || 0), 0);
  assert.equal(sum('join.new'), 1); assert.equal(sum('do.gassho'), 1); assert.equal(sum('no.gassho.cooldown'), 1);
  assert.equal(sum('bye.busy'), 1, '拒绝都经过 bye 计数（#284 Codex）'); assert.equal(sum('bye.restart'), 1, '关机请大家离开的也记在最后一行');
  assert.equal(Object.keys(Object.assign({}, ...all.map((l) => l.counts))).some((k) => k.includes('nonsense')), false, '乱送的动作名不会变成键');
  assert.ok(all.some((l) => l.at.online?.max === 1), '取样那一刻有一个人在线');
  // 关机那一刻最后一行可能刚好写满，就不是 partial（#655 的 CI 撞上过）；一定会写 partial 的情况在上面「写档」那个测试里，时间是给定的
  for (const l of all) assert.equal(!!l.partial, l.end - l.start < 299, `不满一个周期的才标 partial：${l.end - l.start} ms`);
  const keys = new Set(all.flatMap((l) => Object.keys(l.timings)));
  for (const k of parts) assert.ok(keys.has(k), `分项计时 ${k}（#282 第二步）`);
  for (const l of all) { assert.equal(l.source, 'live'); assert.ok(l.end > l.start); assert.equal(l.machine.cpus, os.cpus().length); assert.match(l.cfgRev, /^[0-9a-f]{12}$/); }
  for (const s of [token, '10.9.8.7', ...app.room.people.keys()]) assert.equal(text.includes(s), false, `档案里没有 ${s}`);
});

test('#282 每日短汇总：真的和压测分开、坏行跳过并数出来、比例照取样加权', async () => {
  const { summarize, read } = await import('../scripts/opstats-summary.js');
  const dir = tmp(), end = Date.parse('2026-11-29T12:00:00Z');
  const rec = (source, online, moving, extra = {}) => ({ v: 1, source, start: end - 60_000, end, sec: 60, epoch: 1, sha: 'abcdef0123', cpuPct: 10, cpuPctMax: 20, loopP99s: [3, 9], host: { stealPctMax: 4 }, counts: { 'join.new': 2 }, at: { samples: 6, online: { mean: online, min: online, max: online }, moving: { mean: moving } }, ...extra });
  fs.writeFileSync(path.join(dir, 'opstats-2026-11-29.jsonl'), [rec('live', 10, 5), rec('live', 30, 5, { epoch: 2 }), rec('loadtest', 1000, 900)].map((r) => JSON.stringify(r)).join('\n') + '\n{"v":1,"sou\n');
  const { recs, bad } = read(dir);
  assert.equal(bad, 1); assert.equal(recs.length, 3);
  const [live, lt] = summarize(recs);
  assert.equal(live.source, 'live'); assert.equal(live.records, 2); assert.equal(live.onlineMax, 30); assert.equal(live.onlineMean, 20);
  assert.equal(live.movingPct, 25, '10 / 40'); assert.equal(live.restarts, 1); assert.equal(live.loopP99MaxMs, 9); assert.deepEqual(live.counts, { 'join.new': 4 });
  assert.equal(lt.source, 'loadtest'); assert.equal(lt.onlineMax, 1000);
  // 人数分段（#282 第三步）：10 人和 30 人在同一段（10–99），1,000 人另一段；每人下行 = 字节 ÷（人 × 秒）
  assert.deepEqual(live.bands.map((b) => [b.band, b.minutes, b.onlineMean]), [['10–99', 2, 20]]);
  assert.equal(lt.bands[0].band, '1000–1999'); assert.equal(lt.bands[0].movingPct, 90);
});

test('#282 人数分段：分界、每人下行照人 × 秒算、空寺那段的每人数字是 null', async () => {
  const { summarize, bandOf } = await import('../scripts/opstats-summary.js');
  assert.deepEqual([0, 0.4, 1, 9.9, 10, 499, 500, 9999].map(bandOf), [0, 0, 1, 1, 10, 100, 500, 5000]);
  const end = Date.parse('2026-11-29T12:00:00Z');
  const rec = (online, bytesOut, cpuPct, sec = 60) => ({ v: 1, source: 'live', end, sec, epoch: 1, cpuPct, bytesOut, msgsIn: online * 60, at: { samples: 6, online: { mean: online, max: online }, sitting: { mean: online / 2 } } });
  const [d] = summarize([rec(0, 6000, 1), rec(200, 200 * 60 * 2048, 30), rec(300, 300 * 60 * 1024, 50), rec(0, 100, 1, 10)]);
  assert.deepEqual(d.bands.map((b) => b.band), ['0', '100–499']);
  assert.equal(d.bands[0].downKBps, null, '空寺：没有人可以平均');
  assert.equal(d.bands[0].records, 2); assert.equal(d.bands[0].minutes, 1.2, '关机时只有 10 秒的那一行不算成一分钟（#292 Codex）');
  // opstats.ms 改成 120 秒：一行就是两分钟；CPU 照秒数加权（120 秒 60% + 60 秒 30% → 50%）
  const [v] = summarize([rec(200, 0, 60, 120), rec(300, 0, 30, 60)]);
  assert.equal(v.bands[0].records, 2); assert.equal(v.bands[0].minutes, 3, '120 秒的一行算成 2 分钟'); assert.equal(v.bands[0].cpuMeanPct, 50);
  const b = d.bands[1];
  assert.equal(b.minutes, 2); assert.equal(b.cpuMeanPct, 40); assert.equal(b.onlineMean, 250);
  assert.equal(b.downKBps, 1.4, '(200×2 + 300×1) KB·人 ÷ 500 人'); assert.equal(b.upMsgPerSec, 1); assert.equal(b.sittingPct, 50);
});
