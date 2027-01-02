# 兜率天 · 四十九重宝宫下的额珠

从池岸望去，原来的额珠几乎整片发白，表面还带着宫檐的鳞纹。现在能分辨紫绀色珠心、边缘反光和周围水带在珠里的弯曲光影。从南面转向东面，高光从珠面移开。只改此珠，原场景的水流、光晕、人物和镜头均保留。

## 同帧对照

每行左、右画面取自本机 Chrome 同一次渲染回调，玩家位置、视角、场景时钟一致。前两行分别从池岸上方与近处看，第三行转向东面，末行验证低配档。基线为 [f7cd8dd](https://github.com/amzzoo/temple/commit/f7cd8dd3f1df09904e192000aaac74b0a318578c)。

| 更新前 | 更新后 |
| --- | --- |
| ![池岸原图](img/orb-bank-before.jpg) | ![池岸更新](img/orb-bank-after.jpg) |
| ![南面原图](img/orb-south-before.jpg) | ![南面更新](img/orb-south-after.jpg) |
| ![东面原图](img/orb-east-before.jpg) | ![东面更新](img/orb-east-after.jpg) |
| ![低配南面原图](img/orb-low-before.jpg) | ![低配南面更新](img/orb-low-after.jpg) |

## 经证和实物取舍

- [《佛说观弥勒菩萨上生兜率天经》T0452](https://cbetaonline.dila.edu.tw/zh/T0452_001) 牢度跋提发愿后，额上出珠，形容为“如紫紺摩尼表裏暎徹”，其光化为四十九重宝宫。[原文分段对照](https://zh.wikisource.org/zh-hant/佛說觀彌勒菩薩上生兜率天經)和[本项目经文表](../sutra/places/tushita.md)可交叉核对。游戏沿用宫底一珠代表此段的设计。经文没有规定单珠悬挂的位置和尺寸。前段的颇梨色说的是树果，未用于宫墙、顶珠或行树。
- [大英博物馆水晶球 SLCups.232](https://www.britishmuseum.org/collection/object/H_SLCups-232) 的两张照片显示，球面高光、边缘、内部明暗随照明和背景而变。借鉴这些关系，未移用文物的颜色与用途。[GIA 紫水晶实拍](https://www.gia.edu/amethyst-quality-factor)用作深色透明材质的观察样本，舍弃刻面与三角形切工。紫绀摩尼的矿物种类不据照片推定。
- 跨场景核对[《长阿含经》卷二十，忉利天品 131a26–27](https://cbetaonline.dila.edu.tw/zh-tw/T0001_020)。忉利天行树的水精根枝、花叶各有配对，现有 tree-material.js 已分别处理内部反光和薄片透色，球形光路不适用于枝叶。[龙宫侧殿](../sutra/places/naga.md)的大珠属场景设计，也没有照搬额珠的经证。两处均无改动。

## 实现与成本

第一版只有颜色变化明显，放弃。保留版让球面和光路使用同一半径，根据入射方向求球内弦长、背面出射方向与分色吸收，斜视时增加表面反射。内部光带按现有八道上涌水流的位置近似，沿用原来的旋光节奏。折射率约 1.5、透明度和光强都是设计值。只估算环境和水带，无法透过珠体看清真实人物或每一件建筑。没有新增贴图、场景捕获或绘制批次。球体片元增加计算，未测帧率。

| 档位与位置 | 绘制次数 前 / 后 | 三角形 前 / 后 |
| --- | ---: | ---: |
| 普通，池岸上方 | 33 / 33 | 154210 / 155490 |
| 普通，南 | 36 / 36 | 169297 / 170577 |
| 普通，东 | 38 / 38 | 217981 / 219261 |
| 低配，池岸上方 | 31 / 31 | 85700 / 85988 |
| 低配，南 | 33 / 33 | 85994 / 86282 |
| 低配，东 | 35 / 35 | 115735 / 116023 |

本机 960 × 540，两档各三个合法悬停点，六组 WebGL 错误码均为 0。普通档模拟浏览器报告 8 个逻辑处理器，低配档由本机浏览器自动选择。未使用手机真机。脚本从本地 Git 读回原版形体和材质，与更新版在同一场景切换。需含基线提交的仓库、playwright-core 和本机 Chrome。25 项测试通过，覆盖场景、可达性、球面范围、面数预算与跨场景行树。

```sh
node --test test/tushita*.test.js test/hero-trees.test.js
CHROME="/path/to/Chrome" node scripts/shots/tushita-orb.cjs . /tmp/orb-normal standard
CHROME="/path/to/Chrome" node scripts/shots/tushita-orb.cjs . /tmp/orb-native
```
