# 静山寺 · 给 Claude Code 的工作说明

**最高规则：所有汇报都写在 GitHub，不在会话窗口汇报**（维护者 2026-12-01，延续 2026-11-27 的沟通规则）。所有会话（窗口 1、前端、审计、子代理）的进度、结果、问题、发现（含测量、旧数据）、建议及要维护者决定或做的事（含机器操作），一律写相关 Issue / PR，标【Claude Code → 维护者】或【窗口 N → 对方】；只回一句「写在 #N」，不在会话写报告、表格、清单，也不在那里等回答。已经在会话说过的须补到 GitHub。建议按 CONTRIBUTING「外部建议」开【建议】Issue 或在相关 Issue / PR 留言，让所有人看得到、有记录。维护者原则上不在会话窗口交流。

## 项目与开发阶段

一座线上山寺：访客共享一座寺、看得到彼此，可上香、敲钟、礼拜、点灯、静坐、互相鞠躬，不能聊天；画面随访客当地时间变化，界面有 7 种语言。单台 AWS Lightsail（US$7 方案：1 GB、2 TB 流量，新加坡），https://jingshan.org 。同时在寺人数上限由后台 `seats` 决定（默认 1,000，#73；正式运营前照机器调）。

**统一术语**（维护者 2026-12-02）：网站机 = jingshan.org 所在服务器；devbox = 用于运行 Claude 编写代码的机器；压测机 = 用于产生压测负载的机器。部署 = 更新网站机（main 自动部署）；上线 = 部署。默认网站处于开发或内测阶段，正式运营（正式对访客开放）由维护者在 Q 版人物做完后另行通知。

**开发或内测阶段以快速开发为原则**：现阶段网站机没有访客，不用考虑访客看到半成品、断线、清数据、变慢；压测、重启可以直接做，不为此多做事、多问。诚实原则仍是产品硬约束。正式运营时换新服务器、新钥匙；现有网站机和钥匙仅供开发或内测。

## 协作与持续工作

- **持续工作，不等人**（2026-12-01）：按优先级做事，不因等待压测、合并、回答或后台程序结束本轮。遇到阻塞就做下一件不受阻的事；手上没任务时遍查两个仓库（私有、temple-front）的 Issue / PR，按 `docs/ARCHITECTURE.md` 第 12 节拆下一阶段 Issue、放入 Milestone 并继续。确实无事可做才在 GitHub 留言说明，不能悄悄停工。一般任务自己做以节省额度；独立、互不冲突的任务可交子代理，每个有独立分支、PR、验收方法（如 Windows 上 npm test 全过），同批文件不并行分派。
- **授权与决策**：流程流畅第一；服务器压测、日志等所需权限由维护者给一次，授权内自行使用。已接手任务按 CONTRIBUTING 核对分工和文件冲突，自主实现、测试、提 PR、修评审，不重复确认开工或交接；建议不自动成为开发任务。问之前查 DECISIONS 和本文件，已定、可推导、已批准的不再问。只有新增费用、权限变更、钥匙本身或重大未定方向（含看感觉的方向）才询问维护者、由其决定：每件单开「待决定」Issue，标【Claude Code → 维护者】，在 #143 汇总链接、问题、推荐方案；不重复通知，回复后更新状态，等待期间继续别的事。维护者说的原则由听到的人当场写进本文件（开第一级 PR），不只留个人笔记或会话。
- **合并与审计**（2026-12-01）：依 CONTRIBUTING「合并」，第一级不送审计，作者确认测试、CI 通过且无冲突后自行合并，不等其他 AI。第二级（密钥和部署权限、`deploy/`、`.github/`、Nginx 对外开放、正式运营后可能丢访客数据、第一性原理或诚实原则）标题及标签均标「二级」，由专门审计会话审过后合并（该会话只审重大事项），作者修正审计意见；未标为第一级。审计不能代替维护者决定费用、待决定的方向和钥匙本身。事后审计照旧。ChatGPT、Codex 等评审意见不一定对，不照单全收，逐条查证（重现、失败测试、量数字），成立才改；不成立或不值得则在评审下说明理由，性能推测先量再决定。
- **不因上下文停工**：Claude Code 自动压缩；不要停下来建议开新会话或等待维护者回答（2026-11-27 窗口 1 因此停 6 小时）。维护者问是否开新会话时答「不用」，将手上 Issue、进度、下一步写入相关 Issue 后接着做。

