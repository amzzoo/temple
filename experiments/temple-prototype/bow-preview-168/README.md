# #168 鞠躬动作预览（01 bow.001 与 11 合掌鞠躬）

维护者 2026-12-03（ChatGPT 转达 7377089557）：找回从 Tripo 导出的独立鞠躬 01，给独立预览供选择；未验收不替换正式资源。

- 来源：commit 4bffca60d6cf2c469b821b0666fa5c9a60e76c82 的 `experiments/temple-prototype/monk-handoff-v6.7.28/assets/monk-1000mesh.glb`（SHA-256 c15aa662c1b43271c216da162b6527a5748fb5de20a9c27750e3e805e136e784）。
- 编号 = GLB animations 的顺序（00 起）。01 = `bow.001`（6.0417 秒，145 关键帧），11 = `合掌鞠躬 和尚那样的.001`（5 秒，120 关键帧）。01 的修正版没有找到，这里只有原版。
- `bow_preview.py` 复用交接包 `tools/bake_monk.py` 的 Model（读 GLB、采样骨骼、线性蒙皮），raster 照抄、只加 numba 加速。正面 / 侧面 / 背面，每秒 12 格，没有叠加整体倾斜。

重新生成（在一个放了交接包和 GLB 的目录）：

    git archive 4bffca60 experiments/temple-prototype/monk-handoff-v6.7.28 | tar x
    git show 4bffca60:experiments/temple-prototype/monk-handoff-v6.7.28/assets/monk-1000mesh.glb > monk-1000mesh.glb
    PYTHONUTF8=1 python bow_preview.py monk-1000mesh.glb bow-preview.html 1,11

需要 numpy、scipy、Pillow、numba。
