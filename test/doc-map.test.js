// 文档地图（#722）：docs/ 下每份文档都列在 docs/README.md 里，里面的连结都打得开
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DOCS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../docs');
const map = fs.readFileSync(path.join(DOCS, 'README.md'), 'utf8');
const links = [...map.matchAll(/\]\(([^)#]+)\)/g)].map((m) => m[1]);

test('docs/ 下每份文档都在文档地图里，连结都打得开', () => {
  for (const f of fs.readdirSync(DOCS)) if (f.endsWith('.md') && f !== 'README.md') assert.ok(links.includes(f), `docs/README.md 少了 ${f}`);
  for (const l of links) assert.ok(fs.existsSync(path.join(DOCS, l)), `打不开：${l}`);
});
