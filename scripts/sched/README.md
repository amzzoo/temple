# #444 Mod 调度：会话里的 Mod 自己看待办、忙闲和额度，该叫才叫

用来分阶段替换叫醒 hook（`scripts/wake/`）。方向由审计定（#444 7358748435，`docs/DECISIONS.md`），**旧机制先不退**，备用闹钟照留。
现在是**第 1 阶段**：程序和测试进仓库，还没有正在用的会话换过来。

## 档案

| 档 | 做什么 |
| --- | --- |
| `mod/hooks/register.ts` | Mod 的入口：只接 `session.start`、`session.state` 事件，起每 5 秒一圈的计时器 |
| `mod/hooks/scheduler.mjs` | 状态和每 5 秒那一圈（#547 从 register.ts 搬出来，测试用假的 `$` 直接跑）：只管 `~/.claude/sched/config.json` 里登记的、`CLAUDE_JOB_DIR` 自己的那个 job，其他会话什么都不做；`MOD_VERSION` 是版本标记 |
| `mod/hooks/decide.mjs` | 交不交提示（`decideSubmit`）、清不清上下文（`decideClear`）的纯函数，`test/sched.test.js` 测试 |
| `install.mjs` | 登记：`--add <job ID> <待办档> [交接档]`、`--boot <job ID> <开机提示|off>`（清空以后交一次）、`--remove`、`--status`。会话开着时登记也行，Mod 每分钟重读一次登记档。**已经登记在叫醒 hook 的 job 会被拒绝**；反过来，`scripts/wake/install.mjs --add` 也拒绝已登记在这里的 job |
| `revive.mjs` | 登记在这里的 job 被收回（没固定、闲满 60 分钟）时叫回来（#547 Fable 7379620913）。不在 `claude agents --json`（不带 `--all`）里、待办有能做的行、没暂停，先等 2 分钟宽限（刚 stop 就 resume 会开副本），动手前再查一次，再从 `state.json` 的 `cwd` 用**完整 sessionId、不带参数** `claude --resume <sessionId> --bg "<开机提示>"`（存着的参数带 `--plugin-dir`，Mod 一起回来）。叫了还不在就退避 5、10 分钟再叫，连着 3 次失败就停手、记一行，看到它回来才重新算。`state.json` 是 `stopped`（有人 `claude stop`）或有暂停档，就不叫。记录 `state/<job>/revive.log`。`--once` 看一次，`--every <秒>` 一直看：由一个会在线的会话（主开发 37d64872）放在背景跑，写进它交接档的开机步骤。维护者固定以后留着当后备 |
| `reload.mjs` | 换版以后逐个重开登记的 job（「换新版本」第 4–5 步写成程序，#547 Fable 7459042726）：已换上、欠着额度接续的跳过；放暂停档 → 闲满 30 秒才 stop → 不在列表再用 state.json 的完整 sessionId 不带参数 resume → 见到 `mod=<版本>` 删暂停档；45 分钟等不到闲就删暂停档跳过。**待办档没有能做的事就连提示也不带**（`--resume <sid> --bg` 后面什么都不加：只载入新版、不调用模型，之后交不交由 Mod 照待办决定；2026-12-08 一次性 haiku job 实测：同一个 job ID、停在「idle — send a prompt to start」，对话记录没多一条助手消息；`claude respawn <id>` 也一样不调用模型）记录 `~/.claude/sched/reload-<版本>.log`，`--inbox <待办档>` 结束时写一行 |
| `collector.ps1` | 不依赖会话的收集器：每 10 秒跑一次 `watch-github.ps1 -Once`，失败或 GraphQL 额度用完就退避；在 StateDir 放 `stop` 档就停。第 3 阶段才用，现在各窗口照用自己的监看。要用 `Start-Process` 起：A4(b) 实测，这样起的不随会话结束 |

## 载入

**用户级插件（2026-12-04 起用这个，维护者本人同意，#519）**：装一次，以后每个会话都载入，迁移不用开副本，固定也保留。

