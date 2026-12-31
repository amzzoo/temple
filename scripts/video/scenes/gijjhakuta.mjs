// 灵鹫山（shared/gijjhakuta.js）：石阶上山 → 南崖的石室 → 山顶像鹫喙的岩石 → 望王舍城 → 升到山顶上看。傍晚前，太阳在西南。
export default {
  map: 'gijjhakuta', branch: 'main',
  shots: [
    { name: '1-ascent', secs: 4.2, monk: { path: [[-13, 38.9], [2, 36.2]], speed: 1.2 },
      cam: [{ at: [-21.4, 6.6, 41.4], look: [24, 13.5, 30], fov: 48 }, { at: [-17.4, 7.4, 40], look: [24, 14.5, 30], fov: 48 }] },
    { name: '2-cave', secs: 4, monk: { path: [[-17.6, -20.2], [-8, -21.9]], speed: 1 },
      cam: [{ at: [-24.6, 31.6, -18.4], look: [-4, 33.6, -22.4], fov: 52 }, { at: [-21.6, 32.2, -19.3], look: [-4, 34.2, -22.6], fov: 52 }] },
    { name: '3-vulture', secs: 4.4, monk: { path: [[3.4, -49.6], [-4, -49.6]], speed: .9 },
      cam: [{ at: [10.4, 43.2, -47.4], look: [-14, 45, -50], fov: 48 }, { at: [6.8, 42.9, -47.8], look: [-14, 45.6, -50], fov: 48 }] },
    { name: '4-valley', secs: 3.8, monk: { from: [6, -49] },
      cam: [{ at: [-9.4, 43, -46], look: [-132, 8, 24], fov: 42 }, { at: [-12, 43.4, -44.6], look: [-132, 6, 26], fov: 39 }] },
    { name: '5-whole', secs: 4.8, monk: { path: [[-3, -49], [4, -49]], speed: 1 },
      cam: [{ at: [9, 47, -52], look: [-40, 33, -30], fov: 48 }, { at: [20, 56, -60], look: [-40, 30, -26], fov: 48 }] },
  ],
};
