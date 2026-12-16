// 静山寺 · 后台设定页（#20）
// 只监听本机（127.0.0.1），Nginx 不转发，对外看不到。维护者用 SSH 通道打开：
//   ssh -i <钥匙> -L 3001:127.0.0.1:3001 ubuntu@<服务器>   然后浏览器开 http://localhost:3001
// 不另外做密码；但会挡住"别的网页借维护者的浏览器来改设定"：
//   Host 必须是 localhost / 127.0.0.1（挡 DNS rebinding），写入要 Content-Type: application/json
//   （跨站的网页送不出这种请求而不先问），Origin 有的话必须是自己。
// 改设定：照 shared/settings.js 检查 → 存进 DATA_DIR/settings.json（只存改过的）→ 改到的都能马上生效就马上换上（#139），
//   有一项要重启（座位、院落、讲经排播）就请服务重启（systemd 会拉起来）。每次存都记进改动记录（DATA_DIR/settings-log.jsonl）。
// 负载（#139）：GET /api/load 回传现在的负载、最近 10 分钟的历史和改动记录，后台页每几秒刷新。
// 来访统计（#645）：GET /api/visits 回传每小时、每天的合计（server/visit-stats.js），admin/visits.js 画图。
// 运营统计（#282）：GET /api/opstats?days=7 回传每日汇总（含人数分段）；按了按钮才拿，汇总在另一个线程算（server/opstats-worker.js）。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SETTINGS, validate } from '../shared/settings.js';
import { PERF, METRICS, effects, summary } from '../shared/perf.js';

// 每个设定实测过的性能影响（#171）：后台页画成 1–3 格，悬停看依据。没有的就是"未测"
const PERF_VIEW = Object.fromEntries(SETTINGS.map((s) => [s.key, { summary: summary(s.key), rows: (PERF[s.key] || []).map((e) => ({ from: e.from, to: e.to, at: e.at, ver: e.ver, ref: e.ref, note: e.note || '', invalid: !!e.invalid, noise: !!e.noise, effects: effects(e) })) }]));

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'admin');
const FILES = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/admin.js': { file: 'admin.js', type: 'text/javascript; charset=utf-8' },
  '/visits.js': { file: 'visits.js', type: 'text/javascript; charset=utf-8' },
};
const HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
};
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const hostOk = (h) => { if (!h) return false; const name = h.startsWith('[') ? h.slice(0, h.indexOf(']') + 1) : h.split(':')[0]; return LOCAL_HOSTS.has(name.toLowerCase()); };

