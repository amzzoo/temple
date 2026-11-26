// 静山寺 · 压测：模拟访客连上服务器，按场景走动、做动作，每 10 秒输出一次指标。
//
//   先开压测模式的服务器（只能监听本机或内网地址）：LOADTEST=1 LOADTEST_SEATS=250 PORT=3100 npm start
//     压测模式：座位数可以放宽，存档写进新的临时文件夹，设了 ALLOWED_ORIGINS（正式环境）就拒绝启动。
//   再跑：node scripts/loadtest.js --url ws://127.0.0.1:3100/ws --n 200 --minutes 3
//   脚本只连本机或内网地址（127.0.0.1 / ::1 / localhost / 10.x / 172.16–31.x / 192.168.x），不连公网；而且先看 /health 确认服务器在压测模式，不是就不跑。
//   /health 一定用 --url 的同一个主机和端口（不能另外指定），免得检查的是压测实例、连上的却是同机的正式实例。
//   两台机器（压测机 + 开发机，同一地区）：服务器 HOST=开发机的内网 IP，压测机直接连那个内网地址，不用 SSH 通道（通道本身很吃 CPU，第十次）。
//   压测由窗口 2 执行（CONTRIBUTING"压测"）。
//
// 参数：--url ws://127.0.0.1:3000/ws  --n 50  --minutes 3  --report 10  --scenario walk|accept
// --scenario accept（ARCHITECTURE §11 的 1,000 人验收）：一半的人走到大殿里找个位置就不动了，另一半照下面的方式随机走动；
//   全体每 30 秒鞠躬、合掌照旧；前 80% 的时间都是这样，最后断线重连。
// --scenario regions（#75 区域化的验收）：六成走进大殿、两成平均分到各间讲堂，进去以后不动；两成在殿和讲堂外面随机走动。
// --scenario walk（默认），按时间顺序，总长 --minutes 分钟：
//   前 50%  随机走动：每人平均每 5 秒选一个新目的地（不等上一段走完；没走完就改道，和真人点地面一样）
//   接着 30% 全部挤到大殿前（每 3–8 秒换一个位置）
//   全程    每 30 秒全体向最近的人鞠躬；每人每 15–25 秒合掌一次。两者都和走路分开排程
//   最后    全部断线，再同时重连，量多久全部恢复（座位、名字不变）
// 每个模拟访客用不同的 X-Forwarded-For（服务器只在连线来自本机时才相信它；压测模式再加内网）。
//
// 动作的量法（合掌、鞠躬分开算）：
//   发出 = 送出的请求；确认 = 收到自己的 ev；拒绝 = 收到 no（按原因分）；无回音 = 3 秒内两者都没有
//   应收 = 发出那一刻，名单里有发出者的模拟访客（服务器按同一份名单转发），鞠躬再加上被鞠躬的人
//   送达 = 应收的人 3 秒内收到；缺 = 应收却没收到；多 = 不在应收里却收到（名单刚好在变）
//   应收是脚本这边的估计，不是服务器实际的收件人，所以"缺"和"多"既不能证明丢了消息，也不能证明没丢。
//   延迟分两种：实收 = 别人实际收到的全部（送达 + 多）；应收交集 = 只算"送达"。没有样本就写 N/A，不写 0。
//   太晚 = 请求已经结算（3 秒后，或同一人发了下一个同样的动作）之后才收到的，对不上请求，单独记、不算延迟。
// 移动：同一人同一时间只有一个等确认的 move（选了新目的地，也要等上一段有结果再发），所以每个 move 都只结算一次：
//   发出 = 确认 + 拒绝 + 无回音（3 秒）+ 断线。
// 结束时的退出码：数据不完整（有人没入寺、没恢复、意外断线、连线错误、连线超时）就是 1，否则 0。0 只表示数据完整，不表示通过验收。
// 输出：服务器的 CPU、内存、事件循环延迟、每秒收发消息数（来自 /health），
//       每人下行（应用层消息字节，不含 WebSocket / TLS 开销，不等于账单流量）、实际在线人数、每秒移动 / 动作次数。
//       压测程序和服务器在同一台机器上时，压测程序自己也占 CPU，结果要一起看。
import { WebSocket } from 'ws';
import os from 'node:os';
import { PROTOCOL, WORLD, MOVE_PER_SEC, setWorld } from '../shared/rules.js';
import { findPath, walkable, posAt } from '../shared/room.js';
import { decode } from '../shared/wire.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, l) => (v.startsWith('--') ? [...a, [v.slice(2), l[i + 1]]] : a), []));
const URL_WS = args.url || 'ws://127.0.0.1:3000/ws';
if (args.health) { console.error('--health 已经拿掉：/health 一定用 --url 的同一个主机和端口。'); process.exit(2); }
const URL_HEALTH = (() => { try { const u = new URL(URL_WS); u.protocol = u.protocol === 'wss:' ? 'https:' : 'http:'; u.pathname = '/health'; u.search = ''; return u.href; } catch { return ''; } })();
const N = parseInt(args.n || '50', 10), MINUTES = parseFloat(args.minutes || '3'), REPORT_S = parseInt(args.report || '10', 10);
const SCENARIO = args.scenario || 'walk';
if (!['walk', 'accept', 'regions'].includes(SCENARIO)) { console.error(`--scenario 只能是 walk、accept 或 regions`); process.exit(2); }
const SPEED = 2.4, ACK_MS = 3000, CONNECT_MS = 10_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);
// 地图的范围：照服务器的院落数（main() 开头拿 /cfg.json 之后 setWorld，再算一次）
let X0, X1, Z0, Z1, HALL;
const fitWorld = () => { const xs = WORLD.walk.map((p) => p[0]), zs = WORLD.walk.map((p) => p[1]); [X0, X1, Z0, Z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; HALL = WORLD.zones?.hall; };
fitWorld();
// 全寺随机；zone 给了就在那个范围里（WORLD.zones：hall 大殿里、assembly 说法场……，#73）
// 在哪个区域里（和 shared/room.js 的 regionAt 一样；压测程序自己算，旧版本的 room.js 没有它也能跑）
const inPoly = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const regionAt = (x, z) => { for (const [id, r] of Object.entries(WORLD.regions || {})) if (inPoly(x, z, r.poly)) return id; return null; };
// 某个区域（殿、讲堂）里能站的随机位置；outside：不在任何区域里（院子、大道、说法场）
const spotIn = (id) => { const xs = WORLD.regions[id].poly.map((p) => p[0]), zs = WORLD.regions[id].poly.map((p) => p[1]); for (let i = 0; i < 2000; i++) { const p = { x: +rnd(Math.min(...xs) + 1, Math.max(...xs) - 1).toFixed(2), z: +rnd(Math.min(...zs) + 1, Math.max(...zs) - 1).toFixed(2) }; if (walkable(p.x, p.z) && regionAt(p.x, p.z) === id) return p; } return null; };
const spotOutside = () => { for (;;) { const p = randomSpot(); if (!regionAt(p.x, p.z)) return p; } };
const randomSpot = (zone) => { const [x0, x1, z0, z1] = zone ? [zone.x0, zone.x1, zone.z0, zone.z1] : [X0, X1, Z0, Z1]; for (;;) { const p = { x: +rnd(x0, x1).toFixed(2), z: +rnd(z0, z1).toFixed(2) }; if (walkable(p.x, p.z)) return p; } };
const pct = (arr, q) => { if (!arr.length) return 'N/A'; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor((q / 100) * s.length))]; };
const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };

