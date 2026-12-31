# 静山寺 · 山水游线与经中诸境

进度：进行中。2026 年 12 月 30 日，七站、六欲天与三十三城第一轮已完成建模和步行检查。按最新要求继续分场考据寺院、六欲天、入海与龙宫、两座会场、七宝池和见宝塔的地面、建筑、服饰与动作，补建构件、网页解说并复验。夜摩天只是举例。工作目录为 current/temple 及 current/temple-front，根目录保留预览副本。

**[续做交接与待办清单](landscape-handoff.md)** · [晨间山寺](http://127.0.0.1:3178/?lang=zh&enter&hour=8.5&land) · [三十三天](http://127.0.0.1:3178/?lang=zh&enter&realm=三十三天) · [兜率天](http://127.0.0.1:3178/?lang=zh&enter&realm=兜率天) · [海底龙宫](http://127.0.0.1:3178/?lang=zh&enter&realm=海底龙宫)

[实机画册](../../../art/preview.html) · [山水寺院模型](../../../art/Jingshan.blend) · [经景模型](../../../art/Sutra.blend)

## 这一轮的版本与范围

- 旧预览来自没有 Git 记录的协议 6 导出目录，无法追溯到唯一提交。主线已在 [temple #255](https://github.com/amzzoo/temple/pull/255) 取消念珠。现以 [temple 8b05352](https://github.com/amzzoo/temple/commit/8b053527d5352a10cb92be0254822a855c5b163b) 和 [temple-front e24ac08](https://github.com/amzzoo/temple-front/commit/e24ac08376d54c102e42a6f7e58150c70c9b5879) 为基础。增加山水地图和直达事件后，前后端协议从 44 同步升为 45。改动只在本机。
- 七处山水地景可以连续走完。三十三天内部可沿道路走到全部 32 座分城的内院。各部经中场景通过目录切换。色界保留上一轮内容，无色界暂缓。
- 经文索引按卷次整理，附场景取舍和可继续检索的异名。经论、注疏、造像和场景设计分别标明。当前整理覆盖已查到的相关段落，未穷尽全部经藏。
- [四天王天与三十三天](desire-earth.md) · [夜摩天与兜率天](desire-middle.md) · [乐变化天与他化自在天](desire-upper.md)

## 第二轮分场资料

[寺院与律藏](monastery-details.md) · [夜摩各地](yama-catalog.md) · [化乐和他化补证](desire-materials.md) · [入海、宫殿、会场、宝池与宝塔](assemblies.md)

以下游览说明记录已在预览中可见的内容。补充资料中的条目需逐项核实与建模。

## 从山门出发

从那烂陀寺点右上角的路标，选「山水寺院」，角色会走到西侧石碑换图。进入山寺后再点路标，最上面是这一处的景点（2026-12-31 起只有这一个入口，#788）。「全程步行 · 从山巅到藏寺」带你经过七站。中途也可以在菜单单选「走过去」或「直接去」。点地面走路，拖动转身看景，滚轮或双指缩放。建议用上午 8 点半看晨间持钵，深夜可看山门灯火。在路标里选「那烂陀寺」可回原地图，再从东侧石碑去竹林精舍。

| 路段 | 沿途 | 可观察的活动 |
|---|---|---|
| 山道 | [静山寺](../../../art/previews/jingshan.jpg) → 石阶 → [松风禅院](../../../art/previews/mid.jpg) → [云顶塔院](../../../art/previews/peak.jpg) | 庭院洒扫、菜畦灌溉、树下研经、端身坐禅 |
| 林间与丘陵 | [祇园讲席](../../../art/previews/jeta.jpg) → [桑奇大塔](../../../art/previews/sanchi.jpg) | 晨间持钵、说法与听法、右绕佛塔 |
| 湖泊与草原 | [湖畔草甸](../../../art/previews/water.jpg) → [湖山藏寺](../../../art/previews/lakeTemple.jpg) | 右手拨转经筒、绕白塔 |

七处地景相连。两段山路依次抬升 8 米和 7 米，丘陵高 4 米，藏寺台地高 5 米。地形和距离为游览而缩放。21 位 NPC 分为 10 种活动，按当地时辰及可见距离出现，点人物查看动作名称。菜单可隐藏这些人物。他们不占用房间席位，不计入在线人数，也不会向真实访客发送动作。

## 实景和造型参考

这是一片跨时代的想象地景，地点、比例、年代均做了艺术取舍。以下图片只供观察，没有作为贴图使用。

- [终南山至相寺](https://www.shanxifojiao.com.cn/index.php?a=index&aid=2903&c=View&m=home)与[净业寺](https://www.shanxifojiao.com.cn/index.php?a=index&aid=2931&c=view&m=home)提供山间寺院选址参考。木构以[佛光寺东大殿](https://commons.wikimedia.org/wiki/File:佛光寺东大殿右侧面.jpg)的深檐和柱网为参考。
- [桑奇北门祇园浮雕](https://commons.wikimedia.org/wiki/File:Jetavana_of_Sravasti_Sanchi_Stupa_1_Northern_Gateway.jpg)是后世图像。林间茅舍、讲席和树下坐垫是对佛陀时代的想象。
- [桑奇佛教古迹](https://whc.unesco.org/en/list/524/)是丘陵塔院的原型。[东门照片](https://commons.wikimedia.org/wiki/File:Sanchi,stupa_1,torana_east,_front.JPG)可见三层横梁与石栏。
- [英文维基 Samding Monastery](https://en.wikipedia.org/wiki/Samding_Monastery) 与[中新网 2022 年报道](https://www.chinanews.com.cn/gn/2022/08-01/9817041.shtml)：寺在羊卓雍措西南、伸进湖里的半岛小山上，高出湖面约九十米，1959 年以后遭毁、后来修复。草原和红白建筑原据山南市旅游发展局两页，2026-12-31 本机打不开（超时），按游览设计看待。金顶等细节取意自[拉萨古建筑群](https://whc.unesco.org/en/list/707/)。

## 角色考据与取舍

人物动作参照以下材料。时段、人数、衣料颜色和动作时长是游览用的安排。

- [《敕修百丈清规》卷四](https://zh.wikisource.org/wiki/敕修百丈清规/第四卷)的寮元、净头、园主等条目载有洒扫、栽种、灌溉。另见[《百丈清规证义记》](https://zh.wikisource.org/zh/百丈清規證義記)关于廊庑、路道的洒扫。采用扫帚、菜畦与浇水动作，不推断某座唐寺的具体排班或农具制式。
- [《敕修百丈清规》卷五](https://zh.wikisource.org/zh-hant/敕修百丈清规/第五卷)中坐禅仪记坐具、端身及左掌安于右掌上。这是后世汉地清规，不能当作唐代建筑落成时的寺规。[至相寺的华严研习史](https://www.shanxifojiao.com.cn/index.php?a=index&aid=2903&c=View&m=home)提供山寺研读经义的背景。
- [《中部》62 经](https://suttacentral.net/mn62/en/sujato)有清晨着衣持钵、树下结跏端身的叙述。[鸠摩罗什译《金刚般若波罗蜜经》开篇](https://zh.wikisource.org/zh-hant/金剛般若波羅蜜經〔三譯本〕)叙述乞食后收衣钵、洗足、敷座与问法。画面取动作线索，人物不指认为佛陀或特定弟子。依据[南传律学的钵具说明](https://www.dhammatalks.org/vinaya/bmc/Section0042.html)选用朴素深色钵。祇园房舍仅参照浮雕，不以晚出的石刻证明佛陀时代的建筑尺寸、材质或平面。
- [桑奇塔的礼绕路线](https://smarthistory.org/the-stupa-sanchi/)与[《佛说右绕佛塔功德经》](https://zh.wikisource.org/zh-hant/佛說右繞佛塔功德經)共同支持绕行时保持塔在右侧。后者是经文传统，不能用来断定桑奇建造年代。为便于观察将塔和栏杆缩小，突出一座三横梁石门。
- [西藏文旅厅类乌齐寺照片说明](https://wlt.xizang.gov.cn/xwzx_69/wlyw/dsdt/201912/t20191219_126595.html)记载沿廊顺时针行走、以右手拨转经筒（2026-12-31 重开核过：「呈顺时针方向有序地漫步长廊下，右手拨动转经筒」）。这里借用该处经廊，和桑顶寺湖畔地貌组合。两个寺址分属不同地点。

## 经论场景的读法

顶部地名菜单可进入诸天、三阶入海、海底龙宫、阿修罗宫、善法堂、七宝池和见宝塔。每一景有全景、近景、步行三种看法。两套目录合计 31 景、56 个具名观察点，另有 32 个分城入口。近景按钮旁边的书名链接会随所选细节改变。说明以中文为主，其他语言采用简短英文标题。

1. 全景可拖动环视，用滚轮或加减键调整距离，左右方向键切换经景。色界次序在顶部切换。
2. 点下方「龙王行供」「宝帐悬铃」等按钮，就能从相应角度查看造像、建筑和经文说明。正文是提要，点书名可查看原文。
3. 点「入境步行」，可用方向键、WASD 或画面左侧按键行走。拖动画面环视，点地面向落点直行。遇到座台、立柱、池水等障碍需要自行绕行。点「返回全景」可重置视角。
4. 点「返回山寺」或按 Esc 返回共享的山水地图。在经景中的位置、动作保留在当前设备。步行范围限各景主台面与三宝阶，外围远景沿用缩尺布景。

### 步行游三十三城

打开「欲界六天」，在顶部选择「三十三天」。点下方「三十三城」看[整张地图](../../../art/previews/wide.jpg)。选「全景」后点「入境步行」，从主城南门附近出发，出门后沿环道行走。想直接看某座分城，在「善见城与分城」里选方位和序号，再点「入境步行」，角色会面向该城的入口。入门可看[内院和王座](../../../art/previews/eastGate.jpg)。城楼、殿体和座台有通行边界。

### 其他推荐路线

先看「三阶入海」，从海边方向沿阶而下。再从菜单进入「海底龙宫」，沿两列席座的中道走到殿前。去「善法堂」观察中柱与四方座位，再对照「阿修罗宫」的城壁和会场。两处均有中柱和分列的席位，所据经文和场所不同。最后去「见宝塔」选「二佛分座」，可以看清开着的塔门和共用的座台。

### 欲界六天与色界

[《阿毘达磨俱舍论》卷八](https://zh.wikisource.org/wiki/阿毘達磨俱舍論/卷008)列欲界六天与色界十七处。[卷十一](https://zh.wikisource.org/wiki/阿毘達磨俱舍論/卷011)用于妙高山层次、善见城、圆生树、善法堂、天众身量及花开合等细节。身量随文标出，经景之间没有按这个比例放大人物。

| 场景 | 文献线索与画面处理 |
|---|---|
| [四天王天](../../../art/previews/kings.jpg) | [《长阿含经》卷十二](<https://zh.wikisource.org/wiki/長阿含經_(分卷)/卷十二>)、[卷十八](<https://zh.wikisource.org/wiki/長阿含經_(分卷)/卷十八>)及《俱舍论》卷十一。四王分护四方，背后有七道宝栏。[持国近景](../../../art/previews/close.jpg)可看冠饰和琵琶。殿侧水生花另据[《起世经》卷七](https://zh.wikisource.org/wiki/起世經/07)。 |
| [三十三天](../../../art/previews/indra.jpg) | 依《俱舍论》卷十一安排中央善见城、殊胜殿、圆生树与善法堂。四面各八城采用[《法华经文句纂要》卷一](https://siddham.net/download/sutra/pdf/X29/X29n0599.pdf#page=31)的解释。另参[《起世经》卷六](https://zh.wikisource.org/wiki/起世經/06)的宫殿与座次及[《俱舍论记》卷八](https://zh.wikisource.org/wiki/俱舍論記/卷008)的名数。 |
| [夜摩天](../../../art/previews/yama.jpg) | [《正法念处经》卷四十](https://zh.wikisource.org/wiki/正法念處經/卷40)写爱见池中的角峰与七节栏。林中有水流、飞鸟和池边莲华。栏杆参考金、银、毗琉璃、青宝、砗磲、赤莲华宝和金刚妙宝。实际材料用色彩区分。花开合与身光另参《俱舍论》卷十一。 |
| [兜率天](../../../art/previews/tusita.jpg) | [《佛说观弥勒菩萨上生兜率天经》](https://zh.wikisource.org/wiki/佛說觀彌勒菩薩上生兜率天經)中的摩尼殿、宝冠与莲华师子座。补入四角莲华、四柱、珠网宝帐、铃与执白拂的侍者。可近看[白毫与天冠](../../../art/previews/maitreya.jpg)，八色渠水涌上梁栋。未逐一表现经文所列的广大数量。 |
| [乐变化天](../../../art/previews/create.jpg)、[他化自在天](../../../art/previews/receive.jpg) | 依《俱舍论》卷十一以莲华和小阁的显现、移动示意自化与他化。后殿法会依据[《华严经》卷三十四〈十地品〉](https://zh.wikisource.org/wiki/大方廣佛華嚴經八十卷/34)。 |
| 初禅至四禅 | 参考[《楞严经》卷九](https://zh.wikisource.org/zh-hant/楞嚴經/卷09)的次第和描述。光音天另参[《起世经》卷九](https://zh.wikisource.org/wiki/起世經/09)及[《长阿含经》卷二十二](<https://zh.wikisource.org/wiki/長阿含經_(分卷)/卷二十二>)，以身光与空中移动表现。光环、台阁、配色和群像站位用于辨别各景。 |

两套目录保留各自的次序。《俱舍论》卷八的十七处中列无云天，善现天在善见天之前。《楞严经》卷九的十八天中列福爱天和无想天，善见天在善现天之前。极光净天与光音天共用画面并切换题名。两套目录共用 16 个色界场景，各自另有 1 个和 2 个。合计 19 个色界画面，加上六欲天和下列六景，共 31 景。单次目录分别可看 29 景和 30 景。福爱天之后，广果、无想在《楞严经》中是两种分途，菜单顺序仅为方便浏览。

### 从入海到供养

- [三阶入海](../../../art/previews/descent.jpg)依[《佛说海龙王经》卷三〈请佛品〉](https://zh.wikisource.org/wiki/佛說海龍王經/卷03)。三道宝阶由海边通往龙宫。以入海者的行进方向为准，菩萨在右，声闻在左，佛居中阶。经文对材质和队列分别描述，未指定三种材质各在哪一路。帝释在前，梵天持盖，诸天散华。经文叙及海水不现，入海一景采用明亮的空境。
- [海底龙宫](../../../art/previews/palace.jpg)表现同品稍后的行供。大殿用绀琉璃与紫磨金色，设置金网、幢幡、珠璎、宝栏和分列的座席。龙王亲自行供，菩萨和比丘各坐其座。供器形制、食物色泽、人数与中道宽度由模型设计，水下光纹用于标明海中环境。

### 两座会堂

- [阿修罗宫](../../../art/previews/asura.jpg)参考[《起世经》卷五](https://zh.wikisource.org/wiki/起世經/05)。须弥山以东海下的设摩婆帝宫城有七重城壁，城中集会处名为「七头」。绀青琉璃地的中柱下是王座，左右各十六小阿修罗席。城门数、门距、台阁与行树有所缩减。
- [善法堂](../../../art/previews/assembly.jpg)参考[《起世经》卷六](https://zh.wikisource.org/wiki/起世經/06)。以宝柱和帝释座为中轴，各侧十六席排为两列。每列八席是画面安排。[《长阿含经·典尊经》](https://buddhaspace.org/agama3/3.html)另载四王各在一方、相对内坐，以及异光出现后，梵王化为五髻童子，在天众上方空中坐。将这一时刻叠入堂中，保留两处来源。经文称法讲堂。
- 两种方位记载分开处理。[《俱舍论》卷十一](https://zh.wikisource.org/wiki/阿毘達磨俱舍論/卷011)记善法堂在西南，三十三天全景沿用这个配置。[《起世经》卷六](https://zh.wikisource.org/wiki/起世經/06)记善法堂在善见城内，单独的善法堂场景采用这套会场描述。

### 莲池和宝塔

- [七宝池](../../../art/previews/lotus.jpg)取自[《佛说阿弥陀经》](https://zh.wikisource.org/zh-hant/佛说阿弥陀经)，呈现金色池底、阶道、楼阁、白鹤和青黄赤白四色莲华。树间珠网与三尊华座另取[《佛说观无量寿佛经》第四、八观](https://zh.wikisource.org/wiki/佛說觀無量壽佛經)。七重行树、栏楯与宝网在池后截取一段表现。白鹤在岸边的姿态是创作处理。
- [见宝塔](../../../art/previews/jewel.jpg)取自[《妙法莲华经》见宝塔品](https://zh.wikisource.org/zh-hant/妙法蓮華經/11)。选择塔门已开、多宝如来分半座与释迦牟尼佛的时刻。示意金绳八道、宝树下的座席、空中大众、幢幡与悬铃。楼层和屋顶采用艺术化简。

经文提供的名目、方位与材料和造像传统分开看待。天王甲胄、龙族蛇冠和天人造型可对照大都会艺术博物馆的[天王像](https://www.metmuseum.org/art/collection/search/44840)、[龙族造像](https://www.metmuseum.org/art/collection/search/39892)和[敦煌飞天摹本](https://www.metmuseum.org/art/collection/search/72937)。画面采用风格化模型。屋顶形制、服饰纹样、人物五官、场景中的光色与精确尺寸均有美术取舍。

## 人物近景与性能

- 依据[鹿野苑佛首照片](https://commons.wikimedia.org/wiki/File:Buddha_Head,_Gupta,_5th_Century_AD,_Sarnath,_Uttar_Pradesh.jpg)与大都会艺术博物馆的[造像照片之一](https://www.metmuseum.org/art/collection/search/39968)、[之二](https://www.metmuseum.org/art/collection/search/61695)观察眉弓、眼睑、鼻翼、唇线、耳廓和下颌。用 Blender 脚本塑造立体轮廓。未使用个人肖像、照片贴图或付费 Tripo 生成。
- Blender 保留曲面平滑与建筑硬边。网页按索引重算法线，曲面共享顶点，墙角等直角分开。重用主线的 `createMonkLOD`，按屏幕脸部直径 29 / 23 像素切换精度。山水区域的高精度人数上限为 18，低功耗为 8，经景为 12。重复景物合并成实例。新人物使用独立的关节与动作，尚未为这些动作另烘焙主线的顶点动画纹理和远距图集。

## 文件与复验

- 在项目根目录运行 `npm start`，默认可访问[本机晨间游览](http://localhost:3000/?lang=zh&enter&hour=8.5&land)。网页从 `public/models` 读取资产，无需打开 Blender。修改静态文件后需重启服务。
- `art/Jingshan.blend` 含地形、建筑、行者部件和七处相机。`art/Sutra.blend` 按经景分集合，默认相机看向三十三天。日常人物、手持物、光效、镜头交互和时间变化由 `public/scene3d` 在网页中运行。
- Blender 4.5.18 LTS 已验证。在根目录运行 `node scripts/build-land.mjs`，可在命令末尾指定 Blender 可执行文件路径。加 `--land-only` 只构建地景，加 `--sutra-only` 只更新经景。构建会覆盖相应的模型与网页资产，直接在 Blender 中修改的版本请先另存。建模源文件为 `scripts/temple.py` 与 `scripts/sutra.py`。
- `node --test test/landscape.test.js` 包括七处地景的 49 种起终点组合、坡面拾取、NPC 路线和右绕方向、Blender 索引与法线、场景目录与出处、近景遮挡、宝阶边界、两座会堂、32 条进城路线以及换图与直达校验。完整测试在各仓库运行 `npm test`，另在前端运行 `npm run audit`。
- Chrome 实机检查覆盖山水菜单、七处地景、分城落脚方向、按 W 行走、全程步行的启动和取消、竖屏地图、人物细节和返回山寺。竖屏为 390 × 844 的浏览器模拟，未在实体手机测帧率。
