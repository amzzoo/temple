# 静山寺 · 协议（现状）

什么时候读：改协议、消息格式、线上格式（`shared/wire.js`）、`PROTOCOL` 之前；改浏览器也用到的规则（地图 `WORLD`、动作表）之前。改了协议就更新这里（原来写在 CLAUDE.md 的「协议」）。最后一条（PROTOCOL 加 1）在 `CLAUDE.md` 也有一份，改了两边一起改。以后的协议演进计划在 `docs/ARCHITECTURE.md` 第 10 节。

<!-- 原样搬自 CLAUDE.md「## 协议（版本号在 rules.js 的 PROTOCOL）」（2026-12-02，#457，基线 3726b05）；文字没改 -->

## 协议（版本号在 rules.js 的 PROTOCOL）

- 测试 / 维护标识（#579，PROTOCOL 40，窗口1 Fable 7409940674）：`hello` 可以带 `badge`（后台 `POST /api/badge` 签的一次性票，10 分钟内用、只能用一次）。只有这次 hello **新建人物**才兑换：票有效就消掉，人物带 `tg`（1 测试、2 维护）；票无效、过期、用过，同一个 token 已经有人物（回来的人），观礼，一律照普通访客，不回错误、不提示票对不对。`tg` 只由服务器设，跟着人物（断线重连、宽限期里回来、换分页都在），写进存档（重启后照旧）；服务器另记一张 token → 标识的小表（最后一次上线或断线后 24 小时，最多 200 个，也进存档），宽限期过了、同一个 token 再回来，新建人物照表给，别的 token 不给（7414595932 a）。`Room.pub()` 只在有 `tg` 时写；二进制 join 放在旗标 16 / 32（普通访客的字节不变），move、动作不带。座位、同 IP 上限、山门令牌桶、候补、兴趣范围都照真实连线算，不放宽。**公开的数字只数普通访客**（7414595932 b，取代原来「公开人数照真实连线算」）：`count.n`、`count.m`、快照的 `count` / `mc`、区域人数 `rc`、观礼的 http 快照，都不算带 `tg` 的人；格式不变，所以 PROTOCOL 不加。后台、`/health` 的 `kinds` 并列 `visitors` / `test` / `maint` / `npc`（NPC 是 `tg` 3，预留，现在没有），加起来是实际在线 `present`
- 客户端 → 服务器：`hello{v, token, watch?, badge?, go?}`、`move{x, z, interruptWorship?}`（飞：`move{fly: true, x?, z?, h?, land?}`，见「飞」）、`do{a, to?, n?}`、`state{sitting?, away?}`、`go{map}`、`ping`
- 服务器 → 客户端：`snapshot`、`ev{a, ...}`、`no{a, reason, wait?}`、`count{n}`、`rc{n}`、`queue{pos}`、`watch{free}`、`wq{pos, hold?}`、`cfg{cfg}`、`crowd{s, c}`、`bye{reason}`
- 入场限流（#116，PROTOCOL 14）：每秒最多放后台设定 `joinRate`（默认 `JOIN_RATE` 100）个 `hello` 入寺（令牌桶，最多攒十分之一秒的量），其余在山门外按到的顺序排队，
  收到 `queue{pos}`（第几位，1 = 下一个）：位置变了才发、每秒最多一次，没变也每 5 秒发一次（浏览器收到就重新计 15 秒的快照计时，不重连）。断线重连的人一样排队。
  排队的人还没入寺：不算人数、画面上不画别人、按钮变暗，横幅显示"山门外人多，请稍候（排在第 N 位）"。`/health` 的 `queue` 是排队人数。
- 观礼（#116、#12，PROTOCOL 16）：寺里满了（`bye:full`），浏览器的横幅给"观礼"按钮，按了就送 `hello{watch: true}`。观礼的人**不进 Room、没有自己的小人、不算人数**，按钮变暗；
  快照是 `{watch: true, you: null, free, people}`，`people` 是山门（`WORLD.spawn`）附近最近的后台设定 `watch.n`（默认 120）个真实的人（都带 `l: 1`），之后每 `watch.ms`（2 秒）重算一次，
  只发位置和状态（不发动作），所有观礼的人共用一份；离开、断线（暂离）马上发，不留假人。钟声、供奉、人数、区域人数照常收到。
  空位数变了发 `watch{free}`（所有观礼的人共用）。
