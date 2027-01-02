# 静山寺画面改进与验证

[场景研究目录](../README.md) · [已有建模方法](2026-12-ai-3d.md) · [材质与落地](../sutra/finish.md) · [天界的光](../sutra/light.md) · [首轮实测](visual-trials.md)

## 方法从哪里来

[#787 调查](https://github.com/amzzoo/temple/issues/787#issuecomment-8250152395)提炼了参考板、轮廓白模、逐项验收和独立评图。项目还留有 [Codex 的石狮试验](https://github.com/amzzoo/temple/blob/e02ae04988797cc78b788370df0c88c58357de8c/docs/research/temple-art/README.md)。两项研究分别记录，不能把其他分支的试验当作线上已经使用的技术。

[竹林精舍记录](../sutra/places/bamboo.md)明确引用 #787 的工作步骤。[水面代码](../../public/scene3d/bamboo-ground.js)是场景专用 Three.js 和 GLSL 实现。未找到哪份 Skill 提供了这段代码的记录，也没有证据能区分 Claude 独立推导和参考了哪些外部教程。向维护者说明来源时，把可追溯的研究、实际代码和推断分开。

## 先看玩家会感受到的差别

1. 浏览多处实景，先找反复出现、占画面大、走近走远都能觉察的问题。按共有原因分组，每轮最多选三个。保持默认视角与可行走范围，不用换镜头改善评分。
2. 查四类参考。经律和史料查对象与年代，实物和遗址查比例、结构与材质，摄影查明暗与尺度，技术案例查实现和代价。每条参考写清采纳什么、排除什么。有冲突时标出版本，不能由照片推断经文没有说的内容。
3. 先用仓库已有做法。改形制先对照白模，改材质先在原场景同一帧切换新旧算法。光影测试至少含一个亮处、一个暗处。优先多处共用的小改动，有新证据才增加成本。
4. 按 [CLAUDE.md](../../CLAUDE.md#L7) 和 [CONTRIBUTING.md](../../CONTRIBUTING.md#L152)，常规画面由作者自行对照、测试并继续工作，不主动送审、不等评图。其他人事后提出的问题再核实。最多记三处明显差距。手机竖屏、运动中的闪烁、缺材质、加载耗时各自验证，静帧不能代替运行测试。
5. 明显提升再复用。把共用算法放进共享模块，场景保留自己的参数和经文限制。无明显改善就撤，记录试过什么及为何停止。已有方案有缺口时才搜索新技术，先做小范围对照。

## 优先找到这些现有实现

| 观察到的问题 | 可直接检查的实现 | 限制 |
|---|---|---|
| 墙脚、柱座和人物像悬空 | [ground-shadow](../../public/scene3d/ground-shadow.js)、[grounded](../../public/scene3d/grounded.js)、[footMap](../../public/scene3d/tushita-nature.js) | 先查地面高度、底座形状和现存遮蔽，不叠加两层暗圈 |
| 模型棱角、檐下无层次、金银像漆 | [finish](../../public/scene3d/finish.js) 的倒角、平滑法线、顶点遮蔽、粗糙度和反射 | 棱线、碑文和接缝不能抹平。近景细节看 [near-far](../../public/scene3d/near-far.js) |
| 人间地面重复、远处闪烁 | [ground-tiling](../../public/scene3d/ground-tiling.js)、[ground-mix](../../public/scene3d/ground-mix.js) | 照片颜色和法线共用采样偏移。别把土、苔和做旧套到宝地 |
| 水体平、岸线生硬 | [竹林地水](../../public/scene3d/bamboo-ground.js)和[池岸](../../public/scene3d/bamboo-scene.js) | 每池环境图、局部反射校正、双层波纹和视角相关反射。加载时补拍，动态人物不会实时入镜 |
| 林地像整齐排列的道具 | [竹林](../../public/scene3d/bamboo-kit.js)、[草顶](../../public/scene3d/thatch.js) | 先核对品种、地域和时代，再看疏密、透光、风与接地 |
| 画面亮而发白、宝物辨不出材质 | [天界光照依据](../sutra/light.md)、各地的 *-light.js | 分开处理发光、底色和倒影。保留上层更明亮的差异，不全局压暗 |

### 证据边界

- [《起世经》卷七 T01n0024 p0344b14](https://cbetaonline.dila.edu.tw/T01n0024_007) 的「諸天之身有形無影」约束天身投影。不能据此抹去宝地中明确记载的映像，或把访客当成天人。各天分别读[夜摩](../sutra/places/yama.md)、[兜率](../sutra/places/tushita.md)、[化乐](../sutra/places/nirmanarati.md)、[他化自在](../sutra/places/paranirmita.md)。
- 竹园施园有律文记述，池水清澄依据《大唐西域记》卷九对迦兰陀池的记述。双池布局、波纹参数和所见色调属于设计，不从行记倒推出佛世园内的池数。
- 补充技术参考见 [Filament 材质说明](https://google.github.io/filament/Materials.html) 的粗糙度与镜面遮蔽，以及 [Three.js 标准材质](https://threejs.org/docs/pages/MeshStandardMaterial.html) 的金属度与环境贴图。可先验证高光过曝、移动闪烁是否由粗糙度引起，再决定是否引入新贴图。这些是技术资料，不能作为建筑或佛典依据。