let phase = SCENARIO === 'walk' ? 'walk' : SCENARIO;
const ACTS = ['gassho', 'bow'];
const fresh = () => ({ sent: 0, ok: 0, no: {}, silent: 0, expect: 0, got: 0, miss: 0, extra: 0, late: 0, lat: [], latAll: [] });
const freshMove = () => ({ sent: 0, ok: 0, no: {}, silent: 0, lost: 0, picks: 0 });
const stats = { bytesIn: 0, msgsIn: 0, byes: {}, errors: 0, closes: 0, timeouts: 0, full: 0, act: { gassho: fresh(), bow: fresh() }, move: freshMove() };
const newWindow = () => ({ act: { gassho: fresh(), bow: fresh() }, move: freshMove() }); // 每个报告窗口的计数
let win = newWindow();
const count = (f) => { f(stats); f(win); };

// 动作请求：每个请求一个编号；同一人同一动作，新的请求会先结算旧的
let seq = 0;
const reqs = new Map(); // 'by:a' -> { id, a, t, expect:Set(人 id), got:Set, own:bool, done:bool }
function settle(r, why) {
  if (r.done) return; r.done = true;
  if (why === 'no') { count((s) => { s.act[r.a].expect -= r.expect.size; }); return; } // 被拒绝：本来就不该有人收到
  if (!r.own) count((s) => s.act[r.a].silent++);
  const miss = [...r.expect].filter((id) => !r.got.has(id)).length;
  count((s) => { s.act[r.a].miss += miss; });
}
setInterval(() => { const now = Date.now(); for (const [k, r] of reqs) if (now - r.t > ACK_MS) { settle(r); reqs.delete(k); } }, 500).unref();

