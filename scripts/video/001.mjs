// 第一支：须弥山和忉利天。换一支就复制这一份，改镜头和字幕。
// 镜头：at 镜头在哪、look 看哪、fov 视角（上下的角度）；follow 时两个都从小和尚脚下算起。单位米，北是 -z，y 向上。
// monk：小和尚从哪走到哪（[x, z]，2.4 米/秒）；fly：飞过去（14 米/秒，18 米高；离落脚处 32 米开始往下降，镜头要在那以前结束）；shadow：须弥山的影子以哪里为中心；near：远景设大一点，远处才分得出前后；noBirds：这个镜头不要鸟。
// 字幕：跟着 from 到 to 的镜头；text 一行一条，src 是下面的小字；veil 画面太花时上半边压暗一点。加「」的是经文原句（繁体转成简体，字没有改），出处见 docs/video/001/README.md。
export default {
  id: '001', size: [1080, 1920], hour: 10,
  shots: [
    { name: '01-palace', near: 2, map: 'sumeru', secs: 1.5, ease: 'out', monk: { from: [0, 22] }, shadow: [0, 24, -125], shadowSize: 60,
      cam: [{ at: [0, 33, -80], look: [0, 61, -176], fov: 58 }, { at: [0, 42, -102], look: [0, 69, -176], fov: 58 }] },
    { name: '02-sea', near: 2, map: 'sumeru', secs: 1.9, ease: 'out', monk: { from: [0, 22] }, shadow: [0, 6, -5], shadowSize: 60,
      cam: [{ at: [46, 3, 82], look: [17, 13, 0], fov: 60 }, { at: [32, 11, 76], look: [7, 23, -40], fov: 60 }] },
    { name: '03-lapis', near: 2, map: 'sumeru', secs: 3, monk: { from: [0, 22] }, shadow: [40, 10, -20], shadowSize: 70,
      cam: [{ at: [48, 5, 66], look: [46, 21, -20], fov: 60 }, { at: [26, 18, 54], look: [42, 27, -30], fov: 60 }] },
    { name: '04-jewel', map: 'sumeru', secs: 1.8, monk: { from: [0, 22] }, shadow: [14, 4, 4],
      cam: [{ at: [8.6, 3.4, 13], look: [15.5, 5, 2], fov: 52 }, { at: [8.6, 5.4, 5], look: [15.5, 7, -6], fov: 52 }] },
    { name: '05-front', map: 'sumeru', secs: 1.6, follow: true, monk: { from: [0, 17], to: [0, 27] }, shadow: [0, 2, 10],
      cam: [{ at: [1.6, 1.5, 7.2], look: [.3, 2.7, 0], fov: 50 }, { at: [.8, 1.4, 5.8], look: [.2, 2.6, 0], fov: 50 }] },
    { name: '06-climb', map: 'sumeru', secs: 2.4, follow: true, monk: { from: [7.5, 9], to: [7.5, -9] }, shadow: [8, 3, 2],
      cam: [{ at: [-1.7, 1.5, 4.6], look: [.6, 2.4, -4], fov: 58 }, { at: [-1.1, 2.1, 5.8], look: [.6, 3.4, -6], fov: 58 }] },
    { name: '07-gate', noBirds: true, map: 'sumeru', secs: 1.8, follow: true, monk: { from: [0, -119], to: [0, -128] }, shadow: [0, 24, -125],
      cam: [{ at: [0, 1.8, 8], look: [0, 6, -14], fov: 60 }, { at: [0, 1.6, 6], look: [0, 6, -14], fov: 60 }] },
    // 08 到 16 照放大后的忉利天（#710，shared/trayastrimsa.js）排，坐标是占位，还没有在画面里量过：新版上线后先出小样再定
    { name: '08-gate', map: 'trayastrimsa', secs: 2.2, follow: true, monk: { from: [0, 160], to: [0, 140] }, // 城门仰望：门高 25 米
      cam: [{ at: [1.4, .5, 4.2], look: [0, 13, -20], fov: 64 }, { at: [.8, .5, 3.6], look: [0, 15, -20], fov: 66 }] },
    { name: '09-through', map: 'trayastrimsa', secs: 2.6, follow: true, monk: { from: [0, 115], to: [0, 98] }, // 穿门见城
      cam: [{ at: [0, 1.7, 5.4], look: [0, 3.4, -16], fov: 60 }, { at: [0, 2.3, 6], look: [0, 5, -20], fov: 60 }] },
    { name: '10-street', map: 'trayastrimsa', secs: 2.2, follow: true, monk: { from: [48, 96], to: [48, 70] }, // 街道：两排天宫之间，朝北走
      cam: [{ at: [-2, 1.1, 4.4], look: [1.4, 4, -14], fov: 60 }, { at: [-1, 1.6, 5], look: [.6, 4.6, -16], fov: 60 }] },
    { name: '11-hall', map: 'trayastrimsa', secs: 2.4, follow: true, monk: { from: [0, 48], to: [0, 24] },
      cam: [{ at: [1.4, 1.2, 6], look: [.2, 10, -20], fov: 64 }, { at: [.2, 1.8, 7], look: [0, 10, -20], fov: 64 }] },
    { name: '12-fly', map: 'trayastrimsa', secs: 4, follow: true, monk: { from: [48, 98], to: [48, -104], fly: true }, // 飞：18 米高，比城墙（30 米）低，所以在城里沿着街飞；镜头升上去看到全城
      cam: [{ at: [1.4, 1.8, 4.6], look: [-2, -1.4, -9], fov: 58 }, { at: [3, 4, 7], look: [-5, -1, -12], fov: 60 }, { at: [16, 34, 44], look: [-20, 0, -40], fov: 62 }] },
    { name: '13-cities', near: 2, map: 'trayastrimsa', secs: 2.6, ease: 'out', monk: { from: [0, 200] }, // 全城和远处三十二城
      cam: [{ at: [60, 70, 260], look: [0, 10, -60], fov: 56 }, { at: [90, 120, 300], look: [0, 0, -80], fov: 58 }] },
    { name: '14-pool', map: 'trayastrimsa', secs: 3.2, monk: { from: [169.5, 150] },
      cam: [{ at: [169.5, 3.6, 189], look: [169.5, -1.2, 170], fov: 54 }, { at: [169.5, 27, 173], look: [169.5, -1, 168.5], fov: 54 }] },
    { name: '15-tree', map: 'trayastrimsa', secs: 2, monk: { from: [-163, -159] },
      cam: [{ at: [-155.5, 1.6, -147.5], look: [-168, 15, -167], fov: 64 }, { at: [-151, 7, -141], look: [-168, 16, -167], fov: 64 }] },
    { name: '16-stairs', map: 'trayastrimsa', secs: 2.8, monk: { from: [222, 56.4], to: [240, 56.4] }, // 走右边琉璃那一道
      cam: [{ at: [262, -9, 50], look: [222, -1, 48], fov: 58 }, { at: [254, -5, 50], look: [220, 0, 48], fov: 58 }] },
    { name: '17-end', near: 1, map: 'sumeru', secs: 3.2, ease: 'out', monk: { from: [0, 24] }, shadow: [0, 2, 0], shadowSize: 60,
      cam: [{ at: [0, 1.8, 29.5], look: [0, 6, 0], fov: 60 }, { at: [0, 12, 78], look: [0, 27, -80], fov: 60 }] },
  ],
  captions: [
    { from: '01-palace', to: '02-sea', text: ['这座须弥山', '能走上去'], src: '照《长阿含经》《俱舍论》等做', big: true },
    { from: '03-lapis', text: ['「须弥山南面', '天琉璃所成，', '光照南方」'], src: '《长阿含经》卷十八' },
    { from: '04-jewel', text: ['七宝阶道'], src: '墙、栏、网、树，各有七重' },
    { from: '05-front', to: '06-climb', text: ['你就是', '这个小和尚'] },
    { from: '07-gate', text: ['山顶进去', '是忉利天'] },
    { from: '08-gate', to: '09-through', text: ['善见城'], src: '照《长阿含经》卷二十' },
    { from: '10-street', text: ['「行列分明', '皆如棋道」'], src: '《立世阿毗昙论》卷二' },
    { from: '11-hall', text: ['善法堂'] },
    { from: '12-fly', text: ['「来去无碍」'], src: '《起世经》卷七，说的是诸天' }, // 访客能飞是设计，不能写成经文说人能飞
    { from: '13-cities', text: ['四面三十二城'], src: '数目照《法华经文句纂要》卷一' }, // 注疏，不是经文
    { from: '14-pool', text: ['「又其池中', '生四种花，', '青、黄、赤、白、', '红缥杂色间厕」'], src: '难陀池 ·《长阿含经》卷二十', veil: true },
    { from: '15-tree', text: ['昼度树'] },
    { from: '16-stairs', text: ['「作三道宝阶」'], src: '《摩诃摩耶经》卷上' },
    { from: '17-end', text: ['jingshan.org'], src: '静山寺 · 用浏览器打开就能进去', big: true },
  ],
  cover: { shot: '01-palace', frame: 20, text: ['这座须弥山', '能走上去'], src: '照《长阿含经》《俱舍论》等做', big: true },
};
