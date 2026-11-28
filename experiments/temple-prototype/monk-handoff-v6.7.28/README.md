# 人物开发交接 V6.7.28 — 2026-11-27（ChatGPT）
关联 #168；基于已接受的独立实验 V6 commit 42efe354b27be3111701345e5ec18a7fe6e000ec。本分支是实验素材交接，不部署、不合并 main。维护者要求通过分支交接并保留文件记录。

## 已归档（与 V6.7.28 本地独立资源 Git blob SHA 逐项一致）
- assets/vat.rgba16f.gz — a5db188ef82f5acab13fc1f5f081a99c30c52a0d
- assets/monk-color.jpg — d365765ee637280e5b353c5a844c5453188820e9
- assets/uv.f32le — 74c3b3cde5d9af5c1464317f33256515b167d53e
- assets/indices.u16le — 7506240ab4fcee595c8284112ad09bdf2e6543c0
- assets/impostor-atlas.png — 4a550503532980a366f046d0924b4c5d75ca11b6

默认 1000 Mesh：1818 三角面、1189 顶点、65 骨骼、13 源动作；VAT 1024×258 RGBA16F little endian gzip，每帧3行、每顶点2 texel（位置、法线），共86帧；图集3072×1536，32列×16行、96px格，8方位×2俯角(10°/40°)，待机/走路/鞠躬/静坐 16/24/34/12 VAT帧、8/12/8/4图集帧；时长6.0416665/2.375/5/2.4秒。原始GLB SHA256 c15aa662c1b43271c216da162b6527a5748fb5de20a9c27750e3e805e136e784，1463476字节。

## 本次追加：核心文件全部已归档
原始 GLB、资源清单 manifest、烘焙工具、配置、依赖、验证脚本、实跑记录及 Three.js 渲染参考摘录均已归档，Git blob SHA 与本地原件一致：
- assets/monk-1000mesh.glb — a6ac11d42ee74db54ccccc8c85d62afe2054c21c
- assets/manifest.json — 933e8fcdcc3b443ad00361f37003b2ff1e52df97
- tools/bake_monk.py — 663a13dcf2846e486a6f9471dfce423a38a3927a
- tools/README.md — 04786789343c1078c1320a1133a0fb0a41c8ce2d
- tools/monk-bake-config.json — 2f3eec43b47d2d2ef444dfdd3ea3fc6521d9fa8a
- tools/requirements.txt — b52a56cbccb5634b2185818ee6c55a8ca7b3b952
- tools/verify_bake.py — 488845fa8542434af82d7446522d45decae0ba79
- tools/validation.txt — 473b266c076bc791d3a14f55ad898a3e2587818c
- reference/tripo-crowd-excerpt.js — 00d5328fbb0f95d8f7cd63163b9443414d96091a

完整场景 HTML V6.7.28、重新烘焙的示例二进制及对照图片仍在完整包 temple_monk_handoff_with_baker_v1.zip（会话附件及维护者文件库 Temple-monk-handoff-v6.7.28.zip），没有在本目录重复存储。新资源可按 tools/README.md 从原始 GLB 重新生成。原始素材许可待核对，公开部署前必须确认。渲染摘录依赖原场景，不是独立生产模块。

快速开始：
`python -m pip install -r tools/requirements.txt`
`python tools/bake_monk.py assets/monk-1000mesh.glb --out generated-monk`
`python tools/verify_bake.py generated-monk --reference assets`

## 实测边界与接续
独立 V6 已获维护者验收。V6.7.26 入口45/广场37 FPS 有正常启动未初始化Tripo的bug，不是新人物基线。V6.7.27 修复启动及计数；V6.7.28 增加近景60人+玩家上限、视锥剔除、实例上传限制、行走与动作时序。未做真实WebGL验收。烘焙工具本地实跑：86帧、512格，VAT最大坐标差0.00012207031，图集轮廓IoU 0.9852570059804624，贴图UV索引逐字节相同。静坐衣摆穿模、独立合掌、上香敲钟待做。
Codex 先读当前 main 的 CLAUDE.md/CONTRIBUTING.md/DECISIONS.md 和 #168；不要把大HTML或Base64送入上下文，不复制整个原型。用同源独立资源、GPU VAT+Instancing、动态方向图集、屏幕尺寸LOD迟滞和渐变（280ms）。保留真实人数、服务器权威、断线不画他人、demo明确标记。按同机同设置入口/广场0/60/200/1000人测 FPS/p95/draw calls/三角面/VAT/图集人数；不改业务协议。按项目规则独立实现分支/PR。

