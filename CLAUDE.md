# 静山寺 · 给 Claude Code 的工作说明

一座线上山寺：访客看到同一座寺、看得到彼此，可以上香、敲钟、礼拜、拨念珠、点灯、静坐、互相鞠躬，不能聊天。画面随访客当地时间变化，界面有 7 种语言。单台 AWS Lightsail（US$7 方案：1 GB、2 TB 流量，新加坡），网址 https://jingshan.org。同时在寺最多人数是后台设定 `seats`（默认 1,000，#73；上线前照机器调）。

**现在还没上线**：jingshan.org 是开发用的机器，不是运营机器，没有访客，谁看到半成品都无所谓；压测、重启、短时间变慢都可以直接做。
"上线"只指正式开放给访客（Q 版人物做完后由维护者宣布）；加进 main 后自动更新服务器叫"部署"，不叫上线。
正式上线时**换一台新服务器**、用新的钥匙；现在这台和它的钥匙都是开发用的。
**上线前一切以快速开发为原则，一丝一毫都不用考虑访客**：断线、重启、清数据、变慢、看到半成品都不算问题，不要为此多做事、多问。（诚实原则照样写进代码，那是产品本身，不是照顾现在的访客。）

**维护者说的原则，听到的人当场写进本文件**（开 PR，第一级）。只记在自己的笔记或对话里等于白说。

**流程流畅第一，不能被权限卡住**：Claude Code 需要的权限（例如登录服务器做压测、看日志）维护者给一次就好，之后自己做，不要每次等维护者。

**已接手的日常任务不重复确认开工**：按 CONTRIBUTING 核对 Issue 分工与文件冲突后，自主实现、测试、提 PR 和修正评审；协作交接不再逐项找维护者确认。建议仍不自动变成开发任务；新增费用、权限变更或重大未定方向才询问维护者。

**后台设定不加人为的上限**：维护者配置时自己小心；只做基本检查（是数字、范围合理、彼此关系对）。测试阶段、运营阶段都一样。
**参数可调、调了马上看得到负载**：性能相关的参数都放进后台设定；能马上生效的就不用重启；后台同一页看得到服务器负载和改动记录，维护者在实际使用中自己调、自己看。

**后台设定和访客的选项不是"参数开关"**："不加参数开关"只指 2D / 3D 那种功能开关。**吃访客设备资源的画面选项放在前台，由访客自己选**（画质、每个部件用立体几何还是贴图、程序纹理还是图片），后台不管；后台设定只管房间和规则。
**画面效果都做成独立的模块**（草地、碎石、接触阴影、法线贴图、LOD 等）：每个效果在前台都能开关、调参数，访客自己调。维护者在本地看过效果好的就采纳，不用等量过；吃性能的照样做，靠前台开关和默认值控制。

**问维护者之前，先查 DECISIONS 和本文件**：已经定过的、能用这些原则推出来的，就照做，不要再问。

**不能停工**：手上的 Issue 做完了，就照 `docs/ARCHITECTURE.md` 第 12 节的阶段，把下一阶段拆成 Issue、放进 Milestone，接着做。
只有方向性、看感觉的事才标"待决定"、留【Claude Code → 维护者】，等回答的同时先做别的。真的什么都没得做，也要留言说一声，不能悄悄停下。
**不要停下来建议开新会话**：上下文满了 Claude Code 会自动压缩，照样接着做下一件。建议开新会话、等维护者回答，等于停工（2026-11-27 窗口 1 这样停了 6 小时）。
维护者问"要不要开新会话"时：回答"不用"，把交接要点（手上的 Issue、做到哪一步、下一步）写进那个 Issue，然后接着做。

**上线目标：先撑得住 1,000 人再上线**。200 人现在就要优化，不能等人多了再做。
**人数越多越好，不封顶**：1,000 人只是上线的门槛。之后继续优化、继续把极限往上推；每次性能改动都跑极限测试，记下新的天花板（几人开始不达标、几人坏掉、怎么坏的）。
场景参考那烂陀寺和佛陀说法（经里常说"千二百五十人俱"）：大殿坐得下几百人，露天说法的地方站得下上千人，几座院落分散人群；现在的场景太小，十几个人就挤了。
**寺院分几个风格区域**：那烂陀寺（古印度、佛陀时代）是一个区域，唐、西藏等是别的区域，各有自己的建筑风格。先做那烂陀寺。
风格区域之间用**传送**：每个区域一张独立的地图，在山门之类的地方点"前往"过去，只载入所在区域的画面；同一台服务器、全寺总人数照样是真的，山门显示每个区域有多少人。
**区域化降低压力**：一座寺、一个世界，但每座殿、讲堂是一个区域。在里面只同步里面的人；在外面只收到里面有多少人。
走近门口时提示"可以进去，里面有 N 人"；门口附近的人若隐若现地显示（真实的人，只是画得淡）。人数都是真的。

