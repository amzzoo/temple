// 泰国森林道场（shared/thaiforest.js）：林边的小径 → 会堂，晨光一道道斜下来 → 水缸 → 经行 → 退开看林子里的会堂。雨后清晨，太阳在东边树梢，迎着光看才有雾和光柱。
export default {
  map: 'thaiforest', branch: 'release/2027-01',
  shots: [
    { name: '1-trail', secs: 4.4, monk: { path: [[15.6, 51], [14.8, 46], [16.6, 39]], speed: 1.3 },
      cam: [{ at: [15.8, 2, 58], look: [10, 3.6, 20], fov: 46 }, { at: [15.6, 1.9, 54.4], look: [10, 3.8, 18], fov: 46 }] },
    { name: '2-hall', secs: 4.2, monk: { path: [[8.2, 16.5], [4.4, 12.4], [3.8, 5]], speed: 1.3 },
      cam: [{ at: [8.8, 2, 26], look: [3, 3.2, 0], fov: 42 }, { at: [8, 1.9, 22], look: [3, 3.3, 0], fov: 42 }] },
    { name: '3-jars', secs: 3.6, monk: { from: [16, 40] },
      cam: [{ at: [9.4, 1.5, 13.4], look: [5.8, .9, 8.6], fov: 40 }, { at: [8.2, 1.3, 12.8], look: [6, .9, 8.8], fov: 38 }] },
    { name: '4-pacing', secs: 4.8, monk: { path: [[-24, 34.6], [-33, 34.6]], speed: .8 },
      cam: [{ at: [-37, 1.6, 35.6], look: [-26, 1.7, 34.2], fov: 42 }, { at: [-36, 1.5, 35.3], look: [-26, 1.8, 34.2], fov: 42 }] },
    { name: '5-whole', secs: 4.8, monk: { path: [[9, 6], [4.4, 1]], speed: .9 },
      cam: [{ at: [-10, 2.6, 13], look: [3, 2.4, 0], fov: 46 }, { at: [-12, 5.4, 16.4], look: [4.5, 2.8, -1], fov: 46 }] },
  ],
};
