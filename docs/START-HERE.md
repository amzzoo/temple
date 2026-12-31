# 从这里开始（新接手的模型或人，只有这一页）

## 这是什么

一座线上山寺，https://jingshan.org 。访客共用一座寺，看得到彼此，不能聊天。服务器是唯一的事实来源，画面只画它确认过的东西。那烂陀寺、竹林精舍、山水寺院以外，还有须弥山、六欲天、祇园、莫高窟等依经或依遗址做的地方，一处一张地图。没有框架，没有打包：Node + `ws`，浏览器直接载入 `public/` 的模块和 three.js。

## 跑起来

`npm install`，`npm start`，打开 `http://localhost:3000/?enter&go=naga`，就直接进到龙宫。`enter` 是跳过山门、马上入寺；`go=` 是要去的地图，不写就到那烂陀寺。别的参数在 [`CLAUDE.md`](../CLAUDE.md)「常用命令」。

地图名（全部的清单是 `scripts/shots/cost.mjs` 的 `MAPS`）：

| | |
|---|---|
| 天界 | 须弥山 `sumeru`、忉利天 `trayastrimsa`（帝释宫、善法堂在这里）、夜摩天 `yama`、兜率天 `tushita`、化乐天 `nirmanarati`、他化自在天 `paranirmita`、龙宫 `naga` |
| 印度 | 那烂陀寺 `nalanda`、竹林精舍 `bamboo`、祇园 `jeta`、灵鹫山 `gijjhakuta`、桑奇 `sanchi`、阿旃陀 `ajanta` |
| 别处 | 山水寺院 `mountain`、佛光寺 `foguang`、桑耶寺 `samye`、径山寺 `jingshansong`、莫高窟 `mogao`、嵩岳寺 `songyue`、唐招提寺 `toshodaiji`、婆罗浮屠 `borobudur`、泰国森林道场 `thaiforest` |

## 规则在哪

1. **动手前只必读 [`CLAUDE.md`](../CLAUDE.md)**：诚实原则、画面要求、授权边界。它的「按需阅读」写明做哪件事之前读哪份，其余用到再读。
2. 找程序：[`CODEMAP.md`](CODEMAP.md)，搜档名，不用通读。找文档：[`README.md`](README.md)。分工、合并：[`CONTRIBUTING.md`](../CONTRIBUTING.md)。
3. 进度和讨论在 GitHub Issue。经典场景的总目录是 #668。

## 你要做哪件事

| 事 | 先读 | 做在哪 |
|---|---|---|
| 给现有的场景或模型做另一版 | [`COMPARE.md`](COMPARE.md) | 只加 `experiments/<编号>-<短名>/` |
| 加一处场景 | [`sutra/scene-rules.md`](sutra/scene-rules.md)（一页）、[`SUTRA-WORLD.md`](SUTRA-WORLD.md) 第 1 节、[`PROTOCOL.md`](PROTOCOL.md) 里你的邻图那几条 | 见下 |
| 改布局、尺寸 | 那一处的 `docs/sutra/places/<名>.md` | `shared/<名>.js`，画面跟着它读 |
| 改协议、服务器、部署 | CLAUDE.md「按需阅读」列的那份 | |

## 加一处场景

1. 查依据，写 `docs/sutra/places/<名>.md`，每条标经、论、史或设计。尺度和光照 [`sutra/scene-rules.md`](sutra/scene-rules.md)；`sutra/` 的 `scale.md`、`light.md`、`finish.md` 是它的出处，查得到就行，不用通读。
2. `shared/<名>.js`：地图、可走范围、高度。尺寸只写在这里。
3. `public/scene3d/<名>-scene.js`：输出 `buildScene({ scene, renderer, lowPower, first, signal })`，回传 `{ update(tms, focus), dispose() }`。镜头、走路、访客由 `realm.js` 管，不用写。先找现成的：`foguang-kit.js`（构件）、`finish.js`（倒角、压暗、纹理）、`near-far.js`（远近两档）、`warm.js`（先后出现）。
   Blender 脚本和原始模型放 `art/` 或 `scripts/`，网站用的模型放 `public/models/`。
4. 登记。漏一处就走不到，或测试不过。最近一处是 `thaiforest`，全仓搜这个词，照着加：

   | 档 | 加什么 |
   |---|---|
   | `shared/<邻图>.js` | 出口（`to`）和走回来落脚的 `arrive`；自己的地图档里也要有回去的那一对 |
   | `shared/rules.js` | 地图登记；`PROTOCOL` 加 1，注明是什么 |
   | `server/main.js`、`server/static-routes.js` | 地图；对外给的程序和模型档 |
   | `public/app.js` | `REALMS`、`NEXT`、高度函数的 import |
   | `public/index.html` | `shared/<名>.js` 的一行 modulepreload |
   | `public/i18n.js`、`public/scene3d/place-title.js` | 地名和副题，各种语言 |
   | `scripts/protocol-lock.mjs`、`scripts/build-stall.mjs` | `FILES`、`PLACES` 加一项 |
   | `scripts/shots/` 的 `cost.mjs`、`go-all.mjs`、`warm-all.mjs` | 清单各加一项 |
   | `test/` 的 `exit-glow`、`first-sight`、`split-models`、`travel` | 清单里加自己的地图 |
   | `docs/` 的 `CODEMAP.md`、`PROTOCOL.md`、`SUTRA-WORLD.md` 第 5 节 | 各一条 |

   改完跑 `node scripts/go-list.mjs`（重写 `public/go.js`）和 `node scripts/protocol-lock.mjs`（用法在档头）。
5. 自己写两个测试，照 `test/thaiforest.test.js`（路走得通、出口接得上）和 `test/thaiforest-scene.test.js`（面数、绘制次数、不挡路）。

## 验收

- `node --test test/<名>.test.js test/<名>-scene.test.js`：路走得通、面数、绘制次数。交出前跑 `npm run -s test:q`。
- `node scripts/build-stall.mjs <名>`：建的时候主线程一口气停多久。
- 画面用 `scripts/shot.mjs` 拍。整台机器同时只能开一个 Chrome，攒一批再拍。`scripts/shots/cost.mjs` 量每格毫秒。新旧要比快慢，用 `scripts/shots/pair.mjs`：同一次 Chrome 里轮流打开新、旧，1280×720（也能比场景里某一件开、关）；用法在档头。
- 照 `sutra/scene-rules.md` 第 7 节收尾。没有验的如实写出来。
