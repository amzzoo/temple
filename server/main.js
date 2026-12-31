// 静山寺 · 服务器：提供网页 + WebSocket 传话 + 存档。
// 所有"能不能做、结果是什么"都交给 shared/room.js 判断；这里只管连接和安全。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { Room, validToken, posAt as posOf, EV_MAP, DEFAULT_MAP } from '../shared/room.js';
import { buildMountain, MOUNTAIN_ID } from '../shared/land.js';
import { buildBamboo, BAMBOO_ID } from '../shared/bamboo.js';
import { buildSumeru, SUMERU_ID } from '../shared/sumeru.js';
import { buildTrayastrimsa, TRAYA_ID } from '../shared/trayastrimsa.js';
import { buildYama, YAMA_ID } from '../shared/yama.js';
import { buildNaga, NAGA_ID } from '../shared/naga.js';
import { buildJeta, JETA_ID } from '../shared/jeta.js';
import { buildTushita, TUSHITA_ID } from '../shared/tushita.js';
import { buildGijjhakuta, GIJJHAKUTA_ID } from '../shared/gijjhakuta.js';
import { buildFoguang, FOGUANG_ID } from '../shared/foguang.js';
import { buildSamye, SAMYE_ID } from '../shared/samye.js';
import { buildVimalakirti, VIMALAKIRTI_ID } from '../shared/vimalakirti.js';
import { buildJingshansong, JINGSHANSONG_ID } from '../shared/jingshansong.js';
import { buildMogao, MOGAO_ID } from '../shared/mogao.js';
import { buildSongyue, SONGYUE_ID } from '../shared/songyue.js';
import { buildSanchi, SANCHI_ID } from '../shared/sanchi.js';
import { buildAjanta, AJANTA_ID } from '../shared/ajanta.js';
import { buildToshodaiji, TOSHODAIJI_ID } from '../shared/toshodaiji.js';
import { buildBorobudur, BOROBUDUR_ID } from '../shared/borobudur.js';
import { buildThaiForest, THAI_ID } from '../shared/thaiforest.js';
import { buildNirmanarati, NIRMANA_ID } from '../shared/nirmanarati.js';
import { buildParanirmita, PARA_ID } from '../shared/paranirmita.js';
import { buildVaidurya, VAIDURYA_ID } from '../shared/vaidurya.js';
import { Waitlist } from '../shared/waitlist.js';
import { setWorld } from '../shared/rules.js';
import { PROTOCOL, MSG_RATE, MSG_BURST, ACTIONS, NEAR, SEATS } from '../shared/rules.js';
import { createLectureMedia } from './lecture-media.js';
import { createBadges } from './badges.js';
import { createStore } from './store.js';
import { createVisits } from './visits.js';
import { createVisitStats } from './visit-stats.js';
import { loadGeo } from './geo.js';
import { parseUa } from './ua.js';
import { Worker } from 'node:worker_threads';
import { Interest } from './interest.js';
import { createAoi } from './aoi.js';
import { crowdCells, crowdDiff } from '../shared/crowd.js';
import { createMetrics, WINDOW_MS } from './metrics.js';
import { createOpStats, activity, releaseSha } from './opstats.js';
import { createOutbox } from './outbox.js';
import { record } from '../shared/wire.js';
import { createAdmin } from './admin.js';
import { SETTINGS, effective, actionsFrom, browserCfg, nearOk, defaultOf, NEAR_KEYS } from '../shared/settings.js';
import { digest } from './geometry-archive.js';
import { SECURITY, staticFiles } from './static-routes.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 这个进程是从哪一版的目录跑起来的（#328）：Node 照实际路径载入，所以是发布目录本身，不是 current 那个指针。
// 部署脚本照这个判断要不要重启、清理时留着哪一版（后端在跑哪一版以进程自己报的为准，#315 更正 3）
const RELEASE = path.basename(fs.realpathSync(ROOT));
export const BUFFER_LIMIT = 256 * 1024; // 发不出去的数据超过这么多，就断开这个慢连接

// ---------- 小工具（导出给测试） ----------
export function ipKey(ip) {
  ip = String(ip || '').replace(/^::ffff:/, '');
  if (!ip.includes(':')) return ip;
  // IPv6 按 /64 网段计算（一个人通常拥有整段 /64）
  const [head, tail = ''] = ip.split('::');
  const h = head ? head.split(':') : [], tl = tail ? tail.split(':') : [];
  const full = [...h, ...Array(Math.max(0, 8 - h.length - tl.length)).fill('0'), ...tl];
  return full.slice(0, 4).map((x) => parseInt(x || '0', 16).toString(16)).join(':') + '::/64';
}

// metrics（可选）：计数发出的消息、字节数和因为太慢被断开的连接。n：这一帧合并了几条消息（发送队列，#72）
// data：文字（bye）或 shared/wire.js 的二进制消息

export function safeSend(ws, data, metrics, n = 1) {
  if (ws.readyState !== WebSocket.OPEN) return false;
  if (ws.bufferedAmount > BUFFER_LIMIT) { ws.terminate(); metrics?.slow(); return false; }
  ws.send(data);
  metrics?.out(typeof data === 'string' ? Buffer.byteLength(data) : data.length, n);
  return true;
}

export function takeToken(bucket, now) {
  bucket.tokens = Math.min(MSG_BURST, bucket.tokens + ((now - bucket.at) / 1000) * MSG_RATE);
  bucket.at = now;
  if (bucket.tokens < 1) return false;
  bucket.tokens -= 1;
  return true;
}

const isLoopback = (a) => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
// 内网 IPv4（10/8、172.16/12、192.168/16，含 ::ffff: 写法）。只给压测模式用：压测机经过内网直接连开发机，不走 SSH 通道（窗口 2 执行压测）
export function isPrivate(a) {
  const m = /^(?:::ffff:)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(a || ''));
  if (!m) return false;
  const [x, y] = [Number(m[1]), Number(m[2])];
  if (m.slice(1).some((n) => Number(n) > 255)) return false;
  return x === 10 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168);
}
// 这个连线来的地方可以信 X-Forwarded-For、看 /health 吗：平常只有本机（Nginx）；压测模式再加内网（压测机）
export const trusted = (remote, loadtest) => isLoopback(remote) || (loadtest && isPrivate(remote));

// ---------- 静态文件：固定路由表（server/static-routes.js），启动时读进内存 ----------
// 启动时也先压缩好（gzip）：three.js 官方压缩版约 750 KB，gzip 后约 187 KB。浏览器说能收 gzip 才给压缩版。
// 档的内容和部署时 Nginx 直接给的静态发布是同一份（server/static-routes.js 的 staticFiles，#329）
function loadFiles() {
  const files = {};
  for (const [url, f] of staticFiles(ROOT)) {
    if (url.startsWith('/scene-data/')) { files[url] = { ...f, etag: `"${url.endsWith('.bin') ? url.slice(12, -4) : digest(f.body)}"` }; continue; }
    const tag = crypto.createHash('sha1').update(f.body).digest('base64url').slice(0, 16);
    files[url] = { ...f, etag: `"${tag}"`, gzEtag: `"${tag}-gz"` };
  }
  return files;
}
const acceptsGzip = (req) => /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));

