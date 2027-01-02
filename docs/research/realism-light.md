# 寺院实景感 · 两寺环境光试验与后续取舍

**结论**　整院共用一处环境光会把深檐照平。让木、铁单独响应环境反光，柱子的弧度更容易看清，但这次现场生成贴图耗时较长。两种都只保留实验，暂不接入正式场景。

## 照片和建筑依据

- [梁思成《记五台山佛光寺建筑》](https://m.thepaper.cn/baijiahao_13478440)记录了立面、柱础、屋顶举折等测绘内容。[东大殿侧面照片](https://commons.wikimedia.org/wiki/File:佛光寺东大殿右侧面.jpg)里近处木门有退色，门面受阳光直照，出檐下的斗栱仍有明暗层次。几何比例先用测绘核对，照片用于比对材料和遮挡关系。
- [唐招提寺金堂官方说明与照片](https://toshodaiji.jp/about_kondoh.html)记载正面七间、进深四间、前面一间敞开，殿内经连子窗受柔光。判断效果时同时看前廊圆柱和内侧格栅。场景按[约 810 年的设定](../sutra/places/toshodaiji.md)处理，不照搬今天的庭院设施和植被。
- 历史建筑以实测为尺度，天界用经文规定可见的材质和现象。粗糙度、光强、采样半径都是试验参数。研究过程没有把照片贴进模型。

## 本机 Chrome 同帧对照

基线 [f7cd8dd](https://github.com/amzzoo/temple/commit/f7cd8dd3f1df09904e192000aaac74b0a318578c)，960 × 540。把测试人物放在殿前，保留游戏相机。在一次绘制回调中固定光照、相机和人物，先画原版再画试验版。每行是一组，点击可看原图。两次独立加载之间的动态人物可能不同。

### A　从庭院捕获六面环境光，混入建筑的漫反射与镜面反射

| 场景 | 原版 | 试验 A |
| --- | --- | --- |
| 佛光寺 | ![东大殿原版](img/broad-foguang-before.jpg) | ![庭院光混合](img/broad-foguang-after.jpg) |
| 唐招提寺 | ![金堂原版](img/broad-toshodaiji-before.jpg) | ![庭院光混合](img/broad-toshodaiji-after.jpg) |

佛光寺檐下有更多冷色填充。唐招提寺柱后、梁下和外面砂地一同变亮，前廊向里看失去了深度。庭院、檐下、殿内需要不同的环境遮挡。这个试验同时调整了漫反射补光和木材粗糙度，结果不能归因于单个参数。

### B　保留漫反射，只让木作和低粗糙度构件反射庭院

| 场景 | 原版 | 试验 B |
| --- | --- | --- |
| 佛光寺 | ![东大殿原版](img/local-foguang-before.jpg) | ![木作局部反射](img/local-foguang-after.jpg) |
| 唐招提寺 | ![金堂原版](img/local-toshodaiji-before.jpg) | ![前廊局部反射](img/local-toshodaiji-after.jpg) |

沿用殿檐的遮挡因子压低深处的高光，木料粗糙度随表面变化。唐招提寺圆柱暗面有一条较宽的反光，殿内仍暗。佛光寺变化较小。这个效果值得试小型离线贴图，现阶段不值得每次进场现场生成。

| 单次测量 | 涉及材质数 | 探针准备耗时 | 原版 → 试验每帧绘制次数 |
| --- | ---: | ---: | ---: |
| 佛光寺 A | 14 | 2539 ms | 38 → 38 |
| 唐招提寺 A | 9 | 1750 ms | 39 → 39 |
| 佛光寺 B | 1 | 2552 ms | 38 → 38 |
| 唐招提寺 B | 2 | 2033 ms | 39 → 39 |

两轮均未读到 WebGL 错误。准备耗时包括捕获六面、着色器准备和预过滤调用的墙钟时间，未单独计 GPU 完成时间。常规帧绘制次数不包括这次捕获，不能由此推断帧率不变。反射探针位于本次观察点，其他位置没有验证。移动端、头显和动态更新成本未测。

## 优先级和适用范围

| 先解决的画面问题 | 可以落地的方法 | 取舍 |
| --- | --- | --- |
| 建筑一眼不像 | 对正立面、侧面、剖面，先校柱网、屋顶坡度、出檐和台基。自有多视角照片可用 [COLMAP](https://colmap.github.io/tutorial.html) 求相机和点云，拿实测长度定标。 | 单张照片很难约束背面。缺依据的地方保留空白。 |
| 廊下、室内和院落同样亮 | 静态建筑先烘焙间接光与接触遮蔽。动态人物用[球谐光照探针](https://threejs.org/docs/pages/LightProbe.html)插值，分开采样室内外。 | 直接日光、已有檐下遮挡和烘焙要避免重复计算。当前 WebGL 路径不能直接套用 [WebGPU 的 LightProbeGrid](https://threejs.org/docs/pages/LightProbeGrid.html)。 |
| 柱、瓦、金属像同一种漆 | [PBR](https://www.khronos.org/gltf/pbr/) 将底色、法线、粗糙度和金属度分开。用[预过滤环境贴图](https://threejs.org/docs/pages/PMREMGenerator.html)按粗糙度取样，保留掠射角反光。 | 仓库两寺已共用 [MeshStandardMaterial 扩展](../../public/scene3d/foguang-look.js)，试验 B 只增加局部光学响应。避免把漆木当金属。 |
| 水和宝地照不出真实人物 | 平面可用[镜像相机](https://threejs.org/docs/pages/Reflector.html)或翻转简化几何，先参考[化乐天](../../public/scene3d/nirmanarati-scene.js)。用菲涅耳项分配反射与透射，水下随光程吸收。 | [屏幕空间反射](https://threejs.org/docs/pages/SSRPass.html)取不到屏外物体。镜像渲染要限制分辨率、裁剪范围和反射对象。 |
| 琉璃和宝石像透明塑料 | [物理透射](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)分别设折射率、厚度、吸收色和粗糙度。近景试有厚度的实体，焦散只用于能聚光的透明介质。 | 经文里的材质名称未必有确定的现代光学参数。以多角度检查轮廓和背后物体的偏移。 |
| 走入空间仍像看平面图 | [WebXR](https://developer.mozilla.org/en-US/docs/Web/API/WebXR_Device_API/Fundamentals) 用米制尺度、头部六自由度跟踪及双眼独立视图。看近柱和远殿的运动视差、左右眼倒影是否一致。 | 目标 90 Hz 时每帧约 11.1 ms。用[注视区域渲染设置](https://threejs.org/docs/pages/WebXRManager.html)和分级细节控制开销。需要真机确认，不宣称本项目已支持。 |
| 远景山林缺少真实空间层次 | 有授权的多角度素材可试 [3D Gaussian Splatting](https://www-sop.inria.fr/reves/Basilic/2023/KKLD23/) 作为观测参考或有限范围背景。 | 可进入、要碰撞、要改变光照的区域优先有尺度的网格。照片里已有的光影会限制重新布光。 |

## 复现

在具备 playwright-core 的项目根目录，使用本机 Chrome。脚本只对当前页面临时改材质，随后恢复。无需修改游戏代码。

```sh
export CHROME="/path/to/Chrome"
node scripts/shots/court-light.cjs . /tmp/court-broad broad
node scripts/shots/court-light.cjs . /tmp/court-local local
```

[上一轮龙宫首屏修复及历次对照](https://github.com/amzzoo/temple/blob/2ad6346fce857f86d7bae96fa3257969a6125b54/docs/research/naga-first-light.md)
