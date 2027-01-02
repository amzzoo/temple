# 两处石窟外崖的层理与遮光试验

基线为 [1e637ea](https://github.com/amzzoo/temple/commit/1e637eaef7bb8e1c6f018444d60444466654a5e5)。本轮只保留独立分支对照，暂不合入。阿旃陀瀑布两侧的横向层次有改善，窟门近景仍以原有竖向轮廓为主。莫高窟层间明暗更清楚，但走近栈道时暗斑偏重。两地变化绝大多数是变暗，不能把变动像素数当成真实感的评分。

## 地质与时代依据

- [敦煌研究院](https://www.dha.ac.cn/info/1425/3659.htm)介绍了崖体砂砾地层。参考[人民网现场照片](https://kr.people.com.cn/n/2014/0723/c310023-8759424-3.html)与[张小刚的聚落考古图文](https://www.sohu.com/a/717706614_121106869)中的裸露崖面，保留散碎孔洞，补断续、较浅的横向凹带。照片取自不同崖段，只参考风化形态。按[莫高窟考据](../sutra/places/mogao.md)和[地图](../../shared/mogao.js)保留唐代场景第 45、285 窟的位置和栈道，不推断二窟同时营造。
- [印度考古局](https://asi.nic.in/pages/WorldHeritageAjantaCaves)介绍了马蹄形河谷。[印度英迪拉·甘地国家艺术中心](https://ignca.gov.in/ajanta/html/Materials.htm)说明了玄武岩熔岩流的层次、气孔和适合凿窟的致密岩层。对照[建筑档案照片](https://architexturez.net/pst/az-cf-229033-1668510538)和[河谷实拍](https://4travel.jp/travelogue/10906679)，用较厚的层带、局部节理，减弱苔藓和水迹下的新增遮光。沿用[阿旃陀测绘资料整理](../sutra/places/ajanta.md)和[地图](../../shared/ajanta.js)约公元 475 年第 16–20 窟的取景范围，场景崖高已有缩放。
- UNESCO [莫高窟地图](https://whc.unesco.org/en/list/440/maps/)和[阿旃陀地图](https://whc.unesco.org/en/list/242/maps/)用于定位。[莫高窟图库](https://whc.unesco.org/en/list/440/gallery/)与[阿旃陀图库](https://whc.unesco.org/en/list/242/gallery/)只核对了目录，未取得原大图。没有逐窟复原古代岩缝的测绘依据。层距、起伏、颜色强度均为视觉设计，未增删窟口、窟檐、壁画或陈设。

## 实现和取舍

首轮等距层纹像砌块，已放弃。第二轮在外崖材质中复用噪声纹理和原有岩层分布，让同一高度场同时改变受光法线和凹陷处的漫反射。按屏幕像素覆盖范围衰减细节。该遮光是局部近似，没有实算光线遮挡。未加纹理或网格，莫高窟、阿旃陀外崖片元分别多 4、5 次噪声采样及导数计算。未测手机帧率，绘制次数相同不能证明耗时相同。

### 莫高窟

|位置|原效果|试验|
|---|---|---|
|入口|![原效果](img/cliff-mogao-start-before.jpg)|![试验](img/cliff-mogao-start-after.jpg)|
|前行|![原效果](img/cliff-mogao-walk-before.jpg)|![试验](img/cliff-mogao-walk-after.jpg)|
|崖下|![原效果](img/cliff-mogao-near-before.jpg)|![试验](img/cliff-mogao-near-after.jpg)|

### 阿旃陀

|位置|原效果|试验|
|---|---|---|
|入口|![原效果](img/cliff-ajanta-start-before.jpg)|![试验](img/cliff-ajanta-start-after.jpg)|
|前行|![原效果](img/cliff-ajanta-walk-before.jpg)|![试验](img/cliff-ajanta-walk-after.jpg)|
|崖下|![原效果](img/cliff-ajanta-near-before.jpg)|![试验](img/cliff-ajanta-near-after.jpg)|

## 本机 Chrome 实测

960 × 540，场景时间 12 时，保持默认镜头。每对图在同一帧开关新增高度和遮光，读回画布后导出 JPEG。入口后按 W 约 4.1 秒。崖下另用测试脚本放置角色，两点均通过 walkable 检查，未做全程寻路测试。变亮、变暗按 JPEG 编码前绿色通道差值绝对值大于 8 统计。

|场景与位置 (x, z)|变亮|变暗|前后绘制次数相同|前后三角形数相同|
|---|---:|---:|---:|---:|
|莫高窟入口 (47.99, 32.07)|60|29951|24|109613|
|莫高窟前行 (38.23, 32.07)|49|37217|24|109613|
|莫高窟崖下 (-30, 6)|1193|118167|23|109565|
|阿旃陀入口 (85.88, 10.07)|1286|27603|37|169774|
|阿旃陀前行 (76.06, 10.07)|1123|29884|37|169774|
|阿旃陀崖下 (-46, 6)|110|67464|31|137386|

六组 WebGL 错误码均为 0。莫高窟、阿旃陀和首次进入相关测试 31 项通过。复测需本机 Chrome、playwright-core 及项目运行资源。设置 CHROME 为浏览器可执行文件路径，在仓库根目录执行以下命令。

```sh
node scripts/shots/cliff-beds.cjs . /tmp/cliffs
node scripts/shots/cliff-beds.cjs . /tmp/cliffs near
node --test --test-concurrency=2 test/mogao*.test.js test/ajanta*.test.js test/first-visit.test.js
```

