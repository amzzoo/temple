# 成年比丘（印度式僧衣，#785）

什么时候读：改场景里成年比丘的身体、脸、衣、披法之前。衣着和动作的依据在 [scene-people.md](../../../docs/sutra/figures/scene-people.md)；体型、脸、衣褶、颜色深浅都是【设计】。没有用别人的模型、照片或生成式工具；不像任何真实的人，没有肉髻、白毫、长耳。

```bash
python art/figures/bhikkhu/body_pack.py <工作目录> <blender.exe>    # 身体（各套衣共用）→ public/models/bhikkhu-body*.bin，约一分半
python art/figures/bhikkhu/dress.py open <工作目录>                 # 裙 → 上衣，两条线约五到十分钟；open 袒右、cover 通肩、work 作务
python art/figures/bhikkhu/pack.py open <工作目录> <blender.exe>    # 减面、遮蔽、打包到 public/models/bhikkhu-open*
```

| 档 | 做什么 |
|---|---|
| `body.py` | 用平滑相连的实体捏身体，取成细网格。身高 1.72 米，约 7 头半。`FACES`：35、50、65 岁三张脸的十二个数 |
| `rig.py` | 33 根骨头、蒙皮权重、每一套衣的站姿（`POSES`） |
| `sheet.py`、`cloth.py` | 僧衣起始的形状；布料模拟（XPBD），褶是自己垂出来的 |
| `dress.py` | 把上面几步接起来，算衣上每一点跟着哪几根骨头 |
| `thin.py` | 在 Blender 里减面、算遮蔽、找出被衣盖住的面 |
| `body_pack.py`、`pack.py`、`squeeze.py` | 身体（手脚只存左边、两张脸存差多少）和一套衣各自打包；数字怎么压小 |
| `preview.py`、`unpack.mjs` | 用网站自己的解档程式读回来，用 CPU 画出来看，不开浏览器 |

三套衣：袒右（经行、礼塔）、通肩（托钵进城，「應覆兩肩」）、作务（裙和掩腋衣）。通肩胸前没有完全合拢，手从中间出来捧钵【设计】。改了 `body.py` 要先删工作目录里的 `body.npz`，三步都重跑。骨头的次序和 `public/scene3d/bhikkhu-motion.js` 的 `BONES` 要一样（测试守着）。颜色、织纹、皱纹的写法在 `preview.py` 的 `shade` 和 `public/scene3d/bhikkhu.js` 各有一份，要一起改。重的几步最多用两条线（`two.py`）。只改 `pack.py` 里「哪些身体的面不画」时，用 `SKIP=1` 再打包一次就好，不必重跑 Blender：衣里面的膝、大腿，袒右那一套的左肩左臂，都不画，抬手弯腰时才不会从衣里顶出来。
