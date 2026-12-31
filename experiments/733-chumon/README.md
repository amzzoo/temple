# 唐招提寺中门 · 步行视角比较

建议优先试用 B 的瓦垄、柱础、门扇和五金，保留 A 的脊端轮廓与台阶两侧收边。B 的门环、铆钉及斗栱细部为视觉试作，尚无逐件史料核定。

| A · 原中门 | B · 独立样件 |
| --- | --- |
| ![正面](A-front.jpg) | ![正面](B-front.jpg) |
| ![转角](A-corner.jpg) | ![转角](B-corner.jpg) |
| ![檐下](A-under.jpg) | ![檐下](B-under.jpg) |
| ![门扇](A-door.jpg) | ![门扇](B-door.jpg) |

A 取自 [feat/toshodaiji 的 gate](https://github.com/amzzoo/temple/blob/feat/toshodaiji/public/scene3d/toshodaiji-wood.js)（文件对象 54fa945ca5b1ba1036a6238a2bc4d7087f8f3e27）。两版单独渲染，统一光照、地面和机位，保留各自配色。截图不含网站环境。单遍模型开销不计地面和阴影。

| 模型 | 三角面 | 绘制批次 |
| --- | ---: | ---: |
| A | 13,120 | 8 |
| B | 13,212 | 9 |
| [B 远景预览](far-corner.jpg) | 1,608 | 4 |

[model.js](model.js) 和 [kit.js](kit.js) 一起使用。传入 Three.js，调用 build(T) 或 buildFar(T)，返回组的 position.z 设为 50 即可对位。替换时调用组的 userData.dispose()。未接入主场景。

沿用五间三通道、台面高 0.6 米。两个精度各检查 27 条沿 Z 方向的射线，X 取三通道中心 0、±4.4475 米及各自左右 0.32 米，高度 0.73、1.6、2.35 米，从局部 Z -7 到 +7 米均无遮挡。台阶及游戏碰撞仍需接入后实走。
