// #457 CLAUDE.md 分文档以后要一直守的两件事：
// 1. 安全、权限、PROTOCOL 加 1 这些硬规则 CLAUDE.md 一定有一份；分文档里的那一份也要一字不差（只改一边就失败，两边一起改；改到 CLAUDE.md 照路径规则是二级）。
// 2. CLAUDE.md 只写按需阅读的索引，不用 @ 自动导入。
// 搬家那一次的逐行核对（原文一行没丢）是一次性的：scripts/check-457-split.mjs，不放在这里，免得以后照规定改原则、补协议都被挡住。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const DOCS = ['CLAUDE.md', 'docs/CODEMAP.md', 'docs/PROTOCOL.md', 'docs/ADD-ACTION.md', 'docs/OPERATIONS.md', 'docs/TODO.md'];

// 硬规则 → 它在哪份分文档里也有一份（null = 只在 CLAUDE.md）
const RULES = [
  ['改了消息格式就把 `PROTOCOL` 加 1', 'docs/PROTOCOL.md'],
  ['**浏览器也用到的规则改了（例如地图 `WORLD`、动作表）也要加 1**', 'docs/PROTOCOL.md'],
  ['这把钥匙只能执行 `/usr/local/bin/jingshan-deploy`', 'docs/OPERATIONS.md'],
  ['只监听 127.0.0.1，由 Nginx 对外', 'docs/OPERATIONS.md'],
  ['维护者自己用 `ubuntu` 账号和自己的密钥登录。', 'docs/OPERATIONS.md'],
  ['底层不先挡掉正常访客，同时在寺的人数由后台 `seats` 决定', 'docs/OPERATIONS.md'],
  ['后台设定页（只监听 127.0.0.1:3001，Nginx 不转发）', 'docs/CODEMAP.md'],
  ['只连本机或内网、只对压测模式的服务器跑；压测由窗口 2 执行', 'docs/CODEMAP.md'],
  ['备份不放在同一个云账号里、要加密（存哪里、钥匙由维护者定）', 'docs/TODO.md'],
  ['设了 ALLOWED_ORIGINS 就拒绝启动', null],
  ['维护者希望免费传播、投诉时可下架，不逐集重复请示', null],
];

test('安全、权限和 PROTOCOL 加 1 的硬规则 CLAUDE.md 有一份，分文档里那一份一字不差', () => {
  const now = read('CLAUDE.md');
  for (const [s, doc] of RULES) {
    assert.ok(now.includes(s), `CLAUDE.md 少了：${s}`);
    if (doc) assert.ok(read(doc).includes(s), `${doc} 那一份和 CLAUDE.md 不一样了（两边一起改）：${s}`);
  }
});

test('CLAUDE.md 只写按需阅读的索引，不用 @ 自动导入分文档；索引里的文件都在', () => {
  const now = read('CLAUDE.md');
  assert.ok(!/^\s*@\S+/m.test(now), '不要用 @path 自动导入');
  for (const f of DOCS.slice(1)) {
    assert.ok(now.includes('`' + f + '`'), `CLAUDE.md 的索引没有 ${f}`);
    assert.ok(read(f).includes('什么时候读'), `${f} 开头要写什么时候读`);
  }
});
