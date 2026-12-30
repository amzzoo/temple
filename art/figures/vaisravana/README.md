# 毗沙门天王（北方）

现在用的 `model.glb` 是 Claude 用 Blender 程序做的（#698，`build.py`、`figure.py`；说明和每轮改了什么在分支 `feat/698-figure-claude` 的 `experiments/figure-compare/claude/README.md`）。2,093 面，考据见 `docs/sutra/figures/four-kings.md`。

**等着换成 Tripo 002**：维护者同意主要人物用 Tripo 那一版，但它的说明写着，公开分发前要维护者确认那次生成在付费套餐内（分支 `experiment/669-tripo-models` 的 `experiments/tripo-models/README.md`）。确认以后：把解压缩的 `vaisravana-002.glb` 换进来（提交 de3987e 里就有转好的一份），`scripts/figures.mjs` 的 `TURN` 加回 `vaisravana: -90`，重跑 `node scripts/figures.mjs`。
