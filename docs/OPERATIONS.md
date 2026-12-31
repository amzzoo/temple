# 静山寺 · 部署与服务器操作

什么时候读：部署、服务器上的文件和服务、Nginx、连线容量、后台设定页的操作，以及加一个后台设定之前。部署和权限的硬规则在 `CLAUDE.md` 也有一份（改了这里同时对 CLAUDE.md）；常用命令在 `CLAUDE.md`。

<!-- 原样搬自 CLAUDE.md「## 部署」（2026-12-02，#457，基线 3726b05）；文字没改 -->

## 测试 / 维护标识（#579）

线上验收、维护时让画面上的人如实标出「测试」「维护」（名牌旁的灰色小字），不另开账号、不加钥匙，沿用「SSH → 后台 127.0.0.1:3001」的认证：

- 开发、验收：`node scripts/badge.mjs --ssh ubuntu@<网站机> --key <钥匙路径> [--kind test]`（也可以设 `JINGSHAN_SSH`、`JINGSHAN_KEY`；钥匙路径不进 GitHub）。印出一张票，每跑一次签一张；Playwright 用 `addInitScript` 写进 sessionStorage，前端在 hello 带上。
- 维护：后台设定页「测试 / 维护标识」按「签发维护标识」，得到 `https://jingshan.org/#badge=<票>`（# 后面不送服务器、不进 Nginx 日志）。已经在寺里的先主动离寺再开。
- 票 10 分钟内用、只能用一次、待用最多 20 张；只在主进程内存，不写存档、opstats、日志（日志只写签了哪一种、几点前用）。人物离开（宽限期过了）或服务重启就变回普通访客，下次再签。
- 人数（7414595932）：访客看到的数字只数普通访客；`/health` 的 `present` 是实际在线、`kinds` 是 `{visitors, test, maint, npc}`（加起来 = `present`），后台负载并列这几个数，opstats 记 `online` / `visitors` / `test` / `maint` / `npc`。`tg` 进存档：部署（重启）后带标识的人还是带标识。
- CC（各会话）在网站机上的线上测试**一律用后台签的票**（`scripts/badge.mjs` 签、hello 带 `badge`），不靠昵称或客户端自报；没带票的测试连线会被算进公开人数。
- 线上验收（窗口1 Fable 7411084694）：`node scripts/badge-check.mjs --ssh ubuntu@<网站机> --key <钥匙路径> [--kind test|maint] [--url wss://jingshan.org/ws]`。签一张票，开三条连线：A 带票、B 普通、C 再用同一张票；通过（结束码 0）= A 自己和 B 都看到 A 带标识、B 和 C 是普通访客（票只能用一次）。印一行 JSON，不印票。三条连线最后关掉，座位过了断线宽限期放掉。改了 badge、前端半做完、正式运营换新服务器以后都再跑一次，`--kind test`、`--kind maint` 各一次。

## devbox 上的浏览器验收（#330 Fable 7414650555）

**同时只能开一个 Chrome**（维护者 2026-12-30 #683：「你只能同时开一个chrome，一个以上cpu会卡死」）。所有窗口加起来算，开之前先查，命令：`Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object CommandLine -match "headless|remote-debugging-port"`；有就等它关掉。

**2026-12-30 更新（#674）：Chrome 可以用显卡画。** 维护者：「你不是有显卡吗 也可以调用chrome？」这台有 Intel Iris Xe 和 NVIDIA T500。headless Chrome 加 `--headless=new --use-angle=d3d11` 用 Intel，再加 `--force_high_performance_gpu` 用 NVIDIA（Chrome 实测报出的显卡名，各试一次；寺院整页的帧率还没量）。以后要看画面就带这个参数，**开了先查 `WEBGL_debug_renderer_info`，报 SwiftShader 就马上关掉**。下面「没有显卡、由 CPU 画」说的是没带参数的情形；通报、同一时间一个窗口、视窗开小、用完就关照旧。

devbox 是几个 Claude 窗口共用的。2026-12-04 一次 headless Chrome 开着两个分页跑了两个小时，CPU 一直满，把电脑卡住，维护者叫停。为什么这么吃：devbox 的 headless Chrome 没有显卡，WebGL 由 CPU 用软件画（swiftshader），每一格都在 CPU 上算；维护者自己的浏览器用显卡画，同一个页面 CPU 才 30% 左右。

