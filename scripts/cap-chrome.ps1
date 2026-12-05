# devbox 上的 headless Chrome 不准吃满 CPU（docs/OPERATIONS.md「devbox 上的浏览器验收」，#74 2026-12-05）。
# 用法：先照常开 Chrome（--user-data-dir 用一个专用的临时目录），再在旁边跑
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/cap-chrome.ps1 -Match <那个临时目录的名字>
# 验收结束、关掉 Chrome 的同时把它也关掉。
# 为什么要每秒重设：`start /affinity 3 /low chrome.exe` 只管得住第一个程序；SwiftShader 在 GPU 程序里画，
# Chrome 开它的时候把 affinity 改回全部核、优先级调成 AboveNormal（2026-12-05 量到：一个 Chrome 占了 558%，即 8 核的 70%）。
param([Parameter(Mandatory = $true)][string]$Match, [int]$Mask = 3)
while ($true) {
  Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -match [regex]::Escape($Match) } | ForEach-Object {
    try {
      $p = Get-Process -Id $_.ProcessId -ErrorAction Stop
      if ($p.ProcessorAffinity -ne $Mask) { $p.ProcessorAffinity = $Mask }
      if ($p.PriorityClass -ne 'Idle') { $p.PriorityClass = 'Idle' }
    } catch {}
  }
  Start-Sleep -Milliseconds 700
}
