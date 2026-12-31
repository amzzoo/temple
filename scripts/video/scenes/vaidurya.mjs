// 净琉璃世界（shared/vaidurya.js）：城外大道 → 双阙和城门 → 城里望中台 → 空方座 → 日光阁 → 升高看全城。东是 +x，往东走进城。约 19.8 秒
export default {
  map: 'vaidurya', branch: 'main',
  shots: [
    { name: '1-road', secs: 4, monk: { path: [[-140, 0], [-131, 0]], speed: 1.9 },
      cam: [{at: [-149, 2.6, 2.4], look: [-60, 12, 0], fov: 50}, {at: [-142, 2.4, 1.6], look: [-60, 13, 0], fov: 50}] },
    { name: '2-gate', secs: 3.8, monk: { path: [[-88, 0], [-80, 0]], speed: 1.9 },
      cam: [{at: [-98, 2.8, -3], look: [-60, 10, 1], fov: 62}, {at: [-91, 2.6, -2], look: [-60, 11, 1], fov: 62}] },
    { name: '3-city', secs: 3.8, monk: { path: [[-44, 0], [-36, 0]], speed: 1.9 },
      cam: [{at: [-53, 2.8, 2.2], look: [0, 15.6, 0], fov: 62}, {at: [-46.5, 2.7, 1.6], look: [0, 17.6, 0], fov: 62}] },
    { name: '4-throne', secs: 4, monk: { path: [[-15, 0], [-8.4, 0]], speed: 1.6 },
      cam: [{at: [-22, 3.6, 2.2], look: [2, 6.6, 0], fov: 56}, {at: [-16.4, 3.8, 1.8], look: [2, 6.6, 0], fov: 56}] },
    { name: '5-sun', secs: 3.6, monk: { path: [[-7, 29], [-4.4, 35]], speed: 1.7 },
      cam: [{at: [-11, 3, 19.6], look: [0, 11, 46], fov: 62}, {at: [-10, 2.8, 23], look: [0, 12, 46], fov: 62}] },
    { name: '6-whole', secs: 4.6, monk: { path: [[-116, 0], [-108, 0]], speed: 1.8 },
      cam: [{at: [-130, 8, 20], look: [-30, 8, 0], fov: 54}, {at: [-122, 44, 46], look: [-20, 8, 0], fov: 54}] },
  ],
};