const bots = [];
const byPerson = new Map(); // 人 id -> bot
// seenBy：人 id -> Set(看得到他的模拟访客的人 id)。跟着每个模拟访客收到的 snapshot / join / leave 更新，
// 算"应收"时直接查，不用每次都扫过所有模拟访客（1,000 人同时鞠躬时要扫一百万次，压测程序自己会卡住）
const seenBy = new Map();
const see = (id, viewer, on) => { let s = seenBy.get(id); if (on) { if (!s) seenBy.set(id, (s = new Set())); s.add(viewer); } else if (s) { s.delete(viewer); if (!s.size) seenBy.delete(id); } };

class Bot {
  constructor(i) { this.i = i; this.token = ('load' + i + 'x'.repeat(24)).slice(0, 24); this.ip = `10.${(i >> 8) & 255}.${i & 255}.${1 + (i % 200)}`; this.people = new Map(); this.walkGen = 0; this.moveWait = null; }
  connect() {
    return new Promise((resolve) => {
      const ws = (this.ws = new WebSocket(URL_WS, { headers: { 'X-Forwarded-For': this.ip } }));
      this.ready = false; this.gotBye = false; this.closing = false;
      let settled = false;
      const finish = (ok) => { if (settled) return; settled = true; clearTimeout(timer); resolve(ok); };
      // CONNECT_MS 内没收到 snapshot（也没断开）：算连线超时，关掉这条连线
      const timer = setTimeout(() => { if (settled) return; stats.timeouts++; finish(false); this.closing = true; ws.terminate(); }, CONNECT_MS);
      ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: this.token })));
      ws.on('error', () => { stats.errors++; finish(false); });
      ws.on('close', () => {
        if (this.ws !== ws) return finish(false); // 已经换成新连线了，旧连线的关闭不影响现在的状态
        // 不是自己关的、也没收到 bye：服务器直接断开（太慢、心跳超时……），单独记
        if (this.ready && !this.closing && !this.gotBye) stats.closes++;
        this.ready = false; this.walkGen++; this.moveWait?.done('lost'); this.unsee(); finish(false);
      });
      ws.on('message', (data, isBinary) => {
        stats.bytesIn += data.length; stats.msgsIn++;
        for (const m of decode(data, isBinary)) this.onMsg(m, finish); // 服务器合并发出（#72，shared/wire.js）
      });
    });
  }
  onMsg(m, finish) {
    if (m.t === 'snapshot') {
      this.unsee(); this.me = m.you; byPerson.set(this.me, this); this.people.clear();
      for (const p of m.people) { this.people.set(p.id, { ...p }); if (p.id !== this.me) see(p.id, this.me, true); }
      const me = this.people.get(this.me); this.seat = me.seat; this.name = me.n;
      this.ready = true; finish(true);
    } else if (m.t === 'bye') { this.gotBye = true; bump(stats.byes, m.reason); if (m.reason === 'full') stats.full++; }
    else if (m.t === 'ev') this.onEv(m);
    else if (m.t === 'no') this.onNo(m);
  }
  onEv(m) {
    const now = Date.now();
    if (m.a === 'join') { this.people.set(m.p.id, { ...m.p }); if (m.p.id !== this.me) see(m.p.id, this.me, true); }
    else if (m.a === 'leave') { this.people.delete(m.id); see(m.id, this.me, false); }
    else if (m.a === 'move') {
      const p = this.people.get(m.id); if (p) { const c = posAt(p, now); Object.assign(p, { x: c.x, z: c.z, dx: m.x, dz: m.z, mt: now }); }
      if (m.id === this.me && this.moveWait && Math.abs(m.x - this.moveWait.x) < 0.02 && Math.abs(m.z - this.moveWait.z) < 0.02) this.moveWait.done('ok');
    } else if (ACTS.includes(m.a)) {
      const r = reqs.get(m.by + ':' + m.a);
      if (!r || r.done) { count((s) => s.act[m.a].late++); return; } // 对不上还没结算的请求
      if (m.by === this.me) { r.own = true; count((s) => s.act[m.a].ok++); return; }
      const d = now - r.t;
      if (r.expect.has(this.me) && !r.got.has(this.me)) { r.got.add(this.me); count((s) => { s.act[m.a].got++; s.act[m.a].lat.push(d); s.act[m.a].latAll.push(d); }); }
      else count((s) => { s.act[m.a].extra++; s.act[m.a].latAll.push(d); });
    }
  }
  onNo(m) {
    if (m.a === 'move') {
      const p = this.people.get(this.me); if (p) Object.assign(p, { x: m.x, z: m.z, dx: m.x, dz: m.z, mt: Date.now() }); // 服务器认为的位置
      this.moveWait?.done('no', m.reason);
    } else if (ACTS.includes(m.a)) {
      count((s) => bump(s.act[m.a].no, m.reason));
      const r = reqs.get(this.me + ':' + m.a); if (r) settle(r, 'no');
    }
  }
  here() { const p = this.people.get(this.me); return p ? posAt(p, Date.now()) : null; }
  unsee() { if (this.me) for (const id of this.people.keys()) see(id, this.me, false); }
  send(o) { if (this.ws?.readyState === 1) { this.ws.send(JSON.stringify(o)); return true; } return false; }
  act(a, to) {
    if (!this.ready) return;
    const old = reqs.get(this.me + ':' + a); if (old) settle(old);
    // 应收：发出这一刻名单里有我的模拟访客（服务器按它那边的同一份名单转发）
    const expect = new Set();
    for (const v of seenBy.get(this.me) || []) if (byPerson.get(v)?.ready) expect.add(v);
    if (to && byPerson.get(to)?.ready) expect.add(to);
    reqs.set(this.me + ':' + a, { id: ++seq, a, t: Date.now(), expect, got: new Set(), own: false, done: false });
    if (this.send({ t: 'do', a, ...(to ? { to } : {}) })) count((s) => { s.act[a].sent++; s.act[a].expect += expect.size; });
  }
  // 和真人一样：寻路拆段，一段一段发 move，等服务器确认这一段（目的地对得上）再走；被拒绝或 3 秒没回音就放弃这条路。
  // 选了新目的地就放弃还没走完的路（walkGen 变了），但还在等确认的那个 move 要先有结果，才发新的：
  // 同一时间只有一个等确认的 move，no:move（不带目的地）就不会结算到别的请求上。
  async walkTo(target) {
    const gen = ++this.walkGen;
    while (this.moveWait) await this.moveWait.p; // 等上一个 move 有结果
    const from = this.here(); if (!from || !target || gen !== this.walkGen) return;
    const legs = findPath(from, target); if (!legs) return;
    for (const leg of legs) {
      if (gen !== this.walkGen || !this.ready) return;
      const a = this.here(); if (!a) return;
      const w = { x: leg.x, z: leg.z };
      w.p = new Promise((resolve) => {
        const timer = setTimeout(() => w.done('silent'), ACK_MS);
        w.done = (why, reason) => { clearTimeout(timer); if (this.moveWait === w) this.moveWait = null; resolve({ why, reason }); };
      });
      if (!this.send({ t: 'move', x: leg.x, z: leg.z })) return;
      this.moveWait = w; count((s) => s.move.sent++);
      const res = await w.p;
      if (res.why === 'ok') count((s) => s.move.ok++);
      else { count((s) => (res.why === 'no' ? bump(s.move.no, res.reason) : s.move[res.why]++)); return; } // silent / lost
      await sleep((Math.hypot(leg.x - a.x, leg.z - a.z) / SPEED) * 1000 + 50);
    }
  }
  // 走路、合掌各有各的时间表，不互相等
  async life(until) {
    const moveLoop = async () => {
      if (phase === 'regions' && this.i % 10 < 8) { // 六成大殿、两成讲堂：走进去找个位置，之后不动
        const lectures = Object.keys(WORLD.regions).filter((k) => k.startsWith('lecture'));
        const id = this.i % 10 < 6 || !lectures.length ? 'hall' : lectures[Math.floor(this.i / 10) % lectures.length];
        while (!this.ready) await sleep(200);
        await this.walkTo(spotIn(id) || randomSpot(HALL));
        while (Date.now() < until && phase !== 'reconnect') await sleep(1000);
        return;
      }
      if (phase === 'accept' && this.i % 2 === 0) { // 一半的人：走到大殿里找个位置，之后不动
        while (!this.ready) await sleep(200);
        await this.walkTo(randomSpot(HALL));
        while (Date.now() < until && phase !== 'reconnect') await sleep(1000);
        return;
      }
      while (Date.now() < until && phase !== 'reconnect') {
        if (this.ready) {
          const t = phase === 'hall' ? randomSpot(HALL) : phase === 'regions' ? spotOutside() : randomSpot();
          count((s) => s.move.picks++);
          this.walkTo(t); // 不等走完
        }
        await sleep(phase === 'hall' ? rnd(3000, 8000) : rnd(0, 10_000)); // 走动阶段平均约 5 秒选一次
      }
    };
    const gasshoLoop = async () => {
      await sleep(rnd(0, 20_000));
      while (Date.now() < until && phase !== 'reconnect') { this.act('gassho'); await sleep(rnd(15_000, 25_000)); }
    };
    await Promise.all([moveLoop(), gasshoLoop()]);
    this.walkGen++;
  }
  bowNearest() {
    const me = this.here(); if (!me) return;
    let best = null, bd = Infinity;
    for (const [id, p] of this.people) { if (id === this.me) continue; const q = posAt(p, Date.now()), d = Math.hypot(q.x - me.x, q.z - me.z); if (d < bd) { bd = d; best = id; } }
    if (best) this.act('bow', best); // 太远（超过 reach）会被拒绝 far，照实记
  }
}

