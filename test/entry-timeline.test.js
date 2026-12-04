// scripts/entry-timeline.mjs（#588）：入寺时间怎么从 Nginx access log 对出来；不印 IP
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLine, timeline, opsMinutes } from '../scripts/entry-timeline.mjs';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
const L = (ip, t, p, st, ua = UA) => `${ip} - - [04/Dec/2026:${t} +0000] "GET ${p} HTTP/1.1" ${st} 100 "-" "${ua}"`;
const LEC = '/r/0123456789abcdef/lectures.json';

test('parseLine 拿到时间、路径（去掉查询字串）、状态', () => {
  const e = parseLine(L('1.2.3.4', '13:50:12', '/ws?x=1', 101));
  assert.equal(e.sec, 13 * 3600 + 50 * 60 + 12);
  assert.equal(e.path, '/ws');
  assert.equal(e.status, 101);
  assert.equal(parseLine('垃圾'), null);
});

test('第二次 lectures.json = 入寺；没有第二次 = 没入寺；非 101 的 /ws 记在那次载入下面', () => {
  const lines = [
    L('1.2.3.4', '11:20:39', '/', 304), L('1.2.3.4', '11:20:41', '/cfg.json', 200), L('1.2.3.4', '11:20:42', LEC, 200), L('1.2.3.4', '11:20:46', LEC, 200),
    L('1.2.3.4', '11:22:05', '/ws', 502),
    L('1.2.3.4', '13:50:12', '/', 200), L('1.2.3.4', '13:50:13', '/cfg.json', 200), L('1.2.3.4', '13:50:14', LEC, 200),
    L('1.2.3.4', '13:52:07', '/', 304), L('1.2.3.4', '13:52:08', '/cfg.json', 200), L('1.2.3.4', '13:52:09', LEC, 200), L('1.2.3.4', '13:52:15', LEC, 200),
    L('1.2.3.4', '14:05:38', '/ws', 101),
    L('5.6.7.8', '12:00:00', '/cfg.json', 200), // 没开过 /ws：不列
    L('9.9.9.9', '12:00:00', '/ws', 101, 'Mozilla/5.0 HeadlessChrome/158'), // headless：默认不列
  ];
  const t = timeline(lines, { day: '04/Dec/2026', salt: 's' });
  assert.equal(t.length, 1);
  const [s] = t;
  assert.match(s.src, /^[0-9a-f]{4}$/);
  assert.equal(JSON.stringify(t).includes('1.2.3.4'), false, '不印 IP');
  assert.deepEqual(s.loads.map((l) => l.entry), [5, null, 7]);
  assert.deepEqual(s.loads[0].ws, ['502@11:22:05']);
  assert.equal(s.loads[1].cold, true);
  assert.equal(s.wsCloses, 1);
  assert.equal(timeline(lines, { day: '04/Dec/2026', all: true, salt: 's' }).length, 2, '--all 连 headless 也列');
  assert.equal(timeline(lines, { day: '04/Dec/2026', from: 13 * 3600, salt: 's' })[0].loads.length, 2, '--from 起算');
});

test('opsMinutes 只留有 join / leave / bye 的分钟，跳过压测和坏行', () => {
  const rows = opsMinutes([
    JSON.stringify({ source: 'live', start: 1000, end: 61000, counts: { 'join.new': 1, 'do.move': 3 }, cpuPctMax: 1, loopMax: 9 }),
    JSON.stringify({ source: 'live', start: 61000, end: 121000, counts: { 'do.move': 3 } }),
    JSON.stringify({ source: 'loadtest', start: 1000, end: 61000, counts: { 'join.new': 9 } }),
    '{坏',
  ]);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].counts, { 'join.new': 1 });
});
