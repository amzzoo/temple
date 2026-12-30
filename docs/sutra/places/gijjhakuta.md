# 灵鹫山 · 耆阇崛山

取佛陀时代的山路和自然岩台，避免把后世建筑移入早期场景。下列材料的年代和证据用途不同。

| 层次 | 可复查的材料 | 画面取舍 |
|---|---|---|
| 经 | [《妙法莲华经》卷一序品](https://zh.wikisource.org/zh-hant/妙法蓮華經/01)开篇写佛住王舍城耆阇崛山中。 | 确定山与城的关系。未从此句推出讲席的建筑样式或精确位置。 |
| 律 | [巴利律《小品》破僧犍度 VII.3.9，Horner 英译](https://www.wisdomlib.org/buddhism/book/vinaya-pitaka-3-khandhaka/d/doc228103.html)记山阴经行及提婆达多投石。 | 取崖下荫处与大石。未重演事件，未认定哪块现存岩石就是文中那一块。 |
| 史 | [玄奘《大唐西域记》卷九](https://deerpark.app/cbeta/T2087/9)检索「姞栗陀羅矩吒山」。从宫城东北到山，编石为阶，山顶东西长南北狭，南崖有石室，精舍东有长石。 | 作为唐代见闻与传述，取石阶、狭长峰脊、南崖石室、东侧长石及向西南望城。玄奘记的两座途中小塔、山顶砖精舍和造像不倒推到佛世。 |
| 遗址 | [比哈尔邦旅游局](https://tourism.bihar.gov.in/en/destinations/nalanda/gridhakut-hill)介绍天然石形如鹫头。[山顶照片](https://commons.wikimedia.org/wiki/File:Meditation_area,_Griddhakuta_Hill,_Rajgir.jpg)及[石室照片](https://ganref.jp/m/hikarimandara/portfolios/photo_detail/4361051)作现代形态参考。 | 用岩片悬挑和下方阴隙表达鹫形。未使用照片纹理，不复刻当代栏杆、供具或铺装。旅游资料不能用来断代。 |

**设计**　山路折返、石室尺度、顶台位置、植被、日照、云雾和城的形制均为构景。玄奘把《法花经》说法处的纪念塔记在南崖下，不能把本图顶台说成已经考证的唯一讲经点。这里用顶台表现一般说法场所。草木按干湿交错的山坡配色，不对树种作历史认定。无人物。

## 游线和接入

- [地图草稿](../../../shared/gijjhakuta.js) 导出 buildGijjhakuta、GIJJHAKUTA_ID 和 elevation(x,z)。北向为 -Z。主山坡约 130 米见方，外圈是不可走的遮边、山谷和城。出生点在南坡。沿 path 逐段向上，穿过南崖岩棚，最后沿峰脊西行，从西南边缘望城。12 段中心线水平长 278.70 米，按 2.4 米/秒约 116 秒，259 级、高差 41 米。步数和高度按压缩场景设计。
- [画面](../../../public/scene3d/gijjhakuta-scene.js) 按现有静态路由从 ../shared/ 取地图。调用 buildScene({scene,lowPower})，返回 root、update、dispose。场景雾随 dispose 恢复。远景需相机远裁面 800 米或更远。views 内每个机位依次为眼点 XYZ、目标 XYZ、垂直视角。从竹林精舍东边的横路走过来（两处同在王舍城，走哪一边是设计），山脚尽头走回去，不放牌子；`?enter&go=gijjhakuta` 自动走到。接站点的部分在 `public/scene3d/gijjhakuta-place.js`。无人物。
- 日照按山谷斜射光方向烘进顶点色。岩石按环面和坡向过渡明暗，底缘压暗。踏面前沿留 2.8 厘米斜角。透空叶簇与连续鹫喙岩脊为设计。岩层、苔色、裂隙与石材颗粒由着色器生成，无下载贴图。场景为静态，照明和植物不随时辰变化。两档使用不同植被密度，非一一对应。

## 验收

Chrome 离线渲染，1120 × 700，固定机位。普通 214,849 三角形，低画质 140,617 三角形，各 5 次绘制（低画质本轮按几何与批次数统计）。场景和共享地图 JS 合计 18,402 字节，复用站点 Three.js，截图不参与加载。低画质是在桌面选择 lowPower 验证，未测手机帧率。

本地 clearPath 按出生点、各折点到距终点一米处，12 段双向均通过。每段纵向抽 100 个截面，横向取半宽的 0、正负 60%、正负 89%，从脚底上方 2.25 米向下对几何体投射。每档 6,000 个点，首个交点与地图脚高最大偏差小于 0.028 米。未测联网进出。

![南坡登山](img/gijjhakuta-ascent.jpg)
![南崖石室](img/gijjhakuta-cave.jpg)
![山顶岩台](img/gijjhakuta-summit.jpg)
![西南远望王舍城](img/gijjhakuta-valley.jpg)
