# 静山寺 · 五件样件近景返修

[下载本分支](https://github.com/amzzoo/temple/archive/refs/heads/codex/733-closeups.zip) 后可在此目录直接打开 compare.html，左右拖动分界线看新旧差别。也可看下面的同机位实拍。对照的是 Codex 自己两版，非 Claude 成片。

| 项目 | 模型三角形 | 基础绘制 | 本次变化 |
|---|---:|---:|---|
| [宝树](tree/model.js) | 6,986 / 280 | 3 / 1 | 叶片投影自带中脉与侧脉。远景几何不变。 |
| [宝池](pond/model.js) | 15,820 | 4 | 花瓣两端宽度不同，边缘内卷，纵向纹理在远处淡出。 |
| [帝释座及侧垫](throne/model.js) | 15,264 | 3 | 边饰、暗花与经纬纹。机位对准右侧坐垫。 |
| [北方天王宫](king-palace/model.js) | 41,768 | 3 | 肋拱、轮辐与莲形窗。正面相机后退以保留屋脊。 |
| [须弥山](sumeru-rock/model.js) | 33,414 | 4 | 三层透光云带，沿山腰分布。 |

## 对比

| 原版 | 新版 |
|---|---|
| ![宝树原版](tree/before.jpg) | ![宝树新版](tree/detail.jpg) |
| ![宝池原版](pond/before.jpg) | ![宝池新版](pond/detail.jpg) |
| ![帝释座及侧垫原版](throne/before.jpg) | ![帝释座及侧垫新版](throne/detail.jpg) |
| ![北方天王宫原版](king-palace/before.jpg) | ![北方天王宫新版](king-palace/front.jpg) |
| ![须弥山原版](sumeru-rock/before.jpg) | ![须弥山新版](sumeru-rock/front.jpg) |

[王宫斜侧](king-palace/side.jpg) · [云层细节](sumeru-rock/detail.jpg)

## 实现与边界

- 保留本目录 kit.js 与 detail.js，单件入口为各自 model.js 的 build(THREE)，树的远景用 build(THREE,true)。切换时调组的 userData.dispose()。与初版目录隔离。每件的 views 为眼点 XYZ、目标 XYZ、垂直视角。Chrome 测试 1120×700，使用相同环境、地坪和投影，数据不含背景、预览地坪和额外阴影通道。未测手机帧率。
- 叶脉、花瓣和坐垫均用局部坐标着色，按屏幕导数减弱远处细纹。云为现场生成的 128×128 透明度图和 48 片双面几何，共 96 三角形，静态，极端俯视仍可能看出分层。样件无外部纹理下载。
- [忉利天依据](../../docs/sutra/places/trayastrimsa.md)、[须弥山依据](../../docs/sutra/places/sumeru.md)。宝树的花果搭配、莲瓣纹样、垫面织纹、云形及宫顶均为设计。宫顶借鉴[埃洛拉佛教支提堂的带肋筒拱](https://smarthistory.org/the-multireligious-caves-at-ellora/)，从室内结构转用为外部屋面。史例不证明天王宫的真实建筑形制。