## 第一性原理

这个产品本质上是**一个共享的房间**：一张规则表 + 一个房间状态机。画面、声音、时辰、语言都只是客户端的展示。

- **规则只写一份**：`shared/rules.js`（数字和动作表）+ `shared/room.js`（纯逻辑）。服务器、浏览器演示模式、测试都用这一份。
- **服务器是唯一的事实来源**：客户端只画服务器确认过的东西。
- **诚实是硬约束**（改代码时逐条检查）：
  1. 生产环境里，画面上的每个人都必须对应一个真实连线。演示模式只能用 `?demo` 打开，或在嵌入预览时打开，并一直显示整行横幅。
  2. 看不到大家时（连接中、断线），不画别人、不显示人数，动作按钮变暗。
  3. "已点亮 / 已回礼"这类提示，等服务器回传后才出现。
  4. 承诺由规则保证：一盏灯就是亮一小时，不会被别人挤掉。灯台满了就如实拒绝。

## 目录

```
shared/rules.js      规则表：座位数、宽限期、每个动作的类型 / 冷却 / 寿命 / 位置数 / near；寺院地图 WORLD（= world.js 的 buildWorld()）、走速、名字表大小
shared/world.js      寺院地图（#73，参考那烂陀寺）：buildWorld({ courts }) 产生可走范围、障碍（墙、殿、物件）、区域（大殿、讲堂和门，#75 用）、几个位置范围（zones）；布局草图在 #73
shared/room.js       Room：join / disconnect / remove / setState / move / act / tick / snapshot / toJSON / restore（不碰网络、文件、真实时钟）
                     以及地图几何：walkable / clearPath / findPath / approachPoint / nearObject / posAt（服务器、画面、测试共用）
server/main.js       HTTP 固定路由（文件启动时读进内存）+ WebSocket（ws 库）+ 限流 + 心跳 + 优雅重启
server/metrics.js    运行指标（/health）：事件循环延迟 p50/p99（已减掉 10 ms 的取样间隔，#63）、每秒收发消息数和帧数、字节数、太慢被断开的连接数、CPU、内存、名单重算的耗时和 join / leave 数
server/outbox.js     发送队列（#72）：每个连接的消息每 100 ms 合并成一条二进制消息发出；回给请求者的在处理完请求后立刻发
shared/wire.js       服务器 → 浏览器的线上格式（#72，PROTOCOL 8）：记录的编码 / 解码（JSON、紧凑的 move / join / leave），服务器、浏览器、压测程序共用，测试有测试向量
scripts/loadtest.js  压测：模拟访客走动、挤到大殿、全体鞠躬、同时重连；结果写进 docs/loadtest.md（只连本机或内网、只对压测模式的服务器跑；压测由窗口 2 执行，见 CONTRIBUTING"压测"）
server/interest.js   兴趣范围（纯逻辑，不知道连接）：2 米网格索引、附近约 k 人 + 粘性迟滞（最近 core 人一定在）、被鞠躬时强制可见
server/aoi.js        名单放到另一个核（#122 第 2 步）：主线程的 Interest 说了算，worker（aoi-worker.js）上的副本照操作做、替主线程重算；结果带序号，过时的不用；worker 出错或卡住就改在主线程算
server/store.js      原子存档（临时文件 + rename），坏文件改名保留；room 状态（state.json）和后台设定（settings.json）都用它
shared/settings.js   后台设定表（#20）：每个设定一行（名字、类型、默认值、范围、说明），检查函数，套用到动作表；纯函数
server/admin.js      后台设定页（只监听 127.0.0.1:3001，Nginx 不转发）：照设定表生成表单，存好就请服务重启
server/admin/        后台页的 HTML 和浏览器程序（不在 public/，对外的端口拿不到）
public/index.html    骨架和 CSS（没有内联脚本，CSP 是 script-src 'self'）
public/app.js        连线、界面、动作（诚实原则写在文件开头）
public/steer.js      WASD / 方向键走路（纯函数）：按着的键 + 镜头方向 → 走的方向、这个方向上走得到的最远点；W/A/S/D 是保留键（#27）
public/conn.js       连线的生命周期（纯逻辑，WebSocket 和计时器由外面传进来）：每条连线自己的快照计时器，bye 之后的关闭不另外重连
public/watch.js      观礼（#116）的连线语义（纯函数）：真的入寺快照来了才不再观礼；按"入寺"没抢到座位、排队中断线，重连都回到观礼
public/scene3d/      3D 画面（#30，three.js）：地图从 WORLD 生成，帧率上限（平时 30，静坐 10）。只依赖 shared/ 和 vendor/
                     geom.js 是纯函数（镜头、点地面、障碍），测试直接用；不支持 WebGL 时 app.js 请访客换浏览器
                     temple.js：寺院（佛陀时代：精舍、佛塔、塔门、石栏、菩提树），每个障碍画在 WORLD 的占地上；build.js 合成顶点颜色的几何体
                     anim.js：动作的姿势（纯函数）：以脚为轴前倾、下蹲；长度照 ACTIONS[a].dur，开始时间是服务器的 t0
                     lecture.js：投影幕布与标为录播的讲经人物，不计访客人数
                     sky.js：时辰（纯函数）：天色、光线、太阳方向、灯笼、星星跟着访客当地的钟点渐变；不做季节
                     effects.js：#73 画面效果调度与本机设置；effects-panel.js 在环境面板中提供独立开关和参数
                     bevel / walls / paving / variation / terrain / grass / gravel / leaves / contact / normal-map：独立效果模块；materials 共享材质与米制 UV
                     environment.js：本地时间／天气预览与天气光照参数（#81）；复用 skyAt，不改变服务器时间和规则
                     weather.js：单网格雨线，复用几何；阴雨雾切换在时辰面板，一键恢复实时／默认
                     people.js：Q 版僧人（程序生成的低多边形 + 顶点颜色，大家同一种颜色）；只画服务器确认过的人，看不到大家时不画别人
public/vendor/       第三方程序原样复制（three.js 0.185.1 官方压缩版，MIT），测试检查 SHA-256
public/audio.js      Web Audio 合成的环境声与动作声
public/lecture.js    讲堂录播：点击开始听、对齐公共进度、字幕；不显示普通播放器控件
shared/lectures.js   节目单校验与 UTC 日排播纯函数；服务器、浏览器、测试复用
server/lecture-media.js 白名单媒体文件的 Range 流式读取与公开节目单，大文件不进 World 内存
public/i18n.js       7 种语言，缺的词条用英文；只允许 <br> 这一种 HTML
public/commands.js   斜杠命令和快捷键（纯函数）：命令框只接受 / 开头的动作命令，不是命令就拒绝，什么都不发送
public/walk.js       走过去：寻路拆成直线段，一段一段发 move，服务器确认后才算；到了再做事
public/demo.js       演示模式：浏览器里跑同一个 Room，再加模拟访客（也一段一段走过去，守同样的规则）
test/*.test.js       node --test：规则、地图与寻路、服务器攻击场景、演示模式、翻译完整性与名字表
deploy/              setup-ec2.sh（可重复执行）、jingshan-deploy.sh（deploy 用户的唯一命令）
```

