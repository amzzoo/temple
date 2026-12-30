# T4 东塔 · 约 810 年场景推演

[奈良市资料](https://www.city.nara.lg.jp/uploaded/attachment/22538.pdf#page=23)记述唐招提寺于 810 年立五重塔。取刚落成的场景，木色比两殿偏新，瓦面为深灰。以五层方形塔身逐层收分、出檐角梁、塔刹九轮表意。具体形制、门窗、柱距、屋檐层高、相轮比例和塔高均为设计。按不可进入的要求，第三张图为檐下仰视。

[分工与参数来源](https://github.com/amzzoo/temple/issues/733#issuecomment-8237308276)。本稿用于场景比较，未做建筑结构或考古实测验证。

近 / 远 31,404 / 2,240 面。底面中心原点，实测含塔刹高 25.54 米。整座塔身使用一个封闭矩形，未开放内部。

model.js 导出 build(THREE)、buildFar(THREE)、walls、views 和展示用 light。保留相邻目录 733-t1 内的共用模块。米制，南为 +Z。walls 是本地平面矩形数组，字段为 minX、maxX、minZ、maxZ、kind。台阶和地面高度另由宿主处理。卸载调用 root.userData.dispose()。

![正面](front.jpg)
![斜侧](side.jpg)
![细节](eaves.jpg)
