# 桑奇与阿旃陀的树冠透光

[基线 1e637ea](https://github.com/amzzoo/temple/commit/1e637eaef7bb8e1c6f018444d60444466654a5e5) · 独立分支，未上线。建议保留为候选。桑奇入口右侧榕树的外缘和下层叶簇更清晰，往前走后树退到画面边缘，收益变小。阿旃陀前行约十米时，右侧树下原来相连的暗块能分出叶簇。保留树荫，未改曝光、相机、树位、地表或建筑。

|位置|改动前|改动后|
|---|---|---|
|桑奇入口|![原图](img/transmit-sanchi-start-before.jpg)|![树冠透光](img/transmit-sanchi-start-after.jpg)|
|桑奇前行|![原图](img/transmit-sanchi-walk-before.jpg)|![树冠透光](img/transmit-sanchi-walk-after.jpg)|
|阿旃陀入口|![原图](img/transmit-ajanta-start-before.jpg)|![树冠透光](img/transmit-ajanta-start-after.jpg)|
|阿旃陀前行|![原图](img/transmit-ajanta-walk-before.jpg)|![树冠透光](img/transmit-ajanta-walk-after.jpg)|

## 参考依据

- 桑奇对照 [Prabhat Khabar 现场图](https://www.prabhatkhabar.com/life-and-style/travel/mp-tourism-sanchi-stupa-unesco-world-heritage-site)与 [Manorama 旅行配图](https://img-mm.manoramaonline.com/content/dam/mm/mo/travel/travel-news/images/2024/6/10/mp-travel.jpg?h=583&w=1120)。现代照片里树冠下部较暗，边缘仍有零散受光的叶簇。根据[塔门与场地考据](../sutra/places/sanchi.md)，浮雕有树座题材，公元一世纪山上的树种、位置仍属设计。没有照搬当代草坪和树位。
- 阿旃陀沿用[上轮测量和实景资料](https://github.com/amzzoo/temple/blob/436a9d8815f3e0a61b296d3c72f0aea22898a6e3/docs/research/canopy-area.md)。[Sahapedia 河谷照片](https://www.sahapedia.org/ajanta-the-hinayana-mahayana-transition)与[旅行实拍](https://www.travel-notes.org/ajanta.html)用于判断雨季树冠的色阶。[第 19 窟的芒果雕刻](../sutra/places/ajanta.md)无法确定五世纪谷内树种分布。本轮只处理原模型已有的芒果树和榕树。

## 处理与限制

借鉴[祇园精舍的外向法线及逆光透色](../../public/scene3d/jeta-trees.js)。两地已有叶簇法线、随高度衰减的顶点色和逆光增亮，沿用这些设置。将桑奇榕树和菩提树、阿旃陀芒果和榕树的材质单独接入[共用着色器](../../public/scene3d/crown-light.js)，避免影响竹、草、枯叶、柚木、远树。

第一轮根据叶簇朝向补透射和半球光，朝阳但被遮挡的叶簇依旧发黑。第二轮利用现有阴影结果和太阳原色估算阳光可见度，遮挡越强的下层叶簇越能分到天空散射光。新增的透射直射光受阴影约束，正面日照充足处保持原亮度。使用两景单一平行光的假设，散射强度为美术参数，未做逐叶厚度测量。桑奇天空前的薄片状枝叶轮廓在改动前已经可见，材质变化无法消除它。

不增加几何体、纹理或阴影贴图采样。增加一个树冠材质变体和片元计算。未实测手机帧率、编译耗时或其他 GPU。

## 本机验证

桌面 Chrome 960 × 540，hour=12，保留各景本身的太阳方向。默认入口，按 W 4.1 秒后再取样。脚本在同一次渲染回调中先关、再开新增的两个光照项，读取画布。变动像素取编码前绿色通道绝对差值大于 8，只表示影响范围。各对前后绘制调用及三角形数相同。

|位置|坐标 x, z|变动像素|绘制调用|三角形|
|---|---|---:|---:|---:|
|桑奇入口|6.12, 77.95|69157|38|120624|
|桑奇前行|6.12, 68.09|56384|41|125102|
|阿旃陀入口|85.14, 8.53|24377|37|169774|
|阿旃陀前行|75.39, 8.53|32401|37|169774|

四对图的 WebGL 错误码均为 0。另用 390 × 844 触屏模拟视口直接加载原始分支代码，未注入比较开关。两景 WebGL 错误码均为 0。场景、地图和首次进入测试 33 项通过。复测需本机 Chrome、playwright-core 和项目资源，设置 CHROME 指向浏览器可执行文件。

```sh
node scripts/shots/transmit.cjs . /tmp/leaves
node scripts/shots/transmit.cjs . /tmp/leaves-smoke smoke
node --test --test-concurrency=2 test/{sanchi,sanchi-scene,ajanta,ajanta-scene,first-visit}.test.js
```

