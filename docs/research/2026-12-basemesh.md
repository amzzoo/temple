# 基模改造、纯程序建模和 three.js 新东西（#787）
什么时候读：做新人物、动物、树石、斗栱、雕花之前，或想升级 three.js 之前。2026-12-31 查（所有网址都是这天看的）。不重复 [`2026-12-ai-3d.md`](2026-12-ai-3d.md)（流程、评审、MCP、skill）和 [`../3d-methods.md`](../3d-methods.md)。没装、没下模型、没抄代码；网页内容只当资料。“摘要”＝只看到搜索摘要；“读到”＝网页抓取工具的概括或 `gh` 读原文。

## 结论（十行）
1. **多**：拿现成底子改是常见做法（共用拓扑、骨架、形变；例子见 §1）。没查到可信的行业占比数字。
2. **好**在：拓扑干净、骨架和动作能共用、一个脚本出很多人、授权清楚（选 CC0 时）。
3. **不好**在：大家长得像；衣服、发型、手持物仍要自己做；底子改顶点数，下游的权重和形变就得重做。
4. **适合**：人体、头、手、脚，同一类里的一群人（比丘、天人众、随从、听法众）。
5. **不适合**：建筑构件、斗栱（尺寸要照史料，直接写代码更准）；龙王、四天王这类主像（靠造型和服饰认人，不靠身体）。
6. 我们该用在**配角和人群**：沿用 `art/figures/base/` 的 MakeHuman 底子；访客小和尚和主要人物照旧用 Tripo。
7. 树、石、雕花、布幡走**纯程序**；动物先找 CC0 底子，没有合适的再生成。
8. 细节优先**烘到顶点色或小贴图**，不加面。
9. three.js 先**不升级**：r188 改了环境光和半球光的高光，现有场景的灯要全部重看。
10. 下面的好处和代价都是判断，**没有实测过**。

## 1. 基模改造：别人怎么用
- **游戏、影视**：Blue Sky 用一套统一网格连起各道角色工序（SIGGRAPH 2021 摘要页，没写缺点）https://history.siggraph.org/?p=76943 。
- **平台模板**：Roblox 要求改模板只移动顶点、不增删，才能保住绑定和表情（摘要）https://create.roblox.com/docs/art/characters/creating/modeling-best-practices 。
- **个人和独立开发者**：论坛上说复用自己的底子是生产常态（摘要，旧帖）https://polycount.com/discussion/133261/using-a-basemesh-for-multiple-characters 。
- **踩过的坑**：有人用 MakeHuman 做模板，眼睑、口腔内面被挤到表面，自动展 UV 切碎脸、烘焙出白点（摘要，单个项目）https://github.com/WangChengYeh/Avatar/pull/40 。
- **AI 流程**：生成的网格面乱，要重拓扑才能绑定（见 3d-methods 路 1、5）。用 AI **改**现成网格的研究有（如 ViSculpt，摘要 https://arxiv.org/pdf/2608.24169 ），没看到可直接用的实测。
- **中文**：搜了两次“基模 改模 复用”，只出引擎和平台文档和专利，没找到国内团队的实做总结。

