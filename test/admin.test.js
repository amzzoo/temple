import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { start } from '../server/main.js';
import { PROTOCOL, ACTIONS, SEATS, WORLD } from '../shared/rules.js';
import { decode } from '../shared/wire.js';

const made = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'js-admin-')); made.push(d); return d; };
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });

async function boot(dir, extra = {}) {
  let saved = 0;
  const s = start({ QUIET: '1', PORT: '0', HOST: '127.0.0.1', ADMIN_PORT: '0', DATA_DIR: dir, onSettingsSaved: () => { saved++; }, ...extra });
  await Promise.all([new Promise((r) => s.server.once('listening', r)), new Promise((r) => s.admin.once('listening', r))]);
  return { s, port: s.server.address().port, admin: s.admin.address().port, saved: () => saved };
}
// 原样送 HTTP（可以自己定 Host、Origin、Content-Type）
function req(port, { method = 'GET', path: p = '/', headers = {}, body } = {}) {
  return new Promise((res, rej) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: { Host: `localhost:${port}`, ...headers } }, (x) => {
      let b = ''; x.setEncoding('utf8'); x.on('data', (d) => { b += d; }); x.on('end', () => res({ status: x.statusCode, headers: x.headers, body: b }));
    });
    r.on('error', rej); if (body) r.write(body); r.end();
  });
}
const post = (port, values, headers = {}) => req(port, { method: 'POST', path: '/api/settings', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ values }) });
function snapshot(port) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { 'X-Forwarded-For': '10.9.9.9' } });
    ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: 'admintest' + 'x'.repeat(16) })));
    ws.on('message', (d, isBinary) => { const m = decode(d, isBinary).find((x) => x.t === 'snapshot'); if (m) { ws.close(); res(m); } });
    ws.on('error', rej); setTimeout(() => rej(new Error('no snapshot')), 3000);
  });
}

test('后台页：只给本机的 Host；页面有 CSP；设定表和现在的值', async () => {
  const { s, admin } = await boot(tmp());
  try {
    const page = await req(admin);
    assert.equal(page.status, 200);
    assert.match(page.headers['content-security-policy'], /script-src 'self'/);
    assert.match(page.body, /后台设定/);
    assert.equal((await req(admin, { path: '/admin.js' })).status, 200);
    assert.equal((await req(admin, { headers: { Host: 'evil.example' } })).status, 403, 'DNS rebinding：别的 Host 不行');
    const d = JSON.parse((await req(admin, { path: '/api/settings' })).body);
    assert.ok(d.table.length > 10);
    assert.equal(d.values.seats, SEATS);
    assert.equal(d.source.seats, 'default');
  } finally { await s.stop(); }
});

test('#171 设定表带着实测的性能影响：量过的有等级和依据，没量过的是 null（页面显示"未测"）', async () => {
  const { s, admin } = await boot(tmp());
  try {
    const d = JSON.parse((await req(admin, { path: '/api/settings' })).body);
    assert.equal(d.perf['near.far'].summary.level, 3);
    assert.ok(d.perf['near.far'].rows.some((r) => r.invalid), '无效的实验也列出来（写原因）');
    assert.ok(d.perf['near.far'].rows[0].effects.some((x) => x.m === 'cpu' && x.base === 82 && x.got === 48));
    assert.equal(d.perf.seats.summary, null);
    assert.equal(d.metrics.cpu.name, 'CPU');
    const js = (await req(admin, { path: '/admin.js' })).body;
    assert.match(js, /未测/); assert.match(js, /实验无效/);
  } finally { await s.stop(); }
});

test('后台改设定：不是 JSON、别的网站、值不对都不存；对了就只存改过的值，并请服务重启', async () => {
  const dir = tmp();
  const { s, admin, saved } = await boot(dir);
  const file = path.join(dir, 'settings.json');
  try {
    assert.equal((await req(admin, { method: 'POST', path: '/api/settings', headers: { 'Content-Type': 'text/plain' }, body: '{"values":{"seats":30}}' })).status, 415, '跨站表单送不出 application/json');
    assert.equal((await post(admin, { seats: 30 }, { Origin: 'https://evil.example' })).status, 403);
    const bad = await post(admin, { seats: 0, 'near.k': 90 });
    assert.equal(bad.status, 400);
    assert.ok(JSON.parse(bad.body).errors.seats);
    assert.equal(fs.existsSync(file), false, '不对就不存');
    assert.equal(saved(), 0);
    const ok = await post(admin, { seats: 30, 'bow.cooldown': 9000, 'gassho.cooldown': ACTIONS.gassho.cooldown }, { Origin: `http://localhost:${admin}` });
    assert.equal(ok.status, 200);
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { seats: 30, 'bow.cooldown': 9000, 'gassho.cooldown': ACTIONS.gassho.cooldown }, '送来的都照存（和默认值一样的也存，#49）');
    await new Promise((r) => setTimeout(r, 400));
    assert.equal(saved(), 1, '存好后请服务重启');
  } finally { await s.stop(); }
});