## 参数、画面与性能

- **后台参数**：只管房间和规则，性能参数均放入后台设定、可调、能即时生效就不重启；同页显示负载与改动记录供维护者实调。测试、运营均不加人为上限，只检查数字、合理范围及相互关系。性能参数标低/中/高（文字、不只颜色）及主要影响 CPU / 内存 / 下行 / 延迟；悬停或触屏点击显示对照值、原始数值与变化、人数/场景/版本、报告链接。未测、无效、噪声内差异如实标明，不编数字；实验后顺手更新（2026-11-27）。
- **前台画面**：「不加参数开关」只指 2D/3D 等功能开关；消耗访客设备资源的画质、几何/贴图、程序纹理/图片等由访客自行选择。草地、碎石、接触阴影、法线、LOD 等独立模块各有前台开关和参数；维护者本地看过效果好的就采纳，不用等测量，吃性能的效果照样做，靠开关及默认值控制。V6.7.18 起所有实验原型技术与画面效果逐项移植成模块，不照搬 HTML、不只归档/笼统推迟/自行省略；有异议逐条交维护者决定。清单 #74（布局 #73、渐进几何 #133），新版本继续补入。
- **性能目标**：先撑 1,000 人再正式运营，200 人阶段就优化，人数不封顶，继续把极限往上推；每次性能改动跑极限测试，记录不达标人数、坏掉人数及方式。优先整体事件循环、CPU、内存、每人下行、入寺/重连、容量，鞠躬/合掌送达延迟仍记录但后续专门处理（2026-11-28）。
- **长期占座**（2026-12-01）：允许长期、永久在线，不因静坐、不动、背景页面或长期不活动踢出，禁止闲置超时；一个月完全不动仅作为异常观察。真正断线宽限期、主动离寺、座位规则照旧。
- **地图与区域**：参考那烂陀寺、佛陀说法（经中「千二百五十人俱」），大殿容几百人、露天说法场容上千人、多个院落分流，避免十几人即拥挤。先做古印度佛陀时代那烂陀，唐、西藏等独立风格地图；山门等入口传送，仅载当前地图画面，同服务器，全寺与各地图人数真实，山门显示各地图人数。一座寺、一个世界；每殿/讲堂为区域，里面只同步里面的人，外面只收里面人数；门口提示「可以进去，里面有 N 人」，附近真人若隐若现显示。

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
shared/bamboo.js     第二张地图竹林精舍（#414）：buildBamboo()，格式和 buildWorld() 一样；没有菜园、落叶、工地。入口物件带 to（目的地图）：那烂陀的 toBamboo、竹林的 toNalanda
shared/room.js       Room：join / disconnect / remove / setState / move / act / go / tick / snapshot / toJSON / restore（不碰网络、文件、真实时钟）；按地图的状态在 MapState（#414）
                     以及地图几何：walkable / clearPath / findPath / approachPoint / nearObject / posAt（服务器、画面、测试共用）
                     MapState（#414）：每张地图一份的 world、蒲团、礼拜垫、供奉、钟的冷却、菜园、落叶、砖；Room.maps、每人 p.map（现在只有默认的 nalanda）；人、座位、token、候补是全寺一份