async function health() { try { return await (await fetch(URL_HEALTH)).json(); } catch { return null; } }
// 本机或内网地址（和服务器的 isPrivate 一样：10/8、172.16/12、192.168/16）；公网一律不连
const isPrivate = (h) => { const m = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(h); if (!m) return false; const [x, y] = [+m[1], +m[2]]; return x === 10 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168); };
const isLocal = (u) => { try { const h = new URL(u).hostname; return ['127.0.0.1', '[::1]', 'localhost'].includes(h) || isPrivate(h); } catch { return false; } };
const fmtNo = (o) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join('、') || '0';
function fmtAct(a, w) {
  const s = w.act[a];
  return `${a}：发 ${s.sent} 确认 ${s.ok} 拒绝 ${fmtNo(s.no)} 无回音 ${s.silent}；` +
    `实收延迟 p50 ${pct(s.latAll, 50)} / p99 ${pct(s.latAll, 99)} ms（${s.latAll.length} 次）；` +
    `应收（估计）${s.expect} 送达 ${s.got} 缺 ${s.miss} 多 ${s.extra} 太晚 ${s.late}；应收交集延迟 p50 ${pct(s.lat, 50)} / p99 ${pct(s.lat, 99)} ms`;
}
const fmtMove = (m, sec) => `移动：选目的地 ${sec ? (m.picks / sec).toFixed(1) + '/s' : m.picks} 发 ${sec ? (m.sent / sec).toFixed(1) + '/s' : m.sent} 确认 ${m.ok} 拒绝 ${fmtNo(m.no)} 无回音 ${m.silent} 断线 ${m.lost}`;

