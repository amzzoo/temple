# 桑奇大塔（Sanchi Stupa 1，印度中央邦）：建模清单

什么时候读：做桑奇场景之前。人间遗址，依据是考古报告、碑铭、编年史和现存实物，不是经文。规则见 [SUTRA-WORLD.md](../../SUTRA-WORLD.md)；写法照 [songyue.md](songyue.md)。资料 2026-12-31 打开；没下载、没用任何照片。issue #771。已有的相关文字：[landscape.md](../../landscape.md)（桑奇作丘陵塔院原型、塔缩小的说明）、[stair-guardians.md](../figures/stair-guardians.md)（门柱守门夜叉）。

## 等级和「已核」

等级：【史】原文有；【考】考古报告；【存】现存实物；【推】从上面推；【设计】我们定的；【待核】有二手说法、数字被扫描文字弄坏或各说不一；【没查到】。
时期：孔雀（阿育王，前 3 世纪）；巽伽（约前 2 世纪中）；百乘（Satavahana，前 1 世纪末–后 1 世纪初）；笈多（4–5 世纪）；中世纪（7–12 世纪）。
**「已核」**＝我自己把 archive.org 上的 OCR 全文存到本机（只放在会话的临时目录，**没进仓库**），用 grep 搜到原句、对过上下文，下面附英文短引和页码。对的是 **OCR 文本，不是扫描页**，所以数字里被 OCR 弄坏的字（如「g in.」「© in.」）仍标【OCR 疑】或【待核】。页码＝该页页眉的页码，我看着页眉数的。英制是原文单位，米是我换算的（1 ft = 0.3048 m），【推】。**没有用任何照片。**

## 一、出处（打开了哪些）

全文都存的是 archive.org 的 `_djvu.txt`，2026-12-31 取：
- **M**　Marshall, *The Monuments of Sanchi*, vol. 1 Text（1930；<https://archive.org/stream/india.history.resource.100469/100469_djvu.txt>，约 150 万字节）。下文页码为 vol. 1 的页码。**已核**（OCR）。第三章「大塔和阿育王柱」p.19–44、第 4 章第二、三塔 p.78 一带、色彩 p.162、铭文分析 p.268–9 都对过原句。
- **G**　Marshall, *A Guide to Sanchi*, 1918（<https://archive.org/stream/in.ernet.dli.2015.169375/2015.169375.A-Guide-To-Sanchi_djvu.txt>）。**已核**（OCR），塔门逐门描写 p.46–79 读完。另一本（in.ernet.dli.2015.278482）下载了，没用上。
- **C**　Cunningham, *The Bhilsa Topes*, 1854（<https://archive.org/download/in.ernet.dli.2015.47299/2015.47299.The-Bhilsa-Topes_djvu.txt>）。**已核**（OCR 很差，数字字符有坏的）。取的是第 10–22 段（p.184–190）和第三塔一段（p.275–6）。
- **F**　Fergusson, *Tree and Serpent Worship*, 1868（<https://archive.org/download/dli.ministry.27330/ignca-904-rb_djvu.txt>）。**已核**（OCR）；只取 Sanchi 的尺寸段，雕刻解说没读。页码没对（OCR 无页眉，只给行），标「F」。
- **W**　英文维基「Sanchi」（二手，只对年代，没算已核）。
- **Mv**　《大史》第十三章，Geiger 英译，<https://www.budsas.org/ebud/mahavamsa/chap013.html>：只经网页工具摘出，**未逐字核**；页面不分节号。
- **没读到**：UNESCO 524 号页（403）；ASI 官网；《岛史》；Marshall vol. 2–3（图版、铭文表、Foucher 的雕刻解说）；Cunningham 的铭文表。

## 二、分期（哪个时期有什么）