## 协议（版本号在 rules.js 的 PROTOCOL）

- 客户端 → 服务器：`hello{v, token, watch?}`、`move{x, z}`、`do{a, to?, n?}`、`state{sitting?, away?}`、`ping`
- 服务器 → 客户端：`snapshot`、`ev{a, ...}`、`no{a, reason, wait?}`、`ack{a:'beads', n}`、`total{beads}`、`count{n}`、`rc{n}`、`queue{pos}`、`watch{free}`、`bye{reason}`
- 入场限流（#116，PROTOCOL 14）：每秒最多放后台设定 `joinRate`（默认 `JOIN_RATE` 100）个 `hello` 入寺（令牌桶，最多攒十分之一秒的量），其余在山门外按到的顺序排队，
  收到 `queue{pos}`（第几位，1 = 下一个）：位置变了才发、每秒最多一次，没变也每 5 秒发一次（浏览器收到就重新计 15 秒的快照计时，不重连）。断线重连的人一样排队。
  排队的人还没入寺：不算人数、画面上不画别人、按钮变暗，横幅显示"山门外人多，请稍候（排在第 N 位）"。`/health` 的 `queue` 是排队人数。
- 观礼（#116、#12，PROTOCOL 16）：寺里满了（`bye:full`），浏览器的横幅给"观礼"按钮，按了就送 `hello{watch: true}`。观礼的人**不进 Room、没有自己的小人、不算人数**，按钮变暗；
  快照是 `{watch: true, you: null, free, people}`，`people` 是山门（`WORLD.spawn`）附近最近的后台设定 `watch.n`（默认 120）个真实的人（都带 `l: 1`），之后每 `watch.ms`（2 秒）重算一次，
  只发位置和状态（不发动作），所有观礼的人共用一份；离开、断线（暂离）马上发，不留假人。钟声、供奉、人数、区域人数照常收到。
  空位数变了发 `watch{free}`；有空位时横幅给"入寺"按钮，同一条连线送一般的 `hello`（还是满的回 `no{a:'hello', reason:'full'}`，留在观礼）。`/health` 的 `watchers` 是观礼人数。
