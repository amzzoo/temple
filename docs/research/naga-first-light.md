# 龙宫入口首屏 · 恢复平台、灯柱和宝阶

| 更新前 | 更新后 |
| --- | --- |
| ![旧版首屏，人物站在灰蓝色平面上](img/naga-before.jpg) | ![新首屏，石板、金线、四根灯柱和入海宝阶同时可见](img/naga-after.jpg) |

看人物脚下的地坪、海边四根灯柱和两侧栏杆。先前只有海、天和人物正常显示，平台上的整组构件要等日影算好后才出现。现在首屏就能看清宝阶入口，日影随后按原节奏淡入。沿用[龙宫原场景](../../public/scene3d/naga-scene.js)的造型、位置、相机和光线。

## 如何复现

同帧对照来自本机 Chrome，960 × 540，默认位置，正午，日影进度为零。先在基线 `f7cd8dd` 实测原版，再在修复版同一帧切回旧版的空绑定并恢复新绑定，得到上图。两次均只有空绑定触发 WebGL 错误 1282。截图截取首个场景绘制结果，在入场淡化之前，和用户设备上可见的持续时间无关。

[共用日影模块](../../public/scene3d/grounded.js)把阴影交给后台分段绘制。即使着色器在日影进度为零时跳过采样，Chrome 仍会检查 `sampler2DShadow` 的贴图类型。空绑定在本次实测中导致整批绘制被拒。现在先绑定可比较的 1 × 1 深度贴图，正式贴图就绪后切换并释放临时贴图。加载中退出同样释放。没有新增绘制步骤，仅在启动阶段多一张临时贴图。本次仅龙宫使用这项日影功能。

## 验证结果

| 本机 Chrome | 从首次场景绘制到日影完全显示 | 临时 → 正式贴图宽度 | WebGL 错误与相关警告 |
| --- | ---: | ---: | ---: |
| [横屏 960 × 540，日影完成](img/naga-lit.jpg) | 49 次绘制 | 1 → 2048 | 0 |
| [模拟触屏 390 × 844，首屏](img/naga-phone.jpg) | 42 次绘制 | 1 → 2048 | 0 |

19 项测试通过，包括 12 项场景测试、5 项地图测试和 2 项日影资源测试。绘制次数来自各一次正常加载，仅用于说明观察范围。竖屏使用桌面 Chrome 模拟。未测真机和帧率变化。

在仓库根目录运行。需要安装 playwright-core，CHROME 指向本机 Chrome 可执行文件。脚本限制页面只访问本机。`probe` 刻意重现旧错误，普通和竖屏模式检查真实加载过程。

```sh
node --test test/sun-shade.test.js test/naga.test.js test/naga-scene.test.js
export CHROME="/path/to/Chrome"
node scripts/shots/naga-first.cjs . /tmp/naga-pair probe
node scripts/shots/naga-first.cjs . /tmp/naga-wide
node scripts/shots/naga-first.cjs . /tmp/naga-phone low
```

[此前各场景更新与截图](https://github.com/amzzoo/temple/blob/a504a5352875cb0f6c04c65cb819ab1954a50617/docs/research/hero-transition.md)