| 时期 | 有什么 | 等级、出处（已核＝OCR 原句） |
|---|---|---|
| 孔雀（阿育王，前 3 世纪） | 一座砖塔，约为今塔直径的一半；阿育王柱，立在这座塔南门前约 50 ft | 已核。M p.24（Marshall 自己的推断，「There can be little doubt… it was of about the same size as the Stūpa of Aśoka at Sarnath, i.e., about 60 feet in diameter at the base including the raised terrace」；原塔被毁，原设计「impossible now to determine」）；G p.32「of about half the diameter of the present stupa」；M p.25 「At a distance of about 50 feet from the South Gateway of his stūpa the Emperor Aśoka set up one of his magnificent pillars」 |
| 巽伽（约前 2 世纪中） | 砖塔外包石：直径 120 ft、高 54 ft；高台、双阶梯、绕行道、**无雕饰的地面石栏**、平头栏和伞；二、三、四、六号塔和它们的栏 | 已核。M p.29「the diameter of the structure was increased to over 120 ft. and its height to about 54 ft.」；M p.36「in the second century before our era」；M p.78 二号塔属巽伽期；W：栏约前 150 年（二手） |
| 百乘（Andhra，前 1 世纪末–后 1 世纪初） | **四座塔门**；三号塔的栏和它的南门 | 已核。M p.36「the four imposing gateways, which were to be added by the Andhras a century later」；M p.37「not more than two or three decades intervened between the building of the four gateways」；三号塔南门「added probably in the early part of the first century A.D.」(M p.43)。F：Maisey 以为有铭的南门最老，「the Gateways are not all of the same age」；F 把 Satakarni 一世算成 10–28 年。W 说最早的归 Satakarni II（前 50–25）——**这与 F 相反，各说不一** |
| 笈多（4–5 世纪） | 四个入口靠塔加坐佛像；栏上有笈多铭，其中供「养一个乞食比丘、点灯」 | 已核。M p.38–9：四尊像在 Udayagiri 同时代；G p.35 「dated in the Gupta era 93 (A.D. 412-13)」「(A.D. 450-51)… maintaining lamps in the 'Jewel house' and in the place where the images of the four Buddhas are seated」 |
| 7–12 世纪 | 庙 17、18、45、46、僧院等 | G（庙 46 约 10–11 世纪等，摘自 G，没逐条核） |

**塔门的年代各说不一**（2026-12-31 复核，#788）：
- 公元前 1 世纪：M p.36 包石在「in the second century before our era」，四门「were to be added by the Andhras a century later」；M 的铭文一章把铭里的 Satakarni 定在前 1 世纪中叶；英文维基记常见说法「from 50 BCE to the 1st century CE」（二手）。
- 公元 1 世纪：较早的学者把 Satakarni 算得更晚（F 记 10–28 年），也有今天的二手材料写 1 世纪前半。
Satakarni 是哪一位没有定论。

**我们选：公元前后（前 1 世纪后半到公元 1 世纪初），四座塔门刚立好、石头和涂饰都还新**【设计】。
【有】：巽伽包石大塔（台、梯、栏、平头栏和伞）；四座塔门（南、北、东、西，次序见四）；阿育王柱（完好，约 42 ft，距南门约 50 ft）；三号塔、二号塔（及其栏）；栏和门上的早期婆罗米捐造题名；砖台上的庙 40 的石柱（G：不晚于前 1 世纪）。
【没有】：四个入口的坐佛（笈多）；**笈多铭里「点灯」的供养（公元 412、450 年，不是 1 世纪）**；7–12 世纪的殿和僧院；1912–19 年 Marshall 的修复；今天的铁栏、草坪、牌、博物馆。
**不要画**：塔四个入口的坐佛；游客；庙 17、18 的平屋顶（笈多）；任何今天的修复痕迹。

## 三、尺寸（每个数附出处；各说不一都列）

M、C、F 三家的原文单位是英尺，米是我换的【推】。**「已核」＝原句在 OCR 文本里找到；标【OCR 疑】的数字字符是坏的。**

