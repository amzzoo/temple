// 唐招提寺（shared/toshodaiji.js）：踏石和中门 → 院子里的金堂 → 斗栱 → 前廊的八根柱 → 升起来看金堂、回廊、东塔。秋天下午，斜光从西南来。
export default {
  map: 'toshodaiji', branch: 'release/2027-01',
  shots: [
    { name: '1-gate', secs: 4.4, monk: { path: [[0, 70], [0, 56]], speed: 1.6 },
      cam: [{ at: [-7, 3.2, 84], look: [2, 3.6, 50], fov: 42 }, { at: [-3.4, 2.7, 77], look: [0, 4, 50], fov: 42 }] },
    { name: '2-court', secs: 4.2, monk: { path: [[-3, 27], [-.5, 13]], speed: 1.6 },
      cam: [{ at: [-12, 2.4, 41], look: [0, 4.6, 0], fov: 40 }, { at: [-7.5, 2.2, 34], look: [0, 5, 0], fov: 41 }] },
    { name: '3-bracket', secs: 3.8, monk: { from: [0, 30] },
      cam: [{ at: [-11, 2.2, 15.5], look: [-6, 5.4, 7], fov: 40 }, { at: [-6.4, 2.6, 14.6], look: [-2.6, 6, 7], fov: 38 }] },
    { name: '4-porch', secs: 4.6, monk: { path: [[-7, 5.6], [8, 5.6]], speed: 1.1 },
      cam: [{ at: [-12, 2.7, 5.7], look: [6, 2.7, 5.8], fov: 46 }, { at: [-9.6, 2.8, 5.8], look: [8, 2.9, 6], fov: 46 }] },
    { name: '5-whole', secs: 5, monk: { path: [[0, 24], [0, 36]], speed: 1.6 },
      cam: [{ at: [-24, 12, 42], look: [6, 4, 2], fov: 44 }, { at: [-38, 27, 60], look: [14, 3, 2], fov: 44 }] },
  ],
};