- **维护者 2026-12-04 14:55 UTC：尽量不用 headless 浏览器；真要用，先和另一个窗口（服务器 ↔ 前端）在相关 Issue 说好，同一时间只能一个窗口用**，用完在同一处说一声。「说好」的做法见下一条。
- **开、关的通报写【自己 → 知会】，不点别的窗口，也不写「各窗口」**（2026-12-16：两个半小时里 10 条通报点了名，对方每次都被叫醒、读一遍上下文，多数只是「开了」「关了」）：监看不报「知会」（写在 Issue 里；写在别的窗口自己的 PR 里仍可能会报）。要用的人开之前自己查：相关 Issue 里最近一条通报是不是「用完了」，再看机器上有没有在跑的 `Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | ? { $_.CommandLine -match '--headless' }`。有人在用就等他用完；没人用就先贴「开了」，再看一次最近的通报：别人的「开了」比自己早、还没「用完」，就自己让（免得两边同时查、同时开）。真的要对方让出来、或有事要他做，才点他的名。
- 能用 Node 连线（`ws`，像 `scripts/badge-check.mjs`）验的协议、人数、标识、重连、PROTOCOL 升级，就不开浏览器。
- 一定要看画面时：视窗开小（400×300），分页只开要的几个，看完马上关掉整个 Chrome（不只关分页），不留着等下一步。
- **量毫秒、量停顿要萤幕亮着**（2026-12-31，#758）：萤幕关着（Windows 待机）时量，每格隔 17.6 毫秒，还每半分钟左右停约半秒；亮着时是 16.7 毫秒，走 8 遍没有停。多半是这个原因，没有做「同一次只切换萤幕」的对照，未证实。`scripts/shot.mjs` 开头和结尾会提醒萤幕是不是关着。同一次轮流量的前后对照仍可以比。
- 开之前看一下 CPU，已经很高就先不开；开着的时候 CPU 一直满，先关掉自己的 Chrome，再想别的办法。看 CPU 用 `(Get-Counter '\Processor(_Total)\% Processor Time').CounterSamples.CookedValue`（每个核分开看把 `_Total` 换成 `*`），**不用** `(Get-CimInstance Win32_Processor).LoadPercentage`：2026-12-05 Chrome 只占 2 个核、总共 36% 时它报 99–100%。
- **Chrome 只给 2 个核、最低优先级**（#74 2026-12-05：没压着的 SwiftShader Chrome 一个就占了 8 核的 70%）：`--user-data-dir` 用专用的临时目录，开 Chrome 的同时跑 `scripts/cap-chrome.ps1 -Match <临时目录名>`，用完和 Chrome 一起关。只用 `start /affinity 3 /low` 不够：SwiftShader 在 GPU 程序里画，Chrome 开它的时候把核和优先级改回去，所以脚本每秒重设一次。压着以后照样能用（2026-12-05：载入一次约 3–4 分钟，之后一张截图约 20 秒；三个时辰、15 张截图共约 12 分钟），总 CPU 约 30–36%，其他 6 个核留给维护者和别的窗口。脚本自己出错退出时也要把 Chrome 和这个脚本一起关掉（`process.on(uncaughtException)` 里关），不然会留着一直画。
- 要长时间开着 3D 画面的验收（例如等 30 分钟静坐），在普通机器上做，或请维护者在自己的浏览器看。

## 入寺慢、入寺失败：怎么查日志（#588）

维护者说「正在入寺 → 连不上」时，先在网站机保存日志（`/var/log/nginx/access.log*`、`error.log*`、`journalctl -u jingshan`、`journalctl -k | grep -i oom` 复制到 `~/diag-<Issue>/`，只给 ubuntu 读，不带出、不公开），再对照：