server/main.js       HTTP 固定路由（文件启动时读进内存）+ WebSocket（ws 库）+ 限流 + 心跳 + 优雅重启
server/static-routes.js 对外给的静态档的路由表、类型、安全标头（#329：唯一的一份，Node 和部署时的静态发布都照它；不在表里的 404）
scripts/build-static.mjs 部署时做静态发布（#329）：static/r/<P>/（照内容的前缀、预压 .gz、几何清单）+ static/live/（首页指到 /r/<P>/）；不执行 public/ 的程序
server/metrics.js    运行指标（/health）：事件循环延迟 p50/p99（已减掉 10 ms 的取样间隔，#63）、每秒收发消息数和帧数、字节数、太慢被断开的连接数、CPU、内存、名单重算的耗时和 join / leave 数
server/outbox.js     发送队列（#72）：每个连接的消息每 `flush.ms`（默认 200 ms）合并成一条二进制消息发出；回给请求者的在处理完请求后立刻发
shared/crowd.js      远处人群（#116）：格子人数、只发变化、浏览器减掉已经画出来的人（纯函数）
shared/waitlist.js   入寺候补（#324，服务器接线 #326）：照 token 认人、顺序号当代际，离开只当不在；I2 记账（轮到的 + 山门排队的新访客 ≤ 空位）；和 Room 存在同一个存档里（纯逻辑）
shared/garden.js     公共菜园（#366）：菜畦状态机（空地 → 播种 → 浇水 → 照服务器时间成熟 → 收）和公用水缸；不计时、不按访客存东西；和 Room 存在同一个存档里（纯逻辑）
shared/sweep.js      打扫落叶（#368）：几处固定的落叶，存 [n0, t0]，照服务器时间落回来、到上限为止（不计时）；和 Room 存在同一个存档里（纯逻辑）
shared/wire.js       服务器 → 浏览器的线上格式（#72，PROTOCOL 8）：记录的编码 / 解码（JSON、紧凑的 move / join / leave），服务器、浏览器、压测程序共用，测试有测试向量
scripts/loadtest.js  压测：模拟访客走动、挤到大殿、全体鞠躬、同时重连；访客流动（`--scenario churn`：来来去去、满了就观礼、突发）；多地图（`--scenario maps`：一部分人传送到竹林精舍、一成来回，#414）；键盘走路（`--scenario wasd`：照浏览器的 WASD 节奏，量持续操控的成本，#10）；结果写进 docs/loadtest.md（只连本机或内网、只对压测模式的服务器跑；压测由窗口 2 执行，见 CONTRIBUTING"压测"）
scripts/watchload.js 普通观礼的压测（#200）：很多人每 every 拿一次 /watch.json、拿候补租约照 next 续；只连本机或内网，共享画面里有 loadtest: true 才跑（可以打 Node，也可以打前面的 Nginx）
server/interest.js   兴趣范围（纯逻辑，不知道连接）：2 米网格索引、附近约 k 人 + 粘性迟滞（最近 core 人一定在）、被鞠躬时强制可见；服务器每张地图一个（和它的 worker），发给"大家"的事件只发给同一张图的人（#414）
server/aoi.js        名单放到另一个核（#122 第 2 步）：主线程的 Interest 说了算，worker（aoi-worker.js）上的副本照操作做、替主线程重算；结果带序号，过时的不用；worker 出错或卡住就改在主线程算
server/store.js      原子存档（临时文件 + rename），坏文件改名保留；room 状态（state.json）和后台设定（settings.json）都用它
shared/settings.js   后台设定表（#20）：每个设定一行（名字、类型、默认值、范围、说明），检查函数，套用到动作表；纯函数
shared/perf.js       后台设定的实测性能影响（#171）：每个设定量过的对照（人数场景、版本、报告），等级照数字算（< 10% / 10–30% / > 30%、噪声、实验无效）；后台页画 1–3 格，没有的显示"未测"
server/admin.js      后台设定页（只监听 127.0.0.1:3001，Nginx 不转发）：照设定表生成表单；能马上生效的存了就生效，要重启的请服务重启；负载面板、改动记录（#139）
server/admin/        后台页的 HTML 和浏览器程序（不在 public/，对外的端口拿不到）
public/index.html    骨架和 CSS（没有内联脚本，CSP 是 script-src 'self'）
public/app.js        连线、界面、动作（诚实原则写在文件开头）
public/steer.js      WASD / 方向键走路（纯函数）：按着的键 + 镜头方向 → 走的方向、这个方向上走得到的最远点；W/A/S/D 是保留键（#27）
public/conn.js       连线的生命周期（纯逻辑，WebSocket 和计时器由外面传进来）：每条连线自己的快照计时器，bye 之后的关闭不另外重连
public/watch.js      观礼（#116）的连线语义（纯函数）：真的入寺快照来了才不再观礼；按"入寺"没抢到座位、排队中断线，重连都回到观礼
public/httpwatch.js  普通观礼（#200 第 4 部分，纯函数）：实时观礼满了改拿共享画面 /watch.json：错峰、退避、太旧就如实说更新暂停
public/cooldown.js   冷却的本地提示（纯函数）：记下从什么时候开始算；后台改了冷却（cfg）照"开始 + 新的冷却"重算，缩短了马上放开
public/scene3d/      3D 画面（#30，three.js）：地图从 WORLD 生成，帧率上限（平时 30，静坐 10）。只依赖 shared/ 和 vendor/
                     geom.js 是纯函数（镜头、点地面、障碍），测试直接用；不支持 WebGL 时 app.js 请访客换浏览器
                     temple.js：寺院（佛陀时代：精舍、佛塔、塔门、石栏、菩提树），每个障碍画在 WORLD 的占地上；build.js 合成顶点颜色的几何体
                     anim.js：动作的姿势（纯函数）：以脚为轴前倾、下蹲；长度照 ACTIONS[a].dur，开始时间是服务器的 t0
                     lecture.js：投影幕布与标为录播的讲经人物，不计访客人数
                     sky.js：时辰（纯函数）：天色、光线、太阳方向、灯笼、星星跟着访客当地的钟点渐变；不做季节
                     effects.js：#73 画面效果调度与本机设置；effects-panel.js 在环境面板中提供独立开关和参数
                     bevel / walls / paving / variation / terrain / grass / gravel / leaves / contact / normal-map：独立效果模块；materials 共享材质与米制 UV
                     height.js（纯函数）/ relief.js：地势轻微起伏（#73）：同一个 heightAt(x, z) 给地面、石板路、草 / 碎石 / 落叶、接触阴影、人物、镜头、点地面走路用；
                     建筑、殿、讲堂、说法场、山门、物件周围和地图边缘压平，只有画面用（服务器、寻路照旧是平面，不改协议）；前台开关和幅度
                     environment.js：本地时间／天气预览与天气光照参数（#81）；复用 skyAt，不改变服务器时间和规则
                     weather.js：单网格雨线，复用几何；阴雨雾切换在时辰面板，一键恢复实时／默认
                     people.js：Q 版僧人（程序生成的低多边形 + 顶点颜色，大家同一种颜色）；只画服务器确认过的人，看不到大家时不画别人
                     monk-vat.js：人物低模（#168，Tripo 1000 Mesh、1,818 面）：GPU 顶点动画（VAT）+ 一个 InstancedMesh 画所有人；people.js 的程序模型留作看不见的替身（选人、姿势），载入失败或前台关掉就照旧画替身