- 观礼的人入寺**先来先得**（#116 维护者决定 A；方案 A 第三段 #326，PROTOCOL 23）：**观礼和排队入寺分开**，观礼不会自动进候补。访客自己按「排队入寺」才发号
  （实时观礼送 `{t:'wait'}`、取消送 `{t:'unwait'}`；共享画面 `POST /watch/lease {}`、取消 `{id, cancel:true}`）；照按的先后排，`wq{pos}` 说候补第几位（变了才说，每秒最多一次）。
  有空位又没人在等就直接入寺（`wq{go:true}` / 租约回 `{go:true}`，浏览器照一般的 `hello`），不发号；同一个网路排太多、候补满了回 `wq{pos:0, reason:'busy'|'full'}`，如实说。
  有空位时只请排在最前面的几个人（`wq{pos, hold}`：座位替他留后台设定 `watch.holdMs` 毫秒，默认 20 秒），横幅这时才给"入寺"按钮，同一条连线送一般的 `hello`。
  没轮到就按入寺回 `no{a:'hello', reason:'full'}`，留在观礼。新来的访客不能插队：空位减掉山门排队的新访客、轮到的人、现在在等的候补，不够就 `bye:full`（可以去观礼、排到最后）；回来的人照旧有原来的座位。
  候补是 `shared/waitlist.js`（#326）：照 token 认人（同一个 token 几个分页一张票），断线只当不在、宽限期（60 秒）内同一个 token 回来照原来的位置，不在的不被请；
  请人照 I2（轮到的 + 山门排队的新访客 ≤ 空位），排到了的新访客一定进得来；候补和 Room 存在同一个存档里，重启顺序、轮到的人照旧。
  轮到了没来就拿掉、如实说（`wq{pos:0, reason:'timeout'}`；租约 404 `reason:'timeout'`），照样观礼，要再排自己再按，不自动重排；排队入寺时空位又没了（座位改小），回到观礼、照原来的位置。`/health` 的 `watchers` 是观礼人数，`waitlist` 是候补人数和累计请了几个、进来几个。
- 普通观礼（#200 第 4 部分，#116 维护者决定 B，PROTOCOL 21）：实时观礼（WebSocket）已经有后台设定 `watch.max`（默认 2,000）人，观礼的 `hello` 回 `bye:watchfull`，
  浏览器改拿 `GET /watch.json`：服务器每 `watch.httpMs`（5 秒）只做一份、大家同一份（JSON + gzip、ETag；Nginx 再 `proxy_cache` 一秒，进 Node 的每秒约一个，#200 第 4 步），
  内容是 `{v, t, seq, every, count, seats, free, wait, live, rc, crowd, offerings, cfg, people}`：`people` 和实时观礼一样（山门附近真实的人，只有位置和状态），`live` 是实时观礼还有几个空位；
  没有任何个人的东西（token、自己是谁、候补位置）。浏览器照 `every` 加减 20% 错峰去拿，拿不到加倍退避（最长 60 秒），**不会自己改回去连 WebSocket**；分页在背景时不拿。
  横幅如实说"每 N 秒更新、M 秒前的画面"；超过 3 个周期没有新的就说"更新暂停"、不画别人。`live > 0` 时给"改看实时"按钮，访客自己按。
- 近 24 小时的来访（#645）：快照（入寺、观礼）和 `/watch.json` 带 `day: {n, med, since}`。`n` 是来过几位普通访客（测试、维护、观礼、僧人不算；同一个分页来几次算一位，换分页、换设备会算成另一位），
  `med` 是每次来访在线时间的中位数（毫秒，还在寺里的算到此刻；还没有人来过是 `null`），`since` 是从什么时候算起（服务器时间）：记录不满 24 小时时比「24 小时前」晚，画面要照实写，不能写成「近 24 小时」。
  近 7 天、30 天（front#158，2026-12-17）：同样的地方另带 `week`、`month`，格式和 `day` 一样（不重复的人数，每天都来的算一位；记录不满 7 天、30 天时 `since` 是开始记的时刻）；
  `week.cc` 是近 7 天人数最多的 3 个国家 `[["CN", 12], ["SG", 5], …]`（大到小、一样多照代码；查不到的 `ZZ` 不排；一个都没有就不给）。记录留 30 天（`server/visits.js`）。
  快照里的是入寺那一刻的，之后不另外发。可选栏位，旧页面不认得就不显示，所以 `PROTOCOL` 没有加。
- 普通观礼的候补（#200 第 4 部分第 3 步）：`POST /watch/lease`（body `{}` 新拿，`{id}` 续）回 `{id, pos, wait, next, hold?}`（`Cache-Control: no-store`，个人的，不进共享画面）。
  租约和实时观礼的人排**同一列**（照开始观礼的先后）；照 `next` 续（排在前 50 位 2 秒，其他后台设定 `watch.leaseMs`，30 秒），照自己的续约间隔三个周期没续（至少 min(75 秒, 3 × `watch.leaseMs`)，背景分页的计时器会被压到一分钟一次）就不排了（404，浏览器重新排、排到最后；回应带 `reason`：`timeout` 轮到了没来、`gone` 过期或不认得）；关掉页面时 `sendBeacon` 送 `{id, leave: true}`：马上不算人数，候补只当不在（重载、bfcache 回来接着排），宽限期过了才拿掉。
  轮到了（`hold`）：座位从他下一次该来续的时候起再留 `watch.holdMs`。带租约入寺 `hello{token, lease}`（要轮到了才算，不然照新来的访客）或改看实时 `hello{watch: true, lease}`，都照原来的位置。
  `/health` 的 `leases` 是真实的普通观礼人数（有效的租约数）。候补满了（`watch.queueMax`，十万）回 503、同一个 IP 的票（实时观礼 + 租约合起来）超过 `maxPerIp` 回 429，浏览器如实说排不进去、只看画面。
