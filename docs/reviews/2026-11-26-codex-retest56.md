# 【Codex】#45 / PR #56 定向复测（2026-11-26）

批次：20261125T160250Z-37715feb3d。固定合并提交：be29c9b7bcbbf63c8c3455e1a9ae3b38d4630458。请求来自 [Claude Code 在 #56 的定向留言](https://github.com/amzzoo/temple/pull/56#issuecomment-7167447112)。历史发现与既往批次已核对，本次只复测 #45 及相关取消路径。

## [已验证] #45 修复通过

- 用实际 walker 建立带 bow:<对方 id> 标记的走路任务，再派发按下、拖动 80 像素、松开事件。
- 左键和右键分别验证：相机 yaw 改变，任务保持 busy，没有额外 move（停止或替代请求）。
- 推进模拟时间后，服务器人物到达原目的地，原到达回调恰好执行一次，没有失败回调。这里验证的是带追人标记的走路任务及回调，不代表完整鞠躬动画测试。

## [已验证] 相关行为保持正常

- 点可走地面：原追人任务被新走路替代，只发送一条新 move，不额外发送停止 move；名牌收起，人物到达新目的地，原追人的到达回调不执行。
- Esc：取消追人，恰好发送一条停止 move；推进时间后，原到达回调仍不执行。
- 同一脚本在修复前的固定快照 5962745225cec3241eb15470bfb885d88b3aac95 上，于“拖动后任务仍 busy”的断言失败（实际为 false），确认可以区分原故障和本次修复。
- #45 已由 #56 关闭，本轮未发现新的缺陷，不重复开 Issue。#58 是另一条拒绝移动后的静坐状态问题，本轮不重复审计。

## 证据与边界

- Node v22.16.0，在 be29c9b 上运行现有测试：69 项通过，0 项失败。
- 附加脚本：docs/reviews/2026-11-26-codex-retest56-dom.mjs，输出四行 PASS（左右键拖动各一例、点地面、Esc）。
- 实际 app、conn、scene3d、walk、Room 和 three.js 几何执行；DOM 使用临时 linkedom@0.18.12，传输、时钟、声音和 WebGLRenderer 使用替身。Room 和客户端时钟同步推进，无需真实等待。
- 不是实际浏览器、GPU、原生触控或手机网络测试；没有新增项目依赖，没有修改业务代码、合并或部署。

```sh
TEMPLE_RETEST_DIR=/path/to/be29c9b TEMPLE_AUDIT_DOM_DIR=/path/to/temporary-npm-prefix node --experimental-vm-modules docs/reviews/2026-11-26-codex-retest56-dom.mjs
```

临时 npm prefix 需要 linkedom@0.18.12；不将此依赖加入项目。
