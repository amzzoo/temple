// 兜率天（shared/tushita.js）：莲花坡 → 七重垣的门 → 大师子座 → 摩尼殿 → 四十九重宝宫下的园 → 升高回看。坡高 16、宝宫 18、摩尼殿 7。约 19.8 秒
export default {
  map: 'tushita', branch: 'main',
  shots: [
    { name: '1-arrive', secs: 4, monk: { path: [[0, 231], [0, 222]], speed: 2 },
      cam: [{at: [2.2, 18.8, 241], look: [4, 10, 110], fov: 58}, {at: [1.2, 18.6, 234], look: [6, 12, 104], fov: 58}] },
    { name: '2-walls', secs: 3.8, monk: { path: [[-52, 134], [-58, 128]], speed: 1.8 },
      cam: [{at: [-44.6, 2.8, 143], look: [-84, 14.8, 102], fov: 60}, {at: [-48, 2.6, 138.6], look: [-86, 15.7, 100], fov: 60}] },
    { name: '3-throne', secs: 3.6, monk: { path: [[29.4, -13], [29.8, -19.5]], speed: 1.8 },
      cam: [{at: [34.6, 2.8, -0.5], look: [30, 11, -40], fov: 64}, {at: [33, 2.6, -6], look: [30, 12, -40], fov: 64}] },
    { name: '4-mani', secs: 3.8, monk: { path: [[114, 19.8], [120.6, 15.6]], speed: 1.8 },
      cam: [{at: [106, 6.4, 27], look: [142, 16, 2], fov: 54}, {at: [110.4, 8, 23.6], look: [142, 17, 2], fov: 54}] },
    { name: '5-garden', secs: 4, monk: { path: [[4, -48], [7, -55.5]], speed: 1.8 },
      cam: [{at: [-2, 3, -35], look: [30, 38, -148], fov: 66}, {at: [0.6, 2.8, -41.5], look: [30, 41, -148], fov: 66}] },
    { name: '6-whole', secs: 4.6, monk: { path: [[0, 233], [0, 224]], speed: 1.8 },
      cam: [{at: [7, 20, 244], look: [-6, 4, 110], fov: 54}, {at: [12, 53.9, 262], look: [-4, 12, 30], fov: 54}] },
  ],
};
