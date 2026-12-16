# 量额度花在哪（#546）

复盘「额度花在哪、Mod 等省额度的做法有没有用、还能省什么」用的一套脚本。第一次复盘是 2026-12-08（#546 评论 7519331979），当时临时写的脚本整理后放在这里，下次不用重写、量法也一样，数字才能前后比。

只读本机 `~/.claude` 下的会话记录和 Mod 日志；不调用模型，不上传，不改任何设定。结果存在本机 `~/.claude/quota/`（`QUOTA_DATA_DIR` 可以改）。

## 怎么跑

```bash
node scripts/quota/dump.mjs 2026-12-01      # 1. 读会话记录 → dump.json（只有统计字段，没有对话内容）；不写日期就是 14 天前
node scripts/quota/fit.mjs                  # 2. 用 Mod 日志里的真实周额度百分比，量每种模型的倍数 → fit.json（没有 Mod 日志就跳过，用默认值）
node scripts/quota/report.mjs 2026-12-03T00:00Z 2026-12-07T00:00Z   # 3. 各张表；第三个参数挑表：day,win,cls,ctx,miss,small,compact,cold,turns
node scripts/quota/carry.mjs 2026-12-03 jingshan   # 4. 哪些工具结果进了上下文以后被反复重读；第二个参数只看项目文件夹名里含这几个字的
```

时间都是 UTC。输出长，自己看的时候接 `| head`，或者用 `node scripts/quiet.mjs`。

## 表是什么意思

「点」= 估的周额度百分点。「折算 token」= 没进缓存的输入 ×1 + 写缓存 5 分钟 ×1.25、1 小时 ×2 + 读缓存 ×0.1 + 输出 ×5（公开价的比例）。点 = 折算 token × 这个模型的倍数（`fit.mjs` 量的）。

| 表 | 回答什么 |
| --- | --- |
| `day` | 每天的请求数、折算用量、平均上下文、上下文 ≥ 15 万的请求占几成（看 Mod 的清空有没有用） |
| `win` | 按会话、模型、effort：谁用得最多；子代理单独一行 |
| `cls` | 这一轮是什么引起的：Mod 交待办、清空后开机、后台命令做完的通知、压缩续接、人打的字 |
| `ctx` | 按请求当时的上下文大小分档：多少额度花在 15 万以上 |
| `miss` | 缓存整段重写的请求（冷启动、清空后的第一笔） |
| `small` | 只看了一眼就结束的小轮次（≤ 3 个请求、输出 < 600 token）：空叫醒花了多少 |
| `compact` | 每个会话压缩、清空了几次，之前之后的上下文。短时间里连着压缩 = 一轮太长，在压缩里打转 |
| `cold` | 闲过 55 分钟（缓存过期）再醒来整段重写的次数，和先清空能省多少 |
| `turns` | 最贵的 15 轮（默认不印，要了才印） |

`carry.mjs`：每个工具结果加进上下文的 token × 之后同一段里还要重读几次；每个请求带几个工具调用（互不相干的命令有没有同一步发）；带 `sleep`、等 CI 的请求数；超过 6,000 token 的结果（明细含档名，只在本机看）。

## 量法和局限

- 同一个请求在记录里分几行写，照 `message.id` 去重，留输出最大的一行。子代理的记录在 `<会话>/subagents/` 下，单独标。
- 周额度的真实百分比只有 Mod 日志（`~/.claude/sched/state/<job>/mod.log` 的 tick 行，`seven_day=N%`）里有，而且是整数、只在会话忙的时候更新。`fit.mjs` 取周额度涨了 4 点以上的每一段，对 Opus、Fable 的折算用量做最小二乘；少于 4 段或解出负数就不存。**倍数是估的，不是官方数字**；换套餐、换模型版本以后重新量。Haiku、Sonnet 没量，照公开价比例估。5 小时额度没拟合。
- 「这一轮是什么引起的」照提示开头的字归类（`lib.mjs` 的 `classify`）。Mod、hook 的提示改了字，那里要跟着改；`test/quota.test.js` 用的是实际的句子。
- `report.mjs` 里 `PREFIX = 58e3`（刚清空的会话第一笔请求的大小）是 2026-12-08 量的；工具、技能清单、CLAUDE.md 变了就不准，用 `miss` 表里「清空后的第一笔」的读写量重新算。
- 本机已经清掉的会话记录量不到。

## 贴到 GitHub 之前

照 #546 的要求：只贴统计数字。不贴对话内容、工具输出、路径里的个人信息、钥匙、客户资料；每天的明细不进 CLAUDE.md、不进 main。`dump.json`、`fit.json` 留在本机。

## 2026-12-08 第一次量出来的（12-01 → 12-08，全文在 #546 评论 7519331979）

