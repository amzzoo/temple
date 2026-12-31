// 那烂陀寺（shared/world.js）：山门里 → 西南主塔 → 中轴大道 → 僧房院 → 大殿前 → 殿里 → 升高看全寺。约 20.6 秒
export default {
  map: 'nalanda', branch: 'main',
  shots: [
    { name: '1-gate', secs: 3.6, monk: { path: [[0, 64], [0, 56]], speed: 1.9 },
      cam: [{at: [2, 2.8, 72], look: [0, 6, 10], fov: 54}, {at: [1.4, 2.6, 65], look: [0, 6.4, 6], fov: 54}] },
    { name: '2-stupa', secs: 3.4, monk: { path: [[-27, 45], [-33, 42.6]], speed: 1.7 },
      cam: [{at: [-18, 2.8, 49.6], look: [-48, 7, 36], fov: 60}, {at: [-22, 2.6, 47.6], look: [-48, 8, 36], fov: 60}] },
    { name: '3-avenue', secs: 3.4, monk: { path: [[0, 5], [0, -3]], speed: 1.9 },
      cam: [{at: [3, 2.8, 14], look: [0, 6, -60], fov: 52}, {at: [2.4, 2.6, 7.4], look: [0, 6.6, -60], fov: 52}] },
    { name: '4-court', secs: 3.6, monk: { path: [[-30, -35], [-36, -35]], speed: 1.6 },
      cam: [{at: [-23.6, 3, -33.6], look: [-46, 3, -36], fov: 64}, {at: [-28.4, 2.8, -34], look: [-46, 3.2, -36], fov: 64}] },
    { name: '5-hall', secs: 3.4, monk: { path: [[3, -28], [3, -35]], speed: 1.8 },
      cam: [{at: [5.4, 2.8, -18], look: [-1, 6, -60], fov: 60}, {at: [4.6, 2.7, -24], look: [-1, 7, -60], fov: 60}] },
    { name: '6-inside', secs: 3.6, monk: { path: [[1.8, -52], [1.8, -58]], speed: 1.6 },
      cam: [{at: [3.4, 3, -43.6], look: [0, 3.6, -72], fov: 60}, {at: [2.8, 2.9, -49], look: [0, 4, -72], fov: 60}] },
    { name: '7-whole', secs: 4.4, monk: { path: [[0, 60], [0, 52]], speed: 1.8 },
      cam: [{at: [19, 9, 68], look: [-4, 4, 10], fov: 56}, {at: [26, 42, 92], look: [-6, 0, 2], fov: 56}] },
  ],
};
