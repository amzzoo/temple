# 人物离线烘焙工具 v1（ChatGPT）

重建而非找回原脚本；无需 Blender、浏览器、GPU 或外部 API。适用于当前 Tripo 单网格 GLB。原 `assets/` 保留，`rebaked-example/` 是本次新生成的实际输出，未替换线上资源。

## 用法（在交接包根目录）

推荐 Python 3.11/3.12（Intel Mac 或 Linux 都可，需相应依赖可用）。

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r tools/requirements.txt
python tools/bake_monk.py assets/monk-1000mesh.glb --list-clips
python tools/bake_monk.py assets/monk-1000mesh.glb --out generated-monk
python tools/verify_bake.py generated-monk --reference assets
```

新输出目录必须不包含旧资源，避免覆盖。相同模型、配置可重复生成；不同依赖版本不保证逐字节相同。`--reference` 只用于相同模型与动画的对照，不适用于新模型。此工具离线运行，安装 Python 依赖时需网络或离线 wheel。

## 格式和配置

- GLB 2.0 读取顶点、法线、UV、索引、关节权重、逆绑定矩阵、动画 TRS。骨骼姿势按 LINEAR/STEP 采样，四元数球面插值，使用线性蒙皮。
- VAT 使用原布局 RGBA16F 1024×258，86 帧，每帧 3 行，每顶点位置及法线各一个 texel，空位为零。16/24/34/12 帧分别待机、走路、鞠躬、静坐。静坐源动作从 2.5s 开始只烘焙坐稳的部分；走路移除线性 +Z 根运动（0.543016 模型单位/s）。
- 动态图集 3072×1536，32 列×16 行，512 个 96×96 透明格。8 方位、10°/40° 两俯角、8/12/8/4 动作帧；75px/模型单位，脚部锚点 (48,84)，CPU 深度缓冲、双面三角光栅化、双线性采样和 2× 抗锯齿；光照与近景着色器相同。图集与旧图集非逐像素相同。
- 更换同结构 GLB 时先 `--list-clips`，复制调整 `monk-bake-config.json`，用 `--config` 传入新配置。核查朝向、尺度、根运动、动作片段、图集裁切、贴图色彩。不能盲用旧人物根运动参数。默认渲染器动作时长和纹理尺寸写死；新配置若改变时长，必须同步修改渲染器，正式模块应改读 manifest。
- 当前仅支持单 skinned mesh、单 indexed triangle primitive、JPEG 基础色、TRS、LINEAR/STEP、最多 1536 顶点（旧 shader 限制）。不支持 morph、压缩扩展、多材质、CUBICSPLINE；通用支持和新增动作需扩展脚本及渲染器。原始素材许可待核对。
- 不自动修衣摆穿模，也不创造上香/敲钟/独立合掌动作。新增动作要先在 GLB 或其他动画工具中制作，再扩充烘焙与渲染布局。循环末尾到开头和一次性动作停止由客户端逻辑处理。

## 验证

`validation.txt` 是本次实跑结果。所有资源哈希、86 VAT 帧、512 非空图集格、法线与索引通过；贴图、UV、索引与旧版逐字节相同。旧 VAT 顶点坐标最大差 0.000122；图集轮廓 IoU 约 98.5%。`comparison.png` 为实际生成图集抽样对照。新图集尚未在寺院 WebGL 运行验收，没有性能结论。不要据此跳过 #168 的场景测试。
