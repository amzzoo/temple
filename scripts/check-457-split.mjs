// #457 一次性的搬家核对（不是以后要守的规则，所以不放在 npm test）：
// 拿基线 3726b05 的 CLAUDE.md，核对原文每一行都在 CLAUDE.md 或分文档里、搬走的每一节整段原样在目标文件里、开头到第一性原理一字不改。
// 只对 #457 合并那一刻的文件有意义；之后照常改原则、补协议，这个脚本会失败是正常的。
// 用法：node scripts/check-457-split.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '3726b0558be06df97eb9244b2e8fc602816956a4';
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const BEFORE = execFileSync('git', ['show', `${BASE}:CLAUDE.md`], { cwd: ROOT, encoding: 'utf8' }).replace(/\r\n/g, '\n');
const DOCS = ['CLAUDE.md', 'docs/CODEMAP.md', 'docs/PROTOCOL.md', 'docs/ADD-ACTION.md', 'docs/OPERATIONS.md', 'docs/TODO.md'];
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message); } };
const ok = (v, msg) => { if (!v) throw new Error(msg); };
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

check('原文的每一行都在 CLAUDE.md 或分文档里（不丢一行）', () => {
  const have = new Set();
  for (const f of DOCS) for (const l of read(f).split('\n')) have.add(l.trim());
  const missing = [];
  for (const l of BEFORE.split('\n')) {
    const t = l.trim();
    if (t && !have.has(t)) missing.push(t.slice(0, 80));
  }
  ok(!missing.length, '少了：' + missing.join(' / '));
});

check('搬走的每一节整段原样在目标文件里', () => {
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
    ok(s, `原文没有 ${head}`);
    ok(read(f).includes(s.body), `${head} 没有整段原样在 ${f}`);
  }
  // 最后一节：待办清单 + 结尾三段（讲堂媒体、真人录播、#73 画面参数）
  const last = secs.find((x) => x.head === '## 还没做的事（按优先级）').body.split('\n\n');
  ok(read('docs/TODO.md').includes(last.slice(0, 2).join('\n\n')), '还没做的事');
  const tail = { '讲堂媒体（#76）': 'docs/CODEMAP.md', '讲堂也支持真人录播': 'CLAUDE.md', '#73 画面参数': 'docs/CODEMAP.md' };
  for (const [start, f] of Object.entries(tail)) {
    const p = last.find((x) => x.startsWith(start));
    ok(p && read(f).includes(p), `${start} 不在 ${f}`);
  }
});

check('始终要守的原则和第一性原理原样留在 CLAUDE.md', () => {
  const keep = BEFORE.slice(0, BEFORE.indexOf('\n## 目录\n'));
  ok(keep.includes('## 第一性原理') && keep.includes('4. 承诺由规则保证'));
  ok(read('CLAUDE.md').startsWith(keep), 'CLAUDE.md 开头到第一性原理要一字不改');
});

console.log(failed ? `${failed} 项不符` : '全部符合：原文一行没丢，搬走的段落原样');
process.exit(failed ? 1 : 0);
