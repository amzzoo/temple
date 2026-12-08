// scripts/kit/export.mjs：通用的省额度、叫醒、监看档都在导出清单里，复制过去目录结构不变（#444、#446）。
import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FILES, SKIP, ROOT, exportTo } from '../scripts/kit/export.mjs';

function walk(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(e => {
    const rel = path.posix.join(dir, e.name);
    if (SKIP.some(s => rel === s || rel.startsWith(s + '/'))) return [];
    if (e.isDirectory()) return e.name === 'types' ? [] : walk(rel);
    return [rel];
  });
}

test('清单里的档都存在', () => {
  for (const f of FILES) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
});

test('scripts/wake/、scripts/sched/、scripts/quota/ 下的档都在清单里（新加的档别忘了导出）', () => {
  const missing = [...walk('scripts/wake'), ...walk('scripts/sched'), ...walk('scripts/quota')].filter(f => !FILES.includes(f));
  assert.deepStrictEqual(missing, []);
});

test('复制到别的文件夹，内容一样、目录结构不变', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-'));
  try {
    assert.strictEqual(exportTo(d), FILES.length);
    for (const f of FILES) assert.ok(fs.readFileSync(path.join(d, f)).equals(fs.readFileSync(path.join(ROOT, f))), f);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
