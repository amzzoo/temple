# 网上资料：Astra 6.3 和 Claude 做 3D 的比较、效果图、技巧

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
- 「Astra 6.3 官方发布说明」：我没读到 OpenAI 的。Overchat 写发布日是 2026-12-11，是二手信息。

## 6. 给我们项目的初步建议（来自上面的证据，样本很小，需要自己小测验证）

- 几何和比例要求高的东西（宫殿结构、阶道）：证据偏向 Astra，但多数是旧型号对 Opus 5.5 / Fable 5.1。
- 整体观感、镜头、动画、美术方向：证据偏向 Claude 新型号（A1、A4、A3）。
- 不要只信排名。建议拿我们自己的一个小场景（例如一段阶道加一座亭）让两边各做一次，用同一个提示词和同一个机位截图对比。
- 无论谁做，都要：脚本在 Blender 4.5 上跑、每个道具 3 张检查图、导出前查包围盒和面数、在手机上量 `renderer.info.render.calls`。