// store：createStore(DATA_DIR, 'settings.json')；current()：回传现在生效的值和来源；
// apply(values)：存好之后套用，回传 { restart, changes }（没给就一律重启）；load()：负载；onSaved()：要重启时请服务重启
export function createAdmin({ host = '127.0.0.1', port = 3001, store, current, apply = null, load = null, visits = null, opstats = null, onSaved, log = () => {}, badges = null, publicOrigin = null }) {
  const files = Object.fromEntries(Object.entries(FILES).map(([u, f]) => [u, { body: fs.readFileSync(path.join(DIR, f.file)), type: f.type }]));
  const json = (res, code, obj) => { res.writeHead(code, { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };

  const server = http.createServer((req, res) => {
    if (!hostOk(req.headers.host)) { res.writeHead(403, HEADERS); return res.end('forbidden'); }
    const url = (req.url || '/').split('?')[0];
    if (req.method === 'GET' && files[url]) { res.writeHead(200, { ...HEADERS, 'Content-Type': files[url].type }); return res.end(files[url].body); }
    if (url === '/api/settings' && req.method === 'GET') {
      const cur = current();
      return json(res, 200, { table: SETTINGS, saved: cur.saved, values: cur.values, source: cur.source, problems: cur.problems, perf: PERF_VIEW, metrics: METRICS, edge: cur.edge || null, chants: cur.chants || null });
    }
    if (url === '/api/load' && req.method === 'GET') return json(res, 200, load ? load() : { now: null, history: [], log: [] });
    if (url === '/api/visits' && req.method === 'GET') return json(res, 200, visits ? visits() : { off: true });
    if (url === '/api/opstats' && req.method === 'GET') {
      if (!opstats) return json(res, 200, { ok: true, off: true, files: [], days: [] });
      const days = Math.min(Math.max(parseInt(new URL(req.url, 'http://x').searchParams.get('days'), 10) || 7, 1), 31);
      return void opstats(days).then((r) => json(res, r.ok ? 200 : 500, r), (e) => json(res, 500, { ok: false, error: e.message }));
    }
    // 写入的请求（存设定、签标识）：别的网站的页面不能叫本机浏览器送（Origin），也不能用表单送（只收 application/json）
    const writeOk = () => {
      const origin = req.headers.origin;
      if (origin && !hostOk(origin.replace(/^https?:\/\//, ''))) { json(res, 403, { error: 'origin' }); return false; }
      if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) { json(res, 415, { error: '要用 application/json' }); return false; }
      return true;
    };
    // 测试 / 维护标识（#579）：签一张一次性、10 分钟内要用的票。回的票不写日志、不存档；日志只写签了哪一种、几点前用
    if (url === '/api/badge' && req.method === 'POST') {
      if (!writeOk()) return;
      if (!badges) return json(res, 404, { error: '这台没有开标识' });
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (d) => { body += d; if (body.length > 1024) req.destroy(); });
      req.on('end', () => {
        let kind;
        try { kind = JSON.parse(body).kind; } catch { return json(res, 400, { error: '不是 JSON' }); }
        const r = badges.issue(kind);
        if (r.error === 'kind') return json(res, 400, { error: 'kind 要是 test 或 maint' });
        if (r.error === 'full') return json(res, 429, { error: '待用的票太多了（最多 20 张），等 10 分钟作废或先用掉' });
        log(`[后台] 签发${kind === 'test' ? '测试' : '维护'}标识 1 张，${new Date(r.redeemBy).toISOString().slice(11, 16)} UTC 前用`);
        json(res, 200, { ticket: r.ticket, redeemBy: r.redeemBy, ...(publicOrigin ? { link: `${publicOrigin}/#badge=${r.ticket}` } : {}) });
      });
      return;
    }
    if (url === '/api/settings' && req.method === 'POST') {
      if (!writeOk()) return;
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (d) => { body += d; if (body.length > 64 * 1024) req.destroy(); });
      req.on('end', () => {
        let input;
        try { input = JSON.parse(body).values; } catch { return json(res, 400, { errors: { '': '不是 JSON' } }); }
        const r = validate(input, current().base); // 没送的设定重启后会是环境变量或默认值，照那个检查关系
        if (!r.ok) return json(res, 400, { errors: r.errors });
        try { store.saveNow(r.values); } catch (e) { return json(res, 500, { errors: { '': '存档失败：' + e.message } }); }
        let a;
        try { a = apply ? apply(r.values) : { restart: true, changes: [] }; } catch (e) { console.error('[后台] 马上生效失败，改成重启：', e); a = { restart: true, changes: [] }; }
        log(`[后台] 设定已保存：${JSON.stringify(r.values)}，${a.restart ? '服务重启' : a.changes.length ? '马上生效' : '没有改变'}`);
        json(res, 200, { ok: true, saved: r.values, restarting: !!a.restart, changes: a.changes });
        if (a.restart) setTimeout(() => onSaved?.(r.values), 200); // 先把回应送出去
      });
      return;
    }
    res.writeHead(404, HEADERS); res.end('not found');
  });
  server.on('error', (e) => console.error(`[后台] 后台设定页开不起来（${e.code || e.message}），正式服务照常`));
  server.listen(port, host, () => log(`后台设定页：http://${host}:${server.address().port}（只在本机）`));
  return server;
}