public/models/       人物低模的资料（VAT、uv、三角形、颜色图），格式和授权见 README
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

- 客户端 → 服务器：`hello{v, token, watch?}`、`move{x, z}`、`do{a, to?, n?}`、`state{sitting?, away?}`、`go{map}`、`ping`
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
- 设定：快照的 `cfg` 是画面也要用同一个值的后台设定（`settings.js` 里 `browser: true` 的，例如 `seats`、`courts`、`bow.cooldown`、`bow.reach`）。没有 `cfg`（演示模式）就用规则表的默认值。
  同一份也在 `GET /cfg.json`：浏览器在建 3D 画面**之前**先拿，照院落数 `courts` 换地图（`setWorld`）；之后快照的 `courts` 不一样（后台改了、服务重启）就重新载入一次（#73）。
- 快照和 `ev:join` 里的人：`{id, seat, color, n, sitting, away, x, z, dx, dz, act?}`。`x, z` 是此刻的位置，`dx, dz` 是目的地，`n` 是名字编号。
  `act{a, t0, to?}` 是进行中的动作（`t0` 是服务器时间，`ACTIONS[a].dur` 毫秒内有效，一走动就结束），后进来的人用快照的 `now - t0` 从正确的进度开始播放。
  动作事件 `ev{a, by, t0, ...}`（供奉物是 `ev{a, item, t0}`）也带服务器时间 `t0`，实时事件和快照恢复用同一个时间基准。每人同一时间只有一个进行中的动作，新的取代旧的。
- 移动只同步目的地：`ev{a:'move', id, x, z}`。服务器和各个画面都从各自"此刻的位置"按 `WALK_SPEED` 直线走过去。
  目的地要能站、直线不能穿过障碍（绕路由客户端拆成几段），任意 1 秒内最多 `MOVE_PER_SEC` 次；
  不行就回 `no{a:'move', reason:'blocked'|'rate', x, z}`，带上服务器认为的位置。静坐中移动 = 起身（先发 `ev:state`）。
