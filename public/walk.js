// 静山寺 · 走过去：把路拆成直线段，一段一段发给服务器。服务器确认了这一段才开始算时间，走到了再发下一段。
// 2D 和 3D 画面都用它。人画在哪里，只看服务器确认过的目的地（app.js 收到 ev:move 后更新）。
import { WALK_SPEED } from './shared/rules.js';
import { findPath, approachPoint, nearObject, posAt } from './shared/room.js';

const same = (a, b) => Math.abs(a.x - b.x) < 0.011 && Math.abs(a.z - b.z) < 0.011;

// send(msg)：发给服务器；me()：自己的 person（x, z, dx, dz, mt 用本地时钟 Date.now()）
export function createWalker({ send, me }) {
  let job = null; // { legs, i, waiting, timer, then, fail }
  const here = () => { const p = me(); return p ? posAt(p, Date.now()) : null; };

  function cancel() { if (job) clearTimeout(job.timer); job = null; }
  function sendLeg() { const leg = job.legs[job.i]; job.waiting = true; if (!send({ t: 'move', x: leg.x, z: leg.z })) fail('offline'); }
  function fail(reason, m) { const j = job; cancel(); j?.fail?.(reason, m); }

  // 走到 target，到了调用 then；走不到调用 fail(reason)。tag：给这次走路做记号，之后可以只取消它（drop）
  function to(target, then, onFail, tag) {
    cancel();
    const from = here(); if (!from) return onFail?.('offline');
    const legs = findPath(from, target); if (!legs) return onFail?.('blocked');
    job = { legs, i: 0, waiting: false, timer: 0, then, fail: onFail, tag };
    sendLeg();
  }
  // 正在走的是带 tag 的那次，就停下（then 不会再被调用）；别的走路不受影响
  function drop(tag) { if (!job || job.tag !== tag) return false; stop(); return true; }
  // 走到物件旁边（已经在旁边就直接做）。onWalk(ms)：真的要先走时才调用，ms 是估计要走多久（画面可以如实提示"正在走过去"）
  function toObject(key, then, onFail, onWalk) {
    const from = here(); if (!from) return onFail?.('offline');
    if (nearObject(key, from)) { cancel(); return then(); }
    const ap = approachPoint(key, from); if (!ap) return onFail?.('blocked');
    to(ap, then, onFail);
    if (job) onWalk?.(walkMs(from, job.legs));
  }
  const walkMs = (from, legs) => { let d = 0, p = from; for (const l of legs) { d += Math.hypot(l.x - p.x, l.z - p.z); p = l; } return Math.round((d / WALK_SPEED) * 1000); };
  // 停下：告诉服务器停在此刻的位置
  function stop() { cancel(); const c = here(); if (c) send({ t: 'move', x: Math.round(c.x * 100) / 100, z: Math.round(c.z * 100) / 100 }); }

  // app.js 收到自己的 ev:move 后调用（自己的位置已经更新）
  function onMove(m) {
    if (!job || !job.waiting) return;
    if (!same(m, job.legs[job.i])) return cancel(); // 别的窗口或别的操作发出的移动：这次走路作废
    job.waiting = false;
    const p = me(), ms = (Math.hypot(p.dx - p.x, p.dz - p.z) / WALK_SPEED) * 1000;
    job.timer = setTimeout(() => {
      if (!job) return;
      job.i++;
      if (job.i < job.legs.length) return sendLeg();
      const j = job; job = null; j.then?.();
    }, ms + 40);
  }
  // 服务器拒绝了移动
  function onReject(m) { if (job) fail(m.reason, m); }

  return { to, toObject, stop, cancel, drop, onMove, onReject, busy: () => !!job };
}