// ---------- 启动 ----------
export function start(opts = {}) {
  const env = { ...process.env, ...opts };
  const PORT = parseInt(env.PORT || '3000', 10);
  const HOST = env.HOST || '127.0.0.1';
  const ORIGINS = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  // 压测模式（LOADTEST=1）：只给压测用，只能监听本机或内网地址（压测机经过内网直接连）。座位数可以放宽（LOADTEST_SEATS），存档写进新的临时文件夹，不碰正式存档。
  // 设了 ALLOWED_ORIGINS（正式环境的设定）就拒绝启动；不在压测模式时 LOADTEST_SEATS 不起作用。这些提示不受 QUIET 影响。
  const LOADTEST = env.LOADTEST === '1';
  if (LOADTEST && ORIGINS.length) throw new Error('[压测] LOADTEST=1 不能和 ALLOWED_ORIGINS 一起用（那是正式环境的设定）');
  if (LOADTEST && !['127.0.0.1', '::1', 'localhost'].includes(HOST) && !isPrivate(HOST)) throw new Error(`[压测] LOADTEST=1 只能监听本机或内网地址（127.0.0.1 / ::1 / localhost / 10.x / 172.16–31.x / 192.168.x），现在是 ${HOST}`);
  if (!LOADTEST && env.LOADTEST_SEATS) console.error('[压测] 没有 LOADTEST=1，LOADTEST_SEATS 不起作用，座位数照规则');
  const DATA_DIR = LOADTEST ? fs.mkdtempSync(path.join(os.tmpdir(), 'jingshan-loadtest-')) : env.DATA_DIR || path.join(ROOT, 'data');
  // QUIET：不往标准输出写（测试用。Node 22 的测试执行器和测试进程共用标准输出，服务器的日志会把它的消息弄乱）
  const log = env.QUIET ? () => {} : (...a) => console.log(...a);
  const int = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : d; };

  const files = loadFiles();
  const badges = createBadges(); // 测试 / 维护标识的一次性票（#579）：只在这个进程的内存
  const lectureMedia = createLectureMedia({ programFile: env.LECTURE_PROGRAM_FILE || path.join(ROOT, 'public/lectures.json'), mediaDir: env.LECTURE_MEDIA_DIR || path.join(ROOT, 'public/lecture-media'), security: SECURITY });
  const store = createStore(DATA_DIR, 'state.json', { time: (n, ms) => metrics.time(n, ms) }); // metrics 在下面才建；存档最早 2 秒后才用到
  // 后台设定（#20）：后台改过的值 > 环境变量（测试、压测、/etc/jingshan.env）> 设定表的默认值
  const settingsStore = createStore(DATA_DIR, 'settings.json');
  const ENV_OF = { seats: null, courts: 'COURTS', maxPerIp: 'MAX_PER_IP', closeMs: 'CLOSE_MS', 'listen.backlog': 'NODE_BACKLOG', 'opstats.ms': 'OPSTATS_MS', 'node.semiSpaceMB': 'NODE_SEMI_SPACE_MB', joinRate: 'JOIN_RATE', joinBurstMs: 'JOIN_BURST_MS', 'join.auto': 'JOIN_AUTO', 'join.autoP99': 'JOIN_AUTO_P99', 'join.autoMin': 'JOIN_AUTO_MIN', 'count.ms': 'COUNT_MS', 'near.k': 'NEAR_K', 'near.exit': 'NEAR_K_EXIT', 'near.max': 'NEAR_MAX', 'near.everyMs': 'INTEREST_MS', 'near.far': 'NEAR_FAR', 'near.farMs': 'NEAR_FAR_MS', 'near.distMs': 'NEAR_DIST_MS', 'near.distMax': 'NEAR_DIST_MAX', 'watch.n': 'WATCH_N', 'watch.ms': 'WATCH_MS', 'watch.holdMs': 'WATCH_HOLD_MS', 'watch.max': 'WATCH_MAX', 'watch.leaseMs': 'WATCH_LEASE_MS', 'watch.queueMax': 'WATCH_QUEUE_MAX', 'watch.httpMs': 'WATCH_HTTP_MS', 'crowd.ms': 'CROWD_MS', 'flush.ms': 'FLUSH_MS' };
  // 存档的值 + 环境变量 + 默认值 → 现在的设定。启动时用一次；后台存了、可以马上生效的（#139）再用一次
  function resolveCfg(file) {
    // base：没存在后台时会是多少（环境变量或默认值）。先算好，存档的值照它检查关系（和后台保存时同一个基准，#150、#155 ChatGPT）：
    // 环境变量 NEAR_MAX=150 时存 near.exit=100 是对的，不能照默认的 max 80 判错、整组丢掉
    const source = {}, cfg = {}, base = {}, fromEnv = {};
    for (const s of SETTINGS) {
      let e = ENV_OF[s.key] ? env[ENV_OF[s.key]] : undefined; // 只有表里列了环境变量的设定才看环境变量
      if (s.key === 'listen.backlog') e = env.LISTEN_BACKLOG ?? e; // 安装脚本参数优先，兼容 #244 的 NODE_BACKLOG
      const n = parseInt(e, 10), ok = Number.isFinite(n) && (s.above ? n > s.min : n >= s.min); // 照设定表的 min（#97：COURTS=0 要能用）
      base[s.key] = ok ? n : s.def; if (ok) fromEnv[s.key] = true;
    }
    const eff = effective(file || {}, base);
    const saved = eff.saved;   // 真的会用的存档值（兴趣范围关系不对时整组不用，#50）
    for (const s of SETTINGS) {
      if (s.key in saved) { cfg[s.key] = saved[s.key]; source[s.key] = 'saved'; }
      else { cfg[s.key] = base[s.key]; source[s.key] = fromEnv[s.key] ? 'env' : 'default'; }
    }
    // 后台的值和环境变量合起来之后，兴趣范围的关系也要对；不对（或存档里这一组的关系不对）就这一组用默认值（#50）
    const relBad = ['near.exit', 'near.max', 'near.far', 'near.dist2M'].some((k) => eff.problems[k]);
    if (relBad || !nearOk(cfg)) {
      eff.problems['near.*'] = `合起来不对（k ${cfg['near.k']}、exit ${cfg['near.exit']}、max ${cfg['near.max']}、far ${cfg['near.far']}、dist ${cfg['near.dist1M']} / ${cfg['near.dist2M']} 米），这一组用默认值`;
      console.error(`[设定] 兴趣范围${eff.problems['near.*']}`);
      for (const k of NEAR_KEYS) { cfg[k] = defaultOf(k); source[k] = 'default'; }
    }
    return { eff, saved, source, cfg, base };
  }
  let R = resolveCfg(settingsStore.load());
  if (Object.keys(R.eff.problems).length) console.error(`[设定] settings.json 里有不对的值，用默认值：${JSON.stringify(R.eff.problems)}`);
  const cfg = R.cfg; // 同一个物件：马上生效的设定改它的值（Object.assign），读 cfg 的地方都看得到新的
  let MAX_PER_IP = cfg.maxPerIp;
  // 入场限流（#116）：每秒最多 JOIN_RATE 人入寺（令牌桶，最多攒十分之一秒的量，一次放进来的人不会多到卡住事件循环），
  // 其余在山门外按到的顺序排队，收到 queue{pos}（第几位）。断线重连的人也一样排（例如重启后上千人同时重连）
  // 桶最多攒 joinBurstMs 毫秒的量（默认 100 = 计时器的间隔，忙的时候晚掉的不补；#270 第三十八次）
  const burstOf = (r = JOIN_RATE) => Math.max(1, Math.ceil(r * cfg.joinBurstMs / 1000));
  let JOIN_RATE = cfg.joinRate, JOIN_BURST = burstOf(cfg.joinRate); // JOIN_RATE 是现在实际照的速率：平常就是 joinRate；山门自动调慢（join.auto，#270）时比它小
  const JA = { rate: null, downs: 0 }; // 山门自动调慢的状态：rate 是调慢后的速率（null = 没调慢），downs 是累计调慢了几次
  const gate = { tokens: JOIN_BURST, at: Date.now() };
  const gateToken = (now) => { gate.tokens = Math.min(JOIN_BURST, gate.tokens + ((now - gate.at) / 1000) * JOIN_RATE); gate.at = now; if (gate.tokens < 1) return false; gate.tokens -= 1; return true; };
  // 山门实际每秒放几人（#270）：只算山门外有人排队的时间（排队不到 1 秒不算：那是来的人少，不是放得慢）。
  // 计时器每 100 ms 一次，主线程忙的时候会晚，桶又不补晚掉的（joinBurstMs），所以实际会比上限慢；平均间隔超过 150 ms 就如实说是主线程忙
  const gateStatus = (h) => {
    const k = h.counts || {}, ms = k.gateQueuedMs || 0;
    const auto = cfg['join.auto'] ? { auto: JOIN_RATE, autoDowns: JA.downs } : {}; // 开了自动调慢：现在照的速率、累计调慢几次
    if (ms < 1000) return { rate: cfg.joinRate, ...auto, actual: null };
    const actual = +(((k.gateAdmit || 0) * 1000) / ms).toFixed(1), tickMs = Math.round(ms / Math.max(1, k.gateTicks || 0));
    const slow = JOIN_RATE < cfg.joinRate ? 'auto' : actual < 0.8 * JOIN_RATE ? (tickMs > 150 ? 'busy' : 'other') : null;
    return { rate: cfg.joinRate, ...auto, actual, tickMs, slow };
  };
  // 山门自动调慢（#270，后台 join.auto，默认关）：每个窗口照事件循环 p99 算一次。山门外有人排队、p99 到 join.autoP99 就减半（最慢 join.autoMin），
  // 低于一半就乘 1.5、回到 joinRate 为止；排队的人照样先来先进，只是放得慢一点，不加别的限制
  function joinTick(p99, queued) {
    if (!cfg['join.auto']) JA.rate = null;
    else {
      const base = JA.rate ?? cfg.joinRate, floor = Math.min(cfg['join.autoMin'], cfg.joinRate);
      if (queued && p99 >= cfg['join.autoP99']) { const r = Math.max(floor, Math.floor(base / 2)); if (r < base) { JA.rate = r; JA.downs++; } }
      else if (JA.rate != null && p99 < cfg['join.autoP99'] / 2) { const r = Math.ceil(base * 1.5); JA.rate = r >= cfg.joinRate ? null : r; }
    }
    const eff = JA.rate ?? cfg.joinRate;
    if (eff !== JOIN_RATE) { JOIN_RATE = eff; JOIN_BURST = burstOf(); gate.tokens = Math.min(gate.tokens, JOIN_BURST); }
  }
  const queue = []; // 排队的连接（已经送了 hello），按到的顺序
  let qNew = 0; // 其中新来的访客（没有座位、不是轮到的观礼者）：进来都要一个空位
  const unqueue = (c) => { c.queued = false; if (c.qNew) { c.qNew = false; qNew--; } if (c.held) { c.held = false; room.release(c.token); } }; // 不排了：回来的人重新算宽限期（#327）
  const GRID_CELL = NEAR.cell, BOW_PIN_MS = NEAR.pinMs;
  // 座位数（= 同时在寺最多人数）：后台设定；压测模式用 LOADTEST_SEATS
  const seats = LOADTEST ? int(env.LOADTEST_SEATS, SEATS) : cfg.seats;
  if (LOADTEST) { cfg.seats = seats; console.error(`[压测] 压测模式：座位 ${seats}，存档在 ${DATA_DIR}（用完可以删）。不要在正式环境用。`); }
  const actions = actionsFrom(cfg);
  const toBrowser = browserCfg(cfg); // 画面要用同一个值的设定，放进快照（同一个物件：马上生效的设定改了也改它，并发 cfg 给大家）
  // 移动方式（#10 / #450）：move.click 不是设定，是照 move.mode 和负载算出来的（1 = 现在只能点地面走），跟着 cfg 发给浏览器
  const MV = { click: false, hot: 0, cool: 0, switches: 0 };
  const moveClick = () => cfg['move.mode'] === 2 || (cfg['move.mode'] === 0 && MV.click);
  toBrowser['move.click'] = moveClick() ? 1 : 0;
  let opstats = null; // 运营统计（#282）：下面 room 建好以后才建；metrics 每个窗口结算完交给它
  const metrics = createMetrics({ windowMs: int(env.METRICS_MS, WINDOW_MS), onRoll: (w, a, b) => opstats?.window(w, a, b) });
  setWorld({ courts: cfg.courts }); // 院落数（#73）：地图要在 Room 之前换好（入寺位置、物件、障碍）
  // 地图（#414 多地图 V1）：那烂陀寺（默认，跟着 WORLD 的院落数）和竹林精舍。opts.maps：测试换别的地图（{ id: world }，第一张是默认地图；world 是 null 就跟着 WORLD）
  const room = new Room({ seats, actions, maps: opts.maps || { [DEFAULT_MAP]: null, [BAMBOO_ID]: buildBamboo(), [MOUNTAIN_ID]: buildMountain(), [SUMERU_ID]: buildSumeru(), [TRAYA_ID]: buildTrayastrimsa(), [YAMA_ID]: buildYama(), [NAGA_ID]: buildNaga(), [JETA_ID]: buildJeta(), [TUSHITA_ID]: buildTushita(), [GIJJHAKUTA_ID]: buildGijjhakuta(), [FOGUANG_ID]: buildFoguang(), [SAMYE_ID]: buildSamye(), [VIMALAKIRTI_ID]: buildVimalakirti(), [JINGSHANSONG_ID]: buildJingshansong(), [NIRMANA_ID]: buildNirmanarati(), [PARA_ID]: buildParanirmita(), [VAIDURYA_ID]: buildVaidurya(), [MOGAO_ID]: buildMogao(), [SONGYUE_ID]: buildSongyue(), [SANCHI_ID]: buildSanchi(), [AJANTA_ID]: buildAjanta(), [TOSHODAIJI_ID]: buildToshodaiji(), [BOROBUDUR_ID]: buildBorobudur(), [THAI_ID]: buildThaiForest() } });
  // 入寺候补（#326，方案 A 第二段）：和 Room 存在同一个存档物件里（同一次 JSON.stringify，#315 7289532623 第 2 节第 1 点）；同一个 token 两边都有以 Room 为准（I4）
  const saved0 = store.load();
  room.restore(saved0);
  const LEASE_FRONT = 50;
  const wlLive = () => ({ holdMs: cfg['watch.holdMs'], minTtl: Math.min(75_000, 3 * cfg['watch.leaseMs']) }); // 后台马上生效的
  // 候补的总数不在模块里封顶：租约照 watch.queueMax（leaseHttp）、实时观礼照 watch.max（和改之前一样）
  const wl = Waitlist.restore(saved0?.waitlist, Date.now(), { ...wlLive(), queueMax: Infinity, next: (pos) => (pos <= LEASE_FRONT ? 2000 : cfg['watch.leaseMs']) }, new Set(room.byToken.keys()));
  const persist = () => ({ ...room.toJSON(), waitlist: wl.toJSON() });
  const conns = new Map();   // personId -> conn
  const watchers = new Set(); // 观礼的连接（#116）：不进 Room、不算人数
  const ipCount = new Map();   // ip -> 当前连接数
  const ipPeople = new Map();  // ip -> 这个 ip 占着的人（含暂离），防止换 token 占座
  const personIp = new Map();
  const all = new Set();     // 所有连接（含还没 hello 的）
  const save = () => store.saveSoon(persist);
  // 近 24 小时的来访（#645）：单独一个档，有变化或有人在寺里才每分钟存一次（不跟着 state.json 每 2 秒存，来访多时那份会很大）；关机时同步存
  const visitStore = createStore(DATA_DIR, 'visits.json', { delayMs: 0 });
  // 后台的来访统计（#645）：每小时、每天的合计，另一个档；国家从本机的对照表查，IP 和 User-Agent 用完就丢
  const vstatStore = createStore(DATA_DIR, 'visit-stats.json', { delayMs: 0 });
  const vstats = createVisitStats({ saved: vstatStore.load() }), geo = loadGeo();
  const visits = createVisits({ saved: visitStore.load(), tokens: room.byToken.keys(), log: vstats });
  const visitTimer = setInterval(() => {
    if (visits.dirty) visitStore.saveSoon(() => visits.toJSON());
    vstatStore.saveSoon(() => vstats.toJSON()); // 没人时「记了多久」也在涨，每分钟都存（#651）
  }, 60_000);

  const server = http.createServer((req, res) => {
    try {
      const raw = req.url || '/';
      const q = raw.indexOf('?');
      const pathname = q < 0 ? raw : raw.slice(0, q); // 不做任何解码：只认路由表里的精确路径
      if (pathname === '/watch/lease') return leaseHttp(req, res, ipKey(trusted(req.socket.remoteAddress, LOADTEST) && req.headers['x-forwarded-for'] ? String(req.headers['x-forwarded-for']).split(',')[0].trim() : req.socket.remoteAddress));
      if (pathname === '/health') {
        if (!trusted(req.socket.remoteAddress, LOADTEST) || req.headers['x-forwarded-for']) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(metrics.report({ ok: true, protocol: PROTOCOL, release: RELEASE, opstats: opstats?.status(metrics.windowMs), present: room.presentCount(), kinds: room.kindCounts(), people: room.people.size, connections: all.size, queue: queue.length, gate: gateStatus(metrics.report()), watchers: watchers.size, leases: leaseUp.size, waitlist: { size: wl.size, offered: wl.offered, ready: wl.ready, ...wlStats }, seats, loadtest: LOADTEST, aoi: aoiStats(), sizes: sizes(), maps: perMap() }))); // maps：每张图的在场人数、区域人数、兴趣范围（#414）
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, SECURITY); return res.end(); }
      if (lectureMedia(req, res, pathname)) return;
      // 画面要用的设定（和快照的 cfg 一样）：浏览器在建 3D 画面之前先拿，地图（院落数）才对（#73）
      if (pathname === '/watch.json') return sendShared(req, res); // 普通观礼的共享快照（#200 第 4 部分）
      if (pathname === '/cfg.json') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY }); return res.end(req.method === 'HEAD' ? undefined : JSON.stringify(toBrowser)); }
      const f = Object.prototype.hasOwnProperty.call(files, pathname) ? files[pathname] : null;
      if (!f) { res.writeHead(404, SECURITY); return res.end('not found'); }
      const gz = f.gz && acceptsGzip(req), etag = gz ? f.gzEtag : f.etag;
      const vary = f.gz ? { Vary: 'Accept-Encoding' } : {};
      if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag, ...vary, ...SECURITY }); return res.end(); }
      res.writeHead(200, { 'Content-Type': f.type, 'Cache-Control': f.cache||'no-cache', ETag: etag, ...vary, ...(gz ? { 'Content-Encoding': 'gzip' } : {}), ...SECURITY });
      res.end(req.method === 'HEAD' ? undefined : gz ? f.gz : f.body);
    } catch (e) {
      console.error('[http]', e.message);
      try { res.writeHead(400); res.end(); } catch { /* 已经关闭 */ }
    }
  });
  server.on('clientError', (e, socket) => { try { socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'); } catch { socket.destroy(); } });

  // closeTimeout：请对方离开后（bye）等对方回 close 的时间，不回就直接断（#200：ws 预设 30 秒，被拒绝的连线会占着 30 秒）
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false, closeTimeout: cfg.closeMs });
  server.on('upgrade', (req, socket, head) => {
    try {
      const raw = req.url || '';
      const q = raw.indexOf('?');
      if ((q < 0 ? raw : raw.slice(0, q)) !== '/ws') return socket.destroy();
      wss.handleUpgrade(req, socket, head, (ws) => onConnection(ws, req));
    } catch (e) {
      console.error('[upgrade]', e.message);
      socket.destroy();
    }
  });

  const forget = (events) => {
    for (const ev of events) {
      if (ev.a !== 'leave') continue;
      const ip = personIp.get(ev.id); personIp.delete(ev.id);
      const set = ip && ipPeople.get(ip); if (set) { set.delete(ev.id); if (!set.size) ipPeople.delete(ip); }
    }
  };
  // ---------- 兴趣范围：每人只收到最近 NEAR_K 人的移动、状态和个人动作 ----------
  // 钟声、供奉物（大家都看得到的东西）、人数照常发给所有人。以某人为对象的事件（鞠躬）一定送到那个人。
  // NEAR_STAY_X / NEAR_STAY_M：测试用（0 = 只按名次迟滞），平常用 rules.NEAR
  const NEAR_SLICES = 5; let nextSlot = 0;
  const num0 = (v, d) => { const n = parseFloat(v); return Number.isFinite(n) && n >= 0 ? n : d; };
  const nearOptsOf = (cfg, world) => ({ k: cfg['near.k'], exit: cfg['near.exit'], max: cfg['near.max'], cell: GRID_CELL, core: NEAR.core, stayX: num0(env.NEAR_STAY_X, NEAR.stayX), stayM: num0(env.NEAR_STAY_M, NEAR.stayM), regions: world.regions || {}, doorM: NEAR.doorM,
    // 名单外两层（#137）
    far: cfg['near.far'], farMs: cfg['near.farMs'], distMs: cfg['near.distMs'], distMax: cfg['near.distMax'],
    dist: [[cfg['near.dist1M'], cfg['near.dist1Pct'] / 100], [cfg['near.dist2M'], cfg['near.dist2Pct'] / 100]], distRest: cfg['near.dist3Pct'] / 100 });
  // 兴趣范围按地图分开（#414，审计 7318639734）：每张地图一个 Interest 和它在 worker 上的副本，不靠坐标平移；
  // 跨图结构上就看不到（near() 没有最大距离，放在同一个索引里人少时会把别的图的人补进来）。只有一张图时就是原来那一个。
  // opts：同一个物件，后台改了兴趣范围就照新的值改它（worker 重开时也用它）。nearCarry：主线程上为名单花的时间（重建索引、送出），记到下一次结果回来时
  // crowdPrev：这张图上一次发出去的远处人群（#414 审计第 1 点：每张图各一份）；indexedAt：主线程的索引上一次重建的时间
  const maps = new Map(); // 地图 id -> { id, opts, interest, aoi, nearCarry, lastRc, lastRcAt, crowdPrev, indexedAt }
  for (const id of Object.keys(room.maps)) { const opts = nearOptsOf(cfg, room.maps[id].world); maps.set(id, { id, opts, interest: new Interest(opts), aoi: null, nearCarry: 0, lastRc: '', lastRcAt: 0, crowdPrev: new Map(), indexedAt: 0, fly: room.maps[id].world.fly === true }); } // fly：这张图能飞（#713）
  const M0 = maps.get(room.defaultMap); // 默认地图：新来的人、观礼的人看它的山门（V1）
  const interest = M0.interest;
  // 这个人在哪一张图：服务器各处"在不在这张图"只用这一个判断（#414 审计第 3 点），规则和 room.mapOf 一样（不认得的地图算默认地图）
  const mapOfP = (p) => maps.get(p.map) || M0;
  const inMap = (p, m) => mapOfP(p) === m;
  const mapOfId = (id) => { const p = room.people.get(id); return p ? mapOfP(p) : M0; };
  // 事件属于哪一张图：Room 标了的（供奉物、到期、离开寺：人可能已经不在了）照标的，其他的照做的人所在的图
  const evMap = (ev) => maps.get(ev[EV_MAP]) || mapOfId(ev.by ?? ev.id);
  // 每个区域（殿、讲堂）里有几个人（#75）：真实人数，变了才发给这张图的人（默认地图连观礼的人），最多每秒一次；快照里也有
  function sendRegionCounts(m) {
    const now = Date.now(); if (now - m.lastRcAt < 1000) return;
    const s = JSON.stringify(m.interest.counts); if (s === m.lastRc) return;
    m.lastRc = s; m.lastRcAt = now;
    toMap(m, record({ t: 'rc', n: m.interest.counts }), 'rc');
  }
  // 发给谁都先进发送队列（#72），每 FLUSH_MS 合并发出；回给请求者的在处理完请求后立刻发
  const outbox = createOutbox((c, data, n) => safeSend(c.ws, data, metrics, n));
  // rec：shared/wire.js 的记录（同一个事件只编一次，发给谁都共用）。kind：消息类型（ev 用 a，其他用 t），按类型记条数和字节
  const kindOf = (o) => (o.t === 'ev' ? o.a : o.t);
  // 运营统计的事件键（#282）：动作 / 走路成功是 do.<动作>，被拒是 no.<动作>.<原因>。动作名照动作表、原因照固定的几种，不会因为乱送的消息多出新的键
  const REASONS = new Set(['cooldown', 'room', 'far', 'mine', 'full', 'target', 'pair', 'blocked', 'rate', 'taken', 'changed', 'growing', 'dry', 'empty', 'clean', 'busy', 'worship', 'fly', 'nofly']);
  const countKey = (a, reply) => { const no = reply.find((x) => x.t === 'no'); return no ? `no.${a}.${REASONS.has(no.reason) ? no.reason : 'other'}` : `do.${a}`; };
  const sendTo = (id, rec, kind) => { const c = conns.get(id); if (c) { outbox.push(c, rec); metrics.kind(kind, rec.length); } };
  // 各个表有多大（#72 访客流动、#152）：要跟着"现在的人数"走，不能跟着"来过的总人数"一直长
  const sizes = () => ({ people: room.people.size, byToken: room.byToken.size, bows: room.bows.size, conns: conns.size, ipCount: ipCount.size, ipPeople: ipPeople.size, personIp: personIp.size, watchList: watchList.size,
    interest: Object.fromEntries(IKEYS.map((k) => [k, [...maps.values()].reduce((s, m) => (m.interest[k]?.size == null ? s : (s ?? 0) + m.interest[k].size), null)])) }); // 全部地图加起来（#414），每张图的在 /health 的 maps
  const toAll = (rec, kind) => { let n = 0; for (const c of conns.values()) { outbox.push(c, rec); n++; } for (const c of watchers) { outbox.push(c, rec); n++; } if (n) metrics.kind(kind, rec.length, n); }; // 观礼的人也听得到钟声、看得到人数和供奉
  // 发给这张图的人（#414）：钟声、供奉、菜园、落叶、砖、区域人数。观礼的人看默认地图的山门（V1），收默认地图的。只有一张图时就是 toAll
  const toMap = (m, rec, kind) => { let n = 0; for (const c of conns.values()) if (inMap(c.person, m)) { outbox.push(c, rec); n++; } if (m === M0) for (const c of watchers) { outbox.push(c, rec); n++; } if (n) metrics.kind(kind, rec.length, n); };
  // join 带层（#137）：0 近处不写，1 远处、2 更远写 l；换层用 tier（画面、压测程序都知道这个人现在在哪一层）
  // 远处两层不送动作，join 也不带进行中的动作（#72 第十九次 profile：远处的 join 是下行最大的一项，带 act 的要用 JSON）
  const joinRec = (p, l = 0) => record(l ? { t: 'ev', a: 'join', p: room.pub(p, false), l } : { t: 'ev', a: 'join', p: room.pub(p) });
  const tierRec = (id, l) => record({ t: 'ev', a: 'tier', id, l });
  // 换层时补发他最新的目的地：名单外的位置照各自的时间表才送，换层的人那一份可能还没送到（#141 Codex P2），不补的话画面会停在旧位置
  // 名单外两层只有几秒一次的位置：能飞的图（#713）那几秒可以差出一百多米，所以补的是「此刻在哪里、要去哪里」（join 记录），不是只有目的地
  const catchUp = (p, l) => (mapOfP(p).fly ? joinRec(p, l) : record(room.moveEv(p)));
  const sendTier = (v, id, l) => { sendTo(v, tierRec(id, l), 'tier'); const p = room.people.get(id); if (p) sendTo(v, catchUp(p, l), 'move'); if (!l) catchState(v, id); };
  const catchState = (v, id) => { const s = outerState.get(id); if (s) sendTo(v, s.rec, s.kind); }; // #321：远处搬到近处时，这个发送周期还没发的状态先补
  const isGlobal = (ev) => ev.t !== 'ev' || ev.a === 'bell' || ev.a === 'expire' || ev.a === 'garden' || ev.a === 'sweep' || ev.a === 'brick' || ACTIONS[ev.a]?.kind === 'offering'; // 菜园（#366）、落叶（#368）、工地的砖数（#367）：大家看到同一个样子
  // 同一次重算里，所有人的位置都按同一个时刻算
  const reindex = (m) => { const t0 = performance.now(); reindex0(m); metrics.time('reindex', performance.now() - t0); }; // 照此刻的位置重建这张图主线程的格子索引（#282 第二步计时）
  function reindex0(m) { const t = room.now(), pos = new Map(); for (const p of room.people.values()) if (inMap(p, m)) pos.set(p.id, posOf(p, t)); m.interest.index(pos, (id) => { const p = room.people.get(id); return !!p?.online && !p.tg; }); m.indexedAt = Date.now(); crowdSubs(); } // 只放这张图的人；区域人数只算在线的普通访客（和 count 一样，#579）
  // hello、传送只把一个人放进索引、照现在的格子算他的名单。这张图很久没有人重算（没有在线的观看者）时索引可能很旧（例如里面的人宽限期到了），先重建一次；
  // 有人在看的图每 near.everyMs / 5 本来就重建，不用（千人同时入寺时不是 O(N²)，#72 第十二次）
  const freshen = (m) => { if (Date.now() - m.indexedAt > cfg['near.everyMs']) reindex(m); };
  // 重算名单（#122 第 2 步：在另一个核上算，server/aoi.js；worker 停了就在主线程算），把变化当成 join / leave 发给观看者。每张图各自一个（#414）
  // AOI_WORKER=off：一开始就在主线程算（测试、查问题用）
  for (const m of maps.values()) {
    m.aoi = createAoi({
      // alive：还连着、还在这张图（#414 审计第 4 点：传送以后连线还在，排着的那一批里的他不能拿去这张图重算）
      interest: m.interest, alive: (v) => { const c = conns.get(v); return !!c && inMap(c.person, m); }, onDiffs: (diffs, info) => sendDiffs(m, diffs, info),
      // opts.aoiSpawn(地图 id, opts)：测试换成自己控制什么时候回的 worker（一批在途、一批排着的时候传送）
      spawn: env.AOI_WORKER === 'off' ? null : opts.aoiSpawn ? () => opts.aoiSpawn(m.id, m.opts) : () => new Worker(new URL('./aoi-worker.js', import.meta.url), { workerData: m.opts }),
      timeoutMs: opts.aoiTimeoutMs, // 测试用假的 worker 时，回得多慢由测试决定，不照真的时钟判超时；平常不给，用 aoi.js 的默认
      onFail: (e) => console.error(`[兴趣范围] worker 停了，先在主线程算，过一阵再开新的：${e?.message || e}`),
      onRestart: () => { m.interest.resyncOps(); console.error('[兴趣范围] 新的 worker 开了，位置和名单整份送过去'); }, // 和后台改兴趣范围时同一条路（applyNear）
      maxBatch: () => 2 * Math.ceil(conns.size / NEAR_SLICES), // worker 慢的时候，一次最多送两批的人（#72 第十六次）
    });
    m.idle = m !== M0; m.emptyAt = 0;
    if (!m.idle) m.aoi.start();
  }
  // 没有人的地图不开 worker（#673：每个 worker 占一份内存，地图会越来越多）：第一个人进来才开，空了 AOI_IDLE_MS 就停。默认地图一直开着。
  // 重开走后台改兴趣范围的同一条路（resume + resyncOps：位置和名单整份送过去）
  const AOI_IDLE_MS = Number(env.AOI_IDLE_MS) || 60_000;
  function wakeAoi(m) { m.emptyAt = 0; if (!m.idle) return; m.idle = false; m.aoi.resume(); m.interest.resyncOps(); }
  function restAoi() {
    const busy = new Set(); for (const c of conns.values()) if (c.person) busy.add(mapOfP(c.person));
    for (const m of maps.values()) {
      if (m === M0 || m.idle) continue;
      if (busy.has(m)) m.emptyAt = 0;
      else if (!m.emptyAt) m.emptyAt = Date.now();
      else if (Date.now() - m.emptyAt >= AOI_IDLE_MS) { m.idle = true; m.aoi.stop(); m.interest.invalidate(); }
    }
  }
  // /health、负载面板、运营统计报全部地图（#414 审计第 7 点）：每张图都在 worker 上算才算 'worker'，次数加起来；每张图各自的在 maps 里
  const aoiOn = () => ([...maps.values()].every((m) => m.idle || m.aoi.usingWorker) ? 'worker' : 'main');
  const aoiStats = () => { const o = { on: aoiOn(), dropped: 0, fallback: null, fallbacks: 0, restarts: 0 }; for (const m of maps.values()) { const s = m.aoi.stats; o.dropped += s.dropped; o.fallbacks += s.fallbacks; o.restarts += s.restarts; o.fallback ||= s.fallback && (maps.size > 1 ? `${m.id}：${s.fallback}` : s.fallback); } return o; };
  const IKEYS = ['sets', 'watchers', 'pins', 'pos', 'prev', 'stamp', 'reach', 'rg', 'atDoor'];
  const isizes = (it) => Object.fromEntries(IKEYS.map((k) => [k, it[k]?.size ?? null]));
  // 每张图：在场人数（在线的）、区域人数、兴趣范围的表、名单在哪里算
  const perMap = () => { const n = new Map([...maps.keys()].map((k) => [k, 0])); for (const p of room.people.values()) if (p.online) { const k = mapOfP(p).id; n.set(k, n.get(k) + 1); }
    return Object.fromEntries([...maps.values()].map((m) => [m.id, { present: n.get(m.id), regions: m.interest.counts, aoi: m.idle ? 'idle' : m.aoi.usingWorker ? 'worker' : 'main', interest: isizes(m.interest) }])); };
  // 区域人数合起来：默认地图的照旧（hall、lecture1…），别的图加上地图的名字（bamboo.xxx）
  const allRegions = () => { const o = { ...M0.interest.counts }; for (const m of maps.values()) if (m !== M0) for (const [k, v] of Object.entries(m.interest.counts)) o[`${m.id}.${k}`] = v; return o; };
  function refresh(m, viewers) {
    const t0 = performance.now();
    reindex(m);
    m.nearCarry += performance.now() - t0;
    m.aoi.refresh(viewers, Date.now());
  }
  // 这一批里同一个人的 join（同一层）、leave、tier、补发的 move 都只编一次，看得到的人共用同一笔记录
  // （#72 第二十次的分配取样：线上格式的 record 是主线程分配最多的一项；一个人走出很多人的名单时，原来每人编一次 leave）。批次结束就清掉
  const joinRecs = [new Map(), new Map(), new Map()], leaveRecs = new Map(), tierRecs = [new Map(), new Map(), new Map()], moveRecs = new Map();
  function sendDiffs(m, diffs, info) {
    const t0 = performance.now(); let msgs = 0;
    for (const d of diffs) {
      for (const id of d.enter) {
        const p = room.people.get(id); if (!p) continue;
        const l = Math.max(0, m.interest.layerOf(d.v, id));
        let r = joinRecs[l].get(id); if (!r) joinRecs[l].set(id, (r = joinRec(p, l)));
        sendTo(d.v, r, l ? 'join' + l : 'join'); msgs++;
      }
      for (const id of d.exit) { let r = leaveRecs.get(id); if (!r) leaveRecs.set(id, (r = record({ t: 'ev', a: 'leave', id }))); sendTo(d.v, r, 'leave'); msgs++; }
      for (const [id, l] of d.tier || []) { // 和 sendTier 一样：先 tier，再补发他最新的目的地
        let r = tierRecs[l].get(id); if (!r) tierRecs[l].set(id, (r = tierRec(id, l)));
        sendTo(d.v, r, 'tier');
        const p = room.people.get(id);
        if (p) { const recs = m.fly ? joinRecs[l] : moveRecs; let r = recs.get(id); if (!r) recs.set(id, (r = catchUp(p, l))); sendTo(d.v, r, 'move'); }
        if (!l) catchState(d.v, id);
        msgs += 2;
      }
    }
    for (let l = 0; l < 3; l++) { joinRecs[l].clear(); tierRecs[l].clear(); }
    leaveRecs.clear(); moveRecs.clear();
    metrics.near(m.nearCarry + info.applyMs + performance.now() - t0, msgs, info.viewers, info.skipped, info.idle || 0); m.nearCarry = 0;
    if (info.workerMs !== undefined) metrics.time('nearWorker', info.workerMs); // worker 上算一批花的时间（不占主线程）
    // 分项（#282 第二步）：主线程套用 worker 的结果、编好送出；worker 上照操作改副本、重算（其中近处名单、名单外两层）。父项含子项，不能加起来
    if (info.applyMs !== undefined) metrics.time('apply', info.applyMs);
    metrics.time('diffs', performance.now() - t0);
    if (info.workerT) for (const k of ['replay', 'update', 'near', 'outer']) metrics.time('w.' + k, info.workerT[k]);
    sendRegionCounts(m);
  }
  // 全寺人数：变了才发给所有人，最多每 count.ms 一次（#72 第二十八次：5,000 人一起入寺时每进来一个人就发一次，
  // 每秒 23 万条、占下行七成；同一个合并周期里只有最后一条有用）。来不及发的，到时间发最新的，人数最多晚 count.ms
  // countStale：有人从快照拿到的人数和上一次广播的不一样（节流的那一段里进来的人）。这时就算人数又回到上一次广播的值，
  // 也要再发一次，不然他会一直看到快照里的那个数字（#258 Codex：1 → 2 → 1，中间进来的人一直显示 2）
  let lastCount = -1, lastCountAt = 0, countTimer = null, countStale = false, lastMcV = -1; // lastMcV：上一次广播时的各图人数版本（#432 审计：比整数，不每次复制、stringify）
  function sendCount() {
    if (countTimer) return; // 已经排好了，到时候发最新的
    const wait = lastCountAt + cfg['count.ms'] - Date.now();
    if (wait > 0) { countTimer = setTimeout(() => { countTimer = null; sendCount(); }, wait); return; }
    // m：每张图在场的人数（#414 第 4 步）；全寺人数没变、只是有人传送，各图人数变了也照样发
    // 访客看到的人数只数普通访客（#579）：带标识的人进出也会让版本变，最多多发一次一样的数字
    const n = room.publicCount(), v = room.mcVersion; if (n === lastCount && v === lastMcV && !countStale) return;
    lastCount = n; lastMcV = v; lastCountAt = Date.now(); countStale = false; toAll(record({ t: 'count', n, m: room.publicMapCounts() }), 'count');
  }
  // 送了快照以后叫：快照里的人数（或各图人数 mc）比广播的新，就要再发一次（#432 审计第 1 点：节流窗口里两次方向相反的传送，各图人数会回到广播过的值，快照的 mc 却是中间那份）
  // 快照是这一刻做的：它的 mc 就是现在的版本；和上一次广播的版本不一样就要再发（版本变了又回到一样的数，最多多发一次一样的）
  const snapCount = (n) => { if (n !== lastCount || room.mcVersion !== lastMcV) { countStale = true; sendCount(); } };

  // 名单外两层（#137）：这段时间走动过的人，每 farMs / distMs 把最新的目的地发给看得到他的远处观看者（一笔记录大家共用）
  // 远处两层没有反查表（#275）：照观看者扫他那一层，和走动过的人比（哪边小扫哪边）
  const outerMoved = [null, new Set(), new Set()];
  function sendOuter(l) { const t0 = performance.now(); sendOuter0(l); metrics.time('outer' + l, performance.now() - t0); } // 名单外两层定时送位置（#282 第二步计时）
  function sendOuter0(l) {
    const moved = outerMoved[l]; if (!moved.size) return;
    const recs = new Map();
    const one = (v, id) => {
      let rec = recs.get(id);
      if (rec === undefined) { const p = room.people.get(id); rec = p ? catchUp(p, l) : null; recs.set(id, rec); }
      if (rec) sendTo(v, rec, 'move' + l);
    };
    for (const m of maps.values()) for (const [v, S] of m.interest.outer(l)) { // 每张图各自的观看者（别的图的人不在他们的名单里）
      if (S.size <= moved.size) { for (const id of S) if (moved.has(id)) one(v, id); }
      else for (const id of moved) if (S.has(id)) one(v, id);
    }
    moved.clear();
  }
  let outerTimers = [];
  // 关掉远处两层（far = 0）时不收集、清空（#159：不然走动过的人的 id 一直留着）；重新打开靠重算的 join / tier 带上最新位置
  const startOuter = () => { outerMoved[1].clear(); outerMoved[2].clear(); outerTimers = M0.opts.far > 0 ? [setInterval(() => sendOuter(1), M0.opts.farMs), setInterval(() => sendOuter(2), M0.opts.distMs)] : []; }; // 这几个参数每张图都一样（照 cfg）
  startOuter();
  // 观礼（#116、#12）：寺里满了，访客可以选"观礼"进来（hello{watch: true}）：不进 Room、没有自己的小人、不算人数（诚实原则：画面上不多一个人）。
  // 看得到山门（WORLD.spawn）附近最近的 watch.n 个真实的人，只发位置和状态（像名单外的远处，不发动作），每 watch.ms 重算一次；
  // 所有观礼的人共用同一份名单，记录只编一次。离开、断线（暂离）马上发，不留假人。有空位时发 watch{free}，浏览器提示可以入寺。
  let WATCH_N = cfg['watch.n'], WATCH_MS = cfg['watch.ms'];
  const watchList = new Map(); // id -> { m: 上次发的目的地, s: 上次发的状态（静坐、暂离）}：分开记，只发了状态时目的地照样会补（#148 Codex P2）
  let watchFree = -1;
  const moveSig = (p) => `${p.dx},${p.dz}`, stateSig = (p) => `${p.sitting ? 1 : 0},${p.away || !p.online ? 1 : 0}`;
  const watchSig = (p) => ({ m: moveSig(p), s: stateSig(p) });
  const freeSeats = () => Math.max(0, room.seats - room.people.size);
  // 观礼的人入寺：先来先得（#116 维护者决定 A）。候补是 shared/waitlist.js（#324；接线是 #326）：照 token 认人、与连线分开 ——
  // 实时观礼的连线在、共享画面来续约，都只是"我还在"；断线、pagehide 只当不在，宽限期（GRACE_MS）内回来接着排（#144 7286464517 的 3.2）。
  // 记账照 I2：轮到的人数 + 山门排队的新访客数 ≤ 空位数（3.4）；和 Room 存在同一个存档里（3.3）；同一个 IP 的票（实时观礼 + 租约）合起来算（3.5）。
  // 有空位只请排在最前面、现在在的人（轮到：座位替他留 watch.holdMs）；没轮到的按"入寺"如实说满了；新来的访客照 wl.open() 才放进山门排队，不能越过排着的人。
  // 方案 A 第三段（#326，PROTOCOL 23）：观礼和排队入寺分开。只有访客自己按「排队入寺」（实时观礼送 {t:'wait'}、共享画面 POST /watch/lease）才发号；
  // 有空位又没人在等就直接入寺（wq{go}）；轮到了没来就拿掉、如实说（wq{reason:'timeout'}），照样观礼，要再排自己再按。不再自动排、不再自动重排（I5）。
  // 普通观礼的候补（#200 第 4 部分第 3 步）：旧页面的共享画面续约只带租约 id、不带 token，所以租约的票照 'L:' + id 认；
  // 改看实时、带租约入寺（hello 带 lease）时换成 token（wl.rekey），位置、替他留的座位照旧。没轮到的租约入寺不算数，照新来的访客。
  // 租约每 watch.leaseMs 续一次（排在最前面 LEASE_FRONT 位的 2 秒一次），照自己的续约间隔三个周期没续（至少 min(75 秒, 3 × watch.leaseMs)：背景分页的计时器会被压到一分钟一次）就不排了。
  // 轮到了：座位从他下一次该来续的时候起再留 watch.holdMs（他要续了才知道）。
  let wqAt = 0, wlAt = 0, anonSeq = 0;
  const live = new Map(); // 票的键 -> 拿着这张票、正在实时观礼的连线（同一个 token 的几个分页共用一张票）
  const tixIp = new Map(), ipTix = new Map(); // 票的键 -> 拿票的 IP；IP -> 几张票（3.5）。重启恢复的票不知道 IP，回来续约、连上时才记
  const leaseAll = new Set(), leaseUp = new Set(); // 租约的票（watch.queueMax 照它算）；其中现在在的（没送 leave）= /health 的 leases（真实的普通观礼人数）
  for (const e of wl.list) if (e.token.startsWith('L:')) leaseAll.add(e.token);
  const wlStats = { offers: 0, taken: 0, timeouts: 0, gone: 0 }; // 开机以来的累计（/health）；每个窗口的在 metrics 的 counts（opstats，#282）
  const leaseKey = (id) => (typeof id === 'string' && id.length > 0 && id.length <= 64 ? 'L:' + id : null);
  const ipTickets = (ip) => ipTix.get(ip) || 0;
  function own(key, ip) { if (!ip || tixIp.has(key)) return; tixIp.set(key, ip); ipTix.set(ip, ipTickets(ip) + 1); }
  function unticket(key) { // 票没了（入寺、超时、过期、换键）：IP 的计数、租约的人数跟着拿掉
    leaseAll.delete(key); leaseUp.delete(key);
    const ip = tixIp.get(key); if (ip === undefined) return;
    tixIp.delete(key);
    const n = ipTickets(ip) - 1; if (n > 0) ipTix.set(ip, n); else ipTix.delete(ip);
  }
  const wqMsg = (v) => ({ t: 'wq', pos: v.pos || 0, ...(v.hold > 0 ? { hold: v.hold } : {}) });
  // 这条连线拿 key 的票实时观礼：已经有票就接着用（重复 hello、同一个 token 的另一个分页、断线回来都回原来的位置，I4）；
  // 没有票就不发（第三段：只有自己要求才排，见 wait）；在寺的人不排（I4）
  function attach(c, key, now) {
    const e = wl.byToken.get(key);
    if (!e) { c.wkey = null; return { pos: 0 }; }
    own(key, c.ip);
    c.wkey = key; c.wseq = e.seq;
    let set = live.get(key); if (!set) live.set(key, (set = new Set())); set.add(c);
    const v = wl.seen(key, e.seq, now, true);
    c.wpos = v.pos;
    return v;
  }
  // 这条连线不再拿票实时观礼（断线、按了入寺）。leave：同一张票没有别的连线了，就当"现在不在"（不取消；在山门排队的另外处理）
  function detach(c, now, leave) {
    const key = c.wkey, set = key && live.get(key);
    if (!set || !set.delete(c) || set.size) return;
    live.delete(key);
    if (leave && !wl.byToken.get(key)?.door) wl.leave(key, c.wseq, now); // 带票的顺序号：同一个 token 新拿的票不会被旧连线晚到的关闭碰到
  }
  // 票换了键（租约 -> token）：拿票的连线、IP 的计数跟着搬
  function rekey(from, to) {
    const ip = tixIp.get(from) ?? tixIp.get(to), e = wl.rekey(from, to);
    if (!e) return null;
    unticket(from); unticket(to); own(to, ip);
    const a = live.get(from);
    if (a) { live.delete(from); const s = live.get(to) || new Set(); for (const c of a) { s.add(c); c.wkey = to; } live.set(to, s); }
    for (const c of live.get(to) || []) c.wseq = e.seq;
    save();
    return e;
  }
  // 候补不长时每 100 ms、长了每秒一次（tick 每次从头走一趟）：清掉过期的、轮到没来的；照 I2 请下一批，只请现在在的；位置变了才说，每秒最多一次
  // now = 0：有人入寺、拿掉了票，候补不长就马上重算位置（续约的回应、wq 不晚一拍）
  function watchTurns(now) {
    if (!now) { if (wl.size > 2000) return; now = Date.now(); wlAt = 0; }
    if (!wl.list.length || now - wlAt < (wl.size > 2000 ? 1000 : 100)) return;
    wlAt = now;
    const r = wl.tick(now, freeSeats(), qNew);
    for (const k of r.gone) { unticket(k); wlStats.gone++; metrics.count('wl.gone'); }
    for (const k of r.timeouts) {
      unticket(k); wlStats.timeouts++; metrics.count('wl.timeout');
      const set = live.get(k);
      if (set) { live.delete(k); for (const c of set) { c.wkey = null; c.wpos = 0; send(c, { t: 'wq', pos: 0, reason: 'timeout' }); } } // 轮到了没来：拿掉、如实说，照样观礼（不自动重排，第三段）
    }
    for (const o of r.offers) {
      wlStats.offers++; metrics.count('wl.offer');
      for (const c of live.get(o.token) || []) { c.wpos = o.pos; send(c, wqMsg(o)); } // 租约不是连线：他下次来续的时候才知道
    }
    if (r.offers.length || r.timeouts.length || r.gone.length) save();
    if (now - wqAt < 1000) return;
    wqAt = now;
    for (const e of wl.list) {
      const set = live.get(e.token);
      if (set) for (const c of set) if (c.wpos !== e.pos) { c.wpos = e.pos; send(c, wqMsg(wl.view(e, now))); }
    }
  }
  // 观礼的人按「排队入寺」（{t:'wait'}）：有空位又没人在等就直接入寺（wq{go}，浏览器接着送 hello）；不然发号（已经有票就回原来的位置，I4）
  function wait(c, now) {
    const key = c.wkey || c.wtok;
    if (!key || room.byToken.has(key)) return;
    if (wl.byToken.get(key)) { const v = attach(c, key, now); return send(c, wqMsg(v)); }
    if (wl.open(freeSeats(), qNew) > 0) return send(c, { t: 'wq', pos: 0, go: true }); // 有空位又没人在等：不用排，直接入寺（先于票数检查）
    if (ipTickets(c.ip) >= MAX_PER_IP) return send(c, { t: 'wq', pos: 0, reason: 'busy' }); // 3.5：同一个 IP 的票满了，如实说排不进去
    const r = wl.request(key, now, freeSeats(), qNew);
    if (r.direct) return send(c, { t: 'wq', pos: 0, go: true });
    if (r.full) return send(c, { t: 'wq', pos: 0, reason: 'full' }); // 候补满了（watch.queueMax）
    save();
    send(c, wqMsg(attach(c, key, now)));
  }
  function unwait(c, now) { // 自己取消：拿掉这张票，照样观礼
    const key = c.wkey; if (!key) return;
    const e = wl.byToken.get(key);
    if (e && !e.door) { for (const k of live.get(key) || []) { k.wkey = null; k.wpos = 0; if (k !== c) send(k, { t: 'wq', pos: 0 }); } live.delete(key); wl.cancel(key, e.seq); unticket(key); save(); } // 同一个 token 的别的分页也马上知道
    send(c, { t: 'wq', pos: 0 });
  }
  function leaseHttp(req, res, ip) {
    const h = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY };
    const out = (code, o) => { res.writeHead(code, h); res.end(JSON.stringify(o)); };
    if (req.method !== 'POST') { res.writeHead(405, SECURITY); return res.end(); }
    if (ORIGINS.length && !ORIGINS.includes(req.headers.origin)) return out(403, { error: 'origin' });
    let body = '', big = false;
    req.setEncoding('utf8');
    req.on('error', () => {});
    req.on('data', (d) => { body += d; if (body.length > 256) { big = true; out(413, { error: 'size' }); req.destroy(); } });
    req.on('end', () => {
      if (big) return;
      let id = null, leave = false, cancel = false;
      try { const b = body ? JSON.parse(body) : null; id = b?.id ?? null; leave = b?.leave === true; cancel = b?.cancel === true; } catch { return out(400, { error: 'format' }); }
      const now = Date.now();
      let key = leaseKey(id), e = key ? wl.byToken.get(key) : null;
      // 自己按「取消候补」（方案 A 第三段）：拿掉这张票，照样看共享画面
      if (cancel) { if (e && !e.door) { wl.cancel(key, e.seq); unticket(key); save(); } res.writeHead(204, h); return res.end(); }
      // 关掉页面（pagehide）：不取消，只当"现在不在"（重载、从 bfcache 回来接着排；宽限期过了才拿掉）。带这张票的顺序号
      if (leave) { if (e) { wl.leave(key, e.seq, now); leaseUp.delete(key); } res.writeHead(204, h); return res.end(); }
      // 不在候补里：状态码照旧 404（旧页面重新拿一个，排到最后），另外说原因：timeout = 轮到了没来，gone = 过期、入寺用掉了或不认得
      if (id != null && !e) return out(404, { error: 'gone', reason: key ? wl.status(key, now).reason : 'gone' });
      let v;
      if (e) { own(key, ip); leaseUp.add(key); v = wl.seen(key, e.seq, now); }
      else {
        if (leaseAll.size >= cfg['watch.queueMax']) return out(503, { error: 'full', wait: wl.size });
        if (wl.open(freeSeats(), qNew) > 0) return out(200, { go: true, pos: 0 }); // 有空位又没人在等：不用排（先于票数检查，#372 审计）
        if (ipTickets(ip) >= MAX_PER_IP) return out(429, { error: 'busy' }); // 3.5：实时观礼的票和租约合起来算
        id = crypto.randomBytes(16).toString('base64url'); key = leaseKey(id);
        const r = wl.request(key, now, freeSeats(), qNew); // 第三段：浏览器只有访客按了「排队入寺」才来拿
        if (r.direct) return out(200, { go: true, pos: 0 }); // 有空位又没人在等：直接入寺，不发号
        if (r.full) return out(503, { error: 'full', wait: wl.size });
        own(key, ip); leaseAll.add(key); leaseUp.add(key); v = wl.status(key, now); save();
      }
      out(200, { id, pos: v.pos, wait: v.wait, next: v.next, ...(v.hold > 0 ? { hold: v.hold } : {}) });
    });
  }
  function watchPick() {
    if (!WATCH_N) return [];
    const t = room.now(), v = room.map0.world.spawn, d = []; // V1：观礼的人看默认地图的山门（#414），只挑那张图上的人
    for (const p of room.people.values()) { if (!inMap(p, M0)) continue; const q = posOf(p, t); d.push([Math.hypot(q.x - v.x, q.z - v.z), p.id]); }
    d.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
    return d.slice(0, WATCH_N).map((x) => x[1]);
  }
  const toWatchers = (rec, kind) => { for (const c of watchers) outbox.push(c, rec); if (watchers.size) metrics.kind(kind, rec.length, watchers.size); };
  function watchTick() { const t0 = performance.now(); watchTick0(); metrics.time('watch', performance.now() - t0); } // 观礼的人看到的山门附近（#282 第二步计时）
  function watchTick0() {
    if (!watchers.size) return;
    const next = new Set(watchPick());
    for (const id of [...watchList.keys()]) if (!next.has(id)) { watchList.delete(id); toWatchers(record({ t: 'ev', a: 'leave', id }), 'leave'); }
    for (const id of next) {
      const p = room.people.get(id), old = watchList.get(id);
      if (!old) { watchList.set(id, watchSig(p)); toWatchers(joinRec(p, 1), 'join1'); continue; }
      const m = moveSig(p), st = stateSig(p);
      if (old.m !== m) { old.m = m; toWatchers(record(room.moveEv(p)), 'move1'); }
      if (old.s !== st) { old.s = st; toWatchers(record(room.stateEv(p)), 'state'); }
    }
    const free = freeSeats();
    if (free !== watchFree) { watchFree = free; toWatchers(record({ t: 'watch', free }), 'watch'); }
  }
  function startWatching(c) {
    clearTimeout(c.helloTimer);
    if (!watchers.size) { // 第一个观礼的人：名单直接算好放进快照，不另外发 join
      watchList.clear();
      for (const id of watchPick()) watchList.set(id, watchSig(room.people.get(id)));
      watchFree = freeSeats();
    }
    c.watch = true; watchers.add(c);
    const v = attach(c, c.wkey || c.wtok, Date.now()); // 回到观礼的（排队入寺时空位没了）、断线回来的：照原来的位置
    const snap = room.snapshot(null, new Set(watchList.keys()));
    for (const p of snap.people) { p.l = 1; delete p.act; } // 观礼看到的都在名单外：和 join 一样不带进行中的动作（#137）
    snapCount(snap.count);
    send(c, { ...snap, ...visits.stats(), watch: true, free: watchFree, ...wqMsg(v), t: 'snapshot', cfg: toBrowser, rc: M0.interest.counts, crowd: crowdFull(M0) }); // pos：候补第几位；hold：轮到了，座位还留几毫秒
  }
  function stopWatching(c) { if (!c.watch) return; c.watch = false; watchers.delete(c); if (!watchers.size) watchList.clear(); }
  let watchTimer = setInterval(watchTick, WATCH_MS);
  // 远处人群概况（#116 第 3 项，ARCHITECTURE 6.1）：殿、讲堂以外在场的真人按 crowd.cell 米的格子数（几个人、几个在礼拜或鞠躬），
  // 每 crowd.ms 把有变化的格子发给所有人（一笔记录大家共用，观礼的人也收到）。浏览器减掉自己一个一个画出来的人，剩下的画成简化的人群。
  // 人数是真的，位置是格子里的大概位置。快照里带一份完整的（crowdPrev：上一次发出去的，之后的变化都是相对它）
  // 每张图各算各的（#414 审计第 1 点：别的图的人不能画成这张图的远处人群，诚实原则 1）：m.crowdPrev 只有这张图的人，只发给这张图的人（观礼的人收默认地图的）
  let crowdS = cfg['crowd.cell'], crowdTimer = 0;
  const crowdOn = () => cfg['crowd.ms'] > 0;
  const crowdFull = (m) => (crowdOn() ? { s: crowdS, c: [...m.crowdPrev.values()] } : null);
  // 普通观礼的共享快照（#200 第 4 部分第 1 步，#116 维护者决定 B：本机直出、不用 CDN）：每 watch.httpMs 只做一份，大家拿同一份。
  // 和 WebSocket 观礼看到的一样（山门附近最近 watch.n 个真实的人，只有位置、目的地、状态，带 l:1）加上全寺人数、空位、排着的观礼人数、区域人数、远处人群；
  // 没有任何个人的东西（没有 token、没有自己是谁、没有候补位置），所以可以快取：编一次 JSON、压一次 gzip，Nginx 再用 proxy_cache 一秒（#200 第 4 步），进 Node 的每秒约一个。
  // 最近 30 秒有人来拿才做，没人看不花 CPU。t 是生成的服务器时间：浏览器照它判断画面多旧，太旧如实说"更新暂停"。
  let shared = null, sharedSeq = 0, sharedWant = 0, sharedTimer = 0;
  function buildShared() { const t0 = performance.now(); buildShared0(); metrics.time('shared', performance.now() - t0); } // 普通观礼的共享画面（#282 第二步计时）
  function buildShared0() {
    const t = room.now(), at = Date.now(), S0 = room.map0; // 共享画面也是默认地图的山门（V1，#414）
    const people = watchPick().map((id) => ({ ...room.pub(room.people.get(id), false), l: 1 }));
    const body = { v: PROTOCOL, t, seq: ++sharedSeq, every: cfg['watch.httpMs'], count: room.publicCount(), mc: room.publicMapCounts(), seats: room.seats, free: freeSeats(), wait: wl.size, ...visits.stats(),
      rc: M0.interest.counts, crowd: crowdFull(M0), ...S0.pub(t), map: S0.id, cfg: toBrowser, // map：看的是哪一张图（#414）
      live: Math.max(0, cfg['watch.max'] - watchers.size), ...(LOADTEST ? { loadtest: true } : {}), people }; // live：实时观礼还有几个空位（有空位时浏览器给"改看实时"按钮，访客自己按）；loadtest：普通观礼的压测程序（scripts/watchload.js）照这个确认打的是压测模式的服务器
    const json = Buffer.from(JSON.stringify(body)), gz = zlib.gzipSync(json);
    shared = { json, gz, etag: `"w${sharedSeq}-${t}"`, at };
  }
  const startShared = () => { clearInterval(sharedTimer); sharedTimer = setInterval(() => { if (Date.now() - sharedWant < 30_000) buildShared(); }, cfg['watch.httpMs']); };
  startShared();
  function sendShared(req, res) {
    sharedWant = Date.now();
    if (!shared || Date.now() - shared.at >= cfg['watch.httpMs']) buildShared(); // 第一个来拿的（或计时器还没轮到）：马上做一份
    const h = { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=1', ETag: shared.etag, Vary: 'Accept-Encoding', ...SECURITY };
    if (req.headers['if-none-match'] === shared.etag) { res.writeHead(304, h); return res.end(); }
    const gzip = /\bgzip\b/.test(req.headers['accept-encoding'] || ''), buf = gzip ? shared.gz : shared.json;
    res.writeHead(200, { ...h, ...(gzip ? { 'Content-Encoding': 'gzip' } : {}), 'Content-Length': buf.length });
    res.end(req.method === 'HEAD' ? undefined : buf);
  }
  function crowdTick() { const t0 = performance.now(); crowdTick0(); metrics.time('crowd', performance.now() - t0); } // 远处人群（#282 第二步计时）
  // 殿、讲堂里的人不收远处人群（#323，#72 P4）：画面在区域里本来就不画它（public/scene3d/crowd.js），regions 场景里它占下行的两三成。
  // 走进区域时发一笔清空，走出来时发一笔完整的（full），在外面照旧收变化。名单每批重算后（INTEREST_MS / 5）就看一次，出殿不用等 crowd.ms
  const crowdClear = () => record({ t: 'crowd', s: crowdS, full: true, c: [] });
  function crowdSubs() {
    if (!crowdOn()) return;
    let clear = null; const full = new Map(); // 完整的一份每张图编一次
    for (const c of conns.values()) {
      const m = mapOfP(c.person), inside = m.interest.regionOf(c.person.id) !== null;
      if (inside === !!c.crowdOff) continue;
      c.crowdOff = inside;
      if (inside) { clear ||= crowdClear(); outbox.push(c, clear); metrics.kind('crowd', clear.length); }
      else { let f = full.get(m); if (!f) full.set(m, (f = record({ t: 'crowd', s: crowdS, full: true, c: [...m.crowdPrev.values()] }))); outbox.push(c, f); metrics.kind('crowd', f.length); }
    }
  }
  function crowdTick0() {
    if (crowdS !== cfg['crowd.cell']) { crowdS = cfg['crowd.cell']; for (const m of maps.values()) m.crowdPrev = new Map(); toAll(crowdClear(), 'crowd'); } // 格子大小改了：大家先清空
    const t = room.now(), on = new Map([...maps.values()].map((m) => [m, []]));
    for (const p of room.people.values()) on.get(mapOfP(p)).push(p); // 照地图分开，每张图只喂自己的人
    const recs = new Map();
    for (const [m, list] of on) {
      const next = crowdCells(list, t, crowdS, room.maps[m.id].world), c = crowdDiff(m.crowdPrev, next);
      m.crowdPrev = next;
      if (c.length) recs.set(m, record({ t: 'crowd', s: crowdS, c }));
    }
    if (!recs.size) return;
    for (const [m, rec] of recs) { let n = 0;
      for (const k of conns.values()) if (!k.crowdOff && inMap(k.person, m)) { outbox.push(k, rec); n++; } // 在区域里的人不收（#323）
      if (m === M0) for (const k of watchers) { outbox.push(k, rec); n++; } // 观礼的人在默认地图的山门外：照收
      if (n) metrics.kind('crowd', rec.length, n);
    }
  }
  function startCrowd() {
    clearInterval(crowdTimer); crowdTimer = 0;
    if (crowdOn()) { crowdTimer = setInterval(crowdTick, cfg['crowd.ms']); return; }
    if ([...maps.values()].some((m) => m.crowdPrev.size)) { for (const m of maps.values()) m.crowdPrev = new Map(); toAll(record({ t: 'crowd', s: crowdS, full: true, c: [] }), 'crowd'); } // 关掉：大家马上拿掉
  }
  startCrowd();
  // 名单外两层的静坐 / 暂离（#321，#72 P2）：近处、观礼的人马上发；远处两层先记着每人最新的一笔，下一次发送（flush.ms）时扫一遍观看者一起发。
  // 原来每个事件扫一遍所有观看者（1,000 人同一秒坐下 182 ms、5,000 人 4 秒的卡顿）。离开马上拿掉、不发
  const outerState = new Map(); // id -> { rec, kind }
  function sendOuterState() {
    if (!outerState.size) return;
    const ids = new Set(outerState.keys());
    for (const m of maps.values()) for (const l of [1, 2]) for (const [id, vs] of m.interest.audienceOfMany(l, ids)) { const { rec, kind } = outerState.get(id); for (const v of vs) if (v !== id) sendTo(v, rec, kind); } // 别的图的人在这张图没有观看者（空的）
    outerState.clear();
  }
  const broadcast = (events) => {
    forget(events);
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const rec = record(ev), kind = kindOf(ev);
      if (isGlobal(ev)) { if (ev.t === 'ev') toMap(evMap(ev), rec, kind); else toAll(rec, kind); continue; } // 大家看得到的东西：发给同一张图的人（#414）
      if (ev.a === 'join') continue; // 新来的人谁看得到，由 refresh() 决定
      if (ev.a === 'leave') { // 连在一起的离开（宽限期同一个 tick 到期）一次拿掉，名单外两层只扫一遍（#321）；结果和一个一个做一样。同一张图的连在一起（#414）
        const m = evMap(ev);
        let j = i; while (j + 1 < events.length && events[j + 1].a === 'leave' && !isGlobal(events[j + 1]) && evMap(events[j + 1]) === m) j++;
        const run = events.slice(i, j + 1), had = m.interest.forgetMany(run.map((e) => e.id));
        for (const e of run) {
          const r = e === ev ? rec : record(e);
          outerMoved[1].delete(e.id); outerMoved[2].delete(e.id); outerState.delete(e.id);
          for (const v of had.get(e.id)) sendTo(v, r, kind);
          if (watchList.delete(e.id)) toWatchers(r, kind); // 观礼的人也马上拿掉
        }
        i = j; continue;
      }
      const who = ev.id || ev.by, interest = mapOfId(who).interest; // 他所在那张图的兴趣范围（#414）
      const to = new Set(interest.audience(who)); to.add(who);
      if (ev.a === 'state') { outerState.set(who, { rec, kind }); const p = room.people.get(who); const w = p && watchList.get(who); if (w) { w.s = stateSig(p); toWatchers(rec, kind); } } // 静坐、暂离：观礼的人马上知道，名单外两层在这个发送周期一起发（#137、#116、#321）
      if (ev.a === 'move' && outerTimers.length) { outerMoved[1].add(who); outerMoved[2].add(who); }                             // 名单外两层：照各自的时间表发最新的目的地
      if (ev.a === 'bow' && ev.to && room.people.has(ev.to)) { // 被鞠躬的人一定要看得到是谁；对象是寺里的僧人（monk0…）就没有这一步，只发给看得到鞠躬的人的访客
        const was = interest.layerOf(ev.to, ev.by);
        if (interest.force(ev.to, ev.by, Date.now() + BOW_PIN_MS)) { const p = room.people.get(ev.by); if (p) sendTo(ev.to, joinRec(p), 'join'); }
        else if (was > 0 && interest.layerOf(ev.to, ev.by) === 0) sendTier(ev.to, ev.by, 0); // 原来在远处：搬到近处
        to.add(ev.to);
      }
      for (const v of to) sendTo(v, rec, kind);
    }
    sendCount();
  };
  const send = (c, obj) => { const rec = record(obj); outbox.push(c, rec); metrics.kind(kindOf(obj), rec.length); };
  const CLOSE = { full: 1013, busy: 1013, watchfull: 1013, restart: 1012, replaced: 1000, version: 1000 };
  function bye(c, reason) {
    metrics.count('bye.' + reason); // 运营统计（#282）：原因是固定的几种（满了、太多、版本……），所有拒绝的路径都经过这里（#284 Codex）
    outbox.flush(c); // 先把排着的发完，bye 最后
    safeSend(c.ws, JSON.stringify({ t: 'bye', reason }), metrics); // bye 用文字：版本不对的旧页面也看得懂（shared/wire.js）
    c.closing = true;
    if (reason === 'flood' && c.person && conns.get(c.person.id) === c) { // 违规：立刻让出座位
      conns.delete(c.person.id); metrics.count('leave.flood');
      visits.left(c.person.token);
      broadcast(room.remove(c.person.id).events);
      c.person = null;
    }
    try { c.ws.close(CLOSE[reason] || 1008, reason); } catch { c.ws.terminate(); }
  }

  function onConnection(ws, req) {
    const remote = req.socket.remoteAddress;
    const xf = req.headers['x-forwarded-for'];
    const ip = ipKey(trusted(remote, LOADTEST) && xf ? String(xf).split(',')[0].trim() : remote);
    const c = { ws, ip, ua: req.headers['user-agent'], person: null, alive: true, bucket: { tokens: MSG_BURST, at: Date.now() }, counted: false };
    all.add(c);
    ws.on('error', () => {});
    ws.on('pong', () => { c.alive = true; });
    ws.on('close', () => {
      all.delete(c); outbox.drop(c);
      clearTimeout(c.helloTimer);
      const now = Date.now();
      stopWatching(c); detach(c, now, true); // 断线不取消候补：只当不在，宽限期内用同一个 token 回来接着排（3.2）
      if (c.queued) { const i = queue.indexOf(c); if (i >= 0) queue.splice(i, 1); unqueue(c); } // 后面的人往前挪，下一次报位置时告诉他们
      if (c.fromWatch && c.wkey) wl.back(c.wkey, now, true); // 轮到的人在山门排队时断线：座位再替他留 holdMs，人算不在
      if (c.counted) { const n = (ipCount.get(ip) || 1) - 1; if (n > 0) ipCount.set(ip, n); else ipCount.delete(ip); }
      if (c.person && conns.get(c.person.id) === c) {
        conns.delete(c.person.id);
        mapOfP(c.person).interest.stopViewing(c.person.id); // 不再观看；人还在寺里（暂离），别人照样看得到
        metrics.count('leave.disconnect');
        visits.left(c.person.token);
        broadcast(room.disconnect(c.person.id).events);
        save();
      }
    });

    if (ORIGINS.length && !ORIGINS.includes(req.headers.origin)) return bye(c, 'origin');
    if ((ipCount.get(ip) || 0) >= MAX_PER_IP) return bye(c, 'busy');
    ipCount.set(ip, (ipCount.get(ip) || 0) + 1); c.counted = true;
    c.helloTimer = setTimeout(() => { if (!c.person) bye(c, 'hello'); }, 10_000);

    ws.on('message', (data, isBinary) => {
      if (c.closing) return;
      metrics.in();
      if (!takeToken(c.bucket, Date.now())) return bye(c, 'flood');
      if (isBinary) return;
      let m; try { m = JSON.parse(data); } catch { return; }
      if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
      const t0 = performance.now();
      try { handle(c, m); } catch (e) { console.error('[handle]', e); }
      outbox.flush(c); // 回给这个人的（拒绝、确认、快照）立刻发，不等下一轮
      metrics.time(m.t === 'hello' ? 'hello' : 'handle', performance.now() - t0); // 含转发给附近的人
    });
  }

  // 放进他所在那张图的兴趣范围、送快照（入寺、传送都走这里，#414）：名单直接放进快照，附近的人在下一次定时重算看到他
  function enterMap(c) {
    const p = c.person, me = p.id, m = mapOfP(p), I = m.interest;
    freshen(m); wakeAoi(m);
    I.place(me, room.where(me, room.now()), p.online && !p.tg); I.update([me], Date.now()); // 只放他一个进索引，不重建全部（千人同时重连时是 O(N²)，#72 第十二次）
    const seen = I.everyone(me), snap = room.snapshot(me, seen); // snap.map：这是哪一张图
    for (const q of snap.people) { const l = seen.get(q.id); if (l) { q.l = l; delete q.act; } } // 名单外两层的人带层、不带进行中的动作（#137：和 join 一样）
    snapCount(snap.count);
    c.crowdOff = I.regionOf(me) !== null; // #323：在殿、讲堂里入寺的（回来的人）不带人群
    send(c, { ...snap, ...visits.stats(), cfg: toBrowser, rc: I.counts, crowd: c.crowdOff ? null : crowdFull(m) }); // crowd：这张图的远处人群（#116）；rc：这张图每个区域里有几个人（#75）；cfg：后台改过的、画面也要用的设定（#20）
  }
  // 传送（#414，go{map}）：Room 照规则检查、让他离开旧图（起身、水和砖放回、动作结束），再放到新图的到达点。
  // 拿得到山门的入寺令牌才走（和入寺同一个桶，#414 审计：几百人同时传送不是没有限流的重连风暴），拿不到回 no{a:'go', reason:'busy', wait}。
  // 旧图：先不再观看、再从所有名单拿掉（forget 回传原来看得到他的人，照旧图算，不经过 evMap，#414 审计第 5 点），从索引拿掉，
  // 给那些人发 leave（"离开你的视野"）；名单外两层、观礼的名单里的他也马上拿掉。全寺人数不变，不发 count。
  // 新图：放进索引、送他一份新的快照（带 map）；那张图的人在下一次定时重算看到他
  function travel(c, to) {
    const id = c.person.id;
    // 山门外有人在排队，传送就让他们先进（#429 审计第 3 点）：不拿令牌，照排队的人数估要等多久
    const r = room.go(id, to, () => (queue.length ? Math.max(100, Math.ceil((queue.length * 1000) / JOIN_RATE)) : gateToken(Date.now()) || Math.max(100, Math.ceil(((1 - gate.tokens) * 1000) / JOIN_RATE))));
    metrics.count(countKey('go', r.reply));
    for (const x of r.reply) send(c, x);
    if (!r.from) return;
    changeMap(c, r.from);
    sendCount(); // 各图人数变了（全寺人数不变）
    save();
  }
  // Room 已经把他换到新图：从旧图拿掉、送新图的快照（传送和 hello 带 go 的回来的人共用，#745）
  function changeMap(c, was) {
    const id = c.person.id, from = maps.get(was), I = from.interest;
    I.stopViewing(id);
    const had = I.forget(id); I.unplace(id);
    const lv = record({ t: 'ev', a: 'leave', id });
    for (const v of had) sendTo(v, lv, 'leave');
    outerMoved[1].delete(id); outerMoved[2].delete(id); outerState.delete(id);
    if (watchList.delete(id)) toWatchers(lv, 'leave');
    enterMap(c);
    sendRegionCounts(from); sendRegionCounts(mapOfP(c.person));
  }
  // 这个 IP 已经占满了人（含暂离），又不是回来的人：busy。排队时查一次，轮到他时再查一次（排队期间可能有人先进来了）
  const ipFull = (ip, token) => !room.byToken.has(token) && (ipPeople.get(ip)?.size || 0) >= MAX_PER_IP;
  // 放一个人入寺（排队轮到了，或者门口没人排、马上就能进）
  function admit(c, token) {
    if (ipFull(c.ip, token)) return bye(c, 'busy');
    // 新来的访客进山门时已经照 wl.open() 算过名额（I2）；这里只守住轮到的人替他留的座位（回来的人原本就有座位）
    if (!c.fromWatch && !room.byToken.has(token) && freeSeats() <= wl.offered) return bye(c, 'full');
    // 标识（#579）：只有这次新建人物才兑换 hello 带的票；回来的人、票无效、过期、用过的一律照普通访客，不回错误
    const tag = room.byToken.has(token) ? 0 : badges.peek(c.badge);
    const r = room.join(token, tag, c.go); // go（#745）：直接落在那张图的到达点；不认得的名字照常进寺
    // 观礼的人按了"入寺"、排队时最后的空位没了（例如座位改小）：回到观礼、候补原来的位置，如实说满了，不断线（#156；docs/PROTOCOL.md 观礼：还是满的留在观礼）
    if (r.error === 'full' && c.fromWatch) { wl.back(c.wkey, Date.now(), false); c.fromWatch = false; save(); startWatching(c); metrics.count('no.hello.full'); return send(c, { t: 'no', a: 'hello', reason: 'full' }); }
    if (r.error) return bye(c, r.error); // 计数在 bye 里（bye.full、bye.hello）
    if (!r.person.tg) visits.enter(token, { cc: geo.country(c.ip), ...parseUa(c.ua) }); // 来访（#645）：只数普通访客
    if (tag && !r.resumed) { badges.take(c.badge); metrics.count(tag === 1 ? 'badge.test' : 'badge.maint'); }
    c.badge = null;
    // 提交点（#315 7289532623 第 2 节）：room.join 成功的这一刻、同一段同步的程序里消掉票（票消掉 ⇔ 人在 Room 里，I4），
    // 马上绑连线，之后才做会出错的事（名单、快照、存档）。快照有没有送到和这件事无关：之后他是"回来的人"
    const k = c.wkey;
    let had = wl.take(token); unticket(token);
    if (k && k !== token) { had = wl.take(k) || had; unticket(k); }
    c.fromWatch = false; c.wkey = null;
    const old = conns.get(r.person.id);
    c.person = r.person; c.slot = (nextSlot++) % NEAR_SLICES; // 名单在第几批重算
    conns.set(r.person.id, c);
    if (had) { wlStats.taken++; metrics.count('wl.take'); } // 轮到的人进来了（opstats：请了几个、进来几个）
    if (k) watchTurns(0);
    metrics.count(r.resumed ? 'join.resumed' : 'join.new');
    if (!personIp.has(r.person.id)) { const mine = ipPeople.get(c.ip) || new Set(); personIp.set(r.person.id, c.ip); mine.add(r.person.id); ipPeople.set(c.ip, mine); }
    if (old && old !== c) bye(old, 'replaced'); // 同一个人开了新连接（例如手机换网），踢掉旧的
    if (r.from) changeMap(c, r.from); else enterMap(c);
    broadcast(r.events);
    // 附近的人在下一次定时重算（INTEREST_MS 以内）收到他的 join。不在这里重算所有人的名单：
    // 千人同时进来时，每进一个人就重算一千份名单（#72，开发机 1,000 人入寺用了 199 秒、46 人超时）
    save();
  }
  // 山门（#116）：每 100 ms 照令牌放排在最前面的人进来；排队的人每秒最多收到一次新位置，位置没变也每 5 秒说一次
  // （浏览器 15 秒没收到快照会重连，收到 queue 就重新计时，conn.js）
  let posAt = 0;
  let gateTickAt = Date.now();
  const gateTimer = setInterval(() => {
    watchTurns(Date.now()); // 候补：轮到谁、位置、没续的拿掉（#116、#200、#326）
    const now = Date.now(), gap = now - gateTickAt; gateTickAt = now;
    if (!queue.length) return;
    metrics.count('gateQueuedMs', gap); metrics.count('gateTicks'); // 山门外有人排队的时间（#270 gateStatus）
    while (queue.length && gateToken(now)) {
      const c = queue.shift(); unqueue(c);
      if (c.closing) continue;
      metrics.count('gateAdmit');
      const t0 = performance.now();
      try { admit(c, c.token); } catch (e) { console.error('[admit]', e); }
      outbox.flush(c);
      metrics.time('hello', performance.now() - t0);
    }
    if (now - posAt < 1000) return;
    posAt = now;
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i], pos = i + 1;
      if (pos === c.qpos && now - c.qAt < 5000) continue;
      c.qpos = pos; c.qAt = now;
      send(c, { t: 'queue', pos }); // 跟着下一次 flushAll 发出
    }
  }, 100);

  function handle(c, m) {
    if (m.t === 'ping') return send(c, { t: 'pong' });
    if (m.t === 'hello') {
      if (c.person || c.queued) return;
      if (m.v !== PROTOCOL) return bye(c, 'version');
      if (m.watch === true) { // 观礼（#116）：不占座位、不进 Room
        if (c.watch) return;
        if (watchers.size >= cfg['watch.max']) return bye(c, 'watchfull'); // 实时观礼满了：浏览器改看共享画面（/watch.json，#200 第 4 部分），不重连
        c.wtok = validToken(m.token) ? m.token : 'c:' + ++anonSeq; // 票照 token 认；没有正常 token 的只在这条连线上
        const lk = leaseKey(m.lease);
        if (lk && wl.byToken.has(lk)) { leaseUp.delete(lk); if (!(validToken(m.token) && !room.byToken.has(m.token) && rekey(lk, m.token))) c.wkey = lk; } // 看共享画面的人改看实时：照原来的候补位置
        return startWatching(c);
      }
      const now = Date.now(), tk = validToken(m.token) ? m.token : null;
      if (!c.watch) { // 看共享画面的人轮到了，带租约入寺：照原来的位置、替他留的座位（没轮到的不算，照新来的访客）
        const lk = leaseKey(m.lease), le = lk ? wl.byToken.get(lk) : null;
        if (le?.until && (le.door || le.until > now)) {
          const e = tk ? rekey(lk, tk) : le;
          if (e && wl.enter(e.token, now, e.seq)) { c.fromWatch = true; c.wkey = e.token; }
        } else if (tk && wl.enter(tk, now)) { c.fromWatch = true; c.wkey = tk; } // 票照 token 认：同一个 token 轮到了，从哪条连线按入寺都算
      }
      if (c.watch) { // 观礼的人要入寺：还是满的就如实说（留在观礼），有空位才照一般的路走（可能排队）
        if (c.wkey && wl.enter(c.wkey, now, c.wseq)) { detach(c, now, false); stopWatching(c); c.fromWatch = true; } // 排队时暂停观礼（位置和替他留的座位照旧）；轮到时满了就回到观礼（admit）
        else if (!room.byToken.has(m.token) && wl.open(freeSeats(), qNew) <= 0) { metrics.count('no.hello.full'); return send(c, { t: 'no', a: 'hello', reason: 'full' }); } // 还没轮到、也没有空着的位置：照样观礼
        else if (!room.byToken.has(m.token)) { detach(c, now, true); stopWatching(c); } // 有空位又没人在等（wq{go}）：照新来的访客
        else { detach(c, now, true); stopWatching(c); } // 回来的人（座位还在）
      }
      if (ipFull(c.ip, m.token)) return bye(c, 'busy');
      c.badge = typeof m.badge === 'string' && m.badge.length <= 64 ? m.badge : null; // 测试 / 维护标识的票（#579）：入寺时（admit）才看，不记日志
      c.go = m.go; // 直接去哪一处（#745）：入寺时（room.join）才查表
      clearTimeout(c.helloTimer); // 送了 hello 就不算"不说话的连接"：排队多久都不会因为 hello 超时被断开
      const fresh = !c.fromWatch && !room.byToken.has(m.token);
      // 空位都已经是排在前面的新访客、轮到的人、现在在等的候补的了（I2、wl.open）：现在就如实说满了，不用排到前面才知道（第二十八次：座位满时 3,000 人
      // 排了最多 30 秒才收到 bye:full）。回来的人（有座位）、轮到的人照样排
      if (fresh && wl.open(freeSeats(), qNew) <= 0) return bye(c, 'full');
      if (!queue.length && gateToken(Date.now())) return admit(c, m.token);
      c.queued = true; c.token = m.token; queue.push(c); // 山门外人多：排在最后，按顺序进来（#116）
      if (fresh) { c.qNew = true; qNew++; } else c.held = room.hold(m.token); // 回来的人：排队期间座位不过期（#327，#144 D3：排超过 60 秒就变成新的人）
      c.qpos = queue.length; c.qAt = Date.now();
      return send(c, { t: 'queue', pos: c.qpos });
    }
    if (c.watch && m.t === 'wait') return wait(c, Date.now()); // 观礼的人按「排队入寺」（方案 A 第三段）
    if (c.watch && m.t === 'unwait') return unwait(c, Date.now()); // 取消候补，照样观礼
    if (!c.person) return;
    const id = c.person.id;
    if (m.t === 'do') {
      const r = room.act(id, m.a, m);
      metrics.count(countKey(room.actions[m.a] || m.a === 'garden' || m.a === 'water' || m.a === 'sweep' || m.a === 'brick' ? m.a : 'other', r.reply));
      for (const x of r.reply) send(c, x);
      broadcast(r.events);
      if (r.events.length) save();
      return;
    }
    if (m.t === 'move') { // 只同步目的地；能不能走由 room.move 判断
      const r = room.move(id, m.x, m.z, m.interruptWorship === true, m.visit, m.fly === true && m); // 礼拜中要带 interruptWorship 才中断（#246）；fly：飞（#713），要到的高度 h、降落 land 在同一条里（#788）
      metrics.count(countKey('move', r.reply));
      for (const x of r.reply) send(c, x);
      broadcast(r.events);
      if (r.events.length) save();
      return;
    }
    if (m.t === 'go') return travel(c, m.map); // 传送到别的地图（#414）
    if (m.t === 'state') { // 要坐下的回请求者 ok / no（#344：蒲团已经有人就 no:taken），一个请求最多一条
      const r = room.setState(id, m);
      if (r.events.length || r.reply.some((x) => x.t === 'no')) metrics.count(r.reply.some((x) => x.t === 'no') ? countKey('state', r.reply) : 'state');
      for (const x of r.reply) send(c, x);
      broadcast(r.events);
      if (r.events.length) save();
    }
  }

  const tick = setInterval(() => {
    const t0 = performance.now();
    const r = room.tick();
    if (r.events.length) { broadcast(r.events); save(); }
    visits.sweep((token) => room.byToken.has(token));
    restAoi();
    metrics.time('tick', performance.now() - t0);
  }, 1000);
  // 名单重算分批（#72）：每 INTEREST_MS / NEAR_SLICES 毫秒重算一批（入寺时分到的 c.slot），每个人还是每 INTEREST_MS 重算一次，
  // 一次卡住事件循环的时间只有原来的约 1 / NEAR_SLICES
  let sliceAt = 0, near = 0;
  const startNear = () => { near = setInterval(() => {
    const batch = new Map(); // 地图 -> 这一批在那张图上的观看者（#414：每张图各自重算）
    for (const [id, c] of conns) if (c.slot === sliceAt) { const k = mapOfP(c.person); let vs = batch.get(k); if (!vs) batch.set(k, (vs = [])); vs.push(id); }
    sliceAt = (sliceAt + 1) % NEAR_SLICES;
    for (const [k, vs] of batch) refresh(k, vs);
  }, Math.max(1, Math.round(cfg['near.everyMs'] / NEAR_SLICES))); };
  startNear();
  // flush：写出所有队列花的时间；queueMax：这一轮排最久的消息在服务器上等了多久（从排进队列到写出去，含写出本身）
  const flushTick = () => { const t0 = performance.now(); sendOuterState(); const wait = outbox.flushAll(); metrics.time('flush', performance.now() - t0); metrics.time('queueMax', wait); };
  let flush = setInterval(flushTick, cfg['flush.ms']); // 后台设定 flush.ms（马上生效，#72）
  const beat = setInterval(() => {
    for (const c of all) {
      if (!c.alive) { c.ws.terminate(); continue; }
      c.alive = false;
      try { c.ws.ping(); } catch { /* ignore */ }
    }
  }, parseInt(env.HEARTBEAT_MS || '15000', 10));

  let stopping = false;
  function stop() {
    if (stopping) return; stopping = true;
    clearInterval(tick); clearInterval(visitTimer); clearTimeout(countTimer); clearInterval(beat); clearInterval(near); clearInterval(flush); clearInterval(gateTimer); clearInterval(watchTimer); clearInterval(sharedTimer); clearInterval(crowdTimer); clearInterval(loadTimer); outerTimers.forEach(clearInterval); metrics.stop(); for (const m of maps.values()) m.aoi.stop();
    try { store.saveNow(persist()); } catch (e) { console.error('[store]', e.message); }
    try { visitStore.saveNow(visits.toJSON()); vstatStore.saveNow(vstats.toJSON()); } catch (e) { console.error('[store]', e.message); }
    for (const c of all) bye(c, 'restart');
    try { metrics.roll(); opstats?.stopSync(); } catch (e) { console.error('[opstats]', e.message); } // 不满一分钟的也写（partial），含刚才的 bye.restart
    // 给「重启」的通知和还没送完的回应最多 300 毫秒；连线都断干净了就不用等满
    const shut = (s) => new Promise((r) => (s?.listening ? s.close(r) : r()));
    let t; const most = new Promise((r) => { t = setTimeout(r, 300); });
    return Promise.race([Promise.all([shut(server), shut(admin)]), most]).then(() => clearTimeout(t));
  }

  // ---------- 后台：马上生效的设定、改动记录、负载历史（#139） ----------
  // 存好设定以后：改到的都是 live 的就马上换上（不重启）；有一项要重启就整份照旧重启（onSettingsSaved）。每次存都记一笔改动。
  const LOG_FILE = path.join(DATA_DIR, 'settings-log.jsonl');
  function changeLog(n = 200) {
    try { return fs.readFileSync(LOG_FILE, 'utf8').split('\n').filter(Boolean).slice(-n).map((l) => JSON.parse(l)); } catch { return []; }
  }
  function applySettings(file) {
    const next = resolveCfg(file), changes = [];
    for (const s of SETTINGS) if (next.cfg[s.key] !== cfg[s.key]) changes.push({ key: s.key, from: cfg[s.key], to: next.cfg[s.key], live: !!s.live });
    const restart = changes.some((c) => !c.live);
    if (changes.length) try { fs.appendFileSync(LOG_FILE, JSON.stringify({ t: Date.now(), changes, restart }) + '\n'); } catch (e) { console.error('[后台] 改动记录写不进去：' + e.message); }
    if (restart || !changes.length) { if (!restart) R = { ...next, cfg }; return { restart, changes }; }
    const t0 = performance.now();
    Object.assign(cfg, next.cfg); R = { ...next, cfg };
    MAX_PER_IP = cfg.maxPerIp;
    wss.options.closeTimeout = cfg.closeMs; // 新的连线照新的值（ws 建连线时从这里拿）
    if (!cfg['join.auto'] || (JA.rate != null && JA.rate >= cfg.joinRate)) JA.rate = null; // 关了自动调慢、或上限改得比调慢后的还低：照上限
    JOIN_RATE = JA.rate ?? cfg.joinRate; JOIN_BURST = burstOf(); gate.tokens = Math.min(gate.tokens, JOIN_BURST);
    const acts = actionsFrom(cfg); for (const [a, r] of Object.entries(acts)) Object.assign(room.actions[a], r);
    const nb = browserCfg(cfg);
    if (cfg['move.mode'] !== 0) { MV.click = false; MV.hot = MV.cool = 0; } // 不是自动：自动的状态从头算
    nb['move.click'] = moveClick() ? 1 : 0;
    if (Object.keys(nb).some((k) => nb[k] !== toBrowser[k])) { Object.assign(toBrowser, nb); toAll(record({ t: 'cfg', cfg: toBrowser }), 'cfg'); } // 画面也用的（冷却、鞠躬距离）：在寺里的人马上换上
    Object.assign(wl, wlLive()); // 候补：替他留多久、没续的最短期限（马上生效）
    if (changes.some((c) => c.key === 'watch.httpMs')) startShared();
    if (cfg['watch.n'] !== WATCH_N || cfg['watch.ms'] !== WATCH_MS) { WATCH_N = cfg['watch.n']; WATCH_MS = cfg['watch.ms']; clearInterval(watchTimer); watchTimer = setInterval(watchTick, WATCH_MS); watchTick(); }
    if (changes.some((c) => c.key.startsWith('crowd.'))) startCrowd();
    if (changes.some((c) => c.key === 'flush.ms')) { clearInterval(flush); flushTick(); flush = setInterval(flushTick, cfg['flush.ms']); } // 先把排着的写出去，再照新的间隔
    if (changes.some((c) => c.key.startsWith('near.'))) applyNear();
    opstats.configure(cfg['opstats.ms']);
    log(`[后台] 马上生效（${(performance.now() - t0).toFixed(1)} 毫秒）：${changes.map((c) => `${c.key} ${c.from} → ${c.to}`).join('、')}`);
    return { restart: false, changes };
  }
  // 兴趣范围换参数：先记下每人看得到谁（三层），停掉 worker，在主线程照新参数全部重算一次，比对之后如实发 join / leave / tier
  // （关掉的层的人马上拿掉，不留假人）；再开新的 worker（照新参数），把现在的位置和名单整份送给它
  // 每张图各自做一次（#414）
  function applyNear() {
    clearInterval(near); outerTimers.forEach(clearInterval);
    for (const m of maps.values()) {
      const viewers = [], before = new Map();
      for (const [v, c] of conns) if (inMap(c.person, m)) { viewers.push(v); before.set(v, m.interest.everyone(v)); }
      m.aoi.stop();
      Object.assign(m.opts, nearOptsOf(cfg, room.maps[m.id].world));
      m.interest.configure(m.opts);
      reindex(m); m.interest.update(viewers, Date.now());
      for (const v of viewers) {
        const b = before.get(v), a = m.interest.everyone(v);
        for (const [id, l] of a) { const was = b.get(id); if (was === undefined) { const p = room.people.get(id); if (p) sendTo(v, joinRec(p, l), l ? 'join' + l : 'join'); } else if (was !== l) sendTier(v, id, l); }
        for (const id of b.keys()) if (!a.has(id)) sendTo(v, record({ t: 'ev', a: 'leave', id }), 'leave');
      }
      if (!m.idle) { m.aoi.resume(); m.interest.resyncOps(); }
    }
    startNear(); startOuter();
  }
  // 负载历史：每个指标窗口（10 秒）记一笔，留最近 10 分钟，后台的小折线图用。整机 CPU 照 os.cpus() 的差算
  const loadHist = [], LOAD_KEEP = Math.max(6, Math.ceil(600_000 / metrics.windowMs));
  let lastCpus = os.cpus();
  function sysCpu() {
    const now = os.cpus(); let busy = 0, all = 0;
    now.forEach((c, i) => { const o = lastCpus[i]?.times || {}, t = c.times; const d = (k) => t[k] - (o[k] || 0); const tot = d('user') + d('nice') + d('sys') + d('idle') + d('irq'); all += tot; busy += tot - d('idle'); });
    lastCpus = now; return all > 0 ? +((100 * busy) / all).toFixed(1) : 0;
  }
  function loadNow() {
    const h = metrics.report(), n = room.presentCount();
    const recv = conns.size + watchers.size; // 收消息的人：入寺的 + 观礼的（排队的只收 queue，几乎没有流量）
    return { t: Date.now(), present: n, ...room.kindCounts(), connections: all.size, watchers: watchers.size, queue: queue.length, gate: gateStatus(h), cpu: h.cpuPct ?? 0, loopP99: h.loopMs?.p99 ?? 0, loopMax: h.loopMs?.max ?? 0,
      kbOut: +((h.bytesOutPerSec || 0) / 1024).toFixed(1), kbPerPerson: +((h.bytesOutPerSec || 0) / 1024 / Math.max(1, recv)).toFixed(2), msgsOut: h.msgsOutPerSec ?? 0,
      rssMB: h.memMB?.rss ?? 0, heapMB: h.memMB?.heap ?? 0, nearAvg: h.near?.avgMs ?? 0, nearMax: h.near?.maxMs ?? 0, nearWorkerP99: h.timings?.nearWorker?.p99 ?? null, nearWorkerMax: h.timings?.nearWorker?.max ?? null,
      slow: h.slowKicked ?? 0, slowTotal: h.slowKickedTotal ?? 0, aoi: aoiOn(), steal: h.host?.stealPct ?? null, moveClick: toBrowser['move.click'], moveSwitches: MV.switches };
  }
  // 自动的移动方式（#450）：每个窗口照事件循环 p99 算一次；连续 autoWin 个窗口忙 → 只能点地面走，连续 autoBackWin 个窗口闲 → 恢复（迟滞，不来回切）
  function moveTick(p99) {
    if (cfg['move.mode'] === 0) {
      if (!MV.click) { MV.hot = p99 >= cfg['move.autoP99'] ? MV.hot + 1 : 0; if (MV.hot >= cfg['move.autoWin']) { MV.click = true; MV.cool = 0; MV.switches++; } }
      else { MV.cool = p99 < cfg['move.autoBackP99'] ? MV.cool + 1 : 0; if (MV.cool >= cfg['move.autoBackWin']) { MV.click = false; MV.hot = 0; MV.switches++; } }
    }
    const v = moveClick() ? 1 : 0;
    if (toBrowser['move.click'] !== v) {
      toBrowser['move.click'] = v; toAll(record({ t: 'cfg', cfg: toBrowser }), 'cfg');
      console.log(`[移动方式] ${v ? '只能点地面走' : '可以键盘走'}（事件循环 p99 ${p99} ms，#450）`);
    }
  }
  const loadTimer = setInterval(() => { const x = loadNow(); x.sysCpu = sysCpu(); loadHist.push(x); if (loadHist.length > LOAD_KEEP) loadHist.shift(); moveTick(x.loopP99); joinTick(x.loopP99, x.gate.actual != null || queue.length > 0); }, metrics.windowMs);

  // 运营统计（#282 第一小步）：每个指标窗口取样一次此刻的人数，每 opstats.ms 写一行。压测模式的存档在临时文件夹，
  // 要留下压测的统计就设 OPSTATS_DIR。每行带：哪一份程序（SHA）、哪一组设定（revision）、哪一台（匿名 id、机型）、这次开机（epoch）
  const SHA = releaseSha(ROOT), HOST_INFO = { arch: os.arch(), cpus: os.cpus().length, memMB: Math.round(os.totalmem() / 1048576), node: process.version };
  const cfgRev = () => crypto.createHash('sha256').update(JSON.stringify(SETTINGS.map((x) => [x.key, cfg[x.key]]))).digest('hex').slice(0, 12);
  const OPSTATS_DIR = env.OPSTATS_DIR || path.join(DATA_DIR, 'opstats');
  opstats = createOpStats({
    dir: OPSTATS_DIR, ms: cfg['opstats.ms'], source: LOADTEST ? 'loadtest' : 'live',
    meta: () => ({ sha: SHA, cfgRev: cfgRev(), seats, machine: HOST_INFO }),
    sample: () => { const m = process.memoryUsage(); return { ...activity(room, room.now()), connections: all.size, watchers: watchers.size, queue: queue.length, leases: leaseUp.size, waitlist: wl.size, offered: wl.offered,
      regions: allRegions(), maps: Object.fromEntries(Object.entries(perMap()).map(([k, v]) => [k, v.present])), aoi: aoiOn(), memMB: { rss: +(m.rss / 1048576).toFixed(1), heap: +(m.heapUsed / 1048576).toFixed(1) } }; },
  });

  // 每日汇总（后台页按了按钮才算，#282 第四步）：在另一个线程读档、汇总，主线程只等结果；
  // 整个入口同时只开一个线程（不同天数也排同一列，#296 Codex），轮到了先看一分钟内有没有算过同样的天数；
  // 15 秒算不完就停掉那个线程、如实回错；失败的（含线程开不起来）不留，下一次重算
  const opsCache = new Map();
  let opsChain = Promise.resolve();
  const opsRun = (days) => new Promise((resolve) => {
    let w, timer;
    const done = (r) => { clearTimeout(timer); w?.terminate().catch(() => {}); resolve(r); };
    try { w = new Worker(new URL('./opstats-worker.js', import.meta.url), { workerData: { dir: OPSTATS_DIR, days }, resourceLimits: { maxOldGenerationSizeMb: 128 } }); }
    catch (e) { return done({ ok: false, error: '汇总的线程开不起来：' + e.message }); }
    timer = setTimeout(() => done({ ok: false, error: '汇总超过 15 秒，停掉了' }), 15_000);
    w.once('message', done); w.once('error', (e) => done({ ok: false, error: e.message }));
    w.once('exit', (code) => done({ ok: false, error: `汇总的线程结束了（${code}）` }));
  });
  const opsSummary = (days) => {
    const fresh = () => { const c = opsCache.get(days); return c && Date.now() - c.at < 60_000 ? c : null; };
    if (fresh()) return Promise.resolve(fresh());
    const p = opsChain.then(async () => {
      if (fresh()) return fresh(); // 排队的时候前一个人已经算好同样的天数
      const r = await opsRun(days), out = { ...r, at: Date.now() };
      if (r.ok) opsCache.set(days, out); else opsCache.delete(days);
      return out;
    }).catch((e) => ({ ok: false, error: e.message, at: Date.now() }));
    opsChain = p;
    return p;
  };

  // 后台设定页（#20）：只监听本机。ADMIN_PORT=off 关掉；压测模式不开。存好设定后：能马上生效的就生效，要重启的请服务重启（onSettingsSaved）。
  const ADMIN_PORT = env.ADMIN_PORT ?? '3001';
  const admin = LOADTEST || ADMIN_PORT === 'off' ? null : createAdmin({
    host: '127.0.0.1', port: parseInt(ADMIN_PORT, 10), store: settingsStore, log,
    // edge：Nginx 那一层的限制（安装脚本写进 /etc/jingshan.env，#200 方案 A）：后台的 maxPerIp 超过它时，后台页如实提示多的人会先被 Nginx 挡掉
    current: () => ({ values: cfg, source: R.source, saved: R.saved, base: R.base, problems: R.eff.problems, chants: lectureMedia.chants, edge: { wsPerIp: int(env.WS_PER_IP, 0) || null, wsRate: int(env.WS_REQ_RATE, 0) || null, wsBurst: int(env.WS_REQ_BURST, 0) || null } }),
    apply: applySettings,
    opstats: opsSummary,
    visits: () => ({ ...vstats.view(), longest: visits.longest(), geoDate: geo.date }),
    badges, publicOrigin: ORIGINS[0] || null, // 签发测试 / 维护标识（#579）：维护链接照对外的网址
    load: () => ({ now: { ...loadNow(), sysCpu: loadHist.at(-1)?.sysCpu ?? null, seats, windowSec: metrics.windowMs / 1000 }, history: loadHist, log: changeLog(), opstats: opstats.status(metrics.windowMs) }),
    onSaved: () => opts.onSettingsSaved?.(),
  });

  server.listen({ port: PORT, host: HOST, backlog: cfg['listen.backlog'] }, () => log(`静山寺 running on http://${HOST}:${server.address().port}  (protocol ${PROTOCOL})`));
  return { server, room, stop, admin, cfg, dataDir: DATA_DIR, interest, maps, applySettings, moveTick, joinTick, outerMoved, waitlist: wl, gate: () => ({ qNew, queue: queue.length }) }; // admin / cfg / dataDir / interest / maps（每张图的兴趣范围，#414）/ applySettings / outerMoved / waitlist / gate：测试用
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // 后台存好设定就照常关掉（访客收到 restart，会自动重连），由 systemd 重新启动、读新的设定
  const app = start({ onSettingsSaved: () => { console.log('[后台] 设定改了，重启服务'); quit(); } });
  const quit = () => app.stop().then(() => process.exit(0));
  process.on('SIGTERM', quit);
  process.on('SIGINT', quit);
}