## 2. 可用底子
| 名称 | 授权原文或说明（怎么看到的） | 面数、格式 | 适合什么 |
|---|---|---|---|
| MakeHuman 数据 / MPFB | 素材 CC0，导出物不主张权利（读到）https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md ；程序 AGPL / GPLv3 | 身体约 13,380 顶点（摘要 https://3dxdev.com/tools/mpfb/ ）；obj + 形变。MPFB 2.0.19 要 Blender ≥4.2（读清单） | 成年男女、头手脚、年龄胖瘦。**已在用** |
| Blender Human Base Meshes | CC0（摘要；官网拒绝抓取）https://www.blender.org/download/demo-files/ | 17 件，.blend，有多级细分和 UV（读到 https://80.lv/articles/human-base-meshes-a-new-free-asset-pack-by-blender/ ）；每件面数没查到 | 雕刻用的头、手、脚、全身；没带骨架动作 |
| Quaternius | 每包各标 CC0 或 QAL（QAL 不许直接转卖）（读到）https://quaternius.com/faq.html ，逐包核对 | 见下三行 | 卡通低模，画风要先比 |
| ├ Universal Base Characters | CC0（读到）https://quaternius.com/packs/universalbasecharacters.html | 11.5k 三角；FBX/OBJ/Blend/glTF | 远处人群、动作试验 |
| ├ Universal Animation Library | CC0（读到）https://quaternius.com/packs/universalanimationlibrary.html | 120+ 动作；FBX/GLB/Blend | 走、坐等通用动作来源（礼拜合掌有没有没核对） |
| └ Animated Animals / Nature MegaKit | CC0（读到）https://quaternius.com/packs/ultimateanimatedanimals.html 、 https://quaternius.com/packs/stylizednaturemegakit.html | 12 种动物（页面没列名，有没有象、狮没查到）；树石草 116 件 | 动物骨架动作；远景树石 |
| Kenney | CC0（官网拒绝抓取，摘要 https://kenney.nl/support ；itch 页读到 https://kenney.itch.io/kenney-game-assets-3 ） | 很低模 | 画风偏玩具，只当远景或占位 |
| Poly Haven | CC0（读到）https://polyhaven.com/license （网站其他内容另有版权） | 贴图、天空、模型（扫描件面数高） | 岩石、树皮、布、石材贴图 |
| ambientCG | CC0 1.0（读到）https://docs.ambientcg.com/license/ | PBR 贴图为主 | 石、木、瓦、织物贴图 |
| Smithsonian 3D | 标 CC0 的条目可任意用（摘要）https://3d.si.edu/cc0 | 扫描件，要大减面 | 象牙、骨骼、器物参考；没查到可直接用的活象、狮 |
| OpenGameArt 低模象 | 条目标 CC0（摘要；原页拒绝抓取）https://opengameart.org/node/92420 | .blend，带骨架和动画；面数没看到 | 象的起点，用前人工核对授权页 |

**别用或小心**：
- SMPL / SMPL-X：只许非商用研究 https://smpl.is.tue.mpg.de/license.html （摘要）。
- Mixamo：可用于游戏，但不许单独分发原始档（摘要，社区帖 https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775 ）。我们有公开仓库，动作档放进去有风险，不用。
- MetaHuman：Epic 自家条款，不是 CC0 https://www.metahuman.com/license （摘要）；太重。
- Sketchfab：逐个看授权；Fab 不支持 CC0，旧 CC0 能否一直下载没查到最新说法（摘要）。
- CMU 动捕：摘要称可用进商品、不可转卖数据；官网连不上，没读到原文。
- 中式建筑构件、天衣璎珞的 CC0 底子：**没查到**。

## 3. 一个底子变出很多不同的
| 做法 | 怎么做 | 工具 | 全自动？ |
|---|---|---|---|
| 参数和形变目标 | 年龄、胖瘦、高矮、五官按数值混合；拓扑不变 | 我们的 `person.py`（分支 feat/scene-monks，Python） | 能。像不像、丑不丑要人看 |
| 换头换手 | 同一拓扑时直接换顶点；不同拓扑时在颈、腕切口焊接，用冠、镯、领口遮缝 | Blender bmesh 脚本 | 同拓扑能；不同拓扑要逐个调 |
| 重拓扑 / 减面 | 静物用减面；要动的关节处保环线 | Blender Decimate、QuadriFlow（内置，未装别的）；meshoptimizer（MIT） | 静物能；会动的脸和手要检查 |
| 高模烘低模 | 细分雕出衣纹、花纹，烘法线和遮蔽到低模；或直接写顶点色 | Blender 4.5 Cycles bake（后台可跑） | 能；接缝和笼距要调 |
| 共用骨架和动作 | 所有人同一套骨名；动作写一份 | 我们 33 根骨头；外来动作用 `SkeletonUtils.retargetClip` 按骨名对应（读到 https://threejs.org/docs/pages/module-SkeletonUtils.html ） | 自家骨架能；外来动作常要逐骨调偏移 |
| 衣服跟身体换 | 衣上每点记住贴身体哪个面（MakeHuman 衣物档就是这个思路），身体变了按它移；或重跑布料模拟 | 自写或 Blender Surface Deform | 胖瘦小改能；姿势或比例大改要重模拟 |

现状（比丘 README）：换脸、胖瘦只重打身体和三套衣，布不用重算。新身份（天人、天王）缺的是**衣冠**，不是身体。
群众省绘制次数：同一几何实例化，用缩放、肤色、衣色、起始动作时间做差别；远处用现有的 `monk-impostors.js` 一类做法。

