# 龙宫入海宝阶与忉利天南门的近景过渡

基线 `f7cd8dd`，本机 Chrome，960 × 540，原出生点与默认镜头。只改共用的 `public/scene3d/hero.js` 计时。时间上限是画面设计参数，沿用现有造型、材质和经文取材。

## 更新前后截图

本次缩短低帧率时两套纹样重叠的时间。没有增加构件，也没有改变切换结束后的造型。下面按固定 10 帧/秒模拟过渡，分别运行 [更新前](https://github.com/amzzoo/temple/blob/f7cd8dd3f1df09904e192000aaac74b0a318578c/public/scene3d/hero.js) 和 [更新后](https://github.com/amzzoo/temple/blob/bded8fbcfb14844406c32fb7de9db8b4b2c75afa/public/scene3d/hero.js) 的计时器。将同一时刻的两组权重在本机 Chrome 同一场景帧中依次绘制，固定相机、光照和人物。点击截图看原图。自然帧率下的实测时间另列在下方。

### 忉利天南门 · 开始切换后 1.1 秒

| 更新前 · 60% | 更新后 · 100% |
| --- | --- |
| ![更新前，门扇还叠着灯龛](img/trayastrimsa-before.jpg) | ![更新后，门扇纹样已清晰](img/trayastrimsa-after.jpg) |

看门洞内壁和人物脚下的莲花。旧版这时还能看到灯龛与门扇叠在一起，地面有两层花瓣。新版已经切换到完整的近景纹样。

### 龙宫入海宝阶 · 开始切换后 0.9 秒

| 更新前 · 60% | 更新后 · 100% |
| --- | --- |
| ![更新前，宝阶两侧栏杆还有网点](img/naga-before.jpg) | ![更新后，宝阶栏杆已切到近景](img/naga-after.jpg) |

看两侧向海面下降的栏杆，尤其是蓝柱旁的宝珠和金色扶手。旧版在边缘仍有交错网点，新版此时已切完。变化只占入口画面的一小块，海面和平台不变。

## 为什么要改

南门远景两侧是灯龛，近景是银门。两组轮廓同时出现时很显眼。把同一帧的替换权重依次设为 0、0.5 和 1，保持人物、光照和相机不动。下面是基线诊断图，改计时不会改变这三个固定权重下的图像。

| 远景 | 各占一半 | 近景 |
| --- | --- | --- |
| ![门洞两边有灯龛](img/hero-gate-old.jpg) | ![两套纹样叠在一起](img/hero-gate-mid.jpg) | ![两侧换为银门](img/hero-gate-new.jpg) |

南门两端有 384491 / 518400 像素的 RGB 至少一个通道相差超过 12，宝阶有 4303 个。中间图与两端都相差超过 18 的像素均为 0。这两帧没发现互补网点漏画，测试不能排除其他位置的缺口。宝阶另有加载期 WebGL 采样器警告，关闭重绘诊断仍出现，单独跟进。

## 低帧率下减少重影持续时间

原来每帧最多计入 60 毫秒，10 帧/秒时只算入实际时间的六成。现在长过渡每帧最多推进全程的 1/6，短过渡保留原 60 毫秒上限。帧间隔不超过 60 毫秒时算法不变。切回原模型也用同一规则，不增加着色器或绘制次数。

| 位置 | 10 帧/秒原计时 | 10 帧/秒新计时 | 本机 Chrome 原版 → 新版 |
| --- | ---: | ---: | ---: |
| 入海宝阶 | 约 1.50 秒 | 0.90 秒 | 2.133 → 1.541 秒 |
| 南门 | 约 1.83 秒 | 1.10 秒 | 1.048 → 0.928 秒 |

固定帧率列为按权重推进速度折算的全程，新测试每 100 毫秒检查一次权重，另测长卡顿和走远。Chrome 列为不插入诊断重绘的单次记录，从第一个非零权重帧到调试值首次显示 1，调试权重保留两位小数。两处首轮均为 hero 档。实际帧间隔和机器负载不同，不能据此推算普遍提速比例。

## 复测

本轮 38 项测试全部通过。在仓库根目录运行，需要本机 Chrome 与可解析的 playwright-core。脚本使用临时数据目录，浏览器只访问本机。先记录出生点切换，再按 W 向前，行走距离受场景移动方式限制。

```sh
node --test test/hero.test.js test/hero-gate.test.js test/hero-last.test.js test/jeweled-stairs.test.js
# 最后一个参数指向检出 f7cd8dd 的旧版项目目录
CHROME="/path/to/Chrome" node scripts/shots/hero-walk.cjs . /tmp/hero-pairs pair /path/to/old-project
CHROME="/path/to/Chrome" node scripts/shots/hero-walk.cjs . /tmp/hero-time time
CHROME="/path/to/Chrome" node scripts/shots/hero-walk.cjs . /tmp/hero-compare
```

对照模式会额外绘图并读取像素，不能用来计时。JSON 中 glBefore 记录重绘前已有的 WebGL 错误，compare.gl 记录诊断阶段的错误，warnings 为浏览器发出的相关警告条数。

## 以往场景更新截图

| 场景 | 改了什么 |
| --- | --- |
| [兜率、夜摩、化乐、他化自在](https://github.com/amzzoo/temple/blob/0abf7990acbd9c9a97efaea226a0b8e57db935e7/docs/research/visual-trials.md) | 区分莲瓣、金底和玉石铺地。仅变暗的他化自在试验已撤回。 |
| [桑耶寺、佛光寺](https://github.com/amzzoo/temple/blob/fefcb73ed1ee2c586f5eb8a248e0f71479a89356/docs/research/soil-surface.md) | 增加土面颗粒和细微起伏。 |
| [婆罗浮屠](https://github.com/amzzoo/temple/blob/68c2404a26d31dec130116bd20b7f24980eba13e/docs/research/palm-crown.md) | 让棕榈内层叶片向上、外层沿弧线下垂。 |
| [泰国森林](https://github.com/amzzoo/temple/blob/e09d7a45764325dba9cb497788861f87e08e76cd/docs/research/crown-transition.md) | 对齐远近两档树冠的枝叶，减轻走动时轮廓跳变。 |
