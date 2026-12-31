// 嵩岳寺（shared/songyue.js）：山路上望见塔 → 塔下仰望十五层 → 跌水 → 塔心室里的斜光 → 升起来看塔和四座殿。秋天下午，太阳在西边。
export default {
  map: 'songyue', branch: 'main',
  shots: [
    { name: '1-path', secs: 4.4, monk: { path: [[7.1, 59], [6.6, 52], [5.8, 45]], speed: 1.4 },
      cam: [{ at: [7.4, -5.4, 78], look: [.6, 13.4, 0], fov: 42 }, { at: [7.2, -4.6, 72], look: [.6, 14.4, 0], fov: 42 }] },
    { name: '2-tower', secs: 4.6, monk: { path: [[1, 17], [.2, 11.4]], speed: .9 },
      cam: [{ at: [6.4, 1.8, 24], look: [0, 6.4, 0], fov: 50 }, { at: [5.2, 2, 21], look: [0, 17, 0], fov: 56 }] },
    { name: '3-falls', secs: 3.6, monk: { path: [[34.2, -17], [33.2, -18.6]], speed: .7 },
      cam: [{ at: [29.2, 2.2, -12], look: [32.6, 3.4, -25], fov: 46 }, { at: [30.2, 2.2, -14.2], look: [32.8, 3.4, -25], fov: 46 }] },
    { name: '4-room', secs: 4, exposure: 1.2, monk: { path: [[.7, -.7], [-.9, -.9]], speed: .3 },
      cam: [{ at: [1.5, 2.4, 1.5], look: [-1.8, 2, -.7], fov: 62 }, { at: [1.1, 2.3, 1.6], look: [-1.8, 2, -.5], fov: 60 }] },
    { name: '5-whole', secs: 5, monk: { path: [[0, 12], [-.2, 20]], speed: 1.4 },
      cam: [{ at: [5, 18, 46], look: [0, 14, 0], fov: 48 }, { at: [13, 32, 64], look: [0, 12, -8], fov: 48 }] },
  ],
};
