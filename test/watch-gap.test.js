// 监看查得到的不能漏（scripts/watch-github.ps1）：真的跑脚本，gh 换成假的（读 gh.json 里的留言，照 since 和页数回）。
// -ExitOnFind 退出到重开的空档、请求没有回，都要从上次查通的那一刻补查。只在 Windows 上跑（要 powershell）。
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'watch-github.ps1');
const skip = process.platform !== 'win32' && '只在 Windows 上跑（要 powershell）';
const dirs = [];
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
const iso = (minAgo) => new Date(Date.now() - minAgo * 60_000).toISOString().slice(0, 19) + 'Z';
const FAKE = `
import fs from 'node:fs';
const dir = new URL('.', import.meta.url), a = process.argv.slice(2), d = JSON.parse(fs.readFileSync(new URL('gh.json', dir), 'utf8'));
if (a[1] === 'graphql') {
  const e = { nodes: [] };
  console.log(JSON.stringify({ data: { repository: { pullRequests: e, openPrs: e, milestones: e, fresh: e, decided: e } } }));
} else {
  const u = new URL('http://x/' + a[1]), k = u.pathname.slice(1), since = u.searchParams.get('since'), page = +u.searchParams.get('page');
  fs.appendFileSync(new URL('calls.txt', dir), k + ' ' + since + ' ' + page + '\\n');
  if (d.hang === k) setTimeout(() => {}, 300_000);
  else console.log(JSON.stringify((d.comments[k] || []).filter((c) => c.updated_at >= since).slice((page - 1) * 100, page * 100)));
}
`;
function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'js-watch-gap-')); dirs.push(dir);
  fs.writeFileSync(path.join(dir, 'gh.mjs'), FAKE);
  const f = (n) => path.join(dir, n), read = (n) => (fs.existsSync(f(n)) ? fs.readFileSync(f(n), 'utf8') : '');
  let state = { comments: {} };
  const gh = (x) => { state = { ...state, ...x }; fs.writeFileSync(f('gh.json'), JSON.stringify(state)); };
  gh({});
  const run = (mode, timeoutSec = 60) => spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, mode, '-Gh', f('gh.mjs'), '-StateDir', dir, '-TimeoutSec', String(timeoutSec)], { encoding: 'utf8', windowsHide: true, timeout: 120_000 });
  const lastOk = (at) => { const s = JSON.parse(read('seen.json')); s.since = at; for (const k of Object.keys(s.repos)) s.repos[k] = at; fs.writeFileSync(f('seen.json'), JSON.stringify(s)); };
  return { gh, run, read, lastOk, clear: (n) => fs.rmSync(f(n), { force: true }) };
}
const say = (id, minAgo, body = `【ChatGPT → 窗口1 前端】第 ${id} 条`) => ({ id, body, updated_at: iso(minAgo), created_at: iso(minAgo), html_url: `https://x/c${id}`, issue_url: 'https://x/issues/5', pull_request_url: 'https://x/pulls/5', user: { login: 'someone' } });
const T = 'repos/amzzoo/temple/issues/comments', F = 'repos/amzzoo/temple-front/pulls/comments';

test('监看：-ExitOnFind 发现新事退出，过了一小时才重开，空档里的留言（两个仓库、不止一页）都补报，报过的不重复', { skip }, () => {
  const w = setup();
  assert.equal(w.run('-Once').status, 0);
  w.gh({ comments: { [T]: [say(1, 0)] } });
  const r1 = w.run('-ExitOnFind');
  assert.equal(r1.status, 0, r1.stderr); assert.match(r1.stdout, /https:\/\/x\/c1\t/);
  // 当成上次查通是 60 分钟前；空档里 50 分钟前有 105 条不是给我们的、之后才是给我们的（在第二页），前端仓库一条行内评论
  const at = iso(60); w.lastOk(at); w.clear('calls.txt');
  const noise = Array.from({ length: 105 }, (_, i) => say(1000 + i, 50, '【ChatGPT → 窗口 3】别人的'));
  w.gh({ comments: { [T]: [say(1, 59), ...noise, say(2, 40)], [F]: [say(3, 30)] } });
  const r2 = w.run('-ExitOnFind');
  assert.equal(r2.status, 0, r2.stderr);
  assert.deepEqual([...r2.stdout.matchAll(/https:\/\/x\/c(\d+)/g)].map((m) => +m[1]).sort(), [2, 3]);
  const from = new Date(Date.parse(at) - 120_000).toISOString().slice(0, 19) + 'Z';
  const calls = w.read('calls.txt').trim().split('\n').map((l) => l.split(' '));
  assert.ok(calls.every((c) => c[1] === from), `都从上次查通那一刻（往前 2 分钟）查起：${calls}`);
  assert.ok(calls.some((c) => c[0] === T && c[2] === '2'), '第二页也查了');
  assert.deepEqual([...w.read('pending.txt').matchAll(/https:\/\/x\/c(\d+)/g)].map((m) => +m[1]), [1, 2, 3]);
});

test('监看：有一个请求没有回，这一轮不算：不报、since 不往前推；下一轮全部补到', { skip }, () => {
  const w = setup();
  assert.equal(w.run('-Once').status, 0);
  w.lastOk(iso(30));
  const before = w.read('seen.json');
  w.gh({ comments: { [T]: [say(1, 20)], [F]: [say(2, 10)] }, hang: F });
  assert.equal(w.run('-Once', 3).status, 1);
  assert.equal(w.read('seen.json'), before); assert.equal(w.read('pending.txt'), '');
  assert.match(w.read('watch.log'), /超过 3 秒没有回/);
  w.gh({ hang: null });
  const r = w.run('-Once');
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual([...r.stdout.matchAll(/https:\/\/x\/c(\d+)/g)].map((m) => +m[1]), [1, 2]);
});
