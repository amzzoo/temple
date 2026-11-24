// 静山寺 · 压测：模拟访客连上服务器，按场景走动、做动作，每 10 秒输出一次指标。
//
//   先开服务器（本机）：LOADTEST_SEATS=250 MAX_PER_IP=10 DATA_DIR=/tmp/js-load npm start
//   再跑：node scripts/loadtest.js --n 200 --minutes 3
//
// 参数：--url ws://127.0.0.1:3000/ws  --health http://127.0.0.1:3000/health  --n 50  --minutes 3  --report 10
// 场景（按时间顺序，总长 --minutes 分钟）：
//   前 50%  随机走动（每人平均 5 秒点一次地面）
//   接着 30% 全部挤到大殿前
//   全程    每 30 秒全体向最近的人鞠躬；每人每 20 秒左右合掌一次（用来量动作送达延迟）
//   最后    全部断线，再同时重连，量多久全部恢复（座位、名字不变）
// 每个模拟访客用不同的 X-Forwarded-For（服务器只在连线来自本机时才相信它），所以只能对本机的服务器跑。
//
// 输出：服务器的 CPU、内存、事件循环延迟、每秒收发消息数（来自 /health），
//       每人下行流量、动作送达延迟 p50 / p99（在压测这边量）。压测程序自己也占 CPU，结果要一起看。
import { WebSocket } from 'ws';
import os from 'node:os';
import { PROTOCOL, WORLD } from '../shared/rules.js';
import { findPath, walkable, posAt } from '../shared/room.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, l) => (v.startsWith('--') ? [...a, [v.slice(2), l[i + 1]]] : a), []));
const URL_WS = args.url || 'ws://127.0.0.1:3000/ws';
const URL_HEALTH = args.health || URL_WS.replace(/^ws/, 'http').replace(/\/ws$/, '/health');
const N = parseInt(args.n || '50', 10), MINUTES = parseFloat(args.minutes || '3'), REPORT_S = parseInt(args.report || '10', 10);
const SPEED = 2.4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);
const [X0, X1] = [Math.min(...WORLD.walk.map((p) => p[0])), Math.max(...WORLD.walk.map((p) => p[0]))];
const randomSpot = (z0 = -9, z1 = 16) => { for (;;) { const p = { x: +rnd(X0, X1).toFixed(2), z: +rnd(z0, z1).toFixed(2) }; if (walkable(p.x, p.z)) return p; } };
const pct = (arr, q) => { if (!arr.length) return 0; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor((q / 100) * s.length))]; };

let phase = 'walk';
const stats = { bytesIn: 0, msgsIn: 0, lat: [], byes: {}, errors: 0, full: 0 };
const sentAt = new Map(); // 'by:a' -> 发出时间（量动作送达延迟）

class Bot {
  constructor(i) { this.i = i; this.token = ('load' + i + 'x'.repeat(24)).slice(0, 24); this.ip = `10.${(i >> 8) & 255}.${i & 255}.${1 + (i % 200)}`; this.people = new Map(); this.timer = 0; }
  connect() {
    return new Promise((resolve) => {
      const ws = (this.ws = new WebSocket(URL_WS, { headers: { 'X-Forwarded-For': this.ip } }));
      this.ready = false;
      ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: this.token })));
      ws.on('error', () => { stats.errors++; resolve(false); });
      ws.on('close', () => { this.ready = false; resolve(false); });
      ws.on('message', (data) => {
        stats.bytesIn += data.length; stats.msgsIn++;
        const m = JSON.parse(data);
        if (m.t === 'snapshot') {
          this.me = m.you; this.people.clear();
          for (const p of m.people) this.people.set(p.id, { ...p, mt: Date.now() });
          const me = this.people.get(this.me); this.seat = me.seat; this.name = me.n;
          this.ready = true; resolve(true);
        } else if (m.t === 'bye') { stats.byes[m.reason] = (stats.byes[m.reason] || 0) + 1; if (m.reason === 'full') stats.full++; }
        else if (m.t === 'ev') this.onEv(m);
      });
    });
  }
  onEv(m) {
    const now = Date.now();
    if (m.a === 'join') this.people.set(m.p.id, { ...m.p, mt: now });
    else if (m.a === 'leave') this.people.delete(m.id);
    else if (m.a === 'move') { const p = this.people.get(m.id); if (p) { const c = posAt(p, now); Object.assign(p, { x: c.x, z: c.z, dx: m.x, dz: m.z, mt: now }); } if (m.id === this.me) this.onMyMove?.(); }
    else if (m.a === 'gassho' && m.by !== this.me) { const t0 = sentAt.get(m.by + ':gassho'); if (t0) stats.lat.push(now - t0); }
  }
  here() { const p = this.people.get(this.me); return p ? posAt(p, Date.now()) : null; }
  send(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  // 和真人一样：寻路拆段，一段一段发 move，等服务器确认、走完再发下一段
  async walkTo(target) {
    const from = this.here(); if (!from || !target) return;
    const legs = findPath(from, target); if (!legs) return;
    for (const leg of legs) {
      if (!this.ready) return;
      const ok = new Promise((r) => { this.onMyMove = r; setTimeout(r, 3000); });
      const a = this.here(); this.send({ t: 'move', x: leg.x, z: leg.z }); await ok; this.onMyMove = null;
      await sleep((Math.hypot(leg.x - a.x, leg.z - a.z) / SPEED) * 1000 + 50);
    }
  }
  async life(until) {
    let nextGassho = Date.now() + rnd(0, 20_000);
    while (Date.now() < until && phase !== 'reconnect') {
      if (!this.ready) { await sleep(500); continue; }
      if (Date.now() > nextGassho) { sentAt.set(this.me + ':gassho', Date.now()); this.send({ t: 'do', a: 'gassho' }); nextGassho = Date.now() + rnd(15_000, 25_000); }
      if (phase === 'walk') { await this.walkTo(randomSpot()); await sleep(rnd(0, 10_000)); }        // 平均约 5 秒点一次
      else if (phase === 'hall') { await this.walkTo(randomSpot(-9, -6)); await sleep(rnd(3000, 8000)); }
      else await sleep(500);
    }
  }
  bowNearest() {
    const me = this.here(); if (!me) return;
    let best = null, bd = Infinity;
    for (const [id, p] of this.people) { if (id === this.me) continue; const q = posAt(p, Date.now()), d = Math.hypot(q.x - me.x, q.z - me.z); if (d < bd) { bd = d; best = id; } }
    if (best) this.send({ t: 'do', a: 'bow', to: best });
  }
}