async function main() {
  if (!isLocal(URL_WS) || !isLocal(URL_HEALTH)) { console.error('只能对本机或内网的服务器压测（127.0.0.1 / ::1 / localhost / 10.x / 172.16–31.x / 192.168.x），不连公网。'); process.exit(2); }
  const h0 = await health();
  if (!h0) { console.error(`取不到 ${URL_HEALTH}。服务器开了吗？`); process.exit(2); }
  if (h0.loadtest !== true) { console.error('服务器不在压测模式。请用 LOADTEST=1 启动（见文件开头）。'); process.exit(2); }
  if (h0.protocol !== PROTOCOL) { console.error(`协议版本不一致：服务器 ${h0.protocol}，脚本 ${PROTOCOL}。`); process.exit(2); }
  try { const c = await (await fetch(URL_HEALTH.replace(/\/health$/, '/cfg.json'))).json(); if (Number.isInteger(c.courts) && c.courts !== WORLD.courts) { setWorld({ courts: c.courts }); fitWorld(); } } catch { /* 拿不到就用默认的地图 */ }

  console.log(`压测：${N} 人，${MINUTES} 分钟，场景 ${SCENARIO}，${URL_WS}；服务器座位 ${h0.seats}，每人每秒最多移动 ${MOVE_PER_SEC} 次`);
  console.log(`本机：${os.cpus()[0]?.model}，${os.cpus().length} 核，${(os.totalmem() / 2 ** 30).toFixed(1)} GB，Node ${process.version}，${os.platform()} ${os.release()}`);
  for (let i = 0; i < N; i++) bots.push(new Bot(i));
  const t0 = Date.now();
  for (let i = 0; i < N; i += 20) await Promise.all(bots.slice(i, i + 20).map((b) => b.connect())); // 每批 20 人
  const entered = bots.filter((b) => b.ready).length;
  console.log(`入寺：${entered}/${N} 人，用了 ${Date.now() - t0} 毫秒${stats.full ? `（${stats.full} 人被拒：寺中已满）` : ''}${stats.timeouts ? `（${stats.timeouts} 人连线超时）` : ''}`);

  const total = MINUTES * 60_000, start = Date.now(), until = start + total * 0.8;
  win = newWindow();
  const lives = bots.map((b) => b.life(until));
  const bow = setInterval(() => bots.forEach((b) => b.bowNearest()), 30_000);
  if (SCENARIO === 'walk') setTimeout(() => { phase = 'hall'; console.log('—— 场景：全部挤到大殿前'); }, total * 0.5);
  else if (SCENARIO === 'regions') console.log('—— 场景：六成在大殿、两成在讲堂（不动），两成在外面随机走动（#75）');
  else console.log('—— 场景：一半的人在大殿里不动，另一半随机走动（ARCHITECTURE §11）');

  let lastBytes = 0, lastT = Date.now();
  const report = setInterval(async () => {
    const h = await health(), now = Date.now(), sec = (now - lastT) / 1000;
    const online = bots.filter((b) => b.ready).length;
    const perPerson = (stats.bytesIn - lastBytes) / sec / Math.max(1, online);
    lastBytes = stats.bytesIn; lastT = now;
    const w = win; win = newWindow();
    console.log([
      `${Math.round((now - start) / 1000)}s ${phase} 在线 ${online}`,
      h ? `CPU ${h.cpuPct}%  内存 ${h.memMB?.rss} MB  事件循环 p50 ${h.loopMs?.p50} / p99 ${h.loopMs?.p99} / max ${h.loopMs?.max} ms  收 ${h.msgsInPerSec}/s  发 ${h.msgsOutPerSec}/s（${h.framesOutPerSec} 帧）  ${(h.bytesOutPerSec / 1024).toFixed(1)} KB/s  名单重算 平均 ${h.near?.avgMs} / 最长 ${h.near?.maxMs} ms、join+leave ${h.near?.msgsPerSec}/s、增量跳过 ${h.near?.skippedPct}%  在场 ${h.present}  太慢被断 ${h.slowKickedTotal}` : '（取不到 /health）',
      `每人下行 ${(perPerson / 1024).toFixed(2)} KB/s`,
      h?.kinds ? `按类型（每人）${Object.entries(h.kinds).slice(0, 6).map(([k, v]) => `${k} ${(v.bytesPerSec / 1024 / Math.max(1, online)).toFixed(2)}`).join(' ')} KB/s；估计线上 ${(h.wireEstBytesPerSec / 1024 / Math.max(1, online)).toFixed(2)} KB/s` : '',
      h?.timings ? '耗时 ' + Object.entries(h.timings).map(([k, t]) => `${k} ${t.n}次 p50 ${t.p50} p99 ${t.p99} max ${t.max} 计 ${Math.round(t.totalMs)}ms`).join('；') : '',
      fmtMove(w.move, sec),
      ...ACTS.map((a) => fmtAct(a, w)),
    ].join(' | '));
  }, REPORT_S * 1000);

  await Promise.all(lives);
  phase = 'reconnect';
  clearInterval(bow);
  await sleep(ACK_MS + 500); // 让最后的请求结算完
  console.log('—— 场景：全部断线，再同时重连');
  const before = new Map(bots.map((b) => [b.i, { me: b.me, seat: b.seat, name: b.name }]));
  for (const b of bots) { b.closing = true; b.ws.terminate(); }
  await sleep(1500);
  const r0 = Date.now();
  await Promise.all(bots.map((b) => b.connect()));
  const back = bots.filter((b) => b.ready);
  const same = back.filter((b) => { const o = before.get(b.i); return o.me === b.me && o.seat === b.seat && o.name === b.name; }).length;
  console.log(`重连：${back.length}/${N} 人在 ${Date.now() - r0} 毫秒内恢复；座位和名字不变的 ${same} 人`);
  await sleep(REPORT_S * 1000 + 500);
  clearInterval(report);
  for (const r of reqs.values()) settle(r);
  console.log('—— 全程合计');
  for (const a of ACTS) console.log('  ' + fmtAct(a, stats));
  console.log('  ' + fmtMove(stats.move));
  console.log(`  断开原因（bye）：${JSON.stringify(stats.byes)}  没有 bye 的意外断线：${stats.closes}  连线错误：${stats.errors}  连线超时：${stats.timeouts}`);
  // 数据完整才返回 0（0 不表示通过验收）
  const bad = [];
  if (entered < N) bad.push(`只有 ${entered}/${N} 人入寺`);
  if (back.length < N) bad.push(`只有 ${back.length}/${N} 人重连恢复`);
  if (same < back.length) bad.push(`${back.length - same} 人重连后座位或名字变了`);
  if (stats.closes) bad.push(`${stats.closes} 次意外断线`);
  if (stats.errors) bad.push(`${stats.errors} 次连线错误`);
  if (stats.timeouts) bad.push(`${stats.timeouts} 次连线超时`);
  console.log(bad.length ? `数据不完整：${bad.join('；')}（退出码 1）` : '数据完整（退出码 0；不表示通过验收）');
  for (const b of bots) { b.closing = true; b.ws.close(); }
  setTimeout(() => process.exit(bad.length ? 1 : 0), 500);
}
main();
