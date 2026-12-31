// 竹林精舍（shared/bamboo.js）：进门的竹荫路 → 池边 → 西边的讲堂 → 竹林里 → 禅修场和佛像亭 → 升高回看。约 19.8 秒
export default {
  map: 'bamboo', branch: 'main',
  shots: [
    { name: '1-gate', secs: 4, monk: { path: [[0, 41], [0, 33]], speed: 1.8 },
      cam: [{at: [0.9, 2.6, 49], look: [0, 3.4, 8], fov: 54}, {at: [0.8, 2.4, 42], look: [0, 3.6, 6], fov: 54}] },
    { name: '2-pond', secs: 3.8, monk: { path: [[-3, 23], [-3, 16]], speed: 1.7 },
      cam: [{at: [-0.6, 2.8, 32], look: [-13, -0.4, 9], fov: 54}, {at: [-1.2, 2.6, 26.6], look: [-13.4, 0, 6], fov: 54}] },
    { name: '3-hall', secs: 3.6, monk: { path: [[-3, 6], [-6.4, 2.2]], speed: 1.5 },
      cam: [{at: [1.6, 3, 12.6], look: [-13, 2.6, -2], fov: 54}, {at: [-0.8, 2.8, 9.4], look: [-13, 2.8, -2], fov: 54}] },
    { name: '4-grove', secs: 3.8, monk: { path: [[-13, -14], [-16.6, -19.4]], speed: 1.6 },
      cam: [{at: [-7.6, 2.6, -7], look: [-26, 3.6, -32], fov: 56}, {at: [-10, 2.4, -10.4], look: [-27, 4.2, -34], fov: 56}] },
    { name: '5-shrine', secs: 4, monk: { path: [[0, -31], [0, -38.6]], speed: 1.8 },
      cam: [{at: [1.6, 2.8, -22], look: [0, 1.8, -48], fov: 50}, {at: [1.1, 2.6, -29], look: [0, 2, -48], fov: 50}] },
    { name: '6-whole', secs: 4.6, monk: { path: [[0, 30], [0, 22]], speed: 1.8 },
      cam: [{at: [2, 7, 42], look: [0, 1, 8], fov: 56}, {at: [7, 34, 56], look: [0, 0, -6], fov: 56}] },
  ],
};
