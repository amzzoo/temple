# T3 经藏与宝藏 · 约 810 年场景推演

寺方的[经藏说明](https://toshodaiji.jp/about_kyouzoh.html)和[宝藏说明](https://toshodaiji.jp/about_houzoh.html)记载两座寄栋本瓦校仓并列，北侧宝藏较大。三间见方按各向三间布柱，三角横木平面朝内、向外起棱，端头错叠。经藏柱网 7.04 × 6.08 米，高床 1.86 米。宝藏线性尺寸约大 13%。尺寸、间距、朝向、木阶和门洞均为设计，库内留空。

[分工与参数来源](https://github.com/amzzoo/temple/issues/733#issuecomment-8237308276)。本稿用于场景比较，未做建筑结构或考古实测验证。

双仓合计近 / 远 10,728 / 1,280 面。组合原点在两仓之间，经藏 Z=7.5、宝藏 Z=−7.5。可用 buildStore(T, "sutra" 或 "treasure", far) 单取，单件底面中心归零。42 个矩形按组合坐标给出。

model.js 导出 build(THREE)、buildFar(THREE)、walls、views 和展示用 light。保留相邻目录 733-t1 内的共用模块。米制，南为 +Z。walls 是本地平面矩形数组，字段为 minX、maxX、minZ、maxZ、kind。台阶和地面高度另由宿主处理。卸载调用 root.userData.dispose()。

![正面](front.jpg)
![斜侧](side.jpg)
![细节](inside.jpg)
