# 人物开发交接 V6.7.28 — 2026-11-27（ChatGPT）
关联 #168；基于已接受的独立实验 V6 commit 42efe354b27be3111701345e5ec18a7fe6e000ec。本分支是实验素材交接，不部署、不合并 main。维护者要求通过分支交接并保留文件记录。

## 已归档（与 V6.7.28 本地独立资源 Git blob SHA 逐项一致）
- assets/vat.rgba16f.gz — a5db188ef82f5acab13fc1f5f081a99c30c52a0d
- assets/monk-color.jpg — d365765ee637280e5b353c5a844c5453188820e9
- assets/uv.f32le — 74c3b3cde5d9af5c1464317f33256515b167d53e
- assets/indices.u16le — 7506240ab4fcee595c8284112ad09bdf2e6543c0
- assets/impostor-atlas.png — 4a550503532980a366f046d0924b4c5d75ca11b6

默认 1000 Mesh：1818 三角面、1189 顶点、65 骨骼、13 源动作；VAT 1024×258 RGBA16F little endian gzip，每帧3行、每顶点2 texel（位置、法线），共86帧；图集3072×1536，32列×16行、96px格，8方位×2俯角(10°/40°)，待机/走路/鞠躬/静坐 16/24/34/12 VAT帧、8/12/8/4图集帧；时长6.0416665/2.375/5/2.4秒。原始GLB SHA256 c15aa662c1b43271c216da162b6527a5748fb5de20a9c27750e3e805e136e784，1463476字节。

## 本地已完成但需补传
原始 GLB、工具 bake_monk.py / verify_bake.py、配置/依赖、完整场景 HTML V6.7.28、渲染参考摘录及重新烘焙结果，均在完整包 temple_monk_handoff_with_baker_v1.zip（会话附件）。不能把本记录当作这些文件已上传。原始素材许可待核对。完整包可由维护者或本地 Codex 追加至此分支；不得默认加载高模。后续追加文件更新本清单。

## 实测边界与接续
独立 V6 已获维护者验收。V6.7.26 入口45/广场37 FPS 有正常启动未初始化Tripo的bug，不是新人物基线。V6.7.27 修复启动及计数；V6.7.28 增加近景60人+玩家上限、视锥剔除、实例上传限制、行走与动作时序。未做真实WebGL验收。烘焙工具本地实跑：86帧、512格，VAT最大坐标差0.00012207031，图集轮廓IoU 0.9852570059804624，贴图UV索引逐字节相同。静坐衣摆穿模、独立合掌、上香敲钟待做。
Codex 先读当前 main 的 CLAUDE.md/CONTRIBUTING.md/DECISIONS.md 和 #168；不要把大HTML或Base64送入上下文，不复制整个原型。用同源独立资源、GPU VAT+Instancing、动态方向图集、屏幕尺寸LOD迟滞和渐变（280ms）。保留真实人数、服务器权威、断线不画他人、demo明确标记。按同机同设置入口/广场0/60/200/1000人测 FPS/p95/draw calls/三角面/VAT/图集人数；不改业务协议。按项目规则独立实现分支/PR。
