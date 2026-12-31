# 文档和代码结构审计（2026-12-31，#722）

基线：`release/2027-01` 的 0d5fd52。第一步没有删档；第二步照窗口1 的决定做，做了什么见第 7 节。第一步新增 `docs/START-HERE.md`、`docs/COMPARE.md`、`experiments/_template/`、`scripts/compare.mjs`（和它的网页、测试），并把 `README.md`、`docs/README.md` 的入口接到 START-HERE。

## 1. 结论

- **文档的分层是对的，问题在入口太长、有几处过时。** 字数一律数字符（汉字、英文、标点、空格各算一个），不是字节：`CLAUDE.md` 是 11,274 字符、25,907 字节，两种数法差一倍多。以前照文档地图起步要读 4 份、约 3.5 万字；做场景要读到 9 份、约 8.6 万字。现在起步读 START-HERE（3,210）和 CLAUDE.md（11,274），约 1.4 万字；做一处场景再加 `sutra/scene-rules.md`（3,435）和 SUTRA-WORLD 第 1 节（968），合计约 1.9 万字，另外只看 PROTOCOL 里邻图那几条。没有这一页的话，`finish`、`scale`、`light` 三份要多读 2.6 万字。
- **代码逐字重复不多。** `public/scene3d` 约 191 万字符里，跨档重复的语句约 6.8 万，占 3.5%。合并的好处主要是改一处就够、着色器少编译几种，不是省大小。
- **最费重复劳动的是登记一处新场景**：以唐招提寺为例，除了它自己的程序、测试和文档，还要改约 19 个别的档，其中 2 个由脚本生成。
- **仓库 248 MB，网站运行只用到约 78 MB。** 最大的是压测原始记录 77 MB（4,049 个档）和两个 Blender 源档所在的 `art/` 约 62 MB。
- 没有发现整个没人用的场景程序。import、go-list、测试、HTML、动态 import、拼出来的路径都查过，凭名字看像孤儿的都有人用。

## 2. 怎么查的

- 引用：全仓脚本解析静态和动态 import、`new URL`，从 `public/app.js`、`server/main.js`、worker 往下走；再用档名和去掉前后缀的名字搜一次。模型档另对 `land-list.js`、`sutra.json`。
- 走不到但有用的：`public/go.js`、`server/admin/*.js` 由 HTML 载入，`server/flags.js` 由启动命令用。
- 重复：函数去掉空白和注释后逐字比，再把数字换掉比一次；着色器函数按名字和内容分组；连续 5 句相同的算重复语句。没有语法解析器，数字是近似值。
- 逐字相同的档：只有 253 个压测小档（共 49 KB）和两个 `.gitignore`。

## 3. 文档

### 过时或互相矛盾

规则类的只指出，没有改。

| # | 在哪里 | 问题 | 建议 |
|---|---|---|---|
| 1 | `CLAUDE.md`、`CODEMAP.md`、`CONTRIBUTING.md` | 压测由谁跑，两处写窗口 2，一处写窗口 3 和窗口 1 | 维护者或窗口1 定一个，三处一起改 |
| 2 | `CONTRIBUTING.md` 与 `CHATGPT_BROWSER_GITHUB_RULES.md` | 前者让窗口 3 筛建议、拆 Issue，后者写窗口 3 已不在 | 同上 |
| 3 | `CONTRIBUTING.md`「流程」与 `CLAUDE.md`「授权与决策」 | 前者要维护者同意方向才开工，后者写不重复确认开工 | 写明哪类画面改动还要先看草图 |
| 4 | `README.md`、`CLAUDE.md`、`CODEMAP.md` | 写 7 种语言，`i18n.js` 有 11 种 | 改数字，或不写数字 |
| 5 | `README.md` | 写「本轮本地协议为 45」，现在是 71 | 删这句 |
| 6 | `SUTRA-WORLD.md` 开头 | 写 Codex 的考据还没合进 main，其实已在 `docs/` | 改成连结 |
| 7 | `models/README.md` 等 | 提到 `scripts/monk3-assets.py`、`half-atlas.py`、`v34-worship-assets.py`、`v41-bow-assets.py`，仓库里没有 | 没有丢，一直在 `temple-front` 的 `main`；已照原样补回这里。以后改以 `temple-front` 那份为准 |
| 8 | `CODEMAP.md` | `scene3d` 有 54 个档没有写到，已写到的又太长（1.6 万字） | 见 B1 |

