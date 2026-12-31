// 婆罗浮屠（shared/borobudur.js）：天没亮时从东路望过去 → 上阶梯、过门 → 第一廊的浮雕 → 走到圆台，天亮起来 → 漏孔塔之间 → 从高处看整座塔朝着日出。
// 天色跟着小和尚站得多高走，只会变亮：次序不要调换。第 4 段 settle: 0，天就在镜头里亮起来
const P = (r, a, y) => [+(r * Math.cos(a)).toFixed(3), y, +(r * Math.sin(a)).toFixed(3)], ring = (r, a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [+(r * Math.cos(t)).toFixed(3), +(r * Math.sin(t)).toFixed(3)]; }); // 角度 0 朝东，往南为正
export default {
  map: 'borobudur', branch: 'release/2027-01',
  shots: [
    { name: '1-road', secs: 4, monk: { path: [[112, .4], [95, 0]], speed: 1.7 },
      cam: [{ at: [123, -1.4, 2.4], look: [40, 9.5, 0], fov: 38 }, { at: [115, -.6, 2], look: [40, 10.5, 0], fov: 38 }] },
    { name: '2-stair', secs: 3.6, monk: { path: [[60.6, 0], [50, 0]], speed: 1.1 },
      cam: [{ at: [68, 2, 1.3], look: [50, 6.4, 0], fov: 44 }, { at: [64.6, 3.2, .7], look: [49, 7.6, 0], fov: 42 }] },
    { name: '3-relief', secs: 3.6, exposure: 1.35, monk: { path: [[47.5, 15], [47.5, 30]], speed: 1 },
      cam: [{ at: [47.9, 7.7, 9.5], look: [46.9, 7.5, 20], fov: 48 }, { at: [47.8, 7.7, 12.5], look: [46.8, 7.6, 22], fov: 46 }] },
    { name: '4-sunrise', secs: 4.8, settle: 0, monk: { path: [[14.5, 0], [18.8, 0]], speed: .75 },
      cam: [{ at: [9.7, 21.1, -.4], look: [60, 13.5, 1], fov: 54 }, { at: [11, 20.8, -.3], look: [60, 14.5, 4], fov: 52 }] },
    { name: '5-circle', secs: 3.6, monk: { path: ring(20.3, -.72, -1.2), speed: 1.1 },
      cam: [{ at: P(20.6, -.36, 17.5), look: P(22, -.95, 17), fov: 48 }, { at: P(20.5, -.48, 17.6), look: P(22, -1.05, 17.1), fov: 46 }] },
    { name: '6-whole', secs: 4.4, monk: { path: ring(9.2, 2.9, 3.6), speed: .9 },
      cam: [{ at: [-24, 27, 8], look: [6, 19, 0], fov: 46 }, { at: [-45, 35, 17], look: [10, 16, 0], fov: 46 }] },
  ],
};