- 远处人群（#116 第 3 项，PROTOCOL 18，`shared/crowd.js`）：殿、讲堂以外在场的真人按后台设定 `crowd.cell`（2）米的格子数（每格几个人、几个在礼拜或鞠躬），
  每 `crowd.ms`（10 秒，#72 第十三次；0 = 关掉）把有变化的格子发给所有人：`crowd{s, c: [[cx, cz, n, a], …], full?}`（`n = 0` 是这格没人了，`full` 是先清空）；快照里的 `crowd` 是完整的一份。
  浏览器减掉自己一个一个画出来的人（减不到原格的从最近还有剩的格子减，单独画的 + 人群**不会超过真实人数**），剩下的画成简化的人群（`public/scene3d/crowd.js`），前台开关"远处人群（大致位置）"。在殿里不画；看不到大家时不画。
- 区域（#75，`WORLD.regions`：大殿、每间讲堂）：在区域里只收到同一个区域里的人，在外面只收到外面的人；门里门外 `NEAR.doorM`（3）米内的人互相看得到（画面画得淡一点）。
  `rc{n: {hall: 600, lecture1: 20, …}}` 是每个区域里的真实人数，变了才发给所有人，最多每秒一次；快照里也有 `rc`。走近别的区域的门口，画面提示"可以进去，里面有 N 人"。鞠躬照样不管区域，一定送到。
- 线上格式（PROTOCOL 8，#72，`shared/wire.js`）：服务器发的是二进制消息，里面是好几笔记录，按顺序拆开就是上面这些对象（`public/conn.js` 用 `decode`）。
  `move`、`join`（没有进行中的动作时；名单外的层放在旗标里，PROTOCOL 15）、`leave`、动作（合掌、鞠躬……，PROTOCOL 13）、`tier`（换层，PROTOCOL 15）、`crowd`（远处人群，PROTOCOL 19：每格 4 或 8 字节）用紧凑的记录（坐标是公分的整数），其他的是 JSON 记录。**只有 `bye` 用文字 JSON**（旧页面也看得懂 `bye:version`）。客户端 → 服务器照旧是 JSON 文字。
  别人的事件最多晚后台设定 `flush.ms`（默认 `FLUSH_MS` 200 ms，马上生效，#72；维护者 2026-12-01 由 100 改 200，#331）；回给你自己请求的（`no`、`ack`、快照、`pong`）处理完就发。`bye` 一定是最后一条。
- 兴趣范围（`rules.NEAR`）：每人只收到附近约 `k` 人的 `join / leave / move / state` 和个人动作，每 `everyMs` 重算（分 5 批，每 `everyMs / 5` 重算五分之一的人）。
  最近 `core` 人一定看得到；排进前 `k` 名加入；已经看得到的人，还在前 `exit` 名、**或者**离你不超过 `max(stayX × 第 k 名的距离, 第 k 名 + stayM 米)` 就留着（粘性迟滞，#72）；空位由近到远补到 `k`。
  `k` / `exit` 是排名的迟滞，不是人数上限；每人名单的硬上限是 `max`（含下面固定的人）。新来的人在下一次重算时才出现在别人的名单里。
  `ev:join` / `ev:leave` 也用来表示"进入 / 离开你的视野"。钟声、供奉物、`expire`、`total`、`count` 发给所有人。
  鞠躬事件一定送到鞠躬的人和被鞠躬的人，不论双方名单上有没有对方。对方原来不在你的名单里，就先发他的 `ev:join`，并在 `pinMs` 内一直让你看得到他；
  你的名单已经满了（`max`）就不发 `join`、不固定，只送鞠躬（画面照样提示，只是不画弧线）。
- 名单外两层（#137，PROTOCOL 15，后台设定 `near.far`…`near.distMax`）：近处（上面的名单，层 0）以外，**远处**（层 1）排到第 `far` 名、每 `farMs` 重算一次；
  **更远**（层 2）是 `far` 以外按距离稳定抽样（照 id 的哈希，同一个人抽到了就一直是他；`dist1M` 米内 `dist1Pct`%、`dist2M` 米内 `dist2Pct`%、再远 `dist3Pct`%，最多 `distMax` 人），每 `distMs` 重算。
  两层都只收到位置（每 `farMs` / `distMs` 发一次最新的目的地）、状态（静坐、暂离，马上发）和 join / leave，**不发动作**（join 也不带进行中的动作 `act`，#72 第十九次）；离开马上拿掉。三层合起来才是"看得到"：
  进出这个范围才发 `join`（远处两层带 `l: 1 / 2`）/ `leave`，在层与层之间换只发 `ev{a:'tier', id, l}`；快照里名单外的人也带 `l`。远处的人向你鞠躬，就搬到近处（`tier` 0）。
  `far = 0` 关掉这两层。三层都在 worker 上算（`server/aoi.js`）。
- 公共菜园（#366，PROTOCOL 26，`shared/garden.js`）：`WORLD.objects` 的 `plot0…plot7`（说法场东边两排）和 `tank`（水缸）。
  点一块畦送 `do{a:'garden', n, s}`（`s` 是访客看到的状态：0 空地、1 要浇水、2 在长、3 成熟）；要站在那块畦旁边、每人 2 秒一次。服务器照现在的状态决定做什么（播种、浇水、收），
  状态和 `s` 不一样（别人刚做了）回 `no:changed`、什么都不改；在长的回 `growing`，缸里没水回 `dry`。结果 `ev{a:'garden', by, t0, n, step, plot:[s, at, c], tank}` 发给所有人；
  快照和 `/watch.json` 的 `garden` 是 `{plots, tank, cap, grow}`。在长的照 `at + grow` 自己算成熟，服务器不计时、不另外发。
