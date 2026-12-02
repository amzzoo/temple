# #444: task collector, independent of any Claude session; no model calls (tested 2026-12-02, #444 7358492964).
# Reuses scripts/watch-github.ps1 as-is (IdVerdict fixed-ID routing + old-rule fallback, seen.json dedupe)
# by running it with -Once every IntervalSec, and adds what it lacks: backoff on failure / rate limit.
# Stop it by creating <StateDir>/stop. Example:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/sched/collector.ps1 -StateDir C:/x/watch -PendingPath C:/x/todo.txt
param(
  [string]$Watch = (Join-Path $PSScriptRoot '..\watch-github.ps1'),
  [string]$Names = 'server',
  [Parameter(Mandatory = $true)][string]$StateDir,
  [Parameter(Mandatory = $true)][string]$PendingPath,
  [int]$IntervalSec = 10,
  [int]$MaxBackoffSec = 600
)
$Utf8 = New-Object Text.UTF8Encoding($false)
$Log = Join-Path $StateDir 'collector.log'
if (-not (Test-Path $StateDir)) { New-Item -ItemType Directory -Path $StateDir | Out-Null }
function Now { (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ') }
function Log($m) { [IO.File]::AppendAllText($Log, "$(Now) $m`n", $Utf8) }
[IO.File]::WriteAllText((Join-Path $StateDir 'collector.pid'), "$PID", $Utf8)
$delay = $IntervalSec
$n = 0
while ($true) {
  if (Test-Path (Join-Path $StateDir 'stop')) { Log 'stop file: exit'; break }
  $n++
  $before = if (Test-Path $PendingPath) { (Get-Item $PendingPath).Length } else { 0 }
  $out = & powershell -NoProfile -ExecutionPolicy Bypass -File $Watch -Once -Names $Names -StateDir $StateDir -PendingPath $PendingPath 2>&1
  $code = $LASTEXITCODE
  $after = if (Test-Path $PendingPath) { (Get-Item $PendingPath).Length } else { 0 }
  if ($code -eq 0) {
    $delay = $IntervalSec
    Log "run $n ok, new lines: $(@($out | Where-Object { $_ -match "`t" }).Count), todo bytes $before -> $after"
  } else {
    # failure: ask GitHub how much GraphQL budget is left (rate_limit itself is free) and back off
    $wait = [Math]::Min($delay * 2, $MaxBackoffSec)
    try {
      $rl = (& gh api rate_limit 2>$null | ConvertFrom-Json).resources.graphql
      if ($rl.remaining -le 0) { $wait = [Math]::Min([Math]::Max(10, $rl.reset - [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()), 3600) }
      Log "run $n FAILED (exit $code), graphql remaining $($rl.remaining), back off ${wait}s: $(($out | Select-Object -Last 1))"
    } catch { Log "run $n FAILED (exit $code), back off ${wait}s" }
    $delay = $wait
  }
  Start-Sleep -Seconds $delay
}