- `sudo node /opt/jingshan/current/scripts/entry-timeline.mjs [--from 13:00] [--to 15:00]`：窗口里载入过的每个真浏览器来源（IP + 浏览器分开算，加盐 hash，不印 IP、token；一次 `/ws` 都没有的也列）每次载入到入寺几秒、非 101 的 `/ws`；只按载入时刻筛，入寺和 `/ws` 落在窗口外也照算；同来源 30 秒内又载入、前一次没入寺的标「分不开」（刷新或两个分页），加上 opstats 有 join / leave / bye 的分钟。2026-12-04 正常的是 3–8 秒。
- 怎么判断入寺：载入时抓一次 `cfg.json`、`lectures.json`，入寺拿到快照后再抓一次 `lectures.json`（前端改了要重核）。Nginx 的 `/ws` 那一行在**连线关掉时**才写；请求一到 Nginx 就一定留一行，**卡住的那段一行都没有 = 请求没到 Nginx**（浏览器还没开连线，或 TCP / TLS 在 HTTP 之前断了），不是服务器的事。
- 后台存设定**会重启的只有 8 项**（`shared/settings.js` 里没标 `live` 的，2026-12-04 核）：`seats`、`courts`、`lecture.enabled`、`lecture.hourUtc`、`lecture.minuteUtc`、`lecture.mode`、`listen.backlog`、`node.semiSpaceMB`；其余 54 项马上生效、不断线。存到这 8 项之一：服务器送 `bye:restart` 后自己结束，systemd 等 `RestartSec=3` 才拉起来，**大约停 4 秒**，这几秒重连的会拿到 502（2026-12-04 11:22 维护者因此刷新两次）。前端收到 `bye:restart` 等 4–7 秒才重连、20 秒内照样显示「正在入寺」（temple-front#138）。`RestartSec=3` 不改（防一直崩溃、一直重启，#588 Fable 7416763664）。部署走 `systemctl restart`，约 1 秒。
  - **查日志时：重启后几秒内 `/ws` 有一两条 502 是正常的**，不要被它带偏。2026-12-04 16:27 在网站机实测（#588 7417487673）：从「设定改了，重启服务」到重新监听 4.3–4.4 秒（寺里没人；人多、存档大会更久），前端第一次重连挑到 4.4 秒以前就会先撞一次 502，横幅不变、1–3 秒后再试就进来，访客看不出来。4–7 秒不改（Fable 7417528492）。**要查的只有两种**：`bye:restart`（journal 里「设定改了，重启服务」或部署）之后 20 秒还在 502；或者附近没有重启也出现 502（再看 `error.log` 的 `connect() failed`）。
- journal 看重启（`设定改了，重启服务` / `systemctl restart`）、部署（`Accepted publickey for deploy`、`USER=deploy … jingshan-deploy`）的时刻。
- 维护者下次遇到时要的最小诊断：第几分钟、自己恢复还是刷新了；方便的话 DevTools → Network → 筛 `ws` 那一行的状态和时间（没有那一行 = 浏览器还没开连线）。

## 国内打不开网站：先分清挡的是什么（#654）

2026-12-16 查清：维护者的江苏移动网络上，`jingshan.org` 这个网址被切断，不是机房地区，也不是 IP；搬机器、换 IP 没有用。**不是全国都这样**：同一天国内 32 个测试点（8 个是中国移动的）全部打得开首页；江苏移动的家用网络没有测试点，没测到；进寺的 `/ws` 也没测。

再有人说国内打不开，先从国内测试点看一次范围（见本节最后），再请他**整个退出** VPN / 代理（Clash 切成「直连」不算：TUN 模式下连线还是先经过它，它会替对方说「接通了」），照顺序看：

1. **地区**：打开 http://ec2-reachability.amazonaws.com/ ，看 Singapore 那一块是不是绿的。
2. **IP**：打开 `http://<网站机 IP>/`。出现证书警告 = IP 连得到。用 IP 进得了页面、连不进寺是正常的（`ALLOWED_ORIGINS` 只认网址）。
3. **网址**：打开 https://jingshan.org/ 。前两步都行、这一步立刻报 `ERR_CONNECTION_CLOSED` / `ERR_CONNECTION_RESET`，多半是网址被挡。

要确认就在网站机上抓连线的开头（Nginx 的记录看不出来：TLS 没接通就没有记录，也不写用的是哪个网址）。只抓对方那一段 IP，限时限量，看完就停、删掉：

```bash
sudo systemd-run --unit=cn-cap --collect -p RuntimeMaxSec=1h /usr/bin/tcpdump -i ens5 -n -U -s 700 -c 20000 -Z root -w /var/tmp/cn.pcap \
  'net <对方 IP 段> and tcp port 443 and ((tcp[13] & 7 != 0) or (tcp[((tcp[12] & 0xf0) >> 2)] = 0x16))'
sudo tcpdump -tttt -nvr /var/tmp/cn.pcap      # 看完：sudo systemctl stop cn-cap; sudo rm /var/tmp/cn.pcap
```

