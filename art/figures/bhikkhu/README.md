# 成年比丘（印度式僧衣，#785）

什么时候读：改场景里成年比丘的身体、脸、衣、披法之前。衣着和动作的依据在 [scene-people.md](../../../docs/sutra/figures/scene-people.md)；体型、脸、衣褶、颜色深浅都是【设计】。头、颈、手、脚和露出来的身体从 MakeHuman 的 CC0 白模调出来（授权见最后），衣、骨架、动作是自己做的；没有用照片或生成式工具；不照任何真实的人，没有肉髻、白毫、长耳。

```bash
python -I art/figures/base/fetch.py <白模文件夹：一个新的空文件夹>       # 只下载数据，约 32 MB，不进仓库
python art/figures/bhikkhu/body_pack.py <工作目录> <blender.exe> <白模文件夹>    # 身体（各套衣共用）→ public/models/bhikkhu-body*.bin，约半分钟
python art/figures/bhikkhu/dress.py open <工作目录>                 # 裙 → 上衣，两条线约五到十分钟；open 袒右、cover 通肩、work 作务
python art/figures/bhikkhu/pack.py open <工作目录> <blender.exe>    # 减面、遮蔽、打包到 public/models/bhikkhu-open*
```

| 档 | 做什么 |
|---|---|
| `white.py` | 三位的参数（`PEOPLE`，35、50、65 岁），把白模对到这副骨架和尺寸上；衣盖着的地方往里收，不顶出衣外；头顶、后脑按圆颅修圆，耳垂加厚，三位的眼睁得一样高（`OPEN`）。头、颈、躯干是一块，不能分开减面（颈根会有一圈接缝）；粗的两档先把嘴缝、鼻孔里的开口封上再减面，不然嘴角会裂；手臂在上臂接，那里两边都整个跟着手臂走，抬手才不开缝 |
| `body.py` | 原来用实体捏的身体。现在只给布料模拟挡着用，也当白模能有多胖的界限；看得到的身体不再从这里来 |
| `rig.py` | 33 根骨头、蒙皮权重、每一套衣的站姿（`POSES`） |
| `sheet.py`、`cloth.py` | 僧衣起始的形状；布料模拟（XPBD），褶是自己垂出来的 |
| `dress.py` | 把上面几步接起来，算衣上每一点跟着哪几根骨头 |
| `thin.py` | 在 Blender 里减面、算遮蔽、找出被衣盖住的面 |
| `body_pack.py`、`pack.py`、`squeeze.py` | 身体（手脚只存左边、两张脸存差多少）和一套衣各自打包；数字怎么压小 |
| `preview.py`、`unpack.mjs` | 用网站自己的解档程式读回来，用 CPU 画出来看，不开浏览器 |

三套衣：袒右（经行、礼塔）、通肩（托钵进城，「應覆兩肩」）、作务（裙和掩腋衣）。通肩胸前没有完全合拢，手从中间出来捧钵【设计】。换脸、换胖瘦只改 `white.py` 的 `PEOPLE`，再跑 `body_pack.py` 和三套衣的 `pack.py`，布不用重算。改了 `body.py` 要先删工作目录里的 `body.npz`，三步都重跑。骨头的次序和 `public/scene3d/bhikkhu-motion.js` 的 `BONES` 要一样（测试守着）。颜色、织纹、皱纹的写法在 `preview.py` 的 `shade` 和 `public/scene3d/bhikkhu.js` 各有一份，要一起改。重的几步最多用两条线（`two.py`）。只改 `pack.py` 里「哪些身体的面不画」时，用 `SKIP=1` 再打包一次就好，不必重跑 Blender：衣里面的膝、大腿，袒右那一套的左肩左臂，都不画，抬手弯腰时才不会从衣里顶出来。

## 白模的授权

[MakeHuman](https://github.com/makehumancommunity/makehuman)，固定在 `a8bc2d54ff0ac92e78ff71431b1023eda42bf482`（2024-06-26）。只用了数据：`base.obj`、形变（targets）、`default_weights.mhw`，每个档的开头或内文都写明 CC0，`fetch.py` 逐个核对，少一个就停。程序是 AGPL，没有下载、没有安装、没有运行。换版本要重看一次。

原文（[LICENSE.md](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md)，CC0 全文在 [LICENSE.ASSETS.md](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.ASSETS.md)）：

```text
C. The license for the bundled assets
-------------------------------------

The assets are defined as any data contributing to the graphical output of
MakeHuman. This includes:

* The base mesh and proxies
* Targets and modifiers
* Textures
* Clothes (any MHCLO-based asset)
* Poses and expressions

These assets have been released under CC0 1.0 Universal. In summary this means
that to the fullest extent possible, it is the intention of the MakeHuman 
project that anyone can do whatever they want with it.

For the full text of the legal statement regarding the assets, see
[LICENSE.ASSETS.md](LICENSE.ASSETS.md)

D. Concerning the output from MakeHuman
---------------------------------------

It is the opinion of the MakeHuman project that no output from MakeHuman
contains any trace of program logic. That is, regardless of whether you use
the UI as such or if you call functions of MakeHuman via a script (such as 
via the blender importer), what you get is a combination of assets and your
own creative input. As the assets have been released under CC0, there is no
limitation on what you can do with this combined output.

To make it clear, the MakeHuman project makes no claim whatsoever over output
such as:

* Exports to files (FBX, OBJ, DAE, MHX2...)
* Exports via direct integration (import via MPFB)
* Graphical data generated via scripting or plugins
* Renderings
* Screenshots
* Saved model files

We regard these things as your data, which is yours to handle as you see
fit.

Note that what is discussed here are only assets bundled in the MakeHuman 
distribution. If you use a third part asset, such as one downloaded from the 
asset repositories, it is your own responsibility to make sure you abide by
its specific license. That license might be different from the one covering
the assets bundled by MakeHuman.
```
