// 静山寺 · 后台设定的性能影响（#171，维护者 2026-11-27）：每个设定实测过的影响，后台页画成 1–3 格，悬停或点一下看依据。
// 只放量过的数字，等级照数字算（levelOf），不手写、不编百分比：
//   - 单项相对变化 < 10% 低、10–30% 中、> 30% 高（对照组和这一组都在同一份报告、同一个版本、同样的人数和场景）
//   - 量过但差别在一组和一组之间的波动里：noise（"差异在噪声内"）
//   - 设错了、实际没生效的实验：invalid（"实验无效"），不算等级
//   - 没有这一行的设定：后台显示"未测"
// 不做自动调参，也不在运行时打分。新的压测结果出来就在这里加一行（同一个设定可以有好几行：不同的值、不同的人数）。
// floor：比这个小的绝对差当成噪声（报告里下行只到 0.1 KB/s，差 0.1 不能算成一成）
export const METRICS = { cpu: { name: 'CPU', unit: '%', floor: 3 }, mem: { name: '内存', unit: ' MB', floor: 5 }, down: { name: '每人下行', unit: ' KB/s', floor: 0.1 }, lat: { name: '延迟', unit: ' ms', floor: 20 } };

// 第十三次：1,000 人 stress，一次只改一个参数（docs/loadtest.md"第十三次"）。CPU 是服务器进程（含 worker，100% = 一个核）的中位数，内存是 RSS 最高，下行是每人中位数
const R13 = { at: '1,000 人 stress，3 分钟', ref: 'docs/loadtest.md 第十三次' };
const B1 = { ...R13, ver: '7ef5218' }, B2 = { ...R13, ver: 'bc8801b' };
const DEF1 = { cpu: 82, mem: 209, down: 0.9 }; // 第一批的默认组
const DEF2 = { cpu: 87, mem: 215, down: 3.0 }; // 第二批的默认组（有远处人群，每 2 秒）

// 第二十五次：寺里 2,000 人 + 5 万人经过 Nginx（keepalive）看共享画面、两成拿候补租约，3 分钟（docs/loadtest.md"第二十五次"）。
// CPU 是 Node 进程的平均（Nginx 另计、没变）；延迟是看共享画面、拿租约的回应 p99（4 个压测进程里最大的）。交错跑了两次，各列一行
const R25 = { at: '寺里 2,000 人 + 5 万人看共享画面（经过 Nginx），3 分钟', ref: 'docs/loadtest.md 第二十五次', ver: 'd54ca67' };

// 第二十六次：新的开发机（2 GB、2 核）上 2,000 人 stress，3 分钟，默认和新生代 16 MB 交错各两次（docs/loadtest.md"第二十六次"）。
// CPU 是服务器进程 14 个窗口的中位数，内存是 RSS；第 1 次和第 1 次、第 2 次和第 2 次比
const R26 = { at: '2,000 人 stress，3 分钟（2 GB 开发机）', ref: 'docs/loadtest.md 第二十六次', ver: '8391e62' };

// 第二十七次：2 GB 开发机上 2,000 人 stress（没满载），3 分钟，交错各两次（docs/loadtest.md"第二十七次"）。延迟是合掌送达 p50
const R27 = { at: '2,000 人 stress，3 分钟（2 GB 开发机，没满载）', ref: 'docs/loadtest.md 第二十七次', ver: '8391e62' };

// 第二十八次：2 GB 开发机，空寺 3,000 人在 1 秒内一起入寺（新的 token，压测程序 scripts/burstload.js），直连 Node（docs/loadtest.md"第二十八次"）。
// CPU 是服务器进程每秒一笔里最高的，延迟是入寺 p99（从开连线到收到入寺快照，含排队）
const R28 = { at: '空寺 3,000 人 1 秒内一起入寺（2 GB 开发机，直连 Node）', ref: 'docs/loadtest.md 第二十八次', ver: '8391e62' };

