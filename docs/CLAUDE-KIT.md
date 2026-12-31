# 省额度 + 不停工 + 叫醒：可以带到别的项目的一套（#444、#446）

静山寺 2026-12-01～03 为 Claude Code 长期后台会话做的方法。整理在这里，别的项目可以直接复用，不用重新研究、试错。
**来源以本仓库为准**；改进照样提 PR 改这里，再用导出脚本带到别的项目。

```
node scripts/kit/export.mjs <别的项目的文件夹>   # 按原来的目录结构复制（--list 只列档）
```

只用 Node 标准库和 PowerShell 5.1 + `gh`；在原生 Windows、Claude Code 2.1.334 实测过。macOS / Linux 没测（标了【未验】的同样没测）。

## 里面有什么，现在的状态

| 部分 | 档 | 状态 |
| --- | --- | --- |
| 输出缩减 | `scripts/quiet.mjs`；`package.json` 加 `"test:q": "node scripts/quiet.mjs --name test -- <原来的测试命令>"` | **在用**。成功只印一行，失败只印失败的测试；结束码照传，完整记录存档。全套测试印出来的从 68 KB 降到 153 字 |
| 待办驱动的叫醒 hook | `scripts/wake/*.mjs`（`install.mjs` 装进 `~/.claude/settings.json`） | **在用**：stop-guard（还有能做的就不让这一轮停）、idle-rewake（闲满 N 分钟、额度恢复后叫醒） |
| 自动清上下文 | `scripts/wake/auto-clear.mjs`、`boot.mjs`（`claude stop` + `claude --resume <原 session id> --bg "/clear"`） | **停用**（#547）：`--clear` 只能关、不能开；自动清只留 Mod 调度一套（`scripts/sched/`，照缓存定：15 万以上、待办有事、上一轮收尾就先清再交；25 万以上待办没事闲满 60 秒清；其余 6 万以上收尾了、闲满 50 分钟才清；不看交接档；清空后有能做的事才交开机提示） |
| Mod 调度 | `scripts/sched/`（`claude --bg --plugin-dir scripts/sched/mod …` 载入，不改 settings；`scripts/sched/install.mjs` 登记，和 hook 互斥） | **第 1 阶段**（#444 7358748435）：5 秒看一次待办、忙闲、额度和上下文，只在该叫的时候交一次提示；上下文过门槛时自己清。决定函数 `decide.mjs` 附测试。分阶段替换 hook，见 `scripts/sched/README.md` |
| 任务收集器 | `scripts/watch-github.ps1`（GitHub 点名 → 待办档；每 10 秒一轮，维护者 2026-12-31 定，原来 300 秒；一份每小时最多 REST 1,440 次、GraphQL 720 点；连续失败退避到 30、60 秒）、`scripts/sched/collector.ps1`（不依赖会话，每 10 秒跑一次，失败或额度用完就退避） | 监看**在用**；收集器实验通过。点名规则（`$FrontNames`、`$ServerNames`、收件人 ID，以及没有标头的照仓库投的 `$FrontBare`、`$ServerBare`）是静山寺的，搬过去要改 |
| 备用闹钟 | `scripts/watch-guard.ps1`（每分钟看一次、不用额度；监看停了，或会话闲着而待办有能做的事，满 K × 30 分钟就结束，结束就叫醒会话；K = 1…12 各开一个） | 前端窗口**在用**（#541：只剩「等：」时不响）；用法写在档头 |
| 量额度花在哪 | `scripts/quota/`（`dump.mjs` → `fit.mjs` → `report.mjs`、`carry.mjs`；只读本机的会话记录和 Mod 日志，结果留在本机） | **在用**（#546）：按会话、模型、上下文大小、这一轮是什么引起的分；用 Mod 日志里的真实周额度百分比量每种模型的倍数（2026-12-08：Fable 约是 Opus 的 5 倍，估）。量法、局限、上次的结论见 `scripts/quota/README.md` |
| 测试 | `test/wake.test.js`、`test/sched.test.js`、`test/quiet.test.js`、`test/quota.test.js`、`test/kit-export.test.js` | 跟着导出 |

## 搬到新项目

1. `node scripts/kit/export.mjs <新项目>`，在新项目跑 `node --test test/wake.test.js test/sched.test.js test/quiet.test.js test/quota.test.js test/kit-export.test.js`。
2. `package.json` 加 `test:q`（见上表）。
3. 叫醒：每个 job 只选一种。Mod 调度见 `scripts/sched/README.md`；用叫醒 hook 的话（整台机器装一次，已装就跳过）：`node scripts/wake/install.mjs`；每个后台会话登记一次：`node scripts/wake/install.mjs --add <job ID> <待办档> [分钟]`。job ID 就是 `CLAUDE_JOB_DIR` 的最后一段。`--status` 看状态，`--remove` / `--uninstall` 撤。改的是常驻设定，要机器主人本人同意。
4. 用 GitHub 派任务的话，改 `watch-github.ps1` 的 `-Repo` 和点名规则，再用 `-Names`、`-StateDir`、`-PendingPath` 跑；不用 GitHub 的话，直接往待办档写。
5. 把下面的规则贴进新项目的 CLAUDE.md，路径和门槛照新项目改。

## 规则模板（贴进 CLAUDE.md）

