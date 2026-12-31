# 参数 → 人（白模底子，#785）

什么时候读：别处要做一个成年人，或要换脸、换胖瘦、换年纪时。授权（CC0）的原文和网址在 [../bhikkhu/README.md](../bhikkhu/README.md)。

```bash
python -I art/figures/base/fetch.py <一个新的空文件夹>    # 只下载数据，不进仓库
```

```python
from person import Base, subdivide, normals
b = Base('<那个文件夹>')
V = b.shape({'age': 50, 'muscle': .56, 'weight': .6, 'race': {'caucasian': 5, 'african': 3, 'asian': 1}, 'nose/nose-hump': .3})   # 米，脚在 y=0，面朝 +Z
```

- 参数写在 `person.py` 开头。形变的名字就是数据里 `targets/` 下的档名，去掉 `-incr`、`-decr` 这类结尾。
- `b.joint(V, 名)` 关节在哪里，`b.weights()` 蒙皮权重，`subdivide` 细分一次。
- 对到自己的骨架、切成几块、减面：照 `../bhikkhu/white.py` 和 `body_pack.py` 的做法。
- 肤色、衣色、披法不在这里，在 `public/scene3d/` 各处的 `*-monks.js`。
- 不照任何真实的人调；不做佛像。
