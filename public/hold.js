// 换到要另外下载程序的地图（#676）：下载好以前，服务器的消息照顺序先留着，好了再一次处理。
// load(m)：这则消息要等的下载（Promise），不用等回 null。等的时候又来一份快照：旧的都不要了，从新的那份开始。
// 下载失败隔 retryMs 再试；断线时叫 reset()，留着的作废，马上不再等（旧的下载挂住也不挡重连后的新快照，#690 Codex）。
export function createHold({ load, handle, onWait = () => {}, onFail = () => {}, retryMs = 3000, later = setTimeout }) {
  let wait = null; // 正在等的那一次：{ queue }。换成别的或 null，旧的那一次就算下载好了也不做事
  const run = (m) => { try { handle(m); } catch (e) { console.error(e); } };
  async function start(m, job) {
    const me = wait = { queue: [m] };
    onWait();
    for (;;) {
      try { await job; if (wait !== me) return; break; }
      catch (e) {
        if (wait !== me) return;
        onFail(e); await new Promise((r) => later(r, retryMs));
        if (wait !== me) return;
        job = load(me.queue[0]);
      }
    }
    wait = null;
    me.queue.forEach(run);
  }
  return {
    receive(m) {
      if (wait && m.t !== 'snapshot') { wait.queue.push(m); return; }
      const job = load(m); wait = null; // 新的快照：从它开始，之前留着的不要了
      if (job) start(m, job); else run(m);
    },
    reset() { wait = null; },
    get waiting() { return !!wait; },
  };
}