```powershell
# marketplace 放固定的地方（不放工作树：工作树会删）。取自 origin/main
git archive -o market.tar origin/main scripts/sched/.claude-plugin scripts/sched/mod   # 解开后把 scripts/sched 复制成 ~/.claude/sched/market
claude plugin validate ~/.claude/sched/market/mod      # 「Validating hooks」那段不能有 ✘
claude plugin marketplace add ~/.claude/sched/market --scope user
claude plugin install wake-sched@jingshan-sched --scope user
```

- 已经在跑的 job 要重开才载入：先放暂停档，`claude stop <job>`，等它从不带 `--all` 的 `claude agents --json` 消失，再从 `state.json` 的 `cwd` 用**完整 sessionId、不带参数** `claude --resume <sessionId> --bg "<开机提示>"`。job ID 不变，固定也还在。
- 2026-12-04 一次性 job 实测：(a) 新 job 会载入；(b) stop 后不带参数 resume，同一个 job ID，Mod 还在（`respawnFlags` 里没有 `--plugin-dir`，是靠用户设定载入的）；(c) 没登记只写一行 `unregistered: not-registered…`；(d) 没有 job 的普通会话（`claude -p`，没有 `CLAUDE_JOB_DIR`）17 秒正常结束，`sched/state` 下什么都没多；(e) 同时带 `--plugin-dir` 的 job 也只载入一份（`mod.log` 只有一个实例）。
- **换新版本**：把新的 `mod/.claude-plugin/plugin.json` 的 version 加 1（改 `mod/` 的 PR 就要加，同时换 `MOD_VERSION`、在 `test/sched.test.js` 的 `MOD_RELEASES` 尾加一行，测试会查；#610 漏了，version 一样 `plugin update` 不换），复制进 `~/.claude/sched/market/mod`，`claude plugin marketplace update jingshan-sched`、`claude plugin update wake-sched@jingshan-sched --scope user`，再重开各个 job（载入的是 `~/.claude/plugins/cache/` 里那份复制）：**只装用户级插件的 job 闲着也不会自己换版**（#567、#610 两次实测，100 秒内都没有；带 `--plugin-dir` 的下一次闲下来会自己换上，只是观察），用 `reload.mjs` 重开，然后照下面「换新版本」第 5–7 步核对。会话不能停自己，要分离执行；先 `--dry` 只读看一遍：

  ```powershell
  node scripts/sched/reload.mjs <MOD_VERSION> <job>… --dry
  Start-Process node -ArgumentList '<仓库>/scripts/sched/reload.mjs','<MOD_VERSION>','<job>',…,'--inbox','<自己的待办档>' -WindowStyle Hidden
  ```

  2026-12-06 换 547-bgwait：5 个 job 各 7 秒左右换好，job ID 不变（#547 7459042726）。
- 退回：`claude plugin uninstall wake-sched@jingshan-sched --scope user`，再 `claude plugin marketplace remove jingshan-sched`，然后重开 job。
- **会话自己迁自己**（2026-12-03 窗口1 前端 aa8ed493，#547 7393040461）：`claude stop` 会把下指令的会话一起停掉，所以 stop → 等它从 `claude agents --json` 消失 → resume → 等 `mod.log` 的 `registered` 再删暂停档，这几步写成一个 PowerShell 脚本，用 `Start-Process powershell.exe -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File',<脚本> -WindowStyle Hidden` 分离起动；脚本先等 `state.json` 的 `tempo` 连续 20 秒不是 `active`（这一轮写完 `result:` 结束）再 stop。实测 stop 到 resume 5 秒，resume 后 1 秒 `registered`，背景程序都还在。**脚本里有中文就存成 UTF-8 带 BOM**：Windows PowerShell 5.1 读不带 BOM 的 `.ps1` 照系统代码页解，中文字串把引号吃掉、整个脚本解析失败，分离起动时一行都不跑、也不留错误（第一次就是这样）；先用 `[System.Management.Automation.Language.Parser]::ParseFile` 查过没有解析错误再起动。找 `registered` 要找 `] registered: `，不然 `unregistered` 也会对上。
- 2026-12-04 主开发 37d64872 照这个办法迁好了（#547）：stop 到 resume 2 秒，resume 后 1 秒就写了 `registered`。会话用 `run_in_background` 起的背景程序（watcher、quota-waker、revive）经过 stop + resume 都还在，不用重开。

下面 A、B、`--plugin-dir` 几种办法是装用户级插件之前用的，留着当退路。