- 挑水（#369，PROTOCOL 27）：`WORLD.objects.well`（菜园南头）。`do{a:'water'}` 做什么看站在哪里：井边没挑着就打两桶，挑着就倒回井里；缸边挑着就倒进去（满了回 `full`、照样挑着），没挑着回 `empty`。
  挑着几份水是人的 `w`（快照、`ev:join`、`ev:state` 里，没挑就不写，紧凑的 join 记录照旧），只有看得到他的人收到；倒进缸里是发给所有人的 `ev{a:'garden', step:'pour', by, t0, tank}`。断线、重启都不留着：水回井里，缸里不会凭空多。
- 打扫落叶（#368，PROTOCOL 28，`shared/sweep.js`）：`WORLD.objects` 的 `leaf0…leaf5`（不是障碍）。`do{a:'sweep', n, s}`（`s` 是看到的堆数），要站在旁边、每人 2 秒一次；
  不一样回 `changed`，扫干净了回 `clean`。扫掉一堆是发给所有人的 `ev{a:'sweep', by, t0, n, spot:[n0, t0]}`；快照和 `/watch.json` 的 `leaves` 是 `{spots, cap, regrow}`，画面照 `n0 + (now − t0) / regrow`（到 cap）自己算。
- 人数：快照的 `count` 和 `count{n}` 是全寺在场的真实人数（画面上只画附近的人，人数照样是全寺的）。
  各图人数（#414 第 4 步，PROTOCOL 34）：`count{n, m}` 的 `m` 是每张图在场的真实人数（`{nalanda, bamboo}`，加起来是 `n`），快照和 `/watch.json` 带一样的 `mc`；照 `Room.mapCounts()`（照人数算，不照兴趣范围的区域计数）。只是有人传送、全寺人数没变也照样发，节流照 `count.ms`。山门照它显示每个区域有多少人。
- 多地图（#414，PROTOCOL 33）：一个 Room、每人带 `p.map`（`nalanda` 默认、`bamboo` 竹林精舍）；按地图的状态在 `MapState`，服务器每张图一个兴趣范围和 worker，远处人群、区域人数 `rc`、钟声、供奉、菜园这类"发给大家"的只发给同一张图（观礼的人看默认地图的山门）；座位、人数、候补、存档照旧全寺一份。
  快照、`/watch.json` 带 `map`；没有菜园、落叶、工地的地图，快照不带 `garden` / `leaves` / `bricks`。
  传送 `go{map}`：要站在这张图往那张图的入口物件旁边（`objects` 里 `to` 是目的地的那个），每人 `GO_MS`（3 秒）一次，还要拿到山门的入寺令牌（`joinRate`），拿不到回 `no{a:'go', reason:'busy', wait}`；
  其他拒绝：`target`（不认得的地图、已经在那里、没有入口）、`far`、`cooldown`、`worship`。走的时候照"离开"：起身放掉蒲团、水和砖放回、动作结束、鞠躬的 pin 清掉；
  旧图看得到他的人收到 `ev:leave`，他自己收到新图的快照（带 `map`，人在到达点 `spawn`），新图的人在下一次重算看到他。存档带 `map`，重连、重启回到原来那张图。
- 后台马上生效（#139，PROTOCOL 17）：设定表标 `live: true` 的（兴趣范围、限流、观礼、动作的数字）存了就生效、不重启；画面也用的那几个（冷却、鞠躬距离）改了，服务器发 `cfg{cfg}` 给所有人，浏览器照新的值用。
  兴趣范围改了：先记下每人看得到谁，停掉 worker、在主线程照新参数全部重算一次，比对后如实发 `join / leave / tier`（关掉的层马上拿掉），再开新的 worker、把位置和名单整份送过去。
  `seats`、`courts`、`listen.backlog`、讲经排播仍要重启。每次存都记进 `DATA_DIR/settings-log.jsonl`；后台页上面是负载面板（`GET /api/load`：现在的负载、最近 10 分钟每 10 秒一笔、改动记录）。
- 移动方式（#10 / #450）：后台 `move.mode`（0 自动、1 一直可以键盘走、2 只能点地面走）。`cfg` 里的 `move.click` 不是设定，是服务器照 `move.mode` 和事件循环 p99 算的（1 = 现在只能点地面走）；自动时连续几个窗口忙才切过去、连续更多个窗口闲才切回来（`move.autoP99` / `autoWin` / `autoBackP99` / `autoBackWin`），变了发 `cfg` 给大家。浏览器照它关掉 WASD 并如实提示；限流照旧靠 `MOVE_PER_SEC`。
- 设定：快照的 `cfg` 是画面也要用同一个值的后台设定（`settings.js` 里 `browser: true` 的，例如 `seats`、`courts`、`bow.cooldown`、`bow.reach`）。没有 `cfg`（演示模式）就用规则表的默认值。
  同一份也在 `GET /cfg.json`：浏览器在建 3D 画面**之前**先拿，照院落数 `courts` 换地图（`setWorld`）；之后快照的 `courts` 不一样（后台改了、服务重启）就重新载入一次（#73）。
