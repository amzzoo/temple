// 须弥山（shared/sumeru.js）：海边 → 下级阶道 → 中级守护神 → 四天王天 → 东宫 → 山顶 → 退到海上看整座山。约 20.4 秒
export default {
  map: 'sumeru', branch: 'main',
  shots: [
    { name: '1-shore', secs: 3.6, monk: { path: [[0, 30], [0, 22]], speed: 1.9 },
      cam: [{at: [3, 2.8, 38.6], look: [0, 21, -60], fov: 54}, {at: [2, 2.6, 32], look: [0, 22, -64], fov: 54}] },
    { name: '2-lower', secs: 3.4, monk: { path: [[3, -16], [3, -22]], speed: 1.6 },
      cam: [{at: [7, 4.9, -6], look: [-1, 20, -62], fov: 54}, {at: [6, 6, -11], look: [-1, 21, -66], fov: 54}] },
    { name: '3-guards', secs: 3.4, monk: { path: [[2, -59], [2, -66]], speed: 1.8 },
      cam: [{at: [-3, 17.7, -52], look: [4, 22, -84], fov: 58}, {at: [-2, 18.4, -56], look: [4, 23.3, -88], fov: 58}] },
    { name: '4-kings', secs: 3.6, monk: { path: [[0, -206.5], [0, -213]], speed: 1.7 },
      cam: [{at: [1.6, 62.8, -200.4], look: [0, 69.2, -236], fov: 60}, {at: [2.2, 63, -204.6], look: [0, 68.6, -240], fov: 60}] },
    { name: '5-palace', secs: 3.4, monk: { path: [[19, -257], [26, -256.4]], speed: 1.8 },
      cam: [{at: [9, 62.8, -261], look: [44, 69.2, -255], fov: 56}, {at: [13, 62.6, -260], look: [44, 70.2, -255], fov: 56}] },
    { name: '6-summit', secs: 3.4, monk: { path: [[0, -476], [0, -484]], speed: 1.9 },
      cam: [{at: [2, 123, -469.4], look: [0, 132, -520], fov: 58}, {at: [1.6, 123, -474], look: [0, 132, -520], fov: 58}] },
    { name: '7-whole', secs: 4.4, monk: { path: [[0, 28], [0, 20]], speed: 1.8 },
      cam: [{at: [16, 8, 58], look: [0, 63.6, -150], fov: 56}, {at: [30, 34, 96], look: [0, 89.6, -190], fov: 56}] },
  ],
};
