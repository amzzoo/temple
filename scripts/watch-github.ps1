# 静山寺 · 后台监看 GitHub（Issue #22）
# 每隔一段时间用 gh 检查仓库，发现新事情就输出一行、并追加到 .watch/pending.txt。
# 脚本本身不用 Claude 的额度；每轮每个仓库 3 次 API 调用（1 次 GraphQL + 2 次 REST），同时发。
#
# 用法（在仓库根目录）：
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/watch-github.ps1              # 一直跑，发现新事就输出一行
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/watch-github.ps1 -ExitOnFind  # 发现新事就输出并退出
#   ... -Once      只检查一次就退出（有没有新事都退出）
#   ... -Status    看监看是否在跑、上次检查时间、待办几件
#   ... -Stop      停掉正在跑的监看
#   ... -Done <链接>  从 pending.txt 删掉含这个链接的行（处理完一件就删一件）
#   窗口1（服务器）另跑一份、直接写进自己叫醒 hook 的待办档（#444、#510）：
#   ... -Names server -StateDir C:/Users/User/.claude/w1-server/watch -PendingPath C:/Users/User/.claude/w1-server/todo.txt
#
# 输出 / pending.txt 每行：时间<TAB>类型<TAB>链接<TAB>摘要
# 多久查一次：10 秒（维护者 2026-12-31 定，原来 300 秒），从一轮开始算起，查完还没到 10 秒才补等。单次请求最多 8 秒，超时算失败。
#   一轮里有一个请求失败，这一轮就都不算：不报、不记 seen、since 不往前推，下一轮从上次查通的那一刻再查，不会漏。
#   退出以后重开也一样（-ExitOnFind 处理待办的空档）：since 存在 seen.json，是上次查通那一轮开始的时刻。
# 连续失败就退避 10 → 30 → 60 秒，查通了回到 10 秒。
# 失败的记录：log 只记开始失败、每满 10 分钟一次、恢复；连续失败满 10 分钟才写一行 watch-error 进待办叫人（断网一两分钟不叫）。
# 第一次运行（没有 .watch/seen.json）只记下现有的东西，不报告。
# 两个仓库（#510 Fable 7386538481）：-Repo 可以给多个（逗号隔开），同一个进程一起查，pid、心跳、叫醒都只有一份。
#   amzzoo/temple 的 seen 键和 since 照旧（旧的 seen.json 不用重记）；别的仓库键前面加「仓库|」，since 记在 repos 里。
#   seen.json 已经有、但新加进来的仓库：第一圈不全当旧事，最近 48 小时点到本窗口的留言照常报，其余记成旧事。
param(
  [switch]$ExitOnFind,
  [switch]$Once,
  [switch]$Status,
  [switch]$Stop,
  [string]$Done,
  [int]$IntervalSec = 10,          # 几秒一轮，从一轮开始算起（维护者 2026-12-31）
  [double]$AlertMin = 10,          # 连续失败满几分钟才叫人
  [int]$TimeoutSec = 8,            # 单次请求最多几秒
  [string]$Gh = 'gh',              # 测试换成假的（.mjs 用 node 跑）
  [string]$Repo = 'amzzoo/temple,amzzoo/temple-front',
  [string]$Milestone = '',         # 当前阶段的 Milestone 标题；空 = 编号最小的未关闭 Milestone
  [string]$StateDir = '',          # seen.json、pid、心跳、log 放哪里；空 = 仓库的 .watch（窗口1 前端那一份）
  [string]$PendingPath = '',       # 新发现写到哪个档；空 = 状态目录的 pending.txt。可以就是叫醒 hook 的待办档：-Done 只删链接相同的行，手写的待办不动
  [string]$Names = '',             # 认哪些收件人：空 = 前端那一份（$FrontNames）；server = 窗口1（服务器）那一份（$ServerNames）；别的当成正则
  [switch]$SelfTest                # 只跑收件人判断的离线样本（#510），不连 GitHub
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$OutputEncoding = [Text.Encoding]::UTF8
$Utf8 = New-Object Text.UTF8Encoding($false)

$Root = Split-Path -Parent $PSScriptRoot
$Dir = if ($StateDir) { $StateDir } else { Join-Path $Root '.watch' }
$SeenFile = Join-Path $Dir 'seen.json'
$PendingFile = if ($PendingPath) { $PendingPath } else { Join-Path $Dir 'pending.txt' }
$PidFile = Join-Path $Dir 'watch.pid'
$BeatFile = Join-Path $Dir 'heartbeat.txt'
$LogFile = Join-Path $Dir 'watch.log'
if (-not (Test-Path $Dir)) { New-Item -ItemType Directory -Path $Dir | Out-Null }

foreach ($p in @("$env:ProgramFiles\GitHub CLI", "$env:ProgramFiles\Git\cmd")) {
  if ((Test-Path $p) -and ($env:PATH -notlike "*$p*")) { $env:PATH = "$p;$env:PATH" }
}

$Repos = @($Repo -split '[,\s]+' | Where-Object { $_ })
$Primary = 'amzzoo/temple'   # 它的 seen 键不带前缀、since 记在最上层（和加两个仓库以前的 seen.json 一样）
$NewRepoLookbackHours = 48
$MyPrefix = '【Claude Code】'
# 给我们的留言（#510）：开头连续的几个【…】里，箭头（→ 或 ->）后面到「｜」或「】」为止是收件人，
# 并列的用 、 , ， / ／ 隔开。仓库的 .watch 那一份是窗口1 前端在跑；窗口1（服务器）用 -Names server 另跑一份，写进自己的待办档。
# 只写「Claude Code」「窗口1」的两份都会报（两个窗口都看一眼、各自判断是不是自己的）；要只给一边就写「窗口1 前端」或「窗口1（服务器）」（#512 署名）。
# 原来只认「→ Claude Code】」：「→ 窗口1」「→ Claude Code｜说明」、收件人不在第一个、没有箭头的维护者决定都漏了
# （#414 的 7328349731；11-25 起 113 条）。
# 没有箭头、括号里写着「维护者」的（转达维护者的决定）当成给各窗口；自己（【Claude Code…】）发的不算。
# 例外：维护者自己写的【维护者 to 窗口1 claude】（#654）分不出是哪个窗口1，原来两份都报、每条白叫醒一个窗口；
# 照没有标头的规则（下面的 ByRepo）按仓库投一个，标头或正文点了另一个窗口的名，那个窗口也报。
# 只看开头：正文里引用的别人的标头不算。
$FrontNames = '^(Claude Code|窗口\s*1|窗口\s*1\s*(前端|（前端）|\(前端\))|1?前端|各窗口|所有窗口)$'
$ServerNames = '^(Claude Code|窗口\s*1|窗口\s*1\s*(服务器|（服务器）|\(服务器\))|1?主开发|各窗口|所有窗口)$'
$MyNames = if ($Names -eq 'server') { $ServerNames } elseif ($Names) { $Names } else { $FrontNames }
# 固定收件人 ID（#510 维护者 2026-12-02 14:28 UTC 决定 7348625133）：【1前端】【1fable审计】【1总经理】【1所有人】【1主开发】。
# 开头连续的标头里有任何一个 ID，就只照 ID 投（精确路由）：有自己的 ID 或【1所有人】才算；没有 ID 才走下面的旧规则（兼容兜底，不删）。
# 同一条留言只判一次，ID + 旧标头不会报两次；正文、引用（> 开头）里的 ID 不算。
# 前端那一份认【1前端】，-Names server 那一份认【1主开发】；自订 -Names（窗口2/3 还没分配 ID）照旧规则，不看 ID。
# 总经理没有监看（只接审计升级、不主动巡查），【1所有人】不会叫它；给【1总经理】的由窗口1 Fable 的监看收下、照既有机制转交。
$IdPat = '【1(前端|fable审计|总经理|所有人|主开发)】'
$MyIds = if ($Names -eq 'server') { '主开发' } elseif ($Names) { $null } else { '前端' }
# 没有标头的（front#143，维护者 2026-12-16：「出口1前端也回复下，是监控问题还是什么」）：维护者直接在网页上写的 Issue、留言不加标头，
# 原来只认标头和 Milestone，#143 开了没有一个窗口被叫到。AI 写的都有标头，所以没有标头、又是仓库主人的帐号写的，就当成维护者本人写的：
# 按仓库投一个窗口（temple-front → 前端，temple → 服务器），文字里点了另一个窗口的名，那个窗口也报。自订 -Names 的不报。
$FrontBare = @('amzzoo/temple-front', '1\s*[（(]?前端')          # 仓库、文字里的点名（引用行不看）
$ServerBare = @('amzzoo/temple', '1\s*[（(]?服务器|主开发')
$Bare = if ($Names -eq 'server') { $ServerBare } elseif ($Names) { $null } else { $FrontBare }
function Unquote([string]$b) { $b -replace '^(?:[ \t]*(?:>[^\n]*)?(?:\r?\n|$))+', '' }   # 去掉开头的引用行和空行
function IsBare([string]$b) {
  # 有内容、开头（跳过引用）不是【…】；<!-- 开头的是机器人的留言，@codex 是叫 Codex 评审，都不算
  $u = (Unquote $b).TrimStart()
  return [bool]($u -and $u -notmatch '^(【|<!--|@codex\b)')
}
function ByRepo([string]$repo, [string]$b) { return [bool]($repo -eq $Bare[0] -or ($b -replace '(?m)^[ \t]*>.*$', '') -match $Bare[1]) }
function IsBareToMe([string]$repo, [string]$b) { return [bool]($Bare -and (IsBare $b) -and (ByRepo $repo $b)) }
# 新 Issue：标题和正文的标头都看（先看正文的 ID，再看标题的 ID，再看旧标头）；两处都没有标头、又是仓库主人开的，照上面没有标头的规则
function IssueToMe([string]$repo, [string]$title, [string]$body, [bool]$byOwner) {
  foreach ($b in @($body, $title)) { $v = IdVerdict $b; if ($null -ne $v) { return $v } }
  if ((IsToMe $repo "$title`n$body") -or (IsToMe $repo $body)) { return $true }   # 标题带着正文：标头在标题、点名在正文的也认
  if (-not $byOwner -or -not (IsBare $title) -or ((Unquote $body).Trim() -and -not (IsBare $body))) { return $false }
  return IsBareToMe $repo "$title`n$body"
}
function IdVerdict([string]$b) {
  # 回传 $null：开头没有 ID（或这一份不看 ID），照旧规则；$true / $false：照 ID 定
  if (-not $MyIds -or -not $b) { return $null }
  $b = Unquote $b
  $m = [regex]::Match($b, '^\s*((?:【[^】]*】\s*)+)')
  if (-not $m.Success -or $m.Groups[1].Value -notmatch $IdPat) { return $null }
  return [bool]($m.Groups[1].Value -match "【1($MyIds|所有人)】")
}
function IsToMe([string]$repo, [string]$b) {
  if (-not $b) { return $false }
  $v = IdVerdict $b
  if ($null -ne $v) { return $v }
  $b = Unquote $b
  $m = [regex]::Match($b, '^\s*((?:【[^】]*】\s*)+)')
  if (-not $m.Success) { return $false }
  $heads = [regex]::Matches($m.Groups[1].Value, '【([^】]*)】')
  $arrow = $false
  foreach ($h in $heads) {
    $parts = $h.Groups[1].Value -split '→|->', 2
    if ($parts.Count -lt 2) { continue }
    $arrow = $true
    $to = ($parts[1] -split '[｜|]')[0]
    foreach ($r in ($to -split '[、,，/／]')) { if ($r.Trim() -match $MyNames) { return $true } }
  }
  if ($arrow) { return $false }
  if ($heads[0].Groups[1].Value -match '^\s*Claude Code') { return $false }
  if ($Bare -and $m.Groups[1].Value -match '【维护者\s*to\b') { return ByRepo $repo $b }
  return [bool]($m.Groups[1].Value -match '维护者')
}
# 自己写的：开头是【Claude Code…】，或第一个带箭头的标头里箭头前面是本窗口（【窗口1 → 评审】）。回自己 PR 的评审不该把自己叫醒（#651）
function IsFromMe([string]$b) {
  $m = [regex]::Match((Unquote $b), '^\s*((?:【[^】]*】\s*)+)')
  if (-not $m.Success) { return $false }
  if ($m.Value.TrimStart().StartsWith($MyPrefix)) { return $true }
  $h = [regex]::Match($m.Value, '【([^】→]*?)\s*(?:→|->)')
  return [bool]($h.Success -and (($h.Groups[1].Value -split '[｜|]')[0] -replace '^\s*Claude Code\s+(?=\S)', '').Trim() -match $MyNames)
}

# 待办档里「等：」开头的行点名的 PR 也报合并、关闭和评审（不报 CI、不报一般留言）：标题不是【Claude Code】开头的
# ——第二级 PR 标题必须以「二级：」开头、别的窗口的 PR——在等它，就要在它动了的时候被叫醒（#561 19:47 合并，
# 主开发的待办只剩「等：」，监看不报，闲了 70 分钟才被留言叫醒）。#561 = 私有仓库；front#116、temple-front#116 = 前端仓库；也认 PR 链接。
function WaitedPrs([string[]]$lines, [string]$repo) {
  $set = @{}
  foreach ($l in $lines) {
    if (-not $l -or $l.TrimStart() -notmatch '^等[：:]') { continue }
    foreach ($m in [regex]::Matches($l, '(?<![\w/-])(?:(?:amzzoo/)?(temple-front|front|temple))?#(\d+)|github\.com/amzzoo/(temple-front|temple)/pull/(\d+)')) {
      $r = if ($m.Groups[2].Success) { $m.Groups[1].Value } else { $m.Groups[3].Value }
      $n = if ($m.Groups[2].Success) { $m.Groups[2].Value } else { $m.Groups[4].Value }
      $full = if ($r -in @('front', 'temple-front')) { 'amzzoo/temple-front' } else { 'amzzoo/temple' }
      if ($full -eq $repo) { $set[$n] = $true }
    }
  }
  return $set
}

# 连续失败 $n 次以后等几秒：平常的 1、3、6 倍（10 → 30 → 60），最多 60 秒；间隔本来就比 60 秒长的照原来的间隔
function WaitSec([int]$n, [int]$every) {
  if ($n -le 0) { return $every }
  $x = if ($n -eq 1) { 1 } elseif ($n -eq 2) { 3 } else { 6 }
  return [Math]::Max($every, [Math]::Min(60, $every * $x))
}

if ($SelfTest) {
  # 真实留言的开头（#510）；改 IsToMe 时这张表要全过
  $cases = @(
    @('【窗口1 Fable → 1前端】收到', $true),
    @('【维护者最新明确决定｜美术移植，不是重新设计】2026-12-02（北京时间）：将之前…', $true),
    @('【ChatGPT → Claude Code】维护者明确要求核查 #510。', $true),
    @('【ChatGPT → 窗口1】请按 #510 核查主开发待办及关闭流程', $true),
    @('【ChatGPT → Claude Code｜维护者要求研究】跨平台 MCP Channels', $true),
    @('【ChatGPT → 窗口1 前端】【ChatGPT → Claude Code】请…', $true),
    @('【ChatGPT → 窗口1、Claude Code】请…', $true),
    @('【ChatGPT → 窗口1（前端）】请核对 #510', $true),
    @('【ChatGPT → 各窗口】维护者最新指示', $true),
    @('【窗口1 Fable → 窗口1 / 维护者】#462 由我补完', $true),
    @('【ChatGPT | 维护者补充要求，纳入现有 #446 实施】维护者 03:36 UTC', $true),
    @('【ChatGPT → 窗口 3】维护者要求各窗口核查 #510。', $false),
    @('【窗口1 Fable → 维护者】你在会话里问', $false),
    @('【Claude Code 窗口1（前端）→ 窗口1 Fable】#510 前端这边的证据', $false),
    @('【窗口1 Fable】已合并', $false),
    @('【Claude Code｜维护者决定已落实】', $false),
    @('普通讨论，引用了【ChatGPT → Claude Code】', $false),
    @('', $false),
    @('【1fable审计】【1主开发】【窗口1（前端）→ 窗口1 Fable / 窗口1（服务器）】P2 的两个 PR 都开了', $false),
    # #510 固定 ID：五种、多个、ID + 旧标头（照 ID）、正文和引用里的不算
    @('【1前端】请核对 front#110', $true),
    @('【1所有人】【1fable审计】【ChatGPT → 各窗口】维护者 2026-12-02 14:28 UTC 明确决定', $true),
    @('【1主开发】【1前端】两边都看', $true),
    @('【1主开发】请改 #76', $false),
    @('【1fable审计】请审 #529', $false),
    @('【1总经理】流程问题', $false),
    @('【1主开发】【ChatGPT → Claude Code】只给主开发', $false),
    @('【1前端】【ChatGPT → 窗口1 前端】ID 加旧标头', $true),
    @('普通讨论，提到【1前端】和【1所有人】', $false),
    @('> 【1前端】引用别人的', $false),
    @("> 【1主开发】引用别人的`n`n【1前端】回你这条", $true),
    @("> 【1前端】引用别人的`n`n【1主开发】给主开发", $false),
    @('【窗口1（服务器）→ 知会】无头 Chrome 用完关掉了', $false)
  )
  # 窗口1（服务器）那一份（-Names server）
  $serverCases = @(
    @('【窗口1 Fable → 1主开发】#561 已合', $true),
    @('【1fable审计】【1主开发】【窗口1（前端）→ 窗口1 Fable / 窗口1（服务器）】P2 的两个 PR 都开了', $true),
    @('【ChatGPT → Claude Code】维护者明确要求核查 #510。', $true),
    @('【窗口1 Fable → 窗口1（服务器）】#76 节目单', $true),
    @('【维护者最新明确决定｜美术移植，不是重新设计】2026-12-02', $true),
    @('【ChatGPT → 窗口1（前端）】请核对 #510', $false),
    @('【窗口1 Fable → 窗口1 前端】front#110', $false),
    @('【1主开发】请改 #76', $true),
    @('【1所有人】【1fable审计】【ChatGPT → 各窗口】维护者 2026-12-02 14:28 UTC 明确决定', $true),
    @('【1前端】请核对 front#110', $false),
    @('【1fable审计】【1总经理】', $false),
    @('【1前端】【ChatGPT → 窗口1（服务器）】只给前端', $false),
    @('【1主开发】【窗口1 Fable → 窗口1（服务器）】ID 加旧标头', $true),
    @('【窗口1（前端）→ 知会】devbox 上开一次短的无头 Chrome', $false)
  )
  # 自订 -Names（窗口2/3）：不看 ID，照旧规则
  $customCases = @(
    @('【1所有人】【ChatGPT → 窗口 3】', $true),
    @('【1主开发】', $false)
  )
  $bad = 0
  $all = @()
  foreach ($set in @(@($FrontNames, '前端', $cases), @($ServerNames, '主开发', $serverCases), @('^窗口\s*3$', $null, $customCases))) {
    $MyNames = $set[0]
    $MyIds = $set[1]
    foreach ($c in $set[2]) {
      $all += ,$c
      $got = IsToMe $Primary $c[0]
      if ($got -ne $c[1]) { $bad++; Write-Output "FAIL 期望 $($c[1]) 得到 $got：$($c[0])" }
    }
  }
  # 「等：」行点名的 PR（WaitedPrs）：只认「等：」开头的行；#N 是私有仓库，front#N 是前端仓库
  $wl = @('等：#561 二级 Fable 审；合了以后在 #510、front#111 告诉前端合 front#116', '#999 能做的事不算', '  等：https://github.com/amzzoo/temple-front/pull/120 CI', '等: temple#77、temple-front#5、看 issues/510#issuecomment-7391976465')
  $wp = WaitedPrs $wl 'amzzoo/temple'
  $wf = WaitedPrs $wl 'amzzoo/temple-front'
  foreach ($c in @(@($wp, '561', $true), @($wp, '510', $true), @($wp, '77', $true), @($wp, '999', $false), @($wp, '116', $false), @($wp, '120', $false), @($wp, '5', $false), @($wf, '116', $true), @($wf, '111', $true), @($wf, '120', $true), @($wf, '5', $true), @($wf, '561', $false))) {
    $all += ,$c
    if ($c[0].ContainsKey($c[1]) -ne $c[2]) { $bad++; Write-Output "FAIL WaitedPrs 期望 $($c[2])：$($c[1])" }
  }
  # 没有标头的留言、新 Issue（front#143）：仓库、标题（$null = 留言）、正文、是不是仓库主人、前端要不要报、服务器要不要报
  $F = 'amzzoo/temple-front'; $T = 'amzzoo/temple'
  $bareCases = @(
    @($F, '提交了一个pr 审计下 合并', '- GitHub 分支 preview/bodhi-tall (https://github.com/amzzoo/temple-front/tree/preview/bodhi-tall)', $true, $true, $false),
    @($F, $null, '出口1前端也回复下，是监控问题还是什么', $true, $true, $false),
    @($T, $null, '出口1前端也回复下，是监控问题还是什么', $true, $true, $true),
    @($T, '网站打不开', '', $true, $false, $true),
    @($F, $null, '窗口1 服务器来合并', $true, $true, $true),
    @($F, $null, "> 【窗口1（服务器）→ 窗口1 前端】这件我接了`n`n好的，合吧", $true, $true, $false),
    @($F, $null, '> 只有引用', $true, $false, $false),
    @($F, $null, '<!-- codex-pull-request-review-summary -->', $true, $false, $false),
    @($F, $null, '@codex review', $true, $false, $false),
    @($F, $null, '别人写的留言', $false, $false, $false),
    @($F, $null, '【窗口1（前端）→ 维护者】是监看的问题', $true, $false, $false),
    @($F, '外人开的 Issue', '没有标头', $false, $false, $false),
    @($T, 'quiet.test.js 偶发失败', '【1主开发】【窗口1 Fable → 窗口1（服务器）】前端在 #444', $true, $false, $true),
    @($T, '【ChatGPT｜维护者实景反馈】入寺偶发失败', '【1主开发】【1前端】维护者实景反馈', $true, $true, $true),
    @($T, '【建议】MOVE_MODE 还没做', '## 发现', $true, $false, $false),
    @($F, '加四种语言', '【Claude Code 窗口1（前端）】私有仓库 docs/TODO.md', $true, $false, $false),
    @($T, '【窗口1 Fable → 窗口1 前端】移植', '## 范围', $true, $true, $false),
    # 维护者自己写的「to」（#654）：按仓库投一个；标头或正文点名的也报，引用里的不算。转达的决定照旧两边都报
    @($T, '【维护者 to 窗口1 claude】我要把网站机移到美国lightsale 要做什么', '静态ip能不能移动过去', $true, $false, $true),
    @($T, $null, "【维护者 to 窗口1 claude】`n`n", $true, $false, $true),
    @($F, $null, '【维护者 to 窗口1 claude】灯太亮了', $true, $true, $false),
    @($T, $null, '【维护者 to 窗口1 前端】灯太亮了', $true, $true, $true),
    @($T, '【维护者 to 窗口1 claude】灯太亮了', '1前端也看下', $true, $true, $true),
    @($T, $null, "【维护者 to 窗口1 claude】好的`n> 1前端已经上线", $true, $false, $true),
    @($T, $null, '【维护者最新决定｜美工和动画一起简化】', $true, $true, $true),
    @($T, '【ChatGPT｜维护者决定】', '清扫 V1', $true, $true, $true)
  )
  foreach ($set in @(@($FrontNames, '前端', $FrontBare, 4), @($ServerNames, '主开发', $ServerBare, 5))) {
    $MyNames = $set[0]; $MyIds = $set[1]; $Bare = $set[2]
    foreach ($c in $bareCases) {
      $all += ,$c
      $got = if ($null -eq $c[1]) { (IsToMe $c[0] $c[2]) -or ($c[3] -and (IsBareToMe $c[0] $c[2])) } else { IssueToMe $c[0] $c[1] $c[2] $c[3] }
      if ($got -ne $c[$set[3]]) { $bad++; Write-Output "FAIL $($set[1]) 期望 $($c[$set[3]]) 得到 $got：$($c[0]) $($c[1]) $($c[2])" }
    }
  }
  # 自己写的（#651）：文字、前端那一份、服务器那一份
  $fromCases = @(
    @('【窗口1 → 评审】成立，已改', $true, $true),
    @('【Claude Code】已改', $true, $true),
    @('【窗口1（服务器）→ 评审】已改', $false, $true),
    @('【Claude Code 窗口1（前端）-> 评审】已改', $true, $false),
    @("> 原来的意见`n`n【窗口1（服务器）→ 评审】已改", $false, $true),
    @('【窗口1 Fable → 窗口1（服务器）】请改', $false, $false),
    @('【窗口 3 → 评审】', $false, $false),
    @('【各窗口】请看', $false, $false),
    @('**Mark coverage dirty** 【窗口1 → 评审】', $false, $false)
  )
  foreach ($set in @(@($FrontNames, 1), @($ServerNames, 2))) {
    $MyNames = $set[0]
    foreach ($c in $fromCases) {
      $all += ,$c
      if ((IsFromMe $c[0]) -ne $c[$set[1]]) { $bad++; Write-Output "FAIL 自己写的 $($set[1]) 期望 $($c[$set[1]])：$($c[0])" }
    }
  }
  # 失败退避：连续失败几次、平常的间隔、等几秒
  foreach ($c in @(@(0, 10, 10), @(1, 10, 10), @(2, 10, 30), @(3, 10, 60), @(50, 10, 60), @(3, 5, 30), @(3, 300, 300))) {
    $all += ,$c
    $got = WaitSec $c[0] $c[1]
    if ($got -ne $c[2]) { $bad++; Write-Output "FAIL 退避：连续失败 $($c[0]) 次、间隔 $($c[1]) 秒，期望 $($c[2]) 得到 $got" }
  }
  Write-Output "selftest: $($all.Count - $bad)/$($all.Count) ok"
  exit $(if ($bad) { 1 } else { 0 })
}

function Now { (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ') }
function Log($msg) { [IO.File]::AppendAllText($LogFile, "$(Now) $msg`n", $Utf8) }
function ReadLines($f) { if (Test-Path $f) { @([IO.File]::ReadAllLines($f, $Utf8) | Where-Object { $_ -ne '' }) } else { @() } }
function Short($s) { if (-not $s) { return '' }; $t = (($s -replace '(?s)<!--.*?-->', '') -replace '<[^>]+>|!\[[^\]]*\]\([^)]*\)|\*\*', '' -replace '\s+', ' ').Trim(); if ($t.Length -gt 80) { $t.Substring(0, 80) + '…' } else { $t } }
function Alive { if (-not (Test-Path $PidFile)) { return $null }; $id = [int]([IO.File]::ReadAllText($PidFile).Trim()); $p = Get-Process -Id $id -ErrorAction SilentlyContinue; if ($p) { $id } else { $null } }

if ($Status) {
  $id = Alive
  $beat = if (Test-Path $BeatFile) { [IO.File]::ReadAllText($BeatFile).Trim() } else { '（还没检查过）' }
  $pend = ReadLines $PendingFile
  Write-Output ("监看：" + $(if ($id) { "在跑（PID $id）" } else { '没在跑' }))
  Write-Output "上次检查：$beat"
  Write-Output "待办：$($pend.Count) 件"
  $pend | ForEach-Object { Write-Output "  $_" }
  exit 0
}
if ($Stop) {
  $id = Alive
  if ($id) { Stop-Process -Id $id -Force; Write-Output "已停止 PID $id" } else { Write-Output '监看没在跑' }
  Remove-Item $PidFile -ErrorAction SilentlyContinue
  exit 0
}
if ($Done) {
  $left = @(ReadLines $PendingFile | Where-Object { ($_ -split "`t")[2] -ne $Done })   # 只比对链接那一栏，要完全相同
  [IO.File]::WriteAllText($PendingFile, $(if ($left.Count) { ($left -join "`n") + "`n" } else { '' }), $Utf8)
  Write-Output "剩下 $($left.Count) 件"
  exit 0
}

# 一次请求 = 一个 gh 进程。先全部开起来（同时发），再逐个等结果
function StartGh([string[]]$ghArgs) {
  $i = New-Object Diagnostics.ProcessStartInfo
  $i.FileName = $Gh
  if ($Gh -like '*.mjs') { $i.FileName = 'node'; $ghArgs = @($Gh) + $ghArgs }
  $i.Arguments = ($ghArgs | ForEach-Object { '"' + $_ + '"' }) -join ' '   # 参数里都没有双引号
  $i.UseShellExecute = $false; $i.CreateNoWindow = $true
  $i.RedirectStandardOutput = $true; $i.RedirectStandardError = $true
  $i.StandardOutputEncoding = $Utf8; $i.StandardErrorEncoding = $Utf8
  $p = [Diagnostics.Process]::Start($i)
  return @{ p = $p; out = $p.StandardOutput.ReadToEndAsync(); err = $p.StandardError.ReadToEndAsync(); at = [Diagnostics.Stopwatch]::StartNew(); what = $(if ($ghArgs -contains 'graphql') { 'graphql' } else { $ghArgs[-1] -replace '\?.*$', '' }) }
}
function EndGh($q) {
  $left = [Math]::Max(0, $TimeoutSec * 1000 - $q.at.ElapsedMilliseconds)
  if (-not $q.p.WaitForExit([int]$left)) { throw "gh $($q.what) 超过 $TimeoutSec 秒没有回" }
  if ($q.p.ExitCode -ne 0) { throw "gh $($q.what) 失败：$(Short ($q.err.Result + ' ' + $q.out.Result))" }
  $j = $q.out.Result | ConvertFrom-Json
  $j | ForEach-Object { $_ }   # PowerShell 5.1 把整个数组当成一件输出，这里拆开
}
function StopGh($q) { if ($q) { try { if (-not $q.p.HasExited) { $q.p.Kill() } } catch {}; $q.p.Dispose() } }

# CI 只查开着的 PR、Milestone 没指定就只取第一个：这两段原来占了查询的一大半时间（2026-12-31 量）
$Query = @'
query($owner: String!, $name: String!, $label: String!, $ms: Int!) {
  repository(owner: $owner, name: $name) {
    pullRequests(states: [OPEN, CLOSED, MERGED], first: 30, orderBy: { field: UPDATED_AT, direction: DESC }) { nodes {
      number title url state
      reviews(last: 30) { nodes { id state body url } }
    } }
    openPrs: pullRequests(states: OPEN, first: 30, orderBy: { field: UPDATED_AT, direction: DESC }) { nodes {
      number
      commits(last: 1) { nodes { commit { oid statusCheckRollup { contexts(first: 30) { nodes {
        __typename
        ... on CheckRun { name conclusion detailsUrl }
        ... on StatusContext { context state targetUrl }
      } } } } } }
    } }
    milestones(states: OPEN, first: $ms, orderBy: { field: NUMBER, direction: ASC }) { nodes {
      title number issues(first: 100, states: [OPEN, CLOSED]) { nodes { number title url } }
    } }
    fresh: issues(states: OPEN, first: 50, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { number title url body createdAt author { login } } }
    decided: issues(states: CLOSED, first: 50, labels: [$label], orderBy: { field: UPDATED_AT, direction: DESC }) { nodes { number title url } }
  }
}
'@

# 从什么时候起的留言：上次查通那一轮开始的时刻再往前 2 分钟（重复的靠 seen 挡）
function SinceAt($seen, [string]$repo, [bool]$repoNew) {
  if ($repoNew) { return (Get-Date).ToUniversalTime().AddHours(-$NewRepoLookbackHours) }
  $t = if ($repo -eq $Primary) { $seen.since } else { $seen.repos[$repo] }
  return [DateTime]::Parse($t).ToUniversalTime().AddMinutes(-2)
}
function CommentsArgs($job, [string]$kind, [int]$page) {
  return @('api', "repos/$($job.repo)/$kind/comments?since=$($job.since.ToString('yyyy-MM-ddTHH:mm:ssZ'))&sort=created&direction=asc&per_page=100&page=$page")
}
# 所有仓库的查询同时发，全部回来才往下做；有一个失败就整轮丢出去
function FetchAll($jobs) {
  $all = New-Object System.Collections.ArrayList
  try {
    foreach ($j in $jobs) {
      $o, $n = $j.repo.Split('/')
      $j.q = @{ graphql = StartGh @('api', 'graphql', '-F', "owner=$o", '-F', "name=$n", '-f', 'label=待复核', '-F', "ms=$(if ($Milestone) { 20 } else { 1 })", '-f', "query=$Query") }
      [void]$all.Add($j.q.graphql)
      if (-not $j.baseline) { foreach ($k in @('issues', 'pulls')) { $j.q[$k] = StartGh (CommentsArgs $j $k 1); [void]$all.Add($j.q[$k]) } }
    }
    foreach ($j in $jobs) {
      $j.data = (EndGh $j.q.graphql).data.repository
      foreach ($k in @('issues', 'pulls')) {
        $list = New-Object System.Collections.ArrayList
        if (-not $j.baseline) {
          # 停机很久、不止一页的：每一页各有 $TimeoutSec 秒，拿完所有页才算查通
          $q = $j.q[$k]; $page = 1
          while ($true) {
            $got = @(EndGh $q)
            foreach ($x in $got) { [void]$list.Add($x) }
            if ($got.Count -lt 100) { break }
            $page++; $q = StartGh (CommentsArgs $j $k $page); [void]$all.Add($q)
          }
        }
        $j[$k] = $list
      }
    }
  } finally { foreach ($q in $all) { StopGh $q } }
}

# $baseline：整个 seen.json 是新的，全部只记不报。$repoNew：seen.json 有了、这个仓库是新加的，GraphQL 那些只记不报，
# 留言只报最近 $NewRepoLookbackHours 小时点到本窗口的。
# $job：FetchAll 拿回来的；$at：这一轮开始的时刻
function Check($seen, $job, [string]$at) {
  $repo = $job.repo; $baseline = $job.baseline; $repoNew = $job.repoNew
  $found = New-Object System.Collections.ArrayList
  $pre = if ($repo -eq $Primary) { '' } else { "$repo|" }
  $silent = $baseline -or $repoNew
  $Owner, $Name = $repo.Split('/')
  $add = {
    param($key, $type, $url, $note)
    $key = $pre + $key
    if ($seen.ids.ContainsKey($key)) { return }
    $seen.ids[$key] = Now
    if (-not $silent) { [void]$found.Add("$(Now)`t$type`t$url`t$(Short $note)") }
  }

  $r = $job.data
  $mine = @{}
  $ci = @{}; foreach ($pr in $r.openPrs.nodes) { $ci[[string]$pr.number] = $pr.commits.nodes }
  $waited = WaitedPrs (ReadLines $PendingFile) $repo
  foreach ($pr in $r.pullRequests.nodes) {
    $own = $pr.title.StartsWith($MyPrefix)
    if (-not $own -and -not $waited.ContainsKey([string]$pr.number)) { continue }
    if ($own) { $mine[[string]$pr.number] = $pr }
    # 1. Claude Code 的 PR：新的评审
    foreach ($rv in $pr.reviews.nodes) {
      if ($rv.body -and $rv.body.TrimStart().StartsWith($MyPrefix)) { continue }
      if (-not $rv.body -and $rv.state -eq 'COMMENTED') { continue }   # 只是行内评论的外壳，行内评论另外报告
      & $add "review:$($rv.id)" 'review' $rv.url "PR #$($pr.number) $($rv.state) $($rv.body)"
    }
    # 1. 没合就关掉的报；合并的只报待办档「等：」行点名的：第一级 PR 是作者自己合的，没在等就没有事可做，
    #    两个窗口的标题又都是【Claude Code】开头，原来合一个就白叫醒两个窗口（#659）。没报的不记进 seen：之后才写「等：」的照样报，不会漏
    if ($pr.state -eq 'MERGED' -and -not $waited.ContainsKey([string]$pr.number)) { continue }
    if ($pr.state -ne 'OPEN') { & $add "state:$($pr.number):$($pr.state)" ($pr.state.ToLower()) $pr.url "PR #$($pr.number) $($pr.title)"; continue }
    if (-not $own) { continue }   # 只是在等的 PR：CI 失败归作者管，不报
    # 1. Claude Code 的 PR：CI 失败（只看还开着的）
    foreach ($c in $ci[[string]$pr.number]) {
      foreach ($x in $c.commit.statusCheckRollup.contexts.nodes) {
        $bad = if ($x.__typename -eq 'CheckRun') { $x.conclusion -in @('FAILURE', 'TIMED_OUT', 'STARTUP_FAILURE') } else { $x.state -in @('FAILURE', 'ERROR') }
        if (-not $bad) { continue }
        $n = if ($x.name) { $x.name } else { $x.context }
        $u = if ($x.detailsUrl) { $x.detailsUrl } elseif ($x.targetUrl) { $x.targetUrl } else { $pr.url }
        & $add "ci:$($c.commit.oid):$n" 'ci-fail' $u "PR #$($pr.number) $n"
      }
    }
  }
  # 3. 当前阶段 Milestone 的新 Issue
  $ms = $r.milestones.nodes | Where-Object { if ($Milestone) { $_.title -eq $Milestone } else { $true } } | Select-Object -First 1
  if ($ms) { foreach ($i in $ms.issues.nodes) { & $add "ms:$($i.number)" 'milestone-issue' $i.url "#$($i.number) $($i.title)" } }
  # 3. "待复核"的 Issue 被关闭（维护者复核过；2026-12-02 前叫"待决定"）
  foreach ($i in $r.decided.nodes) { & $add "decided:$($i.number)" 'decided' $i.url "#$($i.number) $($i.title)" }

  # 1 + 2. 新留言（Issue 和 PR 的对话区），以及 PR 的行内评论
  if (-not $baseline) {
    $silent = $false   # 留言这段：新仓库也照常报（下面只收点到本窗口的）
    $sinceAt = $job.since
    # 上次检查以后新开的 Issue：点到本窗口的，和没有标头的（front#143）。键和 Milestone 那段相同，同一个 Issue 只报一次
    foreach ($i in $r.fresh.nodes) {
      if ([DateTime]::Parse([string]$i.createdAt).ToUniversalTime() -lt $sinceAt) { continue }
      if (IssueToMe $repo $i.title $i.body ($i.author.login -eq $Owner)) { & $add "ms:$($i.number)" 'issue' $i.url "#$($i.number) $($i.title)" }
    }
    foreach ($cm in $job.issues) {
      $num = ($cm.issue_url -split '/')[-1]
      # Codex 的摘要留言先发"进行中"再原地改写，真正的意见另外以评审 / 行内评论送来，这里不报告
      if ($cm.body -like '*<!-- codex-pull-request-review-summary -->*') { continue }
      # Codex 评审额度用完的通知：没有事可做，每开一个 PR 都会来一条（#652）
      if ($cm.body -like 'You have reached your Codex usage limits*') { continue }
      # since 按修改时间筛：新仓库第一圈另外按建立时间挡掉以前的旧留言（改过字的旧留言也会被 since 带进来）
      if ($repoNew -and [DateTime]::Parse([string]$cm.created_at).ToUniversalTime() -lt $sinceAt) { continue }
      if ((IsToMe $repo $cm.body) -or ($cm.user.login -eq $Owner -and (IsBareToMe $repo $cm.body))) { & $add "c:$($cm.id)" 'message' $cm.html_url $cm.body; continue }
      if ($repoNew) { continue }   # 新仓库第一圈：不是点到本窗口的不报；since 往前推了，之后不会再看到
      # 自己开的 PR 上的留言照旧报；但开头写了 ID、又不是给我的（精确路由，#510），就不报
      if ($mine.ContainsKey($num) -and -not (IsFromMe $cm.body) -and ((IdVerdict $cm.body) -ne $false)) { & $add "c:$($cm.id)" 'pr-comment' $cm.html_url "PR #$num $($cm.body)" }
    }
    foreach ($cm in $job.pulls) {
      $num = ($cm.pull_request_url -split '/')[-1]
      if ($repoNew -and [DateTime]::Parse([string]$cm.created_at).ToUniversalTime() -lt $sinceAt) { continue }
      # 在等的 PR（WaitedPrs）也报行内评论：只有行内评论的评审（Codex 那种），外壳在上面被跳过，要靠这里报（#565 Codex）
      if ((IsToMe $repo $cm.body) -or ($cm.user.login -eq $Owner -and (IsBareToMe $repo $cm.body)) -or (-not $repoNew -and ($mine.ContainsKey($num) -or $waited.ContainsKey($num)) -and -not (IsFromMe $cm.body) -and ((IdVerdict $cm.body) -ne $false))) {
        & $add "rc:$($cm.id)" 'review-comment' $cm.html_url "PR #$num $($cm.body)"
      }
    }
  }
  if ($repo -eq $Primary) { $seen.since = $at } else { $seen.repos[$repo] = $at }
  return , $found
}

function LoadSeen {
  if (-not (Test-Path $SeenFile)) { return $null }
  $j = [IO.File]::ReadAllText($SeenFile, $Utf8) | ConvertFrom-Json
  $ids = @{}; foreach ($p in $j.ids.PSObject.Properties) { $ids[$p.Name] = $p.Value }
  $repos = @{}; if ($j.repos) { foreach ($p in $j.repos.PSObject.Properties) { $repos[$p.Name] = $p.Value } }
  @{ since = $j.since; ids = $ids; repos = $repos }
}
function SaveSeen($seen) {
  $tmp = "$SeenFile.tmp"
  [IO.File]::WriteAllText($tmp, (@{ since = $seen.since; ids = $seen.ids; repos = $seen.repos } | ConvertTo-Json -Depth 3), $Utf8)
  Move-Item -Force $tmp $SeenFile
}

[IO.File]::WriteAllText($PidFile, "$PID", $Utf8)
$fails = 0; $failAt = $null; $logged = 0; $alerted = $false   # 连续失败几次、从什么时候开始、log 记到第几个 10 分钟、叫过人没有
$seen = $null
while ($true) {
  $round = [Diagnostics.Stopwatch]::StartNew()
  $at = Now   # since 推到这一轮开始的时刻，不是查完的时刻：查的当中写的留言下一轮还会查到
  try {
    if (-not $seen) { $seen = LoadSeen }   # 平常留在内存里，失败了才重读（428 件要读 0.25 秒）
    $baseline = $null -eq $seen
    if ($baseline) { $seen = @{ since = $at; ids = @{}; repos = @{} } }
    $found = New-Object System.Collections.ArrayList
    $jobs = @(foreach ($rp in $Repos) {
      $repoNew = (-not $baseline) -and ($rp -ne $Primary) -and (-not $seen.repos.ContainsKey($rp))
      if ($repoNew) { Log "新加的仓库 ${rp}：第一圈只报最近 $NewRepoLookbackHours 小时点到本窗口的留言，其余记成旧事" }
      @{ repo = $rp; baseline = $baseline; repoNew = $repoNew; since = $(if (-not $baseline) { SinceAt $seen $rp $repoNew }) }
    })
    FetchAll $jobs
    foreach ($j in $jobs) { foreach ($x in (Check $seen $j $at)) { [void]$found.Add($x) } }
    # 先写待办、再记 seen：中间被停掉的话，重开会再查到同一件，不会漏；已经在待办里的（类型、链接相同）不重复写
    if ($found.Count) {
      $have = @{}; foreach ($l in (ReadLines $PendingFile)) { $c = $l -split "`t"; if ($c.Count -ge 3) { $have["$($c[1])`t$($c[2])"] = $true } }
      $new = @($found | Where-Object { $c = $_ -split "`t"; -not $have.ContainsKey("$($c[1])`t$($c[2])") })
      if ($new.Count) { [IO.File]::AppendAllText($PendingFile, (($new -join "`n") + "`n"), $Utf8) }
    }
    SaveSeen $seen
    if ($baseline) { Log "第一次运行：记下 $($seen.ids.Count) 件现有的事，不报告" }
    if ($found.Count) {
      foreach ($l in $found) { [Console]::Out.WriteLine($l) }
      [Console]::Out.Flush()
    }
    [IO.File]::WriteAllText($BeatFile, (Now), $Utf8)
    if ($fails) { Log "恢复：之前连续失败 $fails 次，共 $([int]((Get-Date) - $failAt).TotalMinutes) 分钟" }
    $fails = 0; $failAt = $null; $logged = 0; $alerted = $false
    if ($Once -or ($ExitOnFind -and $found.Count)) { break }
  } catch {
    $seen = $null   # 这一轮改过的都不算，重读上次存的
    $fails++
    if (-not $failAt) { $failAt = Get-Date }
    $mins = ((Get-Date) - $failAt).TotalMinutes
    if ($fails -eq 1 -or [Math]::Floor($mins / 10) -gt $logged) { $logged = [Math]::Floor($mins / 10); Log "检查失败（连续 $fails 次）：$($_.Exception.Message)" }
    if (-not $alerted -and $fails -ge 3 -and $mins -ge $AlertMin) {   # 一直失败要让人知道，不能悄悄停摆；断网一两分钟不叫
      $alerted = $true
      $l = "$(Now)`twatch-error`t$LogFile`t连续 $fails 次、$([int]$mins) 分钟检查失败：$(Short $_.Exception.Message)"
      [IO.File]::AppendAllText($PendingFile, "$l`n", $Utf8)
      [Console]::Out.WriteLine($l); [Console]::Out.Flush()
      if ($ExitOnFind) { break }
    }
    if ($Once) { exit 1 }
  }
  # 从一轮开始算起；一轮超过间隔的也至少歇 1 秒
  Start-Sleep -Milliseconds ([int][Math]::Max(1000, (WaitSec $fails $IntervalSec) * 1000 - $round.ElapsedMilliseconds))
}
Remove-Item $PidFile -ErrorAction SilentlyContinue
