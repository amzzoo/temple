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

## 两个 hook 做什么

| 文件 | 什么时候 | 做什么 |
| --- | --- | --- |
| `stop-guard.mjs` | 每一轮要结束（Stop） | 待办还有能做的：回 `{"decision":"block","reason":…}`，会话把 reason 当成下一步接着做。同一份待办拦 6 次不变就放行（卡住），记进 `guard.log`；Claude Code 自己另有连续 8 次的上限 |
| `idle-rewake.mjs` | 每一轮结束或失败（Stop / StopFailure），背景跑（`asyncRewake`） | 待办不空、闲满 N 分钟、job 不在做事：exit 2，把"还有任务，不要因为要确认就停，不要停"送进会话、马上叫醒。额度挡住（StopFailure）：被打断的那一轮就是没做完的事，恢复时间后 60 秒叫（读不到就每 5 分钟）；还被挡，下一个 StopFailure 再挂。压缩震荡（Autocompact is thrashing）不叫——叫醒只会再满一次，要人 `/clear` 或照交接重开。只有最新挂上的一个算数。等满 23 小时（`MAX_MS`，hook timeout 之前）还没叫：分离起一个接班的接着等、自己退出（#444 7343090743）；接班的不调用模型，只在会话进程确认不在时 `--resume`，进程还在就每 5 分钟（`RECHECK_MS`）再看，到期再交下一个，pause / `--remove` 照样停 |

共用：`todo.mjs`（哪些行算待办、读额度恢复时间、照 job 状态判断能不能叫）、`resolve.mjs`（job ID → 登记的待办档）。测试在 `test/wake.test.js`。

**hook 推不翻维护者当面的指示**：维护者在会话里说"停下来问我"，会话照当面说的做（#444 第 1 轮实测），这是对的。hook 也不检查事情做得对不对，只保证不停、会叫醒。

## 实测（原生 Windows、Claude Code 2.1.334、一次性 Haiku 后台会话）

- 会话规则写着"要决定的记下来、先照默认做、不要停"时，它自己就不停；hook 是每次停下时把规则送到眼前。
- 闲着时才进来的待办：闲满 60 秒（测试值）自动叫醒、做完、删掉；闲 57 分钟后照样叫得醒。
- 装进正在跑的会话不用重开：装好、登记后，窗口1 自己在下一次停下后被叫醒（2026-12-02 04:23 UTC）。
- **闲满 60 分钟，后台会话的进程会被收回**（04:31 实测），背景的叫醒程序还活着。所以叫醒前先看进程在不在：在就照常叫（不停会话）；**不在了才**用官方的 `claude --resume <会话 ID> --bg` 在原 ID 上叫回来——04:46 实测：同一个 ID、没有副本、10 秒内做完待办。没有待办就不叫回来，闲着不花额度。
- 还在测：真实的额度用完再恢复。macOS / Linux 没测（只用 Node 标准库）。

## MCP Channel（后台会话里载入不了，留作记录）

`channel-plugin/`：本地 marketplace `jingshan-exp` + 插件 `wake`（`wake-channel.mjs`）。后台会话（`--bg`）会剥掉 `--dangerously-load-development-channels`；`--channels` 只认 managed settings 的 `allowedChannelPlugins`，要写 `HKCU\SOFTWARE\Policies\ClaudeCode` 才能放行。上面的 hook 不需要这些，所以没有继续。
