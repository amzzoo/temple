# #444 Mod 调度：会话里的 Mod 自己看待办、忙闲和额度，该叫才叫

用来分阶段替换叫醒 hook（`scripts/wake/`）。方向由审计定（#444 7358748435，`docs/DECISIONS.md`），**旧机制先不退**，备用闹钟照留。
现在是**第 1 阶段**：程序和测试进仓库，还没有正在用的会话换过来。

## 档案

| 档 | 做什么 |
| --- | --- |
| `mod/hooks/register.ts` | Mod 本体：每 5 秒 tick 一次；只管 `~/.claude/sched/config.json` 里登记的 job（用 `CLAUDE_JOB_DIR` 认），其他会话什么都不做 |
| `mod/hooks/decide.mjs` | 交不交提示（`decideSubmit`）、清不清上下文（`decideClear`）的纯函数，`test/sched.test.js` 测试 |
| `install.mjs` | 登记：`--add <job ID> <待办档> [交接档]`、`--boot <job ID> <开机提示|off>`（清空以后交一次）、`--remove`、`--status`。会话开着时登记也行，Mod 每分钟重读一次登记档。**已经登记在叫醒 hook 的 job 会被拒绝**；反过来，`scripts/wake/install.mjs --add` 也拒绝已登记在这里的 job |
| `collector.ps1` | 不依赖会话的收集器：每 10 秒跑一次 `watch-github.ps1 -Once`，失败或 GraphQL 额度用完就退避；在 StateDir 放 `stop` 档就停。第 3 阶段才用，现在各窗口照用自己的监看。要用 `Start-Process` 起：A4(b) 实测，这样起的不随会话结束 |

## 载入

**已经在跑的 job（第 2 阶段用这个，A4(d) 实测）**：在那个 job 的工作目录用 local 范围装，再不带参数 resume。job ID、sessionId、原来的参数都不变；不碰 `~/.claude/settings.json`，也不碰任何内部状态档：

```powershell
Set-Location <那个 job 的工作目录>
claude plugin marketplace add <仓库>/scripts/sched --scope local   # 写 .claude/settings.local.json（不进 git）
claude plugin install wake-sched@jingshan-sched --scope local
claude stop <job ID>      # 等它从不带 --all 的 claude agents --json 里消失
claude --resume <原 sessionId> --bg "<开机提示>"   # 不带任何参数
```

- 只写 `settings.local.json` 不装，是**载不进来**的（A4(d) 第一次）：要用上面两条命令。它们还会改用户级的 `~/.claude/plugins/known_marketplaces.json`、`installed_plugins.json`，并在 `~/.claude/plugins/cache/jingshan-sched/` 放一份复制。
- **载入的是 cache 里那份复制，不是仓库**：改了 `mod/` 以后要把 `mod/.claude-plugin/plugin.json` 的 version 加 1，再 `claude plugin update wake-sched@jingshan-sched --scope local`，然后重开会话才会生效。
- 退回：`claude plugin uninstall wake-sched@jingshan-sched --scope local`、`claude plugin marketplace remove jingshan-sched`，再 stop、resume，Mod 就不载了（实测）。

**新开的 job**：`claude --bg --plugin-dir <仓库>/scripts/sched/mod -n <名字> "<开机提示>"`。参数存在 job 里，`--resume` 会带回来（实测）。

- 暂停：和 hook 共用 `~/.claude/wake/state/<job>/pause`，有这个档就不交、不清（人工暂停不会被复活）。
- 记录：`~/.claude/sched/state/<job>/mod.log`，每次决定的原因变了就记一行，此外每 10 分钟记一行；只留最后 2,000 行（`$.fs` 没有追加，每次是整档写回）。
- 人工清（实测用）：在同一个文件夹放 `clear-now`。内容写 `command`（默认）或 `load`。

## 规则（`decide.mjs`）

**交提示**：有能做的待办、会话 idle、额度有剩，并且下面这些情况都不是，才交，而且只交一次：
- 有 `pause`；
- 只剩「等：」或注解；
- 上一次交的还在跑；
- 交了还没看到 busy，而且还没到 2 分钟超时（`consumeMs`）；
- 会话在等权限，或者不是 idle；
- 某项额度到了 100%，还没到 `resetsAt`；没给 `resetsAt` 的，等满 30 分钟试一次（闲着不发请求，`usage` 不会更新）；
- 上一轮做完以后，待办和那时一模一样，而且还在退避期内。连续一样就加倍：5、10、20 分钟……最长 60 分钟；待办一变就重来。

**欠的一次**（`owed`，待办空着也交，交一次就清掉）：
- `resume`：一轮结束时某项额度 ≥ 100%（那一轮可能被打断），到 `resetsAt` 以后交「额度恢复了，接着做被打断的事」；没给 `resetsAt` 就 30 分钟以后。不管那一轮是不是 Mod 交的都算。
- `boot`：清空以后，登记里有开机提示（`--boot`）就马上交一次。

**清上下文**：同时满足这几条才清：上下文 ≥ 15 万（CLAUDE.md「额度第一」的门槛）、闲满 10 分钟、只剩「等：」、交接档 30 分钟内更新过、30 分钟内没清过。
清的时候先用 `$.command.run({command:'clear'})`，不行再用 `$.session.load({messages:[]})`。清完以后有 `boot` 就交一次，此外有任务才交提示。

