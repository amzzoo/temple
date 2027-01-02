# 夜摩天 · 林中见自身

[场景原帖 #706](https://github.com/amzzoo/temple/issues/706) · [原场景依据](../sutra/places/yama.md) · [基线 f7cd8dd](https://github.com/amzzoo/temple/commit/f7cd8dd3f1df09904e192000aaac74b0a318578c)

## 画面变化

看脚底至画面下缘。原来的色带以跟随点为中心，人物迈步时一直是同一轮廓。现在从当前人物模型取得姿势和衣色，脚、衣摆、手和头随动作投向宝地。每行在本机 Chrome 内固定同一帧，先用原着色器近似，再启用镜像。没有改动游戏相机。

| 更新前 | 更新后 |
| --- | --- |
| ![迈步时的直色带](img/yama-walk-before.jpg) | ![迈步时的真实模型倒影](img/yama-walk-after.jpg) |
| ![站立时的旧倒影](img/yama-still-before.jpg) | ![站立时可见头部和衣摆](img/yama-still-after.jpg) |
| ![模拟竖屏原版](img/yama-phone-before.jpg) | ![模拟竖屏镜像](img/yama-phone-after.jpg) |

## 依据与范围

[《正法念处经》卷四十](https://deerpark.app/cbeta/T0721/40)写「若天入中，皆見自身」。经文说的是树林中可见自身。把宝地当作显示倒影的平面、树木布局和反射强度沿用本场景设计。只在山树具足地既有的平面反射范围启用，沿边界淡出，保留地纹。池中水波和其他地界不变。未给兜率天新增镜面。

## 技术与代价

沿用[化乐天](../../public/scene3d/nirmanarati-scene.js)共享动画的做法。夜摩天的地面是不透明的，[镜像模块](../../public/scene3d/visitor-mirror.js)把本人翻到地面下，仅将这一份模型绘制到透明贴图，再按屏幕投影和原地面的反射强度混合。实例编号来自实际绘制批次，同行者在同一点也不会替代本人。使用原顶点动画、转头、淡入和衣色数据，不再下载人物。未实现环境全反射或光线追踪，XR 模式不启用这次额外绘制。

| 本机 Chrome 同帧测量 | 每帧绘制次数 | 三角形 |
| --- | ---: | ---: |
| 横屏 960 × 540 | 51 → 52 | 171636 → 173454 |
| 模拟竖屏 390 × 844 | 47 → 48 | 150495 → 152313 |

站立和行走均多 1 次绘制、1818 个三角形。两组均未读到 WebGL 错误。测量没有覆盖真机帧率。33 项测试通过，含同位置两人、姿势属性、镜面高度、不可见人物和资源清理。

## 本机复测

需要 playwright-core 和本机 Chrome。脚本在本地测试房间把访客放到林中可行走位置，按 W 前进，保留默认视角。省略最后一个参数可观察夜摩天、兜率天、化乐天现状。

```sh
node --test test/visitor-mirror.test.js test/monk-vat.test.js test/pilgrims.test.js test/yama.test.js test/yama-scene.test.js
export CHROME="/path/to/Chrome"
node scripts/shots/grove.cjs . /tmp/grove-wide compare
node scripts/shots/grove.cjs . /tmp/grove-phone phone
```