- 区域（#75，`WORLD.regions`：大殿、每间讲堂）：在区域里只收到同一个区域里的人，在外面只收到外面的人；门里门外 `NEAR.doorM`（3）米内的人互相看得到（画面画得淡一点）。
  `rc{n: {hall: 600, lecture1: 20, …}}` 是每个区域里的真实人数，变了才发给所有人，最多每秒一次；快照里也有 `rc`。走近别的区域的门口，画面提示"可以进去，里面有 N 人"。鞠躬照样不管区域，一定送到。
- 线上格式（PROTOCOL 8，#72，`shared/wire.js`）：服务器发的是二进制消息，里面是好几笔记录，按顺序拆开就是上面这些对象（`public/conn.js` 用 `decode`）。
  `move`、`join`（没有进行中的动作时；名单外的层放在旗标里，PROTOCOL 15）、`leave`、动作（合掌、鞠躬……，PROTOCOL 13）、`tier`（换层，PROTOCOL 15）用紧凑的记录（坐标是公分的整数），其他的是 JSON 记录。**只有 `bye` 用文字 JSON**（旧页面也看得懂 `bye:version`）。客户端 → 服务器照旧是 JSON 文字。
  别人的事件最多晚 100 ms（`server/outbox.js` 的 `FLUSH_MS`）；回给你自己请求的（`no`、`ack`、快照、`pong`）处理完就发。`bye` 一定是最后一条。
- 兴趣范围（`rules.NEAR`）：每人只收到附近约 `k` 人的 `join / leave / move / state` 和个人动作，每 `everyMs` 重算（分 5 批，每 `everyMs / 5` 重算五分之一的人）。
  最近 `core` 人一定看得到；排进前 `k` 名加入；已经看得到的人，还在前 `exit` 名、**或者**离你不超过 `max(stayX × 第 k 名的距离, 第 k 名 + stayM 米)` 就留着（粘性迟滞，#72）；空位由近到远补到 `k`。
  `k` / `exit` 是排名的迟滞，不是人数上限；每人名单的硬上限是 `max`（含下面固定的人）。新来的人在下一次重算时才出现在别人的名单里。
  `ev:join` / `ev:leave` 也用来表示"进入 / 离开你的视野"。钟声、供奉物、`expire`、`total`、`count` 发给所有人。
  鞠躬事件一定送到鞠躬的人和被鞠躬的人，不论双方名单上有没有对方。对方原来不在你的名单里，就先发他的 `ev:join`，并在 `pinMs` 内一直让你看得到他；
  你的名单已经满了（`max`）就不发 `join`、不固定，只送鞠躬（画面照样提示，只是不画弧线）。
- 名单外两层（#137，PROTOCOL 15，后台设定 `near.far`…`near.distMax`）：近处（上面的名单，层 0）以外，**远处**（层 1）排到第 `far` 名、每 `farMs` 重算一次；
  **更远**（层 2）是 `far` 以外按距离稳定抽样（照 id 的哈希，同一个人抽到了就一直是他；`dist1M` 米内 `dist1Pct`%、`dist2M` 米内 `dist2Pct`%、再远 `dist3Pct`%，最多 `distMax` 人），每 `distMs` 重算。
  两层都只收到位置（每 `farMs` / `distMs` 发一次最新的目的地）、状态（静坐、暂离，马上发）和 join / leave，**不发动作**；离开马上拿掉。三层合起来才是"看得到"：
  进出这个范围才发 `join`（远处两层带 `l: 1 / 2`）/ `leave`，在层与层之间换只发 `ev{a:'tier', id, l}`；快照里名单外的人也带 `l`。远处的人向你鞠躬，就搬到近处（`tier` 0）。
  `far = 0` 关掉这两层。三层都在 worker 上算（`server/aoi.js`）。
