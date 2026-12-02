// #510：后台监看认收件人的规则（scripts/watch-github.ps1 的 IsToMe）。
// 规则写在 PowerShell 里，样本表也在那里（-SelfTest）；这里只在有 PowerShell 的 Windows 上跑它，CI 的 Linux runner 跳过。
import test from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('监看收件人：真实留言开头的样本全过（→ 窗口1、→ Claude Code｜说明、并列、没有箭头的维护者决定都认；给别人的不认）', { skip: process.platform !== 'win32' && '只在 Windows 上跑（要 powershell）' }, () => {
  const r = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'scripts', 'watch-github.ps1'), '-SelfTest'], { encoding: 'utf8', windowsHide: true, timeout: 60_000 });
  assert.strictEqual(r.status, 0, `${r.stdout}\n${r.stderr}`);
  assert.match(r.stdout, /selftest: (\d+)\/\1 ok/);
});
