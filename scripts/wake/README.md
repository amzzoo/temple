# #444：有任务就不停、闲着就叫醒、额度恢复就接着做

用户级的 Claude Code hook（`~/.claude/settings.json`），**按窗口的 job ID 登记了才生效**；没登记的会话（包括维护者自己开的交互会话）什么都不做。实测和讨论在 #444。

## 装、登记、撤

```
node scripts/wake/install.mjs                                   # 装（整台机器一次）：脚本复制到 ~/.claude/wake/bin/，settings.json 加 hook，先备份 .bak-wake-*
node scripts/wake/install.mjs --add <job ID> <待办档> [分钟]     # 登记一个窗口（job ID = CLAUDE_JOB_DIR 的最后一段，例如 c57b1269；分钟默认 5）
node scripts/wake/install.mjs --status                          # 装了没有、登记了谁、每个窗口的待办件数和最近一笔记录
node scripts/wake/install.mjs --remove <job ID>                 # 取消登记
node scripts/wake/install.mjs --uninstall                       # 撤：从 settings.json 拿掉这几个 hook（别的设定不动）
```

暂停某个窗口：在 `~/.claude/wake/state/<job ID>/` 放一个 `pause` 档，删掉就恢复。已经挂着的叫醒程序每一轮都重新看 `pause` 和登记，看到就退出、不叫也不 resume；**要停一个窗口，先放 `pause`（或 `--remove`）再 `claude stop`**，不然闲满 5 分钟会被 resume 叫回来（#462）。脚本改了要重新执行一次安装（复制新的 bin）。

## 待办档

一行一件，**只放现在就能做的事**。不算的：空行、`#` 开头（`# 卡住：原因`）、`等：` 开头（在等审批、CI、作者修正、维护者回答）。做完一件删一行。`#444 实测验收` 这种 `#` 后面接数字的是 Issue 编号，算任务（37d64872 登记时踩过：原来会被当成注释，#522 改了）。登记或改了以后用 `--status` 看件数对不对。

## 各个 hook 做什么

| 文件 | 什么时候 | 做什么 |
| --- | --- | --- |
| `stop-guard.mjs` | 每一轮要结束（Stop） | 待办还有能做的：回 `{"decision":"block","reason":…}`，会话把 reason 当成下一步接着做。同一份待办拦 6 次不变就放行（卡住），记进 `guard.log`；Claude Code 自己另有连续 8 次的上限 |
| `idle-rewake.mjs` | 每一轮结束或失败（Stop / StopFailure），背景跑（`asyncRewake`） | 待办不空、闲满 N 分钟、job 不在做事：exit 2，把"还有任务，不要因为要确认就停，不要停"送进会话、马上叫醒。额度挡住（StopFailure）：被打断的那一轮就是没做完的事，恢复时间后 60 秒叫（读不到就每 5 分钟）；还被挡，下一个 StopFailure 再挂。压缩震荡（Autocompact is thrashing）不叫——叫醒只会再满一次，要人 `/clear` 或照交接重开。只有最新挂上的一个算数。等满 23 小时（`MAX_MS`，hook timeout 之前）还没叫：分离起一个接班的接着等、自己退出（#444 7343090743）；接班的不调用模型，只在会话进程确认不在时 `--resume`，进程还在就每 5 分钟（`RECHECK_MS`）再看，到期再交下一个，pause / `--remove` 照样停 |

| `auto-clear.mjs` | 每一轮结束（Stop）；只有 `--clear` 开了的 job | #446 自动清。hook 本身马上结束，分离起一个看门程序：会话闲满 10 分钟、job 不在做事、待办只剩「等：」、上下文 ≥ 15 万（对话记录档最后一次请求的 usage；和 CLAUDE.md 的门槛同一个数）、交接档在会话最后一次动之前 30 分钟内更新过、30 分钟内没清过，全都满足才 `claude stop <job>`，再 `claude --resume <job 原来的 session id> --bg "/clear"`。有能做的事就一直等（交给 idle-rewake 叫醒，不清）；上下文小、交接档旧就这次不清、退出。只有最新挂上的一个算数，pause / `--remove` 照样停。记录在 `state/<job>/clear.log` |
| `boot.mjs` | 清空以后（SessionStart，matcher `clear`），背景跑（`asyncRewake`） | 自动清或有人按 `/clear` 之后，2 秒后 exit 2，送「先读交接档和待办档、照交接重开后台命令、接着做」进会话。只有 `--clear` 开了的 job；开机、resume 不叫 |

共用：`todo.mjs`（哪些行算待办、读额度恢复时间、照 job 状态判断能不能叫）、`resolve.mjs`（job ID → 登记的待办档）。测试在 `test/wake.test.js`。

