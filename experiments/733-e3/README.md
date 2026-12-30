# E3 嵩岳寺塔 · 80 米对照

[近景 E2 的资料来源及待核项](../733-e2/README.md)沿用。E3 直接引用 E2 的高度、内切半径和十五层檐口数据。十二边塔身、檐缘和七道相轮保留几何，塔刹简化为八边，叠涩砖层、檐间窗、门和壁龛用本地生成的灰度贴图近似。

远景单塔 **1,468 三角面、1 个网格、1 个材质**，比 E2 的 20,264 面减少 92.8%。贴图为 128 × 1024 RGBA，含 mipmap 约 0.67 MiB。无需外部纹理。

## 使用

```js
import {build as nearTower} from '../733-e2/model.js';
import {build, pair} from './model.js';
// 永远只需要远景时，直接使用 build(THREE)。
const tower = pair(THREE, nearTower(THREE), build(THREE));
scene.add(tower);
const eye = new THREE.Vector3(), center = new THREE.Vector3();
function updateTower(camera) {
  camera.getWorldPosition(eye);
  tower.getWorldPosition(center);
  tower.userData.setDistance(Math.hypot(eye.x-center.x, eye.z-center.z));
}
// 卸载时 tower.userData.dispose()
```

每帧渲染前调用 updateTower，单位为米。76 米以内只画近塔，84 米起只画远塔。中间 8 米用互补的屏幕像素遮罩渐变，短时同时绘制两塔共 21,732 面，仅近塔投影。pair 接管两个实例的材质与释放，勿共享实例。独立 WebGL 样件，未改网站。

## 对照

Chrome，1120 × 700，垂直视角 50°，目标 (0,18,0)。左 E2，右 E3。每侧都是原帧中部 560 像素，保留原始像素比例。以下为单独渲染对照，未加渐变。

正面 (0,1.6,80)

![正面](front.jpg)

斜侧 (48,1.6,64)

![斜侧](side.jpg)

平视塔身 (0,18,80)

![平视](high.jpg)

固定正面相机，往返输入 75、76、78、80、82、84、85、80、76 米，已验证过渡和释放无着色器报错。单独对照时，中心 146 × 375 区域 RGB 三通道均值的逐像素绝对差平均为 8.0、8.8、8.9（满值 255，JPEG 编码前）。轮廓接近，窗孔、檐下明暗和塔刹仍能看出区别。实际移动时的颗粒感、84 米投影变化需在接入场景后复核。
