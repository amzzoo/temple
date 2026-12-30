# Tripo 模型试验

用 Tripo 官方 MCP 生成的模型原件，只供挑选和试验，没有接进网站。进度和讨论见 Issue #669。

公开分发前要由维护者确认该次生成在付费套餐内；确认之前不放进公开的 temple-front。

## stone-lantern-trial-001（石灯，2026-12-30）

| 文件 | 内容 |
|---|---|
| `stone-lantern-trial-001.glb` | Tripo 导出的原件，没有修改 |
| `preview.webp` | Tripo 给的正面预览图 |

- 1,896 个三角面、1,632 个顶点、单网格单材质、一张 JPEG 颜色贴图。
- 需要 `EXT_meshopt_compression`、`KHR_mesh_quantization`；网站现有的载入代码读不了。
- 模型以中心为原点（y 从 −0.5 到 0.5），总高约 1，要按实际尺寸放大。
- Tripo 任务 `01a2c593-3679-7ec4-9e8e-5aa7b6f37bc3`，模型 `01a2c594-366b-7a04-bf5f-d656ca581df7`。

生成参数：`tripo_text_to_model`，`family=smart_mesh`，`model_version=Nexus-v2.0-20260801`，`quad=false`，`face_limit=2000`，`texture=true`，`texture_quality=standard`，`delight=true`。

提示词：

> A traditional Chinese Buddhist temple stone lantern, a single freestanding object. Lotus-petal carved round base, plain octagonal pillar, octagonal lamp chamber with four open windows, octagonal roof with gently upturned eaves, lotus-bud finial on top. Weathered light grey granite with subtle moss near the base. Simple clean stylized low-poly shapes, symmetrical, calm and solemn. No ground, no plants, no text.
