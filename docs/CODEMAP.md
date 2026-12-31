# 静山寺 · 代码目录

什么时候读：找文件在哪、改一个模块之前。加了文件、改了模块的职责，就更新这里（原来写在 CLAUDE.md 的「目录」）。规则、原则和按需阅读索引在 `CLAUDE.md`。

<!-- 原样搬自 CLAUDE.md「## 目录」（2026-12-02，#457，基线 3726b05）；文字没改 -->

## 目录

```
shared/rules.js      规则表：座位数、宽限期、每个动作的类型 / 冷却 / 寿命 / 位置数 / near；寺院地图 WORLD（= world.js 的 buildWorld()）、走速、名字表大小
shared/world.js      寺院地图（#73，参考那烂陀寺）：buildWorld({ courts }) 产生可走范围、障碍（墙、殿、物件）、区域（大殿、讲堂和门，#75 用）、几个位置范围（zones）；布局草图在 #73；考据 docs/sutra/places/nalanda.md（竹林精舍是 bamboo.md）
shared/bamboo.js     第二张地图竹林精舍（#414）：buildBamboo()，格式和 buildWorld() 一样；没有菜园、落叶、工地。入口物件带 to（目的地图）：那烂陀的 toBamboo、竹林的 toNalanda；北边禅修场的蒲团写在 cushionFields（开放场地，不是 regions，#511）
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
shared/monks.js      寺里的僧人（temple-front#146）：经行、打坐、扫地、送东西的固定行程表，照服务器时间算 monksAt()；monkCushions() 是大殿留给他们的 8 个坐垫（纯函数）
shared/garden.js     公共菜园（#366）：菜畦状态机（空地 → 播种 → 浇水 → 照服务器时间成熟 → 收）和公用水缸；不计时、不按访客存东西；和 Room 存在同一个存档里（纯逻辑）
shared/sweep.js      打扫落叶（#368）：几处固定的落叶，存 [n0, t0]，照服务器时间落回来、到上限为止（不计时）；和 Room 存在同一个存档里（纯逻辑）
shared/wire.js       服务器 → 浏览器的线上格式（#72，PROTOCOL 8）：记录的编码 / 解码（JSON、紧凑的 move / join / leave），服务器、浏览器、压测程序共用，测试有测试向量
scripts/loadtest.js  压测：模拟访客走动、挤到大殿、全体鞠躬、同时重连；访客流动（`--scenario churn`：来来去去、满了就观礼、突发）；多地图（`--scenario maps`：一部分人传送到竹林精舍、一成来回，#414）；键盘走路（`--scenario wasd`：照浏览器的 WASD 节奏，量持续操控的成本，#10）；结果写进 docs/loadtest.md（只连本机或内网、只对压测模式的服务器跑；压测由窗口 1 安排，见 CONTRIBUTING"压测"）
scripts/watchload.js 普通观礼的压测（#200）：很多人每 every 拿一次 /watch.json、拿候补租约照 next 续；只连本机或内网，共享画面里有 loadtest: true 才跑（可以打 Node，也可以打前面的 Nginx）
server/interest.js   兴趣范围（纯逻辑，不知道连接）：2 米网格索引、附近约 k 人 + 粘性迟滞（最近 core 人一定在）、被鞠躬时强制可见；服务器每张地图一个（和它的 worker），发给"大家"的事件只发给同一张图的人（#414）
server/aoi.js        名单放到另一个核（#122 第 2 步）：主线程的 Interest 说了算，worker（aoi-worker.js）上的副本照操作做、替主线程重算；结果带序号，过时的不用；worker 出错或卡住就改在主线程算
server/store.js      原子存档（临时文件 + rename），坏文件改名保留；room 状态（state.json）、后台设定（settings.json）、近 30 天来访（visits.json）都用它
server/visits.js     近 24 小时、7 天、30 天的来访（#645、front#158）：几位访客、每次在线时间的中位数、从什么时候算起、每周前 3 个国家；只存时间、国家代码和还原不了 token 的代号，满 30 天删；快照和 /watch.json 的 day、week、month
server/visit-stats.js 后台的来访统计（#645）：每小时（留 31 天）、每天（留 800 天，UTC+8）的人数、同时最多、累计在线、最长最短，每天的国家 / 浏览器 / 设备；只有合计，存 visit-stats.json；后台页 /api/visits、server/admin/visits.js 画图
server/geo.js        IP → 国家（#645）：查 server/geo.bin.gz，不问外面；重做对照表 scripts/build-geo.mjs（步骤写在开头，建议半年一次）；server/ua.js 认浏览器和设备
shared/settings.js   后台设定表（#20）：每个设定一行（名字、类型、默认值、范围、说明），检查函数，套用到动作表；纯函数
shared/perf.js       后台设定的实测性能影响（#171）：每个设定量过的对照（人数场景、版本、报告），等级照数字算（< 10% / 10–30% / > 30%、噪声、实验无效）；后台页画 1–3 格，没有的显示"未测"
server/admin.js      后台设定页（只监听 127.0.0.1:3001，Nginx 不转发）：照设定表生成表单；能马上生效的存了就生效，要重启的请服务重启；负载面板、改动记录（#139）
server/admin/        后台页的 HTML 和浏览器程序（不在 public/，对外的端口拿不到）
public/index.html    骨架和 CSS（没有内联脚本，CSP 是 script-src 'self'）
public/app.js        连线、界面、动作（诚实原则写在文件开头）
public/steer.js      飞的时候按着的键 → 送什么（`createPilot`、`flyAhead`：沿着墙滑，#788）；WASD / 方向键走路（纯函数）：按着的键 + 镜头方向 → 走的方向、这个方向上走得到的最远点；W/A/S/D 是保留键（#27）
public/conn.js       连线的生命周期（纯逻辑，WebSocket 和计时器由外面传进来）：每条连线自己的快照计时器，bye 之后的关闭不另外重连
public/watch.js      观礼（#116）的连线语义（纯函数）：真的入寺快照来了才不再观礼；按"入寺"没抢到座位、排队中断线，重连都回到观礼
public/httpwatch.js  普通观礼（#200 第 4 部分，纯函数）：实时观礼满了改拿共享画面 /watch.json：错峰、退避、太旧就如实说更新暂停
public/cooldown.js   冷却的本地提示（纯函数）：记下从什么时候开始算；后台改了冷却（cfg）照"开始 + 新的冷却"重算，缩短了马上放开
public/scene3d/      3D 画面（#30，three.js）：地图从 WORLD 生成，帧率上限（平时 30，静坐 10）。只依赖 shared/ 和 vendor/
                     geom.js 是纯函数（镜头、点地面、障碍），测试直接用；不支持 WebGL 时 app.js 请访客换浏览器
                     temple.js：寺院（佛陀时代：精舍、佛塔、塔门、石栏、菩提树），每个障碍画在 WORLD 的占地上；build.js 合成顶点颜色的几何体
                     anim.js：动作的姿势（纯函数）：以脚为轴前倾、下蹲；长度照 ACTIONS[a].dur，开始时间是服务器的 t0
                     lecture.js：投影幕布与标为录播的讲经人物，不计访客人数
                     sky.js：时辰（纯函数）：天色、光线、太阳方向、灯笼、星星跟着寺里的钟点（`environment.hour()`）渐变；不做季节
                     effects.js：#73 画面效果调度与本机设置；effects-panel.js 在环境面板中提供独立开关和参数
                     bevel / walls / paving / variation / terrain / grass / gravel / leaves / contact / normal-map：独立效果模块；materials 共享材质与米制 UV
                     height.js（纯函数）/ relief.js：地势轻微起伏（#73）：同一个 heightAt(x, z) 给地面、石板路、草 / 碎石 / 落叶、接触阴影、人物、镜头、点地面走路用；
                     建筑、殿、讲堂、说法场、山门、物件周围和地图边缘压平，只有画面用（服务器、寻路照旧是平面，不改协议）；前台开关和幅度
                     vihara.js、vihara-form.js、vihara-look.js：那烂陀寺四座三层平顶砖僧院、平顶大殿（#788）：摆放和一帧一点地建、形体和烘的压暗、砖、灰皮、沙土地的着色器；vihara-yard.js：大道两边的树和小佛塔；vihara-life.js：井、水瓶、晾的衣、鞋、讲席高座；nalanda-monks.js：院里的比丘；考据 docs/sutra/places/nalanda.md
                     courtyard-art.js：新院落（temple-front#143）：讲堂里的屏风、山门、花草、远山、花粉；第一帧以后一帧建一件，全部建好才一起换上（开关 courtyard、pollen）。
                       林荫树的位置是地图的障碍 `WORLD.blocks.shadeTree*`（shared/world.js），院落少的时候会少几棵；8 棵树、12 座小佛塔画在 vihara-yard.js
                     ritual-motion.js：扫地、上香的细动作（开关 ritualMotion）：照服务器确认过的动作画，不送消息；资料在 public/court/（约 1.2 MB，入寺以后才下载），载不到就照原来的动作
                     room-camera.js（纯函数）：镜头在大殿、讲堂里不穿墙、不穿屋顶
                     environment.js：本地时间／天气预览与天气光照参数（#81）；`sceneHour`：夜晚几分钟过完（temple-front#146，后台 `night.minutes`，0 = 照当地时间）；`mistAt`：雾的远近（后台 `scene.mist` × 访客自己的档位）；复用 skyAt，不改变服务器时间和规则
                     weather.js：单网格雨线，复用几何；阴雨雾切换在时辰面板，一键恢复实时／默认
                     people.js：Q 版僧人（程序生成的低多边形 + 顶点颜色，大家同一种颜色）；只画服务器确认过的人，看不到大家时不画别人
                     monk-vat.js：人物低模（#168，Tripo 1000 Mesh、1,818 面）：GPU 顶点动画（VAT）+ 一个 InstancedMesh 画所有人；people.js 的程序模型留作看不见的替身（选人、姿势），载入失败或前台关掉就照旧画替身
public/models/       人物低模的资料（VAT、uv、三角形、颜色图），格式和授权见 README
public/vendor/       第三方程序原样复制（three.js 0.185.1 官方压缩版，MIT），测试检查 SHA-256
public/audio.js      Web Audio 合成的环境声与动作声
public/lecture.js    讲堂录播：点击开始听、对齐公共进度、字幕；不显示普通播放器控件
shared/lectures.js   节目单校验与 UTC 日排播纯函数；服务器、浏览器、测试复用
server/lecture-media.js 白名单媒体文件的 Range 流式读取与公开节目单，大文件不进 World 内存
public/i18n.js       11 种语言，缺的词条用英文；只允许 <br> 这一种 HTML
public/commands.js   斜杠命令和快捷键（纯函数）：命令框只接受 / 开头的动作命令，不是命令就拒绝，什么都不发送
public/walk.js       走过去：寻路拆成直线段，一段一段发 move，服务器确认后才算；到了再做事
public/demo.js       演示模式：浏览器里跑同一个 Room，再加模拟访客（也一段一段走过去，守同样的规则）
docs/SUTRA-WORLD.md  依经建世界（#668）：规则、世界设定清单、怎么上天、场景人物对应的经文；做经典场景之前读。考据和原文在 docs/sutra/
test/*.test.js       node --test：规则、地图与寻路、服务器攻击场景、演示模式、翻译完整性与名字表
deploy/              setup-ec2.sh（可重复执行）、jingshan-deploy.sh（deploy 用户的唯一命令）
```

