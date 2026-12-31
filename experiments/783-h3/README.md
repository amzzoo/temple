# 兜率天师子座与宝帐 · B 版

依据 #733 引《上生经》的四角莲花、铃与宝网。空座台高 10.3 米，含帐顶 20.41 米。配色、帐柱、宝石纹样、网格、垂幔和帐底放射纹是设计选择。

![全景](full.jpg)
![近看帐底](near.jpg)
![近中远](lod.jpg)

[model.js](model.js) 的 buildHero(T)、build(T)、buildFar(T) 返回 Group。分别 38332、8556、4284 三角面，单遍各 5 批。三档保持四莲和垂幔，近景增加网结、珠串和帐底细部。卸载调用 userData.dispose()。导出 views 供同机位比较。
