# #788 首轮实测 · 四处试用，三处保留

基线 [f7cd8dd](https://github.com/amzzoo/temple/commit/f7cd8dd3f1df09904e192000aaac74b0a318578c) · [工作方法和依据](visual-methods.md) · [共用着色器](../../public/scene3d/jewel-depth.js)

## 怎么选

本机 Chrome 遍历 23 个入口。只把首屏当抽样，未逐处走完。竹林的水、泰国森林的透光和净琉璃的蓝色倒影已经有辨识度。部分人间寺院前场较空，要先核对院落原貌与材质，避免为了丰富而增设摆件。上四天都有大面积宝地、已有纹样和专用反射，适合先比较共用算法。没有改视角、行走、界面、地形、纹样或角色。

先按 #787 复用材质开敞度、环境反射和粗糙度处理金银。细边变化多，整景改善有限，已撤。第二轮尝试从现有地纹的亮度梯度生成高低光，兜率细线有锯齿，夜摩花纹发脏，也撤掉。保留的方案只用现有底色、观察角与缓慢变化的噪声，在线性颜色空间增加一层同色透色。斜看逐渐恢复原色，后续仍用各处的反射和发光算法。这是画面设计，没有新增经文说法。

## 原场景同一帧对照

左为原版，右为试验。图取自渲染画布，不含界面。点击查看原尺寸。本轮是作者自评，未做独立盲评。表内是同一帧 A/B 均相等的绘制调用数，不能推断帧耗时相等。

| 场景和判断 | 原版 | 试验 | 横屏 / 竖屏 |
|---|---|---|---|
| 兜率 · 保留。莲瓣的粉、金和白玉分界更清楚 | ![原兜率](img/tushita-a.jpg) | ![新兜率](img/tushita-b.jpg) | 43 / 40 |
| 夜摩 · 保留。莲瓣和金底之间的层次增加 | ![原夜摩](img/yama-a.jpg) | ![新夜摩](img/yama-b.jpg) | 54 / 52 |
| 化乐 · 保留。淡蓝与粉色地纹加深，远景倒影仍可见 | ![原化乐](img/nirmanarati-a.jpg) | ![新化乐](img/nirmanarati-b.jpg) | 29 / 27 |
| 他化自在 · 撤回。铺地只显得更暗，石材辨识度提升不足 | ![原他化](img/paranirmita-a.jpg) | ![未采用的他化](img/paranirmita-b.jpg) | 34 / 未测 |

## 复现

在完整仓库安装原项目依赖，设置 CHROME 为本机 Chrome 可执行文件。额外的 playwright-core 只供本地评图，可以从已有工具目录经 NODE_PATH 提供，无需加入网站依赖。测试使用本机回环端口 39681 和临时数据目录，每次开一个浏览器。可指定要看的场景子集。

```sh
node scripts/shots/visit-grid.cjs . /tmp/temple-visits
JEWEL_PAIR=1 node scripts/shots/visit-grid.cjs . /tmp/temple-pair tushita,yama,nirmanarati
JEWEL_PAIR=1 node scripts/shots/visit-grid.cjs . /tmp/temple-phone tushita,yama,nirmanarati phone
node --test test/finish.test.js test/{tushita,yama,nirmanarati,paranirmita}-scene.test.js
```

每组先等场景加载，再在同一渲染任务内只替换透色函数，先输出恒等版，再恢复运行版。不会在产品里添加开关。会检测着色器匹配、WebGL 错误、绘制次数差异。输出的 changed 只统计绿色通道变化至少 8 级的像素数，不是质量分数。他化自在已恢复原样，仅存当时的对照图。

四处候选版本共 36 个相关测试通过。三处保留版本在桌面 Chrome 的 960×540 与 390×844 触摸视口验证，无新增贴图、模型或绘制批次。未测真实手机帧耗时，未验证全部路径的运动闪烁。合入前建议由另一人看去掉标签的图对，特别注意亮度层级、细线及走动时远近过渡。