- 快照和 `ev:join` 里的人：`{id, seat, color, n, sitting, away, x, z, dx, dz, act?}`。`x, z` 是此刻的位置，`dx, dz` 是目的地，`n` 是名字编号。
  `act{a, t0, to?}` 是进行中的动作（`t0` 是服务器时间，`ACTIONS[a].dur` 毫秒内有效，一走动就结束），后进来的人用快照的 `now - t0` 从正确的进度开始播放。
  动作事件 `ev{a, by, t0, ...}`（供奉物是 `ev{a, item, t0}`）也带服务器时间 `t0`，实时事件和快照恢复用同一个时间基准。每人同一时间只有一个进行中的动作，新的取代旧的。
- 移动只同步目的地：`ev{a:'move', id, x, z}`。服务器和各个画面都从各自"此刻的位置"按 `WALK_SPEED` 直线走过去。
  目的地要能站、直线不能穿过障碍（绕路由客户端拆成几段），任意 1 秒内最多 `MOVE_PER_SEC` 次；
  不行就回 `no{a:'move', reason:'blocked'|'rate'|'worship', x, z}`，带上服务器认为的位置。静坐中移动 = 起身（先发 `ev:state`）。礼拜中要带 `interruptWorship: true` 才能走（见上面的三拜）。
- 可中断的三拜（#246，PROTOCOL 35，维护者 2026-11-28「三拜吧，可以随时中断」）：礼拜 `ACTIONS.worship.dur` = `WORSHIP_BOWS`（3）× `WORSHIP_BOW_MS`（6 秒）= 18 秒。
  后进来、重连的人照快照 / `ev:join` 的 `act{a:'worship', t0}` 用 `worshipBow(now − t0)`（`shared/rules.js`，回 `{bow: 0|1|2, into}`，拜完了回 `null`）从同一拜的同一个进度开始播。
  礼拜中没带 `interruptWorship` 的 `move` 照旧回 `no{a:'move', reason:'worship', x, z}`（走到一半的路线、按住的键），礼拜继续。
  要中断（方向键、点地面）就送 `move{x, z, interruptWorship: true}`（只认 `true`），**Esc = 走到原地**（`x, z` 是自己现在的位置）。服务器照一般的移动检查（限流、能不能站、直线能不能走）：
  通过了才结束礼拜，发一般的 `ev{a:'move', id, x, z}`（紧凑的 move 记录，没有新的消息种类）给自己和看得到他的人（近处名单 = 收到 `ev:worship` 的人；名单外两层本来就不送动作，照各自的周期收到位置），
  画面收到这个人的 `ev:move` 就结束他的礼拜动画、取消余下的磬声；被拒绝（`blocked` / `rate`）回 `no{a:'move', reason, x, z, wait?}`，什么都不改，礼拜照样继续。
  重复礼拜：还在三拜时（冷却过了也一样）回 `no{a:'worship', reason:'worship', wait}`（`wait` 是这三拜还剩几毫秒）；10 秒冷却照旧从起拜算，中断之后照冷却（`no:cooldown`）。
  其他动作不变：走动照旧直接结束合掌、木鱼等，不用带 `interruptWorship`；三拜中做别的动作照旧"新的取代旧的"（画面也要结束礼拜、取消磬声）。传送 `go` 在三拜中照旧回 `worship`。
- 分堂（#76 P2，PROTOCOL 37；不是 WebSocket 消息，是 `/lectures.json` 的格式和 `shared/lectures.js` 的地点）：`lecturePlaces()` 回每间讲堂（lecture1–lecture4）加上露天说法场 `dais`；
  编号最小的讲堂和说法场是主堂（`main: true`）。节目和外部链接可以带 `hall`（地点 id），不带的在主堂播；`programFor(program, place)` 取一处的节目单，各堂照同一套时刻各自排播。
  `halls{地点 id: {name, speaker, lang}}` 是门口牌匾上的字；`hallSign()` 回 `ready`，没有节目、也没有外部链接的是「筹备中」。旧页面只认主堂，会把别堂的节目当主堂的，所以要加 1。