export const PERF = {
  'node.semiSpaceMB': [
    { ...R26, from: 0, to: 16, base: { cpu: 111, mem: 370 }, got: { cpu: 105, mem: 422 }, note: '0 = node 的默认；事件循环 p99 中位 74 → 67 ms（第 1 次）' },
    { ...R26, from: 0, to: 16, base: { cpu: 117, mem: 372 }, got: { cpu: 105, mem: 421 }, note: '事件循环 p99 中位 68 → 78 ms，和第 1 次方向相反，在噪声里（第 2 次）' },
  ],
  // 3,000 人 stress 各一次：CPU 已经满载（160% 上下），省下的系统呼叫被别的工作填掉；延迟是合掌送达 p50
  'flush.ms': [
    { ...R27, from: 100, to: 200, base: { cpu: 112, lat: 80 }, got: { cpu: 100, lat: 135 }, note: '每秒帧数 11,162 → 7,480；事件循环 p99 中位 74 → 63 ms（第 1 次）' },
    { ...R27, from: 100, to: 200, base: { cpu: 109, lat: 80 }, got: { cpu: 107, lat: 142 }, note: '每秒帧数 10,995 → 7,125；事件循环 p99 中位 70 → 79 ms（第 2 次）' },
    { at: '3,000 人 stress，3 分钟（CPU 满载）', ref: 'docs/loadtest.md 第二十五次', ver: 'd54ca67', from: 100, to: 200, base: { cpu: 162, lat: 153 }, got: { cpu: 155, lat: 221 }, note: '每秒帧数 13,007 → 9,535；鞠躬送达 p50 862 → 557 ms（只跑一次）' },
    { at: '3,000 人 stress，3 分钟（CPU 满载）', ref: 'docs/loadtest.md 第二十五次', ver: 'd54ca67', from: 100, to: 300, base: { cpu: 162, lat: 153 }, got: { cpu: 155, lat: 288 }, note: '每秒帧数 13,007 → 7,769；鞠躬送达 p50 862 → 647 ms（只跑一次）' },
  ],
  joinRate: [
    { ...R28, from: 100, to: 200, base: { cpu: 150, lat: 31249 }, got: { cpu: 152, lat: 18208 }, note: '空寺 3,000 人 1 秒内来：实际每秒放进约 96 → 165 人，都在排队、收到位置（只跑一次）' },
    { ...R28, from: 100, to: 500, base: { cpu: 150, lat: 31249 }, got: { cpu: 184, lat: 23819 }, note: '比 200 慢：服务器忙不过来，没有人排队，最慢的 24 秒听不到服务器（浏览器 15 秒就会重连）（只跑一次）' },
    { ...R28, from: 100, to: 1000, base: { cpu: 150, lat: 31249 }, got: { cpu: 180, lat: 24894 }, note: '和 500 一样：没有人排队（只跑一次）' },
  ],
  'listen.backlog': [
    { ...R28, from: 16384, to: 4096, base: { cpu: 184, lat: 23819 }, got: { cpu: 180, lat: 24964 }, note: '3,000 人 1 秒内入寺、joinRate 500：listen 队列最深 2,321 / 2,282，都没满、没丢（只跑一次）' },
    { ...R25, from: 511, to: 4096, base: { cpu: 106, lat: 10321 }, got: { cpu: 108, lat: 8952 }, note: '排不下被系统丢掉的连线 23,809 → 0 次，Nginx 502 181 → 0（第 1 次）' },
    { ...R25, from: 511, to: 4096, base: { cpu: 108, lat: 10946 }, got: { cpu: 105, lat: 6933 }, note: '排不下被系统丢掉的连线 19,656 → 0 次，Nginx 502 216 → 0（第 2 次）' },
  ],
  'near.far': [
    { ...B1, from: 120, to: 0, base: DEF1, got: { cpu: 48, mem: 151, down: 0.4 }, note: '关掉远处两层（维护者决定保留，#165）' },
    { ...B1, from: 120, to: 200, base: DEF1, got: { cpu: 89, mem: 253, down: 1.1 } },
    { ...B2, from: 120, to: 60, invalid: true, note: '设错了：far 要 ≥ max（80），服务器如实报"合起来不对"，这一组兴趣范围用了默认值；不算' },
  ],
  'near.everyMs': [{ ...B1, from: 500, to: 1000, base: DEF1, got: { cpu: 65, mem: 217, down: 0.9 }, note: '走近的人最多晚 1 秒出现在名单上' }],
  'near.farMs': [{ ...B1, from: 3000, to: 1000, base: DEF1, got: { cpu: 93, mem: 225, down: 0.9 } }],
  'near.distMax': [
    { ...B1, from: 80, to: 0, base: DEF1, got: { cpu: 75, mem: 183, down: 0.8 } },
    { ...B1, from: 80, to: 200, base: DEF1, got: { cpu: 82, mem: 255, down: 0.9 } },
  ],
  'near.k': [
    { ...B1, from: 60, to: 40, noise: true, base: DEF1, got: { cpu: 78, mem: 221, down: 0.9 }, note: 'exit、max 一起改成 50、60' },
    { ...B1, from: 60, to: 80, noise: true, base: DEF1, got: { cpu: 86, mem: 221, down: 1.0 }, note: 'exit、max 一起改成 90、100；鞠躬 p99 最差，但只跑一次' },
  ],
  'crowd.ms': [
    { ...B2, from: 2000, to: 0, base: DEF2, got: { cpu: 88, mem: 215, down: 0.9 }, note: '关掉远处人群' },
    { ...B2, from: 2000, to: 5000, base: DEF2, got: { cpu: 87, mem: 216, down: 1.8 } },
    { ...B2, from: 2000, to: 10000, base: DEF2, got: { cpu: 85, mem: 219, down: 1.4 } },
  ],
};

// 量的时候一组和一组之间的波动：比这个小的变化当成噪声（第十三次：同样的默认跑两次，CPU 差约 5%）
export const NOISE = 0.06;
// 一个数字的变化 → 等级 0 噪声、1 低、2 中、3 高
export function levelOf(base, got, m) {
  if (!(base > 0) || !Number.isFinite(got)) return null;
  if (Math.abs(got - base) <= (METRICS[m]?.floor ?? 0) + 1e-9) return 0;
  const r = Math.abs(got - base) / base;
  return r < NOISE ? 0 : r < 0.1 ? 1 : r <= 0.3 ? 2 : 3;
}
// 一行实验 → [{ m, base, got, pct, level }]（每一项指标）
export function effects(e) {
  if (e.invalid || !e.base || !e.got) return [];
  return Object.keys(METRICS).filter((m) => e.base[m] !== undefined && e.got[m] !== undefined)
    .map((m) => ({ m, base: e.base[m], got: e.got[m], pct: Math.round(((e.got[m] - e.base[m]) / e.base[m]) * 100), level: e.noise ? 0 : levelOf(e.base[m], e.got[m], m) }));
}
// 一个设定的总结：最高的等级和它是哪一项；没有资料 → null（"未测"），都无效 → 'invalid'，都在噪声内 → 0
export function summary(key) {
  const rows = PERF[key]; if (!rows?.length) return null;
  const all = rows.flatMap((e) => effects(e).map((x) => ({ ...x, e })));
  if (!all.length) return { level: 'invalid' };
  const top = all.reduce((a, b) => (b.level > a.level ? b : a));
  return { level: top.level, m: top.m };
}
