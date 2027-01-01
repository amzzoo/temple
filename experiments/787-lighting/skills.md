# 静山寺可借鉴的高星 3D 技能库

2027-01-01 整理。星数为本次 GitHub API 查询快照，可能随缓存和时间变化。许可证为仓库 API 标记，第三方素材另行核实。只阅读，没有安装、调用或复制技能。选取代表项目，不是全站排名，未确认短视频原作者所用的仓库。

|仓库|Star|许可|适合的任务|
|---|---:|---|---|
|[arjun988/blender-skills](https://github.com/arjun988/blender-skills)|10456|MIT|95 个 Blender 专项。导演分派环境、角色、摄影、灯光和评图。最像“美术团队”的说法。|
|[EL4CTEO/blender-skills](https://github.com/EL4CTEO/blender-skills)|8571|MIT|28 个 Blender 专项。优先看拓扑、UV、法线和 AO 烘焙。|
|[CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills)|5896|MIT|Three.js 版本相关的灯光、阴影、材质与着色器。|
|[majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills)|4125|MIT|10 个浏览器游戏专项。可参考导演如何分工，复用走查清单。|
|[TiElixir/blender-anything](https://github.com/TiElixir/blender-anything)|2881|MIT|按手机拍摄和已知尺寸还原空间。实景寺院适用，不能用来证明历史复原。|
|[viettranx/3dviz-pro-max](https://github.com/viettranx/3dviz-pro-max)|1965|MIT|建筑可视化，楼梯净空、剖面、日照与遮挡。|
|[gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills)|19656|Apache-2.0|82 项，覆盖 12 种引擎。星数属于整个游戏开发库。|
|[wrong-nebula/sculta](https://github.com/wrong-nebula/sculta)|42823|MIT|Sculta 侧重程序化零件与 CAD，适合几何校验。|
|[ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender)|42797|GPL-3.0|MCP 连接工具。解决操作 Blender 的问题，不能单靠连接提高画质。|

## 先做两个小试验

1. **石狮的高低模对照**。按 [Blender Director](https://github.com/arjun988/blender-skills/blob/main/.claude/skills/blender-director/SKILL.md) 分开处理比例、雕刻和验收。先在正、侧、四分之三视图比较白模。爪、下颚、鬃毛大卷改变轮廓，保留几何。小卷和浅刻线再按 [Texture Baking](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-texture-baking/SKILL.md) 烘到法线与 AO。先固定低模三角划分，排除 UV 重叠。拿同一低模开关法线，在侧光、背光和手机画质下比，记录显存、文件大小和帧耗时。
2. **龙宫阴影对照**。沿用 [现有定点测量](README.md)，只改阴影区环境光，保留接触阴影。用 [Three.js Skills](https://github.com/CloudAI-X/threejs-skills) 检查项目实际版本，再看网页端结果。镜头移动时特别留意柱脚光晕、滑影和细缝闪动。

每次只取一个相关专项作参考，避免把几十份说明同时带进会话。以前提到的 [digitalkeed/blender-agent-skills](https://github.com/digitalkeed/blender-agent-skills) 本次只有 111 星，仍可借鉴它的独立评图案例。

