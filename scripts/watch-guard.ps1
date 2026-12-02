# 静山寺 · 监看的守护（备用闹钟，CONTRIBUTING"后台监看"第 2 点，#110 / #111）
# 每分钟看一次，平常一声不响、不用 Claude 的额度；下面两种情况满 K × 30 分钟才退出（退出 = 唤醒 Claude Code）：
#   1. 监看（.watch/watch.pid 里的进程）停了；
#   2. 这个会话自己闲着：$Job\state.json 的 tempo 不是 active（一轮做完了、在等、被额度挡住），**而且待办档里有能做的事**。
#      待办档没有能做的事就不响（#444 Fable 7360337641：修掉空叫）。「能做的事」照 scripts/wake/todo.mjs 的 actionable()：
#      空行、# 开头的注解（#数字 开头的算任务）、「等：」开头的都不算。
#      监看是几个会话共用的，别的会话在跑监看时，第 1 条永远不响——会话自己写完总结停下来，只有第 2 条叫得醒。
#
# 用法（在仓库根目录；先把本文件复制成 .watch/guard.ps1，切换分支也不会断）：
#   Copy-Item scripts/watch-guard.ps1 .watch/guard.ps1 -Force
#   powershell -NoProfile -ExecutionPolicy Bypass -File .watch/guard.ps1 -K 1     # K = 1…12 各开一个，后台命令
#
# 每次响都在 .watch/guard-fires.log 记一行（时间、K、原因、主机制当时的状态；#444）；实际效果由会话补记在 #444。
# 响了之后：处理 .watch/pending.txt → 把 Issue / PR 看一遍、接着做 → 监看停了就重启 → 重开这一个守护（同一个 K）。
# 会话的进程被换掉之后（Claude Code 升级、闲置满 60 分钟被收回），旧的守护叫不醒新的进程：
# 每次会话开始先照 CONTRIBUTING 清掉没人听的旧守护，再重开 12 个。
param(
  [Parameter(Mandatory = $true)][int]$K,
  [string]$Job = $env:CLAUDE_JOB_DIR,   # 这个会话的任务目录（里面有 state.json）；空 = 只看监看
  [int]$StepMin = 30,                   # 每一级多少分钟
  [int]$PollSec = 60,                   # 多久看一次
  [string]$Dir = '',                    # .watch 目录；空 = 自己找
  [string]$Todo = ''                    # 待办档；空 = .watch/pending.txt
)