## 4. 纯程序建模
| 做法 | 用在 | 出处和备注 |
|---|---|---|
| 剖面放样 / 旋转成形 | 柱、础、塔刹、瓶、莲座、屋脊 | three 自带 `LatheGeometry`、`ExtrudeGeometry`；我们 `foguang-kit.js` 已用 |
| 形状文法（按规则一层层分） | 一排殿、廊、城墙立面 | Müller 等 2006 CGA shape https://doi.org/10.1145/1141911.1141931 （摘要）。我们自己写函数即可 |
| 斗栱参数化 | 铺作：以“材、分”为单位，层数和出跳作参数 | ISPRS 2019 按《营造法式》的算法 https://isprs-archives.copernicus.org/articles/XLII-2-W15/1209/2019/isprs-archives-XLII-2-W15-1209-2019.pdf （摘要）；另一篇从《营造算例》出发 https://re.public.polimi.it/handle/11311/1269283 （摘要）。没查到成熟的开源生成器 |
| 树：骨架 + 渐细管 + 叶片层 | 近景和远景树、LOD | ez-tree（MIT，可导 GLB，读到）https://github.com/dgreenheck/ez-tree ；three r185 起有 `TreeGenerator`（只出枝干，依赖 `three/webgpu`，我们的 WebGL 版不能直接引）https://github.com/mrdoob/three.js/blob/r185/examples/jsm/generators/TreeGenerator.js |
| SDF 削切 + 步进立方体 / 噪声位移 | 岩石、山脚石 | 论坛例子：球随机削 14–22 刀，多级细节（摘要）https://discourse.threejs.org/t/100k-procedural-rocks-brutally-optimized/89578 ；步进立方体会磨掉锐边 |
| 布尔运算 | 门窗洞、镂空 | Manifold（Apache-2.0）https://github.com/elalish/manifold 、three-bvh-csg（MIT）https://github.com/gkjohnson/three-bvh-csg 。只在构建时用 |
| 整套自然生成 | 树石地形参考 | Infinigen（BSD-3）https://github.com/princeton-vl/infinigen ：为离线照片级渲染做的，只借思路 |
| 浮雕和雕花 | 莲瓣、卷草、须弥座 | 写高度函数或小网格 → 烘法线 / 遮蔽 → 贴在平板上；重复段做成一条“装饰条贴图”共用（trim sheet，摘要 https://polycount.com/discussions/tagged/trim-sheet ） |
| 实例化加变化 | 瓦、栏杆、莲花、人群 | `InstancedMesh`（我们已大量用）；每个实例变缩放、转角、颜色 |
| 几何节点 | 撒石、撒草 | 能后台跑、应用后导出。好处不大：我们的尺寸在 `shared/*.js`，用代码更好测 |

## 5. three.js r185 前后（发行说明读到）
现在用 0.185.1；最新 r188（2026-12-21）。说明：https://github.com/mrdoob/three.js/releases ，迁移指南：https://github.com/mrdoob/three.js/wiki/Migration-Guide 。
| 东西 | 版本 | 核显、手机（WebGL2） | 要不要 |
|---|---|---|---|
| 接触阴影示例 `webgl_shadow_contact` | 早就有 | 能用，多几次渲染；静物只算一次 | 可试（已有 `contact.js`） |
| `LightProbeGrid`（r186 起叫 `…WebGL`） | r184 起有示例 | WebGL 能用；烘焙花时间，手机实测没查到 | 室内大殿可试一处 |
| `BatchedMesh`（同材质多形状一次画） | 早就有 | 能用；没有 `WEBGL_multi_draw` 时退回逐个画（读 r185 打包代码） | 斗栱、石头多种形状时试 |
| `SunLight`（级联阴影） | r186 | 阴影多画一遍，核显代价大 | 不要 |
| LOD 抖动过渡 | r188 | 便宜 | 等升级时用 |
| r186 删 `PCFSoftShadowMap`；r188 删旧 AO 后处理、`LightProbe` 失效、半球光和环境光**多了高光** | r186–r188 | — | 升级前全场景对比截图 |
| 网格压缩 meshopt / KTX2 | 早就支持 | 能用；要带解码器 | 我们自有 `.bin` 量化格式；只在引入 GLB 时用。一个样例里 UASTC 反而变大（摘要 https://github.com/klich3/threejs-gltf-with-compressions-sample ） |
| WebGPU / TSL / 新烘焙示例 / 高斯泼溅 | r186–r188 | iOS 26、多数新安卓有；部分安卓和 Firefox 安卓没有（摘要 https://github.com/gpuweb/gpuweb/wiki/Implementation-Status ）。论坛多次报多网格场景比 WebGL 慢（摘要 https://discourse.threejs.org/t/why-webgpurenderer-performance-significantly-lower-than-webglrenderer/77629 ） | 不换 |

