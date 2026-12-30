// 测试共用压好的静态档（test/_static-cache.js、server/static-routes.js 的 press）：和现压的一样、内容变了不会拿旧的、线上不走这里；起服务器的测试都要用
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { staticFiles } from '../server/static-routes.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('起服务器的测试档都共用压好的静态档：漏了一个，每起一个服务器就多压 3 秒', () => {
  const missing = fs.readdirSync(import.meta.dirname).filter((f) => f.endsWith('.test.js')).filter((f) => {
    const s = fs.readFileSync(path.join(import.meta.dirname, f), 'utf8');
    return /\bstart\b[^;\n]*(?:from|import\()\s*'\.\.\/server\/main\.js'/.test(s) && !/^import '\.\/_static-cache\.js';/m.test(s);
  });
  assert.deepEqual(missing, [], "这些档最前面加一行 import './_static-cache.js';");
});

test('压好的照内容存：第二次拿的和现压的一字不差；改了内容就重压；没设 STATIC_GZ_CACHE（线上）什么都不存', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'js-gz-')), dir = path.join(root, 'cache'), was = process.env.STATIC_GZ_CACHE;
  try {
    for (const d of ['public', 'shared']) fs.cpSync(path.join(ROOT, d), path.join(root, d), { recursive: true, filter: (f) => !/\.(bin|glb|webp|jpg|png)$/.test(f) }); // 大的资料档不用
    const app = path.join(root, 'public/app.js'), gz = () => staticFiles(root).get('/app.js').gz, fresh = () => zlib.gzipSync(fs.readFileSync(app), { level: 9 });
    delete process.env.STATIC_GZ_CACHE;
    assert.deepEqual(gz(), fresh()); assert.ok(!fs.existsSync(dir), '没设就不存');
    process.env.STATIC_GZ_CACHE = dir;
    const first = gz(), n = fs.readdirSync(dir).length;
    assert.ok(n > 100, `存了 ${n} 个`); assert.deepEqual(first, fresh());
    assert.deepEqual(gz(), first); assert.equal(fs.readdirSync(dir).length, n, '第二次没有再压');
    fs.appendFileSync(app, '\n// 改一行');
    assert.deepEqual(gz(), fresh(), '内容变了，不拿旧的'); assert.equal(fs.readdirSync(dir).length, n + 1);
    assert.ok(fs.readdirSync(dir).every((f) => /^[0-9a-f]{64}\.gz$/.test(f)), '没有写到一半的');
  } finally {
    if (was === undefined) delete process.env.STATIC_GZ_CACHE; else process.env.STATIC_GZ_CACHE = was;
    fs.rmSync(root, { recursive: true, force: true });
  }
});
