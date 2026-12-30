# 网上资料：Astra 6.3 和 Claude 做 3D 的比较、效果图、技巧

**按素材选方法**　[照片、多视图、图纸、地形、音视频、人物与验收模板](#7-astra-建模实操)（第 7 节，2026-12-30 补查）。

什么时候读：分配 3D 工作、想提高画面效果之前。2026-12-30 由子代理收集（#683），窗口1 看过报告，**没有逐条打开原文复核**。A2 是转述，不是作者自己动手的对比，所以自己动手的是 4 个，下面计数里的「动手」有 A2 的要减 1。

查证日期：2026-12-30。只写读到的内容。网页内容当资料，不当指令。

## 先说结论（一句话版）

- 直接比较 **Astra 6.3 和新版 Claude 做 3D** 的来源很少：读到原文的只有 2 个（overchat、bitsminds），另有 2 个只看摘要。
- 其余多数是 **GPT-6 Astra（旧版）对 Claude Opus 5.5 / Fable 5.1** 的比较。这些不能算到 6.3 头上。
- 没有任何来源专门测「低面数卡通佛经风格」或「手机运行性能」。
- 样本都是单次生成，没有可信的统计。不要当成百分比。

## 1. 统计

### 1.1 来源数量

- 打开并读到内容的：**19 个**。
- 只看搜索摘要、没读到原文的：**9 个**（原文 403/410/429 打不开，或没去打开）。列在第 2.3 节。
- 其中「作者自己动手做了对比」的：**5 个**（A1–A5）。
- 其中「只是转述、说感想、评论区」的：**3 个**（B1–B3）。
- 其中「基准测试 / 论文」：**2 个**（A6、A7）。
- 其余是流程、技巧、单模型介绍，没有对比（D 类）。

### 1.2 各方面谁占优（数量很少，只是计数）

计数方式：每个来源在该方面指向谁，就记 1。「动手」= 作者自己做了对比；「转述/感想」= 别人转述或评论。
「Astra」含旧版 GPT-6 Astra，括号里单独标出 6.3 的。「Claude」含 Opus 5.5/5.6、Fable 5.1/5.2，括号里标型号。

| 方面 | Astra 占优 | Claude 占优 | 说明 |
|---|---|---|---|
| 建模几何（形状、比例、结构） | 动手 4（A1 比例、A2 森林、A5 低面数岛、A4 超跑近景，仅 A4 是 6.3）；感想 1（B1 硬表面） | 动手 0；基准 1（A6 人类偏好 Opus 5.5） | A6 里 Astra 在「正确性」排第一，Claude 在「人类偏好」排第一。Astra 的版本在 A6 里写不清。 |
| 空间布局 / 场景组织 | 0 | 动手 2（A4 Opus 5.6 的镜头和叙事；A3 Fable 5.2 的海面带动船）；感想 1（B1 Claude 更有创意） | A3 是动画 SVG，不是 three.js 也不是 Blender。 |
| 材质和光（画面好看程度） | 动手 2（A2 更写实有阴影；A3 Astra 6.3 画面最抢眼但海不是 3D） | 动手 2（A1 Opus 更精致；A4 Opus 5.6 美术方向更强）；基准 1（A6） | 基本平手。A2 里 Fable 5.1 偏卡通明亮，Astra 偏写实。 |
| 动画 | 动手 1（A1 的维修站动画更好，含举升） | 动手 2（A1 的组装动画更惊艳；A4） | 平手。 |
| 人物 | 0 | 0 | 没查到。 |
| 着色器 | 0 | 动手 1（A4：Astra 6.3 的细胞场景首次有 shader 报错，需再修） | 只有 1 个，不能下结论。 |
| 性能（生成速度/成本） | 动手 1（A4：Astra 速度更快，每任务成本更低） | 动手 1（A1：Opus 5.5 比 Astra 便宜约 $4.6） | 这里的「性能」是生成速度和花费。**网页运行性能（手机帧率、面数）：0 个来源比较。** |
| 照参考图还原 | 0 | 0 | 没有对比。只有 Astra 的流程文章（D 类）。 |
| 改错能力 | 感想 1（B1 摘要里另一篇说 Astra 修 bug 更强，只看摘要）；动手 1（A2：Astra 用视口截图自检，转述） | 论文 1（A7：Opus 4.7 的脚本可执行率最高 0.910，但是旧型号） | 样本小，A7 是旧型号。 |

### 1.3 谁更合适（只从以上很少的证据看）

- **Claude 新型号**：美术方向、镜头、整体观感、动画更常被选中。来源：A4（6 个对比里 4 个选 Opus 5.6）、A1。
- **Astra**：几何比例、硬表面、低面数 three.js 场景较常被选中。来源：A1、A2、A5、A4（超跑）。
- 但 A5 和 A2 比的是 **Fable 5.1**，A1 比的是 **Opus 5.5**，不是最新的 Claude。对 Fable 5.2 / Opus 5.6 只有 A3、A4 两个来源。

## 2. 来源清单

型号写法：「型号不明」表示原文没写清。「旧」表示不是 Astra 6.3 / 最新 Claude，不要算到新型号头上。

### 2.1 作者自己动手做了对比（A 类）

**A1. Better Stack：Claude Opus 5.5 vs GPT-6 Sol（Ferrari F1 车，Blender）**
- 链接：https://betterstack.com/community/guides/ai/opus-55-vs-gpt6-blender/
- 日期：更新于 2026-09-29。
- 型号：Claude Opus 5.5（Claude Code v2.1.288）、GPT-6 Sol（Codex）、GPT-6 Astra、Claude Fable 5.1。都用 xhigh。**不是 Astra 6.3。**
- 结论：Opus 5.5 与 GPT-6 Astra 并列第一。Opus 画面更精致、组装动画更惊艳；Astra 比例更准、维修站动画更好。Fable 5.1 居中且最贵（$42.44）；Sol 最便宜（$4.50）但画面最差。Opus 5.5 $27.86，Astra $32.47。
- 效果图：有 4 张图（见第 3 节），没有视频。
- 备注：作者说这是单次比较，不是正式基准。

**A2. metaratings 转述：GPT-6 Astra vs Claude Fable 5.1（Blender 森林小径）**
- 链接：https://cybersport.metaratings.ru/news/gpt-6-astra-prevzoshla-claude-fable-5-1-v-teste-blender/
- 日期：2026-09-08。
- 型号：GPT-6 Astra、Claude Fable 5.1。**不是 6.3，不是 Fable 5.2。**
- 结论：Astra 明显胜。Fable 5.1 的场景风格化、颜色明亮、植物简单；Astra 更写实、植被更密、有阴影。做测试的开发者猜 Anthropic 的 Blender 训练数据较少。文中说 Astra 会看 Blender 视口图来自检。
- 效果图：我读到的内容里没有链接。是转述（作者是 Satyam Kumar，原帖我没看到）。

**A3. BitsMinds：Fable 5.2 vs Astra 6.3 vs Opus 5.5（暴风雨中的船，动画 SVG）**
- 链接：https://www.bitsminds.com/news/claude-fable-5-2-vs-gpt-6-3-astra-vs-opus-5-5-storm-2026
- 日期：2026-12-16。
- 型号：Claude Fable 5.2（Claude Code，max）、GPT-6.3 Astra（Codex，max）、Claude Opus 5.5（max）。**型号最新。**
- 任务：一份 1200×675、无脚本的循环动画 SVG。每个模型一次、限时一小时。**不是 three.js，也不是 Blender。**
- 结论：Fable 5.2 得 8 分，Astra 6.3 得 7 分，Opus 5.5 得 6 分（分数只是三者相对）。Astra 的画面最抢眼，但海是平的层带、船不随水动。Fable 5.2 是唯一有真 3D 海面带动船的。
- 效果图：有 3 个 SVG（见第 3 节）。

**A4. Overchat：Claude Opus 5.6 vs GPT-6.3 Astra（5 个测试，其中 2 个 three.js）**
- 链接：https://overchat.ai/ai-hub/claude-opus-5-6-vs-gpt-6-3-astra
- 日期：2026-12-22。
- 型号：Claude Opus 5.6（Claude Code）、GPT-6.3 Astra（Overchat 聊天里）。**型号最新。**
- 结论：5 个测试里 4 个选 Opus（细胞、超跑〔险胜〕、夜车网站、博物馆），1 个选 Astra（建筑封面〔险胜〕）。Opus 的美术方向、动画、镜头、互动更强，但超跑近景几何不如 Astra。Astra 更快，但细胞场景有 shader 报错，要再修 182 秒。
- 效果图：没有。只有完整提示词。
- **可能是推广**：站方卖这两个模型的访问。每项只生成一次，时间是约数。Astra 没有在 Codex 里跑，条件不完全相同。

**A5. Better Stack：Kimi K3 vs Claude Fable 5.1 vs GPT-6 Astra（5 项，其中有低面数浮空岛）**
- 链接：https://betterstack.com/community/guides/ai/kimi-claude-astra-design/
- 日期：更新于 2026-09-14。
- 型号：Kimi K3、Claude Fable 5.1、GPT-6 Astra。**旧，非 6.3。**
- 任务（3D）：three.js 低面数浮空岛，加昼夜循环。
- 结论：Astra 赢 3D；Fable 5.1 居中；Kimi 最差。Fable 在 2D 平台游戏最强。
- 效果图：文中的图是网页设计和 2D，没有 3D 岛的链接。**这个任务和我们项目最像。**

**A6. 3JSBench（three.js 论坛帖，作者自己做的基准）**
- 链接：https://discourse.threejs.org/t/3jsbench-a-benchmark-for-llm-generated-three-js-objects/95137
- 日期：2026-10-09。
- 型号：只写了「Opus 5.5」和「Astra」，**Astra 版本不明**。没有完整名单。
- 结论：人类偏好榜 Opus 5.5 最高；正确性榜 Astra 最高。没有分数。常见错误：闪烁、面消失、物体互相穿插。
- 榜单在图里，我没读到。基准站 https://3jsbench.com 我读到的内容只有标题。
- 备注：作者是 AI 游戏平台，利益相关。

**A7. 论文 3DCodeBench / 3DCodeArena（VLM 用代码做程序化建模，Blender）**
- 链接：https://arxiv.org/html/2606.01057v1
- 日期：2026-05-31。
- 型号：12 个，含 Claude Haiku 4.5 / Sonnet 4.6 / Opus 4.7，GPT-5.4 / 5.5，Gemini 3.x。**全是旧型号。**
- 结论：GPT-5.5 的人类偏好 Elo 第一（1163）；Opus 4.7 第 7（1006），但脚本可执行率最高（0.910）。主要失败是 **Blender 5.0 API 变更**；能跑的脚本常出现**悬空、断开的几何**。多轮报错反馈能把可执行率从 0.702 提到 0.974。
- 我只读了前 10 万字符，后面没读。

### 2.2 转述 / 感想（B 类）和没有对比的资料（D 类）

**B1. Hacker News 评论串（Astra 与 Claude 做游戏）**
- 链接：https://news.ycombinator.com/item?id=50996373
- 日期：只写「8 天前」，具体日期不明。
- 型号：Astra（有人提到 6.3）、Opus、Fable，型号不明。
- 观点（评论，不是测试）：term333 说 Astra 做浏览器 three.js 游戏不错，但 Unreal 项目不行；Claude 更有创意，更接近可发布。pigpop 说 Astra「很会做硬表面建模」，Blender 配合好。mrugge 说「工具链比模型更重要」。
- 效果图：没有。

**B2. 凤凰网转爱范儿：GPT-6 + Hyper3D Rodin（Codex）**
- 链接：https://tech.ifeng.com/c/8wKL2vkXhBi
- 日期：2026-09-11。型号：GPT-6（非 Astra 6.3），**没和 Claude 比较**。
- 结论：GPT-6 直接用基础几何体适合低复杂度场景；复杂、细节多的物体要交给 3D 生成模型。
- 效果图：有 GIF（见第 3 节）。

**B3. Blockchain.news 转述 X 帖：Fable 5 vs Opus 4.8（three.js 等距城市交通）**
- 链接：https://blockchain.news/ainews/claude-fable-5-outcodes-opus-4-8-in-three-js-test
- 日期：2026-06-10。型号：Claude Fable 5 vs Opus 4.8，**旧，Claude 内部比较**。
- 结论：Fable 5 的红绿灯逻辑更好；Opus 4.8 的建筑渲染和昼夜过渡更好。转述自 X 帖 https://x.com/godofprompt/status/2064769244760518698 （我没打开 X）。没有效果图。

**D1. Emergent 转 keepplain：Codex vs Claude（three.js 章鱼逃出玻璃罐）**
- 链接：https://emergent.sh/news/codex-vs-claude-build-octopus-jar-escape-code
- 日期：2026-11-21。型号：**型号不明**。
- 结论：没有判胜负。Codex 约 180–220 行单文件，直接 requestAnimationFrame；Claude 约 280–340 行，分类加状态机。都能跑。没有具体演示链接。

**D2. OpenAI 开发者博客：用 Astra 做建筑可视化（Blender → UE5）**
- 链接：https://developers.openai.com/blog/architectural-visualization-with-astra
- 日期：未写。型号：Astra，**版本不明**，**官方文章**。没有对比。
- 内容：bpy 脚本后台跑、先出预览图再调光、一次只改一件事。效果视频见第 3 节。

**D3. 我是产品经理：Codex + Blender 搭可探索 3D 世界**
- 链接：https://www.woshipm.com/ai/6492854.html
- 日期：2026-11-12。型号：Codex（型号不明）；文中另一个案例归于「Claude Fable 5.2」。没有对比。
- 内容：把参考图拆成 18 个道具；每个道具渲染正面、侧面、斜后方 3 张检查图；三角面从约 46.3 万减到 22.5 万；GLB 共约 30.2MB。摆放用真实包围盒，不用原点。效果是文中的图和 GIF，我没有拿到直链。

**D4. MindStudio：GPT-6 Astra 3D 演示合集**
- 链接：https://www.mindstudio.ai/blog/gpt6-astra-3d-generation-demos
- 日期：2026-09-05。型号：GPT-6 Astra。没有对比。
- **有推广成分**，演示多为「据称」，没链接到原演示。提到「AI 设计味」：风格平、偏绿、轻微穿模。

**D5. MindStudio：Claude + Blender MCP 实际表现**
- 链接：https://www.mindstudio.ai/blog/claude-blender-mcp-real-world-performance
- 日期：2026-05-06。型号：Claude **型号不明**。**较旧。**
- 内容：擅长场景搭建、灯光、相机、基础材质、批量脚本；不擅长有机建模、干净拓扑、Geometry Nodes、绑定、精确空间摆放、「看起来对不对」。没有写截图循环。

**D6. dev.to：AI 编排的 3D 资产流水线（Blender MCP，截图自检）**
- 链接：https://dev.to/aleksandr_kossarev_e23623/ai-orchestrated-3d-asset-pipeline-from-jpeg-to-game-ready-glb-without-touching-blender-1akf
- 日期：2026-05-27。型号：代理**型号不明**，视觉用本地 Qwen3VL-4B 等。非 Claude 非 Astra。
- 内容：见技巧。无图。

**D7. Vagon：用 Astra 做参考图到 3D 场景（Blender 5.2 LTS）**
- 链接：https://vagon.io/blog/reference-image-to-3d-scene-with-gpt-6-astra-blender
- 日期：2026-12-28（页面另写「Updated Sep 9」，自相矛盾）。型号：GPT-6 Astra（Codex）。没有对比。**推广云电脑。**
- 内容：先灰盒再加细节、每步存检查点、无材质视图检查。

**D8. three.js 论坛：手机性能最佳实践**
- 链接：https://discourse.threejs.org/t/what-are-your-best-practices-for-keeping-three-js-scenes-performant-on-mobile-devices/95775
- 日期：2026-10-23 至 11-07。跟 AI 无关，是人的经验。

**D9. Utsubo：100 条 three.js 性能技巧**
- 链接：https://www.utsubo.com/blog/threejs-best-practices-100-tips
- 日期：2026-09-11 更新（three.js r186）。跟 AI 无关。

### 2.3 只看摘要，没读到原文

| 来源 | 链接 | 摘要说的 | 备注 |
|---|---|---|---|
| gamegpu | https://en.gamegpu.com/news/igry/gpt-6-3-astra-oboshla-claude-opus-5-6-po-skorosti-generatsii-stsen-v-three-js-pochti-v-shest-raz | Astra 6.3 生成 three.js 场景比 Opus 5.6 快近 6 倍；质量上评论分歧，Opus 配色和比例更均衡 | 403。转述某开发者的测试 |
| The New Stack | https://thenewstack.io/gpt-6-3-astra-vs-claude-fable-5-2/ | Fable 5.2 风格分更高但成本约 10 倍；Astra 修 bug 更强 | 403。不是 3D 专项 |
| Nerdbot（Vertex Lab/V2Fun） | https://nerdbot.com/2026/11/18/vertex-lab-compares-astra-and-fable-in-complex-3d-scene-modeling-with-v2fun/ | 同一张办公室参考图在 three.js 还原：Fable 的 GLB 更小、更好改但细节不均；Astra 风格更统一 | 403。**厂商赞助**。型号只写 Astra/Fable，版本不明。**唯一一个照参考图还原的对比** |
| Stork | https://www.stork.ai/blog/opus-55s-shocking-3d-power | Opus 5.5 在 Claude Code 中胜 GPT-6 Sol | 429。与 A1 同一测试。Sol 不是 Astra |
| UXPlanet | https://uxplanet.org/3d-modeling-with-claude-code-a-practical-blender-workflow-97e6e0b536b0 | 用 BRIEF.md（尺寸、材质、风格、参考图）加分阶段；视为操作 Blender 的代理 | 403。会员文章 |
| Tripo 博客 | https://www.tripo3d.ai/blog/gpt-6-3-astra-3d-models | Astra 6.3 靠写 Blender Python 或接工具，没有原生网格生成 | 403。**厂商博客，推广** |
| BlenderMCP 的 Astra 指南 | https://blendermcp.org/guides/astra-blender | Astra + Blender 流程测试 | 410 打不开 |
| arXiv 规划-执行-评审 | https://arxiv.org/html/2601.05016v1 | Critic 看场景状态和截图，反馈给 Planner | 2026-01，只看摘要 |
| StraySpark | https://www.strayspark.studio/blog/verification-beats-vision-ai-3d-asset-checks | 截图只是快速自检，不能当最终证据 | 403 |

## 3. 效果图 / 视频链接

下面每个我都用 curl 确认过能打开（返回 200）。我没看过图的内容，只确认了链接可用。

### Claude 与 Astra 对比的图
- **A1 四宫格分屏：四个模型的最终组装动画**（Better Stack，作者按同一提示词做的 Ferrari F1，见 A1）：https://imagedelivery.net/xZXo0QFi-1_4Zimer-T0XQ/a0963716-9402-4def-3493-3d3cb2133f00/orig
- A1 成本与输出 token 条形图：https://imagedelivery.net/xZXo0QFi-1_4Zimer-T0XQ/d1d924c5-0e34-4a6f-7e50-7e3d74431c00/orig
- **A3 暴风雨 SVG（BitsMinds，同一份简报，三个模型各一次，max effort）**
  - Fable 5.2：https://www.bitsminds.com/buildoff-2026-12/storm_fable52.svg
  - Astra 6.3：https://www.bitsminds.com/buildoff-2026-12/storm_astra63.svg
  - Opus 5.5：https://www.bitsminds.com/buildoff-2026-12/storm_opus55.svg
- A5 Claude 的网页设计图（不是 3D，仅供参考）：https://imagedelivery.net/xZXo0QFi-1_4Zimer-T0XQ/6d6dba2d-e327-47c0-2315-9c167e2d9600/orig 。A5 的 Claude 2D 平台游戏：https://imagedelivery.net/xZXo0QFi-1_4Zimer-T0XQ/1c8b3f8f-ce35-4107-f018-826a485bb000/orig

### 只有 Astra 的图（没有 Claude 对照）
- **OpenAI 官方（Astra，版本不明；提示：简报 + 先出预览、先画平面图、一次只改一件事；Blender bpy 脚本 + 后台渲染）**
  - 镜头漫游 30 秒：https://cdn.openai.com/devhub/blog/architectural-visualization/atelier-house-tour-30s-1080p-ddb8f2c81368.webm
  - 池边和房间 35 秒：https://cdn.openai.com/devhub/blog/architectural-visualization/atelier-house-tour-35s-90c53b51857c.webm
  - UE5 互动漫游：https://cdn.openai.com/devhub/blog/architectural-visualization/atelier-ue5-interactive-house-1a1b5c9b5e81.webm
  - Blender 分镜：https://cdn.openai.com/devhub/blog/architectural-visualization/solace-atelier-blender-storyboard-large-358d6e4c1f0c.webp
- **爱范儿（GPT-6 + Hyper3D Rodin，经 Codex；提示写清需求、生成方式、交互、统一风格）**
  - 纯 GPT-6 几何体对照版：https://x0.ifengimg.com/res/2026/B74293D6131BFBAF1D8A8943BCB46509C0EDA648_size85_w1080_h536.png
  - 最终人体拆解页：https://x0.ifengimg.com/res/2026/786629D7F8DC0DB594BDFC2A7E2E28A150D56DD1_size6703_w1080_h589.gif
  - 橘猫子弹时间：https://x0.ifengimg.com/res/2026/E38E4A1B9974D53F592CDD3EC582A40EAC323CA4_size8319_w1080_h693.gif

注意：这些图没有一个是「低面数卡通、手机可跑」风格的。没找到佛经、山、阶道、宫殿这类题材的 AI 效果图。

## 4. 技巧

每条都标了来源。「读到」= 我打开了原文；「只看摘要」= 没打开原文。

### 4.1 建模

1. **先灰盒，后细节。** 先用基本体定轮廓、比例、相机，批准后再加细节、材质、光，每步存检查点。来源：Vagon https://vagon.io/blog/reference-image-to-3d-scene-with-gpt-6-astra-blender （读到，推广页）。
2. **道具分开建。** 每个道具单独一个脚本和文件，出错好定位；可动部件（箱盖）单独建并设转轴。来源：https://www.woshipm.com/ai/6492854.html （读到）。
3. **每个模型出 3 张检查图。** 正面、侧面、斜后方；检查悬空、穿模、破面、结构连接、原点。来源：同上（读到）。
4. **这个问题是 AI 的通病：几何悬空、断开。** 论文说能跑的脚本常有浮空、断开的几何，所以检查步骤要明写。来源：https://arxiv.org/html/2606.01057v1 （读到）。
5. **Blender 版本别太新。** 失败里主要是 Blender 5.0 API 变更；MindStudio 说 Claude 训练数据偏旧版 API。我们用 4.5，对 AI 反而稳。把版本号写进提示词。来源：arXiv（读到）；https://www.mindstudio.ai/blog/claude-blender-mcp-real-world-performance （读到）。
6. **复杂有机物不要硬用几何体拼。** 用 AI 做低复杂度几何体场景；复杂人物再考虑 3D 生成工具。来源：https://tech.ifeng.com/c/8wKL2vkXhBi （读到）；MindStudio（读到：有机建模、拓扑是 Claude 弱项）。
7. **人物：没有查到好办法。** 绑骨可以用「每步操作后截图检查」，见 6.3 的 dev.to 做法，但那是别的模型，别的任务。
8. **不依赖实时连接。** 连接断了就用后台脚本：`blender --background --python`。来源：woshipm（读到）；OpenAI 博客（读到）。

### 4.2 光和材质

1. **灯光越简单越好。** OpenAI 的流程：删掉隐藏的补光、整体调暖、让光源对应画面里看得见的灯具。来源：https://developers.openai.com/blog/architectural-visualization-with-astra （读到）。
2. **预设几套光。** woshipm 做了 4 套（白天、金色时刻、蓝调、夜晚加营火）。来源：woshipm（读到）。
3. **静态光烘进贴图。** 在 Blender（Cycles）烘光照贴图和 AO，放到第二套 UV，three.js 里设 `material.lightMap` / `material.aoMap`，`texture.channel = 1`，再用 KTX2 压缩。来源：https://www.utsubo.com/blog/threejs-best-practices-100-tips （读到）。
4. **glTF 的 AO 放在红色通道**，可与粗糙度、金属度共用一张图。来源：Blender 手册 https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html （只看摘要）。
5. **卡通着色：** `MeshToonMaterial` 的渐变贴图，3 档是经典赛璐珞，5 档以上更柔。渐变图的颜色空间要查，有人反映颜色偏白偏暗。来源：three.js 论坛 https://discourse.threejs.org/t/weird-toon-shading-with-textures/68694 （只看摘要）。**没读到 Claude/Astra 做卡通着色的具体做法。**
6. **Blender 材质和 three.js 不一样。** 导出后看起来不同，要在 three.js 里调。来源：https://www.soft8soft.com/wiki/index.php/Making_3D_web_apps_with_Blender_and_Three.js （只看摘要）。

### 4.3 构图和镜头

1. **相机高度和镜头：** OpenAI 的室内镜头：离地约 1.65 米、24–26 毫米镜头、关景深。来源：OpenAI 博客（读到）。（室内例子，我们是山景，需自己调。）
2. **同一机位反复比较。** 每次改完用同一相机渲染，才能看出改好了没。来源：OpenAI 博客（读到）；DEV 帖（读到）。
3. **每次截图前由脚本设相机角度并强制重绘**，不要靠视口当前状态。来源：dev.to（读到）。
4. **先看「无材质」视图。** 把布局、几何和材质分开检查。来源：OpenAI 博客、Vagon（读到）。
5. **摆放用真实包围盒，不用原点。** 否则箱子悬空。来源：woshipm（读到）。
6. 关于「雾和大气层次」：**没读到专门资料。** 摘要里只有 `THREE.Fog` / `FogExp2` 写法，和「手机上雾可能偏贵」的一个生成示例，不是实测。

### 4.4 工作流程

1. **让 AI 看自己的渲染或视口截图再改。** 做法：一次一个操作 → 截图 → 视觉检查 → 通过继续，失败撤销换办法；同一办法连续失败 3 次必须换策略；验证问题用选择题或固定格式，不要问精确数量。来源：dev.to（读到）。
2. **一次只改一件事。** 光、植被或某个物体，各一轮。来源：OpenAI 博客（读到）。
3. **截图不是唯一验收。** 代码可能报成功，画面有问题；同时画面也不能代替尺寸、变换、法线、UV 检查。来源：dev.to（读到）；StraySpark、blendermcp 摘要（只看摘要）。
4. **写验收规则。** 例如面数上限、包围盒尺寸、是否悬空，不要只写「好看」。来源：WaveSpeed https://wavespeed.ai/blog/ai-workflows/gpt-6-astra-ai-3d-assets-blender/ （只看摘要）。
5. **先让 AI 分析参考图，列清单，再动手。** 提示词范例：「分析这张参考图，整理其中需要制作的 3D 道具。先不要搭建完整地形。」来源：woshipm（读到）。
6. **写 BRIEF.md**（尺寸、材质、风格、限制、参考图），并分阶段。来源：UXPlanet（只看摘要）。
7. **记录错误经验库。** 症状、原因、修法、适用模型类型，下次先让 AI 读。dev.to 称第一个模型约 2 小时，后来约 10 分钟（作者自己的数字，只有一个例子）。来源：dev.to（读到）。
8. **报错回灌。** 把报错贴回去，可执行率从 0.702 升到 0.974（论文，旧型号）。来源：arXiv（读到）。
9. **Blender MCP 或脚本：** Blender MCP 能检查场景、截图、执行 Python；`execute_blender_code` 会直接跑任意 Python，批准要谨慎。来源：https://github.com/ahujasid/blender-mcp （只看摘要）。MindStudio 说 Claude 的 Blender MCP 最适合批处理、灯光相机搭建。
10. **开 xhigh/max 思考。** Better Stack 用 xhigh，说低档位会出赶工结果。来源：A1（读到）。
11. **先让模型查参考资料。** 两个模型都先搜网页和图，再写代码。来源：A1（读到）。
12. **不要指望一次成功。** 评论说 AI 做 3D 常需多轮修正；A4 中 Opus 称五项都首次可用，Astra 一项需修。

### 4.5 性能（手机）

1. **纹理比面数更吃资源。** 用 KTX2；Draco 压缩 GLB（只压几何，不压纹理）。来源：three.js 论坛手机帖、Utsubo（读到）。
2. **像素比：`Math.min(devicePixelRatio, 2)`**（帖里原文写成了 `Math.max`，被后人指出是错的）。来源：论坛手机帖（读到）。
3. **关抗锯齿和后期处理，或只留必要的。** 来源：同上。
4. **实时阴影最多 1 个。** 静态光烘焙。Utsubo 建议手机阴影图 512–1024，动态光 3 个以内。来源：论坛手机帖、Utsubo（读到）。
5. **绘制调用：** Utsubo 引 Don McCurdy：手机约 100 次以内、顶点 10 万以内。论坛里 manthrax 给的数字更宽松（调用 1000 以内、三角面约 200 万以内）。**两边数字差 10 倍以上，要在我们自己的手机上测。** 用 `renderer.info.render.calls` 查看。
6. **实例化：** 重复物体（树、石头、台阶）用 `InstancedMesh`，例子是 1000 棵树 1 次调用；不同几何同材质可用 `BatchedMesh`。来源：Utsubo（读到）。
7. **LOD：** three.js 内置 `LOD`，按距离换低模；Utsubo 没给性能数字。来源：Utsubo（读到）。
8. **贴图尺寸：** 除主角资产外 2048 以内。2048×2048 的 200KB PNG 含 mipmap 约占 21 MiB 显存。来源：Utsubo（读到）。
9. **导出：** 不连续 UV 和硬边会让 glTF 顶点数比 Blender 里多。来源：Blender glTF 手册（只看摘要）。
10. **woshipm 的实例：** 三角面从约 46.3 万减到约 22.5 万，GLB 共约 30.2MB——这个数对手机偏大，别当目标。

## 5. 没有查到的

- **Astra 6.3 与 Fable 5.2 / Opus 5.6 在 Blender 建模上的同题对比**：没找到。最新型号的对比只有 A3（SVG）和 A4（three.js，推广性质）。
- **低面数 / 卡通 / 风格化场景**的 AI 对比：只有 A5（低面数浮空岛，旧型号）一个。
- **佛经、山、阶道、宫殿、人物**相关：没有。
- **人物建模、绑骨、动画的 Claude 与 Astra 对比**：没有。
- **着色器、渐变贴图卡通着色、雾与大气层次**用 AI 做的具体做法：没有。
- **照参考图还原**的 Claude 与 Astra 对比：只有赞助的 Nerdbot 一篇（只看摘要）。
- **手机运行性能**哪个模型生成的场景更轻：没有。
- **Reddit（r/ClaudeAI、r/OpenAI、r/codex、r/threejs、r/blender）**：搜索没返回任何 Reddit 串。B 站、知乎、V2EX、YouTube、X 原帖也没有直接读到内容（视频只出现在搜索结果里，没看）。
- 中文资料只找到 3 篇可用文章（woshipm、ifeng、cybersport 转述），没有中文的 Claude 对 Astra 的专门测评。
- **Blender 4.5 专门的 AI 经验**：没有。
- 初查未找到官方发布说明。第 7 节补查已找到 [OpenAI 的 6.3 原文](https://openai.com/index/introducing-gpt-6-3-astra/)。

## 6. 给我们项目的初步建议（来自上面的证据，样本很小，需要自己小测验证）

- 几何和比例要求高的东西（宫殿结构、阶道）：证据偏向 Astra，但多数是旧型号对 Opus 5.5 / Fable 5.1。
- 整体观感、镜头、动画、美术方向：证据偏向 Claude 新型号（A1、A4、A3）。
- 不要只信排名。建议拿我们自己的一个小场景（例如一段阶道加一座亭）让两边各做一次，用同一个提示词和同一个机位截图对比。
- 无论谁做，都要：脚本在 Blender 4.5 上跑、每个道具 3 张检查图、导出前查包围盒和面数、在手机上量 `renderer.info.render.calls`。

## 7. Astra 建模实操

2026-12-30 补查，关联 [#725](https://github.com/amzzoo/temple/issues/725)。以下分别注明官方演示、作者自述和本项目建议。文中的操作步骤是为静山寺整理的试做方案，没有在本项目逐项跑过。作者展示的成片不能证明背面、碰撞、动画或手机帧率合格。

**先决定要还原什么。** 做一座能走进去的殿，先找平面和剖面。要把门楼做得像，再找同一年代的正侧照片。要让人看出僧人在扫地，再用动作视频校准手、扫帚和地面接触的时刻。只有声音时，保留节奏和事件，尺寸仍须另找依据。

| 手上有什么 | 第一轮让 Astra 交什么 | 用什么独立检查 |
|---|---|---|
| 一张有透视的照片 | 相机、简模、遮挡清单 | 换到侧面和行人视高，找扁片和悬空 |
| 同一对象的几张图 | 对齐的轮廓、标志点、冲突表 | 留一张斜后视图，建完再看 |
| 平面、立面、剖面、大样 | 统一单位的轴网、标高表、一个开间 | 把模型切回剖面，核对檐高和净空 |
| 历史图、等高线、水系 | 分期底图、山脊和谷线、步道纵断面 | 湖面等高，路与台阶连续，远景对得上 |
| 连续绕拍 | 清晰关键帧、相机轨迹或稀疏点云 | 保留已知长度校尺，检查漂移 |
| 动作视频和同期声 | 事件时间表、关键姿态和接触点 | 慢放看脚滑、工具穿地、声画错位 |
| 现有模型或脚本 | 固定机位基线图和局部修改清单 | 同光同镜头换版本，保留可回退源文件 |

### 7.1 一张图怎么用，多张图给几张

[Vagon 的单图教程](https://vagon.io/blog/reference-image-to-3d-scene-with-gpt-6-astra-blender)（商业教程，GPT‑6 Astra）把照片放到 Blender 相机背景中，先估透视再做体块。[OpenAI 的教堂案例](https://developers.openai.com/showcase/notre-damn)（6.2）先构造可以行走的重复柱拱，再分别拿照片修窗、石构、铺地和比例。两者都适合借鉴流程，不能据此推断 6.3 的尺寸精度。

**项目试法**

1. 留原图和裁切信息。圈出地平线、柱脚、门楣、屋脊和两组平行线。选一个尺寸有出处的构件定尺度。没有实测值就先按相对比例做。
2. 先匹配相机，锁定镜头后叠加半透明轮廓。近处对齐而远处偏差递增，先查焦距、机位和裁切。只有一扇门偏，才单改那扇门。遮住的后墙单列为推定。
3. 预算有限，先找正面、侧面、背面，再留一张斜视图做验收。屋顶藏在檐口后就补高机位，斗拱层次不清就补檐下仰视。张数按缺失信息加，没有通用的最佳张数。
4. 人物用同一姿态、同一装束，注明人物自己的左右。对齐脚底、眼线、肩、腰、膝，头冠另算。若多张是生成的设定图，先核对衣襟方向、手指数、持物手和法器数量。相互矛盾的地方回查图像出处，不能当作独立史料。

[八方向头发案例](https://www.reddit.com/r/claude/comments/1ysmk3e/seems_opus_56_max_not_so_good_as_astar_63_high_in/)（用户自述）用八张环视参考逐处对照发束。可借给衣褶、飘带和盔冠，先抓大块走向，再修轮廓拐点。八张是这个案例的输入量。

### 7.2 图纸到能穿行的建筑

[建筑项目的 6.3 实测](https://developer.cloud.tencent.com.cn/article/2815710)（作者自述）用了分层平面、立面、剖面和墙身大样，展示了对照和中间产物，未给出独立测量误差。[Architecture Studio](https://developers.openai.com/showcase/architecture-studio)（官方，GPT‑6）演示同一房间的二维、三维同步。[官方住宅教程](https://developers.openai.com/blog/architectural-visualization-with-astra)展示先审平面动线，再用 bpy 重建并隐藏屋顶看内部的做法。注意 [6.3 发布说明](https://openai.com/index/introducing-gpt-6-3-astra/)中的工程制图例子方向是三维转二维，不能拿来证明逆向建模准确。

**项目试法**

- 先列图号、年代、版本、单位、比例、北向、原点和地坪零点。给 CAD 同时附一张带图例与尺寸的可读导出图。打不开原格式时写明只读了哪张图。扫描件先用横纵两条已知尺寸校验变形。
- 平面定柱网、墙厚、门洞和院落。立面定开间节奏，剖面定台基、梁底、屋脊和出檐，大样定斗拱和栏杆截面。区分柱中心距和实际净宽。冲突逐项列两边的图号、读数和影响，先留参数，不取平均。
- 先造一个开间、一个转角、一段台阶。剖切模型和原图叠合，再按轴网实例化。屋面、柱、门扇、碰撞体各自可开关。门洞和可走边界从同一份尺寸生成，避免画面开门但角色过不去。
- 验收路线从山门外沿中轴入殿，再沿侧廊原路折返。看柱后、门槛、檐下、台阶顶和转角。飞行再看屋顶背面、拼缝和远景切换。

### 7.3 山湖和成片寺院

[数字生命卡兹克的圆明园流程转载](https://www.waytoagi.com/kb/columns/gpt-6-3-astra-2)（6.3，作者自述）把史料与推定分开，建筑、植物、人物、灯光和摄影机分开管理，按区域加载。[山湖复原实测](https://www.yuzhimin.com/articles/wechat-astra63-gis)用 1919 年等高线复原喷发前的山体，再对照旧照和现代地貌，冰雪岩石另作模拟。两篇均为个案。

**项目试法** 先分年代，地形图标出等高距和水位，选山口、河湾、塔址等稳定点对齐。把山脊、谷线、湖岸和寺基作为地形约束，沿步道抽取高度剖面，检查突然断崖、台阶埋地和水面爬坡。地形细分后重查寺基四角。山路转弯处留一张人眼高度的照片，验收下一座殿第一次露出屋脊的位置。多个寺院拼接的路线标「设计」，不要写成历史地理关系。

天界先照 [尺度](sutra/scale.md) 和 [光影](sutra/light.md) 核对依据。把原文尺度、换算假设、网页压缩后的尺寸分别列出。远看城群、中看门楼、近看人物，各放同一人物作参照。若必须压缩通行距离，另记压缩了哪一段，不能用镜头广角代替尺度检查。

### 7.4 视频的两种用途

**静物绕拍。** [COLMAP 官方教程](https://colmap.github.io/tutorial)讲的是摄影测量。让相机有位置变化，画面重叠，每个目标至少在三张照片里可见。原地转手机只有旋转，缺少三角测量需要的基线。避开模糊、强反光、无纹理和走动人群。视频按相机位移和清晰度抽帧，顺序匹配后先看相机轨迹与稀疏点云，确认没有断段、重影再做稠密重建。用现场已知距离恢复比例，另留一段距离验算。Astra 可整理帧、驱动工具、查异常；点云仍需清理、重拓扑和独立碰撞体。不要把多张 AI 补图混入实拍求解。

**动作和运镜。** [6.3 官方网球例子](https://openai.com/index/introducing-gpt-6-3-astra/)把单机位画面、击球声和球员动作组合起来推断球路。静山寺可借用事件定位。先看全片找切镜，再只对接触前后加密抽帧。固定地面、门柱等参照，把相机移动与人物移动分开。扫地时标脚掌支撑、手握点、扫帚触地和抬起；以接触点约束动画，再补袖摆。接触被遮住或声音可能后配时标「待核」。影视剪辑不能当连续绕拍。

**音频的边界。** [6.3 模型页](https://developers.openai.com/api/docs/models/gpt-6.3-astra)列出文本、图片和音频输入，Responses API 可用视频理解工具检查录像。具体客户端能否读文件要单独确认。声音可帮助确定撞击时刻、动作节奏和环境变化。没找到仅凭普通单声道录音就可靠还原寺院平面、人物面貌或精确距离的证据。[OpenAI 的空间音频案例](https://developers.openai.com/blog/how-to-make-your-3d-worlds-sound-better)把独立声源挂到运动部件。项目可把钟声定位在钟体，脚步绑定落脚事件，在门内外听方向与衰减，避免把整段环境声焊在镜头上。

[#725 附件](https://github.com/amzzoo/temple/issues/725) 本次直接读取返回 HTTP 404，未取得视频帧或音轨。尚不能确认作者、模型版本和制作流程。若取得原片，按下表逐镜头记录，版本和工具另需作者说明、工程文件或操作录屏佐证。

| 时间范围 | 可见的固定参照与遮挡 | 同期声事件 | 可推断的动作或镜头 | 另需的证据 |
|---|---|---|---|---|
| 示例，非附件观察 | 门柱遮挡扫帚尖 | 摩擦声起 | 可能开始着地 | 侧面机位、是否后配音 |

### 7.5 人物先做可复用的身体，再做脸和服饰

[6.3 人物作者的流程和回复](https://www.reddit.com/r/aigamedev/comments/1yk94pr/astra_63_is_pretty_good_on_modelling_characters/)描述用多视图生成中性基础网格，迭代关节布线和变形，再让多个角色共用骨架。作者使用后台 Blender，没有提供统一的动画压力测试。以下是项目建议。

1. **脸**。选允许使用的同一人物正面、侧面和四分之三侧面。先在无贴图、固定侧光下看颅顶、眉弓、眼窝、颧骨、鼻尖、唇缘、下巴和耳根。正面校眼距和宽度，侧面校前突，斜视查眼睑和面颊过渡。脸像贴纸时先看侧面剪影，避免把照片上的鼻影画死在底色上。
2. **形变**。肩、肘、膝和嘴角沿弯折方向留连续环线。先试合掌、跪坐、俯身劳作三姿，分别看手穿袖、膝穿袍、下巴穿领。大幅改变身材后复查权重。静态守护像不用为了共用动作而生加骨架。
3. **有限面数**。优先剪影、眼睑、手与法器之间的负空间。脸颊圆滑，保留盔甲折边，小倒角接高光。布纹和錾刻优先试法线与粗糙度变化。金属、宝石、布料在同一光源下旋转检查，避免仅靠换色。天界洁净材质可有织纹和反射差异，不能无依据添加污迹。
4. **回到网站**。按导出后的三角形、顶点、材质批次、贴图尺寸和实际下载字节评估开销。UV 接缝和硬边会拆顶点，参见 [Blender glTF 手册](https://docs.blender.org/manual/en/4.1/addons/import_export/scene_gltf2.html)（本次读到搜索摘录）。模型在 Blender 好看，还要核对网站转换脚本是否保留所用贴图、切线、骨骼和透明度。只传底色时，先做实际材质预览。
5. **公平比较**。沿用 [#698 三版同镜头对照](https://github.com/amzzoo/temple/issues/698#issuecomment-8215218003) 的思路。先统一高度、脚底、朝向、光照和相机，再比无贴图轮廓、材质近景、实际游览距离。补背面和逆光，记录首载和转身卡顿。GLB 格式通过校验只说明文件合规。

### 7.6 可直接交给 Astra 的三段任务

每段只给相关材料。先保存原件、来源和使用范围。每轮保存脚本、参数、相机、缩略对照图和失败原因。下一轮只传差异和局部裁图，最终再回全景核验。几何检查可用 Blender 后台脚本批量出图，局部雕刻再进交互窗口。

**读资料**

> 为这座殿建立证据表。每行写来源、图号或时间码、年代、视角、可见尺寸、遮挡、冲突、推定。把平面定位、侧面高度、表面纹样分开。列出仅靠当前资料无法确定的三个关键量。先不建模。

**建一段可编辑样件**

> 用 Blender Python 只做一个开间、转角和门前台阶。把柱距、台基高、门净宽和出檐做成参数。标明单位、原点和轴向。输出俯视、剖面、锁定参考相机的半透明叠图、行人视高反向图。保留原场景。只修偏差最大的一个部位，再以原镜头重拍。

**独立验收**

> 用没参与建模的照片验收。相机固定后报告柱脚、檐角、屋脊投影与参考点的像素偏差，并除以图宽便于比较。没有标尺时不要报厘米。走过门槛、绕柱、上阶、回头，再从高处检查屋顶。逐项写观察结果、证据、未知项。把模型错误、相机错误和缺资料分开。没有实跑的设备写未测。

建议第一次对照只做同一个山门。A 用正面照片，B 再加侧面和带尺寸的剖面。两版用相同面数预算、机位、照明和迭代次数，保留同一张斜后照片盲验。记录偏差、穿行失败点、每轮耗时和下载量。若差异只在贴图，下一轮先查光照与材质；若屋檐深度仍错，补剖面和机位信息。这个试验尚未执行。
