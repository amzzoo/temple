# 访客僧衣褶纹试验，未采用

本地 Chrome 默认游玩距离下，佛光寺与兜率天的下摆出现明暗褶纹，但轮廓没有变化，行走时显得太规则，远看接近条纹。肩背和腰间改善有限。只保留试验分支，不进正式站。

[四分律比丘戒本 T1429 众学法](https://cbetaonline.dila.edu.tw/zh/T22n1429)要求齐整着衣，未指定衣褶图案。对照[泰国政府网的僧团背面实拍](https://thailand.go.th/event-detail/Event-PH-012)、[行走中的橙色僧衣](https://unsplash.com/photos/man-in-orange-robe-standing-in-front-of-people-during-daytime--LWbWxoG1JE)和[大都会艺术博物馆的犍陀罗造像](https://www.metmuseum.org/art/collection/search/646117)，只借鉴受力方向、腰部收束与垂落关系。不同地区、时代和雕刻手法不能互相替代。未改变角色穿法。

两处的访客由 pilgrims.js 调用 monk-vat.js。使用原版近景顶点动画第 86 帧的坐标附着褶纹，保留模型原色。新效果增加一次顶点纹理读取和逐像素计算，没有新增绘制。每组在一次渲染回调中切换材质权重，坐姿临时修改本地访客的坐姿标记，行走使用 W。三个动画起始帧分别确认是 86、16、74。960 × 540，六组 WebGL 错误码均为 0。每组绿色通道差超过 8 级的像素只有 200 至 305 个。截图脚本为 scripts/shots/robe.cjs。基线是 #803 的 monk-vat.js，其余场景使用 f7cd8dd，仅比较人物。

| 原版 | 试验 |
| --- | --- |
| ![foguang idle 原版](img/robe-foguang-idle-before.jpg) | ![foguang idle 试验](img/robe-foguang-idle-after.jpg) |
| ![foguang walk 原版](img/robe-foguang-walk-before.jpg) | ![foguang walk 试验](img/robe-foguang-walk-after.jpg) |
| ![foguang sit 原版](img/robe-foguang-sit-before.jpg) | ![foguang sit 试验](img/robe-foguang-sit-after.jpg) |
| ![tushita idle 原版](img/robe-tushita-idle-before.jpg) | ![tushita idle 试验](img/robe-tushita-idle-after.jpg) |
| ![tushita walk 原版](img/robe-tushita-walk-before.jpg) | ![tushita walk 试验](img/robe-tushita-walk-after.jpg) |
| ![tushita sit 原版](img/robe-tushita-sit-before.jpg) | ![tushita sit 试验](img/robe-tushita-sit-after.jpg) |
