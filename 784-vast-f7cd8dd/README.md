# RTX 3060 实景并发验收

网站 main f7cd8dd，镜头 4a242bf。测试副本允许并发，正式脚本未改。12 个后台 Chrome 同时存活约 89 秒，8 条 1080p 视频全部完成，另 4 路检查 20 处场景。19 处通过，龙宫第二镜头进度 42% 处报告碰到 hero-sea-rail，待目视确认。没有因并发崩溃。整批 123 秒，8 条成片分别耗时 105–116 秒。

峰值显存 6339 MiB，容器内存 14.84 GiB，进程及线程合计 3390 / 3840，无创建被拒。CPU 配额相当于 15.36 核，容器启动以来累计限流 0.818 毫秒，未证明 CPU 饱和。建议日常 8 路，12 路为本次混合负载实测值，未测满 12 路同时编码。

## 8 条更新视频

- [灵鹫山](gijjhakuta.mp4) · [截图](gijjhakuta.jpg)
- [桑耶寺](samye.mp4) · [截图](samye.jpg)
- [佛光寺](foguang.mp4) · [截图](foguang.jpg)
- [祇园](jeta.mp4) · [截图](jeta.jpg)
- [唐招提寺](toshodaiji.mp4) · [截图](toshodaiji.jpg)
- [泰国森林道场](thaiforest.mp4) · [截图](thaiforest.jpg)
- [径山寺](jingshansong.mp4) · [截图](jingshansong.jpg)
- [婆罗浮屠](borobudur.mp4) · [截图](borobudur.jpg)

## 前一轮 6 路同时出片

六条用时 70–92 秒。两批 14 条均通过解码、空白帧和连续静帧检查。

- [须弥山与四天王天](sumeru.mp4) · [截图](sumeru.jpg)
- [忉利天](trayastrimsa.mp4) · [截图](trayastrimsa.jpg)
- [兜率天](tushita.mp4) · [截图](tushita.jpg)
- [化乐天](nirmanarati.mp4) · [截图](nirmanarati.jpg)
- [他化自在天](paranirmita.mp4) · [截图](paranirmita.jpg)
- [净琉璃世界](vaidurya.mp4) · [截图](vaidurya.jpg)

[秒级采样](perf.csv) 各列为经过秒数、Chrome 实例数、进程与线程总数、内存字节、显存 MiB、GPU 利用率百分比。
