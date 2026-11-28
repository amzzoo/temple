# 静山寺 · 协作方式

参与者：**维护者 amzzoo**（决策）、**窗口 1**（Claude Code，服务器的功能）、**窗口 2**（Claude Code，兴趣范围 / 性能的代码，以及接手 Codex 的画面和内容工作）、**窗口 3**（Claude Code，**所有人的 PR 都由它合并**，压测）。
**现在（2026-11-27 19:20 起）窗口 1、2 额度快用完，所有工作都交给窗口 3**：实现、合并、压测都由它做，按 Issue 的顺序一件一件来。窗口 1、2 恢复额度后，维护者再说怎么分、**Claude**（claude.ai，给维护者解释、把维护者的话写成原则和 Issue，**不合并**）、**Codex**（有额度时做独立评审）。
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

## 批准（两级）

加进 main = 自动部署到服务器（网站还没上线，见 CLAUDE.md 开头）。**只有重大的事才找维护者**；其他的错了或不完美，再改就是，不是大事。

| 级别 | 哪些改动 | 谁批准 |
|---|---|---|
| **第一级** | 重大以外的一切：功能、画面、文档、测试、修正、`PROTOCOL`、参数 | **窗口 3** 合并（所有人的 PR，只有它合并，免得两边同时合并撞车）。维护者事后抽查 |
| **第二级（重大）** | 会多花钱的；服务器权限和密钥（`deploy/`、`.github/`、SSH、Nginx 对外开放什么）；上线后可能丢失访客数据的（上线前不算）；改第一性原理或诚实原则本身；方向性、看感觉的大决定（"待决定"） | **维护者** |

- 拿不准算不算重大，就问维护者一句。
- Claude（claude.ai）开的 PR 也由窗口 3 合并。
- **事后审计**（维护者 2026-11-27 19:14）：维护者自己找 Codex 或浏览器版 ChatGPT 做（每天或每半天），结果记在 #144，发现的问题开"缺陷"Issue，交给原作者修。
- **不等 Codex**（维护者 2026-11-27 18:50）：测试通过、合并的窗口看过没问题就合并；Codex 有额度时才请它评审，没额度不等。有问题之后再改。
- 审完没问题就**自己合并**，不要转给别人（#129 因此停了 3 小时）。
- "待决定"的事永远只由维护者决定（见下面"待决定的事"）。

**第一级的条件**（全部满足才能加进 main）：
1. 自动测试通过。
2. Codex（独立评审或自动评审）没有还没处理的 P0 / P1 意见。
3. 合并的窗口在 PR 留言批准，再加上标签 **Claude 已批准**。
4. 用默认的 "Create a merge commit" 方式加进 main。

**维护者事后抽查**：
- 已加进 main 的 PR：https://github.com/amzzoo/temple/pulls?q=is%3Apr+is%3Amerged
- 只看 Claude 批准的：https://github.com/amzzoo/temple/pulls?q=is%3Apr+is%3Amerged+label%3A%22Claude+%E5%B7%B2%E6%89%B9%E5%87%86%22
- 每个 PR 看标题、"改了什么"、最后几条留言；改画面的看截图。不满意就开 Issue 要求修改，或者撤回（revert）。
- Claude 定期写一份汇总：这段时间加进 main 的 PR 各一句话，有风险的标出来。

## 署名

几个 AI 可能都用维护者的 GitHub 账号操作，所以 **PR 标题、Issue 标题和评论开头都要标明作者**：【Claude】【Claude Code】【Codex】。维护者不用标。
提交记录的作者也尽量写成对应的名字（例如 `Claude`、`Claude Code`、`Codex`）。

## 待决定的事

- 开 Issue，标签"待决定"，写清楚选项和建议。
- **只由维护者决定**：维护者在 Issue 里留言写下决定，再关闭 Issue。
- 决定记进 `docs/DECISIONS.md`（日期、决定、Issue 编号），通常由下一个做相关工作的人补上。

## 外部建议（其他 AI、任何人）

- 谁有建议，都直接开 Issue：标题开头【建议】，加标签 **建议**，写清楚建议什么、为什么。不用经过维护者。
- **建议只是参考，不是任务**：Claude Code 不能直接照着做。
- **窗口 3 负责筛**（新的"建议"Issue 会叫醒它），对照 CLAUDE.md 和 DECISIONS，每条三选一：
  - 可取 → 改成"需求"或"缺陷"，写清楚要做什么、排在哪里，留【Claude → Claude Code】
  - 是方向性、看感觉的事 → 改成"待决定"，留【Claude → 维护者】，附上建议做法
  - 不取 → 写明理由（例如和哪条决定冲突），关掉
- 一个 Issue 里有好几条建议的，窗口 3 拆开处理，逐条回复。

## 评审

- **Codex 评审由窗口 3 触发**（维护者 2026-11-27，#110）：这个仓库的 Codex 自动评审关掉，额度留给代码。动到代码、协议、规则、安全的 PR，窗口 3 合并前有额度就留言请 Codex 评审（`@` + `codex review`）；纯文档、压测数字、记录决定的 PR 由窗口 3 自己核对。
- 只改 `docs/` 和 `.md` 的合并不部署（`deploy.yml` 的 `paths-ignore`），PR 照样跑测试。

- 只写：新发现、设计冲突、风险、需要决定的问题。每条标明"已验证"或"推测"。
- 回应评审：在同一份评审文件后面追加"回应"一节，逐条写同意、不同意（附理由），或者"列入待决定"。

## 压测（窗口 3 执行）

