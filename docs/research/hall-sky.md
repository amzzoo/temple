# 深檐下的光从哪里来

佛光寺东大殿采用，唐招提寺金堂保留原效果。基线为 `f7cd8dd`。只改变固定结构接收到的间接漫反射，不改建筑、人物、镜头、直射光和实时阴影。

## 先对照照片与史料

- 佛光寺对照[广东工业大学的建筑图文](https://jianzhushi.gdut.edu.cn/info/1182/1304.htm)、[殿前实拍](https://commons.wikimedia.org/wiki/File:Foguang_Temple_8.JPG)和[东大殿侧面](https://commons.wikimedia.org/wiki/File:佛光寺东大殿右侧面.jpg)。台基在天光下很亮，深檐下的斗栱暗，门柱朝向院地的部分仍能看清木色。从门槛往内，院地对木构的补光应逐渐减弱。原先按檐口范围估算遮挡，难以同时表现这些差异。
- 唐招提寺对照[寺院官方金堂资料](https://toshodaiji.jp/about_kondoh.html)和[正面实拍](https://commons.wikimedia.org/wiki/File:Toshodaiji_mainhall.jpg)。开敞柱廊与门内格栅的透光很重要。试验中柱廊改善有限，内殿更暗，格栅后方细部难辨，故不启用。
- 两处是历史建筑。核对项目[佛光寺](../sutra/places/foguang.md)、[唐招提寺](../sutra/places/toshodaiji.md)的时代和形制依据，另参看[佛光寺调查史料](https://m.thepaper.cn/baijiahao_13478440)。照片只用来判断遮挡、朝向和相邻表面的相对明暗。现状修缮、天气和相机曝光均会影响照片，不能据此还原古代木色、测定光强或增加经文未载的陈设。本次没有新增经文断言。

## 佛光寺东大殿

门前看右侧木柱的背光面、门内石地和后壁。近院地的木柱接到暖色反光，向殿内过渡时石地和后壁更暗。院中远看变化较小。

| 原有檐下估算 | 启用天光与地面反光 |
| --- | --- |
| ![门前原图](img/hall-foguang-before.jpg) | ![门前更新](img/hall-foguang-after.jpg) |
| ![院中原图](img/hall-foguang-court-before.jpg) | ![院中更新](img/hall-foguang-court-after.jpg) |

## 唐招提寺金堂

门前看中央门洞内的格栅与台座。室内的多次反射没有计入，不能把整体变暗当成提升。原场景没有接入试验数据。

| 原有效果 | 试验，未采用 |
| --- | --- |
| ![门前原图](img/hall-toshodaiji-before.jpg) | ![门前试验](img/hall-toshodaiji-after.jpg) |
| ![院中原图](img/hall-toshodaiji-court-before.jpg) | ![院中试验](img/hall-toshodaiji-court-after.jpg) |

## 原理与代价

离线从主殿静态网格按 64 个方向投影，按 36 厘米间隔记录两项近似值，分别是天空可见度和能看见受日照地面的程度。佛光寺取 155,916 个三角形，生成 84 × 32 × 132 的双通道体纹理。着色器按世界位置与表面朝向混合冷天光和暖反光，在边界渐变回原来的檐下估算，避免重复压暗。亮度、色温权重为画面取舍。未计算其他建筑、游客、树木的间接遮挡或多次反弹。主殿结构或固定日照方向改变后应重新烘焙。

佛光寺新增压缩数据 144,920 字节，纹理约 693 KiB。异步读取，加载失败或缺少解压支持时沿用原估算。范围内的受影响片元多一次三维纹理采样。绘制次数不变，未测帧率。

## 本机 Chrome 验证

960 × 540，场景时间 12 时。每行在同一次渲染回调中固定相机、人物和光照，仅切换间接光权重，按顺序读回两帧。统计绿色通道相差超过 8 个灰阶的像素，数量只说明变化范围。四组 WebGL 错误码均为 0。

| 位置 | 绘制次数 前 / 后 | 三角形 前 / 后 | 变亮像素 | 变暗像素 |
| --- | ---: | ---: | ---: | ---: |
| 佛光寺门前 | 36 / 36 | 171841 / 171841 | 47354 | 85691 |
| 佛光寺院中 | 38 / 38 | 184938 / 184938 | 23039 | 45814 |
| 唐招提寺门前 | 39 / 39 | 126599 / 126599 | 2014 | 49001 |
| 唐招提寺院中 | 39 / 39 | 126599 / 126599 | 2863 | 28371 |

在仓库根目录执行。截图需本地 Chrome 与 playwright-core，省略 near 可测院中。第二组的 --trial 只在本地写出 trial-toshodaiji.bin，由截图脚本在浏览器请求时注入。

```sh
node scripts/bake-hall.mjs
node --test test/foguang*.test.js test/toshodaiji*.test.js test/hall-sky.test.js test/land-parts.test.js
CHROME="/path/to/Chrome" node scripts/shots/hall-sky.cjs . /tmp/fg near

node scripts/bake-hall.mjs --trial
CHROME="/path/to/Chrome" node scripts/shots/hall-sky.cjs . /tmp/tang near --trial
```

上述六个测试文件共 29 项通过。截图只使用本地服务，不分发外部照片。
