# 前端同步（#301）

仅一个发布网站 jingshan.org，复用现有私有 CI/部署；不要求 GitHub Pages。

私有端拉取公开 main 的固定 SHA，使用 Git 原生 diff --binary + apply --3way 同步自上次成功版本以来的 public 增量。public/shared/ 映射为 shared/，其余同路径；包含人物、动画、入口、规则和资源。只允许已知发布路径及普通文件，冲突或意外路径停止。不会执行公开代码，也不会合并公开 Git 历史到私有 main。

本地检查：`node scripts/sync-front.mjs --main`（仅拉取 Git 对象并在临时 index 验证，不改工作树）。同步 PR 创建由 frontend-sync.yml 自动完成，正常私有 CI、审核、部署沿用现有流程。仅冲突/测试失败时人工处理；不得自行跳过必要审核。成功同步时随 PR 更新 FRONT-SYNC.json。

启用前确认公开 main 审核保护、素材许可、私有测试和部署凭据隔离；私有仓库设置 FRONT_SYNC_ENABLED=true 及仅私有仓库 Contents/Pull requests write 的 FRONT_SYNC_TOKEN。使用 GitHub-hosted 临时 runner，每小时一次或手动运行；如果 hosted 额度不可用，保持关闭并选择已授权隔离执行环境，不新增费用。公开仓库不存私有凭据。正常自动合并仍取决于仓库规则及批准配置；当前未启用工作流或完成真实端到端同步。

## 私有仓库的测试拷贝（公开 → 私有）

同步只搬 `public/` 和 `shared/`，不搬 `test/`。私有仓库有几份前端测试的拷贝（例如 `test/monk-lod.test.js`、`test/monk-vat.test.js`）。前端 PR 改了这些测试测的行为时，同步 PR 的私有 CI 就会红（#358、#492、#571）。处理办法：
1. 前端 PR 合并前，先查私有仓库有没有同名的测试：`git -C <私有> ls-files test/ | grep <名字>`。
2. 有的话，先比对私有拷贝和前端改之前的版本（忽略行尾）。逐字相同，就把前端的新版放进同步 PR 的分支（`front-sync`），在私有仓库跑过 `npm run -s test:q` 再推，不用另开 PR。不相同，说明私有那份有自己的断言，要逐条合并，不能整份覆盖。
3. 私有拷贝要能在新旧两版前端上都通过的，照 #358 的做法写成两版都成立的断言。

## 同步 PR 不自动合的时候（公开 → 私有）

`scripts/front-sync.sh merge` 只合三种条件都满足的同步 PR：CI 成功、没有删档、改到的档都在白名单里（同一支脚本的 `allowed()`，#318）。`public/app.js`、`conn.js`、`watch.js`、`httpwatch.js`、`reload-mark.js`、`i18n.js` 故意不在白名单里：CI 绿了也会一直开着，Actions 的记录里会写「留给人看」。这时由前端 PR 的作者合：
1. 核对同步分支里每个改到的档和前端 main 的 blob 一样：`git rev-parse <前端 main>:public/<档>` 对 `git rev-parse origin/front-sync:public/<档>`。
2. 有 Codex 等评审意见，先查是不是已经在这一版修好了（例如 #587 那条是旧提交的，front#132 修了）。没修好的照 CLAUDE.md 逐条查证。
3. 查 CI（`gh pr checks`），**另外一条命令**再合：`gh pr merge <N> --merge --match-head-commit <完整 40 位 SHA>`。短 SHA 会被 GitHub 拒绝。合了以后照下面「部署后的线上检查」做。

前端在 `public/` 最上层加了新的 `.js`：私有的 `server/static-routes.js` 要加一行路由（最上层不照目录列，`scene3d/` 才照目录列），不然线上 import 404、整个画面起不来。私有测试 `test/scene3d.test.js` 会查到（同步 PR 的 CI 红）。能放进已有的档就放（#330、#588 都这样做），同步 PR 就不用另外改私有的档。

## 私有 → 公开（`shared-sync`）

私有 main 的 `shared/` 一改，`scripts/front-sync.sh push` 就在 temple-front 开（或更新）分支 `shared-sync` 的 PR。审计（窗口1 Fable）核三件事：只动 `shared/`；每个档和私有那个提交（`Private-Sync:`）的 blob 一样；分支不落后公开 main。都对了才在公开侧合并。

私有改到前端也用到的名字时（例如地图的区块名，#514），这个 PR 单独合进去会让前端测试变红。2026-12-02 是这样处理的（#514、front#103、front#105）：
1. 前端的 PR 带上**一模一样**的 `shared/` 档（blob 相同），连同画面和测试一起改；最好在私有 PR 还开着时就开。
2. 审计核对前端 PR 里的 blob 和私有提交一样以后，先合前端 PR。
3. 再核一次公开的 `shared/` 和私有一致，然后关掉 `shared-sync` 的 PR。

不要为了让同步 PR 变绿，去公开侧改 `shared/` 的内容；也不要合 CI 红的 PR。

## 部署后的线上检查和截图

同步 PR 合并、部署成功后，用 `curl -s https://jingshan.org/ | grep -o '/r/[a-z0-9]*/app.js'` 拿到新的版本路径，再看这次改的档里有没有新的代码，确认上线的是新版，然后才做真浏览器检查。

真浏览器连线上也要**带测试票**（`docs/OPERATIONS.md`「测试 / 维护标识」），不然会被算进公开人数（#344 2026-12-04 15:36 那次就没带）。开页面之前用 `node scripts/badge.mjs --ssh ubuntu@<网站机> --key <钥匙路径> --kind test` 签一张，写进 `sessionStorage` 的 `js_badge`：Playwright 用 `addInitScript`；直接用 CDP 的脚本在 `Page.navigate` 之前送 `Page.addScriptToEvaluateOnNewDocument`。只写一次（例如另设一个记号），重新载入时别再写已经用掉的票。画面上自己的名牌旁边有「测试」小字、首页人数不算自己，就是带上了。

截图不进 main。放在私有仓库的 `shots/<Issue 号>` 分支，档案放在根目录（已有 `shots/74`、`shots/111`、`shots/360`、`shots/367`、`shots/368`），没有这个分支就先从 main 开一个。用 contents API 传，不用切换工作树：

```bash
base64 -w0 x.png > b64.txt
printf '{"message":"shots: #74 …","branch":"shots/74","content":"%s"}' "$(cat b64.txt)" > put.json
gh api -X PUT repos/amzzoo/temple/contents/<档名>.png --input put.json
```

报告里这样引用：`![](https://github.com/amzzoo/temple/blob/shots/74/<档名>.png?raw=true)`。分支名是 `shots/74`，**不是** `shots` 分支下的 `74/` 资料夹，写错的话 API 会回 404 "Branch shots not found"（2026-12-04 #74 碰到过）。
