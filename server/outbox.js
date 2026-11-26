// 静山寺 · 发送队列（ARCHITECTURE §6.3、§8.4，#72）：每个连接一个队列，定时合并成一条 WebSocket 消息发出。
// 只知道"给谁发什么"，不知道规则，也不知道 ws：真正怎么写出去由 write(key, text, n) 决定。
//
// - 一条就原样发；两条以上发成 JSON 数组（batch）。浏览器用 unpack() 拆开，顺序不变。
// - 为什么：200 人时服务器每秒发约 8,000 条消息，每条一次系统呼叫（writev），占了忙碌时间的一半以上（docs/loadtest.md）。
//   每个连接每 100 毫秒最多写一次，系统呼叫的次数就只跟连接数有关，跟消息数无关。
// - 回给发出请求的人的消息（拒绝、确认、快照）由调用的人在处理完请求后立刻 flush(key)，不用等下一轮。
export const FLUSH_MS = 100;

export const pack = (list) => (list.length === 1 ? list[0] : '[' + list.join(',') + ']');

export function createOutbox(write) {
  let q = new Map(); // key -> [已经序列化的 JSON 文字]
  return {
    push(key, text) { const l = q.get(key); if (l) l.push(text); else q.set(key, [text]); },
    flush(key) { const l = q.get(key); if (!l) return; q.delete(key); write(key, pack(l), l.length); },
    // 全部发出。先换一个新的空队列，write 里再 push 的会排到下一轮
    flushAll() { const cur = q; q = new Map(); for (const [key, l] of cur) write(key, pack(l), l.length); },
    drop(key) { q.delete(key); },
    pending(key) { return q.get(key)?.length || 0; },
  };
}
