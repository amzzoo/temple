// 桑奇大塔（shared/sanchi.js）：上山看到塔 → 南门 → 门柱的浮雕 → 台上右绕 → 升起来看全塔。清晨，太阳在东偏南。
// 栏位和 ../001.mjs 一样；monk.path 是一串 [x, z]。角度 a：0 正南，往东为正；右绕是 a 越来越小
const ring = (r, a, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [r * Math.sin(t), r * Math.cos(t)]; });
const P = (r, a, y) => [r * Math.sin(a), y, r * Math.cos(a)];
export default {
  id: 'sanchi', map: 'sanchi',
  shots: [
    { name: '1-hill', secs: 5.6, monk: { path: [[6.6, 71], [3.4, 60], [1, 50]], speed: 1.9 },
      cam: [{ at: [6, -2.2, 85], look: [2.4, 6, 0], fov: 34 }, { at: [2.6, .2, 73], look: [1.6, 6.6, 0], fov: 36 }] },
    { name: '2-gate', secs: 5, monk: { from: [-12, 60] },
      cam: [{ at: [-4.6, 1.7, 41], look: [.4, 5.2, 28], fov: 42 }, { at: [-2.2, 2.6, 36.6], look: [.3, 7.6, 28], fov: 44 }] },
    { name: '3-relief', secs: 5.6, monk: { from: [-12, 60] },
      cam: [{ at: [2.6, 1.5, 31.6], look: [1.38, 1.6, 28.4], fov: 40 }, { at: [2.7, 5, 31.8], look: [1.38, 5.4, 28.4], fov: 40 }] },
    { name: '4-deck', secs: 5.6, monk: { path: ring(19, 1.84, 1), speed: 1.35 },
      cam: [{ at: P(19.3, 1.45, 6.7), look: P(19.2, 1.86, 5.9), fov: 44 }, { at: P(19.3, 1.05, 6.9), look: P(19.2, 1.47, 5.9), fov: 44 }] },
    { name: '5-whole', secs: 6.2, monk: { from: [-12, 60] },
      cam: [{ at: [13, 6, 43], look: [.6, 6.6, 4], fov: 44 }, { at: [21, 17, 48], look: [0, 6, 0], fov: 46 }] },
  ],
};