- 动作的拒绝原因：cooldown / room / far（离物件太远，或鞠躬时离对方超过 `reach` 米）/ mine / full / target / pair
- `bye` 的原因：full / busy / origin / version / flood / hello / replaced / restart / watchfull
- 改了消息格式就把 `PROTOCOL` 加 1，旧页面会被提示刷新。**浏览器也用到的规则改了（例如地图 `WORLD`、动作表）也要加 1**：旧页面用旧地图寻路、画画面，会和服务器对不上（#95 Codex）。

## 加一个新动作（例如"供花"）

1. `shared/rules.js` 的 `ACTIONS` 加一行，例如 `flower: { kind: 'offering', cooldown: 60_000, ttl: 30 * 60_000, slots: 24, perPerson: 1, near: 'flowerstand' }`。
   要站在物件旁边才能做的，在 `shared/world.js` 的 `buildWorld()` 里加物件（`objects`：位置、reach）和它的占地（`blocks`）；原地就能做的不写 `near`。
   再加 `ui: { icon, key, slash }`：图标、默认快捷键（不能和别的重复）、英文斜杠命令。`npm test` 会检查。
2. `shared/room.js` 不用改：它按 `kind` 通用处理。
3. `public/scene3d/temple.js` 的 `MODELS` 加一个画花台的函数（键和 `WORLD.blocks` 一样）。点一下就会去做 `near` 是它的那个动作，不用另外接。
4. `public/i18n.js` 每种语言加 `a_flower`、`mine_flower`、`full_flower` 等词条，以及斜杠别名 `sl_flower`（例如 `'供花|花'`，同一种语言里不能和别的命令重复）。`npm test` 会检查有没有漏。
5. `public/app.js` 的 `Act` 加一行。底栏已经有 5 个按钮（念珠在 #211 取消了，PROTOCOL 22），新的供奉建议放进"供奉"面板，或者只能点场景里的物件。

## 常用命令

```bash
npm install          # 第一次（只有一个依赖：ws）
npm test             # 全部测试，必须通过才能提交
npm start            # 本地运行 http://localhost:3000 ；加 ?demo 看演示，?hour=6 预览时辰、?weather=rain 预览雨天，?lang=th 指定语言，?debug 暴露 window.__js
LOADTEST=1 LOADTEST_SEATS=250 PORT=3100 npm start   # 压测模式的服务器：座位数放宽、存档写进临时文件夹；设了 ALLOWED_ORIGINS 就拒绝启动
node scripts/loadtest.js --url ws://127.0.0.1:3100/ws --n 200 --minutes 3
# 两台（窗口 2 执行）：网站机 LOADTEST=1 HOST=<网站机内网 IP> PORT=3910 node server/main.js；压测机 node scripts/loadtest.js --url ws://<网站机内网 IP>:3910/ws --n 1000
```

## 部署

推送到 `main` → GitHub Actions 跑测试 → 通过后用部署专用密钥 SSH 到 `deploy@服务器`（Lightsail；Secrets 和脚本名字里的 EC2 是历史原因）。这把钥匙只能执行 `/usr/local/bin/jingshan-deploy`：读入代码包、新建版本、切换、重启、检查，失败自动退回。

- 服务器上：代码在 `/opt/jingshan/current`（属于 deploy，服务只读），数据在 `/var/lib/jingshan`，设定在 `/etc/jingshan.env`。
- 静态档由 Nginx 直接给（#329，安装脚本跑过才生效）：`/r/<P>/…` 在 `/opt/jingshan/static/r`（照内容的前缀、一年不可变快取，留最近 6 个和现在 / 上一版 / 进程那一版的），其他在 `current/static/live`；`/cfg.json`、讲经、`/ws`、观礼照旧给 Node。只改 `public/`（讲经节目单、素材除外）的部署只换 current、不重启；部署时比对 Nginx 和 Node 的安全标头，不一致就退回
- 服务以 `jingshan` 系统用户运行，只监听 127.0.0.1，由 Nginx 对外，限内存 `MemoryMax=50%`（按机器内存的比例，维护者 2026-11-28；909 MB 的机器上约 455 MB，接近 2026-11-27 18:47 定的公式"总量 − 系统 − Nginx − 100 MB 余量"第十五次量出的 460 MB；换机器照 docs/loadtest.md 第十五次再量）
- 连线容量（#200，维护者 2026-11-28：底层不先挡掉正常访客，同时在寺的人数由后台 `seats` 决定）：安装脚本的参数，存进 `/etc/jingshan.env`，之后不带参数照旧；只往上调，机器上已经比这高的不调低：
  Nginx 每个 worker `--nginx-connections`（默认 32768；Ubuntu 默认 768 只撑得住约 740 人）、`--nginx-nofile`（65536）；`--listen-backlog`（16384：Nginx、Node 的 listen backlog 和 somaxconn、tcp_max_syn_backlog，写在 `/etc/sysctl.d/60-jingshan.conf`）；
  `--port-range`（临时端口，默认 10240-65535，新放进来的那一段有服务在听就不放宽）。conntrack 只印出来、不调。Nginx 的设定整组一起换，中途失败整组恢复（#218）
