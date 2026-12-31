# H12 · 兜率天四十九重宝宫的一重

按项目《观弥勒菩萨上生兜率天经》场景设定保留四十九重与宝栏意象。十六开间、拱廊、挑梁、菱格栏心、莲托柱头和底部放射梁是设计推演。只做单重，沿用场景的逐层位置、旋转和收分。

![一重俯看](full.jpg)
![栏楯](rail.jpg)
![仰看底面](under.jpg)

| 现有近景 | 新近景 | 新中景 |
| --- | --- | --- |
| ![原](original.jpg) | ![近](near.jpg) | ![中](medium.jpg) |
| 1,424 面 | 32,272 面 | 7,248 面 |

[model.js](model.js) 导出 tier(F, fin, level)。F 为场景现有的 tushita-forms 模块。level 取 hero、medium 或 far，远景直接调用原版十二分段简模，588 面。每档返回一份可实例化的 BufferGeometry，保留 position、normal、color、shine。可接原来的 smooth、mat.mani 与 storey。建议仅对离相机最近的一重启用近档。上部和低功耗路径沿用原版。

近中档从 F.tier(fin,16,true) 的末端替换栏杆和望柱。如果上游改变几何排列，需重新检查接缝。三档归一化半径均为 1.035，顶高 1。按底层半径系数 44.22 米、层高约 3.105 米预览。

[preview.js](preview.js) 在本地 Chrome 检查各档顶点属性、面数、半径和高度。截图使用独立灯光与顶点色，未套现场摩尼着色器，未做整塔切换测试。
