# 静山寺 · 加一个新动作

什么时候读：加新动作（供奉、物件旁的动作、原地动作）之前。协议细节见 `docs/PROTOCOL.md`，文件在哪见 `docs/CODEMAP.md`。

<!-- 原样搬自 CLAUDE.md「## 加一个新动作（例如"供花"）」（2026-12-02，#457，基线 3726b05）；文字没改 -->

## 加一个新动作（例如"供花"）

1. `shared/rules.js` 的 `ACTIONS` 加一行，例如 `flower: { kind: 'offering', cooldown: 60_000, ttl: 30 * 60_000, slots: 24, perPerson: 1, near: 'flowerstand' }`。
   要站在物件旁边才能做的，在 `shared/world.js` 的 `buildWorld()` 里加物件（`objects`：位置、reach）和它的占地（`blocks`）；原地就能做的不写 `near`。
   再加 `ui: { icon, key, slash }`：图标、默认快捷键（不能和别的重复）、英文斜杠命令。`npm test` 会检查。
2. `shared/room.js` 不用改：它按 `kind` 通用处理。
3. `public/scene3d/temple.js` 的 `MODELS` 加一个画花台的函数（键和 `WORLD.blocks` 一样）。点一下就会去做 `near` 是它的那个动作，不用另外接。
4. `public/i18n.js` 每种语言加 `a_flower`、`mine_flower`、`full_flower` 等词条，以及斜杠别名 `sl_flower`（例如 `'供花|花'`，同一种语言里不能和别的命令重复）。`npm test` 会检查有没有漏。
5. `public/app.js` 的 `Act` 加一行。底栏已经有 5 个按钮（念珠在 #211 取消了，PROTOCOL 22），新的供奉建议放进"供奉"面板，或者只能点场景里的物件。

## 画面上点得到的东西（3D）

（amzzoo/temple#368 #360，维护者 2026-12-04 实景反馈：绕塔、扫把看得到、点得到，却没有手指）

- 只有一份清单：`public/scene3d/index.js` 的 `targetAt(x, y)`。滑鼠指到变手指（`hit`）和点一下（`tapAt`）都用它。不在动作表的东西（例如扫地、绕塔）加进 `targetAt`，不要在 `tapAt` 或 `hit` 另写一份：以前就是两份清单，结果漏了绕塔。
- 画得很细的东西（几公分粗的柄、桩、扁石头）要加一个不画的点击框，例如 `public/scene3d/sweep.js` 的 `PICK`、`public/scene3d/circuit.js` 柱子周围的框。只算画出来的形状的话，离镜头十几米就只剩两三个像素，真的滑鼠指不到。
- temple-front 的 `npm run smoke` 会用真的滑鼠事件，逐格对照手指和点一下。新类别的东西要能被它试到（规则表的物件会自动试到）。
- 线上验收用真实滑鼠的位置：在目标周围多试几个点，并试远、中、近几种距离，不能只瞄投影中心。
- **先确认页面是最新版，再判断「线上坏了」**：#368 那次扫把没有手指，维护者 10:56 确认是开着的旧页面没刷新，不是程式的问题（1前端当时写的「太细、指不到」是错的，已撤回）。看页面的 `/r/<P>/` 和首页里的一样不一样（页面 `<script>` 的网址，开发者工具里看得到），不一样先刷新再试。只改前端的部署不重启服务、旧页面不断线，所以长期开着的页面会一直是旧版；#330 加了「有新版本，点一下刷新」的横幅（temple-front `public/reload-mark.js` 的 `createVersionWatch`）。