- 人数：快照的 `count` 和 `count{n}` 是全寺在场的真实人数（画面上只画附近的人，人数照样是全寺的）。
- 设定：快照的 `cfg` 是画面也要用同一个值的后台设定（`settings.js` 里 `browser: true` 的，例如 `seats`、`courts`、`bow.cooldown`、`bow.reach`）。没有 `cfg`（演示模式）就用规则表的默认值。
  同一份也在 `GET /cfg.json`：浏览器在建 3D 画面**之前**先拿，照院落数 `courts` 换地图（`setWorld`）；之后快照的 `courts` 不一样（后台改了、服务重启）就重新载入一次（#73）。
- 快照和 `ev:join` 里的人：`{id, seat, color, n, sitting, away, x, z, dx, dz, act?}`。`x, z` 是此刻的位置，`dx, dz` 是目的地，`n` 是名字编号。
  `act{a, t0, to?}` 是进行中的动作（`t0` 是服务器时间，`ACTIONS[a].dur` 毫秒内有效，一走动就结束），后进来的人用快照的 `now - t0` 从正确的进度开始播放。
  动作事件 `ev{a, by, t0, ...}`（供奉物是 `ev{a, item, t0}`）也带服务器时间 `t0`，实时事件和快照恢复用同一个时间基准。每人同一时间只有一个进行中的动作，新的取代旧的。
- 移动只同步目的地：`ev{a:'move', id, x, z}`。服务器和各个画面都从各自"此刻的位置"按 `WALK_SPEED` 直线走过去。
  目的地要能站、直线不能穿过障碍（绕路由客户端拆成几段），任意 1 秒内最多 `MOVE_PER_SEC` 次；
  不行就回 `no{a:'move', reason:'blocked'|'rate', x, z}`，带上服务器认为的位置。静坐中移动 = 起身（先发 `ev:state`）。
- 动作的拒绝原因：cooldown / room / far（离物件太远，或鞠躬时离对方超过 `reach` 米）/ mine / full / target / pair
- `bye` 的原因：full / busy / origin / version / flood / hello / replaced / restart
- 改了消息格式就把 `PROTOCOL` 加 1，旧页面会被提示刷新。**浏览器也用到的规则改了（例如地图 `WORLD`、动作表）也要加 1**：旧页面用旧地图寻路、画画面，会和服务器对不上（#95 Codex）。

## 加一个新动作（例如"供花"）

1. `shared/rules.js` 的 `ACTIONS` 加一行，例如 `flower: { kind: 'offering', cooldown: 60_000, ttl: 30 * 60_000, slots: 24, perPerson: 1, near: 'flowerstand' }`。
   要站在物件旁边才能做的，在 `shared/world.js` 的 `buildWorld()` 里加物件（`objects`：位置、reach）和它的占地（`blocks`）；原地就能做的不写 `near`。
   再加 `ui: { icon, key, slash }`：图标、默认快捷键（不能和别的重复）、英文斜杠命令。`npm test` 会检查。
2. `shared/room.js` 不用改：它按 `kind` 通用处理。
3. `public/scene3d/temple.js` 的 `MODELS` 加一个画花台的函数（键和 `WORLD.blocks` 一样）。点一下就会去做 `near` 是它的那个动作，不用另外接。
4. `public/i18n.js` 每种语言加 `a_flower`、`mine_flower`、`full_flower` 等词条，以及斜杠别名 `sl_flower`（例如 `'供花|花'`，同一种语言里不能和别的命令重复）。`npm test` 会检查有没有漏。
5. `public/app.js` 的 `Act` 加一行。底栏已经有 6 个按钮，新的供奉建议放进"供奉"面板，或者只能点场景里的物件。

## 常用命令

