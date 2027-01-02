# 婆罗浮屠 · 入口两侧的棕榈

| 原版 | 同位置新树冠 |
|---|---|
| ![原版](img/palm-before.jpg) | ![候选](img/palm-after.jpg) |

[当地资料](../sutra/places/borobudur.md)记载浮雕中出现棕榈。现有场景选用椰子树，东侧具体树位、树高和叶形均为设计，不能据此断定造塔时入口的植被。[佛罗里达大学的椰子树资料](https://hort.ifas.ufl.edu/trees/COCNUCB.pdf)仅用于理解自然形态。

旧版每个分段随机取下垂系数，最上层的叶尖也低于树冠中心。借鉴[泰国森林的小棕榈](../../public/scene3d/thaiforest-trees.js)按叶序改变倾角的思路，[新模型](../../public/scene3d/borobudur-land.js)让叶轴的切线角沿长度连续变化，按弧线放置顶点并计算法线。内层向上，外层弯垂，复用原来的羽叶图集、树干和实例。不改变地点、碰撞或视角。

作者本机 Chrome 自测。相同树位的每株叶片几何仍为一般画质 90 面、低画质 40 面。横屏入口与前行约 4.35 米后各 47 次绘制、128080 面，切换前后一致。390×844 触摸视口也能行走，但入口两侧树冠在画外，不能用这张图评判叶形。场景测试 9 项通过，含高低画质的多角度面数、绘制次数上限与释放检查。

在完整候选仓库运行。BASE 指向原版 f7cd8dd 的本地副本根目录，CHROME 指向本机 Chrome，playwright-core 可由 NODE_PATH 提供。只在临时测试页交换树冠几何。

```sh
node --test test/borobudur-scene.test.js
node scripts/shots/palm-pair.cjs . /tmp/palm-wide "$BASE"
node scripts/shots/palm-pair.cjs . /tmp/palm-phone "$BASE" phone
```
