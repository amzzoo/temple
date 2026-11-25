# 【Codex】#44 / PR #54 定向复测（2026-11-25）

批次：20261125T155244Z-bdc104b1f4。固定提交：fd9f9ced7511f146d65f28de88ad538c08c637a2（#54 已合并）。

## [已验证] 原始 #44 场景修复通过

- 开始静坐后，注入过时的本人 ev:state sitting:false，本地 Med.on 仍为 true，新的静坐不会被旧回音误停。
- 再点击可走地面，move 被 Room 接受，服务器 sitting=false，Med.on=false、body.med 移除、计时器被清除。
- 该移动路径不额外发 state 请求。正常路径的行为符合本次修复设计。

## [已验证｜P2] 新边界：move 被拒绝时静坐状态不一致

跟踪 Issue：[#58](https://github.com/amzzoo/temple/issues/58)。这是独立的拒绝路径，不重复上报 #44 原有计时继续问题。

复现：
1. 通过真实客户端 send() 在同一秒内发送四条合法 move，确认 Room 接受；没有直接改计数器。
2. 开始静坐。
3. 点击可走地面发送第 5 条 move。app.js 先 endMed(false,true)，本地显示出定、移除计时和 body.med，不另外发 state:false。
4. Room 按 MOVE_PER_SEC=4 拒绝第 5 条 move，回 no:move reason:rate，拒绝路径不改变 p.sitting。
5. 最终 Med.on=false、body.med 已移除，但服务器和客户端人物 sitting=true。

影响：本地计时/提示和权威静坐状态脱节。send() 注释假定服务器一定随 move 起身，但拒绝路径不满足这个前提。

建议：Claude Code 保留“防止旧状态回音误停新静坐”的修复，同时处理 move 被拒绝/发送失败时的状态同步。可以保留移动意图就取消本地计时的设计，但需要使服务器状态最终一致；由实现方选择符合既有规则的方式，不能直接重新依赖任意 sitting:false 回音。

验收应至少覆盖：正常移动、过时状态、限流拒绝移动；另外建议覆盖阻挡拒绝和发送失败。本轮只实测限流拒绝，没有把其他建议场景写成已验证故障。

## 证据与边界

- Node v22.16.0，fd9f9ce 的现有 69 项测试全部通过。
- 真实应用入口、conn、scene3d、walker 与 Room 参与执行；DOM、WebSocket 传输、计时器、声音和 WebGLRenderer 为模拟替身。
- 通过四条实际合法请求复现限流，没有直接设置 moves 数组。
- 复现脚本：docs/reviews/2026-11-25-codex-retest54-dom.mjs。首段 PASS 表示原场景修复通过；第二段 REPRODUCED 表示新边界仍存在。
- 不是浏览器/GPU/手机实测；没有更改业务代码、合并或部署。原 #44 保持修复状态，新边界由 #58 单独跟踪。

~~~sh
TEMPLE_RETEST_DIR=/path/to/fd9f9ce TEMPLE_AUDIT_DOM_DIR=/path/to/temporary-npm-prefix node --experimental-vm-modules docs/reviews/2026-11-25-codex-retest54-dom.mjs
~~~

临时 npm prefix 需要 linkedom@0.18.12，与原审计脚本使用的模拟库一致，不加入项目依赖。
