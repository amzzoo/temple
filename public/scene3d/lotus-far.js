// 静山寺 · 四色莲花（#783）：各景原来的花多大、换成哪一种、远看是什么颜色。只有几行数字，场景一进来就读；形体和材质走近了才下载（lotus-hero.js）。
// 三个景现在的莲花：size 1 时半径几米；它们的颜色照次序各换成哪一种、哪一副颜色（lotus-material.js 的 TONES，0 本色、1 第二副）
export const WAS = {
  sumeru: { r: 1, kinds: [['utpala', 0], ['padma', 0], ['kumuda', 0], ['pundarika', 0]] }, // LAPIS RUBY GOLD SHELL
  traya: { r: .67, kinds: [['utpala', 0], ['kumuda', 0], ['padma', 0], ['pundarika', 0], ['padma', 1]] }, // 0x6fa8ee 0xf5cf57 0xe75a5a 0xffffff 0xf0a3c8
  yama: { r: .52, kinds: [['padma', 1], ['pundarika', 0], ['kumuda', 0], ['utpala', 0], ['padma', 0]] }, // 0xf0a8a4 0xfff0dc 0xe8b850 0x7f9fd8 0xd87a80
};
// 远处原来的莲花改成这样，换的时候颜色不跳（devbox 的 Chrome 实测：同一朵、同样的光、六个方向的平均，没压色调）。次序同 WAS.kinds。
// traya、yama：instanceColor 的线性 RGB（new Color().setRGB(...)，可以大于 1）；sumeru：颜色在材质里照 pair 挑，这里是画出来的光要乘的倍数（只乘瓣，sumeru-look.js；是对着压暗 PRESS 以后的细莲花量的，改了 PRESS 要重量）。great：宝莲原来那一朵要乘的倍数
export const FAR = {
  traya: [[.042, .125, .819], [1.167, .801, .238], [.631, .06, .135], [1.236, 1.394, 2.045], [.635, .201, .435]],
  yama: [[.96, .335, .456], [.949, .991, .971], [.968, .669, .173], [.165, .263, .768], [.785, .151, .177]],
  sumeru: [[.87, .79, .94], [1.20, .84, .90], [.97, 1.02, .71], [1.46, 1.68, 1.65]], great: [.91, .89, .8],
};
// 细的整朵乘多少：须弥山的光比别处亮，走近换上时不要忽然变亮（scripts/shots/hero-tone.mjs、hero.mjs 量）
export const PRESS = { sumeru: [.66, .66, .66] };
// 化乐天的落花树（nirmana-hero.js）：五种花色的 instanceColor，线性 RGB
export const TREE_FAR = [[1.45, 1.43, 1.323], [1.251, .979, .974], [1.359, 1.23, .813], [1.024, 1.314, 1.37], [1.442, 1.169, .971]];