## V6.7.29 接续：远近景 LOD 逻辑实验（2026-11-27）
- `reference/monk-lod-v7.mjs`（commit `54fb4bbc73d5367344480a249848fa7c9632e906`）：独立纯 JS 参考模块，稳定 ID、29/23px 迟滞、280ms 可逆渐变、默认其他访客 VAT 60 + 自己；换入等待退场释放名额，降低上限时立即裁剪超额 VAT；断线/视锥外即时移除。使用同一屏幕噪声阈值互补遮罩。图集/VAT 取帧读 manifest，礼拜按一次性动作截断（最后烘焙帧，不循环到起始帧），行走仍循环。
- 17 项纯 JS 自测在 JS 运行时通过；测试 1000 名其他访客 + 玩家稳定时理论 112778 三角面（不含场景、阴影等其他 pass），不是 FPS。复跑命令见源码文件头；无 GPU 着色器编译/完整场景验收。输入只接受调用方已确认的具体访客；服务器 crowd 格子扣重和聚合绘制仍由正式模块负责，不生成虚假访客。未改已归档二进制、原型 HTML、#185 分支或 main。
- 下一步：窗口 3 在 #185 近景接入的基础上独立接入远景 atlas 实际渲染，验证正背面光照、方向、切换遮罩、真实人数和场景性能；本文件只提供 LOD/取帧逻辑，不是完整渲染器。

## V6.7.30 接续：动作实验
新增 `tools/pose_lab.py`、`tools/pose_preview.py`、`reference/pose-lab-template.html`、`reference/pose-preview-template.html`。原始 GLB 的两个静坐动作开头均已屈膝，使用 0.5s 平滑顶点插值连接待机，原动画播放至 2.5s，保持 1s，再逆向起身并回待机。A/B 各 7s；合掌候选从原礼拜 0.7s 提取，保持后回待机；另保留完整礼拜、原地行走和待机。候选尚未通过用户画面验收，顶点插值不是骨骼重新制作，衣摆穿模、手指姿态及脚底接触仍待处理。


### 维护者验收反馈（2026-11-27，2026-11-28 再确认）

- **Sit A 未通过**，打坐姿势歪。
- **Prayer 合掌候选未通过**，站姿歪。
- **Sit B 待验收**，维护者未明确通过。

正式版 [#185](https://github.com/amzzoo/temple/pull/185) 和 [#204](https://github.com/amzzoo/temple/pull/204) 保留了 V6 的 86 帧资源。正式 `sit` 使用 Sit A 的同一源动作 `站立到打坐，注意腰背头要直，不要弯，手放在`，从 2.5 秒起截取，烘焙为 12 帧 / 2.4 秒。维护者已确认线上使用这一坐姿，歪斜属于已有缺陷。V6.7.30 的 613 帧实验资源未接入正式版。[维护者更正](https://github.com/amzzoo/temple/issues/168#issuecomment-7237311222)

后续先校正直立站姿，再在骨骼层制作正直的静坐和合掌。从正面和侧面验收静态姿势，检查腰、背、头是否挺直及衣摆是否穿模，再制作过渡并重新烘焙。坐姿通过验收后，同步更新近景 VAT 和对应的远景图集，保留其他动作及既有渲染架构。Sit B 仍待维护者验收。[此前反馈](https://github.com/amzzoo/temple/issues/168#issuecomment-7237238290)

复现（在本目录，使用此前 Python 依赖）：
```sh
python tools/pose_lab.py assets/monk-1000mesh.glb --template reference/pose-lab-template.html --out pose-lab.html
python tools/pose_preview.py assets/monk-1000mesh.glb --template reference/pose-preview-template.html --out pose-preview.html
```
第一条生成独立 GPU VAT HTML；第二条生成不依赖 WebGL 的正面/侧面/背面逐帧对比 HTML。两个生成命令均已在本地运行。实验 VAT 613 帧，1024×1839 RGBA16F，约 14.4 MiB 解压数据，gzip 5,956,799 字节，不作为现有千人资源替换。CPU 预览已用 Chromium 实测加载、暂停、拖进度、动作及角度切换；WebGL2 上下文在测试环境无法创建，未验证 GPU 渲染或 FPS。生成的大 HTML 不进 Git，源代码与模板已归档。保持正式分支、原资源、协议不变。
