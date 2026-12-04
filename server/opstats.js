// 运营统计（#282 第一小步）：每个指标窗口（metrics.js，10 秒）记一次，每 opstats.ms（默认 1 分钟）写一行 JSONL，按天（UTC）一个文件。
// 重启后照样读得到（docs/OPSTATS.md 有字段说明）。复用 metrics.js 的窗口，不另外取样；写不进去只记下失败数，不影响服务。
//
// 隐私：只有人数和合计，没有 IP、token、名字、人物 id、位置、轨迹。
// 诚实：source 标 live / loadtest（压测模式一定是 loadtest）；人数是取样那一刻的（at），窗口里的事件、CPU 是整段的，两种分开放。
// 一分钟里的 p99 不平均：留每个窗口各自的 p99（loopP99s）和最大值。
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { posAt } from '../shared/room.js';

export const VERSION = 1;
export const KEEP_DAYS = 30;
export const MAX_BYTES = 64 * 1048576;
const QUEUE_MAX = 120; // 写得比产生得慢时最多留几行（两小时），再多就丢最旧的、记下丢了几行
const DAY_RE = /^opstats-(\d{4}-\d{2}-\d{2})\.jsonl$/;

const r1 = (x) => Math.round(x * 10) / 10;
export const dayOf = (t) => new Date(t).toISOString().slice(0, 10);

// 此刻的人物活动（纯函数）：在线的人按身体状态分成互斥的四类（暂离 > 静坐 > 走动 > 站着），动作另外数（做动作的人也在上面某一类里）。
// grace：断线了、还在宽限期里保留座位的人（不算在线）
export function activity(room, t) {
  // 在线的人照标识分类（#579）：visitors 普通访客、test 测试、maint 维护、npc（预留）；四个加起来是 online（直接数，不用减法）
  const o = { online: 0, visitors: 0, test: 0, maint: 0, npc: 0, grace: 0, away: 0, sitting: 0, moving: 0, standing: 0, acting: {} };
  for (const p of room.people.values()) {
    if (!p.online) { o.grace++; continue; }
    o.online++;
    if (p.tg === 1) o.test++; else if (p.tg === 2) o.maint++; else if (p.tg === 3) o.npc++; else o.visitors++;
    if (p.away) o.away++;
    else if (p.sitting) o.sitting++;
    else { const q = posAt(p, t); if (q.x !== p.dx || q.z !== p.dz) o.moving++; else o.standing++; }
    const k = p.act;
    if (k && room.actions[k.a] && t - k.t0 < room.actions[k.a].dur) o.acting[k.a] = (o.acting[k.a] || 0) + 1;
  }
  return o;
}

// 一分钟的合计（纯函数）：wins 是这一分钟里的窗口 [{ w: metrics 的窗口, start, end, at: 那一刻的取样 }]
export function aggregate(wins) {
  const sec = wins.reduce((s, x) => s + x.w.windowSec, 0) || 0.001;
  const sum = (f) => wins.reduce((s, x) => s + (f(x.w) || 0), 0);
  const wmean = (f) => r1(wins.reduce((s, x) => s + (f(x.w) || 0) * x.w.windowSec, 0) / sec);
  const max = (f) => wins.reduce((m, x) => Math.max(m, f(x.w) ?? -Infinity), -Infinity);
  const host = wins.filter((x) => x.w.host);
  const timings = {}, kinds = {}, counts = {};
  for (const { w } of wins) {
    for (const [k, s] of Object.entries(w.timings || {})) {
      const a = timings[k] || (timings[k] = { n: 0, totalMs: 0, max: 0, p99Max: 0 });
      a.n += s.n; a.totalMs = r1(a.totalMs + s.totalMs); a.max = Math.max(a.max, s.max); a.p99Max = Math.max(a.p99Max, s.p99);
    }
    for (const [k, s] of Object.entries(w.kinds || {})) {
      const a = kinds[k] || (kinds[k] = { n: 0, bytes: 0 });
      a.n += Math.round(s.perSec * w.windowSec); a.bytes += Math.round(s.bytesPerSec * w.windowSec);
    }
    for (const [k, n] of Object.entries(w.counts || {})) counts[k] = (counts[k] || 0) + n;
  }
  // 取样那一刻的人数：每个窗口结束时一次，记平均、最少、最多、最后一次
  const ats = wins.map((x) => x.at).filter(Boolean), at = {};
  for (const k of ['online', 'visitors', 'test', 'maint', 'npc', 'grace', 'away', 'sitting', 'moving', 'standing', 'connections', 'watchers', 'queue', 'leases', 'waitlist', 'offered']) {
    const v = ats.map((a) => a[k]).filter((x) => typeof x === 'number');
    if (v.length) at[k] = { mean: r1(v.reduce((s, x) => s + x, 0) / v.length), min: Math.min(...v), max: Math.max(...v) };
  }
  const acting = {};
  for (const a of ats) for (const [k, n] of Object.entries(a.acting || {})) acting[k] = (acting[k] || 0) + n;
  for (const k of Object.keys(acting)) acting[k] = r1(acting[k] / ats.length);
  const lastAt = ats.at(-1);
  return {
    windows: wins.length, sec: r1(sec),
    cpuPct: wmean((w) => w.cpuPct), cpuPctMax: max((w) => w.cpuPct),
    host: host.length ? { busyPct: r1(host.reduce((s, x) => s + x.w.host.busyPct, 0) / host.length), stealPct: r1(host.reduce((s, x) => s + x.w.host.stealPct, 0) / host.length), stealPctMax: Math.max(...host.map((x) => x.w.host.stealPct)) } : null,
    loopP99s: wins.map((x) => x.w.loopMs?.p99 ?? null), loopMax: max((w) => w.loopMs?.max),
    msgsIn: Math.round(sum((w) => w.msgsInPerSec * w.windowSec)), msgsOut: Math.round(sum((w) => w.msgsOutPerSec * w.windowSec)),
    frames: Math.round(sum((w) => w.framesOutPerSec * w.windowSec)), bytesOut: Math.round(sum((w) => w.bytesOutPerSec * w.windowSec)),
    slowKicked: sum((w) => w.slowKicked),
    near: { skippedPctMean: wmean((w) => w.near?.skippedPct) },
    timings, kinds, counts,
    // awaySec：在寺、在线的人页面在背景（暂离）的人·秒，照每个窗口结束那一刻的人数 × 窗口长度估计（#326，匿名合计）
    at: { samples: ats.length, ...at, awaySec: Math.round(wins.reduce((s, x) => s + (x.at?.away || 0) * x.w.windowSec, 0)), acting, regions: lastAt?.regions || null, maps: lastAt?.maps || null, aoi: lastAt?.aoi ?? null },
    memMB: lastAt?.memMB || null, rssMaxMB: Math.max(0, ...ats.map((a) => a.memMB?.rss || 0)),
  };
}

