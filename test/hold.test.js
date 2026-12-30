// 换图要等程序下载（#676）：消息不丢、不乱序、断线作废
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHold } from '../public/hold.js';

const tickAll = () => new Promise((r) => setTimeout(r, 5));
function setup() {
  const got = [], jobs = []; let ready = false, waits = 0, fails = 0;
  const hold = createHold({ handle: (m) => got.push(m.n), onWait: () => waits++, onFail: () => fails++, later: (f) => setTimeout(f, 0),
    load: (m) => (m.map !== 'mountain' || ready ? null : new Promise((res, rej) => jobs.push({ ok: () => { ready = true; res(); }, bad: () => rej(new Error('断')) }))) });
  return { got, jobs, hold, n: () => ({ waits, fails }) };
}
const snap = (n, map = 'mountain') => ({ t: 'snapshot', map, n }), ev = (n) => ({ t: 'ev', n });

test('不用下载的马上处理；要下载的等好了照顺序处理，之后不再等', async () => {
  const { got, jobs, hold } = setup();
  hold.receive(snap(1, 'nalanda')); hold.receive(ev(2)); assert.deepEqual(got, [1, 2]);
  hold.receive(snap(3)); hold.receive(ev(4)); assert.deepEqual(got, [1, 2]); assert.ok(hold.waiting);
  jobs.at(-1).ok(); await tickAll(); assert.deepEqual(got, [1, 2, 3, 4]); assert.ok(!hold.waiting);
  hold.receive(ev(5)); hold.receive(snap(6)); assert.deepEqual(got, [1, 2, 3, 4, 5, 6]);
});

test('等的时候来了新快照：从新的开始；下载失败会再试', async () => {
  const { got, jobs, hold, n } = setup();
  hold.receive(snap(1)); hold.receive(ev(2)); hold.receive(snap(3)); hold.receive(ev(4));
  const first = jobs.length; jobs.at(-1).bad(); await tickAll(); assert.deepEqual(got, []); assert.ok(jobs.length > first); assert.equal(n().fails, 1);
  jobs.at(-1).ok(); await tickAll(); assert.deepEqual(got, [3, 4]);
});

test('断线：留着的作废，不会事后变回在线；重连的新快照照常', async () => {
  const { got, jobs, hold } = setup();
  hold.receive(snap(1)); hold.receive(ev(2)); hold.reset(); jobs.at(-1).ok(); await tickAll(); assert.deepEqual(got, []);
  hold.receive(snap(3)); assert.deepEqual(got, [3]);
});

test('旧的下载还挂着就断线重连：新的快照马上处理，旧的下载好了也不再动（#690 Codex）', async () => {
  const { got, jobs, hold } = setup();
  hold.receive(snap(1)); hold.receive(ev(2)); hold.reset(); assert.ok(!hold.waiting);
  hold.receive(snap(3, 'nalanda')); hold.receive(ev(4)); assert.deepEqual(got, [3, 4]);
  jobs[0].ok(); await tickAll(); assert.deepEqual(got, [3, 4]);
});

test('等的时候来了不用下载的快照（没断线）：也马上处理，不等旧的', async () => {
  const { got, jobs, hold } = setup();
  hold.receive(snap(1)); hold.receive(snap(2, 'nalanda')); hold.receive(ev(3)); assert.deepEqual(got, [2, 3]);
  jobs[0].bad(); await tickAll(); assert.deepEqual(got, [2, 3]);
});
