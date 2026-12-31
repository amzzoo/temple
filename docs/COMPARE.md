# 对比版：给场景或模型做另一版

什么时候读：要给某件模型、某处场景或布局做另一版，和现在的比之前。不改网站的程序，不占别人的档，落选了也不留尾巴。

## 放哪里

一版一个文件夹：`experiments/<Issue 编号>-<短名>/`，从 `experiments/_template/` 复制。分支 `<谁>/<编号>-<短名>`。

| 档 | 是什么 |
|---|---|
| `model.js` | 新的一件。做整处场景或布局时改叫 `scene.js` |
| `current.js` | 网站现有的那一件，包成同样的接口。做单件时要有；整处场景不用，照 `MAP` 自己找 |
| `README.md` 和两三张图 | 依据、量到的数、没有验的、结果 |

部署的网页不给 `experiments/`。

## 接口

**单件**（和 Codex #733、#783 已交的一样）

- `build(T)` 必须有；要分远近再加 `buildHero(T)`、`buildFar(T)`。各回传一个 `Group`，带 `userData.dispose()`。
- `T` 由外面传进来，新写的不自己 import three。单位米，Y 向上，+Z 朝南，底面中心是原点。
- `views` 可以不写，照实物的包围盒自动取全景、正面、近景。`light(T, scene, renderer)` 也可以不写；哪一边写了，两边都用它的灯。

**整处场景或布局**

- `export const MAP = 'yama'`，加上网站同一个 `buildScene(…)`（见 [`sutra/scene-rules.md`](sutra/scene-rules.md) 第 4 节）。
- 改布局：先只在这个文件夹里放一份改过的地图给画面用。可走范围和协议等选定了才改 `shared/`。

尺寸从 `shared/<名>.js` 读。

## 怎么写 current.js

能跑的例子是 `experiments/_example/current.js`（忉利天的帝释宫），照着改。网站上的一件多半分在三个档里，都 import 进来，不抄：

1. **形体**：`<名>-forms.js`、`<名>-palaces.js` 这类部件档。函数多半回传几何，不是 `Group`；参数 `lod` 是 2 近、1 中、0 远。有的要先 `useFinish(createFinish({}))`，看那一处的场景档开头怎么叫。
2. **材质**：`<名>-look.js` 或 `<名>-light.js` 的 `materials(…)`。它要的贴图用同一个档里的函数做；和这一件无关的（地面图、接触阴影）给一张空的。
3. **摆法和灯**：`<名>-scene.js`。搜那个部件的函数名，看它用什么材质、每件要带哪些属性、染什么色；灯和反光抄进 `light`。

包好以后先量一次：面数要和网站上那一档的一样，大小要和 `shared/` 的数对得上。

## 看和量

```bash
node scripts/compare.mjs <文件夹名>           # A 现有的，B 新的：面数、绘制次数、大小、坏顶点；不开浏览器
node scripts/compare.mjs <文件夹名> --serve   # 左右并排，同一个镜头；看的时候才开 Chrome
node scripts/compare.mjs <A> <B>              # 两个新版互相比；也可以给 .js 或地图名
```

面数是全部物件的总和，藏起来的远近档也算在内。每格毫秒要接进网站以后用 `scripts/shots/cost.mjs` 量。

## 怎么选定

1. 做的人在 Issue 贴：表、两版同机位的图、没有验的。
2. 窗口1 定，看感觉的由维护者定。顺序是：合不合依据 → 好不好看 → 手机跑不跑得动 → 简不简单。写一句理由。
3. **采用**：移进 `public/scene3d/`，换掉旧的；旧程序和它的开关在同一个 PR 里删。网站上不长期留两套。
4. **落选**：`README.md` 填「结果」，只留它、`model.js` 和一张图，合进 `main`。以后的模型先看这里，不重做同一个想法。
5. 每一版的结果都在自己的 `README.md` 里，不另设总表。

忉利天的 `?compare` 是这页以前的做法，不再照它加新的。
