// 静山寺 · 高精度的树（#783）远看是什么颜色、圈住原来的哪几件。只有几行数字，场景一进来就读；形体和材质走近了才下载（tree-hero.js、day-hero.js）。
// 远看的平均色，照 PAIRS 的次序（devbox 的 Chrome 实测：同一棵、同样的光、六个方向，没压色调）。对照用：场景里原来的树用干净的原色，叶子只加明暗（traya-look.js 的 leaf），不往平均色拉，不然发浑：
//   row：[干的 instanceColor, 树冠的 instanceColor]；grove：整棵的 instanceColor；tala：原来的颜色要乘的倍数（它的颜色在材质里照 pair 挑）
export const FAR = {
  row: [[0xa38354, 0xf4ffff], [0x9ba6ba, 0xffd472], [0xb7d6e2, 0x3892ea], [0x3e72b2, 0xc2eafe], [0xb94444, 0xb88a6d], [0xa9775f, 0xd15157], [0xc8bdb6, 0xcfc3ce]],
  grove: [0xd4e8ff, 0xe0c89b, 0x70b9ff, 0xa9edff, 0xad7f86, 0xcb718d, 0xc2c8e3],
  tala: [[1.17, 1.34, 1.59], [1.09, 1.07, 0.96], [0.84, 1.14, 1.65], [1.08, 1.3, 1.54], [1.04, 1.02, 1.11], [1.3, 1, 1.31], [1.55, 1.2, 1.74]],
};
// 昼度树：圈住原来那几件的原点 [中心, 半边长]（树脚在 0,0,0）：干的原点在树脚，花云的原点在 5.5 米以上。中间空着，地上的花不会跟着淡掉。DAY_FAR：五种花色照实测的平均色换算（次序同场景里那一串）
export const DAY_BOXES = [[0, 0, 0, .3, .3, .3], [0, 18.5, 0, 16, 13, 16]], DAY_FAR = [0xf58265, 0xfbad7d, 0xfcd776, 0xf37f85, 0xfee8b5];
