# 桑耶寺与佛光寺的山坡受光试验

**两地均不采用。** 正常行走时桑耶寺远山的明暗变化只出现在画面上方一小部分。佛光寺的山坡偏蓝，林木仍是原来的暖色，树根与坡面显得脱节。继续增强蓝雾只会让这种差异更突出。保留 [1e637ea](https://github.com/amzzoo/temple/commit/1e637eaef7bb8e1c6f018444d60444466654a5e5) 的正式画面。

## 桑耶寺

[山南网](https://www.xzsnw.com/content/2012/06/17/10071244.html)记录寺院位于雅鲁藏布江北岸哈布山下。[桑耶全景](https://tibettour.jp/tibet/Samye-Monastery.html)和[河谷照片](https://www.greattibettour.com/tibet-attractions/samye-monastery-381)可见坡面明暗分区，山脚树带与裸岩的颜色截然不同。保留暖色受光面，背光面偏冷。[陕西省文化遗产研究院的勘察说明](https://www.cidn.net.cn/member/1/xmjs.asp?mbrid=710)记录的是建筑单体测绘，不能用作整片河谷的实测高程。

| 原版 | 试验 |
| --- | --- |
| ![入口](img/ridge-samye-start-before.jpg) | ![入口](img/ridge-samye-start-after.jpg) |
| ![步行后](img/ridge-samye-walk-before.jpg) | ![步行后](img/ridge-samye-walk-after.jpg) |

## 佛光寺

[场地资料第 13 页](https://www.kaah.or.kr/download/mailing/kaah_seminar_presentation1_1.pdf#page=13)记录三面山围、西面开敞。[院落俯瞰](https://zdimg.lifeweek.com.cn/bg/20220428/1651131419268waxnc.jpg%21detail)、[山门外望](https://k.sina.cn/article_1191867367_p470a73e702700tk8j.html?from=history)与[殿后林坡](https://k.sina.com.cn/article_6079088702_16a57883e02700ct00.html)显示近林与坡面明度紧密衔接，更远的山脊逐层变淡。原入口面对的是东大殿背后的近坡，不能照搬向西远望的空气透视。[清华大学测绘报道](https://www.tsinghua.edu.cn/info/1182/35343.htm)用于核实测量范围。两地实拍只参照相对明暗，不推算历史植被，未挪动山脊或建筑。

| 原版 | 试验 |
| --- | --- |
| ![入口](img/ridge-foguang-start-before.jpg) | ![入口](img/ridge-foguang-start-after.jpg) |
| ![步行后](img/ridge-foguang-walk-before.jpg) | ![步行后](img/ridge-foguang-walk-after.jpg) |

## 方法与复现

沿用场景地形法线及日照方向，在外围高坡上调整向阳与背阳两面的颜色，按视线距离和坡面点高度近似空气散射。范围、视程和颜色属于视觉设计，未计算山间互相投影。没有增加纹理或绘制批次，增加了片元计算。未测帧率。

本机 Chrome，960 × 540，场景正午。每处使用默认视角，初始位置和按 W 前行约六米后各测一次。每组在同一渲染回调内只切换山体光照权重，动态物体和镜头不动。四组 WebGL 错误码均为 0，绘制次数与三角形数前后相同。像素差按绿色通道变化超过 8 级计，仅用于判断范围。

| 场景 | 绘制次数 | 三角形 | 变化像素 |
| --- | ---: | ---: | ---: |
| 桑耶入口 | 27 | 175080 | 17501 |
| 桑耶步行 | 27 | 175080 | 23636 |
| 佛光入口 | 43 | 200658 | 10486 |
| 佛光步行 | 41 | 200128 | 8478 |

两寺场景与直达加载测试共 16 项通过。截图需 playwright-core 和本机 Chrome。

```sh
node --test test/samye-scene.test.js test/foguang-scene.test.js test/first-visit.test.js
CHROME="/path/to/Chrome" node scripts/shots/ridge-light.cjs . /tmp/ridge
```
