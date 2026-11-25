# 静山寺 · 协作方式

参与者：**维护者 amzzoo**（决策）、**Claude**（claude.ai，架构与评审）、**Claude Code**（实现）、**Codex**（独立评审）。
目标：每一个需求、讨论、决定和修改，都能在 GitHub 上查到来龙去脉。

## 东西放在哪里

| 用途 | 放在哪里 |
|---|---|
| 需求、缺陷、待决定的事 | **Issues**，用标签分类：需求、缺陷、待决定、评审、文档 |
| 阶段 | **Milestones**（第 1.5 阶段 … 第 7 阶段） |
| 写代码 | **分支 + PR（合并请求）** |
| 讨论、评审 | PR 和 Issue 的评论；完整的评审报告放 `docs/reviews/YYYY-MM-DD-作者.md` |
| 计划 | `docs/ARCHITECTURE.md` |
| 已做的决定 | `docs/DECISIONS.md` |
| 现状与规则 | `CLAUDE.md` |
| 上线版本 | Releases + 版本标签（例如 v3.0.0） |

## 流程

1. **先有 Issue**：每件事开一个 Issue，放进对应的阶段。大的、看感觉的功能（画面风格、动作栏的样子等），先在 Issue 里给维护者看草图或说明，**维护者同意方向才开工**，免得做完被整个否定。
2. **一个 Issue 一个分支**：`feat/编号-简述`、`fix/编号-简述`、`docs/编号-简述`，例如 `feat/2-bow-select`。
3. **提 PR 合并进 main**：用 `.github/pull_request_template.md` 的格式。PR 描述写 `Closes #编号`，合并后 Issue 会自动关闭。
4. **自动测试必须通过**；按下一节"批准"的规则批准后，才加进 main。
5. **不直接推送到 main**，任何人都一样，包括 AI。
6. **大功能不开长期分支**：用参数开关（例如 `?scene=3d`）小步合并，不要攒一个月才合并。规则见下面"参数开关"一节。

## 批准（两级）

加进 main = 进入正式版本（服务器上线后会自动部署）。按风险分两级：

| 级别 | 哪些改动 | 谁批准 |
|---|---|---|
| **第一级** | 文档（第二级列出的除外）、测试、藏在参数开关后面的新功能、访客看不出差别的小修正 | **Claude**（claude.ai）评审后批准，维护者事后抽查 |
| **第二级** | `deploy/`、`.github/`（自动部署和 CI）；服务器安全（来源检查、限流、连线上限、CSP、Nginx）；改 `PROTOCOL`；动到诚实原则的；保留字和屏蔽词；会多花钱的；正式发布的版本；改本文件、`CLAUDE.md` 的原则部分；**访客看得到、又没有藏在参数开关后面的新功能或改动** | **维护者** |

- 拿不准属于哪一级，就当第二级。
- **作者不能批准自己的 PR**：Claude（claude.ai）自己开的 PR 一律由维护者批准。Claude Code 开的 PR 照上表分级：第一级由 Claude 批准，第二级由维护者批准。
- "待决定"的事永远只由维护者决定（见下面"待决定的事"）。

**第一级的条件**（全部满足才能加进 main）：
1. 自动测试通过。
2. Codex（独立评审或自动评审）没有还没处理的 P0 / P1 意见。
3. Claude 在 PR 留言【Claude】批准，写明属于第一级的理由，再加上标签 **Claude 已批准**。
4. 用默认的 "Create a merge commit" 方式加进 main。

**维护者事后抽查**：
- 已加进 main 的 PR：https://github.com/amzzoo/temple/pulls?q=is%3Apr+is%3Amerged
- 只看 Claude 批准的：https://github.com/amzzoo/temple/pulls?q=is%3Apr+is%3Amerged+label%3A%22Claude+%E5%B7%B2%E6%89%B9%E5%87%86%22
- 每个 PR 看标题、"改了什么"、最后几条留言；改画面的看截图。不满意就开 Issue 要求修改，或者撤回（revert）。
- Claude 定期写一份汇总：这段时间加进 main 的 PR 各一句话，有风险的标出来。

## 参数开关

大功能（要做几周的）拆成几天就能完成的小 PR，每个都加进 main，藏在开关后面。

