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

## vaisravana-001（北方毗沙门，2026-12-30，#678）

| 文件 | 内容 |
|---|---|
| `vaisravana-001.glb` | Tripo 导出，贴图 1K，457,788 字节 |
| `views.png` | 正面、侧面、背面、另一侧，由 `render_views.py` 从 OBJ 导出档画的 |
| `preview.webp` | Tripo 给的预览图 |

- 2,080 个三角面、1,658 个顶点、单网格单材质、一张 1024 JPEG（433,091 字节）。没有骨骼。
- 需要 `EXT_meshopt_compression`、`KHR_mesh_quantization`。
- Tripo 任务 `01a2c5b8-e400-79fa-b5fc-1707a0624d62`，模型 `01a2c5ba-5583-707f-b995-49da3f4fd8e3`。考据：`docs/sutra/figures/four-kings.md`（PR #682）。

生成参数同石灯，只有 `face_limit=1900` 不同。提示词：

> Vaisravana, Buddhist Guardian King of the North, in the style of a 9th-10th century Dunhuang silk painting. One single full-body adult man with realistic adult proportions, about seven and a half heads tall, broad-shouldered, upright and dignified. Standing calmly, facing forward, weight on both feet, feet slightly apart, arms clearly separated from the body. His LEFT hand grips a tall trident-headed lance held vertically, its butt resting on the ground beside his left foot. His RIGHT arm is bent at the elbow, open palm up at chest height, carrying a small golden multi-tiered Buddhist stupa. Stern, noble, non-grotesque face with large eyes, heavy eyebrows, a thin moustache, natural skin colour. Tall red and gold panelled crown with a jewel in front and short white ribbons. Gilded scale armour reaching almost to the knees, breastplate with red and blue borders, golden forearm guards, broad belt with an animal-mask buckle, green scarf over the shoulders, red and blue skirt hem below the armour, white trousers gathered below the knee, golden greaves and golden boots. Clean stylized low-poly game character, complete hands. No other figures, no demon, no base, no clouds, no flames, no text.

## vaisravana-002（修贴图，2026-12-30）**用这一版**

由 `fix_vaisravana_texture.py` 从 001 改贴图得来，没有重新生成，没有扣积分。网格数据和 001 逐字节相同（2,080 面）；449,784 字节。
- 冠正面和背后披帛上像字的金纹抹掉了。
- 背后披帛有了清楚的下缘（金线、红线），甲片上的绿色去掉了。

## 其余三位的提示词（还没有生成，等维护者点头）

参数同毗沙门；`face_limit` 改 1800，因为上次设 1900 出了 2,080。考据见 `docs/sutra/figures/four-kings.md`。

共同开头（COMMON）：

> One single full-body adult man with realistic adult proportions, about seven and a half heads tall, broad-shouldered, upright and dignified, in the style of a 9th-10th century Dunhuang silk painting. Standing calmly, facing forward, weight on both feet, feet slightly apart, arms clearly separated from the body.

共同结尾（END）：

> Clean stylized low-poly game character, complete hands, crisp edges between cloth and armour on the back as well. No letters or writing anywhere. No other figures, no demon, no base, no clouds, no flames.

东，提头赖吒：

> Dhritarashtra, Buddhist Guardian King of the East. COMMON His LEFT arm hangs down, slightly away from the body, the hand gripping a single-edged sword pointing down. His RIGHT arm is bent at the elbow, open palm up at chest height, carrying one round glowing jewel. Tawny brown skin, sweeping full black beard, strong noble face. Golden tiara of three tall upright leaves, black hair visible at the back of the head, two narrow white ribbons hanging behind the ears. White chain-mail body armour, oblong scales on shoulders and skirt, scarlet, orange, blue and green jewelled borders and breast discs, blue jewelled collar. White trousers tied below the knee, golden greaves and boots. END

南，毗楼勒：

> Virudhaka, Buddhist Guardian King of the South. COMMON His LEFT arm hangs down, slightly away from the body, the hand gripping a single-edged sword pointing down. His RIGHT hand grips a tall plain spear held vertically, its butt resting on the ground beside his right foot. Clean-shaven, serious middle-aged face, natural skin colour. Golden tiara of three tall upright leaves, black hair visible at the back of the head, two narrow white ribbons hanging behind the ears. Dark red lacquered scale armour with gold borders, broad shoulder straps, leather apron and hip flaps, blue skirt hem. White trousers tied below the knee, dark greaves and boots. END

西，毗楼婆叉：

> Virupaksha, Buddhist Guardian King of the West. COMMON His LEFT hand grips a tall plain spear held vertically, its butt resting on the ground beside his left foot. His RIGHT arm is bent at the elbow, the hand holding a coiled red rope noose at waist height. Quiet, dignified face with large oblique eyes, natural skin colour, thin moustache. Helmet of small scales with leather bands, a wide brim curling up at the ears, a lotus-shaped spike and a small plume on top, scale neck guard down to the shoulders. Yellow and red round-edged scale armour, chest strap with two ornamented metal discs, black leather belt, green trefoil hip flaps. White trousers tied below the knee, golden greaves and boots. END
