// 他化自在天（shared/paranirmita.js）：碗边落脚 → 湖和宝殿 → 鬘柱大道 → 摩尼宝藏殿前 → 圆厅 → 升高回看。碗边高 20、殿台高 6。约 19.8 秒
export default {
  map: 'paranirmita', branch: 'main',
  shots: [
    { name: '1-arrive', secs: 4, monk: { path: [[0, 178], [0, 169]], speed: 1.9 },
      cam: [{at: [2.2, 22.8, 187], look: [0, 30, -30], fov: 50}, {at: [1.2, 22.6, 180], look: [0, 32, -30], fov: 50}] },
    { name: '2-lake', secs: 3.8, monk: { path: [[60, 54], [67, 53]], speed: 1.7 },
      cam: [{at: [57, 3, 63], look: [76, 5, 20], fov: 56}, {at: [60, 2.8, 61], look: [78, 6, 18], fov: 56}] },
    { name: '3-avenue', secs: 3.6, monk: { path: [[0, 104], [0, 96]], speed: 1.9 },
      cam: [{at: [2.6, 12.5, 115], look: [-1, 7, -30], fov: 58}, {at: [1.8, 10, 108], look: [-1, 8, -30], fov: 58}] },
    { name: '4-front', secs: 3.8, monk: { path: [[0, 36], [0, 28]], speed: 1.8 },
      cam: [{at: [2.6, 2.9, 46], look: [0, 26, -30], fov: 60}, {at: [1.6, 4.9, 39], look: [0, 28, -30], fov: 60}] },
    { name: '5-room', secs: 4, monk: { path: [[1.6, -8], [1.2, -15]], speed: 1.6 },
      cam: [{at: [3, 9.2, 1], look: [-1, 13, -40], fov: 62}, {at: [2.4, 9, -4.6], look: [-1, 15, -40], fov: 62}] },
    { name: '6-whole', secs: 4.6, monk: { path: [[0, 180], [0, 171]], speed: 1.8 },
      cam: [{at: [7, 24, 189], look: [0, 16, -30], fov: 54}, {at: [12, 60, 206], look: [0, 14, -30], fov: 54}] },
  ],
};
