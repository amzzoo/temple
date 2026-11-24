// 静山寺 · 演示模式：在浏览器里运行和服务器同一份 Room 规则，再加几位模拟访客。
// 只在网址带 ?demo，或页面被嵌入预览（例如 Claude 里的预览）时使用。界面上会一直显示"演示"横幅。
import { Room } from './shared/room.js';

const rnd = (n) => Array.from({ length: n }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[(Math.random() * 36) | 0]).join('');

export function startDemo(onMessage) {
  const room = new Room();
  const emit = (m) => setTimeout(() => onMessage(m), 40);
  const send = (list) => list.forEach(emit);
  const bots = new Map(); // id -> token
  let me = null;
  const t0 = Date.now();
  let bowedMe = false;

  function addBot() {
    const r = room.join(rnd(24));
    if (r.person) { bots.set(r.person.id, r.person.token); if (Math.random() < 0.25) room.setState(r.person.id, { sitting: true }); }
    return r;
  }
  const online = () => [...bots.keys()].filter((id) => room.people.get(id)?.online);
  const pick = () => { const l = online(); return l[(Math.random() * l.length) | 0]; };

  // 开场：已经有人在、香和灯有新有旧
  for (let i = 0, n = 7 + ((Math.random() * 7) | 0); i < n; i++) addBot();
  for (const id of online()) {
    if (Math.random() < 0.5) { room.act(id, 'incense'); }
    if (Math.random() < 0.6) { room.act(id, 'lamp'); }
  }
  for (const it of room.offerings.incense) it.at -= Math.random() * 8 * 60_000;
  for (const it of room.offerings.lamp) it.at -= Math.random() * 50 * 60_000;
  room.roomLast = {};

  setInterval(() => {
    const R = Math.random, now = Date.now();
    send(room.tick().events);
    if (online().length < 15 && R() < 0.03) send(addBot().events || []);
    if (online().length > 6 && R() < 0.02) { const id = pick(); send(room.disconnect(id).events); }
    const id = pick(); if (!id) return;
    if (R() < 0.02) send(room.act(id, 'incense').events);
    if (R() < 0.03) send(room.act(id, 'worship').events);
    if (R() < 0.008) send(room.act(id, 'bell').events);
    if (R() < 0.01) send(room.act(id, 'lamp').events);
    if (R() < 0.03) send(room.setState(id, { sitting: !room.people.get(id).sitting }).events);
    if (R() < 0.3) room.act(id, 'beads', { n: 1 + ((R() * 8) | 0) });
    if (R() < 0.02) {
      const other = pick();
      if (other && other !== id) {
        send(room.act(id, 'bow', { to: other }).events);
        setTimeout(() => send(room.act(other, 'bow', { to: id }).events), 2500 + R() * 2000);
      }
    }
    if (me && !bowedMe && now - t0 > 25_000) { bowedMe = true; send(room.act(id, 'bow', { to: me }).events); }
  }, 1000);

  return {
    send(m) {
      if (m.t === 'hello') {
        const r = room.join(m.token);
        if (r.error) return emit({ t: 'bye', reason: r.error });
        me = r.person.id;
        emit(room.snapshot(me)); send(r.events);
      } else if (m.t === 'do' && me) {
        const r = room.act(me, m.a, m);
        r.reply.forEach(emit); send(r.events);
        if (m.a === 'bow' && r.events.length && bots.has(m.to)) setTimeout(() => send(room.act(m.to, 'bow', { to: me }).events), 2200 + Math.random() * 1800);
      } else if (m.t === 'state' && me) send(room.setState(me, m).events);
    },
  };
}