**先看 job 的起动目录**：插件设定按 job **起动时**的目录读（`~/.claude/jobs/<id>/state.json` 的 `cwd`），不按后来 `EnterWorktree` 进去的工作树读（`claude agents --json` 显示的是工作树）。A4(e)、A4(e2) 实测：在主 checkout 起动、再进工作树的 job，只在工作树里做 local 安装，不管从哪里 resume 都载不进来。

**已经在跑的 job，起动目录就是它自己的文件夹（A4(d) 实测）**：在那个文件夹用 local 范围装，再不带参数 resume。job ID、sessionId、原来的参数都不变；不碰 `~/.claude/settings.json`，也不碰任何内部状态档：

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
- 起动目录是主 checkout（`C:\temple\jingshan`）的 job **不要用这个办法**：装在那里，从主 checkout 起动的每个会话（维护者自己的、前端、总经理）都会载入，等于常驻设定，要维护者本人同意（Fable 7359848689）。改用下面的 B。**用户级（`--scope user`）范围更大**：维护者自己开的会话也会载入，一样是常驻设定，要维护者本人同意，转达的不算（#519 7379620084）；2026-12-04 维护者本人已同意，见上面。

**已经在跑的 job，起动目录是主 checkout（办法 B，第 2 阶段 Fable 用的，2026-12-02 实测）**：接受开出副本。
1. 把 `origin/main` 的 `scripts/sched/mod` 复制到固定的地方：`git archive -o mod.tar origin/main scripts/sched/mod`，解开后放到 `~/.claude/sched/mod-<main 短号>/`，再跑 `claude plugin validate`。不要指向主 checkout 或工作树：那边会切分支，Mod 会跟着变或不见。`--plugin-dir` 读的是这个文件夹本身，不是 cache。
2. `node scripts/wake/install.mjs --remove <job>`，然后从 PowerShell `claude stop <job>`，等它从不带 `--all` 的 `claude agents --json` 里消失。
3. 在起动目录，从 PowerShell 跑 `claude --resume <sessionId> --bg <state.json 的 respawnFlags，一个都不能少> -n "<名字>" --plugin-dir <上面的复制> -- "<开机提示>"`。少了 `--permission-mode`，副本会卡在权限提示上；少了 `--model`，会变成默认模型。
4. CLI 回 `backgrounded · <新 job ID> · <名字>`。这次 sessionId **没变**，新 job ID 就是 sessionId 的前 8 位。用这个 ID `node scripts/sched/install.mjs --add <新 ID> <待办档> <交接档>`；Mod 每分钟重读登记档，先开再登记也接得上。
5. 用只读方式看新 job 的 `state.json`，确认 `respawnFlags` 带着原来的参数和 `--plugin-dir`，以后不带参数 resume 也会带着 Mod 回来；再看 `mod.log` 有 `registered`。
6. 旧 job 只 stop、**不要 `rm`**：`rm` 会把它的工作树一起删掉。
   - **核对旧 job 的后台进程**：2026-12-02 Fable 那次，`claude stop c57b1269` 以后，它的监看和 12 个闹钟（一共 39 个 bash 进程）都还在跑（Fable 7360337641），和 A4 记的「晚大约 10 秒会停掉」不一样。
   - 它们的 `CLAUDE_JOB_DIR` 还指着旧 job：监看会去叫醒已经停掉的旧 job，闹钟看的也是旧 job 的状态。
   - 新 job 开机以后，按 `CLAUDE_JOB_DIR` 或命令列找出旧 job 起的进程，全部停掉，再在新 job 里重开。
7. **pin 要维护者在 agent view 按 Ctrl+T**，AI 不能代按。旧 job 的固定不会跟过来（2026-12-02 Fable 那次维护者固定的是旧的 c57b1269，副本 8f2d7f4f 清空后闲 60 分钟就被收回，Fable 7375464283）；`--add`、`--status` 会只读 `~/.claude/jobs/pins.json`，没固定就印「未固定」。固定之前，副本闲 60 分钟就会被收回，Mod 也跟着停；所以每次醒来看它还在不在，不在、又有点名时，就不带参数 resume。