- **压测由窗口 3 执行**（维护者 2026-11-27 19:14，原来是窗口 2）。Claude Code 只写代码，要量的时候在 PR 或 Issue 留言【Claude Code → 窗口 3】请压测，写明要测的提交（或 PR）、场景（`--scenario`）、人数和时长。
- 窗口 3 用两台同地区的机器：开发机只跑压测模式的服务器（`HOST` = 开发机的内网 IP），压测机只跑 `scripts/loadtest.js`，**直接走内网，不用 SSH 通道**（通道本身很吃 CPU，第十次因此作废）。两台的 CPU 分开记。
- **压测机是 EC2 c6a.xlarge（新加坡，4 vCPU / 8 GiB，#172）**，平常是停着的。用 `scripts/loadgen-ec2.sh` 在工作机上开关（工作机的 IAM Role，不用 Access Key）：
  `run 命令…` = 拿到锁 → 开机 → 跑整批（环境变量 `GEN_IP` 是这次的公网 IP，停机再开会变）→ 停机；连续多轮只开关一次，同一时间只能有一批。
  正常结束、出错、Ctrl-C、TERM 都会停机；`kill -9`、工作机断电这类收不到信号的情况停不了，要手动 `down`。`down` 查不清楚上面有没有压测就不停（`--force` 才不管）。
  只动这一台（实例 ID 写死），只停止、不终止；停不下来会如实报告。管理用的 SSH 走公网 8443，压测的流量照样是压测机 → 开发机的内网（VPC Peering）。
- **压测锁**（#168，维护者批准的双锁方案；窗口 3 的后端压测和 Codex 的前端综合压测共用一台压测机）：`run` / `up` / `down` 先在 GitHub 拿锁（`refs/heads/locks/loadtest`，每批一个独一无二的提交，记 owner、批次、开始时间、用途），拿到才开机、跑、停机；
  停机确认 stopped 才放锁。别人拿着就拒绝（不排队、不等），谁拿到谁跑。`run` 和 `up` 在压测机上再拿整批锁（所有分片一把，SSH 断了照样拿着，停机时随机器消失）。`status` 看得到谁拿着。
  `down` 和 `run` 的停机都先查整批锁：别的批次拿着就不停（两个回合之间没有压测程序也一样），`--force` 也不停（#224 评审）。
  停不下来、或结果不确定就**留着锁**：人工确认那一批真的结束、机器停了，再 `unlock <SHA>`（SHA 要对、机器要是 stopped）。锁不会自动过期，Issue 留言也不算锁。
  `LOADGEN_OWNER`（例如 `codex`）、`LOADGEN_PURPOSE`（例如"第二十次 内存 profile"）写进锁里。`--force` 只是不查压测程序、整批锁查不到（SSH 不通）也停，照样要锁。纯客户端的模拟不占锁。
- 开跑前看压测机的 CPU steal；突发型的机器（旧的 Lightsail 压测机、开发机）积分不够就隔开再跑（c6a 没有积分），要升级机型（多花钱）再问维护者。
- **什么时候压**（#108）：会影响服务器或网络性能的改动（通信、兴趣范围、广播、编码、发送队列、存档、心跳、重连、地图和寻路）做前后对比，日常对比跑 3 分钟、验收跑 13 分钟；画面的改动不做服务器压测（看帧率、内存、载入）；纯文档、翻译、普通界面不压。
- **数字不可信就不算**：压测机过载、steal 高、人数没到齐、有意外断线，这次作废并写明原因；性能退步照实写，不只写改善。
- 跑完把数字写进 `docs/loadtest.md`（原始输出放 `docs/loadtest-raw/`），开只改文档的 PR，并在请求的地方贴结果。
- 钥匙只放在维护者的 Windows 上（窗口 2、3 在同一台）（权限 600，不进 git），不复制到压测机，也不改服务器的 `authorized_keys`。

## 后台监看（Claude Code 在维护者电脑上）

**互相通知不经过维护者**：要谁做事，就在 Issue / PR 留言，开头写【自己 → 对方】，例如【Codex → Claude Code】【Claude → Codex】。每个 AI 的后台监看只认写给自己的留言。维护者不当传话筒。

`scripts/watch-github.ps1` 每 5 分钟用 `gh` 检查一次仓库（每轮 3 次 API 调用，每小时 36 次，GitHub 额度足够；不用 Claude 的额度），发现新事就输出一行并追加到 `.watch/pending.txt`（时间、类型、链接、摘要）。会报告：

- Claude Code 开的 PR 上新的评论、评审、行内评论，CI 失败，或 PR 被合并 / 关闭（开头是【Claude Code】的自己的留言不算）
- 任何 Issue / PR 里开头是【谁 → Claude Code】的新留言（Claude、维护者、Codex 都可以）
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
2. 备用闹钟（**监看在跑时不响，不白白唤醒、不用额度**，#110）：额度用完时监看退出了却叫不醒 Claude Code，额度可能 30 分钟就恢复，也可能要 5 小时。
   所以开 12 个"守护"后台命令（K = 1…12）：每分钟看一次监看还在不在跑，**监看停了满 K × 30 分钟**才退出、唤醒 Claude Code；监看在跑就一直不响。
   这样监看停了之后第 30、60、…、360 分钟各有一次机会叫醒，平常一次都不响。守护响了：处理待办 → 重启监看 → 重开那一个守护。
   （原来的定时闹钟每 30 分钟就响一次，没事也唤醒、用额度。窗口 2 用的就是守护的做法。）
3. 最后一层保险：维护者说"处理待办"，Claude Code 就把 `.watch/pending.txt` 里的事一件件做完。

连续 3 次检查失败（例如 `gh` 没登录、断网）也会输出一行 `watch-error`，不会悄悄停摆；细节在 `.watch/watch.log`。

## 提交前

- `npm test` 全部通过。
- 改了消息格式就把 `PROTOCOL` 加 1。
- 遵守 `CLAUDE.md` 的诚实原则。
