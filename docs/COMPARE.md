# 对比版：给场景或模型做另一版

什么时候读：要给某件模型、某处场景或布局做另一版，和现在的比之前。不改网站的程序，不占别人的档，落选了也不留尾巴。

## 放哪里

一版一个文件夹：`experiments/<Issue 编号>-<短名>/`，从 `experiments/_template/` 复制。分支 `<谁>/<编号>-<短名>`。里面只有 `model.js`（或 `scene.js`）、`README.md`、两三张图。部署的网页不给 `experiments/`。

## 接口

**单件**（`model.js`，和 Codex #733、#783 已交的一样）

- `build(T)` 必须有；要分远近再加 `buildHero(T)`、`buildFar(T)`。各回传一个 `Group`，带 `userData.dispose()`。
- `T` 由外面传进来，不自己 import three。单位米，Y 向上，+Z 朝南，底面中心是原点。
- `views`：对照机位 `[眼 x, y, z, 看向 x, y, z, 视角]`，两版用同一组。

**整处场景或布局**（`scene.js`）

- `export const MAP = 'yama'`，加上网站同一个 `buildScene(…)`（见 `START-HERE.md`）。
- 改布局：先只在这个文件夹里放一份改过的地图给画面用。可走范围和协议等选定了才改 `shared/`。

尺寸从 `shared/<名>.js` 读。现在的版本不是独立模块时，写一个 `current.js`，把那一件包成 `build(T)`，两边才比得上。

## 看和量

```bash
node scripts/compare.mjs <A> <B>           # 面数、绘制次数、大小、坏顶点；不开浏览器
node scripts/compare.mjs <A> <B> --serve   # 左右并排，同一个镜头；看的时候才开 Chrome
```

`<A>`、`<B>` 可以是 `experiments/` 里的文件夹名、一个 `.js`，或地图名。面数是全部物件的总和，藏起来的远近档也算在内。每格毫秒要接进网站以后用 `scripts/shots/cost.mjs` 量。

## 怎么选定

1. 做的人在 Issue 贴：表、两版同机位的图、没有验的。
2. 窗口1 定，看感觉的由维护者定。顺序是：合不合依据 → 好不好看 → 手机跑不跑得动 → 简不简单。写一句理由。
3. **采用**：移进 `public/scene3d/`，换掉旧的；旧程序和它的开关在同一个 PR 里删。网站上不长期留两套。
4. **落选**：`README.md` 填「结果」，只留它、`model.js` 和一张图，合进 `main`。以后的模型先看这里，不重做同一个想法。
5. 每一版的结果都在自己的 `README.md` 里，不另设总表。

忉利天的 `?compare` 是这页以前的做法，不再照它加新的。