**换新版本（已经在跑 Mod 的 job，例如试点 `8f2d7f4f`）**：不要换 `--plugin-dir` 的路径（换路径要带参数 resume，会开出副本、丢掉 pin、换 job ID）。照原来的路径换内容：
- **换完不一定要 stop/resume，会话可能自己重新载入**（2026-12-03 #567 换版实测，原因没查证）：21:31:11 新档放进 `mod-a08e73a` 和 `market/mod`，21:31:19.2 `claude plugin update … --scope user` 生成 cache 的 0.1.1，21:31:19.8 闲着的 8f2d7f4f（`--plugin-dir mod-a08e73a`）就写了 `registered: mod=547-settled` + `session.start`，没被清空（上下文还在，Fable #547 7392962990），也没 stop / resume。离 `plugin update` 0.6 秒，多半是插件更新触发的热载入。只用用户级插件的 37d64872 没有重新载入：之后闲了 1.5 小时（21:35:55 → 23:08），`mod.log` 一直只有旧版的登记，23:09 stop + 不带参数 resume 才换成新版。所以**用户级插件的 job 要做第 4 步**；`--plugin-dir` 的 job 先看 `mod.log`。所以第 1–3 步做完、`plugin update` 以后先看 `mod.log`：新版的 `registered` 出现了就不必做第 4 步；没出现才做第 4 步。第 5、6 步（核对、退回）照样做。
- 会话不能停掉自己：要第 4 步的话，用分离执行的脚本（`Start-Process node`）放暂停档，等它闲下来再 stop、不带参数 resume，等 `registered` 再删暂停档。**闲没闲要看 `mod.log` 最后一行 `session.state`**（是 `idle`、而且已经闲满 30 秒），不要看 `claude agents --json` 的 `status`：会话有背景程序时它一直是 `busy`。2026-12-03 21:34 的重开脚本就是拿它判断，等了 10 分钟放弃，暂停档留着，Mod 停交了 1 个半小时，那段时间的点名都没交出去。所以等不到的时候，脚本要删掉暂停档再退出，或者把等待放长；暂停档留着不管，Mod 就一直不交。
1. `git archive origin/main scripts/sched/mod` 解到暂存文件夹，确认 `scheduler.mjs` 的 `MOD_VERSION` 是要的版本，**再跑 `claude plugin validate <暂存文件夹>`**：「Validating hooks」那段不能有 ✘（只有 README、LICENSE、icon 那几条「plugin directory」的问题不算）。引擎拒绝载入时 `mod.log` 一行都不会写，看不出来（#549）；
2. **先备份**：把 job 正在用的 Mod 文件夹（`state.json` 的 `respawnFlags` 里 `--plugin-dir` 那一个，只读看）整个复制一份到旁边（例如 `mod-a08e73a.bak-<日期>`）；
3. 再把新的档放进那个文件夹（引擎自己生成的 `.claude-plugin/types/` 留着无妨）；
4. （第 4、5 步可以用 `reload.mjs` 自动做，见上面「载入」的「换新版本」）**先放暂停档** `~/.claude/wake/state/<job>/pause`（`revive.mjs` 看到就不叫回来，Mod 看到就不交、不清；登记照样会写 `registered`），再趁会话闲着 `claude stop <job>`，再从 job 原来的起动文件夹（`state.json` 的 `cwd`）不带参数 `claude --resume <sessionId> --bg "读交接档开机"`（不带参数才是同一个 job）；
5. **1 分钟内** `mod.log` 要出现 `registered: mod=<新版本> job=<job>`（或 `session.start mod=<新版本>`）；旧版的这两行没有 `mod=`。看到了才删暂停档。
6. **看不到就退回**：备份换回原来的文件夹，再 stop、不带参数 resume，确认旧版的记录又出现，然后在 #547 留言（原因、`claude plugin validate` 的结果）。2026-12-03 547 版就是少了第 5、6 步：载入器拒绝了，`mod.log` 一行都没有，也没人发现。
7. 照「载入」B 第 6 步核对旧进程留下的后台命令。

**新开的 job**：`claude --bg --plugin-dir <仓库>/scripts/sched/mod -n <名字> "<开机提示>"`。参数存在 job 里，`--resume` 会带回来（实测）。