test('重启后用新的设定：座位数、动作冷却、快照里的 cfg；后台的值比环境变量优先', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ seats: 30, 'bow.cooldown': 9000, 'bow.reach': 6, maxPerIp: 3 }));
  const { s, port, admin } = await boot(dir, { MAX_PER_IP: '10', NEAR_K: '5', NEAR_K_EXIT: '6' });
  try {
    assert.equal(s.room.seats, 30);
    assert.equal(s.room.actions.bow.cooldown, 9000);
    assert.equal(s.cfg.maxPerIp, 3, '后台改过的比环境变量优先');
    assert.equal(s.cfg['near.k'], 5, '后台没改的，环境变量照样有用');
    const snap = await snapshot(port);
    assert.equal(snap.cfg.seats, 30);
    assert.equal(snap.cfg['bow.cooldown'], 9000);
    assert.equal(snap.cfg['bow.reach'], 6);
    assert.equal('maxPerIp' in snap.cfg, false, '画面用不到的不发');
    const d = JSON.parse((await req(admin, { path: '/api/settings' })).body);
    assert.equal(d.source.maxPerIp, 'saved'); assert.equal(d.source['near.k'], 'env'); assert.equal(d.source['lamp.ttl'], 'default');
  } finally { await s.stop(); }
});

test('#49：环境变量是 20、后台存过 3，再存成默认值 10：重启后是 10，不会变回 20', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ maxPerIp: 3 }));
  const a = await boot(dir, { MAX_PER_IP: '20' });
  try {
    assert.equal(a.s.cfg.maxPerIp, 3);
    assert.equal((await post(a.admin, { maxPerIp: 10 })).status, 200);
  } finally { await a.s.stop(); }
  const b = await boot(dir, { MAX_PER_IP: '20' });
  try {
    assert.equal(b.s.cfg.maxPerIp, 10, '明确存的 10');
    const d = JSON.parse((await req(b.admin, { path: '/api/settings' })).body);
    assert.equal(d.source.maxPerIp, 'saved');
    assert.equal(d.saved.maxPerIp, 10);
  } finally { await b.s.stop(); }
});

test('#50：存档单项合法、兴趣范围的关系不对（near.k 90 > exit 70）：启动后这一组真的用默认值；和环境变量合起来不对也一样', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ 'near.k': 90, seats: 20 }));
  const a = await boot(dir);
  try {
    assert.equal(a.s.cfg['near.k'], 60); assert.equal(a.s.cfg['near.exit'], 70); assert.equal(a.s.cfg['near.max'], 80);
    assert.equal(a.s.cfg.seats, 20, '别的设定照样用存档');
    const d = JSON.parse((await req(a.admin, { path: '/api/settings' })).body);
    assert.equal(d.source['near.k'], 'default');
    assert.ok(Object.keys(d.problems).length, '后台页看得到哪里不对');
  } finally { await a.s.stop(); }
  // 存档 exit 65、max 70 本身没问题（默认 k 60），但环境变量 NEAR_K=68：合起来 k 68 > exit 65
  const dir2 = tmp();
  fs.writeFileSync(path.join(dir2, 'settings.json'), JSON.stringify({ 'near.exit': 65, 'near.max': 70 }));
  const b = await boot(dir2, { NEAR_K: '68' });
  try {
    assert.equal(b.s.cfg['near.k'], 60); assert.equal(b.s.cfg['near.exit'], 70); assert.equal(b.s.cfg['near.max'], 80);
    // 后台存的时候也照"重启后会是多少"检查：环境变量 k 68，送 exit 65 要被挡
    const r = await post(b.admin, { 'near.exit': 65, 'near.max': 70 });
    assert.equal(r.status, 400);
    assert.ok(JSON.parse(r.body).errors['near.exit']);
  } finally { await b.s.stop(); }
});

