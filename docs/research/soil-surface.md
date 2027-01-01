# 土面材质跨场景对照

[上一轮方法](https://github.com/amzzoo/temple/blob/0abf7990acbd9c9a97efaea226a0b8e57db935e7/docs/research/visual-methods.md) · [场景基线](https://github.com/amzzoo/temple/commit/f7cd8dd3f1df09904e192000aaac74b0a318578c) · [共用实现](../../public/scene3d/soil-surface.js)

## 实拍取舍

左列原版，右列候选。同一场景保持位置、视角和光照，只在本机测试页面切换土面着色器。最后一行仅留上一版三次采样的试验图。照片中土面的色差属于渲染设计。三地原有的建筑、道路、人物、行走区域和史料判断都没有改动。

| 地方 | 原版 | 试验 | 取舍 |
|---|---|---|---|
| [桑耶寺](../sutra/places/samye.md) | ![桑耶原版](img/soil-samye-a.jpg) | ![桑耶试验](img/soil-samye-b.jpg) | 保留。门前沙土近处能看到疏密不同的细粒，中间原有行道仍然清楚。用铺地遮罩避开石板。 |
| [佛光寺](../sutra/places/foguang.md) | ![佛光原版](img/soil-foguang-a.jpg) | ![佛光试验](img/soil-foguang-b.jpg) | 保留。中轴两侧有浅起伏，石板、经幢和墙的材质不变。只作用于较平的土面。 |
| [婆罗浮屠](../sutra/places/borobudur.md) | ![原版](img/soil-borobudur-a.jpg) | ![未采用](img/soil-borobudur-b.jpg) | 撤回。原来的土路已有磨损与草坡过渡，叠上第二层颗粒几乎看不出改善。 |

## 借鉴和改进

最初将大块噪声分成深浅两色，门前出现迷彩般的斑块，抢过建筑。保留[原有防重复方案](../../public/scene3d/ground-tiling.js)的世界坐标与远处淡出思路，把变化放在不同尺度的连续土色上。第二版每像素增加三次纹理采样，佛光寺横屏走近时单轮测得 9.80 → 10.88 毫秒。最终版复用场景已有的两项噪声，桑耶只增一次 specks 采样，佛光寺只增一次 cloudMap 采样。未新增贴图、几何或渲染通道。

通过相邻像素在地面上跨过的距离判断细节是否还分得开。先退细粒，再退土块，最后恢复原色。该设计意在减少移动时的闪烁。没有把色差解释为该寺某个年代的路面实测，也不将土色套到天界宝地。

## 怎么复测

本机 Chrome，仓库依赖和本地 playwright-core。设置 CHROME 为浏览器可执行路径。若 playwright-core 在仓库外的工具目录，可用 NODE_PATH 指向该目录下的 node_modules。脚本只启用回环地址的临时测试站，使用 39681 端口，分两轮串行运行。

```sh
node scripts/shots/soil-pair.cjs . /tmp/temple-soil-wide
node scripts/shots/soil-pair.cjs . /tmp/temple-soil-phone phone
node --test test/samye-scene.test.js test/foguang-scene.test.js test/borobudur-scene.test.js
```

测试页在同一次绘制任务中切换原版和候选，核对绘制调用数、三角面数与 WebGL 错误，再用 W 向前走并复测。截图保存到指定输出目录。每组连续绘制四帧并同步读回一个像素，取五组单帧耗时的中位数。原版先测，缓存和显卡频率会影响结果。采样仅用来查找明显退化，不作加速结论。

### 本机记录

横屏 960×540，竖屏 390×844。单位为毫秒/帧，各列为原版 → 候选。竖屏使用桌面 Chrome 触摸视口，不能当作手机实机数据。

| 地点 | 横屏原地 | 横屏前行约 4.3 米 | 竖屏原地 | 竖屏前行约 4.3 米 |
|---|---|---|---|---|
| 桑耶寺 | 8.40 → 6.27 | 6.35 → 5.72 | 5.35 → 5.65 | 4.72 → 4.55 |
| 佛光寺 | 9.72 → 9.75 | 9.95 → 10.15 | 7.03 → 6.90 | 6.95 → 6.85 |

八组对照的绘制调用数和三角面数各自相同，浏览器无 WebGL 报错。自动测试 19 项通过。Node 测试中婆罗浮屠浮雕依赖浏览器的 document，离线时记录了回退提示。对照检查覆盖两个停留点，未定量测量连续移动时的闪烁。佛光寺横屏仍超过项目的 8 毫秒目标。当前为作者自评，未上线。
