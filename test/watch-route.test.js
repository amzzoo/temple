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

// #510 Fable 7386538481：两个仓库。逻辑要连 GitHub，验收另外做（两边各点一次名）；这里只挡住被改回只看一个仓库
test('监看默认看两个仓库；私有仓库的 seen 键不带前缀（旧 seen.json 照用）；新加的仓库第一圈按建立时间只收 48 小时内的', async () => {
  const fs = await import('node:fs');
  const t = fs.readFileSync(path.join(root, 'scripts', 'watch-github.ps1'), 'utf8');
  assert.match(t, /\[string\]\$Repo = 'amzzoo\/temple,amzzoo\/temple-front'/);
  assert.match(t, /\$Primary = 'amzzoo\/temple'/);
  assert.match(t, /\$pre = if \(\$repo -eq \$Primary\) \{ '' \}/);
  assert.match(t, /\$NewRepoLookbackHours = 48/);
  assert.strictEqual((t.match(/\$repoNew -and \[DateTime\]::Parse\(\[string\]\$cm\.created_at\)/g) || []).length, 2, '留言和行内评论都按建立时间挡');
  assert.ok(!/repos\/\$Repo\//.test(t), 'REST 查询要用这一圈的 $repo，不用参数 $Repo');
});

// #561：第二级 PR 标题以「二级：」开头，不是【Claude Code】，合并了监看不报，主开发闲等 70 分钟。待办档「等：」行点名的 PR 也报（规则在 -SelfTest 里测）
test('监看：待办档「等：」行点名的 PR 也报合并、关闭和评审（CI 只报自己的）', async () => {
  const fs = await import('node:fs');
  const t = fs.readFileSync(path.join(root, 'scripts', 'watch-github.ps1'), 'utf8');
  assert.match(t, /\$waited = WaitedPrs \(ReadLines \$PendingFile\) \$repo/);
  assert.match(t, /if \(-not \$own -and -not \$waited\.ContainsKey\(\[string\]\$pr\.number\)\) \{ continue \}/);
  assert.match(t, /if \(-not \$own\) \{ continue \}/, '在等的别人的 PR 不报 CI 失败');
  // #659：没在等的 PR 合并了不报，也不记进 seen（之后才写「等：」的照样报）
  assert.match(t, /if \(\$pr\.state -eq 'MERGED' -and -not \$waited\.ContainsKey\(\[string\]\$pr\.number\)\) \{ continue \}\n\s*if \(\$pr\.state -ne 'OPEN'\) \{ & \$add/);
  assert.match(t, /\(\$mine\.ContainsKey\(\$num\) -or \$waited\.ContainsKey\(\$num\)\)/, '只有行内评论的评审：在等的 PR 也要报（#565 Codex）');
});

// front#143：维护者开的 Issue、写的留言没有标头，也没放进 Milestone，没有一个窗口被叫到（规则在 -SelfTest 里测，这里挡住检查那一圈没接上）
test('监看：新 Issue 会查点名；没有标头、仓库主人写的 Issue、留言、行内评论也报', async () => {
  const fs = await import('node:fs');
  const t = fs.readFileSync(path.join(root, 'scripts', 'watch-github.ps1'), 'utf8');
  assert.match(t, /fresh: issues\(states: OPEN, first: 50, orderBy: \{ field: CREATED_AT, direction: DESC \}\) \{ nodes \{ number title url body createdAt author \{ login \} \} \}/);
  assert.match(t, /if \(IssueToMe \$repo \$i\.title \$i\.body \(\$i\.author\.login -eq \$Owner\)\) \{ & \$add "ms:\$\(\$i\.number\)"/, '键和 Milestone 那段相同，同一个 Issue 只报一次');
  assert.strictEqual((t.match(/\(IsToMe \$repo \$cm\.body\) -or \(\$cm\.user\.login -eq \$Owner -and \(IsBareToMe \$repo \$cm\.body\)\)/g) || []).length, 2, '留言和行内评论都认没有标头的');
});

// #652：没有事可做的留言不该叫醒：自己回评审的（规则在 -SelfTest 里测，这里挡住没接上）、Codex 额度用完的通知
test('监看：自己写的、Codex 额度用完的通知都不报', async () => {
  const fs = await import('node:fs');
  const t = fs.readFileSync(path.join(root, 'scripts', 'watch-github.ps1'), 'utf8');
  assert.strictEqual((t.match(/-not \(IsFromMe \$cm\.body\)/g) || []).length, 2, '留言和行内评论都跳过自己写的');
  assert.match(t, /-like 'You have reached your Codex usage limits\*'\) \{ continue \}/);
});

// 维护者 2026-12-31：10 秒查一次（原来 300 秒）。退避的秒数在 -SelfTest 里测，这里挡住默认值被改回、退避没接上
test('监看：默认 10 秒查一次，等待走退避，失败满 10 分钟才叫人', async () => {
  const fs = await import('node:fs');
  const t = fs.readFileSync(path.join(root, 'scripts', 'watch-github.ps1'), 'utf8');
  assert.match(t, /\[int\]\$IntervalSec = 10,/);
  assert.match(t, /\[double\]\$AlertMin = 10,/);
  assert.match(t, /\(WaitSec \$fails \$IntervalSec\) \* 1000 - \$round\.ElapsedMilliseconds/, '从一轮开始算起');
  assert.match(t, /\[int\]\$TimeoutSec = 8,/);
  assert.match(t, /-not \$alerted -and \$fails -ge 3 -and \$mins -ge \$AlertMin/);
});