test('settings.json 坏了或有不对的值：用默认值，服务照常起来', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ seats: -5, nope: 1 }));
  const a = await boot(dir);
  try { assert.equal(a.s.room.seats, SEATS); } finally { await a.s.stop(); }
  fs.writeFileSync(path.join(dir, 'settings.json'), '{坏掉的');
  const b = await boot(dir);
  try { assert.equal(b.s.room.seats, SEATS); } finally { await b.s.stop(); }
});

test('对外的端口看不到后台；ADMIN_PORT=off 就不开；压测模式不开', async () => {
  const { s, port } = await boot(tmp());
  try {
    for (const p of ['/api/settings', '/admin.js', '/admin']) assert.equal((await req(port, { path: p })).status, 404, p);
  } finally { await s.stop(); }
  const off = start({ QUIET: '1', PORT: '0', HOST: '127.0.0.1', ADMIN_PORT: 'off', DATA_DIR: tmp() });
  await new Promise((r) => off.server.once('listening', r));
  assert.equal(off.admin, null); await off.stop();
  const lt = start({ QUIET: '1', PORT: '0', HOST: '127.0.0.1', ADMIN_PORT: '0', LOADTEST: '1' });
  made.push(lt.dataDir);
  await new Promise((r) => lt.server.once('listening', r));
  assert.equal(lt.admin, null); await lt.stop();
});