- 暂停：和 hook 共用 `~/.claude/wake/state/<job>/pause`，有这个档就不交、不清（人工暂停不会被复活）；`revive.mjs` 看到也不叫回来。
- **要故意停一个登记在 `sched/config.json` 的 job**：先放暂停档，或者先 `node scripts/sched/install.mjs --remove <job>`，再 stop（#555 Fable 7379932427）。`state.json` 的 `stopped` 只挡得住一部分：82b82bf1、7f2ad913 是做事时被 stop 的，写了 `stopped`；**闲着（`done`）的 job 被 `claude stop`，`state.json` 还是 `done`**（2026-12-04 一次性 job 7575396e 实测），和被收回的（e5b1ffdf）分不出来。所以要故意停，**一定要先放暂停档或 `--remove`**，不然 2 分钟后会被 revive 叫回来。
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
- 上一轮做完以后，待办和那时一模一样，而且还在退避期内。连续一样就加倍：5、10、20 分钟……最长 60 分钟；待办一变就重来。「那时」是那一轮结束（`session.state` 变 `idle`）那一刻的待办，在事件里读，不是交提示时的（2026-12-06 以前比的是交的时候：那一轮改了那一行的字，Mod 马上又交一次，c0d35414 13:29:13，#547 7458556199）。
- **`bg-wait`**：最近一轮（不管是不是 Mod 交的）结束时，它开的后台命令还在跑（job `state.json` 的 `fan`：每个后台命令有 `id`、`startedAt`，做完就消失；`startedAt` 早于那一轮的不算，长期跑的监看不会被当成在等），而且待办和那一轮结束时一样：不交，等后台命令做完会自己叫醒会话（c0d35414 12-06 13:29–13:44 等 20 分钟的测量时交了 3 次，每次 7–14 秒、上下文 22–24 万）。待办一变、欠的 `resume` 到期、清空后的 `boot` 照交；一个后台命令最多等 60 分钟（`bgWaitMaxMs`），命令没了、超过 60 分钟就回到上面的退避（通知丢了也不会卡住）。前几轮开的、还在跑的也接着等。会话自己还是应该照 CLAUDE.md 把在等后台命令的那一行改成「等：」，`bg-wait` 只是忘了改时的保险。已知限制（未实测）：一轮里重开了长期监看（例如监看出错以后），又留着别的没动的能做的事，那件事最多晚 60 分钟才交（以前是 5 分钟退避）；分不出监看和测量，所以靠上限兜底。

**欠的一次**（`owed`，写在 `~/.claude/sched/state/<job>/owed.json`，#547）：开机读回来；交了要真的跑过一轮（看到 busy、又回到 idle）才删，交失败、交了 120 秒没变 busy 都留着、下一次再交。
- `resume`：一轮结束时某项额度 ≥ 100%（那一轮可能被打断），到 `resetsAt` 以后交「额度恢复了，接着做被打断的事」；没给 `resetsAt` 就 30 分钟以后。不管那一轮是不是 Mod 交的都算。欠着的时候每一圈只读一次 job 的 `state.json`（只读，不写）：那一轮开始以后 `state` 已经是 `done`，就是那一轮照约定写了 `result:` 才结束、只是额度刚好到 100%，删掉 `resume`、记 `resume skipped: last turn settled`，不交、也不挡清空；读不到、读不懂、`working`、`blocked` 都照旧欠着（#549 Fable H）。
- `boot`：清空以后，登记里有开机提示（`--boot`）就欠一次；**待办有能做的事才交**，开机提示放在那次提示的最前面（不受退避限制）。只剩「等：」就不交、不调用模型（#547 E）。

