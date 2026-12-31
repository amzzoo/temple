// 南宋径山寺（shared/jingshansong.js）：双径的石阶 → 五凤楼 → 普光明殿 → 僧堂的长连单 → 升起来看整座寺。上午，太阳在东南。
const PI = Math.PI, pathE = (z) => { const s = (59.5 - z) / 13.5; return [3.1 + 9.8 * Math.sin(PI * s) ** .8 * (1 + .16 * Math.sin(2 * PI * s)), z]; }; // 东边一条，同 shared 的 pathX
export default {
  map: 'jingshansong', branch: 'main',
  shots: [
    { name: '1-path', secs: 4, monk: { path: [58, 56.5, 55, 53.5, 52, 50.5, 49].map(pathE), speed: 1 },
      cam: [{ at: [4.7, -2.2, 63.8], look: [11, -1, 50], fov: 54 }, { at: [5.6, -1.8, 62.2], look: [11.4, 0, 48], fov: 54 }] },
    { name: '2-gate', secs: 4, monk: { path: [[1.8, 41], [1.2, 32]], speed: 1.1 },
      cam: [{ at: [-.8, 3.8, 50.4], look: [0, 5, 31], fov: 54 }, { at: [.6, 3.2, 46.6], look: [0, 5.4, 31], fov: 58 }] },
    { name: '3-hall', secs: 4.2, monk: { path: [[-1.8, 15], [-2, 10.8]], speed: 1.1 },
      cam: [{ at: [-9, 3.4, 25], look: [1, 8.4, -10], fov: 48 }, { at: [-6.4, 3.2, 20.4], look: [1, 9, -10], fov: 50 }] },
    { name: '4-sengtang', secs: 4.4, exposure: 1.3, monk: { path: [[-42.6, -11.4], [-46.4, -11.4]], speed: .7 },
      cam: [{ at: [-38.2, 3.3, -12.4], look: [-52, 2.9, -12], fov: 54 }, { at: [-41, 3.4, -13.6], look: [-52, 2.6, -16.5], fov: 56 }] },
    { name: '5-whole', secs: 5, monk: { path: [[2, 20], [1, 28]], speed: 1.4 },
      cam: [{ at: [-12, 34, 50], look: [0, 4, -8], fov: 48 }, { at: [-20, 48, 68], look: [0, 3, -12], fov: 48 }] },
  ],
};
