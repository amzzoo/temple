// 静山寺 · 运行指标：事件循环延迟、收发消息数、发出字节数、因为太慢被断开的连接数、CPU、内存。
// 只计数，不碰连接。每 WINDOW_MS 毫秒结算一次，/health 显示最近一个完整窗口的结果。
import { monitorEventLoopDelay } from 'node:perf_hooks';

export const WINDOW_MS = 10_000;

export function createMetrics({ windowMs = WINDOW_MS } = {}) {
  const loop = monitorEventLoopDelay({ resolution: 10 });
  loop.enable();
  const c = { in: 0, out: 0, outBytes: 0, slow: 0 }; // 这个窗口的计数
  let total = { slow: 0 };
  let cpu = process.cpuUsage(), at = Date.now();
  let last = null;

  function roll() {
    const now = Date.now(), sec = Math.max(0.001, (now - at) / 1000), u = process.cpuUsage(cpu);
    last = {
      windowSec: +sec.toFixed(1),
      loopMs: { p50: +(loop.percentile(50) / 1e6).toFixed(2), p99: +(loop.percentile(99) / 1e6).toFixed(2), max: +(loop.max / 1e6).toFixed(2) },
      msgsInPerSec: +(c.in / sec).toFixed(1),
      msgsOutPerSec: +(c.out / sec).toFixed(1),
      bytesOutPerSec: Math.round(c.outBytes / sec),
      slowKicked: c.slow,
      cpuPct: +(((u.user + u.system) / 1000 / (sec * 1000)) * 100).toFixed(1), // 占一个核的百分比
    };
    loop.reset(); cpu = process.cpuUsage(); at = now;
    c.in = c.out = c.outBytes = c.slow = 0;
  }
  const timer = setInterval(roll, windowMs); timer.unref();

  return {
    in() { c.in++; },
    out(bytes) { c.out++; c.outBytes += bytes; },
    slow() { c.slow++; total.slow++; },
    // /health 用：最近一个完整窗口 + 现在的连接数、内存
    report(extra = {}) {
      const m = process.memoryUsage();
      return { ...(last || { windowSec: 0 }), slowKickedTotal: total.slow, memMB: { rss: +(m.rss / 1048576).toFixed(1), heap: +(m.heapUsed / 1048576).toFixed(1) }, ...extra };
    },
    roll, // 测试用：立刻结算
    stop() { clearInterval(timer); loop.disable(); },
  };
}