**自动清改由 Mod 调度做（#547，维护者 2026-12-03）**：`--clear <job ID> <交接档>` 停用了，会报错、指到 `scripts/sched/install.mjs --add`；只剩 `--clear <job ID> off` 关掉旧的登记。`auto-clear.mjs`、`boot.mjs` 留着当记录和回退参考，登记里没有 `clear` 就什么都不做。以下是停用前的行为：开了以后：
- 闲下来之前先更新交接档（手上的事、做到哪、下一步、后台命令怎么重开）；交接档旧就不清，宁可不清也不丢状态。
- `claude stop` 会停掉会话里的后台命令（监看、闹钟），接续那一轮照交接档重开。
- 为什么用 job 原来的 session id：job 的 state.json 记的一直是最初那个，用它续才回到同一个 job（pin、叫醒登记都在）；用清空后的新 id 或 job 短 ID 续会另开一个 job 或复制一份。`--resume` 时加任何参数（例如 `--settings`）也会另开复制，所以 hook 只能放在平常的 settings.json。

**hook 推不翻维护者当面的指示**：维护者在会话里说"停下来问我"，会话照当面说的做（#444 第 1 轮实测），这是对的。hook 也不检查事情做得对不对，只保证不停、会叫醒。

## 实测（原生 Windows、Claude Code 2.1.334、一次性 Haiku 后台会话）

- 会话规则写着"要决定的记下来、先照默认做、不要停"时，它自己就不停；hook 是每次停下时把规则送到眼前。
- 闲着时才进来的待办：闲满 60 秒（测试值）自动叫醒、做完、删掉；闲 57 分钟后照样叫得醒。
- 装进正在跑的会话不用重开：装好、登记后，窗口1 自己在下一次停下后被叫醒（2026-12-02 04:23 UTC）。
- **闲满 60 分钟，后台会话的进程会被收回**（04:31 实测），背景的叫醒程序还活着。所以叫醒前先看进程在不在：在就照常叫（不停会话）；**不在了才**用官方的 `claude --resume <会话 ID> --bg` 在原 ID 上叫回来——04:46 实测：同一个 ID、没有副本、10 秒内做完待办。没有待办就不叫回来，闲着不花额度。
- 还在测：真实的额度用完再恢复。macOS / Linux 没测（只用 Node 标准库）。
- #446 自动清（2026-12-02 19:50–19:58 UTC，一次性会话，#446 7357049893）：`claude stop` + `claude --resume <原 session id> --bg "/clear"` 在同一个 job 开了空对话（问先前的话回 `NONE`），不调用模型；SessionStart(clear) 的 asyncRewake exit 2 马上叫醒它（回了 `BOOTED`）。Git Bash 会把开头的 `/clear` 改成路径，要 `MSYS_NO_PATHCONV=1`；hook 从 node 直接起 claude，不经过 shell，没有这个问题。还没在正式窗口跑过：pin 清空后还在不在、真实的接续那一轮花多少，第一次实跑时记。
- **`claude stop` 刚返回就马上 `--resume`，会说「还在跑」并另开一份副本**（2026-12-02 Mod 实验，#444 7358492964）：resume 之前要等不带 `--all` 的 `claude agents --json` 里没有那个 job 了，才算停好（带 `--all` 时 state 一直是 done，看不出停没停；#444 A4 2026-12-02 实测）。
- **给已有的后台 job 在 resume 时加参数（例如 `--plugin-dir`），不会改那个 job，而是开出一份副本**：job ID 换新（2026-12-02 Fable 那次 sessionId 没变，新 ID 是 sessionId 的前 8 位），名字、模型、权限模式这些原来的参数也没了（模型会变成默认的）。原来的参数存在 `~/.claude/jobs/<id>/state.json` 的 `respawnFlags`；不带参数 resume 才会接着原来那个 job（#444 A4 2026-12-02 实测）。要给已有的 job 加上 Mod，看 `scripts/sched/README.md`「载入」：插件设定按 job 起动时的目录读；起动目录是它自己的文件夹，就用 local 安装再不带参数 resume；起动目录是主 checkout，就用 B，带全部原来的参数开副本、请维护者 Ctrl+T 固定（**换了 job 要重新固定**：固定不会跟着副本过去，2026-12-02 Fable 的副本因此被收回一次；`node scripts/sched/install.mjs --status` 会提醒没固定的 job）；**不要改** `state.json` 这类内部未公开的状态档（维护者 2026-12-02，#444 7355369177）。
- Mod 调度实验（同一条）：`--plugin-dir` 载入、不用全局安装；`$.prompt.submit` 在后台 shell 跑着时照样马上进去；`$.session.load({messages:[]})` 在后台 job 里能清空，进程、Mod 和定时器都不换。`state.json` 的 `sessionId` 一直是最初那个，`resumeSessionId` 跟着当前对话走。

## Mod 调度（分阶段替换这里）

在 `scripts/sched/`（#444 7358748435 第 1 阶段）。同一个 job 只能登记在一边：这里的 `--add` 会拒绝已经登记在 Mod 调度的 job。带到别的项目：`docs/CLAUDE-KIT.md`。

## MCP Channel（后台会话里载入不了，留作记录）

`channel-plugin/`：本地 marketplace `jingshan-exp` + 插件 `wake`（`wake-channel.mjs`）。后台会话（`--bg`）会剥掉 `--dangerously-load-development-channels`；`--channels` 只认 managed settings 的 `allowedChannelPlugins`，要写 `HKCU\SOFTWARE\Policies\ClaudeCode` 才能放行。上面的 hook 不需要这些，所以没有继续。
