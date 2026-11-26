// 静山寺 · 连线的生命周期（纯逻辑）：开连线、等快照、断线重连、服务器说 bye 时怎么等。
// 服务器把同一个连接的消息合并发出（#72）：一条 WebSocket 消息是一个对象，或是一个对象的数组（batch），按顺序处理。
// WebSocket、计时器、随机数、画面都从外面传进来，测试可以换成模拟的（#46、#47）。
//
// 规则：
// - 每条连线有自己的"15 秒内没收到快照就关掉重来"计时器；旧连线关掉时只清自己的，不会动到新连线的（#46）。
// - 旧连线的消息和关闭一律不理（已经换成新连线了）。
// - 服务器送了 bye，就由 onBye 决定怎么办（等 30 秒、60 秒、请刷新…）；随后的关闭不再另外安排重连，
//   不会把满员 / 繁忙的等待时间和横幅盖掉（#47）。
// 一条 WebSocket 消息拆成消息列表（一个对象，或 batch 数组）；不是 JSON、不是对象的丢掉
export function unpack(text) {
  let m; try { m = JSON.parse(text); } catch { return []; }
  return (Array.isArray(m) ? m : [m]).filter((x) => x && typeof x === 'object' && !Array.isArray(x));
}

export function createConn({
  open,              // () => WebSocket（可能丢出例外）
  onOpen,            // (sock) => void：连上了，送 hello
  onMessage,         // (msg) => void：这条连线是现在的连线时才会叫
  onBye,             // (reason) => void：决定怎么办（可以叫 retry / 什么都不做）
  ui,                // { connecting(again: boolean), offline() }
  isLive,            // () => boolean：已经收到快照
  isStopped,         // () => boolean：已经决定不再重连（例如版本不对）
  timers = { set: (f, ms) => setTimeout(f, ms), clear: (id) => clearTimeout(id) },
  random = Math.random,
  snapMs = 15000,
}) {
  let ws = null, reconnects = 0, retryTimer = 0;

  function retry(ms) {
    timers.clear(retryTimer);
    retryTimer = timers.set(connect, ms ?? Math.min(20000, 1000 * 2 ** reconnects) * (0.5 + random()));
    reconnects++;
  }
  function stop() { timers.clear(retryTimer); }

  function connect() {
    timers.clear(retryTimer);
    ui.connecting(reconnects > 0);
    let sock;
    try { sock = open(); } catch { return retry(); }
    ws = sock;
    let byeSeen = false;
    const snap = timers.set(() => { if (ws === sock && !isLive()) { try { sock.close(); } catch { /* ignore */ } } }, snapMs);
    sock.onopen = () => { if (ws === sock) onOpen(sock); };
    sock.onmessage = (e) => {
      if (ws !== sock) return;
      for (const m of unpack(e.data)) {
        if (ws !== sock) return;         // 处理到一半换了连线（例如版本不对、已经关掉）
        if (m.t === 'bye') { byeSeen = true; onBye(m.reason); return; }
        onMessage(m);
      }
    };
    sock.onclose = () => {
      timers.clear(snap);              // 只清自己的计时器
      if (ws !== sock) return;         // 旧连线：不理
      ws = null;
      if (byeSeen || isStopped()) return; // bye 已经决定过了
      ui.offline();
      retry();
    };
  }

  return {
    connect, retry, stop,
    live() { reconnects = 0; },        // 收到快照：下次断线从头算退避时间
    send(text) { if (ws && ws.readyState === 1) { ws.send(text); return true; } return false; },
    get socket() { return ws; },
    get reconnects() { return reconnects; },
  };
}
