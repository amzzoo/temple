// 桑耶寺（shared/samye.js）：东门外 → 乌孜大殿 → 黑塔 → 经堂，天窗的光 → 从高处看整座寺照须弥山世界的布置。上午，太阳在东南，高。
export default {
  map: 'samye', branch: 'main',
  shots: [
    { name: '1-gate', secs: 4, monk: { path: [[78, .8], [68, 0]], speed: 1.6 },
      cam: [{ at: [90.5, 3, 5], look: [55, 6, 0], fov: 44 }, { at: [84, 2.8, 4], look: [55, 6.6, 0], fov: 44 }] },
    { name: '2-utse', secs: 4.2, monk: { path: [[31.6, .6], [23.4, 0]], speed: 1.4 },
      cam: [{ at: [38, 3.2, -9.4], look: [15, 6, 0], fov: 58 }, { at: [34, 2.8, -8], look: [15, 6.4, 0], fov: 60 }] },
    { name: '3-black', secs: 3.8, monk: { path: [[-24.4, -23.4], [-20.8, -28.4]], speed: 1.1 },
      cam: [{ at: [-17.4, 2.8, -20.4], look: [-31, 4.4, -31], fov: 58 }, { at: [-19, 2.6, -21.6], look: [-31, 4.8, -31], fov: 60 }] },
    { name: '4-hall', secs: 4.4, exposure: 1.35, monk: { path: [[4.6, .3], [.4, 0]], speed: .8 },
      cam: [{ at: [10.6, 3, 1.1], look: [-7, 2.8, 0], fov: 52 }, { at: [7.8, 2.9, .7], look: [-7, 2.7, 0], fov: 52 }] },
    { name: '5-whole', secs: 5, monk: { path: [[34, 0], [27, 0]], speed: 1.4 },
      cam: [{ at: [48, 24, 30], look: [2, 5, 0], fov: 48 }, { at: [70, 44, 48], look: [0, 2, 0], fov: 48 }] },
  ],
};