## 模块备注

<!-- 原样搬自 CLAUDE.md「结尾 讲堂媒体（#76）一段」（2026-12-02，#457，基线 3726b05）；文字没改 -->

讲堂媒体（#76）：正式节目由 `public/lectures.json` 配置，素材接入与 UTC 排播方式见 `public/lecture-media/README.md`。没有素材时显示“暂无节目”；尚未引入真实大德录音或付费 TTS。

<!-- 原样搬自 CLAUDE.md「结尾 #73 画面参数一段」（2026-12-02，#457，基线 3726b05）；文字没改 -->

#73 画面参数只存在本机 `js_effects_v1`，不发业务消息。低功耗设备或触屏初次默认关闭草、落叶、接触阴影、法线，保留手动选择；没有自动画质。立体砖每帧最多构建一段，另设 2ms 启动预算，可见最多 24 段、不可见缓存 8 段；关闭即释放实例。殿内剖开屋顶显示内部，装饰柱落在既有墙占地，不改 WORLD。地面混合纹理和法线均为程序生成，法线不是扫描资产；接触阴影为柔边贴地平面。
- `shared/sumeru.js`、`shared/trayastrimsa.js`：须弥山、忉利天的地图（#668、#672、#673），走到尽头换图。没有人的地图不开兴趣范围的 worker（`server/main.js` 的 `wakeAoi` / `restAoi`，空了 `AOI_IDLE_MS` 60 秒就停；`/health` 的 `maps` 写 `idle`）。
- 经景走到才下载（#676）：`public/hold.js`（下载好以前把服务器的消息照顺序留着，断线作废）；`scripts/split-models.mjs`（`scripts/build-land.mjs` 做完 `art/jingshan.bin`、`art/sutra.bin` 会自己跑，拆成 `public/models/land-<构件>.bin`、`sutra-<构件>.bin`，一个构件一个档；经景的号码固定、不重排，1 号三十三天只给忉利天的 `?compare` 用，不在下拉单里）；`scripts/shot.mjs`（开一个显卡版 Chrome 走页面、截图、列下载量和错误，已经有一个在跑就不开）。
- 山水寺院走近才下载（#693）：`public/scene3d/land-parts.js`（`loadParts`、`FIGURE_PARTS` 人物、`GROUND_PARTS` 地面、`wanted` 站在哪里要什么）；`land-list.js` 是拆档脚本写的位置清单，不要手改；`mountain.js` 先载地面、人物和看得到的，其余离 40 米以内或看得到才载，失败一直再试。
- `public/scene3d/realm.js`：天上各处共用的步行画面（#694），接口同 `createMountain`；每个地方一个 `*-scene.js`，输出 `buildScene()`，没有或载入失败就用共享地图的地面和方块顶替。`public/edge.js`：走到尽头自动送 `go`，冷却到期再送。`scripts/shots/heaven.mjs`：用 `scripts/shot.mjs` 走一遍湖山 → 须弥山 → 忉利天 → 回来。
- `public/scene3d/pilgrims.js`：天上各处和山水寺院的访客（#709），和那烂陀寺同一个小和尚（`monk-*.js`）。`createVisitors` 只管画（一个 `spot` = 位置、朝向、动作），`pilgrims` 照 `S.people` 决定画谁，`opts.place(spot, p, tms)` 可以在画之前改高度、姿势（飞行）；光照场景里的灯算（`lightOn`）；`npcFigures` 是山水寺院 NPC 的程序人物。验收截图：`scripts/shots/monk.mjs`。
- `docs/3d-research.md`：网上关于 Astra 6.3 和 Claude 做 3D 的比较、效果图链接、技巧（#683）。
- `public/scene3d/jeweled-stairs.js`：三道宝阶（#675），由 `trayastrimsa-scene.js` 接上。`public/scene3d/near-far.js`：近处画细的、远处换粗的，两处共用。先下载下一处：`public/app.js` 的 `lookAhead`（快走到湖山尽头载须弥山，上了须弥山阶道载忉利天；低画质、省流量不做）。帝释御座和中柱走近时的高精度件（#783）：`traya-seat-hero.js`（入口）、`traya-seat-carve.js`；南门 `traya-gate-hero.js`、`traya-gate-carve.js`；帝释宫 `traya-palace-hero.js`、`traya-palace-carve.js`，这两件的柱、窗、栏、斗栱、瓦顶在 `traya-house-carve.js`；六件共用 `carve-kit.js`、`carve-material.js`，看图 `scripts/shots/hero-stupa-seat.mjs`。 七宝栏楯、罗网、金铃（#783，行树外圈、善法堂前大路两边）：`traya-rail-far.js`（摆在哪里、远看的粗的一格）、`traya-rail-hero.js`（走近换上的，场景用 `load`）、`traya-rail-carve.js`；一件重复很多次的共用 `carve-many.js`（实例、换色、交叠），看图、量毫秒 `scripts/shots/hero-palace.mjs`，测试 `test/hero-palace.test.js`。
- 须弥山（#674、#710）：地图 `shared/sumeru.js`；画面 `public/scene3d/sumeru-scene.js`，形体和位置 `sumeru-forms.js`、天空空气材质 `sumeru-look.js`、成百上千的构件照镜头挑着画 `sumeru-field.js`、一百米外最省的一档 `sumeru-tiny.js`、山顶的城 `sumeru-city.js`（借忉利天的件；反过来忉利天南边往下看到的须弥山顶在 `traya-summit.js`）；模型 `scripts/sumeru.py`（山）、`sumeru-kit.py`（构件、宫殿）出 `sumeru-{mountain,kit,city}.bin`，石壁贴图 `scripts/sumeru-rock.py`；东岸宝路 `sea-gate.js`；说明 `docs/sutra/places/sumeru.md`。
- `scripts/arrive-count.mjs`：刚进门那一眼画多少面、几次（#783），Node 里数，不开浏览器；`test/arrival-budget.test.js` 用它守住每一处的上限。
- `public/scene3d/warm.js`：换图不卡住（#758）：先编译天、地、自己的人就能走，其余由近到远淡入（`arrivals`），建场景分段让出；`realm.js`、`mountain.js`、`index.js` 都用。做法和数字：`docs/sutra/finish.md`。量：`scripts/build-stall.mjs`（Node）、`scripts/shader-count.mjs`（数着色器，Node）、`scripts/shots/stall.mjs`（Chrome）。
- `public/scene3d/prepass.js`：先画深度（#762）：盖得多、着色器又挖洞的地方，先画只写深度的替身，被挡住的不算颜色；场景回传 `prepass: {}` 就用上（须弥山、忉利天）。做法和数字：`docs/sutra/finish.md`「先画深度」。量：`scripts/shots/cost.mjs`（每一处一格多久、有没有替身轮流比）；测试 `test/prepass.test.js`。
- `public/scene3d/pace.js`：画得慢了怎么让步（#783）：量每格隔多久，先降高精度件，仍慢才降画面分辨率；`hero.js`、`realm.js` 共用一个。规矩在 `test/pace.test.js`。
- `public/scene3d/hero.js`：走近时换上高精度的一件（#783）：背后下载、算（`hero-worker.js`）、编译，照网点交叠换上，走远放掉，守不住面数或速度就降档。着色器那一半在 `near-far.js`（`HERO_VERT`、`HERO_FRAG`）。现有的：忉利天的宝阶栏楯、七宝栏楯、行树、昼度树、帝释御座，夜摩天佛塔，兜率天的行树、宝座宝帐、八色渠、宝花，须弥山多罗树，龙宫师子座、思夷华树，须弥山、忉利天、夜摩天的四色莲花（`lotus-hero.js`），化乐天的宝莲和落花树（`nirmana-hero.js`），兜率天四角宝柱（`pillar-carve.js`，只有电脑）、夜摩天角峰（`horn-carve.js`）、龙宫入海宝阶（`seastair-carve.js`、`seastair-hero.js`）：这三件用场景自己的材质，共用 `native-carve.js`、`native-hero.js`，测试 `test/hero-last.test.js`。原来那些莲花的颜色在 `lotus-far.js`，原来那几棵树的颜色、粗细两种怎么对上在 `tree-far.js`，量平均色 `scripts/shots/hero-tone.mjs`。栏楯（`stairs-carve.js` 算形体和法线贴图、`stairs-hero.js` 装进画面）。接忉利天栏楯时加的四点：`light: true` 的一件不占「同时最多两件」的名额，画面变慢也不降它（面数照算）；`spots` 可以写 `mid`（正中多高，默认 .5）、`size`（半径，默认 .9），长的一段只露一头也算看得到；数面数认得 `InstancedBufferGeometry` 的 `instanceCount`；`away(…, false)` 不用 worker，在主线程算（worker 坏了时退回用）。怎么加一件：`docs/sutra/finish.md`「高精度件」。量、拍对比图：`scripts/shots/hero.mjs`；测试 `test/hero.test.js`。
- 第一次打开（#758）：`public/go.js` 一开头叫齐要去那一处的程序（清单由 `scripts/go-list.mjs` 写，**新地图、改 import 后要重跑**）；`public/scene3d/stage.js` 空画面；`scripts/monk-first.mjs` 做先用的人物；`scripts/first-visit.mjs` 量下载瀑布。见 `docs/sutra/finish.md`
- `scripts/shots/soft.mjs`：不开浏览器看场景（#787）：Node 里建场景、CPU 画，6 机位拼一张，`white` 白模、`prev=` 和上一版左右并排；`node scripts/shots/soft.mjs <场景> <输出.png> [机位,…]`。机位读同名 `scripts/shots/<场景>.mjs` 的 `VIEWS` 或场景输出的 `views`，不够的自动补俯视、斜看。看不到花纹、反光、实时影子；测试 `test/soft-shots.test.js`。
- `scripts/shots/float.mjs`：几何检查（#787），在 Node 里建场景，报悬空、陷进地里、同面重叠、偏出下件、1–4 mm 缝，带件名和坐标；`shot=夹` 每条画一张近景核对。结果见 [reviews/2026-12-float.md](reviews/2026-12-float.md)
- `public/scene3d/ground-shadow.js`：人脚下的影子、建筑脚下的压暗（#701），山水寺院和天上各处共用；新场景怎么接写在档头。量一格多久：`scripts/shots/cost.mjs`。
- `public/scene3d/grounded.js`：落地（#787）：自己写着色器的场景也能有太阳的影子，一层层高上去的地面的接触暗；龙宫、婆罗浮屠在用。检查表在 `docs/sutra/finish.md`「落地」；拍和量：`scripts/shots/grounded.mjs`、`grounded.py`、`live.mjs`。
- `public/scene3d/figures.js`：经典场景的人物（#698，成年人样子的 NPC），主景之后才下载；模型在 `art/figures/<key>/`，`scripts/figures.mjs` 转成 `public/models/figure-<key>.bin`、`.webp`；位置在各场景的 `SPOTS`，说明见 `docs/sutra/places/sumeru.md`。
- `public/scene3d/bhikkhu.js`：经典场景里的成年比丘（#785），主景之后才下载，一处合计 400 KB 以内（唐式 800 KB）、最多画 6 次。`bhikkhu-data.js` 解开模型档、身体穿上衣；`bhikkhu-motion.js` 骨架、走路、转身；`bhikkhu-acts.js` 扫地、洗足、合掌、供花、礼塔、打水、洗钵；`bhikkhu-play.js` 把一段段接成一轮；`bhikkhu-props.js` 手里的器物；每一处谁在什么时候做什么写在自己的档：`jeta-monks.js`、`sanchi-monks.js`、`thaiforest-monks.js`、`foguang-monks.js`、`toshodaiji-monks.js`（测试共用 `test/_monks.js`）。唐式比丘是一整件带贴图的模型：`bhikkhu-tang.js`，做法 `art/figures/tang-monk/README.md`。模型和衣怎么做：`art/figures/bhikkhu/README.md`；换脸、换胖瘦的白模底子（MakeHuman，CC0）：`art/figures/base/README.md`；依据：`docs/sutra/figures/scene-people.md`。
- `scripts/video/`：竖屏成果短片（#701），换镜头表就能重做，说明在它的 README；成片在 `media` 分支，不进 main。
- 夜摩天（#706）：地图 `shared/yama.js`；画面 `public/scene3d/yama-scene.js`，形体 `yama-forms.js`、材质和天光 `yama-light.js`、塔壁的画 `yama-mural.js`，都用程序画，没有模型档；考据 `docs/sutra/places/yama.md`。 佛塔走近时的高精度件（#783）：`stupa-hero.js`（入口 `buildHero`）、`stupa-carve.js`（形体，只算数字）。 七宝行树的高精度件（忉利天、兜率天、须弥山共用）：`tree-hero.js`（入口 `load`、`buildHero`）、`tree-carve.js`（形体）、`tree-material.js`（材质）；昼度树：`day-hero.js`、`day-carve.js`、`day-material.js`；说明在 `docs/sutra/places/trayastrimsa.md`。 四色莲花、莲蓬、荷叶（几个天、海上共用）和化乐天的宝莲：`lotus-hero.js`（入口 `beds`、`load`、`loadGreat`）、`lotus-carve.js`、`lotus-material.js`，说明在 `docs/sutra/places/sumeru.md`；化乐天的落花树：`nirmana-hero.js`、`nirmana-carve.js`、`nirmana-material.js`，说明在 `docs/sutra/places/nirmanarati.md`。
- 灵鹫山（#730）：地图 `shared/gijjhakuta.js`；画面 `public/scene3d/gijjhakuta-scene.js`（近处：山坡、石阶岩石、草木、叶），`gijjhakuta-light.js`（早晨的光、空气、材质、只算一次的影子；`holes`：只有挡着人的那几块才用会挖洞的着色器），`gijjhakuta-beak.js`（鹫峰岩：岩层、断面、竖裂、落石，只算数字），`gijjhakuta-far.js`（五山和王舍城；数据 `gijjhakuta-far-data.js` 和 `textures/gijjhakuta-*.webp` 由 `art/vista/gijjhakuta.py` 写），`gijjhakuta-ground.js`（山坡的高低），`gijjhakuta-place.js` 接到步行画面（贴图、访客的灯、镜头不钻进山、挡住人的打成网点、远裁面 900 米）；拍照、量时间 `scripts/shots/gijjhakuta.mjs`；考据 `docs/sutra/places/gijjhakuta.md`。
- 桑耶寺（#737）：地图 `shared/samye.js`；画面 `public/scene3d/samye-scene.js`（摆放），大殿 `samye-hall.js`、院子 `samye-yard.js`、拼构件的工具 `samye-kit.js`、地河山天和材质 `samye-look.js`，没有模型档；山水寺院东头的石板路 `samye-trail.js`（`landscape.js` 挂上）；场景可以交出 `solids`（实心的框），`realm.js` 的镜头不钻进去；考据 `docs/sutra/places/samye.md`。
- 祇树给孤独园（#715）：地图 `shared/jeta.js`；画面 `public/scene3d/jeta-scene.js`，房舍 `jeta-forms.js`、树 `jeta-trees.js`、地面材质和光 `jeta-light.js`，都用程序画，没有模型档；竹林精舍西边的路在 `bamboo-grove.js`；考据 `docs/sutra/places/jeta.md`。
- 兜率天（#716）：地图 `shared/tushita.js`（也写 `flyHigh`、`flySolid`：飞多高、哪些高物飞不过去，规则在 `shared/room.js` 的 `glide`）；画面 `public/scene3d/tushita-scene.js`（摆放、远近两种的换法），形体 `tushita-forms.js`、树和水和地 `tushita-nature.js`、天光和材质 `tushita-light.js`，没有模型档；考据 `docs/sutra/places/tushita.md`。 七宝座和宝帐走近时的高精度件（#783）：`tushita-seat-hero.js`（入口）、`tushita-seat-carve.js`。 四十九重宝宫（#783，从远到近都用这一件，场景里没有另外的粗模）：`tushita-palace-hero.js`（入口，挑哪几间画细的）、`tushita-palace-carve.js`（一间的形体）。 渠和四门外的宝花走近时的高精度件（#783）：`canal-hero.js`（入口 `load`、`loadBloom`，远处的渠 `loadFar`）、`canal-carve.js`（形体）、`canal-material.js`（水、珠、花）。
- `public/scene3d/navigator.js`：右上角的导航面板（#788）：从这里走过去（出口照地图 `objects` 里的 `to`）、所有场景（照 `place-title.js` 的 `PLACES`，只另写分组）；山水寺院多一段七处景点、全程步行和旧版经中境，有人物开关的地方（画面的 `npcs`）放开关。全站只有这一个去处入口。走路、起身、直接去在 `app.js`：直接去是同一页重新入寺、hello 带 `go`（#745），不改协议。每个出口走不走得到由 `test/navigator.test.js` 查。
- `public/scene3d/exit-glow.js`：可以去下一处的地方的光和走近浮出的地名（#734）；照地图 `objects` 里有 `to` 的自动画，`realm.js`、`mountain.js`、`index.js` 都接好了，新的天上、水下地图只要在它的 `KIND` 加颜色。验收截图：`scripts/shots/exits.mjs`。
- 化乐天（#716）：地图 `shared/nirmanarati.js`（平的，没有高低）；画面 `public/scene3d/nirmanarati-scene.js`（摆放、倒影、涟漪、落花），宫殿 `nirmanarati-forms.js`、天光和像镜子的宝地 `nirmanarati-light.js`、走近才长出来的花树亭 `nirmanarati-bloom.js`（只在自己这台机器上画，不进共享状态）；零件借 `tushita-forms.js`，没有模型档；考据 `docs/sutra/places/nirmanarati.md`。
- 他化自在天（#716）：地图 `shared/paranirmita.js`（一只碗：高低 `elevation`、大殿和坡上宝殿的位置、`flySolid`）；画面 `public/scene3d/paranirmita-scene.js`（摆放、远近两种的换法、花），形体 `paranirmita-forms.js`、材质和天光 `paranirmita-light.js`、送到身边的宝物 `paranirmita-gifts.js`（只在自己这台机器上画，不进共享状态）、远景 `paranirmita-far.js`（用 `backdrop.js`；贴图由 `art/vista/paranirmita.py` 在 Blender 里烘，`art/vista/pack.py` 打包，会写 `paranirmita-vista-data.js`，不要手改）；考据 `docs/sutra/places/paranirmita.md`；测试 `test/paranirmita*.test.js`。
- 龙宫（#705，扩大重做 #762）：地图 `shared/naga.js`；画面 `public/scene3d/naga-scene.js`（摆放），`naga-land.js` 地形和宝阶、`naga-hall.js` 大殿、`naga-city.js` 海城、`naga-far.js` 城外的海宫、`naga-forms.js` 贴浮雕的工具、`naga-parts.js` 小件、`naga-water.js` 水和光、`naga-cull.js` 看不到的不画、挑哪几件要挖洞；天、海、平台、宝阶先出来，殿和城一起淡入，城外的海宫最后；从头走一遍的看图脚本 `scripts/shots/naga-visit.mjs`；量快慢 `scripts/shots/naga-cost.mjs`；贴图 `art/vista/naga_trim.py`、`naga.py`；量面数 `scripts/shots/naga-faces.mjs`，截图 `naga.mjs`；须弥山东岸的入口 `sea-gate.js`；考据 `docs/sutra/places/naga.md`。 师子座走近时的高精度件（#783）：`throne-hero.js`（入口）、`throne-carve.js`；和佛塔共用 `carve-kit.js`（线脚、莲瓣、嵌宝、圆雕、花纹）和 `carve-material.js`（金、宝、珠、缯）；同机位对比 `scripts/shots/hero-stupa-seat.mjs`，测试 `test/hero-stupa-seat.test.js`。 海边思夷华树的高精度件（#783）：`siyi-hero.js`、`siyi-carve.js`、`siyi-material.js`。
- 五台山佛光寺（#714）：地图 `shared/foguang.js`；画面 `public/scene3d/foguang-scene.js`，东大殿 `foguang-hall.js`、院落山林 `foguang-yard.js`、光和材质 `foguang-look.js`、拼构件 `foguang-kit.js`；山水寺院那边的山路 `foguang-trail.js`；考据 `docs/sutra/places/foguang.md`。
- 南宋径山寺（#736）：地图 `shared/jingshansong.js`；画面 `public/scene3d/jingshansong-scene.js`，僧堂 `jingshansong-hall.js`、其余房舍 `jingshansong-yard.js`、山和溪和草木 `jingshansong-hill.js`、斗拱和屋面和门窗 `jingshansong-wood.js`、光和雾和材质 `jingshansong-look.js`；拼构件和材质的底子和佛光寺共用（`foguang-kit.js`、`foguang-look.js` 的 `look()`，可以换 `age`、`under`、`haze`）；山水寺院佛塔后面的山路也在 `foguang-trail.js`；考据 `docs/sutra/places/jingshan-song.md`。
- 莫高窟（#738）：地图 `shared/mogao.js`；画面 `public/scene3d/mogao-scene.js`（摆放、进窟时眼睛的适应），崖面和挖洞的工具 `mogao-cliff.js`、两座窟 `mogao-caves.js`、壁画 `mogao-paint.js`（全部用算式画进一张图，进场景以后每一格画一点）、窟檐和栈道 `mogao-wood.js`、河滩和树 `mogao-land.js`、光和材质 `mogao-look.js`，没有模型档；山水寺院松风院南边的小路 `mogao-trail.js`（`landscape.js` 挂上）；考据 `docs/sutra/places/mogao.md`。
- 净琉璃世界（#794）：地图 `shared/vaidurya.js`；画面 `public/scene3d/vaidurya-scene.js`（摆放），形体 `vaidurya-forms.js`、位置 `vaidurya-place.js`、地上光图 `vaidurya-ground.js`、材质和天 `vaidurya-light.js`、倒影 `vaidurya-mirror.js`；寺里的入口「日出台」`dawn-terrace.js`；考据和哪些是设计 `docs/sutra/places/vaidurya.md`
- 弥勒楼阁（#794）：地图 `shared/maitreya.js`（门外、门里同一套座标，过了 `DOOR.swap` 换）；画面 `public/scene3d/maitreya-scene.js`（摆放、开门、从门洞看进去、远近两种楼阁），形体 `maitreya-forms.js`、材质和天和远圈贴图 `maitreya-light.js`、善财 `maitreya-child.js`（读 `public/models/figure-sudhana.bin`，做法 `art/figures/sudhana/README.md`）、花树和宝池和花坛 `maitreya-garden.js`；弹指声 `public/audio.js` 的 `snap`；入口在婆罗浮屠外院正西；考据 `docs/sutra/places/maitreya-tower.md`；测试 `test/maitreya*.test.js`
- 嵩岳寺（#763）：地图 `shared/songyue.js`；画面 `public/scene3d/songyue-scene.js`（摆放、远近两种的换法）；塔、殿、楼是 Codex 的样件搬进来的：十五层塔 `songyue-tower.js`、远景塔 `songyue-tower-far.js`、七佛殿和同一套构件 `songyue-hall.js`（食堂、禅院也用它）、无量寿殿 `songyue-amita.js`、定光佛堂 `songyue-dipa.js`、铁钟 `songyue-bell.js`、逍遥楼竹管玉池 `songyue-lou.js`；塔心室、月台、甬道、隋塔、石阶、泉 `songyue-yard.js`，山坡、石坎、水、草木 `songyue-hill.js`，光、雾、材质 `songyue-look.js`，没有模型档；山水寺院菩提林北边的小路 `songyue-trail.js`（`landscape.js` 挂上）；考据 `docs/sutra/places/songyue.md`。
- 竹林精舍的画面（接在 `realm.js` 上）：`public/scene3d/bamboo-scene.js`（竹子 `bamboo-kit.js`，地和水 `bamboo-ground.js`，草顶 `thatch.js`）；考据和验收单 `docs/sutra/places/bamboo.md`。
- 桑奇大塔（#771）：地图 `shared/sanchi.js`（台上、地面两条绕塔道在平面上分开，只在双阶梯接上；`elevation` 直接给每一级的高）；画面 `public/scene3d/sanchi-scene.js`（摆放），大塔、石栏、石柱、三号塔 `sanchi-stupa.js`，塔门 `sanchi-gate.js`，圆雕（柱头、树神女、石柱的四狮）`sanchi-capital.js`，浮雕图集（程序画的高度图）`sanchi-relief.js`，山丘、草木 `sanchi-hill.js`，光、平原、材质 `sanchi-look.js`；考据 `docs/sutra/places/sanchi.md`；看图 `scripts/shots/sanchi.mjs`；测试 `test/sanchi.test.js`、`test/sanchi-scene.test.js`。
- 阿旃陀石窟（#772）：地图 `shared/ajanta.js`；画面 `public/scene3d/ajanta-scene.js`（摆放、先后、镜头的边、进窟时眼睛的适应），崖面、平台和不进去的窟口 `ajanta-cliff.js`、三座窟 `ajanta-caves.js`、柱塔雕饰 `ajanta-stone.js`、挡住人的柱整根淡 `ajanta-fade.js`、壁画 `ajanta-paint.js`（算式画进一张图，进来以后每一格画一点）、河谷草木 `ajanta-land.js`、材质和窟里的光 `ajanta-look.js`、天水、瀑布、水汽、光柱 `ajanta-air.js`，没有模型档。挖洞、推进去、画壁画的工具 `cave-kit.js` 和莫高窟共用；拍图 `scripts/shots/ajanta.mjs`；考据 `docs/sutra/places/ajanta.md`。
- 唐招提寺（#777）：地图 `shared/toshodaiji.js`（开间、台基、柱缝都在这里，画面只读它）；画面 `public/scene3d/toshodaiji-scene.js`（摆放、先后、镜头的边），金堂、讲堂、经藏、宝藏、东塔 `toshodaiji-hall.js`（Codex 的 T1–T4 搬进来的），南大门、中门、回廊、筑地塀、戒坛和柱、门、窗的构件 `toshodaiji-wood.js`，地、松、萩、踏石、石台 `toshodaiji-yard.js`，光、天、材质 `toshodaiji-look.js`，没有模型档；屋面、檐头瓦、椽和径山寺共用（`jingshansong-wood.js`）；考据 `docs/sutra/places/toshodaiji.md`；看图 `scripts/shots/toshodaiji.mjs`；测试 `test/toshodaiji.test.js`、`test/toshodaiji-scene.test.js`。
- 婆罗浮屠（#778）：地图 `shared/borobudur.js`（各环、阶梯、84 级的高低）；画面 `public/scene3d/borobudur-scene.js`（摆放、先后、天跟着人走高慢慢亮），墙带、廊、阶梯、圆台 `borobudur-body.js`、走到跟前看的石构件（漏孔塔两款、Kala 拱门、Makara、龛、狮、滴水兽）`borobudur-carve.js`（石狮的形 `borobudur-lion.js`，由 `scripts/borobudur-lion.mjs` 算）、砌和揉的工具和中央大塔 `borobudur-pieces.js`、浮雕怎么拼 `borobudur-relief.js`（图由 `scripts/borobudur-relief.py` 算）、窄廊里的镜头 `borobudur-view.js`（经 `realm.js` 的 `built.view`，别的窄地方也能用）、换石构件的口子 `borobudur-kit.js`（#733）、挑着画 `borobudur-cull.js`、外面的地 `borobudur-land.js`、光和材质、天、远山 `borobudur-look.js`；没有模型档。拍图 `scripts/shots/borobudur.mjs`；考据 `docs/sutra/places/borobudur.md`。
- 泰国森林道场（#782）：地图 `shared/thaiforest.js`；画面 `public/scene3d/thaiforest-scene.js`（摆放、先后、镜头的框、鸟声多近），树、灌木、竹丛和远近两版 `thaiforest-trees.js`，茅篷、会堂、井、水缸和小东西 `thaiforest-huts.js`（一件一个函数，以后换模型只换那一个），地面、天、光柱、水珠 `thaiforest-land.js`，算式贴图、漏光和影子的那一张图、材质 `thaiforest-look.js`，地方本身没有模型档、没有下载（比丘另算，见 `bhikkhu.js`）。拍图 `scripts/shots/thaiforest.mjs`；考据和做法 `docs/sutra/places/thai-forest.md`
