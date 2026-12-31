// 忉利天（shared/trayastrimsa.js）：南门里 → 善见城门 → 善法堂前 → 善法堂里 → 帝释宫 → 昼度树 → 三道宝阶 → 升高看全城。约 23.4 秒
export default {
  map: 'trayastrimsa', branch: 'main',
  shots: [
    { name: '1-gate', secs: 3.6, monk: { path: [[0, 191], [0, 183]], speed: 1.9 },
      cam: [{at: [1.6, 2.7, 200], look: [0, 12, 127], fov: 52}, {at: [1.6, 2.5, 193], look: [0, 13, 120], fov: 52}] },
    { name: '2-city', secs: 3.4, monk: { path: [[0, 141], [0, 133]], speed: 1.9 },
      cam: [{at: [3.4, 2.7, 151], look: [0, 8, 110], fov: 62}, {at: [2.6, 2.5, 144], look: [0, 8.6, 110], fov: 62}] },
    { name: '3-hall', secs: 3.6, monk: { path: [[0, 41], [0, 33]], speed: 1.9 },
      cam: [{at: [2.6, 3, 60], look: [-1, 9, 0], fov: 64}, {at: [1.8, 2.8, 53], look: [-1, 9.6, 0], fov: 64}] },
    { name: '4-inside', secs: 3.6, monk: { path: [[3.6, 14], [4.8, 8]], speed: 1.4 },
      cam: [{at: [-1.6, 3, 21], look: [1, 7, -8], fov: 62}, {at: [-1, 2.8, 17], look: [1, 8, -10], fov: 62}] },
    { name: '5-palace', secs: 3.4, monk: { path: [[3, -23], [2, -28.6]], speed: 1.6 },
      cam: [{at: [13, 7, -19], look: [-1, 9, -70], fov: 70}, {at: [11, 8.6, -19.6], look: [-3, 28, -70], fov: 70}] },
    { name: '6-tree', secs: 3.6, monk: { path: [[-156, -148], [-159, -155]], speed: 1.7 },
      cam: [{at: [-150.6, 3, -134], look: [-168, 8.6, -170], fov: 62}, {at: [-152.6, 2.8, -138], look: [-168, 9.4, -170], fov: 62}] },
    { name: '7-stairs', secs: 3.4, monk: { path: [[212.5, 47], [220.5, 47]], speed: 1.9 },
      cam: [{at: [204, 6, 50], look: [256, -22.7, 48], fov: 58}, {at: [209.5, 6, 49.4], look: [262, -25.7, 48], fov: 58}] },
    { name: '8-whole', secs: 4.4, monk: { path: [[0, 176], [0, 168]], speed: 1.8 },
      cam: [{at: [12, 34, 176], look: [0, 16, 20], fov: 56}, {at: [18, 74, 192], look: [0, 12, 0], fov: 56}] },
  ],
};
