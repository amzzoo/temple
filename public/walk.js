// 静山寺 · 走过去：把路拆成直线段，一段一段发给服务器。服务器确认了这一段才开始算时间，走到了再发下一段。
// 3D 画面点地面、上香等走过去都用它。人画在哪里，只看服务器确认过的目的地（app.js 收到 ev:move 后更新）。
import { findPath, approachPoint, nearObject, flownAt, airborne, flyRoute, legMs } from './shared/room.js';

const same = (a, b) => Math.abs(a.x - b.x) < 0.011 && Math.abs(a.z - b.z) < 0.011;

// send(msg)：发给服务器；me()：自己的 person（x, z, dx, dz, mt 用本地时钟 Date.now()）
// 服务器不接受某一步（no:move）：只改"此刻的位置"成服务器认为的位置，目的地（dx, dz）不动。
// 服务器只是拒绝这一步，上一个接受过的目的地还在走（Room.move 拒绝时不改 dx/dz）；浏览器的 dx/dz 只在 ev:move 后才改，本来就和服务器一样。
// posAt 会从这里接着走向原来的目的地，和服务器、别人看到的一致（#70 评审）。
export function afterReject(p, m, now) {
  if (!p || typeof m.x !== 'number' || typeof m.z !== 'number') return;
  p.x = m.x; p.z = m.z; p.mt = now; if (typeof m.h === 'number') p.h = m.h;
}

// 在空中（#713、#788）走去哪里都是飞过去、落在那里（flyRoute）
export function createWalker({ send, me }) {
  let job = null; // { legs, i, waiting, timer, then, fail }
  const here = () => { const p = me(); return p ? flownAt(p, Date.now()) : null; };
  const up = () => { const p = me(); return !!p && airborne(p, Date.now()); };

  function cancel() { if (job) clearTimeout(job.timer); job = null; }
  // 礼拜中要中断（#246、PROTOCOL 35）：只有第一段带 interruptWorship；服务器接受了礼拜就结束，后面几段不用带
  function sendLeg() {
    const leg = job.legs[job.i], m = { t: 'move', ...leg };
    if (!job.i && job.interruptWorship) m.interruptWorship = true;
    job.waiting = true;
    if (!send(m)) fail('offline');
  }
  function fail(reason, m) { const j = job; cancel(); j?.fail?.(reason, m); }

  // 走到 target，到了调用 then；走不到调用 fail(reason)。tag：给这次走路做记号，之后可以只取消它（drop）；
  // interruptWorship：自己正在礼拜，这次走路要中断它（第一段带旗标，服务器照一般的移动检查，通过了才结束礼拜）
  function to(target, then, onFail, { tag, interruptWorship = false } = {}) {
    cancel();
    const from = here(); if (!from) return onFail?.('offline');
    const legs = up() ? flyRoute(from, target) : findPath(from, target);
    if (!legs) return onFail?.('blocked');
    job = { legs, i: 0, waiting: false, timer: 0, then, fail: onFail, tag, interruptWorship: interruptWorship === true };
    sendLeg();
  }
  // 照算好的几段飞（#788）：起飞、点地面、降落。途中被挡住，停在那里、fail('wall')
  function fly(legs, then, onFail, { tag, interruptWorship = false } = {}) {
    cancel();
    job = { legs: legs.map((l) => ({ fly: true, ...l })), i: 0, waiting: false, timer: 0, then, fail: onFail, tag, interruptWorship: interruptWorship === true };
    sendLeg();
  }
  // 照一串点走（绕塔 #360）：先照寻路走到第一点，之后一点一点直线走（每一段走不走得通由调用的人先查好，服务器照样每一段都检查）。
  // 和 to 一样：别的走路、别的窗口的移动、服务器拒绝都会让它作废，then 不会再被调用
  function route(points, then, onFail, tag) {
    cancel();
    if (!points?.length) return onFail?.('blocked');
    const from = here(); if (!from) return onFail?.('offline');
    const head = findPath(from, points[0]); if (!head) return onFail?.('blocked');
    job = { legs: head.concat(points.slice(1)), i: 0, waiting: false, timer: 0, then, fail: onFail, tag };
    sendLeg();
  }
  // 正在走的是带 tag 的那次，就停下（then 不会再被调用）；别的走路不受影响
  function drop(tag) { if (!job || job.tag !== tag) return false; stop(); return true; }
  // 走到物件旁边（已经在旁边就直接做）
  function toObject(key, then, onFail) {
    const from = here(); if (!from) return onFail?.('offline');
    if (nearObject(key, from) && !up()) { cancel(); return then(); }
    const ap = approachPoint(key, from); if (!ap) return onFail?.('blocked');
    to(ap, then, onFail);
  }
  // 停下：告诉服务器停在此刻的位置。interruptWorship：Esc 中断礼拜 = 走到原地，带旗标（本地不先停，等服务器的 ev:move）
  // 在空中：停在服务器认为的此刻，高度不变（#788）
  function stop(interruptWorship = false) {
    if (up()) return fly([{}]);
    cancel();
    const c = here(); if (!c) return;
    const m = { t: 'move', x: Math.round(c.x * 100) / 100, z: Math.round(c.z * 100) / 100 };
    if (interruptWorship === true) m.interruptWorship = true;
    send(m);
  }

  // app.js 收到自己的 ev:move 后调用（自己的位置已经更新）
  function onMove(m) {
    if (!job || !job.waiting) return;
    const leg = job.legs[job.i], there = same(m, { x: leg.x ?? m.x, z: leg.z ?? m.z });
    if (!!leg.fly !== !!m.fly || (!leg.fly && !there)) return cancel(); // 别的窗口或别的操作发出的移动：这次走路作废
    job.waiting = false;
    const ms = legMs(me());
    job.timer = setTimeout(() => {
      if (!job) return;
      if (!there) return fail('wall'); // 飞到一半有东西挡着，服务器让人停在它前面
      job.i++;
      if (job.i < job.legs.length) return sendLeg();
      const j = job; job = null; j.then?.();
    }, ms + 40);
  }
  // 服务器拒绝了移动
  function onReject(m) { if (job) fail(m.reason, m); }

  return { to, toObject, fly, route, stop, cancel, drop, onMove, onReject, busy: () => !!job, tag: () => job?.tag ?? null };
}
