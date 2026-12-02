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
// 参数：--url ws://127.0.0.1:3000/ws  --n 50  --minutes 3  --report 10  --scenario walk|accept|regions|stress|churn|idle|sitall|maps|wasd  --shard i/n  --start-at <毫秒>
// --shard i/n（分成几个进程压，用满压测机的每个核）：--n 是全部的人数，这个进程只开编号 ≡ i (mod n) 的模拟访客。
//   鞠躬、合掌的"应收 / 送达 / 延迟"只算同一个进程里的发出者和收件人（别的进程的请求看不到发出时间，直接略过）。
//   几个进程要同时开跑：给同一个 --start-at（墙钟毫秒）。入寺以后等到那一刻才开始活动，全体鞠躬、最后的全体重连都照它对齐。
// --scenario stress（极限测试，维护者 2026-11-27）：和 accept 一样一半在大殿不动、一半走动；每 30 秒全体鞠躬，
//   但每个人挑 reach 以内、pairCooldown 内没鞠躬过的人，保证真的鞠躬出去（附近没有人的记"无对象"）；第 3 轮只有一半的人（50%）鞠躬。
// --scenario accept（ARCHITECTURE §11 的 1,000 人验收）：一半的人走到大殿里找个位置就不动了，另一半照下面的方式随机走动；
//   全体每 30 秒鞠躬、合掌照旧；前 80% 的时间都是这样，最后断线重连。
// --scenario regions（#75 区域化的验收）：六成走进大殿、两成平均分到各间讲堂，进去以后不动；两成在殿和讲堂外面随机走动。
// --scenario sitall（集体静坐，#321 P2、#247 共修）：六成在大殿、两成在讲堂、两成在外面站着；第 40 秒起每 20 秒全体同一秒坐下，10 秒后同一秒起身；不鞠躬、不合掌。看事件循环 max。
// --scenario idle（静止底数，#320）：八成走进大殿、两成留在入寺的地方，到了就静坐，之后不动、不合掌、不鞠躬；看没人动时名单还花多少（/health 的 w.update、cpuPct）。
// --scenario wasd（键盘走路的成本，MOVE_MODE / #10）：一半在大殿不动（和 accept 一样），另一半照 public/app.js 的 WASD 走：
//   每 --turn 0.5-3 秒换一个方向，送 move 到这个方向最远走得到的点（12 米内，和 public/steer.js 的 farthest 一样），快走到尽头（1.5 米内）再送一次；
//   两次至少隔 280 毫秒（和浏览器一样）。拿来和 accept 同样人数对照：持续操控比点地面走多花多少 CPU、下行（ARCHITECTURE §3 估计 4–5 倍，没量过）。
// --scenario maps（多地图，#414 第 6 步）：五成留在那烂陀寺随机走动；四成开始后几秒内走到山门旁的入口（toBamboo）、送 go{map:'bamboo'}，
//   到了竹林精舍就在那里随机走动；一成来回传送：每 --hop 30-60 秒走到所在地图的入口、去另一张图。大家照旧合掌、每 30 秒鞠躬（只会对同一张图的人）。
//   传送照规则走：要站在入口旁边、每人 GO_MS 一次、拿山门的入寺令牌（拿不到 no:busy 就照 wait 再试）。
//   --travel 0：对照组，走法一样、没有人传送（全部在那烂陀寺）。
//   每个窗口另印：传送 发 / 到 / 拒绝（按原因）/ 无回音（5 秒）、go 到新地图快照的耗时、服务器 count 的各图人数（m）和脚本自己数的。
// --scenario churn（访客流动 + 观礼的容量、突发，#72 / #116，维护者同意）：每个人待 --stay 秒左右（0.5–1.5 倍，默认 60）就关掉连线离开，
//   过 0–--gap 秒（默认 5）换一个新访客（新的 token、新的 IP）进来；断线的人照规则暂离 GRACE_MS 才让出座位，所以座位会被占着。
//   寺里满了（bye:full）就像访客按"观礼"（hello{watch:true}）；轮到了（wq{hold}，先来先得，#116）就按"入寺"（同一条连线送一般的 hello）。
//   在寺里的人照 stress：一半在大殿不动、一半走动，每 30 秒全体真的鞠躬。
//   --burst K：跑到 --burst-at（比例，默认 0.5）那一刻，另外 K 人同时到（山门排队、满了就观礼），之后也照上面流动。
//   每个窗口印：入寺、离开、被拒（满了）、开始观礼、观礼后入寺、按入寺还是满的；入寺 / 观礼快照的耗时；观礼的人看到几个人、有没有不是 l:1 的（诚实原则）。
//   不做最后的全体重连（身份一直在换）。
//   --mix 短,中,长（比例，例如 0.5,0.3,0.2；给了就不用 --stay）：停留时间照比例抽，短 --short 5-30 秒、中 --medium 60-300 秒、长 --long 600-1200 秒（维护者 #72 2026-11-27）。
//   --rejoin p（默认 0）：离开的人里有 p 的比例是"断线"：同一个 token 过 --rejoin-after 5-50 秒（要在 GRACE_MS 内）重连，
//     应该拿回同一个座位和名字（分开记：重连、拿回、没拿回、耗时）；其余是真的离开，过宽限期才让出座位。
//   每个窗口另印：每秒新连线 / 入寺 / 离开 / 重连、来过的总人数（不同的 token），服务器的占座（含暂离）、暂离、heap / external、各个表的大小（#152：要跟着现在的人数走）。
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
import { PROTOCOL, WORLD, MOVE_PER_SEC, ACTIONS, GRACE_MS, setWorld } from '../shared/rules.js';
import { findPath, walkable, posAt, approachPoint, clearPath } from '../shared/room.js';
import { buildBamboo } from '../shared/bamboo.js';
import { decode } from '../shared/wire.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, l) => (v.startsWith('--') ? [...a, [v.slice(2), l[i + 1]]] : a), []));
const URL_WS = args.url || 'ws://127.0.0.1:3000/ws';
if (args.health) { console.error('--health 已经拿掉：/health 一定用 --url 的同一个主机和端口。'); process.exit(2); }
const URL_HEALTH = (() => { try { const u = new URL(URL_WS); u.protocol = u.protocol === 'wss:' ? 'https:' : 'http:'; u.pathname = '/health'; u.search = ''; return u.href; } catch { return ''; } })();
const N = parseInt(args.n || '50', 10), MINUTES = parseFloat(args.minutes || '3'), REPORT_S = parseInt(args.report || '10', 10);
const SCENARIO = args.scenario || 'walk';
if (!['walk', 'accept', 'regions', 'stress', 'churn', 'idle', 'sitall', 'maps', 'wasd'].includes(SCENARIO)) { console.error(`--scenario 只能是 walk、accept、regions、stress、churn、idle、sitall、maps 或 wasd`); process.exit(2); }
const range = (v, d) => { const [a, b] = String(v || d).split('-').map(Number); if (!(a >= 0 && b >= a)) { console.error(`范围要写成 a-b：${v}`); process.exit(2); } return [a, b]; };
const MIX = args.mix ? args.mix.split(',').map(Number) : null;
if (MIX && !(MIX.length === 3 && MIX.every((x) => x >= 0) && MIX.some((x) => x > 0))) { console.error('--mix 要写成三个比例：短,中,长（例如 0.5,0.3,0.2）'); process.exit(2); }
const STAYS = [range(args.short, '5-30'), range(args.medium, '60-300'), range(args.long, '600-1200')], STAY_NAMES = ['短', '中', '长'];
const REJOIN = parseFloat(args.rejoin || '0'), REJOIN_AFTER = range(args['rejoin-after'], '5-50');
if (!(REJOIN >= 0 && REJOIN <= 1)) { console.error('--rejoin 是 0–1 的比例'); process.exit(2); }
if (REJOIN && REJOIN_AFTER[1] * 1000 >= GRACE_MS) { console.error(`--rejoin-after 要在宽限期（${GRACE_MS / 1000} 秒）以内`); process.exit(2); }
// 这个人这次待多久（毫秒）、算哪一档（-1：没有 --mix，照 --stay）
function stayPick() {
  if (!MIX) return [rnd(0.5, 1.5) * STAY_S * 1000, -1];
  let u = Math.random() * MIX.reduce((a, b) => a + b, 0), k = 0;
  while (k < 2 && u >= MIX[k]) { u -= MIX[k]; k++; }
  return [rnd(STAYS[k][0], STAYS[k][1]) * 1000, k];
}
const STAY_S = parseFloat(args.stay || '60'), GAP_S = parseFloat(args.gap || '5'), BURST = parseInt(args.burst || '0', 10), BURST_AT = parseFloat(args['burst-at'] || '0.5');
const [SHARD, SHARDS] = (args.shard || '0/1').split('/').map((x) => parseInt(x, 10));
if (!(SHARDS >= 1 && SHARD >= 0 && SHARD < SHARDS)) { console.error('--shard 要写成 i/n，例如 0/2、1/2'); process.exit(2); }
const START_AT = args['start-at'] ? parseInt(args['start-at'], 10) : null;
// 鞠躬的距离和同一对人的冷却：照服务器快照的 cfg（后台可以改），没有就用规则表
let BOW_REACH = ACTIONS.bow.reach, BOW_PAIR_MS = ACTIONS.bow.pairCooldown;
const SPEED = 2.4, ACK_MS = 3000, CONNECT_MS = 10_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nap = (ms, until) => sleep(Math.max(0, Math.min(ms, until - Date.now()))); // 睡到 until 为止：该离开的时候不多待（churn 的停留时间照抽到的走）
const rnd = (a, b) => a + Math.random() * (b - a);
// 地图的范围：照服务器的院落数（main() 开头拿 /cfg.json 之后 setWorld，再算一次）
let X0, X1, Z0, Z1, HALL;
const fitWorld = () => { const xs = WORLD.walk.map((p) => p[0]), zs = WORLD.walk.map((p) => p[1]); [X0, X1, Z0, Z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; HALL = WORLD.zones?.hall; };
fitWorld();
// 多地图（#414）：每个模拟访客照自己所在的地图寻路、选目的地（快照的 map）；竹林精舍只有一种布局
const BAMBOO = buildBamboo();
const worldOf = (map) => (map === 'bamboo' ? BAMBOO : WORLD);
const spotOn = (w) => { const xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]); for (;;) { const p = { x: +rnd(Math.min(...xs), Math.max(...xs)).toFixed(2), z: +rnd(Math.min(...zs), Math.max(...zs)).toFixed(2) }; if (walkable(p.x, p.z, w)) return p; } };
const TRAVEL = args.travel !== '0'; // maps：--travel 0 = 大家照样随机走、但没有人传送（对照组：同样的走法只在那烂陀寺，看第二张图本身多花多少）
const HOP = range(args.hop, '30-60'); // maps：来回传送的人隔多久（秒）去另一张图
// wasd：从 from 往 dir 直走，最远能到哪里（和 public/steer.js 的 farthest 一样：12 米内、每 0.25 米试一次、到公分）
const farthest = (from, dir, maxD = 12, step = 0.25) => { let best = null; for (let d = step; d <= maxD + 1e-9; d += step) { const p = { x: Math.round((from.x + dir.x * d) * 100) / 100, z: Math.round((from.z + dir.z * d) * 100) / 100 }; if (!walkable(p.x, p.z) || !clearPath(from, p)) break; best = p; } return best; };
const TURN = range(args.turn, '0.5-3'); // wasd：隔多久换一个方向（秒）
let serverMc = null; // 服务器最近一次 count 的各图人数（m）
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
let sitT0 = 0; // sitall：全体坐下、起身的时间表从这里算（所有分片 --start-at 一样，所以同一秒）
const ACTS = ['gassho', 'bow'];
const fresh = () => ({ sent: 0, ok: 0, no: {}, silent: 0, expect: 0, got: 0, miss: 0, extra: 0, late: 0, none: 0, lat: [], latAll: [] });
const freshMove = () => ({ sent: 0, ok: 0, no: {}, silent: 0, lost: 0, picks: 0 });
const freshGo = () => ({ sent: 0, ok: 0, no: {}, silent: 0, lost: 0, ms: [] }); // 传送（maps）：ms 是 go 到新地图快照的耗时
// 访客流动（churn）：enterMs 新访客从连线到入寺快照；watchMs 被拒以后到观礼快照；watchPeople 观礼快照里的人数；notFar 观礼看到的人里不是 l:1 的（不该有）
// conns 新连线（入寺、观礼、重连都算）；rejoin* 同一个 token 在宽限期内重连：试了几次、拿回同一个座位和名字的、没拿回的、耗时；stay 每档开始了几个
const freshChurn = () => ({ enter: 0, leave: 0, full: 0, watch: 0, watchIn: 0, watchFull: 0, turn: 0, enterMs: [], watchMs: [], watchPeople: [], notFar: 0, conns: 0, drop: 0, rejoin: 0, rejoinSame: 0, rejoinLost: 0, rejoinMs: [], stay: [0, 0, 0] });
let visitors = 0; // 来过的总人数（不同的 token；重连不算）
const stats = { bytesIn: 0, msgsIn: 0, byes: {}, errors: 0, closes: 0, timeouts: 0, full: 0, queued: 0, queueMax: 0, act: { gassho: fresh(), bow: fresh() }, move: freshMove(), go: freshGo(), churn: freshChurn() };
const newWindow = () => ({ act: { gassho: fresh(), bow: fresh() }, move: freshMove(), go: freshGo(), churn: freshChurn() }); // 每个报告窗口的计数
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
// seenBy：人 id -> Set(近处看得到他的模拟访客的人 id)。跟着每个模拟访客收到的 snapshot / join / leave / tier 更新（名单外两层不算，#137），
// 算"应收"时直接查，不用每次都扫过所有模拟访客（1,000 人同时鞠躬时要扫一百万次，压测程序自己会卡住）
const seenBy = new Map();
const see = (id, viewer, on) => { let s = seenBy.get(id); if (on) { if (!s) seenBy.set(id, (s = new Set())); s.add(viewer); } else if (s) { s.delete(viewer); if (!s.size) seenBy.delete(id); } };

