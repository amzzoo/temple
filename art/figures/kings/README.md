# 四天王立像怎么做（#698、#785）

什么时候读：要重做、改动四尊立像的模型或贴图时。依据和哪些是设计，见 [kings-models.md](../../../docs/sutra/figures/kings-models.md)；北方那尊的来源和署名见 [../vaisravana/README.md](../vaisravana/README.md)，另三尊是它改的，署名相同：「出典：ColBase（东京国立博物馆 C-1869），经加工」。

另三尊没有再用 Tripo：在 Blender 和 numpy 里改同一个细模（约 22 万面），再减成三档。

| 档 | 做什么 |
|---|---|
| `variant.py` | 改脸（开口、闭口、微笑、眉、颧骨、胡子）和发髻；拳头那只手臂翻到左边，抬右前臂、转手腕；转头；东方整尊左右翻；换鬼的方向、去角 |
| `paint.py` | 重新上色：身色、须发、嘴、衣、甲、花边 |
| `gear.py` | 刀、矟、宝珠和光焰、赤索、冠、盔；远中近各有繁简 |
| `lods.py` | 删看不到的面，减面，摊贴图，烘颜色、粗糙金属、法线、遮蔽 |
| `statue.py` | 三档转成网站的 `public/models/figure-<名字>*`，每档合成一个网格、一个材质 |

```bash
# 工作夹：放分支提交 536b4295 的 experiments/tripo-models/duowen-001/scripts/* 和这里的 .py（paint.py 用这里的），
# 原始细模 bishamon-c1869-raw-fbx.zip 在维护者电脑的 tripo-models/raw-models，不在仓库；解开成 k0.fbx、k0.fbm
blender -b --factory-startup --python label.py -- k0.fbx && python grow.py && python fix.py && blender -b --factory-startup --python sub.py
for k in east south west; do python variant.py $k; python paint.py k0.fbm $k
  for l in far mid near; do blender -b --factory-startup --python lods.py -- $k $l out; done; done     # 每位约 8 分钟
python -X utf8 -I art/figures/kings/statue.py dhrtarastra out .     # 另两位 virudhaka、virupaksha
node scripts/go-list.mjs && node --test test/figures.test.js test/sumeru-scene.test.js
```

做好的三档在 `media` 分支的 `figures/kings/<dhrtarastra|virudhaka|virupaksha>-<near|mid|far>.glb`（一共九个，约 16 MB，不进这个分支）。只要重转网站的档，取这九个就够，不用从细模重做。

要 Blender 4.5、numpy、scipy、Pillow。
