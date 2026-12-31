# 成年比丘（印度式僧衣，#785）

什么时候读：改场景里成年比丘的身体、脸、衣、披法之前。衣着和动作的依据在 [scene-people.md](../../../docs/sutra/figures/scene-people.md)；体型、脸、衣褶、颜色深浅都是【设计】。没有用别人的模型、照片或生成式工具；不像任何真实的人，没有肉髻、白毫、长耳。

```bash
python art/figures/bhikkhu/dress.py open <工作目录>                 # 身体（body.npz）→ 裙 → 上衣，约三分钟
python art/figures/bhikkhu/pack.py open <工作目录> <blender.exe>    # 减面、遮蔽、打包到 public/models/bhikkhu-open*
```

| 档 | 做什么 |
|---|---|
| `body.py` | 用平滑相连的实体捏身体，取成细网格。身高 1.72 米，约 7 头半 |
| `rig.py` | 32 根骨头、蒙皮权重、每一套衣的站姿（`POSES`） |
| `sheet.py`、`cloth.py` | 僧衣起始的形状；布料模拟（XPBD），褶是自己垂出来的 |
| `dress.py` | 把上面几步接起来，算衣上每一点跟着哪几根骨头 |
| `thin.py`、`pack.py` | 三档面数（近、手机、远）、布边的厚度、布的法线图、打包 |
| `preview.py` | 读打好的档，用 CPU 画出来看，不开浏览器 |

改了 `body.py` 要先删工作目录里的 `body.npz`。骨头的次序和 `public/scene3d/bhikkhu-motion.js` 的 `BONES` 要一样（测试守着）。
