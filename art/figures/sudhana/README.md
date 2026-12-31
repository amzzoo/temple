# 善财童子（#794）

什么时候读：改善财的身体、脸、衣服之前。经文依据在 [maitreya-tower.md](../../../docs/sutra/places/maitreya-tower.md)。不照任何真实的人，没有用照片或生成式工具。

```bash
python -I art/figures/base/fetch.py <一个新的空文件夹>              # 白模（和比丘、天人共用）
cd art/figures/sudhana                                            # 下面都先设 PYTHONUTF8=1
python attitude.py <白模文件夹> <工作目录>                          # 合掌、垂衣，约两分钟
python build.py <工作目录> <blender> look                          # 发髻、璎珞、比例、减面、打包；look 另出两张 CPU 预览
```

改了 `youth.py` 先删工作目录里的 `body.pkl`、`man.pkl`；改了姿势、布再删 `man-*.npy`。

| 档 | 做什么 |
|---|---|
| `youth.py` | 脸（圆、短、眼大）；`small`：整个人连衣服一起从成人比例换成孩子比例 |
| `attitude.py` | 求两手合掌的关节角，再用天人的 `attire.py` 垂上衣、两层裙、宽袖、披帛 |
| `build.py` | 双髻、红带、额前发、璎珞、耳珰；披帛从袖子里推出来；近 2.7 万面、远 900 面；写 `public/models/figure-sudhana.bin` |

眉、眼、唇、发丝、衣边在着色器里画（`public/scene3d/maitreya-child.js`），写法和天人的 `view.py` 一样，要一起改。

## 授权

身体是 [MakeHuman](https://github.com/makehumancommunity/makehuman) `a8bc2d54ff0ac92e78ff71431b1023eda42bf482` 的成年白模，CC0，和 [比丘](../bhikkhu/README.md) 同一份。**没有取孩童的身体形变**：孩子模样只来自脸和整体比例，衣服里面的身体不打包。