async function health() { try { return await (await fetch(URL_HEALTH)).json(); } catch { return null; } }

async function main() {
  console.log(`压测：${N} 人，${MINUTES} 分钟，${URL_WS}`);
  console.log(`本机：${os.cpus()[0]?.model}，${os.cpus().length} 核，${(os.totalmem() / 2 ** 30).toFixed(1)} GB，Node ${process.version}，${os.platform()} ${os.release()}`);
  const bots = Array.from({ length: N }, (_, i) => new Bot(i));
  const t0 = Date.now();
  for (let i = 0; i < N; i += 20) await Promise.all(bots.slice(i, i + 20).map((b) => b.connect())); // 每批 20 人
  console.log(`入寺：${bots.filter((b) => b.ready).length}/${N} 人，用了 ${Date.now() - t0} 毫秒${stats.full ? `（${stats.full} 人被拒：寺中已满）` : ''}`);

  const total = MINUTES * 60_000, start = Date.now(), until = start + total * 0.8;
  const lives = bots.map((b) => b.life(until));
  const bow = setInterval(() => bots.forEach((b) => b.bowNearest()), 30_000);
  setTimeout(() => { phase = 'hall'; console.log('—— 场景：全部挤到大殿前'); }, total * 0.5);

  let lastBytes = 0, lastT = Date.now();
  const report = setInterval(async () => {
    const h = await health(), now = Date.now(), sec = (now - lastT) / 1000;
    const perPerson = (stats.bytesIn - lastBytes) / sec / Math.max(1, bots.filter((b) => b.ready).length);
    lastBytes = stats.bytesIn; lastT = now;
    const lat = stats.lat.splice(0);
    console.log([
      `${Math.round((now - start) / 1000)}s ${phase}`,
      h ? `CPU ${h.cpuPct}%  内存 ${h.memMB?.rss} MB  事件循环 p50 ${h.loopMs?.p50} / p99 ${h.loopMs?.p99} ms  收 ${h.msgsInPerSec}/s  发 ${h.msgsOutPerSec}/s  ${(h.bytesOutPerSec / 1024).toFixed(1)} KB/s  在场 ${h.present}  太慢被断 ${h.slowKickedTotal}` : '（取不到 /health）',
      `每人下行 ${(perPerson / 1024).toFixed(2)} KB/s`,
      `动作送达 p50 ${pct(lat, 50)} / p99 ${pct(lat, 99)} ms（${lat.length} 次）`,
    ].join(' | '));
  }, REPORT_S * 1000);

  await Promise.all(lives);
  phase = 'reconnect';
  clearInterval(bow);
  console.log('—— 场景：全部断线，再同时重连');
  const before = new Map(bots.map((b) => [b.i, { me: b.me, seat: b.seat, name: b.name }]));
  for (const b of bots) b.ws.terminate();
  await sleep(1500);
  const r0 = Date.now();
  await Promise.all(bots.map((b) => b.connect()));
  const back = bots.filter((b) => b.ready);
  const same = back.filter((b) => { const o = before.get(b.i); return o.me === b.me && o.seat === b.seat && o.name === b.name; }).length;
  console.log(`重连：${back.length}/${N} 人在 ${Date.now() - r0} 毫秒内恢复；座位和名字不变的 ${same} 人`);
  await sleep(REPORT_S * 1000 + 500);
  clearInterval(report);
  console.log(`结束。断开原因：${JSON.stringify(stats.byes)}  连线错误：${stats.errors}`);
  for (const b of bots) b.ws.close();
  setTimeout(() => process.exit(0), 500);
}
main();