### 太长或混在一起

- `CLAUDE.md` 约 1.1 万字，一半是会话怎么省额度、怎么清上下文，和做场景无关。可以移到 `CLAUDE-KIT.md`，只留一行。这是规则档，要维护者点头。
- `docs/loadtest.md` 约 2,000 行、49 节，按时间倒排。开头的「天花板」已经是摘要，不用整份读，留。
- `docs/sutra/finish.md` 把核对表和三次测量过程放在一起。测量过程移到文末或另一份，核对表才好用。

## 4. 对比版

现在有三种做法：`experiments/<编号>` 只有 E2 在主线，其余在各 `codex/` 分支；忉利天有 `?compare`，写死在 `app.js`；其余直接替换。接口其实已经接近：Codex 近几件多数输出 `build(T)`，有的再加 `buildHero`、`buildFar`、`views`。`docs/COMPARE.md` 把它定成唯一的做法。

- `scripts/compare.mjs` 量 E2 得 20,264 面、2 次绘制，和它自己的 README 一致；整处场景用夜摩天试过，量得出来。
- **并排网页还没有在浏览器里看过**（这次不开 Chrome）：只验了语法、档案送得出去、只听本机。第一次用的人要顺便确认。

## 5. 清单

「省」是工作树里的大小。git 历史还在，克隆不会因此变小。

### A 档：确定没用

| # | 什么 | 建议 | 证据 | 风险 | 省 |
|---|---|---|---|---|---|
| A1 | `docs/previews/` 的 40 张图 | 删 | 最后改 2026-11-27；全仓没有一处提到。搜 Issue 只找到 #142，连的是固定提交，删了照样打得开 | 可能有没搜到的、连到分支的旧连结 | 4.9 MB |
| A2 | `scripts/check-457-split.mjs` | 删，测试注释里那一句一起改 | 最后改 2026-12-02；`claude-md-split.test.js` 写明它只用一次 | 无 | 4 KB |
| A3 | 6 个没人用的输出：`LECTURE_START`、`crowdCell`、`ATLAS_SCALES`、`brickPerCourse`、`waveTexture`、`PILLAR_H` | 删 | 全仓只在声明的那一行出现 | 后两个在别的分支正在改的档附近，等第 6 节第 1 步合完 | < 1 KB |
| A4 | `BADGE_NAMES`（server）、`LEDGE`、`CLIFF`（shared） | 删 | 同上 | `shared/` 一改，协议锁的指纹要重算，和下一次改协议一起做 | < 1 KB |
| A5 | `docs/reviews/README.md`（一句话） | 并进 `docs/README.md` | 内容 `CONTRIBUTING.md` 已有 | 无 | 1 个档 |

### B 档：该合并，要改代码