**清上下文**（维护者 2026-12-03 10:43 / 11:04，#547；有待办那条照 Fable 7389813378；照缓存定照 Fable 7532100071）：共同条件是没暂停、上下文 ≥ 6 万、真的闲着（idle、不在等审批）、没有交了还没跑的提示、**没有欠着 `resume`**（一轮被额度打断，接续还没跑完：那一轮做到一半，进度可能只在上下文里，#549 Fable G）。照缓存定：闲着不发请求、留着上下文不花钱，缓存 1 小时才失效，所以缓存还在（闲不到 50 分钟）、不到 25 万就不清，只有「先清再交」例外：
- **≥ 15 万、Mod 交的那一轮跑完、待办有能做的事**：上一轮写了 `result:` 或 `needs input:` 收尾，就马上清（`clear-settled`），不等 60 秒；清完照 E 交一次开机提示，待办放在最前面。有待办时 Mod 闲 5 秒就交，60 秒永远等不到（2026-12-03 37d64872 在 21.5 万一直没被清）。「收尾」是 job 的 `state.json` 是 `done` 或 `blocked`（写了 `needs input:`，CLAUDE.md 一样要求先把进度写进 Issue 或交接档；2026-12-05 c0d35414 每轮都是 `blocked`，上下文 18.6 → 25.6 万一直没清，#547 7458556199。`resume` 那边照旧只认 `done`：额度打断的那一轮可能被标成 `blocked`，而且欠着 `resume` 本来就不清），`updatedAt` 晚于「这次闲下来 − 30 秒」（`settleGraceMs`）。实测 52 轮（37d64872、8f2d7f4f 的 `mod.log` 对 `timeline.jsonl`）：最后那笔 `done` 都比 Mod 看到 idle **早** 0.1–9 秒，没有晚的，所以不能拿闲下来那一刻比。上一轮没收尾（`working`、`blocked`、读不到）就照旧交、不清（`items-not-settled`）：那一轮可能做到一半。为什么这里不等：清一次多花约 3.8 万折算，之后每个请求省约 1 万，约 4 个请求回本；一件待办平均约 10 个请求（17–18 点 125 个请求、13 轮，Fable 7532100071）。
- **≥ 25 万、待办没有能做的事**：真的闲满 60 秒就清（`clear`，接近上限，到断点就清），不看 `state.json`。15 万–25 万的原来也照 60 秒清，2026-12-08 拿掉（Fable 7532100071），改走 50 分钟那条。
- **上一轮不是 Mod 交的**（人在会话里打字、后台通知；Mod 刚起来、还没看到一轮结束的也当不是，#546 Fable 7525943431）：不到 25 万（`handoffTokens`）不先清再交，待办来了照旧交；照下面那条收尾了、闲满 50 分钟才清。缘由：有人一问一答时每一轮都写 `result:`，原来过了 15 万闲 60 秒就清，下一句就到了空会话（2026-12-08 维护者问额度时说「不要 clear」）；缓存留 1 小时，这段时间保留不花钱、上下文也在。25 万以上照旧（到断点写交接再清）。「Mod 交的」是交了提示、看到 busy 的那一轮结束（`outstanding.sawBusy`）；`mod.log` 的 `auto clear` 那行记 `by=mod` / `by=other`。
- **其余：6 万–25 万（`clear-idle`，#547 7518336706；15 万–25 万照 Fable 7532100071 也走这条）**：只在长时间闲着时清：上一轮收尾（同第一种的 `done` / `blocked`）、真的闲满 50 分钟（`idleClearMs`；6 万是 `idleClearTokens`，都可以在登记档的 `cfg` 改）。缘由：Mod 原来只在 15 万以上清，前端 11 万闲过夜，醒两次整段重写缓存 85.9k、89.1k，占全部缓存写的 68%。为什么是 50 分钟、不是 5–10 分钟：清空不调用模型，什么时候清都不花钱，花钱的是缓存过期（1 小时）以后醒来；1 小时内醒来（CI、评审、点名常常几分钟就到）读缓存便宜、上下文也在，所以等到快过期才清，留 10 分钟余量。为什么是 6 万：清空后开机固定的一段约 4.2 万，再低清了也省不了多少。不看待办：待办有事时 Mod 5 秒就交，闲得了 50 分钟的是交不出去（额度用完、退避、等后台命令），醒来时缓存一样过期（#547 7518632924）；清完照 E 交开机提示。用定时器、不在交提示时才清：后台命令做完、有人打字、resume 这些叫醒都不经过 Mod。没收尾（`working`，例如做到一半）不清（`idle-not-settled`）。闲够了才读 `state.json`。
- **一轮中间过了 15 万 / 25 万：插一句**（`notice`，#546 ②B，Fable 7519404113）：会话 `busy`、没暂停、不在等审批时，`usage` 过了 `clearTokens`（15 万）就用 `$.prompt.submit({text, wait:false})` 插一句，进正在跑的那一轮（跑着的工具调用之后），不另开一轮；过了 `handoffTokens`（25 万）再插一句。话照 CLAUDE.md「额度第一」写：到下一个自然的断点先把进度（25 万：交接）写进 Issue / 交接档，还要接着做的留成待办一行，再写 `result:` 收尾，Mod 会先清再交；不叫它马上停。每过一次线只插一次，掉回 15 万以下（清空、压缩）才重新计；刚清过、`usage` 还报清空前的数字时不插。闲着不插：`wait:false` 碰上闲着的会话会另开一轮（类型定义「may wait to start the next turn」），等于多叫一次模型。插失败只记一行、不重试。`mod.log` 记 `notice level N inserted`。
- **开机提示报交接档大小**（#546 ④）：清空以后交的开机提示，登记的交接档超过 4 KB（`handoffWarnBytes`）就在开机提示后面加一句「交接档 N KB，超过 4 KB：先精简，只留现状和下一步，历史放 Issue」；没超过、读不到、没登记交接档都不加。