// 照日期挑要删的档案（纯函数）：超过 keepDays 天的；合起来超过 maxBytes 就从最旧的删（今天的不删）
export function prune(files, today, { keepDays = KEEP_DAYS, maxBytes = MAX_BYTES } = {}) {
  const cut = dayOf(Date.parse(today + 'T00:00:00Z') - (keepDays - 1) * 86_400_000);
  const list = files.map((f) => ({ ...f, day: DAY_RE.exec(f.name)?.[1] })).filter((f) => f.day).sort((a, b) => (a.day < b.day ? -1 : 1));
  const del = new Set(list.filter((f) => f.day < cut).map((f) => f.name));
  let total = list.filter((f) => !del.has(f.name)).reduce((s, f) => s + f.size, 0);
  for (const f of list) { if (total <= maxBytes) break; if (del.has(f.name) || f.day === today) continue; del.add(f.name); total -= f.size; }
  return { del: [...del], total };
}

// 这一份程序是哪个提交：部署的代码包是 git archive 做的，server/version.txt 里的 $Format:%H$ 会被换成提交 SHA（.gitattributes export-subst）；
// 在本机的工作目录里照 .git 读；都读不到是 null
export function releaseSha(root) {
  try { const s = fs.readFileSync(path.join(root, 'server/version.txt'), 'utf8').trim(); if (/^[0-9a-f]{40}$/.test(s)) return s; } catch {}
  try {
    const head = fs.readFileSync(path.join(root, '.git/HEAD'), 'utf8').trim();
    if (/^[0-9a-f]{40}$/.test(head)) return head;
    const ref = /^ref: (.+)$/.exec(head)?.[1];
    if (ref) {
      try { return fs.readFileSync(path.join(root, '.git', ref), 'utf8').trim(); } catch {}
      const packed = fs.readFileSync(path.join(root, '.git/packed-refs'), 'utf8').split('\n').find((l) => l.endsWith(' ' + ref));
      if (packed) return packed.split(' ')[0];
    }
  } catch {}
  return null;
}

// 匿名的实例标识：第一次随机产生、存在统计的文件夹里（换机器、清资料就是新的）。不是机器名、不是 IP
function instanceId(dir) {
  const f = path.join(dir, 'instance');
  try { const s = fs.readFileSync(f, 'utf8').trim(); if (/^[0-9a-f]{16}$/.test(s)) return s; } catch {}
  const id = randomBytes(8).toString('hex');
  try { fs.writeFileSync(f, id + '\n', { mode: 0o600 }); } catch {}
  return id;
}

