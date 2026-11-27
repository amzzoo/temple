// 静山寺 · 兴趣范围放到另一个核（#122 第 2 步，worker_threads）。
// 主线程的 Interest 是唯一说了算的：转发事件、鞠躬、hello 都照旧同步用它。worker 上有一份副本，只替主线程重算一批批的名单。
// - 改到索引和名单的操作（interest.ops）照顺序送过去，副本照主线程的结果做（鞠躬加不加人照主线程的决定），两边一直一样。
// - 一次只送一批，回来的结果对应送出那一刻。之后主线程又让某个观看者断线、离开或重新 hello 的，他那份结果不用
//   （还没送的操作会把副本改成和主线程一样）；已经离开寺的人不加进名单；之后才向他鞠躬（pin）的人不移除
//   （副本照做 f 时名单里没有就加回来）。其余的结果两边套用的完全一样。
// - worker 出错、退出，或 timeoutMs 内没回：停掉它，以后都在主线程算（主线程的 Interest 本来就是完整的），不会假装有人。
// 第 3 步（按地方分给几个 worker）只要再多几份副本、各管一块格子，这里的接口不用改。
export function createAoi({ interest, spawn = null, timeoutMs = 2000, alive = () => true, onDiffs, onFail = () => {}, clock = () => Date.now() }) {
  let w = null, seq = 0, inflight = null, pending = null;
  const stats = { sent: 0, dropped: 0, fallback: null };

  function local(viewers, now) {
    const t0 = performance.now(), s0 = interest.stats.skipped;
    const diffs = interest.update(viewers, now);
    onDiffs(diffs, { applyMs: performance.now() - t0, viewers: viewers.length, skipped: interest.stats.skipped - s0 });
  }
  function fail(err) {
    if (!w) return;
    const x = w; w = null; inflight = null;
    interest.ops = null; interest.invalidate(); // 主线程自己算：每个人第一次都全部重算
    stats.fallback = String(err?.message || err);
    try { x.terminate(); } catch {}
    onFail(err);
    if (pending) { const p = pending; pending = null; local([...p.viewers].filter(alive), p.now); }
  }
  function send(viewers, now) {
    const ops = interest.ops; interest.ops = [];
    inflight = { seq: ++seq, at: clock() }; stats.sent++;
    try { w.postMessage({ seq, ops, viewers, now }); } catch (e) { fail(e); local(viewers, now); }
  }
  function onMessage(msg) {
    if (!w || !inflight || msg.seq !== inflight.seq) return;
    const t0 = performance.now(); inflight = null;
    // 送出之后才记下的操作（还在 interest.ops 里）：碰到的观看者、离开的人、鞠躬固定的人（v → 被固定的 id）
    const later = new Set(), gone = new Set(), pinned = new Map();
    for (const op of interest.ops) {
      const k = op[0];
      if (k === 'g') { later.add(op[1]); gone.add(op[1]); } else if (k === 's' || k === 'p' || k === 'r') later.add(op[1]);
      else if (k === 'f') { let m = pinned.get(op[1]); if (!m) pinned.set(op[1], (m = new Set())); m.add(op[2]); }
    }
    const skip = (id) => gone.has(id), out = [];
    for (const d of msg.diffs) {
      if (later.has(d.v)) { stats.dropped++; continue; }
      const pv = pinned.get(d.v), keep = pv ? (id) => pv.has(id) : undefined; // 刚向 v 鞠躬的人：不照副本的结果移除（副本照做 f 时会把他加回来）
      const r = interest.applyDiff(d, skip, keep);
      if (r.enter.length || r.exit.length || r.tier.length) out.push({ v: d.v, enter: r.enter, exit: r.exit, tier: r.tier });
    }
    onDiffs(out, { applyMs: performance.now() - t0, viewers: msg.n, skipped: msg.skipped, workerMs: msg.ms });
    if (pending) { const p = pending; pending = null; const vs = [...p.viewers].filter(alive); if (vs.length) send(vs, p.now); }
  }

  return {
    stats,
    get usingWorker() { return !!w; },
    start() {
      if (!spawn || w || !interest.incremental) return; // 副本靠增量找出谁动过
      try { w = spawn(); } catch (e) { stats.fallback = String(e?.message || e); onFail(e); return; }
      interest.ops = [];
      // 只认自己这个 worker 的事件：后台改参数时会停掉旧的、马上开新的（#139），旧的稍后才真的退出，它的 exit 不能把新的也停掉（#155 Codex P1）
      const me = w;
      w.on('message', (msg) => { if (w === me) onMessage(msg); });
      w.on('error', (e) => { if (w === me) fail(e); });
      w.on('exit', (code) => { if (w === me) fail(new Error(`worker 退出（${code}）`)); });
    },
    // 重算这些观看者的名单。结果交给 onDiffs(diffs, info)：主线程算时立刻，worker 算时等它回来
    refresh(viewers, now) {
      if (!w) return local(viewers, now);
      if (inflight) {
        if (clock() - inflight.at > timeoutMs) { fail(new Error(`worker ${timeoutMs} 毫秒没有回`)); return local(viewers, now); }
        if (!pending) pending = { viewers: new Set(), now };
        for (const v of viewers) pending.viewers.add(v);
        pending.now = now; return;
      }
      send(viewers, now);
    },
    stop() { const x = w; w = null; inflight = null; pending = null; interest.ops = null; if (x) try { x.removeAllListeners('message'); x.terminate(); } catch {} },
  };
}
