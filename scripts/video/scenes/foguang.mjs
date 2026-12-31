// 佛光寺（shared/foguang.js）：进山门望东大殿 → 陡阶 → 东大殿前的幢和松 → 斗栱 → 殿里的佛坛 → 退高看整座寺依山往上。下午，太阳在西边，正照殿的正面。
export default {
  map: 'foguang', branch: 'main',
  shots: [
    { name: '1-court', secs: 4, monk: { path: [[-35.5, -.9], [-26, -.9]], speed: 1.6 },
      cam: [{ at: [-49, 3, 3.8], look: [30, 10.6, 0], fov: 40 }, { at: [-44, 2.8, 3.4], look: [30, 11.4, 0], fov: 39 }] },
    { name: '2-stairs', secs: 3.8, monk: { path: [[22.8, 0], [28.4, 0]], speed: .8 },
      cam: [{ at: [6, 10, 6], look: [30, 12.4, 0], fov: 44 }, { at: [11.6, 13, 4], look: [32, 13.6, 0], fov: 44 }] },
    { name: '3-hall', secs: 3.8, monk: { path: [[34.2, -2.4], [39.6, -1.8]], speed: .9 },
      cam: [{ at: [31.6, 15.9, -15], look: [42.6, 17.4, 0], fov: 50 }, { at: [32.6, 15.8, -11.6], look: [42.6, 17.6, 2], fov: 50 }] },
    { name: '4-bracket', secs: 3.4, monk: { from: [34, 8] },
      cam: [{ at: [38.4, 16, -10], look: [42.2, 19, -3], fov: 50 }, { at: [38.2, 16.1, -7.6], look: [42.2, 19.2, -.6], fov: 50 }] },
    { name: '5-altar', secs: 3.8, exposure: 1.35, monk: { path: [[45.6, -1.4], [45.6, 3]], speed: .8 },
      cam: [{ at: [44.5, 16.5, -7.6], look: [52, 16.8, 3], fov: 54 }, { at: [44.7, 16.6, -5.8], look: [52, 16.8, 4], fov: 54 }] },
    { name: '6-whole', secs: 4.6, monk: { path: [[-20, 0], [-32, -.8]], speed: 1.4 },
      cam: [{ at: [-22, 18, 20], look: [34, 11, -2], fov: 44 }, { at: [-44, 30, 32], look: [32, 9, -4], fov: 44 }] },
  ],
};
