// 祇园（shared/jeta.js）：园门 → 林荫的阶道和香室 → 布金的地 → 莲池 → 升到树梢上看整座园。上午将近中午，光从树叶间漏下来。
export default {
  map: 'jeta', branch: 'main',
  shots: [
    { name: '1-gate', secs: 4.2, monk: { path: [[52, .7], [42, 0]], speed: 1.5 },
      cam: [{ at: [62, 3, 5], look: [38, 4.6, 0], fov: 46 }, { at: [57, 2.8, 4], look: [38, 5, 0], fov: 46 }] },
    { name: '2-gandhakuti', secs: 4.4, monk: { path: [[-4.4, .4], [-11, 0]], speed: 1.2 },
      cam: [{ at: [6, 2.6, 2.4], look: [-20, 4.8, 0], fov: 46 }, { at: [1, 2.5, 2], look: [-20, 5.2, 0], fov: 46 }] },
    { name: '3-gold', secs: 3.6, monk: { path: [[33.4, -17.6], [33, -12]], speed: .8 },
      cam: [{ at: [18, 3, -6.6], look: [27.4, .5, -13.6], fov: 48 }, { at: [19.4, 2.6, -7.4], look: [27.6, .5, -14], fov: 46 }] },
    { name: '4-pond', secs: 4, monk: { path: [[12.4, 17.6], [2, 17.6]], speed: 1 },
      cam: [{ at: [20.4, 3.6, 17], look: [7, .2, 27], fov: 48 }, { at: [18.6, 2.8, 17.6], look: [6, .2, 27.4], fov: 48 }] },
    { name: '5-whole', secs: 5, monk: { path: [[19.2, -16.4], [19.2, -10]], speed: 1 },
      cam: [{ at: [45.5, 23, -16.5], look: [15, 0, -13], fov: 46 }, { at: [50, 33, -18], look: [9, 0, -12], fov: 46 }] },
  ],
};
