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

1. **先有 Issue**：每件事开一个 Issue，放进对应的阶段。
2. **一个 Issue 一个分支**：`feat/编号-简述`、`fix/编号-简述`、`docs/编号-简述`，例如 `feat/2-bow-select`。
3. **提 PR 合并进 main**：用 `.github/pull_request_template.md` 的格式。PR 描述写 `Closes #编号`，合并后 Issue 会自动关闭。
4. **自动测试必须通过**；维护者按 Merge 合并之后，修改才进入正式版本。
5. **不直接推送到 main**，任何人都一样，包括 AI。
6. **大功能不开长期分支**：用参数开关（例如 `?scene=3d`）小步合并，不要攒一个月才合并。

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

## 提交前

- `npm test` 全部通过。
- 改了消息格式就把 `PROTOCOL` 加 1。
- 遵守 `CLAUDE.md` 的诚实原则。
