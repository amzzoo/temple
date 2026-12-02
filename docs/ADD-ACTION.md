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
