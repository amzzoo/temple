// 静山寺 · 兴趣范围放到另一个核（#122 第 2 步，worker_threads）。
// 主线程的 Interest 是唯一说了算的：转发事件、鞠躬、hello 都照旧同步用它。worker 上有一份副本，只替主线程重算一批批的名单。
// - 改到索引和名单的操作（interest.ops）照顺序送过去，副本照主线程的结果做（鞠躬加不加人照主线程的决定），两边一直一样。
// - 一次只送一批，回来的结果对应送出那一刻。之后主线程又让某个观看者断线、离开或重新 hello 的，他那份结果不用
//   （还没送的操作会把副本改成和主线程一样）；已经离开寺的人不加进名单；之后才向他鞠躬（pin）的人不移除
//   （副本照做 f 时名单里没有就加回来）。其余的结果两边套用的完全一样。
// - worker 出错、退出，或 timeoutMs 内没回：停掉它，先在主线程算（主线程的 Interest 本来就是完整的），不会假装有人。
//   过 restartMs（退避，每次加倍到 maxRestartMs，连续顺利 okToReset 批以后回到 restartMs）再开一个新的 worker，onRestart 把位置和名单整份送过去
//   （#72 第十六次：2,000 人以上 worker 一次超过 2 秒，以后就永远在主线程算，主线程被压垮）。
// - "超时"要确定：主线程自己卡住时，worker 的结果可能已经到了、只是排在后面还没处理（计时器先跑）。所以看起来超时时，
//   先等这一轮事件循环把已经到的消息处理完（setImmediate），那时还没回才算超时。
// - 有界分批：worker 慢的时候等着送的观看者会越积越多，每次最多送 maxBatch 人（数字或函数），其余留到下一批。
// 第 3 步（按地方分给几个 worker）只要再多几份副本、各管一块格子，这里的接口不用改。
export function createAoi({ interest, spawn = null, timeoutMs = 2000, alive = () => true, onDiffs, onFail = () => {}, onRestart = () => {}, clock = () => Date.now(),
  restartMs = 5000, maxRestartMs = 60_000, okToReset = 50, maxBatch = Infinity, later = (f, ms) => { const t = setTimeout(f, ms); t.unref?.(); return t; }, soon = (f) => setImmediate(f) }) {
  let w = null, seq = 0, inflight = null, pending = null, restartTimer = null, backoff = restartMs, okStreak = 0, stopped = false, checking = false;
  const stats = { sent: 0, dropped: 0, fallback: null, fallbacks: 0, restarts: 0 };
  const cap = () => { const m = typeof maxBatch === 'function' ? maxBatch() : maxBatch; return m > 0 ? m : Infinity; };

  function local(viewers, now) {
    const t0 = performance.now(), s0 = interest.stats.skipped, i0 = interest.stats.idle;
    const diffs = interest.update(viewers, now);
    onDiffs(diffs, { applyMs: performance.now() - t0, viewers: viewers.length, skipped: interest.stats.skipped - s0, idle: interest.stats.idle - i0 });
  }
  function fail(err) {
    if (!w) return;
    const x = w; w = null; inflight = null;
    interest.ops = null; interest.invalidate(); // 主线程自己算：每个人第一次都全部重算
    stats.fallback = String(err?.message || err); stats.fallbacks++; okStreak = 0;
    try { x.removeAllListeners?.('message'); } catch {} try { x.terminate(); } catch {}
    onFail(err);
    if (pending) { const p = pending; pending = null; local([...p.viewers].filter(alive), p.now); }
    retry();
  }
  // 过一阵再开一个新的 worker（退避）：不会一直重启，也不会永远留在主线程。
  // 开不起来（spawn 本身出错）也照样再排下一次（#173 ChatGPT）；stop 了就不排
  function retry() {
    if (!spawn || stopped || restartTimer) return;
    const ms = backoff; backoff = Math.min(maxRestartMs, backoff * 2);
    restartTimer = later(() => { restartTimer = null; if (stopped || w) return; start(); if (w) { stats.restarts++; onRestart(); } }, ms);
  }
  function send(viewers, now) {
    const m = cap();
    if (viewers.length > m) { // 有界分批：其余的留到下一批
      if (!pending) pending = { viewers: new Set(), now };
      for (let i = m; i < viewers.length; i++) pending.viewers.add(viewers[i]);
      viewers = viewers.slice(0, m);
    }
    const ops = interest.ops; interest.ops = [];
    inflight = { seq: ++seq, at: clock(), viewers, now }; stats.sent++;
    try { w.postMessage({ seq, ops, viewers, now }); } catch (e) { fail(e); local(viewers, now); }
  }
  function onMessage(msg) {
    if (!w || !inflight || msg.seq !== inflight.seq) return;
    const t0 = performance.now(), batch = inflight; inflight = null;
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
    for (const v of batch.viewers) if (!later.has(v)) interest.prunePins(v, batch.now); // 这一批的人（没变化的副本不回）：到期的 pin 清掉（#154）
    onDiffs(out, { applyMs: performance.now() - t0, viewers: msg.n, skipped: msg.skipped, idle: msg.idle, workerMs: msg.ms, workerT: msg.t });
    if (++okStreak >= okToReset) backoff = restartMs; // 连续顺利：下次出事从最短的退避开始
    if (pending) { const p = pending; pending = null; const vs = [...p.viewers].filter(alive); if (vs.length) send(vs, p.now); }
  }

  return {
    stats,
    get usingWorker() { return !!w; },
    start,
    // 重算这些观看者的名单。结果交给 onDiffs(diffs, info)：主线程算时立刻，worker 算时等它回来
    refresh(viewers, now) {
      if (!w) return local(viewers, now);
      if (inflight) {
        if (!pending) pending = { viewers: new Set(), now };
        for (const v of viewers) pending.viewers.add(v);
        pending.now = now;
        // 看起来超时了：等这一轮事件循环把已经到的消息处理完，还没回才算（主线程自己卡住时不误判）
        if (clock() - inflight.at > timeoutMs && !checking) {
          checking = true; const f = inflight;
          soon(() => { checking = false; if (w && inflight === f && clock() - f.at > timeoutMs) fail(new Error(`worker ${timeoutMs} 毫秒没有回`)); });
        }
        return;
      }
      send(viewers, now);
    },
    stop() { stopped = true; if (restartTimer) { clearTimeout(restartTimer); restartTimer = null; } const x = w; w = null; inflight = null; pending = null; interest.ops = null; if (x) try { x.removeAllListeners?.('message'); } catch {} try { x.terminate(); } catch {} },
    // 后台改兴趣范围时（#139）停了再开：清掉"已经停了"
    resume() { stopped = false; start(); },
  };
  function start() {
    if (!spawn || w || !interest.incremental) return; // 副本靠增量找出谁动过
    try { w = spawn(); } catch (e) { w = null; stats.fallback = String(e?.message || e); onFail(e); retry(); return; }
    interest.ops = [];
    // 只认自己这个 worker 的事件：后台改参数时会停掉旧的、马上开新的（#139），旧的稍后才真的退出，它的 exit 不能把新的也停掉（#155 Codex P1）
    const me = w;
    w.on('message', (msg) => { if (w === me) onMessage(msg); });
    w.on('error', (e) => { if (w === me) fail(e); });
    w.on('exit', (code) => { if (w === me) fail(new Error(`worker 退出（${code}）`)); });
  }
}