| # | 什么 | 建议 | 证据 | 风险 | 好处 |
|---|---|---|---|---|---|
| B1 | 场景登记分散在约 19 个档 | 做一张表 `shared/places.js`：名字、地图函数、高度、场景档、模型、预载条件。`rules.js`、`main.js`、`static-routes.js`、`app.js`、`build-stall.mjs`、`cost.mjs` 和测试都从它读；各语言的地名和副题合成一份。CODEMAP 的场景部分每处只留一行 | 第 1 节 | 动到服务器和 `shared/`，要全套测试；地图的顺序和协议不能变 | 加一处从约 19 个档降到估计 5–6 个 |
| B2 | 人间场景的 `*-look.js`（阿旃陀、莫高、桑耶、祇园、婆罗浮屠；嵩岳寺、桑奇、唐招提、佛光、径山） | 噪声 `h21`、`ns`、`fb`（5 份一字不差）、`n1`（5 份两种写法）、`photo`、`wallTexture`、`textures`、`matte` 收进一个 `look-kit.js` | 重复最多的几对都在这里，每对 1,000–2,500 字符 | 着色器的编译键要保持原样；改前改后用 `build-stall.mjs --hash` 对几何，再各拍一张 | 约 15 KB |
| B3 | 12 个以上 `*-scene.js` 里的 `add`、`many`、`place`、`breathe` | 收进 `scene-kit.js` | `add` 有 4 份、3 份、2 份逐字相同的几组；`many` 在 12 个档里各有一份 | 低，几何指纹可以对 | 约 8 KB |
| B4 | `index.js`、`mountain.js`、`realm.js` 的镜头、点地、选人、尺寸 | 相同的抽成 `walker.js` | 三档两两重复 1,100–1,800 字符 | 中：这是每个人都用的走路，最后做 | 约 4 KB |
| B5 | 树叶、山路、崖壁：`leaves`（4 份）、`card`（3 份只差数字）、`trailMesh`、`sewn`、`grow` | 收进现有的 `cave-kit.js` 和一个 `hill-kit.js` | 径山、桑奇、嵩岳、唐招提；阿旃陀和莫高 | 低 | 约 5 KB |
| B6 | 诸天的光：`heaven`、`veil` 各 6 份、写法都不同，`mirror`、`around` 也是 | 先不强并，只把 `f2`、`glsl`、`line`、`make` 收起来；算式不同是各天的样子不同 | 着色器分组 | 强并会改画面 | 约 2 KB |
| B7 | `foguang-kit.js` 其实是全站的构件库 | 改名 `build-kit.js` | 49 个档引用它 | 改动行数多，容易和别的分支冲突，排在最后 | 名字对得上 |
| B8 | `gijjhakuta-scene.js` 和 `gijjhakuta-place.js` | 照别处对调：接 `realm.js` 的叫 `-scene`，山体叫 `-hill` | `app.js` 载入的是 `-place` | 低，等 gijjhakuta-look 合完 | 命名一致 |
| B9 | `scripts/shots/` 35 个档里的 `put`、`come`、`go`、`cam` | 收进 `_kit.mjs` | `put` 5 份、`come` 6 份逐字相同 | 低，只影响拍图 | 约 4 KB |
| B10 | 压测脚本的 `isPrivate`（4 份） | 收成一份 | `loadtest.js`、`burstload.js`、`watchload.js`、`pageload.js` | 这是「只连内网」的安全检查，合并时要保留各自的测试 | < 1 KB |

太大的档：`temple.js` 56 KB、`naga-water.js` 50 KB、`tushita-forms.js` 49 KB、`index.js` 48 KB。各自只做一件事，不为大小拆；B4 会让 `index.js` 变小。`server/main.js` 101 KB 最该拆（路由、候补、换图分开），但它是核心，另开 Issue，不和这批一起做。

### C 档：拿不准，要窗口1 或维护者定

