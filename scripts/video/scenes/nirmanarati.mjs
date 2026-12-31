// 化乐天（shared/nirmanarati.js）：宝地如镜 → 浮空方塔 → 宝树林 → 拱堂里 → 圆殿 → 升高回看。整张图没有高低。约 19.8 秒
export default {
  map: 'nirmanarati', branch: 'main',
  shots: [
    { name: '1-arrive', secs: 4, monk: { path: [[0, 178], [0, 170]], speed: 1.8 },
      cam: [{at: [2.2, 2.6, 187], look: [-8, 16, 40], fov: 50}, {at: [1.2, 2.4, 180], look: [-8, 18, 34], fov: 50}] },
    { name: '2-tower', secs: 3.8, monk: { path: [[-76, 51], [-80, 44]], speed: 1.8 },
      cam: [{at: [-66, 2.6, 70], look: [-100, 30, -18], fov: 62}, {at: [-69, 2.4, 64], look: [-100, 32, -18], fov: 62}] },
    { name: '3-grove', secs: 3.6, monk: { path: [[99, 118], [97, 111]], speed: 1.7 },
      cam: [{at: [101.5, 2.6, 128], look: [95, 6, 96], fov: 54}, {at: [100.8, 2.4, 123], look: [95, 7, 94], fov: 54}] },
    { name: '4-vault', secs: 3.8, monk: { path: [[90, 6.9], [95.1, 0.8]], speed: 1.7 },
      cam: [{at: [84.9, 3, 13.1], look: [116.7, 9, -25.4], fov: 56}, {at: [88.7, 2.8, 8.5], look: [118, 9.6, -27], fov: 56}] },
    { name: '5-hall', secs: 4, monk: { path: [[-12, -60], [-12, -68]], speed: 1.8 },
      cam: [{at: [-9.4, 3, -50], look: [-12, 9, -96], fov: 58}, {at: [-10.4, 2.8, -57], look: [-12, 9, -96], fov: 58}] },
    { name: '6-whole', secs: 4.6, monk: { path: [[0, 180], [0, 171]], speed: 1.8 },
      cam: [{at: [7, 4, 190], look: [-6, 14, 40], fov: 54}, {at: [12, 38, 208], look: [-6, 16, -10], fov: 54}] },
  ],
};