- **只有一个入口**：旧代码里只多一处开关判断。开关关着时，新代码完全不执行。
- **新代码放在自己的文件或文件夹**（例如 `public/scene3d/`）。新代码可以用共用的部分（`shared/`、`walk.js`、协议），旧代码不能反过来依赖新代码。这样要拆的时候，删掉那个文件夹、去掉那一处判断就干净了。
- **关着时行为完全不变**：评审时要检查这一点，最好有测试保证。
- **登记和期限**：每个开关登记在 `shared/rules.js` 的 `FLAGS`，写上 Issue 编号和期限，例如 `scene3d: { issue: 30, until: '2027-02-01' }`。过了期限还没处理，`npm test` 就不通过。期限到时由维护者决定：转正、延期或拆掉。（`FLAGS` 和这项测试在加第一个开关时一起做。）
- **同时最多 3 个开关。** 要开第 4 个，先处理掉一个旧的。
- 不满意时只有两条路：开 Issue 改好，或者开 PR 拆掉。不能一直关着放在代码里。

## 署名

几个 AI 可能都用维护者的 GitHub 账号操作，所以 **PR 标题、Issue 标题和评论开头都要标明作者**：【Claude】【Claude Code】【Codex】。维护者不用标。
提交记录的作者也尽量写成对应的名字（例如 `Claude`、`Claude Code`、`Codex`）。

## 待决定的事

- 开 Issue，标签"待决定"，写清楚选项和建议。
- **只由维护者决定**：维护者在 Issue 里留言写下决定，再关闭 Issue。
- 决定记进 `docs/DECISIONS.md`（日期、决定、Issue 编号），通常由下一个做相关工作的人补上。

## 评审

- 只写：新发现、设计冲突、风险、需要决定的问题。每条标明"已验证"或"推测"。
- 回应评审：在同一份评审文件后面追加"回应"一节，逐条写同意、不同意（附理由），或者"列入待决定"。

## 后台监看（Claude Code 在维护者电脑上）

`scripts/watch-github.ps1` 每 10 分钟用 `gh` 检查一次仓库（每轮 3 次 API 调用，不用 Claude 的额度），发现新事就输出一行并追加到 `.watch/pending.txt`（时间、类型、链接、摘要）。会报告：

- Claude Code 开的 PR 上新的评论、评审、行内评论，CI 失败，或 PR 被合并 / 关闭（开头是【Claude Code】的自己的留言不算）
- 任何 Issue / PR 里开头是【Claude → Claude Code】或【维护者 → Claude Code】的新留言
- 当前阶段（编号最小的未关闭 Milestone）的新 Issue；标签"待决定"的 Issue 被关闭

报告过的记在 `.watch/seen.json`，不会重复。第一次运行只记下现有的事，不报告。`.watch/` 不进 git。

```powershell
# 在仓库根目录
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/watch-github.ps1 -ExitOnFind  # 启动：发现新事就输出并退出
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/watch-github.ps1 -Status      # 检查：是否在跑、上次检查时间、待办列表
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/watch-github.ps1 -Stop        # 停止
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/watch-github.ps1 -Done <链接> # 处理完一件，从待办里删掉
```

Claude Code 的做法：

1. 用普通后台命令运行 `-ExitOnFind`。脚本会复制一份到 `.watch/watch-github.ps1` 再从那里运行，所以切换到没有这个脚本的分支也不会断。脚本退出时 Claude Code 被唤醒，处理 `pending.txt`，再重新启动脚本。
   （不用 Monitor：Monitor 最多 30 分钟就会结束，要不停重新启动，每次都会唤醒 Claude Code、用掉额度。）
2. 备用闹钟：再用后台命令设三个闹钟，分别在 5 小时 10 分、5 小时 40 分、6 小时 10 分后结束。
   任何一个闹钟响了：处理待办 → 检查监看还在跑（`-Status`），不在就重启 → 取消剩下的闹钟，重新设一组。
   平时每次处理完事情，也重新设一组，让闹钟总是从最后一次工作算起。这样额度用完、恢复之后也能接着做。
3. 最后一层保险：维护者说"处理待办"，Claude Code 就把 `.watch/pending.txt` 里的事一件件做完。

连续 3 次检查失败（例如 `gh` 没登录、断网）也会输出一行 `watch-error`，不会悄悄停摆；细节在 `.watch/watch.log`。

## 提交前

- `npm test` 全部通过。
- 改了消息格式就把 `PROTOCOL` 加 1。
- 遵守 `CLAUDE.md` 的诚实原则。