```bash
npm install          # 第一次（只有一个依赖：ws）
npm test             # 全部测试，必须通过才能提交
npm start            # 本地运行 http://localhost:3000 ；加 ?demo 看演示，?hour=6 预览时辰、?weather=rain 预览雨天，?lang=th 指定语言，?debug 暴露 window.__js
LOADTEST=1 LOADTEST_SEATS=250 PORT=3100 npm start   # 压测模式的服务器：座位数放宽、存档写进临时文件夹；设了 ALLOWED_ORIGINS 就拒绝启动
node scripts/loadtest.js --url ws://127.0.0.1:3100/ws --n 200 --minutes 3
# 两台（窗口 2 执行）：开发机 LOADTEST=1 HOST=<开发机内网 IP> PORT=3910 node server/main.js；压测机 node scripts/loadtest.js --url ws://<开发机内网 IP>:3910/ws --n 1000
```

## 部署

推送到 `main` → GitHub Actions 跑测试 → 通过后用部署专用密钥 SSH 到 `deploy@服务器`（Lightsail；Secrets 和脚本名字里的 EC2 是历史原因）。这把钥匙只能执行 `/usr/local/bin/jingshan-deploy`：读入代码包、新建版本、切换、重启、检查，失败自动退回。

- 服务器上：代码在 `/opt/jingshan/current`（属于 deploy，服务只读），数据在 `/var/lib/jingshan`，设定在 `/etc/jingshan.env`。
- 服务以 `jingshan` 系统用户运行，只监听 127.0.0.1，由 Nginx 对外，限内存 300 MB。
- 维护者自己用 `ubuntu` 账号和自己的密钥登录。
- 后台设定页（#20）：`ssh -i <钥匙> -L 3001:127.0.0.1:3001 ubuntu@<服务器>`，然后浏览器开 `http://localhost:3001`。
  改过的值存在 `/var/lib/jingshan/settings.json`（只存改过的，部署不会盖掉），按"保存并重启"后服务重启生效，访客自动重连。
  优先顺序：后台改过的值 > 环境变量（`/etc/jingshan.env`、测试、压测）> 设定表的默认值。`ADMIN_PORT=off` 关掉后台页；压测模式不开。
  加一个设定 = 在 `shared/settings.js` 加一行，再在用到它的地方读 `cfg`（服务器）或快照的 `cfg`（画面，要标 `browser: true`）。

## 还没做的事（按优先级）

- [x] 在本地执行 `npm install` 生成 `package-lock.json` 并提交，然后把 CI 的 `npm install` 改成 `npm ci`
- [x] 把 workflow 里的 actions 固定到提交 SHA（checkout v7.0.1、setup-node v7.1.0）
- [ ] 请母语人士审校泰文、越南文、日文、韩文
- [x] 无障碍：键盘可以向别人鞠躬（Tab / Shift+Tab 按远近选人，读屏会念出名字和距离，Enter 鞠躬，Esc 取消）
- [ ] 更多语言（缅甸文、高棉文、僧伽罗文、印地文）；从右到左的语言需要另外调整布局
- [ ] 上线前：备份和恢复演练。备份不放在同一个云账号里、要加密（存哪里、钥匙由维护者定）；上线换新服务器那次就当恢复演练，记下中断多久、恢复到哪一刻（#83）
- [ ] 同 IP 上限挡不住大量代理 IP 占座（没有账号体系就无法彻底解决），必要时在 Nginx 层加更严格的限制

讲堂媒体（#76）：正式节目由 `public/lectures.json` 配置，素材接入与 UTC 排播方式见 `public/lecture-media/README.md`。没有素材时显示“暂无节目”；尚未引入真实大德录音或付费 TTS。

讲堂也支持真人录播音视频：首批方向为宣化上人或英语授课喇嘛，视频用幕布、音频用通用录播人物，不计访客；每天排播、点击开始听。维护者希望免费传播、投诉时可下架，不逐集重复请示；素材优先采用官方明确开放的转载或嵌入渠道，项目免费不作为版权方许可证明。见 DECISIONS.md 的 2026-11-27 条目。

#73 画面参数只存在本机 `js_effects_v1`，不发业务消息。低功耗设备或触屏初次默认关闭草、落叶、接触阴影、法线，保留手动选择；没有自动画质。立体砖每帧最多构建一段，另设 2ms 启动预算，可见最多 24 段、不可见缓存 8 段；关闭即释放实例。殿内剖开屋顶显示内部，装饰柱落在既有墙占地，不改 WORLD。地面混合纹理和法线均为程序生成，法线不是扫描资产；接触阴影为柔边贴地平面。