```markdown
**工作连续性优先：有能做的事就不停。** 每个后台会话登记一个待办档，一行一件，只放现在就能做的事；
在等的（审批、CI、别人回答）写成 `等：` 开头，做完删掉那一行。空行、`#` 开头的是注解（`#123` 这种以编号开头的算任务）。等一个 PR 合并或评审时，在 `等：` 行里写它的编号（私有仓库 `#561`，前端仓库 `front#116`，不加空格）：监看把这些 PR 的合并、关闭、评审写进待办档，标题不是【Claude Code】开头的（第二级 PR、别的窗口的 PR）也报（#561 合并后没人叫醒、闲了 70 分钟）。

**上下文照大小清，不照任务数清：**
- 不到 15 万 token 不清；过了 15 万，在下一个自然的断点清（PR 开了、等 CI、一件事做完）。
- 过了 25 万：先把交接（手上的事、做到哪、下一步、后台命令怎么重开）写进交接档，再清。
- 要长时间闲着：先存交接、清了再闲着（缓存只留 1 小时，闲久了带着大上下文醒来最贵）。有 Mod 调度的照常收尾就好，它在缓存快过期时（闲满 50 分钟）替你清；不要一闲下来就清，1 小时内醒来读缓存比重新开机便宜。

**平常就省：** 读档只读要的那一段；命令输出限行数；互不相干的命令放在同一步发；
大范围搜索交给子代理，只拿结论回来；跑测试用 `npm run -s test:q`，别的长输出命令用 `node scripts/quiet.mjs --name 名字 -- <命令>`。

**模型和交接档：** 贵的模型同样的用量耗的额度是几倍（用 `scripts/quota/fit.mjs` 量自己的）；派子代理不指定比自己贵的模型，查文档、搜索用便宜的。
交接档、进度档不超过 4 KB，只留现状和下一步，历史放 Issue：清空后每次都要整段读。
```

## 踩过的坑（照着避开）

- **待办档**：`#444 实测` 这种以编号开头的行一开始被当成注解，算成 0 件，后来改了（`todo.mjs`，`#` 后面接数字的算任务）。
- **闲满 60 分钟，后台会话的进程会被收回**（背景的叫醒程序还活着）。所以叫之前先看进程在不在，不在了就用 `--resume` 叫回来。
- `claude stop` 刚返回就马上 `--resume`，会回「还在跑」，另开一份副本。resume 之前要等不带 `--all` 的 `claude agents --json` 里没有那个 job 了，才算停好（带 `--all` 时 state 一直是 done，看不出停没停；#444 A4 2026-12-02 实测）。
- **给已有的后台 job 在 resume 时加参数（例如 `--plugin-dir`），不会改那个 job，而是开出一份副本**：job ID 换新（2026-12-02 Fable 那次 sessionId 没变，新 ID 是 sessionId 的前 8 位），名字、模型、权限模式这些原来的参数也没了（模型会变成默认的）。原来的参数存在 `~/.claude/jobs/<id>/state.json` 的 `respawnFlags`；不带参数 resume 才会接着原来那个 job（#444 A4 2026-12-02 实测）。要给已有的 job 加上 Mod，看 `scripts/sched/README.md`「载入」：插件设定按 job 起动时的目录读；起动目录是它自己的文件夹，就用 local 安装再不带参数 resume；起动目录是主 checkout，就用 B，带全部原来的参数开副本、请维护者 Ctrl+T 固定（**换了 job 要重新固定**：固定不会跟着副本过去，2026-12-02 Fable 的副本因此被收回一次；`node scripts/sched/install.mjs --status` 会提醒没固定的 job）；**不要改** `state.json` 这类内部未公开的状态档（维护者 2026-12-02，#444 7355369177）。
- 在 Git Bash 下跑 `claude --resume … --bg "/clear"`，MSYS 会把 `/clear` 改写成 `C:/Program Files/Git/clear`，当成普通提示送进去，白调一次模型。要从 PowerShell 跑，或者加 `MSYS_NO_PATHCONV=1`。
- 用 job **原来的** session id 续，才回到同一个 job（pin 和登记都在）；用清空后的新 id 或 job 短 ID 续会另开一个。
- `SendMessage` 送 `/clear` 没用：跨会话消息只当文字读。
- 后台会话（`--bg`）会去掉 `--dangerously-load-development-channels`，所以 MCP Channel 在后台会话里载入不了（`scripts/wake/channel-plugin/` 只留作记录，不导出）。
- Mod 里用到 `$` 的辅助函数要写成文件顶层的 function 声明，否则过不了 validate。改 Mod 档会热重载；但会话卡在等权限时不会重载。
- 会话卡在「Autocompact is thrashing」（压缩震荡）时不要叫醒：叫醒只会再满一次，要人 `/clear`，或照交接档重开。
- hook 推翻不了人当面的指示：人说「停下来问我」就照做，这是对的。
- 监看只认全角「→」，漏掉了用 ASCII `->` 写的指示（#446 7356711574）：点名规则要宽，箭头的各种写法都认，并且配一个自我测试（`watch-github.ps1 -SelfTest`）。

## 还没验的

真的用完额度再恢复后接着做（等它自然发生）、Mod 方案下的 pin、macOS / Linux。

已经验过：Mod 用 `command.run({command:'clear'})` 清空，会话里 `run_in_background` 的后台命令照跑（#444 A4(c)）；`claude stop` **不一定**停掉后台命令（一次实验晚大约 10 秒停了；Fable 换 job 那次 39 个 bash 进程都还在跑，#444 7360337641），换 job 以后要自己核对、停掉旧 job 起的进程；用 `Start-Process` 起的程序不随会话结束（A4(b)）。
