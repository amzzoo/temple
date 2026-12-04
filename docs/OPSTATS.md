# 运营统计（#282）

服务器每个指标窗口（`METRICS_MS`，10 秒）取样一次，每 `opstats.ms`（后台设定，默认 60 秒，0 = 不记，马上生效）写一行 JSON 到 `DATA_DIR/opstats/opstats-YYYY-MM-DD.jsonl`（UTC 日期）。
程序在 `server/opstats.js`，每日短汇总 `node scripts/opstats-summary.js <文件夹> [--days 7] [--json]`。

每日短汇总每天一段（真的和压测分开），后面接**人数分段**：每一行（预设一分钟）照那一行的平均在线人数归到 0 / 1–9 / 10–99 / 100–499 / 500–999 / 1000–1999 / 2000–4999 / 5000+ 其中一段，每段列出：

- 几分钟（照每行实际的秒数，关机时写的那一行可能不满一分钟）、CPU 平均（占一个核）、事件循环 p99 最高；
- 每人下行（字节 ÷ 人 × 秒）、每人上行消息、走动和静坐的比例；空寺那段没有人可以平均，这几项不列；
- 这几分钟是哪些版本：不同版本、不同机器的数字不要直接比（每行的 `sha`、`machine` 分得出来）。

用来看「几个人、在做什么」对应多少成本，例如 100–499 人那段每人下行有没有比压测估的多。

后台页（负载面板下面）有同一份汇总：按「载入最近 7 天」才拿（`GET /api/opstats?days=7`，最多 31 天）。
- 服务器在另一个线程读档、汇总（`server/opstats-worker.js`），一次一个档案，主线程不读、不拆 JSON。
- 同样的天数一分钟内再按，用同一份；15 秒算不完就停掉那个线程，如实说失败。
- 「0 人」那段是平均不到 1 人的分钟。有人进出过，每人的数字照那几「人 × 秒」算。

- **保留**：最多 30 天、合起来最多 64 MB（换日和开机时删超过 30 天的；放不下新的一行就从最旧的删起；只剩今天的还放不下就不写、`/health` 的 `opstats.full` 标出来）。
- **隐私**：只有人数和合计。没有 IP、token、名字、人物 id、位置、轨迹（测试会检查）。
- **真的和压测分开**：`source` 是 `live` 或 `loadtest`（压测模式一定是 `loadtest`）。现在还没上线，开发机上的都不是真的访客。
- **写不进去不影响服务**：只记失败次数（`/health` 的 `opstats.failures`、`lastError`）；写得慢时最多排 120 行，再多丢最旧的（`dropped`）。关机时把不满一分钟的写成 `partial: true`。
- **成本**（本机量，`2026-11-29`）：取样一次 2,000 人约 0.05 ms、10,000 人约 0.27 ms（每 10 秒一次，占一个核不到 0.003%）；一分钟合计加 JSON 约 0.2 ms。
  一行约 1–1.5 KB（照第三十九批 `/health` 里实际的消息种类、计时项目算），30 天约 45–65 MB。实际大小上线后照 `/health` 的 `bytes` 更新。

## 每一行

| 栏位 | 意思 |
| --- | --- |
| `v` | 格式版本（1） |
| `source` | `live` / `loadtest` |
| `start` / `end` / `sec` / `windows` | 这一行涵盖的时间（毫秒时间戳）、实际秒数、几个窗口；`partial` 是关机时写的不满的一行 |
| `epoch` | 这次开机的时间（同一个 epoch = 同一个进程；换了就是重启过） |
| `inst` | 匿名的实例 id（第一次随机产生，存在统计文件夹的 `instance`；不是机器名、不是 IP） |
| `sha` | 程序的提交（部署包里 `server/version.txt` 由 `git archive` 换上；读不到是 null）。是**进程启动时那一版**：只改 docs / test / scripts 的部署不重启（#328），这时 `sha` 会落后于 `current`；后端在跑哪一版以进程自己报的为准（#315 更正 3） |
| `cfgRev` | 后台设定那一刻所有值的指纹（前 12 码）；不一样就是设定改过，改了什么看 `settings-log.jsonl` |
| `seats` / `machine` | 座位数；机型（CPU 架构、核数、内存 MB、Node 版本） |
| `cpuPct` / `cpuPctMax` | 这个进程（主线程 + worker）占一个核的百分比：按时间加权的平均 / 最高的窗口 |
| `host` | 整机 `busyPct`、`stealPct` 平均和 `stealPctMax`（读不到 `/proc/stat` 是 null） |
| `loopP99s` / `loopMax` | **每个窗口各自的**事件循环 p99（不平均）、最长 |
| `msgsIn` / `msgsOut` / `frames` / `bytesOut` | 这一行里的合计：收到的消息、发出的消息（合并前）、实际写出的帧、字节 |
| `slowKicked` | 太慢被断开的连线 |
| `timings` | 主线程各项：`n` 次数、`totalMs` 合计、`max` 最长、`p99Max` 各窗口 p99 的最大值（父项含子项，不能加起来） |
| | 项目（#282 第二步）：`handle` 处理一条消息、`hello` 入寺、`tick`、`flush` 送出（含 `writev`）、`save`；名单：`near`（这一批合计）、`reindex` 重建格子索引、`apply` 套用 worker 的结果、`diffs` 编好送出、`outer1` / `outer2` 名单外两层定时送位置；`watch` 观礼、`crowd` 远处人群、`shared` 普通观礼的共享画面。worker 上（不占主线程）：`nearWorker` 一批合计、`w.replay` 照操作改副本、`w.update` 重算（其中 `w.near` 近处名单、`w.outer` 名单外两层）。都是经过的时间，不是 CPU 时间 |
| `kinds` | 发出的消息按种类：条数、字节 |
| `counts` | 事件次数：`join.new` / `join.resumed`、`bye.<原因>`（满了、同一个 IP 太多、版本、违规……所有拒绝和请离开都算，例如 `bye.full`）、`no.hello.full`（观礼的人按入寺没轮到或没抢到）、候补（#326）的 `wl.offer`（请了一个人：座位替他留）、`wl.take`（轮到的人进来了）、`wl.timeout`（轮到了没来）、`wl.gone`（不在超过宽限期、租约没续）、`leave.disconnect` / `leave.flood`、`do.<动作>`、`no.<动作>.<原因>`、`do.move` / `no.move.<原因>`、`state` |
| `at` | **取样那一刻**的人数（每个窗口结束时一次，`samples` 次）：`online`、`test` / `maint`（在线、带测试 / 维护标识的人，#579，也算在 `online` 里：**普通访客 = online − test − maint**）、`grace`（断线、宽限期里）、`away` / `sitting` / `moving` / `standing`（在线的人互斥的四类）、`connections`、`watchers`、`queue`、`leases`、`waitlist`（候补人数）、`offered`（轮到、还没进来的），各有 `mean` / `min` / `max`；`awaySec` 是在寺、在线的人页面在背景（暂离）的人·秒，照每个窗口那一刻的人数 × 窗口长度估计（#326）；`acting` 是每次取样平均几个人在做哪个动作；`regions` 是最后一次取样的每个区域人数；`aoi` 是名单在 worker 还是主线程算 |
| `memMB` / `rssMaxMB` | 最后一次取样的 RSS、堆；这一行里 RSS 最高 |

窗口里的事件和 CPU 是整段的合计；`at` 是那几个时间点的快照，两种不要混在一起看。人数、活动和 CPU 有关联不代表因果，要改程序照样做同条件的 A/B。
