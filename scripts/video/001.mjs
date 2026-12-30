// 第一支：须弥山和忉利天。换一支就复制这一份，改镜头和字幕。
// 镜头：at 镜头在哪、look 看哪、fov 视角（上下的角度）；follow 时两个都从小和尚脚下算起。单位米，北是 -z，y 向上。
// monk：小和尚从哪走到哪（[x, z]，2.4 米/秒）；fly：飞过去（14 米/秒；快到落脚处会往下降，镜头要在那以前结束）；shadow：须弥山的影子以哪里为中心；high：开拍时已经飞在几米高（不写就从地上起飞；忉利天飞稳 66 米，规则在 shared/room.js 的 flyHigh）；wait：先站过去等几秒，让走近才下载的人物、晚一点才换上的细模型出来；near：远景设大一点，远处才分得出前后；noBirds：这个镜头不要鸟。
// 字幕：跟着 from 到 to 的镜头；text 一行一条，src 是下面的小字；veil 画面太花时上半边压暗一点。加「」的是经文原句（繁体转成简体，字没有改），出处见 docs/video/001/README.md。
export default {
  id: '001', size: [1080, 1920], hour: 10,
  shots: [
    // ---- 须弥山（shared/sumeru.js） ----
    { name: '01-palace', near: 1, map: 'sumeru', secs: 1.6, ease: 'out', monk: { from: [0, -385] },
      cam: [{ at: [0, 104, -372], look: [0, 152, -520], fov: 62 }, { at: [0, 112, -408], look: [0, 156, -520], fov: 60 }] },
    { name: '02-sea', near: 2, map: 'sumeru', secs: 2, ease: 'out', monk: { from: [0, 30] },
      cam: [{ at: [50, 7, 150], look: [8, 46, -120], fov: 58 }, { at: [30, 15, 122], look: [3, 56, -120], fov: 58 }] },
    { name: '03-lapis', near: 1, map: 'sumeru', secs: 2.8, monk: { from: [20, 30] },
      cam: [{ at: [62, 5, 74], look: [66, 34, -60], fov: 60 }, { at: [44, 16, 60], look: [62, 44, -80], fov: 60 }] },
    { name: '04-trees', map: 'sumeru', secs: 2.4, monk: { from: [-4, -20] }, // 七重宝树：从阶道上往东看，一重比一重高
      cam: [{ at: [1, 20, 6], look: [24, 14, -36], fov: 60 }, { at: [1, 25, -14], look: [25, 18, -58], fov: 60 }] },
    { name: '05-front', map: 'sumeru', secs: 1.6, follow: true, monk: { from: [0, 15], to: [0, 27] },
      cam: [{ at: [1.2, 1.1, 4.8], look: [.2, 1.5, 0], fov: 50 }, { at: [.6, 1, 3.8], look: [.12, 1.4, 0], fov: 50 }] },
    { name: '06-climb', map: 'sumeru', secs: 2.2, follow: true, monk: { from: [4, -8], to: [4, -24] },
      cam: [{ at: [-1.3, 1.1, 3.4], look: [.5, 2, -4], fov: 58 }, { at: [-.8, 1.6, 4.4], look: [.5, 2.8, -6], fov: 58 }] },
    { name: '07-kings', map: 'sumeru', secs: 2, wait: 8, follow: true, monk: { from: [0, -207], to: [0, -216] }, // 四天王宫：南面增长天的一座
      cam: [{ at: [1.4, 1.2, 5.4], look: [0, 6.4, -12], fov: 62 }, { at: [.9, 1.2, 4.4], look: [0, 5.6, -12], fov: 62 }] },
    { name: '08-king', map: 'sumeru', secs: 1.8, wait: 5, follow: true, monk: { from: [0, -219], to: [0, -223.4] },
      cam: [{ at: [1, 1.3, 4.4], look: [0, 3, -7], fov: 62 }, { at: [.8, 1.3, 4.2], look: [0, 2.9, -5], fov: 64 }] },
    { name: '09-summit', map: 'sumeru', secs: 1.8, follow: true, monk: { from: [0, -478], to: [0, -490] },
      cam: [{ at: [.8, 1.3, 5], look: [0, 7, -16], fov: 62 }, { at: [.4, 1.3, 4.8], look: [0, 6.4, -16], fov: 64 }] },
    // ---- 忉利天（shared/trayastrimsa.js） ----
    { name: '10-arch', map: 'trayastrimsa', secs: 2.6, follow: true, monk: { from: [0, 207], to: [0, 195] }, // 站在南门门洞里望天城
      cam: [{ at: [.5, 1.5, 5], look: [0, 8, -30], fov: 64 }, { at: [.2, 1.6, 4.2], look: [0, 9, -30], fov: 62 }] },
    { name: '11-gate', map: 'trayastrimsa', secs: 1.8, follow: true, monk: { from: [0, 145], to: [0, 133] }, // 城门仰望
      cam: [{ at: [1.4, 1, 5.6], look: [-.5, 10, -20], fov: 68 }, { at: [1, 1, 5.2], look: [-.4, 10.6, -20], fov: 68 }] },
    { name: '12-street', map: 'trayastrimsa', secs: 2.2, follow: true, monk: { from: [47, 88], to: [47, 70] }, // 穿过街道
      cam: [{ at: [-1.2, 1.1, 4.4], look: [.4, 5, -20], fov: 62 }, { at: [-.6, 1.7, 5], look: [.2, 6, -20], fov: 62 }] },
    { name: '13-hall', map: 'trayastrimsa', secs: 2.4, follow: true, monk: { from: [0, 20], to: [0, 8] }, // 善法堂里
      cam: [{ at: [1, 1.5, 5.4], look: [0, 6.4, -16], fov: 62 }, { at: [.3, 1.8, 5], look: [0, 7, -16], fov: 62 }] },
    { name: '14-rise', map: 'trayastrimsa', secs: 3.6, ease: 'linear', follow: true, monk: { from: [24, 150], to: [24, -600], fly: true }, // 起飞，越过城墙
      cam: [{ at: [1, 1, 4.6], look: [-1, 3, -10], fov: 58 }, { at: [1.6, 2, 6], look: [-3, -1, -14], fov: 60 }] },
    { name: '15-over', near: .3, map: 'trayastrimsa', secs: 3, ease: 'linear', follow: true, monk: { from: [30, 112], to: [30, -600], fly: true, high: 66 }, // 飞过全城：镜头比人低一点，人衬在天上
      cam: [{ at: [-.7, -.3, 4.8], look: [-2.2, -2, -10], fov: 62 }, { at: [-.9, .1, 6.4], look: [-1.8, -1.8, -10], fov: 62 }] },
    { name: '16-cities', near: .3, map: 'trayastrimsa', secs: 2.8, ease: 'linear', follow: true, monk: { from: [-130, -95], to: [-130, -600], fly: true, high: 66 }, // 远处云中的三十二宫城：北面，有金光的一侧
      cam: [{ at: [-1, -.3, 5.2], look: [1.2, 1, -12], fov: 58 }, { at: [-1.5, -.3, 6.8], look: [1.4, 1, -12], fov: 58 }] },
    { name: '17-pool', map: 'trayastrimsa', secs: 3.2, monk: { from: [169.5, 150] }, // 难陀池
      cam: [{ at: [169.5, 3.6, 189], look: [169.5, -1.2, 170], fov: 54 }, { at: [169.5, 27, 173], look: [169.5, -1, 168.5], fov: 54 }] },
    { name: '18-tree', map: 'trayastrimsa', secs: 2, wait: 8, monk: { from: [-157.8, -152.7], to: [-163, -159] }, // 昼度树
      cam: [{ at: [-152, 1.4, -147], look: [-168, 14, -168], fov: 64 }, { at: [-150, 3.4, -144.5], look: [-166.5, 14, -168], fov: 64 }] },
    { name: '19-stairs', map: 'trayastrimsa', secs: 2.6, follow: true, monk: { from: [226, 56.4], to: [240, 56.4] }, // 三道宝阶：走右边琉璃那一道
      cam: [{ at: [4.8, 1.7, 1.1], look: [-10, 3.2, -4.6], fov: 62 }, { at: [6, 2.2, 1.1], look: [-10, 3.2, -5.4], fov: 62 }] },
    { name: '20-end', near: 1, map: 'sumeru', secs: 3.2, ease: 'out', monk: { from: [0, 24] },
      cam: [{ at: [0, 1.4, 28.5], look: [0, 5, 0], fov: 60 }, { at: [0, 16, 110], look: [0, 40, -80], fov: 60 }] },
  ],
  captions: [
    { from: '01-palace', to: '02-sea', text: ['这座须弥山', '能走上去'], src: '照《长阿含经》《俱舍论》等做', big: true },
    { from: '03-lapis', text: ['「须弥山南面', '天琉璃所成，', '光照南方」'], src: '《长阿含经》卷十八' },
    { from: '04-trees', text: ['七重行树'], src: '墙、栏、网、树，各有七重' },
    { from: '05-front', to: '06-climb', text: ['你就是', '这个小和尚'] },
    { from: '07-kings', to: '08-king', text: ['半山，四天王宫'], src: '照《长阿含经》卷十八' },
    { from: '09-summit', text: ['山顶进去', '是忉利天'] },
    { from: '10-arch', to: '11-gate', text: ['善见城'], src: '照《长阿含经》卷二十' },
    { from: '12-street', text: ['「行列分明', '皆如棋道」'], src: '《立世阿毗昙论》卷二' },
    { from: '13-hall', text: ['善法堂'] },
    { from: '14-rise', to: '15-over', text: ['「来去无碍」'], src: '《起世经》卷七，说的是诸天' }, // 访客能飞是设计，不能写成经文说人能飞
    { from: '16-cities', text: ['云中三十二城'], src: '数目照《法华经文句纂要》卷一' }, // 注疏，不是经文
    { from: '17-pool', text: ['「又其池中', '生四种花，', '青、黄、赤、白、', '红缥杂色间厕」'], src: '难陀池 ·《长阿含经》卷二十', veil: true },
    { from: '18-tree', text: ['昼度树'] },
    { from: '19-stairs', text: ['「作三道宝阶」'], src: '《摩诃摩耶经》卷上' },
    { from: '20-end', text: ['jingshan.org'], src: '静山寺 · 用浏览器打开就能进去', big: true },
  ],
  cover: { shot: '01-palace', frame: 8, text: ['这座须弥山', '能走上去'], src: '照《长阿含经》《俱舍论》等做', big: true },
};