// ---------- #139：马上生效、改动记录、负载 ----------
function cli(port) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { 'X-Forwarded-For': `10.7.${(Math.random() * 250) | 0}.${(Math.random() * 250) | 0}` } });
  const msgs = [], waiters = [];
  ws.on('message', (d, isBinary) => { for (const m of decode(d, isBinary)) { msgs.push(m); for (const w of [...waiters]) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.res(m); } } });
  ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: ('live' + Math.random().toString(36).slice(2) + 'x'.repeat(24)).slice(0, 24) })));
  return { ws, msgs, next(pred, ms = 3000) { const hit = msgs.find(pred); if (hit) return Promise.resolve(hit); return new Promise((res, rej) => { waiters.push({ pred, res }); setTimeout(() => rej(new Error('timeout waiting')), ms); }); } };
}
const until = async (f, ms = 3000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timeout'); await new Promise((r) => setTimeout(r, 20)); } };

test('#139 马上生效：存了就换上、不重启；画面也用的发 cfg；关掉远处两层，那一层的人马上拿掉（发 leave）；要重启的照旧重启；每次都记进改动记录', async () => {
  const dir = tmp();
  const { s, port, admin, saved } = await boot(dir, { NEAR_K: '1', NEAR_K_EXIT: '1', NEAR_MAX: '1', INTEREST_MS: '50', NEAR_FAR_MS: '200' });
  const cs = [cli(port), cli(port), cli(port)];
  try {
    const [sa, sb, sc] = await Promise.all(cs.map((c) => c.next((m) => m.t === 'snapshot')));
    const sp = s.room.people, put = (id, dz) => { const p = sp.get(id); p.x = p.dx = WORLD.spawn.x; p.z = p.dz = WORLD.spawn.z + dz; }; // 山门前（不在殿、讲堂里）
    put(sa.you, 0); put(sb.you, 1); put(sc.you, 8);
    await until(() => s.interest.layerOf(sa.you, sb.you) === 0 && s.interest.layerOf(sa.you, sc.you) === 1);
    // 关掉远处两层：马上生效，c 从 a 的画面上拿掉
    const r1 = await post(admin, { 'near.far': 0 });
    assert.equal(r1.status, 200);
    const d1 = JSON.parse(r1.body);
    assert.equal(d1.restarting, false);
    assert.deepEqual(d1.changes, [{ key: 'near.far', from: 120, to: 0, live: true }]);
    assert.equal(s.cfg['near.far'], 0);
    await cs[0].next((m) => m.t === 'ev' && m.a === 'leave' && m.id === sc.you);
    assert.equal(s.interest.layerOf(sa.you, sc.you), -1, '关掉的层不留人');
    assert.equal(s.interest.layerOf(sa.you, sb.you), 0, '近处的人还在');
    // 画面也用的（鞠躬冷却）：在寺里的人收到 cfg
    const r2 = await post(admin, { 'near.far': 0, 'bow.cooldown': 1234 });
    assert.equal(JSON.parse(r2.body).restarting, false);
    assert.equal(s.room.actions.bow.cooldown, 1234);
    const cf = await cs[1].next((m) => m.t === 'cfg');
    assert.equal(cf.cfg['bow.cooldown'], 1234);
    // 再打开远处：c 回到远处一层（join 带 l: 1）
    const m3 = cs[0].msgs.length;
    const r3 = await post(admin, { 'bow.cooldown': 1234 });
    assert.deepEqual(JSON.parse(r3.body).changes.map((c) => c.key), ['near.far']);
    await until(() => s.interest.layerOf(sa.you, sc.you) === 1);
    await until(() => cs[0].msgs.slice(m3).some((m) => m.t === 'ev' && m.a === 'join' && m.p?.id === sc.you && m.l === 1));
    // 新的 worker 接手（整份位置和名单送过去了）：之后几轮都由它算，名单不乱跳
    const n0 = cs[0].msgs.length;
    await new Promise((r) => setTimeout(r, 600));
    const h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(h.aoi.on, 'worker', '改了参数以后还是在 worker 上算');
    assert.equal(cs[0].msgs.slice(n0).filter((m) => m.t === 'ev' && (m.a === 'join' || m.a === 'leave' || m.a === 'tier')).length, 0, '没人动：worker 算的结果和主线程一样，不多发进出');
    assert.equal(s.interest.layerOf(sa.you, sb.you), 0); assert.equal(s.interest.layerOf(sa.you, sc.you), 1);
    assert.equal(saved(), 0, '都是马上生效的：没有重启');
    // 负载和改动记录
    const load = JSON.parse((await req(admin, { path: '/api/load' })).body);
    assert.equal(load.now.present, 3); assert.equal(load.now.connections, 3); assert.equal(load.now.watchers, 0); assert.ok(Array.isArray(load.history));
    assert.equal(load.log.length, 3); assert.equal(load.log[0].changes[0].key, 'near.far'); assert.equal(load.log.every((l) => l.restart === false), true);
    // 要重启的（座位）：照旧重启，也记一笔
    const r4 = await post(admin, { 'bow.cooldown': 1234, seats: 50 });
    assert.equal(JSON.parse(r4.body).restarting, true);
    await new Promise((r) => setTimeout(r, 400));
    assert.equal(saved(), 1);
    const log = fs.readFileSync(path.join(dir, 'settings-log.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(log.length, 4); assert.equal(log[3].restart, true); assert.deepEqual(log[3].changes.map((c) => c.key), ['seats']);
    // 没有改变：不记
    await post(admin, { 'bow.cooldown': 1234, seats: 50 });
  } finally { for (const c of cs) c.ws.close(); await s.stop(); }
});

test('#72 flush.ms 马上生效：别人的事件照新的间隔发出；回给自己的照样马上发', async () => {
  const { s, port, admin, saved } = await boot(tmp(), { NEAR_K: '2', NEAR_K_EXIT: '2', NEAR_MAX: '2', INTEREST_MS: '50' });
  const cs = [cli(port), cli(port)];
  try {
    const [sa, sb] = await Promise.all(cs.map((c) => c.next((m) => m.t === 'snapshot')));
    const sp = s.room.people, put = (id, dz) => { const p = sp.get(id); p.x = p.dx = WORLD.spawn.x; p.z = p.dz = WORLD.spawn.z + dz; };
    put(sa.you, 0); put(sb.you, 1);
    await until(() => s.interest.layerOf(sa.you, sb.you) === 0);
    const gap = async () => { // b 合掌，a 多久收到
      const n = cs[0].msgs.length, t0 = Date.now(); cs[1].ws.send(JSON.stringify({ t: 'do', a: 'gassho' }));
      await cs[0].next((m) => m.t === 'ev' && m.a === 'gassho' && m.by === sb.you && cs[0].msgs.indexOf(m) >= n, 5000); return Date.now() - t0;
    };
    const r = await post(admin, { 'flush.ms': 1500 });
    assert.deepEqual(JSON.parse(r.body).changes, [{ key: 'flush.ms', from: 200, to: 1500, live: true }]);
    assert.equal(JSON.parse(r.body).restarting, false);
    await new Promise((res) => setTimeout(res, 1600)); // 和新的间隔对齐一轮
    const slow = await gap();
    assert.ok(slow > 200 && slow <= 2200, `间隔 1,500 毫秒：别人的合掌晚一点到（${slow} 毫秒）`);
    const n0 = cs[1].msgs.length; cs[1].ws.send(JSON.stringify({ t: 'do', a: 'gassho' })); // 冷却中：回给自己的拒绝马上到
    const t1 = Date.now(); await cs[1].next((m) => m.t === 'no' && m.a === 'gassho' && cs[1].msgs.indexOf(m) >= n0, 1000);
    assert.ok(Date.now() - t1 < 500, '回给自己的不等发送队列');
    await post(admin, { 'flush.ms': 20 });
    await new Promise((res) => setTimeout(res, 3100)); // 等合掌冷却过去
    const fast = await gap();
    assert.ok(fast < 400, `改回 20 毫秒：马上就快（${fast} 毫秒）`);
    assert.equal(saved(), 0, '没有重启');
  } finally { for (const c of cs) c.ws.close(); await s.stop(); }
});

test('#150 / #155：环境变量 NEAR_MAX=150、NEAR_FAR=200 时存 near.exit=100：马上生效，重启读回也是 100（不照默认的 max 80 判错）', async () => {
  const dir = tmp(), ENV = { NEAR_MAX: '150', NEAR_FAR: '200' };
  const a = await boot(dir, ENV);
  try {
    const r = await post(a.admin, { 'near.exit': 100 });
    assert.equal(r.status, 200);
    const d = JSON.parse(r.body);
    assert.equal(d.restarting, false);
    assert.deepEqual(d.changes, [{ key: 'near.exit', from: 70, to: 100, live: true }]);
    assert.equal(a.s.cfg['near.exit'], 100); assert.equal(a.s.cfg['near.max'], 150, '环境变量的 max 还在');
  } finally { await a.s.stop(); }
  const b = await boot(dir, ENV);
  try {
    assert.equal(b.s.cfg['near.exit'], 100, '重启读回');
    const d = JSON.parse((await req(b.admin, { path: '/api/settings' })).body);
    assert.equal(d.source['near.exit'], 'saved'); assert.equal(d.source['near.max'], 'env');
    assert.deepEqual(d.problems, {}, '没有误报');
  } finally { await b.s.stop(); }
});

test('#159：远处两层关掉时不收集走动的人；离寺的人拿掉；后台关掉马上清空（走动过的 id 不会一直留着）', async () => {
  const dir = tmp();
  const { s, port, admin } = await boot(dir, { NEAR_FAR_MS: '60000', NEAR_DIST_MS: '60000' }); // 远处两层开着，但很久才发一次：Set 里会留着
  const moveTo = (c, dz) => c.ws.send(JSON.stringify({ t: 'move', x: WORLD.spawn.x, z: WORLD.spawn.z + dz }));
  try {
    const a = cli(port), b = cli(port);
    const [, sb] = await Promise.all([a, b].map((c) => c.next((m) => m.t === 'snapshot')));
    moveTo(b, 1);
    await until(() => s.outerMoved[1].has(sb.you));
    b.ws.close();
    await until(() => !s.room.people.get(sb.you)?.online);
    s.room.people.get(sb.you).leftAt -= 10 * 60_000; // 宽限期过了：下一次 tick 真的离寺（走服务器的 leave）
    await until(() => !s.room.people.has(sb.you), 5000);
    assert.ok(!s.outerMoved[1].has(sb.you) && !s.outerMoved[2].has(sb.you), '离寺的人拿掉');
    // 关掉远处两层：马上清空，之后走动也不收集
    assert.equal((await post(admin, { 'near.far': 0 })).status, 200);
    assert.equal(s.outerMoved[1].size + s.outerMoved[2].size, 0, '关掉时清空');
    const c = cli(port), sc = await c.next((m) => m.t === 'snapshot');
    moveTo(c, 2);
    await c.next((m) => m.t === 'ev' && m.a === 'move' && m.id === sc.you).catch(() => {});
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(s.outerMoved[1].size + s.outerMoved[2].size, 0, '关掉时不收集');
    a.ws.close(); c.ws.close();
  } finally { await s.stop(); }
});

test('#200 方案 A：后台拿得到 Nginx 那一层的每 IP 上限（安装脚本写进环境），maxPerIp 超过它时如实提示；不知道就说不明', async () => {
  const vm = await import('node:vm');
  const { s, admin } = await boot(tmp(), { WS_PER_IP: '200', WS_REQ_RATE: '10', WS_REQ_BURST: '40' });
  try {
    const d = JSON.parse((await req(admin, { path: '/api/settings' })).body);
    assert.deepEqual(d.edge, { wsPerIp: 200, wsRate: 10, wsBurst: 40 });
    // 后台页的提示文字（edgeNote 是页面程序里的函数，拿出来在沙盒里跑）
    const js = (await req(admin, { path: '/admin.js' })).body, src = js.slice(js.indexOf('function edgeNote'));
    const edgeNote = vm.runInNewContext(src.slice(0, src.indexOf('\n}\n') + 2) + '; edgeNote');
    assert.match(edgeNote(201, d.edge), /超过 Nginx 的每 IP 上限 200：第 201 个以后/);
    assert.match(edgeNote(200, d.edge), /^Nginx 的每 IP 上限是 200；Nginx 每个 IP 每秒最多新开 10 条（可以先攒 40 条）/);
    assert.match(edgeNote(10, null), /不明.*旧的安装是 20/);
  } finally { await s.stop(); }
  const b = await boot(tmp());
  try { assert.deepEqual(JSON.parse((await req(b.admin, { path: '/api/settings' })).body).edge, { wsPerIp: null, wsRate: null, wsBurst: null }); } finally { await b.s.stop(); }
});

test('#282 第四步：后台的每日汇总在另一个线程算：读得到档案、有人数分段、坏行数出来；一分钟内再拿用同一份；没有档案也不出错', async () => {
  const dir = tmp(), od = path.join(dir, 'opstats'); fs.mkdirSync(od, { recursive: true });
  const end = Date.parse('2026-11-01T12:00:00Z');
  const rec = (online) => JSON.stringify({ v: 1, source: 'live', start: end - 60_000, end, sec: 60, epoch: 1, sha: 'abcdef0123', cpuPct: 20, bytesOut: online * 60 * 1024, msgsIn: online * 60, at: { samples: 6, online: { mean: online, max: online } } });
  fs.writeFileSync(path.join(od, 'opstats-2026-11-01.jsonl'), [rec(0), rec(150), rec(150)].join('\n') + '\n{"坏的\n');
  const { s, admin } = await boot(dir);
  try {
    const r = JSON.parse((await req(admin, { path: '/api/opstats?days=7' })).body);
    assert.equal(r.ok, true); assert.equal(r.bad, 1); assert.equal(r.records, 3); assert.ok(r.files.includes('opstats-2026-11-01.jsonl'));
    const d = r.days.find((x) => x.day === '2026-11-01');
    assert.deepEqual(d.bands.map((b) => [b.band, b.minutes, b.downKBps]), [['0', 1, null], ['100–499', 2, 1]]);
    const again = JSON.parse((await req(admin, { path: '/api/opstats?days=7' })).body);
    assert.equal(again.at, r.at, '一分钟内用同一份，不再开线程');
    const page = (await req(admin, { path: '/' })).body;
    assert.match(page, /id="opsLoad"/);
    // 读的时候一个档案不见了（这里用指到不存在的档案的连结代替被删掉）：跳过那一个、数出来，其他的照算（#296 Codex）
    let linked = true; // Windows 没开开发者模式建不了连结（EPERM）：「档案不见了」这一项就不测，其余照测
    try { fs.symlinkSync(path.join(od, 'gone.jsonl'), path.join(od, 'opstats-2026-11-02.jsonl')); } catch (e) { if (e.code !== 'EPERM') throw e; linked = false; }
    // 不同天数同时来：排同一列，一个一个算；每一份都对
    const [a3, a5, a7] = await Promise.all([3, 5, 7].map(async (n) => JSON.parse((await req(admin, { path: `/api/opstats?days=${n}` })).body)));
    for (const x of [a3, a5]) { assert.equal(x.ok, true); assert.deepEqual(x.missing, linked ? ['opstats-2026-11-02.jsonl'] : []); assert.equal(x.records, 3); assert.ok(x.days.some((d) => d.day === '2026-11-01')); }
    assert.equal(a7.at, r.at, '7 天的还在一分钟内，用同一份');
  } finally { await s.stop(); }
  const empty = tmp(), b = await boot(empty, { OPSTATS_MS: '0' });
  try { const r = JSON.parse((await req(b.admin, { path: '/api/opstats?days=400' })).body); assert.equal(r.ok, true); assert.deepEqual(r.days, []); } finally { await b.s.stop(); }
});
