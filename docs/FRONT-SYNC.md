# 前端同步（#301）

仅一个发布网站 jingshan.org，复用现有私有 CI/部署；不要求 GitHub Pages。

私有端拉取公开 main 的固定 SHA，使用 Git 原生 diff --binary + apply --3way 同步自上次成功版本以来的 public 增量。public/shared/ 映射为 shared/，其余同路径；包含人物、动画、入口、规则和资源。只允许已知发布路径及普通文件，冲突或意外路径停止。不会执行公开代码，也不会合并公开 Git 历史到私有 main。

本地检查：`node scripts/sync-front.mjs --main`（仅拉取 Git 对象并在临时 index 验证，不改工作树）。同步 PR 创建由 frontend-sync.yml 自动完成，正常私有 CI、审核、部署沿用现有流程。仅冲突/测试失败时人工处理；不得自行跳过必要审核。成功同步时随 PR 更新 FRONT-SYNC.json。

启用前确认公开 main 审核保护、素材许可、私有测试和部署凭据隔离；私有仓库设置 FRONT_SYNC_ENABLED=true 及仅私有仓库 Contents/Pull requests write 的 FRONT_SYNC_TOKEN。使用 GitHub-hosted 临时 runner，每小时一次或手动运行；如果 hosted 额度不可用，保持关闭并选择已授权隔离执行环境，不新增费用。公开仓库不存私有凭据。正常自动合并仍取决于仓库规则及批准配置；当前未启用工作流或完成真实端到端同步。

## 私有 → 公开（`shared-sync`）

私有 main 的 `shared/` 一改，`scripts/front-sync.sh push` 就在 temple-front 开（或更新）分支 `shared-sync` 的 PR。审计（窗口1 Fable）核三件事：只动 `shared/`；每个档和私有那个提交（`Private-Sync:`）的 blob 一样；分支不落后公开 main。都对了才在公开侧合并。

私有改到前端也用到的名字时（例如地图的区块名，#514），这个 PR 单独合进去会让前端测试变红。2026-12-02 是这样处理的（#514、front#103、front#105）：
1. 前端的 PR 带上**一模一样**的 `shared/` 档（blob 相同），连同画面和测试一起改；最好在私有 PR 还开着时就开。
2. 审计核对前端 PR 里的 blob 和私有提交一样以后，先合前端 PR。
3. 再核一次公开的 `shared/` 和私有一致，然后关掉 `shared-sync` 的 PR。

不要为了让同步 PR 变绿，去公开侧改 `shared/` 的内容；也不要合 CI 红的 PR。
