# 行走时能看到多少阔叶树

[基线 1e637ea](https://github.com/amzzoo/temple/commit/1e637eaef7bb8e1c6f018444d60444466654a5e5)。本轮停在可见范围测试，未改场景、材质或上线。阿旃陀前行约十米后，近处阔叶树占画面约 13%，右侧的暗部值得继续研究。唐招提寺中轴线几乎看不到墙外阔叶树，侧院和北墙样点也只有约 0.5% 至 1.6%。两处共用新着色器的预期收益不足。

## 同一帧的原图与诊断图

右图仅在测试时将目标树叶的材质底色设黑，方便辨认影响范围。保留透明裁切、其余植物和原有光照。没有制作或发布替换版。

| 样点 | 原图 | 目标树叶设黑 |
|---|---|---|
|阿旃陀前行|![原图](img/canopy-ajanta-walk-original.jpg)|![范围诊断](img/canopy-ajanta-walk-black.jpg)|
|唐招提寺戒坛|![原图](img/canopy-toshodaiji-kaidan-original.jpg)|![范围诊断](img/canopy-toshodaiji-kaidan-black.jpg)|
|唐招提寺北墙|![原图](img/canopy-toshodaiji-north-original.jpg)|![范围诊断](img/canopy-toshodaiji-north-black.jpg)|

## 实测

本机无头 Chrome，960 × 540，hour=12，默认视角，入口后按 W 4.1 秒。唐招提寺另外四点均通过 walkable 检查，测试脚本只定位角色。同一渲染回调内统计 RGB 任一通道下降超过 2/255 的像素数，除以画布总像素。该比例估计材质的可见影响，极暗叶片可能漏计，不代表提高透射后能改善同样比例的画面。

| 样点 | x, z | 受影响像素 | 画面占比 | 两次绘制调用数相同 |
|---|---|---:|---:|---:|
| 阿旃陀 · 入口 | 85.23, 8.78 | 51040 | 9.846% | 37 |
| 阿旃陀 · 前行 | 75.37, 8.78 | 68217 | 13.159% | 37 |
| 唐招提寺 · 入口 | 0.91, 107.06 | 7 | 0.001% | 50 |
| 唐招提寺 · 前行 | 0.91, 96.9 | 0 | 0.000% | 50 |
| 唐招提寺 · 中庭 | 0, 40 | 27 | 0.005% | 44 |
| 唐招提寺 · 东侧 | 66, -4 | 2493 | 0.481% | 30 |
| 唐招提寺 · 戒坛 | -50, 12 | 5152 | 0.994% | 32 |
| 唐招提寺 · 北墙 | -30, -51 | 8159 | 1.574% | 23 |

八对画面的三角形数均前后一致，WebGL 错误码均为 0。[复测脚本](../../scripts/shots/canopy-area.cjs)需要 playwright-core，设 CHROME 为本机浏览器路径，运行 `node scripts/shots/canopy-area.cjs . /tmp/canopy`。起始位置和行走距离存在小幅随机变化。两景 29 项 Node 测试并行跑过 28 项，唐招提寺僧人耗时 0.57 ms 超过 0.5 ms 限值。停止截图后单跑 `node --test test/toshodaiji-monks.test.js` 通过 5/5，未改阈值。

## 实景与现有实现

- [Sahapedia 河谷影像](https://www.sahapedia.org/ajanta-the-hinayana-mahayana-transition)与[旅行实拍](https://www.travel-notes.org/ajanta.html)用于比较现代雨季林冠的明暗变化。[阿旃陀资料](../sutra/places/ajanta.md)记录了芒果枝雕刻，未能确定五世纪树种分布。现有芒果、榕树模型用叶簇外向法线、分层顶点色和逆光增亮。下部阴影还叠加了叶簇本身的暗色。继续试验时应先分开测这两种衰减。
- [唐招提寺庭院实拍](https://www.dinos.co.jp/garden/hide/vol100.html)和[秋季摄影](https://note.com/zenpaku/n/nc6d90c4887f0)仅作现代松树与秋叶受光对照。[寺院依据](../sutra/places/toshodaiji.md)没有确定奈良时代植物配置。场景的 [13 株阔叶树](../../public/scene3d/toshodaiji-yard.js)均在墙外。院内松树与草木共用叶材质，不宜为墙外秋叶统一提亮。
- [祇园精舍做法](../../public/scene3d/jeta-trees.js)将叶簇法线沿冠层分布，直接光考虑逆光透色。两景已有类似的外向法线，本轮避免重复加光。不改树位、镜头或季节来放大测试效果。