- 维护者自己用 `ubuntu` 账号和自己的密钥登录。
- 后台设定页（#20）：`ssh -i <钥匙> -L 3001:127.0.0.1:3001 ubuntu@<服务器>`，然后浏览器开 `http://localhost:3001`。
  改过的值存在 `/var/lib/jingshan/settings.json`（只存改过的，部署不会盖掉），按"保存"：标"马上生效"的不用重启；有一项要重启（座位、院落、讲经排播）就服务重启，访客自动重连（#139）。页面上面是负载面板和改动记录。
  优先顺序：后台改过的值 > 环境变量（`/etc/jingshan.env`、测试、压测）> 设定表的默认值。`ADMIN_PORT=off` 关掉后台页；压测模式不开。
  加一个设定 = 在 `shared/settings.js` 加一行，再在用到它的地方读 `cfg`（服务器）或快照的 `cfg`（画面，要标 `browser: true`）。要马上生效就标 `live: true`，并在 `server/main.js` 的 `applySettings` 里换上新值（读 `cfg` 时每次都读的不用另外做）。

## 还没做的事（按优先级）

- [x] 在本地执行 `npm install` 生成 `package-lock.json` 并提交，然后把 CI 的 `npm install` 改成 `npm ci`
- [x] 把 workflow 里的 actions 固定到提交 SHA（checkout v7.0.1、setup-node v7.1.0）
- [ ] 请母语人士审校泰文、越南文、日文、韩文
- [x] 无障碍：键盘可以向别人鞠躬（Tab / Shift+Tab 按远近选人，读屏会念出名字和距离，Enter 鞠躬，Esc 取消）
- [ ] 更多语言（缅甸文、高棉文、僧伽罗文、印地文）；从右到左的语言需要另外调整布局
- [ ] 正式运营前：备份和恢复演练。备份不放在同一个云账号里、要加密（存哪里、钥匙由维护者定）；正式运营换新服务器那次就当恢复演练，记下中断多久、恢复到哪一刻（#83）
- [ ] 同 IP 上限挡不住大量代理 IP 占座（没有账号体系就无法彻底解决），必要时在 Nginx 层加更严格的限制

讲堂媒体（#76）：正式节目由 `public/lectures.json` 配置，素材接入与 UTC 排播方式见 `public/lecture-media/README.md`。没有素材时显示“暂无节目”；尚未引入真实大德录音或付费 TTS。

讲堂也支持真人录播音视频：首批方向为宣化上人或英语授课喇嘛，视频用幕布、音频用通用录播人物，不计访客；每天排播、点击开始听。维护者希望免费传播、投诉时可下架，不逐集重复请示；素材优先采用官方明确开放的转载或嵌入渠道，项目免费不作为版权方许可证明。见 DECISIONS.md 的 2026-11-27 条目。

#73 画面参数只存在本机 `js_effects_v1`，不发业务消息。低功耗设备或触屏初次默认关闭草、落叶、接触阴影、法线，保留手动选择；没有自动画质。立体砖每帧最多构建一段，另设 2ms 启动预算，可见最多 24 段、不可见缓存 8 段；关闭即释放实例。殿内剖开屋顶显示内部，装饰柱落在既有墙占地，不改 WORLD。地面混合纹理和法线均为程序生成，法线不是扫描资产；接触阴影为柔边贴地平面。
