# 忉利天天人（#785）

什么时候读：改天人的身体、脸、发之前。样子和动作的经文依据在 [trayastrimsa-devas.md](../../../docs/sutra/figures/trayastrimsa-devas.md)。不做佛像，不照任何真实的人，没有用照片或生成式工具。

```bash
python -I art/figures/base/fetch.py <一个新的空文件夹>              # 白模（和比丘共用）
python art/figures/deva/fetch_female.py <同一个文件夹>              # 补女性形变
python art/figures/deva/draft.py <那个文件夹> <出图的开头>          # 白模图：全身、两张脸，约半分钟，只用 CPU
python art/figures/deva/attire.py <man|woman> <那个文件夹> <工作目录>   # 垂衣，约两分钟；布一件一件存着，被打断就再跑一次，直到印出「好」才写 .pkl
python art/figures/deva/view.py <man|woman> <工作目录> <出图的开头>      # 整身预览：front three face face3，可只挑几张
```

| 档 | 做什么 |
|---|---|
| `deva.py` | 男女的参数（`PEOPLE`）和比例（`SHAPE`：头身、颈、肩、胸背、腰、臂）；左右对称；关节跟着一起改，骨头的次序和比丘一样 |
| `draft.py` | 预览。眉、眼、唇、发际、发丝逐像素画，位置从网格上量出来（`landmarks`），换脸不用重调；上衣、裙、腰带是占位的 |
| `attire.py` | 站姿、上衣、两层裙、宽袖、腰带垂条、披帛，用比丘的 `cloth.py` 垂 |
| `adorn.py` | 髻、宝冠、花冠、璎珞、钏、虹色腰带、履 |
| `view.py` | 衣冠的颜色和材质、身光，预览用；网格还没有减面 |

## 女性形变的授权

和 [比丘](../bhikkhu/README.md) 的白模同一来源、同一版本：[MakeHuman](https://github.com/makehumancommunity/makehuman) `a8bc2d54ff0ac92e78ff71431b1023eda42bf482`。只取 `makehuman/data/targets/macrodetails/` 里成年女性的 96 个形变（2026-12-31，33.2 MB，不进仓库），每个档的开头都写明 CC0，`fetch_female.py` 逐个核对，少一个就停；授权全文见比丘的 README。没有取孩童、乳房形变，没有取程序。
