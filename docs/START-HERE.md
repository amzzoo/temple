# 从这里开始（新接手的模型或人，只有这一页）

## 这是什么

一座线上山寺，https://jingshan.org 。访客共用一座寺，看得到彼此，不能聊天。服务器是唯一的事实来源，画面只画它确认过的东西。那烂陀寺、竹林精舍、山水寺院以外，还有须弥山、六欲天、祇园、莫高窟等依经或依遗址做的地方，一处一张地图。没有框架，没有打包：Node + `ws`，浏览器直接载入 `public/` 的模块和 three.js。

## 跑起来

`npm install`，`npm start`，打开 `http://localhost:3000/?enter&go=yama`（`go=` 后面是地图名，不写就是那烂陀寺）。常用命令和网址参数在 [`CLAUDE.md`](../CLAUDE.md)「常用命令」。

## 规则在哪

1. **动手前只必读 [`CLAUDE.md`](../CLAUDE.md)**：诚实原则、画面要求、授权边界。它的「按需阅读」写明做哪件事之前读哪份，其余用到再读。
2. 找程序：[`CODEMAP.md`](CODEMAP.md)，搜档名，不用通读。找文档：[`README.md`](README.md)。分工、合并：[`CONTRIBUTING.md`](../CONTRIBUTING.md)。
3. 进度和讨论在 GitHub Issue。经典场景的总目录是 #668。

## 你要做哪件事

| 事 | 先读 | 做在哪 |
|---|---|---|
| 给现有的场景或模型做另一版 | [`COMPARE.md`](COMPARE.md) | 只加 `experiments/<编号>-<短名>/` |
| 加一处场景 | [`SUTRA-WORLD.md`](SUTRA-WORLD.md)、[`sutra/finish.md`](sutra/finish.md) 的核对表 | 见下 |
| 改布局、尺寸 | 那一处的 `docs/sutra/places/<名>.md` | `shared/<名>.js`，画面跟着它读 |
| 改协议、服务器、部署 | CLAUDE.md「按需阅读」列的那份 | |

## 加一处场景

1. 查依据，写 `docs/sutra/places/<名>.md`，每条标经、论、史或设计。尺度照 [`sutra/scale.md`](sutra/scale.md)，光照 [`sutra/light.md`](sutra/light.md)。
2. `shared/<名>.js`：地图、可走范围、高度。尺寸只写在这里。
3. `public/scene3d/<名>-scene.js`：输出 `buildScene({ scene, renderer, lowPower, first, signal })`，回传 `{ update(tms, focus), dispose() }`。镜头、走路、访客由 `realm.js` 管，不用写。先找现成的：`foguang-kit.js`（构件）、`finish.js`（倒角、压暗、纹理）、`near-far.js`（远近两档）、`warm.js`（先后出现）。
   Blender 脚本和原始模型放 `art/` 或 `scripts/`，网站用的模型放 `public/models/`。
4. 登记。现在要改这些地方：`shared/rules.js`、`server/main.js`、`server/static-routes.js`、`public/app.js`（`REALMS`、`NEXT`）、`public/index.html`、`public/i18n.js` 和 `place-title.js`（各种语言）、`scripts/build-stall.mjs`、`scripts/protocol-lock.mjs`、`scripts/shots/cost.mjs`，以及从邻近地图走过来的出口。`PROTOCOL` 加 1，再跑 `node scripts/go-list.mjs`。照最近一处（搜 `thaiforest`）抄。

## 验收

- `node --test test/<名>.test.js test/<名>-scene.test.js`：路走得通、面数、绘制次数。交出前跑 `npm run -s test:q`。
- `node scripts/build-stall.mjs <名>`：建的时候主线程一口气停多久。
- 画面用 `scripts/shot.mjs` 拍。整台机器同时只能开一个 Chrome，攒一批再拍。`scripts/shots/cost.mjs` 量每格毫秒。
- 对照 `sutra/finish.md` 的表。没有验的如实写出来。
