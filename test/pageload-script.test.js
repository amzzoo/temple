// scripts/pageload.js（#322 第 2 项）：首访整个下载、重访带条件请求拿到 304、公网地址不连
import test from 'node:test';
import assert from 'node:assert/strict';
import http2 from 'node:http2';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../scripts/pageload.js', import.meta.url));
const run = (args) => new Promise((resolve) => execFile(process.execPath, [SCRIPT, ...args], { timeout: 20_000 }, (err, stdout, stderr) => resolve({ code: err ? err.code : 0, stdout, stderr })));
const result = (s) => JSON.parse(s.split('\n').find((l) => l.startsWith('RESULT ')).slice(7));

test('首访整个下载、重访拿到 304、公网不连', async (t) => {
  const body = { '/': 'x'.repeat(1000), '/a.js': 'y'.repeat(500) };
  const server = http2.createServer((req, res) => {
    const b = body[req.url];
    if (!b) { res.writeHead(404); return res.end(); }
    const etag = `"${req.url.length}"`;
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, { etag }); return res.end(); }
    res.writeHead(200, { etag }); res.end(b);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pageload-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const list = path.join(dir, 'paths.txt');
  fs.writeFileSync(list, '# 注释\n/\n/a.js\n\n');
  const base = `http://127.0.0.1:${server.address().port}`;

  const first = await run(['--base', base, '--paths', list, '--mode', 'first', '--rate', '10', '--seconds', '1']);
  assert.equal(first.code, 0, first.stderr);
  const f = result(first.stdout);
  assert.equal(f.ok, 10); assert.equal(f.failed + f.timeout + f.skipped, 0);
  assert.equal(f.bytesPerLoad, 1500); assert.deepEqual(f.status, { 200: 20 });

  const re = await run(['--base', base, '--paths', list, '--mode', 'revisit', '--rate', '10', '--seconds', '1']);
  assert.equal(re.code, 0, re.stderr);
  const r = result(re.stdout);
  assert.equal(r.ok, 10); assert.equal(r.bytesPerLoad, 0); assert.deepEqual(r.status, { 304: 20 });

  const pub = await run(['--base', 'https://8.8.8.8', '--paths', list]);
  assert.equal(pub.code, 2); assert.match(pub.stderr, /不连公网/);
});
