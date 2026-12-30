// 安全边界（#317，#144）：public/ 来自公开仓库，服务器进程（读得到存档里所有人的 token）不执行它。
// server/ 和 shared/ 都不准 import / require / 开 Worker 指到 public/；照片贴图的路由照档名列，和画面用的表一致。
import './_static-cache.js'; // 起服务器的共用压好的静态档
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { start } from '../server/main.js';
import { PHOTO_MAPS, photoFile } from '../public/scene3d/photo-textures.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = (dir) => fs.readdirSync(path.join(ROOT, dir), { recursive: true }).map(String).filter((f) => /\.(m|c)?js$/.test(f)).map((f) => path.join(dir, f));

// 抓所有会载入程序的写法：静态 import / export from、动态 import()、require()、new Worker(...)、new URL(...) 指到 public
const LOADS = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bnew\s+Worker\s*\(\s*(?:new\s+URL\s*\(\s*)?|\bimport\s+)(['"`])([^'"`]*)\1/g;
export function publicLoads(src) {
  const out = [];
  for (const m of src.matchAll(LOADS)) if (/(^|\/)public\//.test(m[2])) out.push(m[2]);
  return out;
}

test('边界检查本身抓得到各种写法', () => {
  assert.deepEqual(publicLoads(`import { A } from '../public/x.js';`), ['../public/x.js']);
  assert.deepEqual(publicLoads(`export * from "../public/x.js"`), ['../public/x.js']);
  assert.deepEqual(publicLoads(`const m = await import('../public/scene3d/y.js')`), ['../public/scene3d/y.js']);
  assert.deepEqual(publicLoads(`require('../public/z.cjs')`), ['../public/z.cjs']);
  assert.deepEqual(publicLoads(`new Worker(new URL('../public/w.js', import.meta.url))`), ['../public/w.js']);
  assert.deepEqual(publicLoads(`import '../public/side-effect.js'`), ['../public/side-effect.js']);
  assert.deepEqual(publicLoads(`import { x } from '../shared/rules.js'; fs.readFileSync('public/textures')`), []);
});

test('server/ 和 shared/ 不载入 public/ 的程序', () => {
  const bad = [];
  // scripts/build-static.mjs 在服务器上部署时执行（#329），一样只把 public/ 当资料读
  for (const f of [...files('server'), ...files('shared'), 'scripts/build-static.mjs']) {
    for (const p of publicLoads(fs.readFileSync(path.join(ROOT, f), 'utf8'))) bad.push(`${f} → ${p}`);
  }
  assert.deepEqual(bad, [], '服务器会执行公开仓库的程序');
});

test('照片贴图的路由和画面用的表一致（照档名列，不 import public/）', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'js-bound-'));
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir });
  await new Promise((r) => app.server.once('listening', r));
  try {
    const port = app.server.address().port;
    for (const [kind, maps] of Object.entries(PHOTO_MAPS)) for (const map of maps) {
      const r = await fetch(`http://127.0.0.1:${port}/${photoFile(kind, map)}`);
      assert.equal(r.status, 200, photoFile(kind, map));
      assert.equal(r.headers.get('content-type'), 'image/webp');
    }
    assert.equal((await fetch(`http://127.0.0.1:${port}/textures/README.md`)).status, 404); // 只给 .webp
  } finally {
    await app.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