- 开放场地的蒲团（#511，PROTOCOL 38，维护者 2026-12-03「竹林精舍也要加上铺垫」）：地图可以写 `cushionFields`（竹林的 `meditation`：北边禅修场 96 个，面向佛像亭、中轴留走道、南边池亭不铺）。`cushionLayout(world)` 除了 `regions` 里的 hall、lectureN，也照它排，多回一项 `{ id, c, w, d, points, open: true }`，点的 `room` 是场地名（不是 AOI 区域）。占用、`taken`、起身、传送、重连、重启都和大殿的蒲团一样（`MapState.cushions`，每张图各一份）。浏览器也用这份布局，所以加 1。
- 绕塔的地面和柱子（#360 维护者 2026-12-03 实景反馈，PROTOCOL 39；只改地图的范围，服务器的代码没改）：`WORLD.walk` 不再是长方形，石栏（`railW`）以南往西多扩 `STUPA_BAND`（6）米，西南主塔西边能走的地方从 4 米宽成 10 米宽，`railW` 跟着延长到新的西边；佛塔东边、台阶前立一根绕塔的柱子 `blocks.circuitpost`（障碍，0.8 米见方，离绕塔的圈再往外 1.5 米），前端照柱子的方向定绕塔的起点、点柱子选圈数。不是 `objects`：服务器没有这个动作，绕塔照旧是一段一段的 `move`
- 宽敞的地图（temple-front#143，维护者 2026-12-16「把场景合并到网站」，PROTOCOL 41；只改地图，消息格式没变）：最北一排的两间讲堂（`lecture1`、`lecture2`）从 8 米加深到 13 米、各 50 个座位，其余照旧 8 米；寺的东西边界各外移 5 米；大道和院落之间加 20 棵林荫树 `shadeTreeW0…9`、`shadeTreeE0…9`（障碍，1.58 米见方），院落少、寺院短时只种到钟楼以北。存档里的人正好站在新障碍上，重启时照旧放回山门
- 寺里的僧人（temple-front#146，PROTOCOL 42，`shared/monks.js`；消息只多一个拒绝原因）：`monksAt(world, 服务器时间)` 回 8 位僧人这一刻的 `{x, z, yaw, st, since, d}`（`st`：`sit` 打坐、`rise` 起身、`walk` 经行、`settle` 站定准备坐下；PROTOCOL 43 起多了 `stand` 停在林荫道上和 `free` 现在会不会回礼；PROTOCOL 44 起多了 `sweep` 停着扫地、`errand` 停在讲堂门口办事，和 `job`：`sweep` / `carry` / null，出去做事的那一趟从起身到坐下都带着），一轮 15 分钟（PROTOCOL 43 以前是 10 分钟）；服务器不存、不广播，不进 `Room.people`、不算人数，竹林精舍回 `[]`。
  `monkCushions(world)` 是留给他们的 8 个坐垫（大殿最靠近佛像那一排、走道左右各 4 个）：访客在上面坐下回 `no{a:'state', reason:'monk'}`，僧人去经行时也一样；重启时存档里正好坐在上面的人改成站着。
  向僧人鞠躬（PROTOCOL 43）：`do{a:'bow', to:'monk0'…'monk7'}`，距离、冷却、同一对一分钟一次都和向访客鞠躬一样；他在打坐、走路（经行、去做事的路上）、起身、准备坐下就回 `no{a:'bow', reason:'monk'}`。成功照旧是 `ev{a:'bow', by, t0, to:'monk3', back:false}`，只发给看得到鞠躬的人的访客；僧人在 `t0 + MONKS.bowBackMs` 回礼（站着微微低头，不合掌、不弯腰，见 DECISIONS 2026-12-16），各自的画面照这个时间演，服务器不另发消息。停着扫地、停在讲堂门口时（PROTOCOL 44）也会回礼。提示不用真人的「已回礼」，也没有「回礼」按钮。
- 动作的拒绝原因：cooldown / room / far（离物件太远，或鞠躬时离对方超过 `reach` 米）/ mine / full / target / pair / worship（还在三拜，#246）
- `bye` 的原因：full / busy / origin / version / flood / hello / replaced / restart / watchfull
- 改了消息格式就把 `PROTOCOL` 加 1，旧页面会被提示刷新。**浏览器也用到的规则改了（例如地图 `WORLD`、动作表）也要加 1**：旧页面用旧地图寻路、画画面，会和服务器对不上（#95 Codex）。
- 直接去一处（#745，PROTOCOL 55）：入寺的 `hello` 可以带 `go: <地图>`，人直接落在那张图的到达点 `spawn`，第一份快照就是那张图。服务器照登记的地图查表，不认得的名字当没有写、照常进寺，不回错误；观礼的 `hello` 不看。
  限流照入寺的（山门令牌桶、排队、座位、同 IP 上限），每条连线只认一次。同一个 token 回来的人也送过去（照传送：旧图看得到他的人收到 `ev:leave`），但静坐、礼拜中，或 `GO_MS` 内刚换过图的，留在原来的地方。
  浏览器只在网址有 `?go=` 时带，拿到入寺快照就不再带，所以断线重连留在原地；重新整理这个网址会再送一次。
