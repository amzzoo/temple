// 换到要另外下载程序的地图（#676）：下载好以前，服务器的消息照顺序先留着，好了再一次处理。
// load(m)：这则消息要等的下载（Promise），不用等回 null。等的时候又来一份快照：旧的都不要了，从新的那份开始。
// 下载失败隔 retryMs 再试；断线时叫 reset()，留着的作废（重连后会收到新的快照）。
export function createHold({ load, handle, onWait = () => {}, onFail = () => {}, retryMs = 3000, later = setTimeout }) {
  let queue = null;
  const run = (m) => { try { handle(m); } catch (e) { console.error(e); } };
  async function wait() {
    onWait();
    while (queue?.length) {
      try { await load(queue[0]); break; }
      catch (e) { if (!queue?.length) break; onFail(e); await new Promise((r) => later(r, retryMs)); }
    }
    const ready = queue || []; queue = null;
    ready.forEach(run);
  }
  return {
    receive(m) {
      if (queue) { if (m.t === 'snapshot') queue = [m]; else if (queue.length) queue.push(m); else run(m); return; }
      if (!load(m)) return run(m);
      queue = [m]; wait();
    },
    reset() { if (queue) queue = []; },
    get waiting() { return !!queue; },
  };
}
