import './_static-cache.js'; // 起服务器的共用压好的静态档
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url'; // 不用 .pathname：Windows 上是 /C:/…，spawn 找不到目录（ENOENT），测试失败又没关掉服务器，整个 npm test 卡住
import { start } from '../server/main.js';

const run = (argv) => new Promise((res) => {
  const p = spawn(process.execPath, ['scripts/watchload.js', ...argv], { cwd: fileURLToPath(new URL('..', import.meta.url)) });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  p.on('exit', (code) => res({ code, out }));
});
const boot = async (env) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'js-wl-'));
  const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir, WATCH_HTTP_MS: '300', ...env });
  await new Promise((r) => s.server.once('listening', r));
  return { s, url: `http://127.0.0.1:${s.server.address().port}`, done: async () => { await s.stop(); fs.rmSync(dir, { recursive: true, force: true }); } };
};

test('普通观礼的压测程序（#200）：对压测模式的服务器跑，印每个窗口和 RESULT；拿画面、拿租约、续约都有', async () => {
  const b = await boot({ LOADTEST: '1', LOADTEST_SEATS: '10' });
  try {
    const { code, out } = await run(['--url', b.url, '--n', '20', '--minutes', '0.06', '--report', '1', '--lease', '1', '--sockets', '10', '--age-sample', '1']);
    assert.equal(code, 0, out);
    assert.match(out, /画面 \d+\/s/);
    const r = JSON.parse(out.split('\n').find((l) => l.startsWith('RESULT ')).slice(7));
    assert.ok(r.watch['200'] > 0, out); assert.equal(r.errors, 0);
    assert.ok(r.lease['200'] >= 20, '每个人都拿到租约');
    assert.ok(r.ageP50 !== null && r.ageP50 < 2000, '快照年龄有量到');
  } finally { await b.done(); }
});

test('普通观礼的压测程序：跑的时间不到一个窗口，RESULT 的百分位照样有（最后一个窗口也算进去）', async () => {
  const b = await boot({ LOADTEST: '1', LOADTEST_SEATS: '10' });
  try {
    const { code, out } = await run(['--url', b.url, '--n', '5', '--minutes', '0.02', '--report', '10', '--lease', '0', '--age-sample', '1']);
    assert.equal(code, 0, out);
    const r = JSON.parse(out.split('\n').find((l) => l.startsWith('RESULT ')).slice(7));
    assert.ok(r.watch['200'] > 0, out);
    assert.ok(r.msP50 !== null && r.ageP50 !== null, out);
  } finally { await b.done(); }
});

test('普通观礼的压测程序：不是压测模式的服务器、公网地址都不跑', async () => {
  const b = await boot({});
  try {
    const { code, out } = await run(['--url', b.url, '--n', '2', '--minutes', '0.02']);
    assert.equal(code, 2); assert.match(out, /不是压测模式/);
  } finally { await b.done(); }
  const pub = await run(['--url', 'http://8.8.8.8', '--n', '1', '--minutes', '0.01']);
  assert.equal(pub.code, 2); assert.match(pub.out, /不连公网/);
});