- 浏览器的第一句（ClientHello）之后不到 1 毫秒来一个 RST，它的 TTL 每次都不一样、和浏览器自己的包对不上，我们也没有发过 RST = 中间有人照网址切断。
- 连 SYN 都没有 = 没连到这台机器：DNS 给了错的 IP，或 IP 被挡（第 2 步能分清）。
- 对方贴来的 `nc -vz` 结果，先确认没有代理在替答，不然 `succeeded` 不算数：`route -n get <IP> | grep interface` 是 `utun` 加数字 = 还在经过 VPN；`nc -vz -G 5 192.0.2.1 9999`（写说明专用的地址，没有这台机器）也 `succeeded` = 有东西在替答。再从 devbox 连同样的端口对照（2026-12-16：没开的 111、1111 在他那边全是 `succeeded`，差点当成证据）。
- 看范围：https://globalping.io 免费、不用登录，选 HTTP、HTTPS、地点 China。用程序就 POST `https://api.globalping.io/v1/measurements`；第二次把 `locations` 写成上一次的测量编号，就是同一批测试点，拿来对照只用 IP 和别的网站。每个 IP 每小时 250 次（`/v1/limits` 看还剩多少），用完等它恢复。
- 从外面的测试网站连 jingshan.org 会把网址交给第三方：globalping 维护者 2026-12-16 准过（#654），换别的网站先问；只连亚马逊公开的测试 IP 不用问。

## 新连线卡十几秒、之后很快：先查 IPv6（temple-front#169）

2026-12-17 查清：jingshan.org 有 AAAA（12-16 15:54 UTC 加的），但 **Lightsail 的 IPv6 防火墙只开了 80**。Lightsail 的 IPv4、IPv6 防火墙是分开的两张表，v4 那张开了 443 不代表 v6 也开了。v6 的 443 封包到不了机器，浏览器、代理先试 v6，等超时才换 v4。Chrome 直连只多等约 0.3 秒；经过代理（Clash 等）常卡十几秒。首页卡一次，进寺的 `/ws` 是另开的连线，又卡一次；中间走 HTTP/2 共用连线，所以很快。访客看到的样子：一直显示「正在入寺」，有时刷新一下人物才出来。这是因为页面等一条连线最多 20 秒，连不上就照退避重试（`public/conn.js`，约 1、2、4、8… 秒，最多 20 秒左右），连着失败几次以后，等下一次重试比刷新重来还慢。维护者 12-17 16:22 UTC 在 IPv6 防火墙开了 443，复测 3/3 通，他确认已经快了。

- 查：`node scripts/check-ipv6.mjs`。网址有 AAAA 时，从同一批 Globalping 测试点测 v6 的 80、v6 的 443、v4 的 443。结束码 1 = v6 的 443 不通。
- 证据：Nginx 有听 `[::]:443`、本机没有防火墙（`ufw status`、`ip6tables -S INPUT`），v6 的 80 通、443 不通，就是 Lightsail 那一层。要确认就在网站机上抓 `ip6 and tcp and (dst port 443 or dst port 80)`：443 的 SYN 一个都没到。`access.log` 里 v6 客户端（第一栏有冒号）只有 80 的 301、没有 443 的请求，也是同一个征兆。
- 修（AI 没有 Lightsail、域名的权限，要维护者做）：Lightsail 控制台 → 机器 → Networking → IPv6 firewall → 加 HTTPS（TCP 443），马上生效；或者在域名商删掉 AAAA。
- **换服务器、加或改 AAAA、改 Lightsail 防火墙之后都跑一次 `check-ipv6.mjs`**。服务器的同 IP 座位上限对 v6 按 /64 算（`server/main.js` 的 `ipKey`），开 v6 不会让人多占座。

## 部署

推送到 `main` → GitHub Actions 跑测试 → 通过后用部署专用密钥 SSH 到 `deploy@服务器`（Lightsail；Secrets 和脚本名字里的 EC2 是历史原因）。这把钥匙只能执行 `/usr/local/bin/jingshan-deploy`：读入代码包、新建版本、切换、重启、检查，失败自动退回。

