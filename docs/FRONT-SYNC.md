# 公开前端 → 私有项目增量同步（#301）

初始同步点是公开仓库根提交 cb73fbd8（私有来源 a1026b35），记录在 FRONT-SYNC.json。脚本仅处理已存在的普通渲染/贴图文件，逐一核对旧公开 blob、目标私有 blob 与新公开 blob。不覆盖有私有改动的文件，不允许新增、删除、改类型、越权路径；任何需要适配的 public/ 改动阻断整批。入口、共享规则、人物动画资源及几何缓存等先人工集成。公开仓库的 CI、测试、文档等不进入私有项目。无 public 变化时不生成 PR。

## 本地 dry-run（默认不写入）
```sh
node scripts/sync-front.mjs --main
node scripts/sync-front.mjs --source <已审核合并的完整公开SHA>
```
脚本只取公开 Git 对象，不 checkout 或执行公开代码。源 SHA 必须在公开 main 的历史上，并且是上次同步点的后代。显式 --source 是信任方的审核输入，不代表脚本验证了人的批准记录。--main 自动模式依赖公开 main 的真实审核保护。两种模式都不把公开历史合进私有仓库。

## 自动提出 PR
工作流 frontend-sync.yml 每小时检查（另有手动入口），默认不执行 runner：FRONT_SYNC_ENABLED 未设或不是 true 时跳过。启用前由维护者确认公开 main 具有可信审核和必需 CI、授权确认、以及私有 CI 与部署凭据隔离。必须使用独立可信的临时 GitHub-hosted runner；不借用现有常驻 test/deploy runner。私有 hosted 额度尚可能不足，未经批准不增加费用或启用。

需要独立、仅本私有仓库的 FRONT_SYNC_TOKEN（contents/pull requests write；不授予 admin、secrets、workflows 或公开仓库权限），由维护者在私有 Actions Secrets 配置。仅使用 GitHub 默认工作流 token 创建的 PR 不应被假定会自动触发后续 CI。凭据只用于创建同步分支和 PR；公开端没有任何私有凭据。工作流不执行公开代码，不直接推 main，不改已有分支，且不自动合并。仍按现有私有仓库批准、最新 CI 及部署流程执行；尚未核验自动合并权限和 runner 隔离，不能绕过。

异常时停止，保留日志；已有分支但无 PR 时人工核对，禁止 force push。冲突、未允许的文件、授权变化需单独适配；成功适配后由可信维护者在同步 PR 更新同步点。不要在用户正在工作的目录执行 --apply；它仅允许 clean 的 sync/front-完整源SHA 分支。私有 main 若在同步过程中移动，按普通 PR 重新核对。无意外修改才提交。

当前实现为最小单向增量同步，不包含自动反向发布、自动批准或自动合并。它不是完整安全扫描，不验证视觉、授权或所有模块依赖。实际自动化验收需完成隔离、仓库设置及一次可信端到端同步。