- 须弥山 `sumeru`、忉利天 `trayastrimsa`（#673，PROTOCOL 46）：入口物件带 `edge: true` 的没有牌子，画面看到自己走进它的带子（中心 `x`、`z`，半宽 `hw`、半深 `hd`；`edgeAt()`）就送 `go{map}`；被回 `no{a:'go', wait}` 而人还在带子里，等 `wait` 到了再送一次，走开就不送，服务器照旧查距离、冷却和入寺令牌。目的地的地图写了 `arrive[来的地图]` 就落在那里，没写照 `spawn`。消息格式没变。
- 夜摩天 `yama`（#706，PROTOCOL 47）：忉利天北边的 `toYama` 带子上去，夜摩天最南边的 `toTrayastrimsa` 回来，落在忉利天 `arrive.yama`。消息格式没变。
- 龙宫 `naga`（#705，PROTOCOL 48）：须弥山海边东岸的 `toNaga` 带子下去（开在东边，`hd` 大于 `hw`），龙宫海边的 `toSumeru` 回来，落在须弥山 `arrive.naga`。消息格式没变。
- 祇树给孤独园 `jeta`（#715，PROTOCOL 50）：竹林精舍西边横路尽头的 `toJeta` 带子过去，园子东边尽头的 `toBamboo` 回来，落在竹林精舍 `arrive.jeta`。两处实际相距很远，连在一起是设计。消息格式没变。
- 兜率天 `tushita`（#716，PROTOCOL 52）：夜摩天最北边、最高的云边 `toTushita` 带子上去，兜率天最南边的 `toYama` 回来，落在夜摩天 `arrive.tushita`。消息格式没变。
- 兜率天的师子座搬到四十九重宫正南（#716，PROTOCOL 74）：`shared/tushita.js` 的 `THRONE`、`TREES`、落脚点变了，挡路的地方跟着变；`toYama` 写了 `yaw`。消息格式没变。
- 灵鹫山 `gijjhakuta`（#730，PROTOCOL 53）：竹林精舍东边横路尽头的 `toGijjhakuta` 带子过去，山脚的 `toBamboo` 回来，落在竹林精舍 `arrive.gijjhakuta`。入口物件可以写 `yaw`（只给画面用：刚到时朝哪边看）。消息格式没变。
- 五台山佛光寺 `foguang`（#714，PROTOCOL 54）：山水寺院云顶塔院西边多了一条山路（`shared/land.js` 的 `TRAIL`，设计），尽头的 `toFoguang` 带子过去；佛光寺山门外的 `toMountain` 回来，落在山水寺院 `arrive.foguang`。不能飞（人间的寺）。消息格式没变。带子上的 `seen` 只给画面用：落脚点离带子直线这么多米以内，刚到时背对它看。
- 忉利天放大（#710，PROTOCOL 59）：`flySolid` 里方的高物多写 `hx`、`hz`（半宽）。消息格式没变。
- 桑耶寺 `samye`（#737，PROTOCOL 57）：山水寺院藏寺前院东边石板路尽头的 `toSamye` 带子过去，东门外沙地尽头的 `toMountain` 回来，落在山水寺院 `arrive.samye`。消息格式没变。
- 南宋径山寺 `jingshansong`（#736，PROTOCOL 58）：山水寺院佛塔后面多了一条往北的山路（`shared/land.js` 的 `NTRAIL`，设计），尽头的 `toJingshansong` 带子过去；径山寺山脚南边的 `toMountain` 回来，落在山水寺院 `arrive.jingshansong`。不能飞（人间的寺）。消息格式没变。
- 化乐天 `nirmanarati`（#716，PROTOCOL 62）：兜率天西北的岛边 `toNirmanarati` 带子上去，化乐天最南边的 `toTushita` 回来，落在兜率天 `arrive.nirmanarati`。走近才长出来的花、树、亭只是本机画面，不进协议。消息格式没变。
- 他化自在天 `paranirmita`（#716，PROTOCOL 64）：化乐天最北边 `toParanirmita` 带子上去，他化自在天最南边的 `toNirmanarati` 回来，落在化乐天 `arrive.paranirmita`。欲界最高一层，没有再往上的出口。送到身边的宝物只是本机画面，不进协议。消息格式没变。
- 龙宫扩大重做（#762，PROTOCOL 66）：`shared/naga.js` 的尺寸、挡路全换了；龙宫可以飞（海边起飞、顺着宝阶进海是 #788 加的）。消息格式、出口、`?go=naga` 没变。
- 莫高窟 `mogao`（#738，PROTOCOL 63）：山水寺院松风院南边多了一条小路（`shared/land.js` 的 `SANDWAY`，设计），尽头的 `toMogao` 带子过去；莫高窟东岸沙地尽头的 `toMountain` 回来，落在山水寺院 `arrive.mogao`。消息格式没变。
- 净琉璃世界 `vaidurya`（#794）：山水寺院藏寺前院东边多了一座石台（`shared/land.js` 的 `DAWN`，设计），尽头的 `toVaidurya` 带子过去；城外大道最西边的 `toMountain` 回来，落在山水寺院 `arrive.vaidurya`。能飞（`fly: true`）。消息格式没变。
- 弥勒楼阁 `maitreya`（#794，PROTOCOL 78）：婆罗浮屠外院正西的路口（两头石狮中间）多了 `toMaitreya` 带子过去；园子大路最西边的 `toBorobudur` 回来，落在婆罗浮屠 `arrive.maitreya`。能飞（`fly: true`），里外只从门里过（`flyBounds`）。开门、弹指只是本机画面，不进协议。消息格式没变。
- 嵩岳寺 `songyue`（#763，PROTOCOL 65）：山水寺院菩提林北边多了一条小路（`shared/land.js` 的 `HILLWAY`，设计），尽头的 `toSongyue` 带子过去；嵩岳寺山路最南边的 `toMountain` 回来，落在山水寺院 `arrive.songyue`。消息格式没变。
- 桑奇大塔 `sanchi`（#771，PROTOCOL 67）：祇园门外的大路往南（`shared/jeta.js` 的 `SOUTH`，设计），尽头的 `toSanchi` 带子过去；桑奇山路最南边的 `toJeta` 回来，落在祇园 `arrive.sanchi`。两处实际相距很远，连在一起是设计。消息格式没变。
- 阿旃陀石窟 `ajanta`（#772，PROTOCOL 68）：莫高窟崖下的沙地往北沿着河多了一小段（`shared/mogao.js`，设计），尽头的 `toAjanta` 带子过去；阿旃陀谷口的 `toMogao` 回来，落在莫高窟 `arrive.ajanta`。消息格式没变。
- 唐招提寺 `toshodaiji`（#777，PROTOCOL 69）：山水寺院佛塔正南的湖岸往水里伸出一小段（`shared/land.js` 的 `SAIL`，设计：鉴真渡海去的，所以从水边走），尽头的 `toToshodaiji` 带子过去；唐招提寺南大门外那条路最南边的 `toMountain` 回来，落在山水寺院 `arrive.toshodaiji`。消息格式没变。
- 婆罗浮屠 `borobudur`（#778，PROTOCOL 70）：桑奇西门外下山的路多了一段（`shared/sanchi.js`，设计），尽头的 `toBorobudur` 带子过去；婆罗浮屠东路的 `toSanchi` 回来，落在桑奇 `arrive.borobudur`。消息格式没变。
- 泰国森林道场 `thaiforest`（#782，PROTOCOL 71）：竹林精舍佛像亭后面往北多了一小段小路（`shared/bamboo.js` 的 `NORTH`，设计），尽头的 `toThaiforest` 带子过去；森林南边的 `toBamboo` 回来，落在竹林 `arrive.thaiforest`。消息格式没变。
- 飞（#713；悬停是 #788，PROTOCOL 72 重做，取代原来「照离落脚处多远算高度」的弧线）：地图写了 `fly: true` 的（须弥山、忉利天、夜摩天、兜率天、化乐天、他化自在天、龙宫）才可以，别的图回 `nofly`。
  `move{fly: true, x?, z?, h?, land?}`：`h` 是绝对高度，和地图 `elevation` 同一个零点。**没写的那一样 = 停在服务器此刻算出来的地方**，所以放开按键不会弹回去；`{fly: true}` 就是停住。在地上要写 `h` 才起飞。`land: true` 是直着落到 (x, z)（没写就是脚下），落脚处不能站、中间有东西回 `blocked`；浏览器先用 `landRoute()` 找最近能站的地方，飞过去再落。
  **服务器是唯一的来源**：每次收到都自己从此刻的位置照 `glide()`（`shared/room.js`）走一遍这一段，碰到高物、地面、天花板 `flyHigh`（绝对高度；各处不一样高的图另写 `flyTop(x, z)`，现在只有龙宫）、范围 `flyBounds`（没写用 `walk` 的外框）就停在碰到的地方，广播的是真正停的那一点，不回 `blocked`、不绕、不替人升高。平飞 `FLY_SPEED` 14 米/秒，升降 `FLY_LIFT` 7 米/秒、最后 1.5 秒慢慢停，两样各算各的；限流和走路同一套（每秒 4 次）。沿着墙滑是浏览器做的（`public/steer.js` 的 `flyAhead()` 挑滑的方向，再送普通的 `move`）。导航「走过去」用 `flyRoute()`：先升到平着飞得过去的高度；升到顶还过不去（柱、宫比天花板高）就转一次弯，出口在门洞里就在外面降低再飞进去；这样也不行才落地改用走的。
  高物 `flySolid: [{ x, z, r 或 hx/hz, r0?, low?, high, gap? }]`：离地 `low` 到 `high` 米之间不能进；人算半径 0.8 米、高 1.8 米，悬停离地至少 1 米。已经贴在里面的（站在墙边起飞）只能往外，不能更深；陷进 0.3 米以上（灯、树、幢这种半径不到 3 米的细东西是 0.8 米）算站在檐下，头顶最高到离地 3.1 米，飞出来才升得上去；深过 2 米（殿里、塔下）起飞回 `blocked`。加了建筑要跟着写。
  还在空中（`airborne()`：悬停的一直算，降落的到落地为止）：走路的 `move`、动作、坐下、`go` 都回 `no{reason: 'fly'}`；向空中的人鞠躬回 `far`。
  广播：悬停 `ev{a:'move', id, x, z, fly: true, h}`，二进制记录 8（比走路多 2 字节，高度是公分）；降落没有 `h`，记录 7。快照、`ev:join` 里在空中的人多 `fly: true, h, dh`（此刻、要去的高度；降落的没有 `dh`），紧凑的 join 用旗标 64，多 4 字节。走路的 `move`、`join` 一个字节都没变。
  能飞的地图，名单外两层定时补的位置、换层时补的位置是 `ev:join`（此刻在哪里、要去哪里），不是只有目的地的 `move`。
  存档带 `h`：断线重连、换设备、重启都还停在原来的高度；那里不能待了（地图改过）就落在附近能站的地方。
  按键（`public/app.js` 的 `liftKey()`）：空格按住升、放开停，X 或 C 按住降；在地上按空格就起飞。只在能飞的图、焦点在画面上、没有静坐也没有礼拜时才算；焦点在按钮上空格照旧是按那个按钮，在输入框里照旧是打字，访客自己把这几个键设给别的动作时以他的为准。Ctrl 不用（和浏览器的 Ctrl+W 等冲突）。
