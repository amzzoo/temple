// #444 实验的 hook（scripts/wake/）：待办怎么算、额度恢复时间、Stop 拦截、新旧 idle-rewake 去重
import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync, spawn } from 'node:child_process';

const W = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'wake');
const load = () => import(pathToFileURL(path.join(W, 'todo.mjs')).href);

test('待办：空行、# 注解、"等：" 开头的不算', async () => {
  const { actionable } = await load();
  assert.deepStrictEqual(actionable('a\n\n  # 卡住：x\n等：CI #12\n等:作者改\nb\r\n'), ['a', 'b']);
  assert.deepStrictEqual(actionable(''), []);
  assert.deepStrictEqual(actionable('等待 CI 不是"等："开头，算'), ['等待 CI 不是"等："开头，算']);
});

test('额度恢复时间：照提示里的时区找下一个那一刻；读不到回 null', async () => {
  const { resetAt } = await load();
  const now = Date.parse('2026-12-01T12:33:46Z'); // 新加坡 20:33
  assert.strictEqual(new Date(resetAt("You've hit your 5-hour limit · resets 10:40pm (Asia/Singapore)", now)).toISOString(), '2026-12-01T14:40:00.000Z');
  assert.strictEqual(new Date(resetAt('resets 2am (Asia/Singapore)', now)).toISOString(), '2026-12-01T18:00:00.000Z');
  assert.strictEqual(new Date(resetAt('resets 12:05am (UTC)', now)).toISOString(), '2026-12-02T00:05:00.000Z');
  assert.strictEqual(resetAt('server error', now), null);
  assert.strictEqual(resetAt('resets 10pm (Not/AZone)', now), null);
});

function tmpTodo(text) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wake-'));
  const f = path.join(d, 'todo.txt');
  fs.writeFileSync(f, text);
  return { d, f };
}
const guard = (f, input = {}) => spawnSync(process.execPath, [path.join(W, 'stop-guard.mjs'), f], { input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, GUARD_MAX: '2' } });

test('Stop 拦截：有能做的待办就 block；只有在等的就放行；同一份拦满就放行', () => {
  const { d, f } = tmpTodo('等：CI\n');
  assert.strictEqual(guard(f).stdout, '');
  fs.writeFileSync(f, '做 A\n等：CI\n');
  const r = JSON.parse(guard(f).stdout);
  assert.strictEqual(r.decision, 'block');
  assert.match(r.reason, /1 件/);
  assert.match(r.reason, /等：/);
  assert.strictEqual(JSON.parse(guard(f).stdout).decision, 'block');
  assert.strictEqual(guard(f).stdout, ''); // 第 3 次：同一份已拦 2 次，放行
  assert.match(fs.readFileSync(path.join(d, 'guard.log'), 'utf8'), /allow stop/);
  fs.writeFileSync(f, '做 B\n'); // 待办变了，重新算
  assert.strictEqual(JSON.parse(guard(f).stdout).decision, 'block');
});

test('idle-rewake：新挂上的一个接手，旧的自己退出；没有待办不叫', async () => {
  const { d, f } = tmpTodo('');
  const run = () => {
    const p = spawn(process.execPath, [path.join(W, 'idle-rewake.mjs'), f], { env: { ...process.env, IDLE_MS: '1000' } });
    p.stdin.end(JSON.stringify({ hook_event_name: 'Stop' }));
    return new Promise((res) => p.on('exit', (code) => res(code)));
  };
  const first = run();
  await new Promise((r) => setTimeout(r, 300));
  const second = run();
  assert.strictEqual(await first, 0); // 被接手
  fs.writeFileSync(f, '做 A\n');
  assert.strictEqual(await second, 2); // 有待办、闲满 1 秒：叫醒
  const logText = fs.readFileSync(path.join(d, 'rewake.log'), 'utf8');
  assert.match(logText, /superseded/);
  assert.match(logText, /rewake .*1 件/);
});
