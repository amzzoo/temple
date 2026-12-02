# #444 实验：有任务就不停、闲着就叫醒

**还没有启用**：这里只是实验的脚本和记录，没有接进任何设定档；要不要用、放在哪里由维护者决定（#444 "待决定"）。
实测记录见 #444 的留言（2026-12-02）。

## 有任务就不停（实测通过）

| 文件 | 是什么 |
| --- | --- |
| `stop-guard.mjs` | Stop hook（同步）。待办档还有内容就回 `{"decision":"block","reason":…}`，会话把 reason 当作下一步的提示接着做；同一份待办拦 `GUARD_MAX`（6）次不变就放行，记进待办档旁边的 `guard.log` |
| `idle-rewake.mjs` | Stop / StopFailure 的 `asyncRewake` hook（背景）。待办不空、会话（对话记录档）闲满 `IDLE_MS`（5 分钟）就 exit 2，把"还有任务，不要因为要确认就停，不要停"送进会话、马上叫醒；会话又动了就重新计时，有更新的一个接手就退出；记进 `rewake.log` |
| `settings.example.json` | hook 设定的样子（`--settings <档>`、`~/.claude/settings.json` 或仓库的 `.claude/settings.json`） |

| `todo.mjs` | 纯函数：哪些行算待办（`actionable`）、从额度提示读恢复时间（`resetAt`）；测试在 `test/wake.test.js` |

待办档：一行一件，**只放现在就能做的事**。空行、`#` 开头（`# 卡住：原因`）、`等：` 开头（在等审批、CI、作者修正、维护者回答）的不算；做完一件删一行。

额度：额度用完时 Stop 不跑，跑 `StopFailure`。`idle-rewake.mjs` 也挂在它上面：被打断的那一轮本身就是没做完的事，待办空着也叫——读得到恢复时间（"resets 10:40pm (Asia/Singapore)"）就在恢复后 60 秒，读不到就 `RETRY_MS`（5 分钟）后；还被挡，下一个 StopFailure 再挂一个。

实测（原生 Windows、Claude Code 2.1.334、一次性 Haiku 后台会话）：
- 会话规则写着"要决定的记下来、先照默认做、不要停"时，它自己就不停；hook 是每次停下时把这条规则送到眼前。
- 维护者**当面**叫它停下来问，hook 拦了 6 次它也不做——hook 的话权重低于当面的指示，这是对的。
- 闲着 60 秒（测试值）后加进来的待办：自动叫醒、做完、删掉。

还没验证：额度用完（Stop 不跑，跑 StopFailure，同一个 asyncRewake 照理每 `IDLE_MS` 叫一次直到恢复）；改了设定，正在跑的会话要不要重开才生效。

## MCP Channel（后台会话里载入不了，留作记录）

`channel-plugin/`：本地 marketplace `jingshan-exp` + 插件 `wake`（`wake-channel.mjs`：不依赖套件的 stdio Channel、本机 HTTP 入口带 token、待办存盘、`wake_ack` / `wake_done` 工具）。
后台会话（`--bg`）会剥掉 `--dangerously-load-development-channels`；`--channels` 只认 managed settings 的 `allowedChannelPlugins`，要写 `HKCU\SOFTWARE\Policies\ClaudeCode` 才能放行。上面的 hook 不需要这些，所以没有继续。
