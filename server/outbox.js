// 静山寺 · 发送队列（ARCHITECTURE §6.3、§8.4，#72）：每个连接一个队列，定时合并成一条 WebSocket 消息发出。
// 只知道"给谁发什么"，不知道规则，也不知道 ws：真正怎么写出去由 write(key, data, n) 决定。
//
// - 排进来的是 shared/wire.js 的记录（Uint8Array）。同一个事件发给 60 个人，记录只编一次、大家共用。
// - 合并：几笔记录接成一条二进制消息，浏览器用 wire.decode() 按顺序拆开。
// - 为什么：200 人时服务器每秒发约 8,000 条消息，每条一次系统呼叫（writev），占了忙碌时间的一半以上（docs/loadtest.md 第五次）。
//   每个连接每 100 毫秒最多写一次，系统呼叫的次数就只跟连接数有关，跟消息数无关。
// - 回给发出请求的人的消息（拒绝、确认、快照）由调用的人在处理完请求后立刻 flush(key)，不用等下一轮。
import { concat } from '../shared/wire.js';
import { FLUSH_MS } from '../shared/rules.js';

export { FLUSH_MS }; // 默认值；实际用后台设定 flush.ms
export const pack = concat;

export function createOutbox(write, now = () => performance.now()) {
  let q = new Map(); // key -> [记录]（l.t0：第一笔排进来的时间）
  return {
    push(key, rec) { const l = q.get(key); if (l) l.push(rec); else { const n = [rec]; n.t0 = now(); q.set(key, n); } },
    flush(key) { const l = q.get(key); if (!l) return; q.delete(key); write(key, pack(l), l.length); },
    // 全部发出。先换一个新的空队列，write 里再 push 的会排到下一轮。
    // 回传：这一轮排最久的那笔等了几毫秒（服务器这边的延迟，不含网络和访客那边；#72 量鞠躬延迟用）
    flushAll() {
      const cur = q; q = new Map(); let wait = 0;
      for (const [key, l] of cur) { const w = now() - l.t0; if (w > wait) wait = w; write(key, pack(l), l.length); }
      return wait;
    },
    drop(key) { q.delete(key); },
    pending(key) { return q.get(key)?.length || 0; },
  };
}
