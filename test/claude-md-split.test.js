// #457 CLAUDE.md 分文档：原文（基线 3726b05 的 CLAUDE.md，存在 fixtures 里）一行都不能丢。
// 每一行（去掉前后空白、跳过空行）都要原样出现在 CLAUDE.md 或某一份分文档里；搬走的每一节要整段原样在目标文件里；
// 始终要守的原则（开头到第一性原理）留在 CLAUDE.md、一字不改；安全、权限、PROTOCOL 加 1 的硬规则 CLAUDE.md 也要有一份。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const BEFORE = read('test/fixtures/claude-md-before-457.md');
const DOCS = ['CLAUDE.md', 'docs/CODEMAP.md', 'docs/PROTOCOL.md', 'docs/ADD-ACTION.md', 'docs/OPERATIONS.md', 'docs/TODO.md'];
// 换掉了的标题行（必须写明原因）。现在是空的：原来的标题都原样留在目标文件里。
const ALLOW = new Map();

// 原文按 "## " 标题切成几节（标题前的开头算一节，标题是 ''）
function sections(text) {
  const out = []; let cur = { head: '', lines: [] };
  for (const l of text.split('\n')) {
    if (l.startsWith('## ')) { out.push(cur); cur = { head: l, lines: [] }; }
    cur.lines.push(l);
  }
  out.push(cur);
  return out.map((s) => ({ head: s.head, body: s.lines.join('\n').replace(/\n+$/, '') }));
}

test('原文的每一行都在 CLAUDE.md 或分文档里（不丢一行）', () => {
  const have = new Set();
  for (const f of DOCS) for (const l of read(f).split('\n')) have.add(l.trim());
  const missing = [];
  for (const l of BEFORE.split('\n')) {
    const t = l.trim();
    if (t && !have.has(t) && !ALLOW.has(t)) missing.push(t.slice(0, 80));
  }
  assert.deepEqual(missing, []);
});

test('搬走的每一节整段原样在目标文件里', () => {
  const where = {
    '## 目录': 'docs/CODEMAP.md',
    '## 协议（版本号在 rules.js 的 PROTOCOL）': 'docs/PROTOCOL.md',
    '## 加一个新动作（例如"供花"）': 'docs/ADD-ACTION.md',
    '## 常用命令': 'CLAUDE.md',
    '## 部署': 'docs/OPERATIONS.md',
  };
  const secs = sections(BEFORE);
  for (const [head, f] of Object.entries(where)) {
    const s = secs.find((x) => x.head === head);
    assert.ok(s, `原文没有 ${head}`);
    assert.ok(read(f).includes(s.body), `${head} 没有整段原样在 ${f}`);
  }
  // 最后一节：待办清单 + 结尾三段（讲堂媒体、真人录播、#73 画面参数）
  const last = secs.find((x) => x.head === '## 还没做的事（按优先级）').body.split('\n\n');
  assert.ok(read('docs/TODO.md').includes(last.slice(0, 2).join('\n\n')), '还没做的事');
  const tail = { '讲堂媒体（#76）': 'docs/CODEMAP.md', '讲堂也支持真人录播': 'CLAUDE.md', '#73 画面参数': 'docs/CODEMAP.md' };
  for (const [start, f] of Object.entries(tail)) {
    const p = last.find((x) => x.startsWith(start));
    assert.ok(p && read(f).includes(p), `${start} 不在 ${f}`);
  }
});

test('始终要守的原则和第一性原理原样留在 CLAUDE.md', () => {
  const keep = BEFORE.slice(0, BEFORE.indexOf('\n## 目录\n'));
  assert.ok(keep.includes('## 第一性原理') && keep.includes('4. 承诺由规则保证'));
  assert.ok(read('CLAUDE.md').startsWith(keep), 'CLAUDE.md 开头到第一性原理要一字不改');
});

test('安全、权限和 PROTOCOL 加 1 的硬规则 CLAUDE.md 也有一份', () => {
  const now = read('CLAUDE.md');
  for (const s of [
    '改了消息格式就把 `PROTOCOL` 加 1',
    '**浏览器也用到的规则改了（例如地图 `WORLD`、动作表）也要加 1**',
    '这把钥匙只能执行 `/usr/local/bin/jingshan-deploy`',
    '只监听 127.0.0.1，由 Nginx 对外',
    '维护者自己用 `ubuntu` 账号和自己的密钥登录。',
    '后台设定页（只监听 127.0.0.1:3001，Nginx 不转发）',
    '只连本机或内网、只对压测模式的服务器跑；压测由窗口 2 执行',
    '备份不放在同一个云账号里、要加密（存哪里、钥匙由维护者定）',
    '底层不先挡掉正常访客，同时在寺的人数由后台 `seats` 决定',
    '设了 ALLOWED_ORIGINS 就拒绝启动',
    '维护者希望免费传播、投诉时可下架，不逐集重复请示',
  ]) assert.ok(now.includes(s), s);
});

test('CLAUDE.md 只写按需阅读的索引，不用 @ 自动导入分文档；索引里的文件都在', () => {
  const now = read('CLAUDE.md');
  assert.ok(!/^\s*@\S+/m.test(now), '不要用 @path 自动导入');
  for (const f of DOCS.slice(1)) {
    assert.ok(now.includes('`' + f + '`'), `CLAUDE.md 的索引没有 ${f}`);
    assert.ok(read(f).includes('什么时候读'), `${f} 开头要写什么时候读`);
  }
});