## 6. AI 接 Blender：哪一步有用（论文实测，不是我们测的）
- **渲染回看、多轮改**：VIGA 报比一次写成高 35%（BlenderGym），是几项指标相对提升的平均，没有单步消融（读到，2026-04 版）https://arxiv.org/html/2601.11109 。
- **多给几个候选再挑**：同文里取 4 选 1 明显高于只出 1 个；BlenderGym 称算力少时多生成、算力多时多让它评（读到，2025-04）https://arxiv.org/html/2504.01786v1 。
- **改旧件要查没改的部分**：BlenderWorks（2026-12-27）里 30% 的修改弄坏了别的部件；尺寸对、形体坏也常见；最强模型全对的题只有 49.3%（读到）https://arxiv.org/html/2612.43824 。
- 上一轮查过的并排 + 轮廓叠图（84%→94%）见 2026-12-ai-3d 第三节。

## 7. 我们要做的件
| 件 | 建议做法 |
|---|---|
| 僧人 | 照现在：MakeHuman 底子 + 自做衣和骨架；访客小和尚仍用 Tripo |
| 天人 | 主要的用 Tripo（现行规则）；天众用同一底子变脸变身，衣冠璎珞做 3–4 套混搭，浅浮动作 |
| 龙王 | 身体可用底子，冠、蛇首光背、尾用程序做；要近看的主像用 Tripo |
| 四天王 | 主像看甲胄和持物：Tripo 或现有 `art/figures/kings/` 脚本；不靠基模。随从可用底子 |
| 树 | 程序（现有 `tree-*.js`）；缺新树种时参考 ez-tree 的参数 |
| 岩石 | 程序做 3–5 个原型，实例化加缩放转向，顶点色加细节贴图（Poly Haven / ambientCG） |
| 斗栱 | 纯代码，以材分为单位；沿用 `foguang-kit.js` 的拼法，尺寸进 `shared/` |
| 雕花 | 程序高度图或小高模 → 烘到平面 / 低模；装饰条贴图共用 |
| 布幡 | 细分长条 + 顶点着色器摆动；纹样用画布贴图。不做实时布料模拟 |
| 动物 | 远处：CC0 低模（Quaternius、OpenGameArt）先比画风；近处的象、狮：Tripo 或自己按剖面放样 |

## 8. 最值得马上试的四件
1. **天众用僧人底子出 5 个人**。好处：几乎白得身体和动作。代价：要做天衣、冠、璎珞各几套；可能像一家人。验证：Node 量面数（近 ≤1 万、远 ≤2 千是起步值）；正面脸部并排，让没看过代码的评审数能分出几个人。
2. **一段须弥座或栏板的雕花烘到平板**。好处：细节多、面数不涨。代价：一张贴图的下载；侧看露平。验证：同机位近看和斜看前后盲比；量下载字节（一处压缩后 ≤1.5 MB）。
3. **改模型前后自动比对**：每个部件记面数、包围盒，改完列出变了哪些，只许变点名的那几件。好处：抓“修一处坏别处”。代价：写一个小脚本，部件要有名字。验证：故意挪一根柱子，看报不报。
4. **岩石生成器一个**：削切或噪声出 4 个原型。好处：一次写好处处可用。代价：步进立方体偏圆，要留削面。验证：同一处换上前后截图盲比；量面数和绘制次数。

## 9. 没查到、没做
- 基模在行业里用多少的数字；国内团队实做总结；CC0 的中式构件、天衣、活象活狮。
- blender.org、kenney.nl、cgchannel、opengameart 拒绝抓取，相关授权只有摘要或别处原文：**下载用之前人工打开授权页核对**。
- 没下载任何底子，面数、拓扑、画风是否相配都没有自己看过；three 各功能没在核显和手机上测过。
