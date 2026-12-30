# S2 桑奇大塔

[分工基准](https://github.com/amzzoo/temple/issues/733#issuecomment-8234887225)给出的直径 36.6 米按台基外径处理，16.5 米按地面至覆钵顶、不含平头与伞处理，包含 4.72 米台基。南侧双阶与上层绕行道参照[印度建筑师学会课程资料](https://indianinstituteofarchitects.com/wp-content/uploads/2025/10/P-I-103-Lecture-3.pdf#page=9)。每侧 25 整级加底部半级，共用顶部平台。覆钵曲线、水平收分、栏间距、平头和伞盖尺寸为设计，未作考古测绘复原。

地面中心为原点，+Z 南。build(T) 22,512 面，buildFar(T) 4,832 面，各 8 个实例批次。近景包石错缝、磨旧及局部淡红残色由 WebGL 着色器实现。远版简化栏杆、石缝和曲面采样。展示时另调 light(T, scene, renderer)，未接网站与行走系统。

![南面](front.jpg)
![双阶与台栏](stairs.jpg)
![远景](far.jpg)