| # | 什么 | 看到的 | 建议 |
|---|---|---|---|
| C1 | `docs/loadtest-raw/` 77 MB、4,049 个档 | `loadtest.md` 和 20 多个 Issue 引用，可能是唯一一份。其中 120 个 `-health.txt` 占 26 MB。全部压缩后约 9.7 MB | 不删。每次压测打成一个包，或整个移到 `media` 分支，留一份清单；先核对解开后一字不差 |
| C2 | 部署包带着全部文档和 `art/` | `deploy.yml` 用 `git archive HEAD`，没有排除任何文件夹 | 在 `.gitattributes` 给 `docs/`、`art/`、`experiments/` 加 `export-ignore`，每次少传一大半。会影响部署，照二级处理，先跑 `deploy-archive`、`deploy-classify` 测试 |
| C3 | Codex 第一轮的 10 份底稿（`landscape*`、`desire-*`、`assemblies`、`monastery-details`、`yama-catalog`） | 有经文出处和辨误，没有逐条核对是否都写进了 `docs/sutra/`。`landscape-handoff.md` 主要是当时的交接 | 移到 `docs/sutra/drafts/`，让 `docs/` 根目录清楚。逐条并进 `places/` 以后才删 |
| C4 | `art/Jingshan.blend`、`Sutra.blend`、`jingshan.bin`、`sutra.bin`（约 53 MB） | 山水和经景模型的源档；两个 `.bin` 是 `split-models.mjs` 的输入，测试会读 | 留。`.blend` 若能由 `scripts/temple.py`、`sutra.py` 重做出一样的，才可移走，还没有验 |
| C5 | `docs/sutra/places/img/` 183 张、20 MB | 都有文档提到，有的是用 `img/sanchi-*.jpg` 这种写法 | 留。以后每处不超过 6 张 |
| C6 | `?compare`（`compare.js`、`app.js` 里约 15 行、`shots/compare.mjs`） | 只给忉利天用 | 维护者选定一版后整套删掉 |
| C7 | 30 多个 `codex/` 分支上的对比版 | 只在分支上，新模型看不到 | 照 COMPARE.md 把各版的 `README.md`、`model.js` 和一张图合进 `experiments/`，结果从 #733 抄进去 |
| C8 | `heapsum.mjs`、`heap-sets.mjs`、`heap-arrays.mjs`、`memdiag.cjs` | 只有 `loadtest.md` 提到，是当时数字的量法 | 留，可移到 `scripts/loadtest/` |
| C9 | `docs/previews/73-metrics.json` | 没人引用，但是测量记录 | 移到 `docs/loadtest-raw/` 或删 |
| C10 | `docs/samples/` 的读诵样本 0.6 MB | `lecture-media/lotus/README.md` 和 #76 提到 | 留 |

## 6. 先后

1. **现在就能做，不碰 `public/scene3d` 和 `shared/`**：A1、A2、A5、B9、B10、第 3 节第 5、6 条，C3 和 C7 看你的决定。
2. **等 hero 各支、coarse-light、grounded-light 合完**：它们都改 `near-far.js`、`finish.js` 和诸天的 `*-light.js`。合完做 A3、B6。
3. **等 scene-monks、gijjhakuta-look 合完**：前者改祇园、桑奇等场景，后者改灵鹫山。合完做 B8、B3、B5、B2，一处一处来，每处对几何指纹。
4. **B1 单独一个 PR**，和 A4 一起，趁没有新场景在路上时做。
5. **最后 B4、B7**，改动面最大。

A 档合计约 5 MB。C1 若打包，工作树再少约 67 MB。B 档合计约 40 KB 程序，好处在少改几处，不在大小。

## 7. 第二步做了什么（2026-12-31）

各一个提交，可以单独退回。

| 做了 | 结果 |
|---|---|
| A1 | 删 27 张，约 2.4 MB。留 13 张：#73、#74、#76、#116 有连到分支的旧连结。删的都看过，是早期界面和地面的测试截图，git 历史里还在 |
| A2、A5、C9 | 照表做 |
| B9 | 8 个拍图脚本改用 `scripts/shots/_kit.mjs`。两个 `*-soft.mjs` 没动：`feat/soft-shots` 正在把它们换成一支。`naga-visit`、`traya-tour`、`warm-all`、`cost`、`figures`、`monk` 的写法各不相同，没有硬并 |
| B10 | 四支压测脚本共用 `scripts/private-host.mjs`，加 `test/private-host.test.js` |
| C3 | 十份底稿在 `docs/sutra/drafts/` |
| 第 3 节第 4、5、6 条 | `README.md`、`CODEMAP.md`、`SUTRA-WORLD.md` 改好；`CLAUDE.md` 没动 |
| 第 3 节第 7 条 | 四个脚本补回 |
| `finish.md` | 三段测量数据移到文末「测量记录」；「先画深度」的表留在原处，hero 各支正在那里加内容，合完再移 |
| 对比版 | `compare.mjs` 只给文件夹名就行；机位照实物大小自动取；`experiments/_example/` 是帝释宫的例子 |
| 新增 `docs/sutra/scene-rules.md` | 做场景要守的一页 |

没做：第 3 节第 1–3 条（规则，等维护者）；A3、A4、B1–B8 照第 6 节的先后；C1 旧记录不动；C2、C6 等维护者；C7 由 Codex 做；C4、C5、C8、C10 留。