[Console]::OutputEncoding = [Text.Encoding]::UTF8
if (-not $Dir) {
  $Dir = if ((Split-Path -Leaf $PSScriptRoot) -eq '.watch') { $PSScriptRoot } else { Join-Path (Split-Path -Parent $PSScriptRoot) '.watch' }
}
$pidFile = Join-Path $Dir 'watch.pid'
if (-not $Todo) { $Todo = Join-Path $Dir 'pending.txt' }
# 待办档里能做的事有几件（和 scripts/wake/todo.mjs 的 actionable() 同一个规则）
function Get-Actionable {
  if (-not (Test-Path $Todo)) { return 0 }
  $n = 0
  foreach ($l in [IO.File]::ReadAllLines($Todo, [Text.Encoding]::UTF8)) {
    $t = $l.Trim()
    if ($t -and $t -notmatch '^#(?!\d)' -and $t -notmatch '^等\s*[：:]') { $n++ }
  }
  $n
}
# 维护者 2026-12-02 20:31 UTC（#444 7357884738）：备用闹钟留着，每次响都记一行：时间、K、原因、主机制当时的状态（监看在不在、心跳多久没更新；登记了叫醒 hook 的再加 rewake.log）。
# 实际效果由会话处理完以后补记在 #444（这里只记响的那一刻看得到的）
$firesFile = Join-Path $Dir 'guard-fires.log'
function Write-Fire([string]$why) {
  $jobId = if ($Job) { Split-Path -Leaf $Job } else { '' }
  $rewake = if ($jobId) { [IO.Path]::Combine($env:USERPROFILE, '.claude', 'wake', 'state', $jobId, 'rewake.log') } else { '' }
  # 主机制当时在不在工作：监看（.watch/watch.pid 的进程、heartbeat.txt 多久没更新）；登记进叫醒 hook 的 job 再加 rewake.log 最后一行（#444 Fable 7358491910）
  $wpid = (Get-Content $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
  $walive = $wpid -and (Get-Process -Id ([int]$wpid) -ErrorAction SilentlyContinue)
  $beat = Join-Path $Dir 'heartbeat.txt'
  $age = if (Test-Path $beat) { "heartbeat $([int]((Get-Date).ToUniversalTime() - (Get-Item $beat).LastWriteTimeUtc).TotalMinutes) 分钟前" } else { '没有 heartbeat.txt' }
  $hook = "监看 " + $(if ($walive) { "pid $wpid 在跑" } elseif ($wpid) { "pid $wpid 不在了" } else { '没有 watch.pid' }) + "，$age"
  if ($rewake -and (Test-Path $rewake)) { $hook += "；rewake.log 最后一行：" + (((Get-Content $rewake -Tail 1 -Encoding UTF8 -ErrorAction SilentlyContinue) -replace '\s+', ' ') -replace '^(.{160}).+', '$1…') }
  $line = "$((Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')) K=$K 原因：$why｜主机制：$hook"
  try { [IO.File]::AppendAllText($firesFile, $line + "`n", (New-Object Text.UTF8Encoding $false)) } catch { }
  $line
}
$stateFile = if ($Job) { Join-Path $Job 'state.json' } else { $null }
$limit = $K * $StepMin * 60

$dead = 0            # 监看已经停了几秒
$idleSince = $null   # 会话从什么时候开始闲着（UTC）；$null = 在忙，或者不知道
$seenWrite = $null   # 上次看到的 state.json 修改时间

while ($true) {
  # 1. 监看还在不在
  $alive = $false
  if (Test-Path $pidFile) {
    $id = (Get-Content $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    if ($id -and (Get-Process -Id ([int]$id) -ErrorAction SilentlyContinue)) { $alive = $true }
  }
  if ($alive) { $dead = 0 } else { $dead += $PollSec }
  if ($dead -ge $limit) { [void](Write-Fire "监看停了 $([int]($dead / 60)) 分钟"); "guard-${K}：监看停了 $([int]($dead / 60)) 分钟。处理待办、重启监看、重开这个守护"; exit 0 }

  # 2. 会话自己是不是闲着
  if ($stateFile -and (Test-Path $stateFile)) {
    try {
      $write = (Get-Item $stateFile).LastWriteTimeUtc
      $s = [IO.File]::ReadAllText($stateFile, [Text.Encoding]::UTF8) | ConvertFrom-Json
      if ($s.tempo -eq 'active') {
        $idleSince = $null
      } elseif ($null -eq $idleSince) {
        $idleSince = $write                  # 这一轮结束的时刻
      } elseif ($write -ne $seenWrite -and $s.state -ne 'blocked' -and $s.tempo -ne 'blocked') {
        $idleSince = $write                  # 两次检查之间做过一轮又停了：从新的时刻算
      }                                      # 被额度挡住的唤醒不算做过事：照原来的时刻算，下一级守护照 30 分钟一级接着叫
      $seenWrite = $write
    } catch { }                              # 正好在写、读不到：这一分钟照上次的算
    if ($null -ne $idleSince) {
      $idle = ((Get-Date).ToUniversalTime() - $idleSince).TotalSeconds
      if ($idle -ge $limit -and ($todoN = Get-Actionable) -gt 0) { [void](Write-Fire "会话闲了 $([int]($idle / 60)) 分钟（$($s.state) / $($s.tempo)），待办有 $todoN 件能做的事"); "guard-${K}：这个会话闲了 $([int]($idle / 60)) 分钟（$($s.state) / $($s.tempo)）。处理待办、把 Issue / PR 看一遍接着做、重开这个守护"; exit 0 }
    }
  }
  Start-Sleep -Seconds $PollSec
}