不看交接档的修改时间：每一轮结束之前进度已经写进 Issue 或交接档（CLAUDE.md），Mod 不检查。
清过以后 `usage` 还会报清空前的旧数字，所以要等跑过一轮（busy → idle；在 `session.state` 事件里记，清空后 2 秒内的 busy 是清空命令自己的、不算）、数字也和清空时不一样，才会再清；不拿时间往后推。
清的时候先用 `$.command.run({command:'clear'})`，不行再用 `$.session.load({messages:[]})`。

**登记每分钟重读**（#547 A）：登记档读不到、读不懂、job 被 `--remove`，都当成没登记：不交、不清，交了还没跑的那一次丢掉，`mod.log` 记一行 `unregistered: <原因>`。

**清空不会停掉后台命令**（A4(c) 2026-12-02 实测）：会话里用 `run_in_background` 跑的循环，在 `command.run({command:'clear'})` 以后照写不误（26 秒内 7 → 13 行），上下文 59,413 → 33,828，`boot` 5 秒后交了一次、只交一次。所以清空以后不用重开监看和闹钟，`boot` 可以不设。`claude stop` 会停掉后台命令，但晚大约 10 秒。

## API（Claude Code 2.1.334 的类型定义，实测用到的）

- `$.prompt.submit({text, asUser?, wait?, consent?})` → `{text, context?, origin?}` 或 `{drop}`。默认等会话闲了才进去；`wait:false` 是插进正在跑的那一轮。
- `$.session.usage()` → `{startedAt, context:{tokens?, window, percent?}, rateLimits:[{kind, percentUsed, resetsAt?}], cost?}`。
- `$.session.info().state.status` 是 busy / waiting / idle，`waitingFor` 说明在等什么；另外也有 `session.state` 事件。
- `$.session.load({messages:[]})` 会清空。文档说「终端以外会拒绝」，但后台 job 的 surface 是 `terminal`，实测能用。`$.command.run({command, args?})` 会等会话闲了才跑。
- `$.env.get('名字')`：名字必须写成字面字串（validate 会把它们列出来）。`$.fs.read / write / stat（mtimeMs）/ exists / remove`，`$.clock.now / every`。
- 环境里没有 Node：只能 import 插件文件夹里的档，不能写 `import()`。带 `$` 的辅助函数要写成文件顶层的 function 声明，否则过不了 validate。检查：`claude plugin validate scripts/sched/mod`（LICENSE、图标只是插件目录上架才要求的，不影响）。

## 踩过的坑

