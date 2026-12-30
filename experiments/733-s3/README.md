# S3 素石栏、阿育王柱与三号塔

[样件参数](https://github.com/amzzoo/temple/issues/733#issuecomment-8234887225)为弧段每象限 30 柱、含柱头约 12.8 米、三号塔外径 15.1 米。柱头四狮背向而坐，承盘四组对雁，参照[印度英迪拉·甘地国家艺术中心收录的桑奇柱说明](https://ignca.gov.in/Asi_data/53134.pdf#page=28)。三号塔按[遗址介绍](https://www.trawell.in/madhya-pradesh/sanchi/sanchi-stupa-3)示意上层石栏、阶梯与单伞。狮首、石栏半径及入口折返、台阶数量、伞盖和其他比例为设计推演，未加文字。

## 调用

- build(T) 与 buildFar(T) 默认显示三件，近版 17,988 面、远版 4,050 面，按实例展开统计。组合中的位置仅供展示，不是遗址平面。使用 light(T, scene, renderer) 可复拍下方近版三图。
- 单独取件用 build(T, false, part) 或 buildFar(T, part)，part 可取 'rail'、'pillar'、'third'。柱与三号塔各自落在原点，+Z 为南。石栏以大塔中心为旋转轴，沿 +Z 至 +X，绕 Y 轴每隔 90° 复制一次即可围合。弧段 30 根柱，入口短栏另有 5 柱。
- 栏半径暂取 24.5 米。塔门与折返短栏需在合成时结合通行净宽一起定位。远版省去柱头小纹样，未接网站与行走系统。

![素面石栏及入口](rail.jpg)
![狮子柱头及雁纹](capital.jpg)
![三号塔](third.jpg)