1. **Mod 的清空有用**：每个请求平均带的上下文从 55 万降到 12–16 万，每天的折算用量从 200 M 降到 46–51 M；空叫醒只占 1.3%，不值得再花力气。
2. **模型是最大的一项**：同样的折算用量，Fable 耗的周额度约是 Opus 的 5 倍（12 段，R² 0.87）。那一周 Fable 只占 6% 的请求，用了 32% 的额度。
3. **一轮太长**：44% 的额度花在上下文 ≥ 15 万的请求上。Mod 只在两轮之间清，一轮里面涨上去的它管不到；自动压缩的门槛（Opus 30 万、Fable 20 万）到了才压，Fable 的会话曾经每 10 分钟压缩一次。
4. **固定开销**：每个请求最前面有约 5.8 万 token 是固定的（工具定义约一半、延后载入的工具清单、技能清单、系统提示、CLAUDE.md + MEMORY.md），约占 17%（估）。
5. **交接档太大**：24–28 KB 的交接档、进度档，清空后每次整段读（2 万多 token），然后带着走完一段。12-03 起超过 6,000 token 的工具结果共 65 次、约 1.9 点，最贵的 14 次（约 0.8 点）全是这几个档。规则：不超过 4 KB（CLAUDE.md「额度第一」）。
6. **冷启动**：闲过 55 分钟（缓存过期）再醒来整段重写，12-02 → 12-08 共 42 次、约 2.1 点，先清空再闲着能省约 0.8 点。#613 之后 Mod 在闲满 50 分钟时清，下次复盘看这一项降了没有。
7. **读的习惯**：83% 的请求只带一个工具调用；整档 Read、`cat`、`sed` 排在被反复重读的最前面；模型自己的输出留在上下文里约 5 点。
8. effort：Opus 的 high 和 xhigh 每个请求差不到 10%，不是重点。

会话用哪个模型、自动压缩的门槛、关掉用不到的工具和技能，都是用户级的常驻设定，要维护者本人改；建议和设定名字写在 #546（设定名字是照官方文档查的，没有在这台机器上验过）。

## 一个会话的缓存什么时候过期（#546 Fable 7526104000）

能推算，看不到服务器上的真实状态：会话记录最后一个 assistant 请求的 `timestamp` 加上缓存时长。时长看最近一次写缓存的 `usage.cache_creation`：`ephemeral_1h_input_tokens` 有数是 1 小时档，否则 5 分钟；每读一次缓存，时长从那一刻重新算。

```bash
node -e "const a=require('fs').readFileSync(process.argv[1],'utf8').trim().split('\n').map(s=>{try{return JSON.parse(s)}catch{}}).filter(o=>o?.type==='assistant'&&o.message?.usage),l=a.at(-1),u=l.message.usage,w=a.findLast(o=>o.message.usage.cache_creation_input_tokens>0)?.message.usage,h=w?.cache_creation?.ephemeral_1h_input_tokens>0,t=Date.parse(l.timestamp)+(h?3600e3:300e3);console.log('last',l.timestamp,'read',u.cache_read_input_tokens,'write',u.cache_creation_input_tokens,h?'1h':'5m','expires',new Date(t).toISOString(),'left',Math.round((t-Date.now())/60e3)+'min')" ~/.claude/projects/<项目>/<会话 id>.jsonl
```

会话 id 是 Mod 登记的 `sid`（`mod.log` 的 `registered:` 那行）。局限：缓存是 API 尽力保留的，不保证留满 1 小时；真的有没有命中，要看下一个请求的 `cache_read_input_tokens`（命中）和 `cache_creation_input_tokens`（重写）。Mod 的 50 分钟从「闲下来那一刻」算，和最后一个请求只差几秒。

## 关掉用不到的工具、技能（#546 Fable 7532683142，2026-12-08 改用户级设定）

每个会话开头都带着工具定义和几段清单，每个请求都要读（读缓存按 1/10 计），每次清空或新开会话还要整段重写（按 2 倍计）。7 天 151 个会话里一次都没用过的，从 `~/.claude/settings.json` 拿掉了：`disableClaudeAiConnectors`、`disableBundledSkills`、`skillOverrides`（claude.ai 同步来的 13 个技能设成 `off`）、`permissions.deny`（`mcp__claude-artifacts` 和几个没用的内置工具）。量到的（savvycan，同一个项目改之前和改之后比）：

| | 改之前 | 改之后 |
|---|---:|---:|
| 新会话第一个请求的输入 | 约 3.08 万 token | 约 2.14 万 token |
| 技能清单 | 19,227 字符 | 404–1,317 |
| 延迟工具清单 | 6,444 | 832–852 |
| MCP 服务器说明 | 5,484 | 3,501 |

- **正在跑的会话**：工具当场拿掉，但定义还留在开头，缓存不重写，也省不下来；要到清空或新会话才省。所以改设定不用挑时间，也不用为它重开会话。
- **`deny` 挡不掉 MCP 服务器的说明**：`mcp__claude-artifacts` 的工具拒绝了，它那段说明（3,501 字符）每次开机照样插进来，要用 `/mcp` 把整个服务器关掉才没有。
- `skillOverrides` 对 claude.ai 同步来的技能有用（文档没写，这次量到的）。
- 统计哪些工具没用过：扫 `~/.claude/projects/*/*.jsonl` 里的 `tool_use`，按 `name` 数（`Skill` 看 `input.skill`）；清单大小看 `type: attachment` 的 `skill_listing`、`deferred_tools_delta`、`mcp_instructions_delta`、`agent_listing_delta`。

## 下次复盘

1. 跑上面四步，时间从上次复盘那天起。
2. 和上面 8 条逐条比：哪一项降了、哪一项没动、有没有新的大项。
3. 报告写在 #546（【… → 维护者】），只贴统计。量法变了、有新的稳定结论，改这份 README；新的规则写进 CLAUDE.md「额度第一」。
