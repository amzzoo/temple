# 桑奇南门 · 四狮简版

[本轮要求](https://github.com/amzzoo/temple/issues/733#issuecomment-8236035436)沿用 S3 背向坐姿。南门狮柱头依据[题材摘录](https://github.com/amzzoo/temple/issues/733#issuecomment-8235045917)。沿用方承板，底面 0.69 米见方，高 1.37 米，近景面数约为[阿育王柱版](ashoka.md)的 49.5%。 眼睑、嘴部和鬃毛均为设计推演。狮身、爪与承座同色。近景用起伏截面和 WebGL 法线表现贴颈波纹，导出普通 glTF 时需烘焙细纹。远景省略眼睑、细纹。

从 lion.js 导入 build(THREE) 和 buildFar(THREE)，同目录保留 carving.js。原点在底面中心。近远景按实例展开分别为 1,468 / 292 三角面。独立样件，未改网站。

![正面](lion-front.jpg)
![斜侧](lion-side.jpg)
![远版](lion-far.jpg)