**清空不会停掉后台命令**（A4(c) 2026-12-02 实测）：会话里用 `run_in_background` 跑的循环，在 `command.run({command:'clear'})` 以后照写不误（26 秒内 7 → 13 行），上下文 59,413 → 33,828，`boot` 5 秒后交了一次、只交一次。所以清空以后不用重开监看和闹钟，`boot` 可以不设。`claude stop` 会停掉后台命令，但晚大约 10 秒。

## API（Claude Code 2.1.334 的类型定义，实测用到的）

- `$.prompt.submit({text, asUser?, wait?, consent?})` → `{text, context?, origin?}` 或 `{drop}`。默认等会话闲了才进去；`wait:false` 是插进正在跑的那一轮。
- `$.session.usage()` → `{startedAt, context:{tokens?, window, percent?}, rateLimits:[{kind, percentUsed, resetsAt?}], cost?}`。
- `$.session.info().state.status` 是 busy / waiting / idle，`waitingFor` 说明在等什么；另外也有 `session.state` 事件。
- `$.session.load({messages:[]})` 会清空。文档说「终端以外会拒绝」，但后台 job 的 surface 是 `terminal`，实测能用。`$.command.run({command, args?})` 会等会话闲了才跑。
- `$.env.get('名字')`：名字必须写成字面字串（validate 会把它们列出来）。`$.fs.read / write / stat（mtimeMs）/ exists / remove`，`$.clock.now / every`。
- 环境里没有 Node：只能 import 插件文件夹里的档，不能写 `import()`。带 `$` 的辅助函数要写成文件顶层的 function 声明，否则过不了 validate。检查：`claude plugin validate scripts/sched/mod`（LICENSE、图标只是插件目录上架才要求的，不影响）。

## 踩过的坑

1. 在 Git Bash 下跑 `claude --resume … --bg "/clear"`，MSYS 会把 `/clear` 改写成 `C:/Program Files/Git/clear`，当成普通提示送进去。要从 PowerShell 跑，或者加 `MSYS_NO_PATHCONV=1`。
2. `claude stop` 刚返回就马上 `--resume`，会回「还在跑」，另开一份副本。resume 之前要等不带 `--all` 的 `claude agents --json` 里没有那个 job 了，才算停好（带 `--all` 时 state 一直是 done，看不出停没停；#444 A4 2026-12-02 实测）。
3. **给已有的后台 job 在 resume 时加参数（例如 `--plugin-dir`），不会改那个 job，而是开出一份副本**：job ID、sessionId 都换新，名字、模型、权限模式这些原来的参数也没了（模型会变成默认的）。原来的参数存在 `~/.claude/jobs/<id>/state.json` 的 `respawnFlags`；不带参数 resume 才会接着原来那个 job（#444 A4 2026-12-02 实测）。要给已有的 job 加上 Mod，用 local 范围安装再不带参数 resume（`scripts/sched/README.md`「载入」）；**不要改** `state.json` 这类内部未公开的状态档（维护者 2026-12-02，#444 7355369177）。
4. 改 Mod 档会热重载；但会话卡在等权限时不会重载，推迟到什么时候没查清。

## 分阶段（同一时间只换一个窗口）

1. **第 1 阶段**（这一版）：程序、决定函数和测试、两套登记互斥、README、DECISIONS。两项实测已经做完（#444）：(a) resume 时加参数会开出副本，不能这样换（**不要改** `~/.claude/jobs/*/state.json` 这些内部未公开的状态档，维护者 2026-12-02 18:55 决定，#444 7355369177）；(c) 清空不停后台命令；(d) local 范围安装再不带参数 resume 可行（见「载入」）。(b) 用 `Start-Process` 起的收集器，停掉起它的会话以后照样在跑（停掉后 37 秒又跑了 7 次），放 `stop` 档就退出。
2. **第 2 阶段**：先拿 Fable（`c57b1269`，工作目录 `C:/temple/jingshan/.claude/worktrees/fable-level2-label`）试点（Fable 7359353674）。顺序：先 `node scripts/wake/install.mjs --remove c57b1269`，再 `node scripts/sched/install.mjs --add c57b1269 <待办档> <交接档>`；在 Fable 的工作目录照「载入」里的 local 安装（办法 D），然后从 PowerShell `claude stop c57b1269`，等它从 `claude agents --json` 里消失，再**不带参数** `claude --resume <sessionId> --bg "读 handoff.md 开机"`。完了用只读方式看 `~/.claude/jobs/pins.json` 里还有没有 `c57b1269`、`mod.log` 有没有 `session.start`。D 不行就用 **B（接受副本）**：新的 job ID 重新登记；旧 job 先 stop，确认副本正常后再 `rm`；**pin 要维护者在 agent view 按 Ctrl+T**（AI 不能代按，没 pin 的话闲 60 分钟就被收回），固定好了才算试点开始。观察 24 小时，有空叫或重复叫就退回 hook。
3. **第 3 阶段**：合并成一个收集器（不随会话结束，每个身份一个队列）。
4. **第 4 阶段**：审计复核记录以后才退旧机制。

**还没验的**：真的用完额度再恢复、local 安装再 resume 以后 pin 还在不在（实验 job 没 pin）、等权限时的热重载。