// dir：统计的文件夹；ms：多久写一行（0 = 不记）；meta()：每行都带的（版本、设定 revision……）；sample()：此刻的人数
export function createOpStats({ dir, ms, source, meta = () => ({}), sample = () => ({}), now = Date.now, keepDays = KEEP_DAYS, maxBytes = MAX_BYTES, fsp = fs.promises }) {
  let inst = null, wins = [], queue = [], writing = false, day = null, dayBytes = 0, otherBytes = 0, others = []; // others：今天以外留着的档案（旧到新）
  const epoch = now();
  const st = { records: 0, failures: 0, dropped: 0, lastWriteAt: 0, lastError: null, windows: 0, full: false, files: 0 };
  function ready() {
    if (inst) return true;
    try { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); inst = instanceId(dir); return true; } catch (e) { st.failures++; st.lastError = e.message; return false; }
  }
  function rotate(today) {
    day = today; dayBytes = 0;
    try {
      const files = fs.readdirSync(dir).filter((n) => DAY_RE.test(n)).map((name) => ({ name, size: fs.statSync(path.join(dir, name)).size }));
      const { del, total } = prune(files, today, { keepDays, maxBytes });
      for (const n of del) try { fs.unlinkSync(path.join(dir, n)); } catch {}
      dayBytes = files.find((f) => f.name === `opstats-${today}.jsonl`)?.size || 0;
      otherBytes = total - dayBytes; st.files = files.length - del.length;
      others = files.filter((f) => !del.includes(f.name) && f.name !== `opstats-${today}.jsonl`).sort((a, b) => (a.name < b.name ? -1 : 1));
    } catch (e) { st.failures++; st.lastError = e.message; }
  }
  // 轮到哪天就先轮转；放不下这一行就从最旧的档案删起（今天的不删，#284 Codex）；只剩今天的还放不下：不写，如实记下（full、dropped）
  function room(line, today) {
    if (today !== day) rotate(today);
    const n = Buffer.byteLength(line);
    while (otherBytes + dayBytes + n > maxBytes && others.length) {
      const f = others.shift();
      try { fs.unlinkSync(path.join(dir, f.name)); otherBytes -= f.size; st.files--; } catch (e) { st.failures++; st.lastError = e.message; break; }
    }
    if (otherBytes + dayBytes + n > maxBytes) { st.full = true; st.dropped++; return false; }
    st.full = false; return true;
  }
  function wrote(line) { if (!dayBytes) st.files++; dayBytes += Buffer.byteLength(line); st.records++; st.lastWriteAt = now(); } // 今天的第一行：多了一个档案
  async function pump() {
    if (writing) return; writing = true;
    try {
      while (queue.length) {
        const { line, t } = queue.shift(), today = dayOf(t); // 先拿出来再写：关机时 stopSync 只写还排着的，不会把在写的这行再写一次
        if (!room(line, today)) continue;
        try { await fsp.appendFile(path.join(dir, `opstats-${today}.jsonl`), line, { mode: 0o600 }); wrote(line); }
        catch (e) { st.failures++; st.lastError = e.message; } // 写不进去：这一行不重试（下一行照写），不卡服务
      }
    } finally { writing = false; }
  }
  function write(partial, sync = false) {
    if (!wins.length) return;
    const t = now(), rec = { v: VERSION, source, start: wins[0].start, end: wins.at(-1).end, ...(partial ? { partial: true } : {}), epoch, inst, ...meta(), ...aggregate(wins) };
    wins = [];
    queue.push({ line: JSON.stringify(rec) + '\n', t: rec.end || t });
    while (queue.length > QUEUE_MAX) { queue.shift(); st.dropped++; }
    if (!sync) pump();
  }
  return {
    // metrics.js 每个窗口结算时叫：w 是窗口的结果，start / end 是窗口的起讫
    window(w, start, end) {
      if (!(ms > 0)) return;
      st.windows++;
      let at = null; try { at = sample(); } catch (e) { st.lastError = e.message; }
      wins.push({ w, start, end, at });
      if (end - wins[0].start >= ms - 1) { if (ready()) write(false); else wins = []; }
    },
    // 后台改 opstats.ms（马上生效）：先把手上的写出去
    configure(next) { if (next !== ms) { if (wins.length && ready()) write(true); ms = next; } },
    // 关机：手上不满一分钟的也写（partial），同步写完
    stopSync() {
      if (wins.length && ready()) write(true, true);
      for (const { line, t } of queue.splice(0)) {
        const today = dayOf(t); if (!room(line, today)) continue;
        try { fs.appendFileSync(path.join(dir, `opstats-${today}.jsonl`), line, { mode: 0o600 }); wrote(line); } catch (e) { st.failures++; st.lastError = e.message; }
      }
    },
    // /health、后台用：记了几行、最后写进去的时间、失败几次、丢了几行、覆盖率（取样到的窗口 ÷ 照开机多久应该有的窗口）
    status(windowMs) {
      const expect = windowMs ? Math.floor((now() - epoch) / windowMs) : 0;
      return { on: ms > 0, ms, source, dir, epoch, ...st, coverage: ms > 0 && expect ? Math.min(1, +(st.windows / expect).toFixed(3)) : null, bytes: otherBytes + dayBytes, keepDays, maxBytes };
    },
    flushed: () => new Promise((r) => { const w = () => (writing || queue.length ? setTimeout(w, 5) : r()); w(); }), // 测试用
  };
}
