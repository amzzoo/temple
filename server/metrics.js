// 静山寺 · 运行指标：事件循环延迟、收发消息数、发出字节数、因为太慢被断开的连接数、CPU、内存、兴趣范围重算、各项耗时。
// 只计数，不碰连接。每 WINDOW_MS 毫秒结算一次，/health 显示最近一个完整窗口的结果。
import { monitorEventLoopDelay } from 'node:perf_hooks';

export const WINDOW_MS = 10_000;
// 事件循环延迟的取样间隔。Node 记下的是两次取样之间的总时间（含取样间隔本身），
// 所以闲着的时候也是约 RESOLUTION 毫秒（#63：Linux 上 p50 一直是 10.1 ms）。报告里减掉它，只留"比预定晚了多少"。
export const RESOLUTION_MS = 10;
const lag = (ns) => +Math.max(0, ns / 1e6 - RESOLUTION_MS).toFixed(2);
const r2 = (x) => +x.toFixed(2);
// 一帧 WebSocket 消息在线上大约多少字节（估计，#72）：
//   WebSocket 标头 2–4 字节 + TLS 1.3 记录 22 字节（5 标头 + 1 类型 + 16 认证）+ 每个 TCP 封包 52 字节（IPv4 20 + TCP 20 + 时间戳 12），
//   封包最多装 1,448 字节。假设每帧自己一个 TLS 记录、不和别的帧共用封包（服务器关了 Nagle，这是常态）。
//   不算 TCP 的 ACK（那是访客的上行）和以太网标头。第四次压测量到网卡 1.76 KB/s、应用层 0.86 KB/s，和这个估计接近（每帧一条约 70 字节的消息时 ≈ 2.1 倍）。
export const wireBytes = (bytes) => { const ws = bytes < 126 ? 2 : bytes < 65536 ? 4 : 10, body = bytes + ws + 22; return body + Math.ceil(body / 1448) * 52; };
// 一组耗时（毫秒）→ 次数、p50 / p99 / max、合计
export function summary(a) {
  const s = [...a].sort((x, y) => x - y), at = (q) => s[Math.min(s.length - 1, Math.floor(q * s.length))];
  return { n: s.length, p50: r2(at(0.5)), p99: r2(at(0.99)), max: r2(s[s.length - 1]), totalMs: r2(s.reduce((x, y) => x + y, 0)) };
}

export function createMetrics({ windowMs = WINDOW_MS } = {}) {
  const loop = monitorEventLoopDelay({ resolution: RESOLUTION_MS });
  loop.enable();
  const zero = () => ({ in: 0, out: 0, frames: 0, outBytes: 0, slow: 0, near: 0, nearMs: 0, nearMax: 0, nearMsgs: 0, nearViewers: 0, nearSkipped: 0, times: new Map(), kinds: new Map(), wire: 0 });
  let c = zero(); // 这个窗口的计数
  let total = { slow: 0 };
  let cpu = process.cpuUsage(), at = Date.now();
  let last = null;

  function roll() {
    const now = Date.now(), sec = Math.max(0.001, (now - at) / 1000), u = process.cpuUsage(cpu);
    last = {
      windowSec: +sec.toFixed(1),
      loopMs: { p50: lag(loop.percentile(50)), p99: lag(loop.percentile(99)), max: lag(loop.max) }, // 已减掉取样间隔
      msgsInPerSec: +(c.in / sec).toFixed(1),
      msgsOutPerSec: +(c.out / sec).toFixed(1),     // 逻辑上的消息数（合并前）
      framesOutPerSec: +(c.frames / sec).toFixed(1), // 实际写出的 WebSocket 消息数（合并后）
      bytesOutPerSec: Math.round(c.outBytes / sec),
      slowKicked: c.slow,
      cpuPct: +(((u.user + u.system) / 1000 / (sec * 1000)) * 100).toFixed(1), // 占一个核的百分比
      // 兴趣范围重算：每次平均 / 最长几毫秒（含发出 join / leave），每秒因此发出几条 join / leave
      near: { avgMs: c.near ? +(c.nearMs / c.near).toFixed(2) : 0, maxMs: +c.nearMax.toFixed(2), msgsPerSec: +(c.nearMsgs / sec).toFixed(1), skippedPct: c.nearViewers ? +((100 * c.nearSkipped) / c.nearViewers).toFixed(1) : 0 },
      // 各项在主线程上花的时间（#72 第 1 步）：每次 p50 / p99 / max，和这个窗口的合计（totalMs ÷ 窗口长度 ≈ 占一个核的比例）
      timings: Object.fromEntries([...c.times].map(([k, a]) => [k, summary(a)])),
      // 按消息类型：每秒几条、几字节（应用层，合并前）
      kinds: Object.fromEntries([...c.kinds].sort((a, b) => b[1].bytes - a[1].bytes).map(([k, v]) => [k, { perSec: +(v.n / sec).toFixed(1), bytesPerSec: Math.round(v.bytes / sec) }])),
      // 估计的线上字节（含 WebSocket、TLS、TCP/IP 的封包开销，见 wireBytes）。只是估计，不是网卡量到的
      wireEstBytesPerSec: Math.round(c.wire / sec),
    };
    loop.reset(); cpu = process.cpuUsage(); at = now;
    c = zero();
  }
  const timer = setInterval(roll, windowMs); timer.unref();

  return {
    in() { c.in++; },
    out(bytes, n = 1) { c.out += n; c.frames++; c.outBytes += bytes; c.wire += wireBytes(bytes); }, // n：这一帧合并了几条消息
    kind(name, bytes, n = 1) { const k = c.kinds.get(name); if (k) { k.n += n; k.bytes += bytes * n; } else c.kinds.set(name, { n, bytes: bytes * n }); },
    slow() { c.slow++; total.slow++; },
    // viewers：这一批几个观看者；skipped：其中几个因为附近没人动而跳过（增量重算）
    near(ms, msgs, viewers = 0, skipped = 0) { c.near++; c.nearMs += ms; c.nearMax = Math.max(c.nearMax, ms); c.nearMsgs += msgs; c.nearViewers += viewers; c.nearSkipped += skipped; this.time('near', ms); },
    time(name, ms) { const a = c.times.get(name); if (a) a.push(ms); else c.times.set(name, [ms]); },
    // /health 用：最近一个完整窗口 + 现在的连接数、内存
    report(extra = {}) {
      const m = process.memoryUsage();
      return { ...(last || { windowSec: 0 }), slowKickedTotal: total.slow, memMB: { rss: +(m.rss / 1048576).toFixed(1), heap: +(m.heapUsed / 1048576).toFixed(1), external: +(m.external / 1048576).toFixed(1), arrayBuffers: +(m.arrayBuffers / 1048576).toFixed(1) }, ...extra };
    },
    windowMs, // 一个窗口多长（后台的负载历史照它取样，#139）
    roll, // 测试用：立刻结算
    stop() { clearInterval(timer); loop.disable(); },
  };
}