| 项 | M（Marshall 1930） | C（Cunningham 1854） | F（Fergusson 1868） |
|---|---|---|---|
| 覆钵直径 | 「over 120 ft.」（p.29）≈36.6 m | 106 ft（§10，p.184）| 121 ft（含台） |
| 覆钵高 | 「about 54 ft.，exclusive of the crowning rail and umbrella」（p.29）≈16.5 m | 42 ft | dome 39 ft |
| 台基（medhi）高 | 「average height of 15 ft. 6 in.」（p.29）≈4.7 m；脚下出「5 ft. g in.」【OCR 疑，9?】；收分 1:5 | 14 ft，出 5½ ft，收分 2½ ft | 14 ft |
| 台上绕行道宽 | （在台上，无单独数）| — | 5 ft 6 in |
| 顶平台 | 约 38 ft（p.31）| 34 ft | 34 ft |
| 地面绕行道（栏内）宽 | 「approximately 9 ft. ©  in.」【OCR 疑，6?】，阶梯脚处约 12 ft 9 in（p.35）；石板约 3 in 厚、宽 3 ft 7 in | 平均 ？ft 7 in【OCR 坏】；东西 144½ ft × 南北 151½ ft（§14，椭圆，差 7 ft）| 栏离台脚 9 ft 6 in，南面缩到 6 ft 4 in |
| 栏离台脚 | 「about 9 ft. 6 in.」（p.33）≈2.9 m；南面椭圆，阶梯脚处少约 2 ft 6 in | — | 9 ft 6 in（同）|
| 地面石栏高 | 立柱 8 ft 4 in + 压顶 2 ft 3 in（p.33，「averages ？0 ft. 7 in.」数字坏，**8'4"+2'3"=10'7"≈3.2 m 是我加的**）；脚注：立柱全长约 10 ft 4 in，其中 2 ft 在地下，宽 2 ft 2 in | 立柱 9 ft 10½ in 高、宽 1 ft 10½ in；压顶 2 ft 3 in 高 × 2 ft 1 in 厚；入土 16–18 in（§15–17）| 11 ft |
| 立柱数、间隔 | 「In each quadrant… 30 uprights」，「106 are original and 14 restored」→ 共 120（p.33）；间隔没写 | 柱间「2 feet ？ inch」【OCR 坏】；横档 3 道，每道长 2 ft 1½ in、间隔 ？4 in；压顶跨两个柱间 | 约 100 根 |
| 横档数 | 3（p.33–36 说到两道变三道的交接）| 3 | — |
| 阶梯 | 「25½ steps」每段，踏面约 17 in、级高约 7 in；脚注 「The plan on Pl. 4 erroneously shows 36 steps in each flight」（p.30）；轴「about 15 degrees west of south」；两段在小平台会合 | 双阶梯，平台 10 ft 见方 | 双阶梯 |
| 阶梯栏 | 角柱 3 ft 10 in 高 × 8 in 宽；其余 2 ft 5 in（p.35）；有圆章雕刻 | — | — |
| 平头栏 | 方形，边长 21 ft 6 in，对角 30 ft 1 in；柱高 「g ft. 11 in.」【OCR 疑，9】含约 2 ft 6 in 埋入（p.30–32）≈6.55 m；每边 8 根（G p.34 脚注）| 方形，柱高于地面栏 | 方 11 ft 6 in，16 根 ——**和 M 差一倍，M 说他有按压顶石逐块定尺寸** |
| 石箱盖 | 「5 ft. 7 in. in diameter and 1 ft. 8 in. high」（p.32）；M 明说这是**石舍利箱的盖，被 Cunningham 和 Maisey 误当成伞**（「parts, not of an umbrella at all, but of the lid of a massive stone relic-coffer」，p.32）| 当伞：「cupola 5 ft 6 in diameter, 2 ft high」 | — |
| 伞 | **M、G 都没给尺寸。** | 见上，已被 M 否定 | — |

**顶上几层伞，两说**（2026-12-31 复核）：① 多层：M p.36 列巽伽期的增建「the harmika and umbrellas (chattravali)」（复数），英文维基「crowned by three superimposed parasols within a square railing」（二手，无引注）。② 一层：G 写「the indispensable railing and the umbrella on the summit」，M p.32 讲石函盖时也用单数。层数没有读到原物的报告。**画面取三层**（今天所见、有 M 的复数可依），大小是设计。
| 塔门 | **没给总高**；结构见四；柱位距台脚和三号塔南门 17 ft（p.44）| 柱 13 ft 8 in 高 × 2 ft 3 in 厚；柱头高 4 ft 6 in；「The total height of the gateway is 18 feet 2 inches」（13'8"+4'6"，**只到最下横梁下**，我推）；宽 「7 feet ？ inch」【OCR 坏】；最下横梁长 19 ft 9 in，拱起 4 in，两头各出 4 ft 5 in；第二梁高 2 ft 1 in，出 4 ft 2 in；第三梁高 1 ft 9½ in，出 3 ft 11 in；梁间 2 ft 2½ in；顶有直径 3 ft 以上的法轮 | — |
| 阿育王柱 | 「about 42 feet in height」（p.25）≈12.8 m；下端粗凿圆脚约 8 ft（p.26–8）；距南门约 50 ft（p.25 和 p.30）≈15 m；**柱径没读到** | 底径？ | — |
| 三号塔 | 直径 49 ft 6 in（含台，不含栏）；高 27 ft（含平头、伞 35 ft 4 in）；在主台地东北角，距大塔约 50 yards；南门高 17 ft；栏高「nearly 8 ft」（压顶 1 ft 8 in + 立柱 6 ft 3 in）；栏柱中心距约 3 ft 2 in（p.42–44；三号塔一节的开头页码未对）| 直径 39 ft，基座 3½ ft，台 ？ft 出 ？4 in，阶梯宽 5 ft 2 in，平台 7 ft 6 in 见方（p.275–6）| dome 40 ft 在 52 ft 台上 |
| 二号塔 | 直径 47 ft（不含栏），高 29 ft（顶伞 37 ft）；栏立柱 88 根（3 根新修）；立柱高 5 ft 1 in–6 ft 4 in（p.78，**位置没读到页**）| — | — |
| 山丘 | 「less than 300 feet in height」，鲸背形（G p.3）；M p.11 同；Vidisa 约 5 英里外（G p.10 脚注）| — | — |