- **从 Claude Code 的 PowerShell 工具跑 `claude -p` 会一直卡着**（2026-12-04，停用插件也一样，跟 Mod 无关）：改在 Git Bash 跑，接上空的 stdin：`claude -p … </dev/null`。
- **环境变量 `CLAUDE_CODE_PLUGIN_DIRS` 载入的 Mod，resume 以后就没有了**（2026-12-03 一次性 job，#547 7379558347）：起 job 时设这个变量，Mod 会载入，没登记时只写一行 `unregistered: …`；可是变量不存进 `respawnFlags`、`providerEnv`，stop 以后不带参数 resume（或被收回再叫回来），job ID 还是原来的，Mod 却没了。不能拿它代替 `--plugin-dir`。
- **`--resume` 要给完整的 sessionId**：只给 8 位的 job ID（例如 `df981deb`）会开出副本（新的 job ID），CLI 会印 `started a copy of that conversation as …`。完整的 sessionId 在 `state.json` 的 `sessionId`，或 `claude agents --json`。
0. **`$` 不能传给 import 进来的函数**（2026-12-03，547 版换上 8f2d7f4f 以后 `mod.log` 一行都没有）：`claude plugin validate` 报 `$ itself is passed as an argument`，引擎拒绝载入整个 Mod。同一个档里的函数它追得到（旧版 `log($, …)` 可以）。所以 `register.ts` 组一个 `io`，每个方法直接写 `$.名词.方法(...)`，`scheduler.mjs` 只收 `io`。`$.env.get` 也只收字面的名字。`test/sched.test.js` 有静态检查。
1. 在 Git Bash 下跑 `claude --resume … --bg "/clear"`，MSYS 会把 `/clear` 改写成 `C:/Program Files/Git/clear`，当成普通提示送进去。要从 PowerShell 跑，或者加 `MSYS_NO_PATHCONV=1`。
2. `claude stop` 刚返回就马上 `--resume`，会回「还在跑」，另开一份副本。resume 之前要等不带 `--all` 的 `claude agents --json` 里没有那个 job 了，才算停好（带 `--all` 时 state 一直是 done，看不出停没停；#444 A4 2026-12-02 实测）。
3. **给已有的后台 job 在 resume 时加参数（例如 `--plugin-dir`），不会改那个 job，而是开出一份副本**：job ID 换新（2026-12-02 Fable 那次 sessionId 没变，新 ID 是 sessionId 的前 8 位），名字、模型、权限模式这些原来的参数也没了（模型会变成默认的）。原来的参数存在 `~/.claude/jobs/<id>/state.json` 的 `respawnFlags`；不带参数 resume 才会接着原来那个 job（#444 A4 2026-12-02 实测）。要给已有的 job 加上 Mod，看「载入」：起动目录是它自己的文件夹，就用 local 安装再不带参数 resume；起动目录是主 checkout，就用 B，带全部原来的参数开副本；**不要改** `state.json` 这类内部未公开的状态档（维护者 2026-12-02，#444 7355369177）。
4. 改 Mod 档会热重载；但会话卡在等权限时不会重载，推迟到什么时候没查清。

## 分阶段（同一时间只换一个窗口）

1. **第 1 阶段**（这一版）：程序、决定函数和测试、两套登记互斥、README、DECISIONS。两项实测已经做完（#444）：(a) resume 时加参数会开出副本，不能这样换（**不要改** `~/.claude/jobs/*/state.json` 这些内部未公开的状态档，维护者 2026-12-02 18:55 决定，#444 7355369177）；(c) 清空不停后台命令；(d) local 范围安装再不带参数 resume 可行（见「载入」）。(b) 用 `Start-Process` 起的收集器，停掉起它的会话以后照样在跑（停掉后 37 秒又跑了 7 次），放 `stop` 档就退出。
2. **第 2 阶段**（2026-12-02 开始）：拿 Fable 试点。原 job `c57b1269` 是在主 checkout 起动的，local 安装载不进来（A4(e)），所以照「载入」的 B 做（Fable 7359848689、7359988505）：新 job `8f2d7f4f`，Mod 复制在 `~/.claude/sched/mod-a08e73a`。旧的 `c57b1269` 已停、没有删。等维护者 Ctrl+T 固定，再观察 24 小时；有空叫或重复叫就退回 hook（`sched --remove 8f2d7f4f`、`wake --add 8f2d7f4f <待办档>`）。结果写在 #444。
3. **第 3 阶段**：合并成一个收集器（不随会话结束，每个身份一个队列）。
4. **第 4 阶段**：审计复核记录以后才退旧机制。

**还没验的**：真的用完额度再恢复、local 安装再 resume 以后 pin 还在不在（实验 job 没 pin）、B 的副本固定以后能不能一直留着、等权限时的热重载。