代码包不带 `docs/`、`art/`、`experiments/`（`.gitattributes` 的 `export-ignore`，#722）：网站运行时不读它们。服务器、`public/`、`shared/` 或部署脚本以后要用到里面的档，先搬出来；网站机上要查文档就看 GitHub。

- 服务器上：代码在 `/opt/jingshan/current`（属于 deploy，服务只读），数据在 `/var/lib/jingshan`，设定在 `/etc/jingshan.env`。
- 静态档由 Nginx 直接给（#329，安装脚本跑过才生效）：`/r/<P>/…` 在 `/opt/jingshan/static/r`（照内容的前缀、一年不可变快取，留最近 6 个和现在 / 上一版 / 进程那一版的），其他在 `current/static/live`；`/cfg.json`、讲经、`/ws`、观礼照旧给 Node。只改 `public/`（讲经节目单、素材除外）的部署只换 current、不重启；部署时比对 Nginx 和 Node 的安全标头，不一致就退回
- 服务以 `jingshan` 系统用户运行，只监听 127.0.0.1，由 Nginx 对外，限内存 `MemoryMax=50%`（按机器内存的比例，维护者 2026-11-28；909 MB 的机器上约 455 MB，接近 2026-11-27 18:47 定的公式"总量 − 系统 − Nginx − 100 MB 余量"第十五次量出的 460 MB；换机器照 docs/loadtest.md 第十五次再量）
- **临时改内存上限用完要删**（#645）：`systemctl set-property` 会写进 `/etc/systemd/system.control/jingshan.service.d/`，重启、重跑安装脚本都还在，一直盖过 `MemoryMax=50%`（11-27 压测设的 600 MB 就这样留到 12-16）。压测要临时改就加 `--runtime`；查有没有留下：`systemctl show jingshan -p MemoryMax,DropInPaths`，`DropInPaths` 应该没有 `50-MemoryMax.conf`；有就删掉那个文件、`sudo systemctl daemon-reload`，马上生效，不用重启服务
- **换网站机（或换回旧机器）以后要核对三样**（#645，12-16 换回 1 GB 那台时都碰到了）：① SSH 指纹会变：先请维护者在 Lightsail 网页的终端机执行 `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` 核对，再更新本机 known_hosts，不要直接略过检查；② 后台设定和数据都在机器上，不跟着走：照 DECISIONS 定过的值重设（那次 `lecture.mode` 变回每天播一次）；③ 上一条的 `DropInPaths`
- 连线容量（#200，维护者 2026-11-28：底层不先挡掉正常访客，同时在寺的人数由后台 `seats` 决定）：安装脚本的参数，存进 `/etc/jingshan.env`，之后不带参数照旧；只往上调，机器上已经比这高的不调低：
  Nginx 每个 worker `--nginx-connections`（默认 32768；Ubuntu 默认 768 只撑得住约 740 人）、`--nginx-nofile`（65536）；`--listen-backlog`（16384：Nginx、Node 的 listen backlog 和 somaxconn、tcp_max_syn_backlog，写在 `/etc/sysctl.d/60-jingshan.conf`）；
  `--port-range`（临时端口，默认 10240-65535，新放进来的那一段有服务在听就不放宽）。conntrack 只印出来、不调。Nginx 的设定整组一起换，中途失败整组恢复（#218）
- 维护者自己用 `ubuntu` 账号和自己的密钥登录。
- 后台设定页（#20）：`ssh -i <钥匙> -L 3001:127.0.0.1:3001 ubuntu@<服务器>`，然后浏览器开 `http://localhost:3001`。
  改过的值存在 `/var/lib/jingshan/settings.json`（只存改过的，部署不会盖掉），按"保存"：标"马上生效"的不用重启；有一项要重启（座位、院落、讲经排播）就服务重启，访客自动重连（#139）。页面上面是负载面板和改动记录。
  优先顺序：后台改过的值 > 环境变量（`/etc/jingshan.env`、测试、压测）> 设定表的默认值。`ADMIN_PORT=off` 关掉后台页；压测模式不开。
  加一个设定 = 在 `shared/settings.js` 加一行，再在用到它的地方读 `cfg`（服务器）或快照的 `cfg`（画面，要标 `browser: true`）。要马上生效就标 `live: true`，并在 `server/main.js` 的 `applySettings` 里换上新值（读 `cfg` 时每次都读的不用另外做）。