**各说不一**：覆钵直径 106（C）/ 120（M）/ 121（F）；覆钵高 42 / 54 / 39；平头栏 21'6"（M）/ 11'6"（F）；栏高 10'7"（M）/ 12'1½"（C，立柱 9'10½"+压顶 2'3"）/ 11'（F）；栏柱 120（M）/ 约 100（F）。**取 M 的**（近年的测量，且有上下文），其余留在表里。
**覆钵的高宽比（2026-12-31 复核原文）**：M p.29 的 120 ft 写的是「the diameter of the structure」，同一段说台基在覆钵脚外出 5 ft 9 in、收分 1:5。照这个减，台面上的覆钵直径约 106–108 ft，正好是 C 的 106；F 的 121 ft 也写明含台。所以 120 是整座塔、106（32.3 米）是台面上的覆钵。实测：总高 54 ÷ 总宽 120 = **0.45**；台上一截（54 − 15½）÷ 106 = **0.36**。画面早先把 120 当成台面上的覆钵直径（36.2 米），平面比实测宽约 12%，高照实测 16.5 米，台上一截 0.33，**比实测还扁一点，不是偏高**。绕塔的路、石栏都照这个平面排好了，不动。
**弧线**：M p.29「an almost hemispherical dome truncated near the top」；「The dome was first built in its entirety, with its foundations carried down to bed-rock, and the terrace was then added to it」。所以半圆是从地面起的，露在台上的一截一开始就往里倾。画面早先从台面起弧，脚下直直地立着，看着鼓、显高；现在圆心放到地面（台面处约倾 17 度），总高、台面处的直径、平顶 38 ft 都不变。拿西面一张正对着的照片（[Stupa 1, Sanchi 02](https://commons.wikimedia.org/wiki/File:Stupa_1,_Sanchi_02.jpg)）描右边的轮廓来比，圆心在地面的弧线贴合到覆钵宽度的 1% 左右；相机位置是推的，单靠这张照片分不出两种，主要依据是 M。圆周：以 C 的椭圆 144.5×151.5 ft 与 M 的 120 根相容（节距约 4 ft 1 in，**我算的**）。
**塔门总高（已核原文）**：Fergusson, *History of Indian and Eastern Architecture*（Gutenberg 61178）：北门「Its pillars, to the underside of the lower beam, measure 18 ft., including the elephant capitals, and the total height to the top of the emblem is 35 ft. The extreme width across the lower beam is 20 ft.」；「The other gateways are somewhat less in dimensions, the eastern being only 33 ft. in height. The other two having fallen, it is not easy to be sure what their exact dimensions may have been while standing.」→ 北 10.67 米、下梁宽 6.10 米；东 10.06 米；南、西没有确数，【设计】取 34 英尺（10.37 米）、33.5 英尺（10.21 米）。到下梁底 C 量 18 ft 2 in、F 写 18 ft，差 2 英寸，照 C 的柱加柱头（4.17 + 1.37 = 5.54 米）做。
**两柱的间距**：C 的下梁长 19 ft 9 in 减两头各出 4 ft 5 in，两柱外沿相距 10 ft 11 in（3.33 米）【我推】；F 的 20 ft 照同样算是 11 ft 2 in（3.40 米）。画面北门 3.45 米，中心距 2.76 米。

## 四、塔门雕刻：哪一座刻什么

**次序和年代（各说不一）**：M p.36「The first of the four to be erected was the one at the south entrance… followed, in chronological order, by those at the northern, eastern and western entrances」（南→北→东→西）；G p.37–8 却写「between the building of the Southern and Western gateways」只相隔数十年（并没排序）。F：Maisey 以为有铭的南门最老。**统一用 M 的次序**；一号塔每座门前加的栏段：南、北两座和原栏一致，东、西两座柱子矮、刻面浅（M p.36–7）。
**结构**（M p.37，G p.38）：两根方柱；柱头（狮、象或矮人）；三道带卷头的横梁；横梁间四块方「die」和三根短柱，间有圆雕的人、象、骑者；柱头顶上是树神女（yakshi）托住下梁的出头；顶上是法轮，两侧药叉持拂尘，再外是三宝标。每座门的内侧柱上刻一位药叉（G p.43：北 Kubera、南 Virudhaka、西 Virupaksha、东 Dhritarashtra）。M：南门的狮子是阿育王柱狮的「very inferior copies」（G p.38 脚注），西门柱头是矮人，其余是象。
**无佛像时期用什么表示佛**（G p.40–43，已核）：
- 菩提树＋空座：「represented quite simply by a throne beneath a pipal tree… or by the tree alone, with one or more umbrellas and streamers」（p.42）；G p.40 「never portraying the Buddha in bodily form, but of indicating his presence merely by some symbol, such as his foot-prints or the throne on which he sat, or the sacred tree」。
- 法轮：「the symbol of the first sermon became a wheel, which is sometimes set on a throne, sometimes on a column」（p.43）；出生：莲花（摩耶坐在莲上，二象浇水）；涅槃：「his stupa or funeral tumulus」（p.43）；七佛：塔和树，各前有座。
- 足迹：「footprints (pada) of the Buddha with the wheel (chakra) beneath the sole」，在北门左柱底（p.45）；大出离里「his sacred footprints surmounted by the umbrella」（东门中梁，p.61）；「the umbrella symbolical of his Master's presence」。
- 空座＋伞：Uruvilva 一幕「the throne indicating the presence of the Buddha, surmounted by the umbrella」（东门左柱内面，p.66）；Bimbisara 来访「symbolised by his empty throne」（p.65）。

**各门内容**（G，已核；G 页码后）。F/M 的「Foucher 说」没读，**不引**。

| 门 | 内容（前 front / 后 back） |
|---|---|
| 南（p.46–52） | 前：上梁＝摩耶立莲、二象浇水（诞生）；中梁＝阿育王访罗摩村塔（中央一塔，题 Balamitra 施）；下梁＝药叉捧花环（小人像）、孔雀。后：上梁＝三塔四树七佛（铭：Ananda，Vasithi 之子，「foreman of the artisans of rajan Siri-Satakani」，p.48）；中梁＝六牙象本生；下梁＝分舍利之战（拘尸那罗围城）。左柱：法轮立柱（三十二辐）、阿育王驾车、阿育王夫妇礼菩提树殿、忉利天礼拜菩萨发（象牙雕工铭）|
| 北（p.52–60） | 前：上梁＝五塔二树七佛；中梁＝七树七佛；下梁＝Alambusa 本生、须大拏（Vessantara）本生（前后连续，几乎占满整梁）。后：中梁＝降魔（菩提树、金刚座、魔和魔女和魔军）；上梁＝六牙象本生。右柱：自忉利天下降（梯、树、座）、迦毗罗卫神变（banyan 树、座、空中经行）、猴献蜜、树座礼拜。左柱：舍卫城——芒果树和座；祇园（三座精舍前各一座，地上铺金币）；波斯匿王出城；王舍城——因陀罗石窟、竹林精舍（座和竹）；背面＝涅槃塔。|
| 东（p.60–68） | 前：上梁＝七佛；中梁＝大出离（Kanthaka，诸天托马蹄，Chhandaka 持伞；足迹和伞）；下梁＝阿育王礼菩提树。后：上梁＝七佛；中梁＝成道（座、菩提树、众兽和龙）；下梁＝塔，象献花果。右柱：六欲天；内面＝净饭王礼拜（树座）、摩耶托梦（白象入胎）、迦毗罗卫行列、经行；背＝菩提树栏。左柱：菩提殿、行走水上（Nairanjana）、频婆娑罗来访（空座）；内面＝因陀罗梵天礼座、火神殿降蛇、木火祭祀神变；背＝涅槃塔 |
| 西（p.68–79） | 前：上梁＝七佛；中梁＝鹿野苑初转法轮（轮在座上、群鹿，两端各树座）；下梁＝六牙象本生。后：上梁＝拘尸那罗的舍利；中梁＝分舍利之战（七伞）；下梁＝降魔（金刚座殿、魔军溃逃）。右柱：大猴本生；菩萨在兜率天说法（树座和诸天）；树座；柱底三狮。内面＝成道。（左柱没读）|

**适合做浮雕贴图的 8 块**（已对原文；构图是我们的设计，不照任何照片）：
1. 东门中梁・大出离（G p.60–1）：左城门，Kanthaka 出城、诸天托蹄，Chhandaka 持伞，右一串四次重复，最后「sacred footprints surmounted by the umbrella」。**全无人身的太子，只有伞和足迹。**
2. 南门或北门・菩提树和空座（G p.42）：一棵菩提，座在前，伞、飘带，两侧礼拜。
3. 西门中梁・初转法轮（G p.69）：轮在座上，群鹿，两边树座。
4. 北门左柱二层・祇园（G p.58–9）：三座精舍各一座在前，前景铺金币，波斯匿王出城。（我们 landscape.md 已引过。）
5. 北门上梁/中梁・七佛（G p.52）：五塔二树，座前各一，横长条，适合重复贴图。
6. 北门右柱・自忉利天下降（G p.56）：梯、树座在顶和底，诸天随下。
7. 东门下梁・塔和象献花果（G p.62）。
8. 南门上梁・摩耶（G p.47）：立莲上，二象浇水。**摩耶是人形，可画；佛不画。**
不选：分舍利之战、降魔军（兵、魔，不适合我们的场景）。

## 五、那时的修行（只写有依据的）

- **右绕**：G p.35「keeping the stupa always on their right hand as they processed」（已核）；塔门雕刻里 N 门右柱有「a representation of a Tope and of two worshippers walking round it, with garlands in their hands」（C §10，已核；这是 Cunningham 的一句，M 没找）。
- **捐造题名**：M p.34 「Most of the pillars, cross-bars and coping stones of this balustrade bear votive inscriptions recording the names of the donors… mostly mendicant monks or nuns (bhikshu or bhikshuni) but many also laymen.」（已核，**这是 M 的定性，没有数字比例**）；M p.268–9：Nun Achala of Nandinagara 的两条（No.170 地面栏、No.465 台栏）；nun Dharmasena of Kurara（No.562、No.664）；upasika（居士）Isidata（Nos.142、500）。「donors from Vidisa」：M p.34「lay-worshippers and other townsfolk from Vidisa, monks and nuns from Sāñchī and the neighbouring monasteries of Ākara, pilgrims from further afield」。门上：南门中梁和西门右柱的施主同为 Balamitra（Aya-cuda 的弟子）；东门南柱和西门北柱同为 banker Nagapiya of Achavada（M p.37）；南门上梁铭＝国王工匠头 Ananda；忉利天一幕是 Vidisa 象牙工匠所施（G p.52）。**统计比例没读到（要读 vol. 2 铭文表）**。
- **点灯、供养僧**：只有笈多铭：412–13、450–51 年（G p.35 和 M 同一铭的引文，已核；M 页码未对）。**1 世纪没有读到点灯记录——不要画灯。**
- **花、花环**：门上浮雕里有人持花环礼拜（G 各门）；真实供花没有记录【推：设计】。
- **僧舍**：有僧院基址，但 G 的年代多在 7 世纪以后；1 世纪僧院形制**没查到**。
- **摩哂陀**：Mv ch.13（摘出，未逐字核）：「When he came in time to Vedisagiri the city of his mother Devi, he visited his mother」；「she led the thera up to the lovely vihara Vedisagiri」。此页没说是她造的；没说 Vedisagiri＝桑奇（W「thought to be」）。**【推·待核】不画。**

## 六、颜色和材质（M 本人写了，已核）

- **塔体灰泥**：M p.30「was doubtless finished off with a coating of finer plaster, which has since perished, and… was probably embellished by swags or garlands in relief」；G p.33「possibly embellished with swags or garlands in relief hanging from projecting horns, and further relieved with colours and gilding」；F：chunam 厚约 4 in，「whether ornamented with painting or moulded plaster… cannot be ascertained」。
- **巽伽期的整体色**（M p.36，**M 的想象，不是出土证据**）：「the dome was probably glaringly white, with the swags around it perhaps picked out in colours, while the balustrades, and, later on, the gateways, were red. The umbrellas on the summit may have been red or possibly gilded」；「once covered from plinth to pinnacle in whitewash」。
- **石面上色**（M p.162，有实物残迹）：「the surface of the stone was reddened with a translucent stain」；「At a later date, gateways and railings were covered with a coat of creamy white lime followed by a thin red wash」，「still most clearly visible on the Eastern Gateway and balustrade adjoining it on the south」；「patches of both [polish and colour] are visible… especially on the Eastern Gateway」。红色是 geruka（红赭石＋石灰浆）。**所以：1 世纪初的塔门是磨光的砂岩加半透明红色底；奶白石灰＋薄红洗是更后的涂层（时间没读到）。**
- **画面取哪个（2026-12-31）**：场景是一世纪，覆钵和台基**保留白灰**：M p.30 三面还粘着大片石灰混凝土（「Extensive patches of this concrete still adhere」），F 量到约 4 in 厚的 chunam；最外一层细灰泥已经没有了，白色本身是 M 的推想。今天看到的灰褐石砌是灰掉光以后的样子。灰磨掉的地方露出的砌石改照现存石色，灰紫褐（M p.29「dark purple-grey local sandstone」；照片同）。石栏、塔门原来染得太橙，改成灰黄的砂岩加淡淡一层红：M p.162 说的是「translucent stain」，不是涂满。伞、花环跟着减淡。
- 石材：M（石材一节，页码未对）：当地砂岩灰紫褐、脆；栏用 Nagouri 石（「grey-white sandstone」，buff 到粉，p.33）；塔体用本地深紫灰砂岩。
- 植物、季节、光：**没读到依据。**设计：疏林榕、菩提，枯季，侧光。

（白灰和红色只是桑奇的证据，婆罗浮屠没有这项证据，见 `borobudur.md` 第六节。西门外下山往西的那条路是 #778 为了接婆罗浮屠加的，设计。）

## 七、走法建议

【设计，只有塔、门的方位和阶梯角度有依据】
1. **山路上来**：从山下 Vidisa 方向上（山高不到 91 m，缓坡）。
2. **阿育王柱**：先在南门前右手边看到柱（距门约 15 m）。
3. **过南门**：阶梯正对南门略偏（轴南偏西约 15°，M p.30）。
4. **下层绕行**：栏内路宽约 2.9 m，塔在右手，圈约 140 m（栏径约 150 ft≈46 m，由 C 的 151 ft 与 M 的 120 ft 加 2×(5.75+9.5) ft 互相印证【推】）。
5. **上台基**：双阶梯 25½ 级，台上绕行道宽 5 ft 6 in（F）。
地图约 160×160 m，原点塔心；x 东，北为 −z。三号塔在主台地东北角、大塔东北约 50 yards（M，第三塔一节开头，页码未对：「near its north-east corner, about 50 yards from the Great Stūpa」）；二号塔位置没读到页。

## 八、分件单（独立样件 5 件）

| 件 | 尺寸，依据 |
|---|---|
| A 覆钵＋台＋双阶梯 | 直径 36.6、高 16.5、台高 4.7、出 1.75（OCR 疑）、收分 1:5、阶梯 25½ 级、踏面 0.43、级高 0.18（M p.29–30）|
| B 平头栏＋伞 | 栏方 6.55 m，柱高 3.0 m，每边 8 根；石箱盖径 1.7、高 0.51；**伞尺寸没有，设计** |
| C 地面石栏一象限＋入口 | 离台 2.9 m；高约 3.2 m（M p.33）；每象限 30 根；3 道横档；素面；柱宽 0.66 m（2 ft 2 in）|
| D 一座塔门 | 柱方 0.69 m（2 ft 3 in）、柱高 4.17 m（13 ft 8 in）、柱头 1.37 m（C）、下梁长 6.0 m（19 ft 9 in）、梁高另 2'1"、1'9½"（C，**M 无**）。总高：北 10.67 m、东 10.06 m（F，见第三节）；南、西是设计 |
| E 阿育王柱 | 高 12.8 m；下 2.4 m 粗凿；径没有（设计）；距南门 15 m |
可选 F 三号塔：直径 15.1 m、高 8.2 m、南门高 5.2 m（M）。

## 九、待核、没查到、不要画

**待核**：台基出的 5'？"、绕行道 9'？"、栏高 10'7"（OCR 坏）；平头栏 21'6"(M) 对 11'6"(F)；塔门的先后（M 对 W/F）；各门雕刻里 Foucher 对 G 的差异（没读 vol. 3）；二号塔位置；W 说「Satakarni II」对 F 说「第一个 Satakarni」。
**没查到**：南门、西门的确切总高（倒过）；伞；阿育王柱径；山的海拔和坡度；植物；1 世纪的僧舍；施主比丘/比丘尼/居士的统计比例；UNESCO、ASI 页。
**不要画**：四个入口坐佛（笈多）；灯（笈多）；7 世纪后建筑；今天的修复；彩画人物（M 只有红色和白灰的证据）。

## 十、做成的样子（#771，PROTOCOL 67）

塔、塔门、石栏、石柱、三号塔都由程序照上面的尺寸做，没有模型档。塔门的柱头、树神女和阿育王柱的柱头是圆雕，见下。

**地图**（`shared/sanchi.js`）：上下两条绕塔的道在平面上分开，每一点只有一个高度。台沿以内（半径 18.4–19.6 米）是台面，以外（21.0–23.2 米）是地面，中间走不过去，只在南面的双阶梯小平台接上。`elevation` 直接给出每一级踏步的高。
下层一圈约 140 米，台上一圈约 120 米；从山路走到两圈绕完、看过三号塔再回来约 500 米、3 分半。

**入口**（设计）：祇园东门外本来就画着一条南北大路，往南走到尽头就到桑奇的山路；从山路尽头回去。两处实际相距很远。没有牌子。

**光**（设计）：枯季清晨，太阳在东偏南、高约 17 度。右绕一圈：南面斜光擦着门柱的浮雕；西面整个在塔影里，偏凉；北面再见斜光；东面迎着太阳，石栏的空当一格格落在路上和台基上，东门顶上的法轮影子落在覆钵上。

**浮雕**：一张程序画的高度图，再算出凹凸。题材只用第五节有依据的：法轮、出离的马（没有人骑）、七佛（树和塔）、供养、菩提树和空座、祇园、三道宝阶、法轮柱、足迹、塔。没有佛像。**哪一格放在哪一面是设计**，没有逐面照原件的次序；人物和花纹的画法也是设计。

**圆雕**（`sanchi-capital.js`）：形体是 Codex 的样件（#733 `experiments/733-sculpture`，提交 1b3135cb，树神女是修订版 09fc963f），搬过来磨圆、整件一种石色、凹处压暗。北门、东门象，南门和三号塔的门狮，西门矮人；梁头下是攀着芒果树的树神女，两头左右镜像；石柱顶上四狮，圆承盘边上八只雁朝同一个方向走。
柱头连上下承板正好 1.37 米高，柱脚 0.69 米见方，顶着下梁的底。**设计**：塔门的四只兽转 45 度朝着四角，让出柱子两边给树神女；树神女的枝和承板比样件往里收，托在梁头底下；石柱的四狮和雁的样子、大小；眼、嘴、鬃毛和衣纹。
每件有近、远两份：最近的一座门 34 米内（手机 24 米）换细的，石柱 25 米内换细的；影子只画一次，那一次用细的。

**哪些是设计**：南门、西门的总高，最下一道梁的高，顶上法轮的大小（东、南、西三座是北门整座按总高缩小的）；三把伞的大小；覆钵上垂的花环（M 只说可能有）；阿育王柱的粗细；菩提树前的空座；所有树和石头的种类、位置；山丘的起伏；平原上的田、树丛和贝特瓦河的弯，**河画得比实际宽**，不然从山上看不出来；灰泥只在脚下磨掉一点。

**远景**：平原和河画在天幕上（`sanchi-look.js` 的 `sky`），视线往下打到脚下八十米的平地上算颜色，不建几何。

**比丘三位**（#785，`public/scene3d/sanchi-monks.js`）：无名的成年人，不挂牌、不算人数、点了没有反应，看不到大家时一起不画。公元一世纪当地的僧衣没查到实物依据，衣的样子是设计；礼塔袒右肩（舍利弗问经）。不点灯。

| 谁 | 做什么 | 依据 |
|---|---|---|
| 两位 | 合掌右绕：塔在右手，走满三圈，回到原处向塔合掌躬身，再走。南面绕开双阶梯 | 四分律 50「不應故左遶行」；寄归传 3「右繞三匝」 |
| 一位 | 从矮凳上的篮里拿一串花鬘，走到南门东边的石栏外，举到眉前，挂上石栏；退开，五体投地三次，合掌，走回去 | 四分律 52「聽四邊作欄楯安華香著上」；寄归传 4「叩頭三禮」 |

路线、秒数、篮和矮凳、花的颜色是设计。照挂钟走，各人看到的一样。

**数字**（Intel Iris Xe，1280 × 720，`scripts/shots/cost.mjs`，连画 8 格再等显卡）：

| | 面 | 件 | 最重三个角度，每格 | 
|---|---|---|---|
| 一般 | 约 23.5 万 | 26 | 5.3 / 5.5 / 4.9 毫秒 |
| 手机画质 | 约 12.5 万 | 26 | 2.8 / 3.0 / 3.1 毫秒 |

上表是换圆雕之前的。换了以后（944 × 505，另一套角度，不能和上表直接比）：同时画的最多约 28.9 万面、34 件，每格 3.5–5.3 毫秒；手机画质（390 × 844）最多约 13.3 万面，每格约 2 毫秒。

先画深度（`prepass`）试过，每处反而慢 0.3–0.5 毫秒，所以不开。手机那一行是同一台电脑开手机画质量的，没有在真手机上量过。

看图：`scripts/shots/sanchi.mjs`；图在 `img/sanchi-*.jpg`（arrive、eastgate、west 三张是 2026-12-31 改了弧线和石色以后的，别的几张还是改之前的）。测试：`test/sanchi.test.js`、`test/sanchi-scene.test.js`。
