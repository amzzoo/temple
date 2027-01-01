# 文档地图：什么在哪里，先看哪份

第一次接手先看 [`START-HERE.md`](START-HERE.md)，只有一页：怎么跑、先读什么、怎么加一处场景。这一份是查文档用的。

文档分五层，越上面越稳定，越要先读。冲突时以上面的为准。

## 五层

| 层 | 管什么 | 在哪里 | 什么时候改 |
|---|---|---|---|
| 1 规则 | 不能违反的原则、怎么分工 | [`CLAUDE.md`](../CLAUDE.md)、[`CONTRIBUTING.md`](../CONTRIBUTING.md) | 维护者定了新规则 |
| 2 决定和方案 | 为什么这样做、阶段计划 | [`DECISIONS.md`](DECISIONS.md)、[`ARCHITECTURE.md`](ARCHITECTURE.md)、[`TODO.md`](TODO.md) | 做了决定、换了方向 |
| 3 现状说明 | 现在的程序、协议、服务器是什么样 | 下面「程序和运行」 | 和代码在同一个 PR 里改 |
| 4 经文和场景 | 依据哪部经、尺寸、颜色、哪些是设计 | [`SUTRA-WORLD.md`](SUTRA-WORLD.md)、`docs/sutra/` | 建场景、做人物、查经之后 |
| 5 记录 | 测过什么、审过什么 | [`loadtest.md`](loadtest.md)、`docs/loadtest-raw/`、`docs/reviews/`（档名 `YYYY-MM-DD-作者.md`）、`docs/video/` | 只加不改 |

任务、进度和讨论在 GitHub Issue，不写进文档。经典场景的总目录是 Issue #668。

## 程序和运行（第 3 层）

| 要做的事 | 看哪份 |
|---|---|
| 找一个程序档在哪、管什么 | [`CODEMAP.md`](CODEMAP.md) |
| 改消息格式、地图、动作表 | [`PROTOCOL.md`](PROTOCOL.md) |
| 给场景或模型做另一版来比 | [`COMPARE.md`](COMPARE.md) |
| 加一个新动作 | [`ADD-ACTION.md`](ADD-ACTION.md) |
| 部署、服务器、后台设定 | [`OPERATIONS.md`](OPERATIONS.md) |
| 运营统计 | [`OPSTATS.md`](OPSTATS.md) |
| 前端公开仓库怎么同步 | [`FRONT-SYNC.md`](FRONT-SYNC.md) |
| 跨场景改画面、查现有技术与证据、看同帧实测 | [画面方法](research/visual-methods.md) · [实测](research/visual-trials.md) |
| 3D 画面的技巧和参考 | [`3d-research.md`](3d-research.md) |
| 选 3D 做法（一图、多视图、图纸写代码、连 Blender、泼溅），每类东西用哪条 | [`3d-methods.md`](3d-methods.md) |
| 建一处场景的步骤草案、对比修模参数、MCP 和别人的 skill 值不值得用（2026-12 查） | [`research/2026-12-ai-3d.md`](research/2026-12-ai-3d.md) |
| AI 会话省额度、叫醒 | [`CLAUDE-KIT.md`](CLAUDE-KIT.md)、`scripts/{wake,sched,quota}/README.md` |
| 浏览器版 ChatGPT 的操作规则 | [`CHATGPT_BROWSER_GITHUB_RULES.md`](CHATGPT_BROWSER_GITHUB_RULES.md) |
| 某个素材或工具的来源、用法 | 和它放在一起的 `README.md`（`public/models/`、`public/textures/`、`public/vendor/`、`scripts/video/`、`art/figures/<人物>/`） |

## 经文和场景（第 4 层）

- [`SUTRA-WORLD.md`](SUTRA-WORLD.md)：规则、世界设定、溯源表（哪个场景依据哪部经）。**从这里开始。**
- [`scene-rules.md`](sutra/scene-rules.md)：做场景要守的一页，从下面几份抽出来的。动手做就看这一页。
- `docs/sutra/`：适用于所有场景的考据，例如 [`scale.md`](sutra/scale.md) 尺度、[`light.md`](sutra/light.md) 光影、[`passages.md`](sutra/passages.md) 原文摘录。
- `docs/sutra/places/`：一处场景一份；截图在 `img/`。
- `docs/sutra/figures/`：一类人物一份。
- 每条标「经」「论」「注疏」「史」或「设计」。「设计」是我们自己定的，不能当成经文；「待核」是还没有核对原文。
- `docs/sutra/drafts/`：Codex 第一轮（山水寺院和 32 个经景）的十份底稿，从 [`landscape.md`](sutra/drafts/landscape.md) 进。可以当线索，用之前要核对原文；和 `docs/sutra/` 不同时，以 `docs/sutra/` 为准。旧版观览现在只留色界诸天、云处游行地、阿修罗宫、七宝池、见宝塔，三十三天只给忉利天的 `?compare` 用；其余新场景已有，拿掉了。

## 加新文档

先看上面哪一层、有没有能写进去的旧文档。直接放在 `docs/` 下的要在这里加一行（`test/doc-map.test.js` 会查）；放进 `docs/sutra/` 的不用。