class Bot {
  // r：分角色用的编号（大殿 / 讲堂 / 走动、50% 那一轮）。分进程时用"这个进程里的第几个"，免得 i % 2 和进程编号重合
  constructor(i) { this.i = i; this.r = SHARDS > 1 ? Math.floor(i / SHARDS) : i; this.bowedAt = new Map(); this.token = ('load' + i + 'x'.repeat(24)).slice(0, 24); this.ip = `10.${(i >> 8) & 255}.${i & 255}.${1 + (i % 200)}`; this.people = new Map(); this.walkGen = 0; this.moveWait = null; }
  connect() {
    return new Promise((resolve) => {
      const ws = (this.ws = new WebSocket(URL_WS, { headers: { 'X-Forwarded-For': this.ip } })); count((s) => s.churn.conns++);
      this.ready = false; this.gotBye = false; this.closing = false; this.queued = false;
      let settled = false;
      const finish = (ok) => { if (settled) return; settled = true; clearTimeout(timer); resolve(ok); };
      // CONNECT_MS 内没收到 snapshot（也没断开）：算连线超时，关掉这条连线。在山门外排队（queue，#116）时每收到一次就重新计时
      const expire = () => { if (settled) return; stats.timeouts++; finish(false); this.closing = true; ws.terminate(); };
      let timer = setTimeout(expire, CONNECT_MS);
      this.rearm = () => { if (settled) return; clearTimeout(timer); timer = setTimeout(expire, CONNECT_MS); };
      this.watching = false; this.trying = false; this.byeReason = null;
      ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: this.token, ...(this.wantWatch ? { watch: true } : {}) })));
      ws.on('error', () => { stats.errors++; finish(false); });
      ws.on('close', () => {
        if (this.ws !== ws) return finish(false); // 已经换成新连线了，旧连线的关闭不影响现在的状态
        // 不是自己关的、也没收到 bye：服务器直接断开（太慢、心跳超时……），单独记
        // 观礼的连线（#116）也一样（#176 ChatGPT：原来只算入寺的，观礼断了还当作在观礼）
        if ((this.ready || this.watching) && !this.closing && !this.gotBye) stats.closes++;
        this.ready = false; this.watching = false; this.trying = false; this.walkGen++; this.moveWait?.done('lost'); this.goWait?.done('lost'); this.unsee(); finish(false);
      });
      ws.on('message', (data, isBinary) => {
        stats.bytesIn += data.length; stats.msgsIn++;
        if (this.ws !== ws) return; // 已经换成新连线（新的身份）了：旧连线晚到的消息不能改到新的状态（#176 维护者采纳）
        for (const m of decode(data, isBinary)) this.onMsg(m, finish); // 服务器合并发出（#72，shared/wire.js）
      });
    });
  }
  onMsg(m, finish) {
    if (m.t === 'snapshot' && m.watch) { // 观礼（#116）：不进寺、没有自己的小人；看到的都是山门附近真实的人，而且都带 l: 1
      this.watching = true; this.ready = false;
      count((s) => { s.churn.watchPeople.push(m.people.length); s.churn.notFar += m.people.filter((p) => p.l !== 1).length; });
      finish(true); return;
    }
    if (m.t === 'snapshot') {
      if (this.watching) { this.watching = false; this.trying = false; count((s) => s.churn.watchIn++); } // 观礼时按"入寺"进来了
      this.wantWatch = false; // 真的入寺了就不再是观礼的人（和 public/watch.js 一样）：之后断线重连送一般的 hello，拿回原座位
      const map = m.map || 'nalanda'; if (this.map && map !== this.map) this.walkGen++; // 换了地图：旧地图上还没走完的路不走了
      this.map = map; if (m.mc) serverMc = m.mc; if (this.goWait && map === this.goWait.to) this.goWait.done('ok');
      this.unsee(); this.me = m.you; byPerson.set(this.me, this); this.people.clear();
      if (m.cfg && Number.isFinite(m.cfg['bow.reach'])) BOW_REACH = m.cfg['bow.reach'];
      if (m.cfg && Number.isFinite(m.cfg['bow.pairCooldown'])) BOW_PAIR_MS = m.cfg['bow.pairCooldown'];
      for (const p of m.people) { this.people.set(p.id, { ...p }); if (p.id !== this.me) see(p.id, this.me, !p.l); } // 名单外两层（l，#137）收不到动作，不算"应收"
      const me = this.people.get(this.me); this.seat = me.seat; this.name = me.n;
      this.ready = true; finish(true);
    } else if (m.t === 'bye') { this.gotBye = true; this.byeReason = m.reason; bump(stats.byes, m.reason); if (m.reason === 'full') stats.full++; }
    else if (m.t === 'wq') { if (m.hold > 0) count((s) => s.churn.turn++); if (this.watching && m.hold > 0 && !this.trying && this.wantEnter) { this.trying = true; this.send({ t: 'hello', v: PROTOCOL, token: this.token }); } } // 轮到了：按"入寺"
    else if (m.t === 'ev') this.onEv(m);
    else if (m.t === 'count') { if (m.m) serverMc = m.m; }
    else if (m.t === 'no') this.onNo(m);
    else if (m.t === 'queue') { if (!this.queued) { this.queued = true; stats.queued++; } stats.queueMax = Math.max(stats.queueMax, m.pos | 0); this.rearm?.(); }
  }
  onEv(m) {
    const now = Date.now();
    if (m.a === 'join') { this.people.set(m.p.id, { ...m.p, l: m.l || 0 }); if (m.p.id !== this.me) see(m.p.id, this.me, !m.l); }
    else if (m.a === 'leave') { this.people.delete(m.id); see(m.id, this.me, false); }
    else if (m.a === 'tier') { const q = this.people.get(m.id); if (q) q.l = m.l; see(m.id, this.me, m.l === 0); } // 换层（#137）：只有近处收得到动作
    else if (m.a === 'move') {
      const p = this.people.get(m.id); if (p) { const c = posAt(p, now); Object.assign(p, { x: c.x, z: c.z, dx: m.x, dz: m.z, mt: now }); }
      if (m.id === this.me && this.moveWait && Math.abs(m.x - this.moveWait.x) < 0.02 && Math.abs(m.z - this.moveWait.z) < 0.02) this.moveWait.done('ok');
    } else if (ACTS.includes(m.a)) {
      if (!byPerson.has(m.by)) return; // 别的进程（--shard）的模拟访客发的：看不到发出时间，不算
      const r = reqs.get(m.by + ':' + m.a);
      if (!r || r.done) { count((s) => s.act[m.a].late++); return; } // 对不上还没结算的请求
      if (m.by === this.me) { r.own = true; count((s) => s.act[m.a].ok++); return; }
      const d = now - r.t;
      if (r.expect.has(this.me) && !r.got.has(this.me)) { r.got.add(this.me); count((s) => { s.act[m.a].got++; s.act[m.a].lat.push(d); s.act[m.a].latAll.push(d); }); }
      else count((s) => { s.act[m.a].extra++; s.act[m.a].latAll.push(d); });
    }
  }
  onNo(m) {
    if (m.a === 'hello') { this.trying = false; if (m.reason === 'full') count((s) => s.churn.watchFull++); return; } // 按"入寺"还是满的：留在观礼
    if (m.a === 'go') { this.goWait?.done('no', m.reason, m.wait); return; }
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
  async walkTo(target, until = Infinity) { // until：该离开了就不走完（像访客走到一半关掉网页）
    const gen = ++this.walkGen;
    while (this.moveWait) await this.moveWait.p; // 等上一个 move 有结果
    const from = this.here(); if (!from || !target || gen !== this.walkGen) return;
    const legs = findPath(from, target, worldOf(this.map)); if (!legs) return;
    for (const leg of legs) {
      if (gen !== this.walkGen || !this.ready || Date.now() >= until) return;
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
      await nap((Math.hypot(leg.x - a.x, leg.z - a.z) / SPEED) * 1000 + 50, until);
    }
  }
  // 传送（maps，#414）：走到所在地图往 to 的入口旁边，送 go{map}，等新地图的快照；busy / cooldown 照 wait 再试，最多 5 次
  async travel(to, until) {
    for (let tries = 0; tries < 5 && this.ready && Date.now() < until && phase !== 'reconnect'; tries++) {
      const w = worldOf(this.map), key = Object.keys(w.objects || {}).find((k) => w.objects[k].to === to);
      const here = this.here(); if (!key || !here) return false;
      const at = approachPoint(key, here, w); if (!at) return false;
      await this.walkTo(at, until);
      while (this.moveWait) await this.moveWait.p;
      if (!this.ready || Date.now() >= until || phase === 'reconnect') return false;
      const g = { to, t: Date.now() };
      g.p = new Promise((resolve) => {
        const timer = setTimeout(() => g.done('silent'), 5000);
        g.done = (why, reason, wait) => { clearTimeout(timer); if (this.goWait === g) this.goWait = null; resolve({ why, reason, wait }); };
      });
      this.goWait = g;
      if (!this.send({ t: 'go', map: to })) { g.done('lost'); return false; }
      count((s) => s.go.sent++);
      const r = await g.p;
      if (r.why === 'ok') { count((s) => { s.go.ok++; s.go.ms.push(Date.now() - g.t); }); return true; }
      count((s) => (r.why === 'no' ? bump(s.go.no, r.reason) : s.go[r.why]++));
      if (r.why === 'no' && (r.reason === 'busy' || r.reason === 'cooldown')) { await nap(Math.max(200, r.wait || 1000), until); continue; }
      if (r.why === 'no' && r.reason === 'far') continue; // 还没走到（被挡了一下）：再走一次
      return false;
    }
    return false;
  }
  // 等到连上为止，最多等到活动结束（入寺超时、一直没连上的人不能让整个压测停不下来：极限测试 2,000、3,000 人那几档跑了 13 分钟还不结束）
  async waitReady(until) {
    while (!this.ready && Date.now() < until && phase !== 'reconnect') await sleep(200);
    return this.ready;
  }
  // 走路、合掌各有各的时间表，不互相等
  async life(until) {
    if (phase === 'sitall') { // 集体静坐（#321）：先走到位置，之后照共同的时间表一起坐下、一起起身
      if (!(await this.waitReady(until))) return;
      const lectures = Object.keys(WORLD.regions).filter((k) => k.startsWith('lecture')), k = this.r % 10;
      if (k < 8) await this.walkTo(spotIn(k < 6 || !lectures.length ? 'hall' : lectures[Math.floor(this.r / 10) % lectures.length]) || randomSpot(HALL), until);
      for (let i = 0; ; i++) {
        const at = sitT0 + 40_000 + i * 20_000; if (at >= until) break;
        await nap(at - Date.now(), until); if (phase === 'reconnect' || Date.now() >= until) break;
        this.send({ t: 'state', sitting: true });
        await nap(at + 10_000 - Date.now(), until); if (phase === 'reconnect' || Date.now() >= until) break;
        this.send({ t: 'state', sitting: false });
      }
      while (Date.now() < until && phase !== 'reconnect') await nap(1000, until);
      this.walkGen++; return;
    }
    if (phase === 'idle') { // 八成走进大殿、两成就在原地，静坐，之后什么都不做（#320）
      if (!(await this.waitReady(until))) return;
      if (this.r % 10 < 8) await this.walkTo(spotIn('hall') || randomSpot(HALL), until);
      this.send({ t: 'state', sitting: true });
      while (Date.now() < until && phase !== 'reconnect') await nap(1000, until);
      this.walkGen++; return;
    }
    const moveLoop = async () => {
      if (phase === 'wasd') { // 另一半：照浏览器的 WASD 走（public/app.js 的 steer）
        if (!(await this.waitReady(until))) return;
        let dir = null, turnAt = 0, last = 0;
        while (Date.now() < until && phase !== 'reconnect') {
          const now = Date.now(), me = this.here(), p = this.people.get(this.me);
          if (this.ready && me && p && !this.moveWait && now - last >= 280) {
            const turned = now >= turnAt;
            if (turned) { const a = rnd(0, 2 * Math.PI); dir = { x: Math.cos(a), z: Math.sin(a) }; turnAt = now + rnd(TURN[0], TURN[1]) * 1000; }
            if (turned || Math.hypot(p.dx - me.x, p.dz - me.z) < 1.5) {
              const to = farthest(me, dir);
              if (to && Math.hypot(to.x - me.x, to.z - me.z) >= 0.3) { last = now; count((s) => s.move.picks++); this.walkTo(to, until); }
              else turnAt = 0; // 前面就是墙：下一次换方向
            }
          }
          await nap(150, until); // 和浏览器一样每 150 毫秒看一次
        }
        return;
      }
      if (phase === 'maps') { // 五成留在那烂陀寺、四成去竹林精舍、一成来回（#414 第 6 步）
        if (!(await this.waitReady(until))) return;
        const k = this.r % 10;
        let hopAt = TRAVEL && k === 9 ? Date.now() + rnd(HOP[0], HOP[1]) * 1000 : Infinity;
        if (TRAVEL && k >= 5) { await nap(rnd(0, Math.min(20_000, (until - Date.now()) * 0.2)), until); await this.travel('bamboo', until); }
        while (Date.now() < until && phase !== 'reconnect') {
          if (this.ready && Date.now() >= hopAt) { await this.travel(this.map === 'bamboo' ? 'nalanda' : 'bamboo', until); hopAt = Date.now() + rnd(HOP[0], HOP[1]) * 1000; continue; }
          if (this.ready) { count((s) => s.move.picks++); this.walkTo(spotOn(worldOf(this.map)), until); }
          await nap(rnd(0, 10_000), until);
        }
        return;
      }
      if (phase === 'regions' && this.r % 10 < 8) { // 六成大殿、两成讲堂：走进去找个位置，之后不动
        const lectures = Object.keys(WORLD.regions).filter((k) => k.startsWith('lecture'));
        const id = this.r % 10 < 6 || !lectures.length ? 'hall' : lectures[Math.floor(this.r / 10) % lectures.length];
        if (!(await this.waitReady(until))) return;
        await this.walkTo(spotIn(id) || randomSpot(HALL), until);
        while (Date.now() < until && phase !== 'reconnect') await nap(1000, until);
        return;
      }
      if ((phase === 'accept' || phase === 'stress' || phase === 'churn' || phase === 'wasd') && this.r % 2 === 0) { // 一半的人：走到大殿里找个位置，之后不动
        if (!(await this.waitReady(until))) return;
        await this.walkTo(randomSpot(HALL), until);
        while (Date.now() < until && phase !== 'reconnect') await nap(1000, until);
        return;
      }
      while (Date.now() < until && phase !== 'reconnect') {
        if (this.ready) {
          const t = phase === 'hall' ? randomSpot(HALL) : phase === 'regions' ? spotOutside() : randomSpot();
          count((s) => s.move.picks++);
          this.walkTo(t, until); // 不等走完
        }
        await nap(phase === 'hall' ? rnd(3000, 8000) : rnd(0, 10_000), until); // 走动阶段平均约 5 秒选一次
      }
    };
    const gasshoLoop = async () => {
      await nap(rnd(0, 20_000), until);
      while (Date.now() < until && phase !== 'reconnect') { this.act('gassho'); await nap(rnd(15_000, 25_000), until); }
    };
    await Promise.all([moveLoop(), gasshoLoop()]);
    this.walkGen++;
  }
  // churn：新的访客（新的 token、新的 IP；同一个 IP 的连线数有上限，不能一直用同一个）
  identity() {
    this.gen = (this.gen || 0) + 1; const j = (this.gen << 16) | (this.i & 0xffff);
    this.token = ('ch' + this.i + 'g' + this.gen + 'x'.repeat(24)).slice(0, 24); this.ip = `10.${(j >> 16) & 255}.${(j >> 8) & 255}.${j & 255}`;
    // 旧身份的 byPerson 等它的请求都结算完（ACK_MS）再拿掉：长时间流动，表不会一直长（#176 ChatGPT）；晚到的事件照样认得出是这个进程的
    const old = this.me; if (old) setTimeout(() => { if (byPerson.get(old) === this) byPerson.delete(old); }, ACK_MS + 1000).unref();
    this.me = null; this.people.clear(); visitors++;
  }
  // churn：进来（满了就观礼，有空位就入寺）、待一阵、离开、换一个新访客，直到 until
  async churnLife(until) {
    let first = true;
    while (Date.now() < until) {
      if (!first || (!this.ready && !this.watching)) {
        this.identity(); this.wantWatch = false; this.wantEnter = true;
        const t = Date.now(); await this.connect();
        if (this.ready) count((s) => { s.churn.enter++; s.churn.enterMs.push(Date.now() - t); });
        else if (this.byeReason === 'full' && Date.now() < until) {
          count((s) => s.churn.full++);
          this.wantWatch = true; const t2 = Date.now(); await this.connect(); // 像访客按"观礼"
          if (this.watching) count((s) => { s.churn.watch++; s.churn.watchMs.push(Date.now() - t2); });
        }
      }
      first = false;
      const [ms, k] = stayPick(); if (k >= 0) count((s) => s.churn.stay[k]++);
      let end = Math.min(until, Date.now() + ms);
      if (this.ready || this.watching) {
        while (this.watching && Date.now() < end) await sleep(500); // 观礼：等空位（watch 消息来了自己按入寺）
        if (this.ready) {
          await this.life(end);
          // 断线（--rejoin）：同一个 token 在宽限期内回来，应该拿回同一个座位和名字；之后照原来剩下的时间待完
          while (this.ready && REJOIN > 0 && Date.now() < until && Math.random() < REJOIN) {
            const was = { me: this.me, seat: this.seat, name: this.name };
            count((s) => s.churn.drop++);
            this.closing = true; this.unsee(); this.ws?.close(); this.ready = false;
            await sleep(rnd(REJOIN_AFTER[0], REJOIN_AFTER[1]) * 1000);
            if (Date.now() >= until) break;
            const t = Date.now(); await this.connect();
            if (!this.ready) { count((s) => s.churn.rejoinLost++); break; }
            const same = this.me === was.me && this.seat === was.seat && this.name === was.name;
            count((s) => { s.churn.rejoin++; s.churn.rejoinMs.push(Date.now() - t); if (same) s.churn.rejoinSame++; else s.churn.rejoinLost++; });
            end = Math.min(until, Date.now() + stayPick()[0]); await this.life(end);
          }
          if (this.ready) count((s) => s.churn.leave++);
        }
        this.closing = true; this.wantEnter = false; this.unsee(); this.ws?.close(); this.ready = false; this.watching = false;
      } else await sleep(1000); // 连不上（超时、错误）：等一下换一个人再试
      await sleep(rnd(0, GAP_S * 1000));
    }
  }
  bowNearest() {
    const me = this.here(); if (!me) return;
    let best = null, bd = Infinity;
    for (const [id, p] of this.people) { if (id === this.me) continue; const q = posAt(p, Date.now()), d = Math.hypot(q.x - me.x, q.z - me.z); if (d < bd) { bd = d; best = id; } }
    if (best) this.act('bow', best); // 太远（超过 reach）会被拒绝 far，照实记
  }
  // stress：挑 reach 以内（留 0.3 米余量）、pairCooldown 内没鞠躬过的最近的人，保证真的鞠躬出去
  bowSure() {
    const me = this.here(); if (!me) return;
    const now = Date.now(), lim = BOW_REACH - 0.3;
    let best = null, bd = Infinity;
    for (const [id, p] of this.people) {
      if (id === this.me || p.l || now - (this.bowedAt.get(id) || 0) < BOW_PAIR_MS) continue; // 名单外两层的位置不即时（#137）：只挑近处的
      const q = posAt(p, now), d = Math.hypot(q.x - me.x, q.z - me.z);
      if (d <= lim && d < bd) { bd = d; best = id; }
    }
    if (!best) { count((s) => s.act.bow.none++); return; }
    this.bowedAt.set(best, now); this.act('bow', best);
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
    `应收（估计）${s.expect} 送达 ${s.got} 缺 ${s.miss} 多 ${s.extra} 太晚 ${s.late}；应收交集延迟 p50 ${pct(s.lat, 50)} / p99 ${pct(s.lat, 99)} ms` +
    (s.none ? `；附近没有可鞠躬的人 ${s.none}` : '');
}
const rate = (n, sec) => (sec ? `${(n / sec).toFixed(1)}/s` : `${n}`);
const fmtSizes = (h) => h?.sizes ? `表 ${Object.entries(h.sizes).filter(([k]) => k !== 'interest').map(([k, v]) => `${k} ${v}`).join(' ')} interest ${Object.entries(h.sizes.interest).map(([k, v]) => `${k} ${v}`).join(' ')}` : '';
const fmtChurn = (c, h, watching, sec = 0) => `流动：新连线 ${rate(c.conns, sec)} 入寺 ${rate(c.enter, sec)} 离开 ${rate(c.leave, sec)} 满了被拒 ${c.full} 开始观礼 ${c.watch} 轮到 ${c.turn} 观礼后入寺 ${c.watchIn} 按入寺还是满 ${c.watchFull}；` +
  (MIX ? `停留 短 ${c.stay[0]} 中 ${c.stay[1]} 长 ${c.stay[2]}；` : '') +
  (REJOIN ? `断线 ${c.drop} 重连 ${rate(c.rejoin, sec)} 拿回原座位 ${c.rejoinSame} 没拿回 ${c.rejoinLost} 重连耗时 p50 ${pct(c.rejoinMs, 50)} / p99 ${pct(c.rejoinMs, 99)} ms；` : '') +
  `来过 ${visitors} 人（这个进程）；服务器 占座 ${h?.people ?? '?'}（暂离 ${h ? h.people - h.present : '?'}）heap ${h?.memMB?.heap ?? '?'} / external ${h?.memMB?.external ?? '?'} MB；` +
  `入寺耗时 p50 ${pct(c.enterMs, 50)} / p99 ${pct(c.enterMs, 99)} ms，观礼快照 p50 ${pct(c.watchMs, 50)} / p99 ${pct(c.watchMs, 99)} ms；` +
  `观礼的人看到 中位 ${pct(c.watchPeople, 50)} / 最多 ${c.watchPeople.length ? Math.max(...c.watchPeople) : 'N/A'} 人，不是 l:1 的 ${c.notFar}；` +
  `这个进程观礼中 ${watching}；服务器 在场 ${h?.present ?? '?'} 观礼 ${h?.watchers ?? '?'} 排队 ${h?.queue ?? '?'}`;
const fmtGo = (g, everyone) => { const mine = {}; for (const b of everyone) if (b.ready) bump(mine, b.map || 'nalanda'); return `传送：发 ${g.sent} 到 ${g.ok} 拒 ${fmtNo(g.no)} 无回音 ${g.silent} 断线 ${g.lost} 耗时 p50 ${pct(g.ms, 50)} / p99 ${pct(g.ms, 99)} ms | 各图（服务器 m）${serverMc ? Object.entries(serverMc).map(([k, v]) => `${k} ${v}`).join(' ') : 'N/A'}（脚本自己数 ${Object.entries(mine).map(([k, v]) => `${k} ${v}`).join(' ') || '0'}）`; };
const fmtMove = (m, sec) => `移动：选目的地 ${sec ? (m.picks / sec).toFixed(1) + '/s' : m.picks} 发 ${sec ? (m.sent / sec).toFixed(1) + '/s' : m.sent} 确认 ${m.ok} 拒绝 ${fmtNo(m.no)} 无回音 ${m.silent} 断线 ${m.lost}`;

async function main() {
  if (!isLocal(URL_WS) || !isLocal(URL_HEALTH)) { console.error('只能对本机或内网的服务器压测（127.0.0.1 / ::1 / localhost / 10.x / 172.16–31.x / 192.168.x），不连公网。'); process.exit(2); }
  const h0 = await health();
  if (!h0) { console.error(`取不到 ${URL_HEALTH}。服务器开了吗？`); process.exit(2); }
  if (h0.loadtest !== true) { console.error('服务器不在压测模式。请用 LOADTEST=1 启动（见文件开头）。'); process.exit(2); }
  if (h0.protocol !== PROTOCOL) { console.error(`协议版本不一致：服务器 ${h0.protocol}，脚本 ${PROTOCOL}。`); process.exit(2); }
  try { const c = await (await fetch(URL_HEALTH.replace(/\/health$/, '/cfg.json'))).json(); if (Number.isInteger(c.courts) && c.courts !== WORLD.courts) { setWorld({ courts: c.courts }); fitWorld(); } } catch { /* 拿不到就用默认的地图 */ }

  console.log(`压测：${N} 人，${MINUTES} 分钟，场景 ${SCENARIO}，${URL_WS}；服务器座位 ${h0.seats}，每人每秒最多移动 ${MOVE_PER_SEC} 次` +
    (SHARDS > 1 ? `；分 ${SHARDS} 个进程，这是第 ${SHARD} 个（${Math.ceil((N - SHARD) / SHARDS)} 人）` : ''));
  console.log(`本机：${os.cpus()[0]?.model}，${os.cpus().length} 核，${(os.totalmem() / 2 ** 30).toFixed(1)} GB，Node ${process.version}，${os.platform()} ${os.release()}`);
  for (let i = SHARD; i < N; i += SHARDS) bots.push(new Bot(i)); // --shard：只开编号 ≡ SHARD (mod SHARDS) 的
  const NB = bots.length;
  const t0 = Date.now();
  for (let i = 0; i < N; i += 20) await Promise.all(bots.slice(i, i + 20).map((b) => { b.wantEnter = true; return b.connect(); })); // 每批 20 人
  const entered = bots.filter((b) => b.ready).length;
  console.log(`入寺：${entered}/${NB} 人，用了 ${Date.now() - t0} 毫秒${stats.full ? `（${stats.full} 人被拒：寺中已满）` : ''}${stats.timeouts ? `（${stats.timeouts} 人连线超时）` : ''}`);

  if (START_AT) { const wait = START_AT - Date.now(); if (wait > 0) await sleep(wait); else console.log(`（入寺比 --start-at 晚了 ${-wait} 毫秒）`); }
  const total = MINUTES * 60_000, start = START_AT && START_AT > t0 ? Math.max(START_AT, Date.now()) : Date.now(), until = start + total * 0.8;
  sitT0 = START_AT && START_AT > t0 ? START_AT : start;
  win = newWindow();
  // 场景开始和结束的绝对时间（UTC）：开发机的 vmstat 带时间，照这两个时间切出同一段，整机和服务器的 CPU 才对得上（第四十次 A/B）
  console.log(`场景时间：开始 ${new Date(start).toISOString()}，场景到 ${new Date(until).toISOString()}，之后是全部断线重连`);
  const lives = SCENARIO === 'churn' ? bots.map((b) => b.churnLife(until)) : bots.map((b) => b.life(until));
  // churn 的突发：那一刻另外 BURST 人同时到（这个进程只开自己那一份）
  const burst = [];
  const burstTimer = SCENARIO === 'churn' && BURST > 0 ? setTimeout(() => {
    for (let k = SHARD; k < BURST; k += SHARDS) burst.push(new Bot(N + k));
    console.log(`—— 突发：另外 ${burst.length} 人同时到`);
    for (const b of burst) lives.push(b.churnLife(until));
  }, Math.max(0, start + total * 0.8 * BURST_AT - Date.now())) : null;
  // 全体鞠躬：从开始算每 30 秒一次（有 --start-at 时几个进程对齐同一刻）。stress 第 3 轮只有一半的人
  let bowRound = 0, bow = null;
  const fireBows = () => {
    bowRound++;
    const half = SCENARIO === 'stress' && bowRound === 3;
    if (half) console.log(`—— 第 ${bowRound} 轮鞠躬：只有一半的人（50%）`);
    for (const b of [...bots, ...burst]) { if (half && b.r % 2) continue; if (SCENARIO === 'stress' || SCENARIO === 'churn') b.bowSure(); else b.bowNearest(); }
  };
  const bowFirst = SCENARIO === 'idle' || SCENARIO === 'sitall' ? null : setTimeout(() => { fireBows(); bow = setInterval(fireBows, 30_000); }, Math.max(0, start + 30_000 - Date.now())); // idle 不鞠躬
  if (SCENARIO === 'walk') setTimeout(() => { phase = 'hall'; console.log('—— 场景：全部挤到大殿前'); }, total * 0.5);
  else if (SCENARIO === 'regions') console.log('—— 场景：六成在大殿、两成在讲堂（不动），两成在外面随机走动（#75）');
  else if (SCENARIO === 'sitall') console.log('—— 场景：集体静坐，第 40 秒起每 20 秒全体同一秒坐下、10 秒后同一秒起身（#321）');
  else if (SCENARIO === 'idle') console.log('—— 场景：静止底数，八成在大殿、两成在入寺的地方，静坐不动、不做动作（#320）');
  else if (SCENARIO === 'stress') console.log('—— 场景：极限测试，一半在大殿不动、一半走动；每 30 秒全体真的鞠躬（第 3 轮一半）');
  else if (SCENARIO === 'wasd') console.log(`—— 场景：一半在大殿不动，一半照 WASD 走（每 ${TURN.join('–')} 秒换方向，MOVE_MODE / #10）`);
  else if (SCENARIO === 'maps') console.log(`—— 场景：多地图，五成留在那烂陀寺、四成去竹林精舍、一成每 ${HOP.join('–')} 秒来回传送（#414）`);
  else if (SCENARIO === 'churn') console.log(`—— 场景：访客流动，${MIX ? `停留 短 ${STAYS[0].join('–')} / 中 ${STAYS[1].join('–')} / 长 ${STAYS[2].join('–')} 秒，比例 ${MIX.join(':')}` : `每人待约 ${STAY_S} 秒（0.5–1.5 倍）`}就离开、换新的人${REJOIN ? `；${Math.round(REJOIN * 100)}% 断线后 ${REJOIN_AFTER.join('–')} 秒用同一个 token 重连` : ''}；满了就观礼、有空位就入寺${BURST ? `；${Math.round(BURST_AT * 100)}% 时另外 ${BURST} 人同时到` : ''}`);
  else console.log('—— 场景：一半的人在大殿里不动，另一半随机走动（ARCHITECTURE §11）');

  let lastBytes = 0, lastT = Date.now();
  const report = setInterval(async () => {
    const h = await health(), now = Date.now(), sec = (now - lastT) / 1000;
    const everyone = [...bots, ...burst], online = everyone.filter((b) => b.ready).length, watching = everyone.filter((b) => b.watching).length;
    const perPerson = (stats.bytesIn - lastBytes) / sec / Math.max(1, online);
    lastBytes = stats.bytesIn; lastT = now;
    const w = win; win = newWindow();
    console.log([
      `${Math.round((now - start) / 1000)}s ${phase} 在线 ${online}`,
      h ? `CPU ${h.cpuPct}%  内存 ${h.memMB?.rss} MB  事件循环 p50 ${h.loopMs?.p50} / p99 ${h.loopMs?.p99} / max ${h.loopMs?.max} ms  收 ${h.msgsInPerSec}/s  发 ${h.msgsOutPerSec}/s（${h.framesOutPerSec} 帧）  ${(h.bytesOutPerSec / 1024).toFixed(1)} KB/s  名单重算 平均 ${h.near?.avgMs} / 最长 ${h.near?.maxMs} ms、join+leave ${h.near?.msgsPerSec}/s、增量跳过 ${h.near?.skippedPct}%  在场 ${h.present}  太慢被断 ${h.slowKickedTotal}` : '（取不到 /health）',
      h?.aoi ? `名单在 ${h.aoi.on}${h.aoi.fallbacks ? `（回退 ${h.aoi.fallbacks} 次、重开 ${h.aoi.restarts} 次，最近：${h.aoi.fallback}）` : ''}` : '', // #72 第十六次：worker 回退要一眼看得到
      `每人下行 ${(perPerson / 1024).toFixed(2)} KB/s${watching ? '（含观礼的人收到的，除以寺里的人数）' : ''}`,
      (() => { const n = [0, 0, 0]; let k = 0; for (const b of bots) { if (!b.ready) continue; k++; for (const [id, p] of b.people) if (id !== b.me) n[p.l || 0]++; } return `看得到（每人平均）近 ${(n[0] / Math.max(1, k)).toFixed(1)} / 远 ${(n[1] / Math.max(1, k)).toFixed(1)} / 更远 ${(n[2] / Math.max(1, k)).toFixed(1)} 人`; })(), // #137：三层各几个
      h?.kinds ? `按类型（每人）${Object.entries(h.kinds).slice(0, 6).map(([k, v]) => `${k} ${(v.bytesPerSec / 1024 / Math.max(1, online)).toFixed(2)}`).join(' ')} KB/s；估计线上 ${(h.wireEstBytesPerSec / 1024 / Math.max(1, online)).toFixed(2)} KB/s` : '',
      h?.timings ? '耗时 ' + Object.entries(h.timings).map(([k, t]) => `${k} ${t.n}次 p50 ${t.p50} p99 ${t.p99} max ${t.max} 计 ${Math.round(t.totalMs)}ms`).join('；') : '',
      SCENARIO === 'churn' ? fmtChurn(w.churn, h, watching, sec) : '',
      SCENARIO === 'churn' ? fmtSizes(h) : '',
      SCENARIO === 'maps' ? fmtGo(w.go, everyone) : '',
      fmtMove(w.move, sec),
      ...ACTS.map((a) => fmtAct(a, w)),
    ].join(' | '));
  }, REPORT_S * 1000);

  while (true) { const n = lives.length; await Promise.all(lives); if (lives.length === n) break; } // 突发的人是后来加进去的
  clearTimeout(burstTimer);
  if (SCENARIO === 'churn') return finishChurn(report, bowFirst, () => bow, [...bots, ...burst], entered, NB);
  phase = 'reconnect';
  clearTimeout(bowFirst); clearInterval(bow);
  await sleep(ACK_MS + 500); // 让最后的请求结算完
  if (START_AT) { const at = until + ACK_MS + 2000 - Date.now(); if (at > 0) await sleep(at); } // 几个进程同一刻断线、重连
  console.log('—— 场景：全部断线，再同时重连');
  const before = new Map(bots.map((b) => [b.i, { me: b.me, seat: b.seat, name: b.name }]));
  for (const b of bots) { b.closing = true; b.ws.terminate(); }
  await sleep(1500);
  const r0 = Date.now();
  await Promise.all(bots.map((b) => b.connect()));
  const back = bots.filter((b) => b.ready);
  const same = back.filter((b) => { const o = before.get(b.i); return o.me === b.me && o.seat === b.seat && o.name === b.name; }).length;
  console.log(`重连：${back.length}/${NB} 人在 ${Date.now() - r0} 毫秒内恢复；座位和名字不变的 ${same} 人`);
  await sleep(REPORT_S * 1000 + 500);
  clearInterval(report);
  for (const r of reqs.values()) settle(r);
  console.log('—— 全程合计');
  for (const a of ACTS) console.log('  ' + fmtAct(a, stats));
  console.log('  ' + fmtMove(stats.move));
  console.log(`  断开原因（bye）：${JSON.stringify(stats.byes)}  没有 bye 的意外断线：${stats.closes}  连线错误：${stats.errors}  连线超时：${stats.timeouts}`);
  if (stats.queued) console.log(`  在山门外排过队（#116）：${stats.queued} 次，最长排到第 ${stats.queueMax} 位`);
  // 数据完整才返回 0（0 不表示通过验收）
  const bad = [];
  if (entered < NB) bad.push(`只有 ${entered}/${NB} 人入寺`);
  if (back.length < NB) bad.push(`只有 ${back.length}/${NB} 人重连恢复`);
  if (same < back.length) bad.push(`${back.length - same} 人重连后座位或名字变了`);
  if (stats.closes) bad.push(`${stats.closes} 次意外断线`);
  if (stats.errors) bad.push(`${stats.errors} 次连线错误`);
  if (stats.timeouts) bad.push(`${stats.timeouts} 次连线超时`);
  console.log(bad.length ? `数据不完整：${bad.join('；')}（退出码 1）` : '数据完整（退出码 0；不表示通过验收）');
  for (const b of bots) { b.closing = true; b.ws.close(); }
  setTimeout(() => process.exit(bad.length ? 1 : 0), 500);
}
// churn：没有全体重连（身份一直在换）；数据完整 = 没有意外断线、连线错误、连线超时，观礼的人看到的都是 l:1
async function finishChurn(report, bowFirst, bow, all) {
  clearTimeout(bowFirst); clearInterval(bow());
  await sleep(ACK_MS + 500); await sleep(REPORT_S * 1000 + 500);
  clearInterval(report);
  for (const r of reqs.values()) settle(r);
  console.log('—— 全程合计');
  const hEnd = await health();
  console.log('  ' + fmtChurn(stats.churn, hEnd, all.filter((b) => b.watching).length));
  console.log('  ' + fmtSizes(hEnd));
  for (const a of ACTS) console.log('  ' + fmtAct(a, stats));
  console.log('  ' + fmtMove(stats.move));
  console.log(`  断开原因（bye）：${JSON.stringify(stats.byes)}  没有 bye 的意外断线：${stats.closes}  连线错误：${stats.errors}  连线超时：${stats.timeouts}`);
  if (stats.queued) console.log(`  在山门外排过队（#116）：${stats.queued} 次，最长排到第 ${stats.queueMax} 位`);
  const bad = [];
  if (stats.closes) bad.push(`${stats.closes} 次意外断线`);
  if (stats.errors) bad.push(`${stats.errors} 次连线错误`);
  if (stats.timeouts) bad.push(`${stats.timeouts} 次连线超时`);
  if (stats.churn.notFar) bad.push(`观礼的人看到 ${stats.churn.notFar} 个不是 l:1 的人`);
  if (stats.churn.rejoinLost) bad.push(`${stats.churn.rejoinLost} 次宽限期内重连没拿回原座位`);
  console.log(bad.length ? `数据不完整：${bad.join('；')}（退出码 1）` : '数据完整（退出码 0；不表示通过验收）');
  for (const b of all) { b.closing = true; b.ws?.close(); }
  setTimeout(() => process.exit(bad.length ? 1 : 0), 500);
}
main();
