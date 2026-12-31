// 静山寺 · 高精度的树（#783）远看是什么颜色、圈住原来的哪几件。只有几行数字，场景一进来就读；形体和材质走近了才下载（tree-hero.js、day-hero.js）。
// 远看的平均色，照 PAIRS 的次序（devbox 的 Chrome 实测：同一棵、同样的光、六个方向，没压色调）。场景只拿它的明暗去调原来的树（hero.js 的 lit），色相不动：
//   row：[干的 instanceColor, 树冠的 instanceColor]；grove：整棵的 instanceColor；tala：原来的颜色要乘的倍数（它的颜色在材质里照 pair 挑）
export const FAR = {
  row: [[0xa48455, 0xf2ffff], [0x9da7bc, 0xffd36e], [0xb8d9e8, 0x338dea], [0x3e72b2, 0xbfe8fc], [0xb94443, 0xc99470], [0xb68169, 0xcf464a], [0xc8beb6, 0xcabbca]],
  grove: [0xd4e8ff, 0xe0c89b, 0x70b9ff, 0xa9edff, 0xad7f86, 0xcb718d, 0xc2c8e3],
  tala: [[1.17, 1.34, 1.59], [1.09, 1.07, 0.96], [0.85, 1.17, 1.69], [1.09, 1.32, 1.57], [1.03, 1.14, 1.32], [1.31, 1.05, 1.42], [1.55, 1.23, 1.79]],
};
// 昼度树：圈住原来那几件的原点 [中心, 半边长]（树脚在 0,0,0）：干的原点在树脚，花云的原点在 5.5 米以上。中间空着，地上的花不会跟着淡掉。DAY_HUES：五种花色，和 day-material.js 的 HUES 一样（测试比）
export const DAY_BOXES = [[0, 0, 0, .3, .3, .3], [0, 18.5, 0, 16, 13, 16]], DAY_HUES = [0xf47d78, 0xfaa794, 0xfbd08c, 0xf27a9e, 0xfde0d6];
