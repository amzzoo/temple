// #414 第 3 步：竹林精舍（第二张地图）和传送 go{map}。
// Room 这一半：入口、冷却、限流、不认得的地图（含继承来的名字）、"离开旧图"的规则、没有菜园的地图不带菜园、存档带地图。
// 服务器这一半（start({ maps })）：不同地图的人互相看不到（join / move / state / 事件 / 远处人群都不跨图），人数照旧是全寺的、对的；
// 来回传送；传送那一刻正好一批名单在 worker 上算、一批排着，也不会漏到旧图；重连、重启回到原来那张图。
import './_static-cache.js'; // 起服务器的共用压好的静态档
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { Room, approachPoint, nearObject, walkable, findPath } from '../shared/room.js';
import { WORLD, GO_MS, PROTOCOL } from '../shared/rules.js';
import { buildWorld } from '../shared/world.js';
import { buildBamboo, BAMBOO_ID } from '../shared/bamboo.js';
import { cushionLayout, cushionAt, CUSHION_RADIUS } from '../shared/cushions.js';
import { applyCrowd } from '../shared/crowd.js';
import { decode } from '../shared/wire.js';
import { Interest } from '../server/interest.js';
import { start } from '../server/main.js';

const tok = (s) => (s + 'abcdefghijklmnopqrstuvwxyz').slice(0, 24);
const BAMBOO = buildBamboo();
function setup() {
  const clock = { t: Date.UTC(2026, 11, 2, 10, 0, 0) };
  let seed = 11;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const room = new Room({ now: () => clock.t, rand, maps: { nalanda: WORLD, bamboo: BAMBOO } });
  const join = (s) => room.join(tok(s)).person;
  const place = (p, pt) => { p.x = p.dx = pt.x; p.z = p.dz = pt.z; p.mt = clock.t; };
  return { room, clock, join, place };
}
const atGate = (w = WORLD) => approachPoint(Object.keys(w.objects).find((k) => w.objects[k].to), w.spawn, w);

// ---------- 地图 ----------
test('那烂陀寺的入口 toBamboo：院落数 0–12 都在山门内、从山门走得到；竹林精舍的入口回那烂陀寺', () => {
  for (let courts = 0; courts <= 12; courts++) {
    const w = buildWorld({ courts }), o = w.objects.toBamboo;
    assert.equal(o.to, BAMBOO_ID, `${courts} 座：to`);
    const at = approachPoint('toBamboo', w.spawn, w);
    assert.ok(at && nearObject('toBamboo', at, w), `${courts} 座：站得到入口旁边`);
    assert.ok(findPath(w.spawn, at, w), `${courts} 座：从山门走得到`);
  }
  assert.equal(BAMBOO.objects.toNalanda.to, 'nalanda');
  assert.ok(walkable(BAMBOO.spawn.x, BAMBOO.spawn.z, BAMBOO));
});

// ---------- Room ----------
test('go：不认得的地图（含 __proto__、constructor 这类继承来的名字）、同一张图、没站在入口旁边、冷却、礼拜中都不走', () => {
  const { room, clock, join, place } = setup();
  const a = join('ga');
  place(a, atGate());
  for (const bad of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'nope', 'nalanda', 7, null, undefined, {}]) {
    assert.deepEqual(room.go(a.id, bad).reply, [{ t: 'no', a: 'go', reason: 'target' }], String(bad));
    assert.equal(a.map, 'nalanda');
  }
  place(a, WORLD.spawn);
  if (!nearObject('toBamboo', WORLD.spawn)) assert.equal(room.go(a.id, 'bamboo').reply[0].reason, 'far');
  place(a, { x: 0, z: WORLD.zones.avenue.z0 + 2 });
  assert.equal(room.go(a.id, 'bamboo').reply[0].reason, 'far', '离入口远');
  place(a, atGate());
  a.act = { a: 'worship', t0: clock.t };
  assert.equal(room.go(a.id, 'bamboo').reply[0].reason, 'worship');
  a.act = null;
  let asked = 0;
  assert.deepEqual(room.go(a.id, 'bamboo', () => { asked++; return 450; }).reply, [{ t: 'no', a: 'go', reason: 'busy', wait: 450 }], '山门的令牌桶拿不到：busy，带要等多久');
  assert.equal(a.map, 'nalanda'); assert.equal(asked, 1);
  const r = room.go(a.id, 'bamboo');
  assert.deepEqual(r, { reply: [], from: 'nalanda' });
  assert.equal(a.map, 'bamboo');
  assert.ok(walkable(a.x, a.z, BAMBOO) && Math.hypot(a.x - BAMBOO.spawn.x, a.z - BAMBOO.spawn.z) <= BAMBOO.spawn.r * Math.SQRT2 + 0.01, '在竹林精舍的到达点');
  place(a, atGate(BAMBOO));
  const cd = room.go(a.id, 'nalanda').reply[0];
  assert.equal(cd.reason, 'cooldown'); assert.ok(cd.wait > 0 && cd.wait <= GO_MS);
  clock.t += GO_MS;
  assert.equal(room.go(a.id, 'nalanda').from, 'bamboo'); assert.equal(a.map, 'nalanda');
});

test('go：起身放掉蒲团（别人坐得下）、挑着的水和抱着的砖放回（缸、工地不变）、动作结束；别的图的人看不到、不能鞠躬', () => {
  const { room, clock, join, place } = setup();
  const a = join('ca'), b = join('cb');
  const c = cushionLayout(WORLD).find((r) => r.id === 'hall').points[0];
  place(a, c); room.setState(a.id, { sitting: true });
  assert.equal(room.maps.nalanda.cushions.get(a.cushion), a.id);
  place(a, atGate()); // 测试直接搬到入口（真的走过去是先起身）
  a.carry = 2; a.brick = 1; a.act = { a: 'bow', t0: clock.t, to: b.id };
  const tank = room.maps.nalanda.garden.tank, bricks = room.maps.nalanda.bricks.count;
  assert.equal(room.go(a.id, 'bamboo').from, 'nalanda');
  assert.equal(a.sitting, false); assert.equal(a.cushion, null); assert.equal(a.carry, 0); assert.equal(a.brick, 0); assert.equal(a.act, null);
  assert.equal(room.maps.nalanda.cushions.size, 0, '蒲团放掉了');
  place(b, c);
  assert.deepEqual(room.setState(b.id, { sitting: true }).reply, [{ t: 'ok', a: 'state', sitting: true }], '原来的蒲团别人坐得下');
  assert.equal(room.maps.nalanda.garden.tank, tank); assert.equal(room.maps.nalanda.bricks.count, bricks, '水和砖没有凭空进缸、进工地');
  place(b, { x: a.x, z: a.z }); clock.t += 60_000;
  assert.equal(room.act(b.id, 'bow', { to: a.id }).reply[0]?.reason, 'target', '别的图的人：不能鞠躬');
  assert.equal(room.presentCount(), 2, '全寺人数不变');
});

// ---------- 竹林禅修场的蒲团（#511，维护者 2026-12-03） ----------
test('竹林禅修场的蒲团：开放场地（不是 AOI 房间）、在禅修场里、面向佛像、留中轴走道、不铺满；都站得上、从到达点走得到、不碰障碍', () => {
  assert.deepEqual(BAMBOO.regions, {}, '竹林照旧没有 AOI 房间');
  const layout = cushionLayout(BAMBOO);
  assert.equal(layout.length, 1);
  const [f] = layout, A = BAMBOO.zones.assembly;
  assert.equal(f.id, 'meditation'); assert.equal(f.open, true);
  assert.equal(f.points.length, 96);
  const keys = new Set();
  for (const p of f.points) {
    assert.equal(p.room, 'meditation');
    assert.ok(p.x > A.x0 && p.x < A.x1 && p.z > A.z0 && p.z < A.z1, `在禅修场里 ${p.key}`);
    assert.ok(Math.abs(p.x) >= 3 - 1e-9, '中轴留走道');
    assert.ok(p.z <= -25, '南边到池亭那一段留空');
    assert.ok(Math.sin(p.yaw) * (0 - p.x) + Math.cos(p.yaw) * (-48 - p.z) > 0, '面向佛像亭');
    assert.ok(!keys.has(p.key)); keys.add(p.key);
    assert.ok(walkable(p.x, p.z, BAMBOO));
    const legs = findPath(BAMBOO.spawn, p, BAMBOO); assert.ok(legs, `走得到 ${p.key}`);
    assert.ok(Math.hypot(legs.at(-1).x - p.x, legs.at(-1).z - p.z) <= 0.011, '寻路的终点就是蒲团');
    for (const poly of Object.values(BAMBOO.blocks)) {
      const xs = poly.map((q) => q[0]), zs = poly.map((q) => q[1]), m = CUSHION_RADIUS + 0.29;
      assert.ok(p.x <= Math.min(...xs) - m || p.x >= Math.max(...xs) + m || p.z <= Math.min(...zs) - m || p.z >= Math.max(...zs) + m, `不碰障碍 ${p.key}`);
    }
  }
  assert.equal(new Set(f.points.map((p) => p.yaw.toFixed(6))).size, 1, '朝向一样');
  const area = (A.x1 - A.x0) * (A.z1 - A.z0), used = (f.w + 2) * (f.d + 2);
  assert.ok(used < area * 0.5, `不铺满禅修场（用了 ${used.toFixed(0)} / ${area.toFixed(0)} 平方米）`);
  assert.equal(cushionAt(BAMBOO, f.points[0].x, f.points[0].z), f.points[0]);
  assert.equal(cushionAt(WORLD, f.points[0].x, f.points[0].z), null, '那烂陀寺查不到竹林的蒲团');
});

test('竹林禅修场的蒲团：坐下就占着、别人回 taken、起身和传送走都放掉；重启照原样重建；那烂陀寺的蒲团不受影响', () => {
  const { room, clock, join, place } = setup();
  const [c1, c2] = cushionLayout(BAMBOO)[0].points;
  const a = join('ba'), b = join('bb'), n = join('bn');
  for (const p of [a, b]) { place(p, atGate()); assert.equal(room.go(p.id, 'bamboo').from, 'nalanda'); assert.equal(p.map, 'bamboo'); }
  place(a, c1); place(b, c1);
  assert.deepEqual(room.setState(a.id, { sitting: true }).reply, [{ t: 'ok', a: 'state', sitting: true }]);
  assert.equal(room.maps.bamboo.cushions.get(c1.key), a.id); assert.equal(a.cushion, c1.key);
  assert.equal(room.setState(b.id, { sitting: true }).reply[0].reason, 'taken', '一个蒲团一个人');
  place(b, c2);
  assert.deepEqual(room.setState(b.id, { sitting: true }).reply, [{ t: 'ok', a: 'state', sitting: true }], '别的蒲团坐得下');
  assert.equal(room.maps.nalanda.cushions.size, 0, '那烂陀寺的蒲团没被占');
  const h = cushionLayout(WORLD).find((r) => r.id === 'hall').points[0];
  place(n, h); room.setState(n.id, { sitting: true });
  assert.equal(room.maps.nalanda.cushions.get(h.key), n.id);
  // 重启：照谁坐在哪个蒲团重建（两张图各自的）
  const saved = JSON.parse(JSON.stringify(room.toJSON()));
  const r2 = new Room({ now: () => clock.t, maps: { nalanda: WORLD, bamboo: BAMBOO } });
  r2.restore(saved);
  assert.equal(r2.maps.bamboo.cushions.get(c1.key), a.id); assert.equal(r2.maps.bamboo.cushions.get(c2.key), b.id);
  assert.equal(r2.maps.nalanda.cushions.get(h.key), n.id);
  // 起身放掉；传送走也放掉
  room.setState(b.id, { sitting: false });
  assert.equal(room.maps.bamboo.cushions.has(c2.key), false);
  place(a, atGate(BAMBOO)); clock.t += GO_MS + 1;
  assert.equal(room.go(a.id, 'nalanda').from, 'bamboo');
  assert.equal(a.cushion, null); assert.equal(room.maps.bamboo.cushions.size, 0, '传送走就放掉');
});

test('没有菜园、落叶、工地的地图：不建那些状态，快照、存档都不带；那里做菜园、扫地、搬砖如实拒绝', () => {
  const { room, clock, join, place } = setup();
  const a = join('na'), b = join('nb');
  const M = room.maps.bamboo;
  assert.equal(M.garden, null); assert.equal(M.leaves, null); assert.equal(M.bricks, null);
  assert.ok(room.maps.nalanda.garden && room.maps.nalanda.leaves && room.maps.nalanda.bricks);
  place(a, atGate()); room.go(a.id, 'bamboo');
  const sa = room.snapshot(a.id), sb = room.snapshot(b.id);
  assert.equal(sa.map, 'bamboo'); assert.equal(sb.map, 'nalanda');
  assert.ok(!('garden' in sa) && !('leaves' in sa) && !('bricks' in sa), '竹林精舍的快照不带菜园、落叶、砖');
  assert.ok('garden' in sb && 'leaves' in sb && 'bricks' in sb);
  assert.deepEqual(sa.people.map((p) => p.id), [a.id]); assert.deepEqual(sb.people.map((p) => p.id), [b.id]);
  clock.t += 10_000;
  assert.equal(room.act(a.id, 'garden', { n: 0, s: 0 }).reply[0].reason, 'target');
  assert.equal(room.act(a.id, 'sweep', { n: 0, s: 1 }).reply[0].reason, 'target');
  assert.equal(room.act(a.id, 'water').reply[0].reason, 'far');
  assert.equal(room.act(a.id, 'brick').reply[0].reason, 'far');
  const saved = JSON.parse(JSON.stringify(room.toJSON()));
  assert.deepEqual(Object.keys(saved.maps.bamboo), ['offerings']);
  const r2 = new Room({ now: () => clock.t, maps: { nalanda: WORLD, bamboo: BAMBOO } });
  r2.restore(saved);
  assert.equal(r2.people.get(a.id).map, 'bamboo', '存档带地图：重启回到竹林精舍'); assert.equal(r2.maps.bamboo.garden, null);
});

// ---------- 服务器 ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// 等条件成立，不猜要睡多久（机器忙时服务器的计时器会晚很多）
async function until(ok, what, ms = 15_000) { for (const end = Date.now() + ms; !ok();) { if (Date.now() > end) assert.fail(`等不到：${what}`); await sleep(5); } }
const made = [];
const tmp = (p) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), p)); made.push(d); return d; };
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
async function boot(extra = {}) {
  const a = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: tmp('js-travel-'), ...extra });
  await new Promise((r) => a.server.once('listening', r));
  return a;
}
let ipN = 0;
function client(port, token = tok('t' + Math.random().toString(36).slice(2))) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { 'X-Forwarded-For': `10.9.${(ipN >> 8) & 255}.${ipN++ & 255}` } });
  const msgs = [], waiters = [];
  ws.on('message', (d, bin) => { for (const m of decode(d, bin)) { msgs.push(m); for (const w of [...waiters]) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.res(m); } } });
  ws.on('error', () => {});
  ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token })));
  const c = {
    ws, msgs, token,
    next(pred, ms = 3000, from = 0) { const hit = msgs.slice(from).find(pred); if (hit) return Promise.resolve(hit); return new Promise((res, rej) => { const w = { pred, res }; waiters.push(w); setTimeout(() => rej(new Error('timeout waiting')), ms); }); },
    send(o) { ws.send(JSON.stringify(o)); },
    // 已经关了（例如同一个 token 另开分页，被服务器 bye:replaced 关掉）就不用等 close 事件，不然会一直等
    close() { if (ws.readyState === WebSocket.CLOSED) return Promise.resolve(); ws.close(); return new Promise((r) => ws.once('close', r)); },
  };
  return c;
}
// 测试直接把人搬到某个地方（真的访客是一段一段走过去）
const put = (app, id, pt) => { const p = app.room.people.get(id); p.x = p.dx = pt.x; p.z = p.dz = pt.z; p.mt = app.room.now(); };
// 每张图的兴趣范围里（近处、名单外两层、反查表、索引）只有这张图的人
function isolated(app) {
  for (const m of app.maps.values()) {
    const here = (id) => app.room.people.get(id)?.map === m.id;
    const I = m.interest;
    for (const id of I.pos.keys()) assert.ok(here(id), `${m.id} 的索引里有别的图的 ${id}`);
    for (const l of [0, 1, 2]) for (const [v, S] of I.layers[l]) { assert.ok(here(v), `${m.id} 第 ${l} 层的观看者 ${v} 不在这张图`); for (const id of S) assert.ok(here(id), `${m.id}：${v} 第 ${l} 层看得到别的图的 ${id}`); }
    for (const [id, vs] of I.watchers) { assert.ok(here(id), `${m.id} 的反查表有别的图的 ${id}`); for (const v of vs) assert.ok(here(v)); }
  }
}
// 一个人收到的远处人群（快照的完整一份 + 之后的变化）加起来是几个人
function crowdTotal(c, from) {
  const cells = new Map();
  for (const m of c.msgs.slice(from)) {
    if (m.t === 'snapshot' && m.crowd) { cells.clear(); applyCrowd(cells, m.crowd.c); }
    else if (m.t === 'crowd') { if (m.full) cells.clear(); applyCrowd(cells, m.c); }
  }
  return [...cells.values()].reduce((n, x) => n + x[2], 0);
}

test('服务器：传送到竹林精舍、再回来；不同地图的人互相看不到（join / move / state / 钟声 / 远处人群都不跨图），人数照旧是全寺的', async () => {
  const app = await boot({ INTEREST_MS: '100', CROWD_MS: '100', AOI_WORKER: 'off' });
  const port = app.server.address().port;
  const a = client(port), b = client(port), c = client(port);
  try {
    const [sa, sb, sc] = await Promise.all([a, b, c].map((x) => x.next((m) => m.t === 'snapshot')));
    assert.equal(sa.map, 'nalanda');
    if (!sb.people.some((p) => p.id === sa.you)) await b.next((m) => m.t === 'ev' && m.a === 'join' && m.p.id === sa.you); // 同一张图：看得到
    // a 走到入口（测试直接搬过去）传送；b 收到 a 的 leave，a 收到竹林精舍的快照（只有自己）
    put(app, sa.you, atGate());
    const at = a.msgs.length, bt = b.msgs.length;
    a.send({ t: 'go', map: 'bamboo' });
    const s2 = await a.next((m) => m.t === 'snapshot', 3000, at);
    const a2 = a.msgs.indexOf(s2); // 传送以后：快照之前的是他还在那烂陀寺时排着的（发送队列照顺序送），快照之后的才是竹林精舍的
    assert.equal(s2.map, 'bamboo'); assert.deepEqual(s2.people.map((p) => p.id), [sa.you]); assert.equal(s2.count, 3, '人数照旧是全寺的');
    assert.ok(!('garden' in s2) && !('leaves' in s2) && !('bricks' in s2));
    await b.next((m) => m.t === 'ev' && m.a === 'leave' && m.id === sa.you, 3000, bt);
    assert.equal(app.room.people.get(sa.you).map, 'bamboo');
    // c 也过去：a、c 在竹林精舍互相看得到，b 都看不到
    put(app, sc.you, atGate());
    c.send({ t: 'go', map: 'bamboo' });
    await c.next((m) => m.t === 'snapshot' && m.map === 'bamboo');
    await a.next((m) => m.t === 'ev' && m.a === 'join' && m.p.id === sc.you, 3000, at);
    // 竹林精舍里走动、坐下；那烂陀寺里 b 敲钟
    const bAfter = b.msgs.length;
    a.send({ t: 'move', x: BAMBOO.spawn.x + 2, z: BAMBOO.spawn.z - 2 });
    await c.next((m) => m.t === 'ev' && m.a === 'move' && m.id === sa.you);
    c.send({ t: 'state', sitting: true });
    await a.next((m) => m.t === 'ev' && m.a === 'state' && m.id === sc.you && m.sitting);
    put(app, sb.you, approachPoint('bell', WORLD.spawn));
    b.send({ t: 'do', a: 'bell' });
    await b.next((m) => m.t === 'ev' && m.a === 'bell', 3000, bAfter);
    await sleep(400); // 几次重算、几次远处人群
    const others = new Set([sa.you, sc.you]);
    const leak = b.msgs.slice(bAfter).filter((m) => m.t === 'ev' && m.a !== 'leave' && others.has(m.id ?? m.by ?? m.p?.id)); // leave：c 刚走，发送队列晚一点送到
    assert.deepEqual(leak, [], 'b 收不到竹林精舍的人的任何事件');
    assert.ok(!a.msgs.slice(a2).some((m) => m.t === 'ev' && m.a === 'bell'), '竹林精舍听不到那烂陀寺的钟（这一版钟声只给同一张图）');
    assert.deepEqual(a.msgs.slice(a2).filter((m) => m.t === 'ev' && (m.id ?? m.by ?? m.p?.id) === sb.you), [], 'a 收不到那烂陀寺的 b');
    assert.equal(crowdTotal(a, a2), 2, 'a 的远处人群只有竹林精舍的两个人');
    assert.equal(crowdTotal(b, 0), 1, 'b 的远处人群只有那烂陀寺的自己');
    isolated(app);
    const h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
    assert.equal(h.maps.bamboo.present, 2); assert.equal(h.maps.nalanda.present, 1); assert.equal(h.present, 3);
    assert.equal(h.sizes.interest.pos, 3, '兴趣范围的表是全部地图加起来');
    // 来回：a 回那烂陀寺（冷却过了），b 又看得到 a
    app.room.people.get(sa.you).last.go = 0;
    put(app, sa.you, atGate(BAMBOO));
    const bBack = b.msgs.length, aBack = a.msgs.length;
    a.send({ t: 'go', map: 'nalanda' });
    const s3 = await a.next((m) => m.t === 'snapshot' && m.map === 'nalanda', 3000, aBack);
    assert.ok(s3.people.some((p) => p.id === sb.you));
    await b.next((m) => m.t === 'ev' && m.a === 'join' && m.p.id === sa.you, 3000, bBack);
    await c.next((m) => m.t === 'ev' && m.a === 'leave' && m.id === sa.you);
    await sleep(300);
    isolated(app);
    const lastCount = (x) => { for (let i = x.msgs.length - 1; i >= 0; i--) { const m = x.msgs[i]; if (m.t === 'count') return m.n; if (m.t === 'snapshot') return m.count; } };
    for (const x of [a, b, c]) assert.equal(lastCount(x), 3, '每个人看到的全寺人数都是 3');
  } finally { await Promise.all([a, b, c].map((x) => x.close())); await app.stop(); }
});

test('服务器：go 的地图 id 是客户端给的：不认得的、继承来的名字都回 target，不传送；冷却、山门的令牌桶都管着', async () => {
  const app = await boot({ AOI_WORKER: 'off', JOIN_RATE: '1' }); // 每秒放一个：入寺用掉了，马上传送就拿不到
  const port = app.server.address().port;
  const a = client(port);
  try {
    const sa = await a.next((m) => m.t === 'snapshot');
    put(app, sa.you, atGate());
    for (const bad of ['__proto__', 'constructor', 'toString', 'valueOf', 'nalanda', '', 5, null, ['bamboo'], { bamboo: 1 }]) {
      const n = a.msgs.length;
      a.send({ t: 'go', map: bad });
      const no = await a.next((m) => m.t === 'no' && m.a === 'go', 2000, n);
      assert.equal(no.reason, 'target', JSON.stringify(bad));
    }
    assert.equal(app.room.people.get(sa.you).map, 'nalanda');
    let n = a.msgs.length;
    a.send({ t: 'go', map: 'bamboo' });
    const busy = await a.next((m) => m.t === 'no' && m.a === 'go', 2000, n);
    assert.equal(busy.reason, 'busy'); assert.ok(busy.wait > 0 && busy.wait <= 1000, `wait ${busy.wait}`);
    await sleep(busy.wait + 50);
    a.send({ t: 'go', map: 'bamboo' });
    assert.equal((await a.next((m) => m.t === 'snapshot' && m.map === 'bamboo')).you, sa.you);
    put(app, sa.you, atGate(BAMBOO));
    n = a.msgs.length;
    a.send({ t: 'go', map: 'nalanda' });
    assert.equal((await a.next((m) => m.t === 'no' && m.a === 'go', 2000, n)).reason, 'cooldown');
  } finally { await a.close(); await app.stop(); }
});

test('服务器：山门外有人在排队时，传送让他们先进（#429 审计第 3 点）；排完了才走', async () => {
  const app = await boot({ AOI_WORKER: 'off', JOIN_RATE: '1' });
  const port = app.server.address().port;
  const a = client(port);
  const others = [];
  try {
    const sa = await a.next((m) => m.t === 'snapshot');
    put(app, sa.you, atGate());
    others.push(client(port), client(port)); // 令牌刚被 a 用掉：这两个在山门外排队
    for (let i = 0; i < 40 && app.gate().queue === 0; i++) await sleep(25);
    await sleep(1100); // 令牌桶早就补回来了，但还有人在排
    if (app.gate().queue > 0) {
      const n = a.msgs.length;
      a.send({ t: 'go', map: 'bamboo' });
      const no = await a.next((m) => m.t === 'no' && m.a === 'go', 2000, n);
      assert.equal(no.reason, 'busy', '排队的人先'); assert.ok(no.wait >= 100);
      assert.equal(app.room.people.get(sa.you).map, 'nalanda');
    }
    for (let i = 0; i < 200 && app.gate().queue > 0; i++) await sleep(25);
    let moved = false;
    for (let k = 0; k < 6 && !moved; k++) {
      await sleep(1100);
      const n = a.msgs.length;
      a.send({ t: 'go', map: 'bamboo' });
      const m = await a.next((x) => (x.t === 'snapshot' && x.map === 'bamboo') || (x.t === 'no' && x.a === 'go'), 3000, n);
      moved = m.t === 'snapshot';
    }
    assert.ok(moved, '排队的人都进来了以后就走得了');
  } finally { await Promise.all([a, ...others].map((x) => x.close())); await app.stop(); }
});

test('Room.mapCounts：每张图在场的真实人数，加起来是全寺人数；断线的不算（#414 第 4 步）', () => {
  let now = 9_000_000;
  const room = new Room({ now: () => now, maps: { nalanda: buildWorld({ courts: 4 }), bamboo: BAMBOO } });
  const a = room.join(tok('mc-a')).person, b = room.join(tok('mc-b')).person;
  room.join(tok('mc-c'));
  assert.deepEqual(room.mapCounts(), { nalanda: 3, bamboo: 0 });
  const w = room.maps.nalanda.world, at = approachPoint('toBamboo', w.spawn, w);
  b.x = b.dx = at.x; b.z = b.dz = at.z; b.mt = now; now += GO_MS + 1;
  assert.deepEqual(room.go(b.id, 'bamboo').reply, []);
  assert.deepEqual(room.mapCounts(), { nalanda: 2, bamboo: 1 });
  room.disconnect(a.id);
  assert.deepEqual(room.mapCounts(), { nalanda: 1, bamboo: 1 });
  const m = room.mapCounts(); assert.equal(m.nalanda + m.bamboo, room.presentCount());
  assert.deepEqual(room.snapshot(b.id).mc, m, '快照带 mc');
});

test('服务器：传送以后各图人数跟着变（count 的 m），全寺人数不变；快照带 mc（#414 第 4 步）', async () => {
  const app = await boot({ AOI_WORKER: 'off', 'COUNT_MS': '0' });
  const port = app.server.address().port;
  const a = client(port), b = client(port);
  try {
    const sa = await a.next((m) => m.t === 'snapshot'); await b.next((m) => m.t === 'snapshot');
    assert.ok(sa.mc && Number.isInteger(sa.mc.nalanda), '快照带 mc');
    put(app, sa.you, atGate());
    let n = b.msgs.length;
    a.send({ t: 'go', map: 'bamboo' });
    await a.next((m) => m.t === 'snapshot' && m.map === 'bamboo');
    const c = await b.next((m) => m.t === 'count' && m.m && m.m.bamboo === 1, 3000, n);
    assert.equal(c.n, 2, '全寺人数不变'); assert.equal(c.m.nalanda, 1);
  } finally { await Promise.all([a, b].map((x) => x.close())); await app.stop(); }
});

test('性质：各图人数跟着 join / disconnect / remove / go / 重连加减，随时等于扫一遍算出来的数（#432 审计第 2 点）', () => {
  let now = 10_000_000;
  const room = new Room({ now: () => now, maps: { nalanda: buildWorld({ courts: 4 }), bamboo: BAMBOO } });
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const toks = Array.from({ length: 12 }, (_, i) => tok('prop' + i));
  let prevMc = JSON.stringify(room.mapCounts()), prevV = room.mcVersion;
  for (let step = 0; step < 400; step++) {
    now += 500;
    const k = toks[(rnd() * toks.length) | 0], id = room.byToken.get(k), p = id && room.people.get(id), r = rnd();
    if (!p || r < 0.25) room.join(k);
    else if (r < 0.45) room.disconnect(p.id);
    else if (r < 0.55) room.remove(p.id);
    else if (p.online) {
      const to = p.map === 'bamboo' ? 'nalanda' : 'bamboo', w = room.maps[p.map].world;
      const at = approachPoint(Object.keys(w.objects).find((o) => w.objects[o].to === to), w.spawn, w);
      if (at) { p.x = p.dx = at.x; p.z = p.dz = at.z; p.mt = now; now += GO_MS + 1; room.go(p.id, to); }
    }
    assert.deepEqual(room.mapCounts(), room.mapCountsScan(), `第 ${step} 步`);
    const now2 = JSON.stringify(room.mapCounts());
    if (now2 !== prevMc) assert.notEqual(room.mcVersion, prevV, `第 ${step} 步：各图人数变了，版本号也要变（sendCount 只比版本号）`);
    prevMc = now2; prevV = room.mcVersion;
    const m = room.mapCounts(); assert.equal(m.nalanda + m.bamboo, room.presentCount());
  }
});

// 约 11 秒：传送有 3 秒冷却，人数的节流窗口要比它长（3.5 秒）才来得及来回；要先等上一个窗口过去，再等冷却和这个窗口
test('服务器：节流窗口里两次方向相反的传送，窗口中间拿到快照的人最后也会收到对的各图人数（#432 审计第 1 点）', async () => {
  const app = await boot({ AOI_WORKER: 'off', COUNT_MS: '3500' }); // 窗口要比传送的冷却（3 秒）长，才来得及来回
  const port = app.server.address().port;
  const tokC = tok('mc-window-c');
  const a = client(port), b = client(port), c = client(port, tokC);
  let c2;
  try {
    const sa = await a.next((m) => m.t === 'snapshot'); await b.next((m) => m.t === 'snapshot'); await c.next((m) => m.t === 'snapshot');
    await b.next((m) => m.t === 'count' && m.n === 3, 5000); // 三个人进来的人数发了（这一次开了节流窗口）
    await sleep(3700); // 等这个窗口过去：d 进来就马上广播
    const d = client(port); await d.next((m) => m.t === 'snapshot'); // d 进来：马上广播一次（窗口从这里开始），m = {nalanda: 4, bamboo: 0}
    await b.next((m) => m.t === 'count' && m.n === 4);
    put(app, sa.you, atGate());
    a.send({ t: 'go', map: 'bamboo' });
    await a.next((m) => m.t === 'snapshot' && m.map === 'bamboo');
    c2 = client(port, tokC); // 同一个 token 再开一个分页：人数不变，拿到一份 mc = {3, 1} 的快照
    const s2 = await c2.next((m) => m.t === 'snapshot');
    assert.deepEqual(s2.mc, { nalanda: 3, bamboo: 1, mountain: 0, sumeru: 0, trayastrimsa: 0, yama: 0, naga: 0, jeta: 0, tushita: 0, gijjhakuta: 0, foguang: 0, samye: 0, jingshansong: 0, nirmanarati: 0, mogao: 0, songyue: 0, sanchi: 0, ajanta: 0, toshodaiji: 0, borobudur: 0, thaiforest: 0, vimalakirti: 0, paranirmita: 0, vaidurya: 0 });
    await sleep(GO_MS + 150);
    put(app, sa.you, atGate(BAMBOO));
    a.send({ t: 'go', map: 'nalanda' });
    await a.next((m) => m.t === 'snapshot' && m.map === 'nalanda'); // 各图人数又回到广播过的 {4, 0}
    const fix = await c2.next((m) => m.t === 'count' && m.m && m.m.bamboo === 0, 5000);
    assert.deepEqual(fix.m, { nalanda: 4, bamboo: 0, mountain: 0, sumeru: 0, trayastrimsa: 0, yama: 0, naga: 0, jeta: 0, tushita: 0, gijjhakuta: 0, foguang: 0, samye: 0, jingshansong: 0, nirmanarati: 0, mogao: 0, songyue: 0, sanchi: 0, ajanta: 0, toshodaiji: 0, borobudur: 0, thaiforest: 0, vimalakirti: 0, paranirmita: 0, vaidurya: 0 }, '窗口中间拿到快照的人也收到对的数');
    d.close();
  } finally { await Promise.all([a, b, c, c2].filter(Boolean).map((x) => x.close())); await app.stop(); }
});

test('服务器：传送后断线重连、重启，都回到原来那张图（存档带地图）', async () => {
  const dir = tmp('js-travel-restart-');
  let app = await boot({ AOI_WORKER: 'off', DATA_DIR: dir });
  const token = tok('travel-restart');
  let a = client(app.server.address().port, token);
  try {
    const sa = await a.next((m) => m.t === 'snapshot');
    put(app, sa.you, atGate());
    a.send({ t: 'go', map: 'bamboo' });
    await a.next((m) => m.t === 'snapshot' && m.map === 'bamboo');
    await a.close();
    a = client(app.server.address().port, token);
    const back = await a.next((m) => m.t === 'snapshot');
    assert.equal(back.you, sa.you); assert.equal(back.map, 'bamboo', '宽限期内回来：还在竹林精舍');
    await a.close();
    await app.stop();
    app = await boot({ AOI_WORKER: 'off', DATA_DIR: dir });
    a = client(app.server.address().port, token);
    const again = await a.next((m) => m.t === 'snapshot');
    assert.equal(again.you, sa.you); assert.equal(again.map, 'bamboo', '重启以后：还在竹林精舍');
  } finally { await a.close(); await app.stop(); }
});

// 假的 worker（和 test/aoi.test.js 的一样）：什么时候回由测试决定
function fakeWorker(opts, log) {
  const it = new Interest({ ...structuredClone(opts), reverse: false }), on = {}, queue = [];
  return {
    it, queue,
    on(ev, f) { on[ev] = f; },
    postMessage(msg) {
      const m = structuredClone(msg); log.push(m);
      queue.push(() => { it.replay(m.ops); const diffs = m.viewers.length ? it.update(m.viewers, m.now) : []; return structuredClone({ seq: m.seq, diffs, n: m.viewers.length, skipped: 0, ms: 0 }); });
    },
    deliver(n = Infinity) { while (n-- > 0 && queue.length) on.message(queue.shift()()); },
    terminate() {}, removeAllListeners() {},
  };
}

test('服务器：传送那一刻那烂陀寺正好一批名单在 worker 上算、一批排着：结果回来以后旧图的人不会看到他、他也不会拿到旧图的名单', async () => {
  const W = new Map(), logs = new Map();
  const app = await boot({ INTEREST_MS: '100', CROWD_MS: '0', aoiTimeoutMs: Infinity, aoiSpawn: (id, opts) => { const log = []; logs.set(id, log); const w = fakeWorker(opts, log); W.set(id, w); return w; } });
  const port = app.server.address().port, wn = () => W.get('nalanda'), log = () => logs.get('nalanda');
  const b = client(port);
  try {
    const sb = await b.next((m) => m.t === 'snapshot');
    const a = client(port);
    const sa = await a.next((m) => m.t === 'snapshot');
    // a 进来之前送出的批次先回掉，直到在途的那一批是 a 放进索引以后送的（副本照它算的名单里有 a）
    const hasA = (m) => m?.ops.some((o) => o[0] === 'p' && o[1] === sa.you);
    await until(() => { if (hasA(log().at(-1)) && wn().queue.length) return true; wn().deliver(1); return false; }, '有一批在途，是 a 进来以后送的');
    assert.equal(wn().queue.length, 1);
    // 在途的回不来，之后轮到的都排着：等到 a、b 两个人都排进去
    const aoi = app.maps.get('nalanda').aoi, refresh = aoi.refresh, asked = new Set();
    aoi.refresh = (viewers, now) => { for (const v of viewers) asked.add(v); return refresh(viewers, now); };
    await until(() => asked.has(sa.you) && asked.has(sb.you), 'a、b 的那一批都轮过、排着');
    put(app, sa.you, atGate());
    const bt = b.msgs.length, sent = log().length;
    a.send({ t: 'go', map: 'bamboo' });
    await a.next((m) => m.t === 'snapshot' && m.map === 'bamboo');
    const at = a.msgs.length;
    wn().deliver(); // 在途的回来，排着的接着送、也回来
    assert.ok(log().length > sent, '排着的那一批在传送以后才送出');
    for (const m of log().slice(sent)) assert.ok(!m.viewers.includes(sa.you), '排着的那一批不拿已经去了别的图的 a 去那烂陀寺重算');
    // 传送以后，b 在那烂陀寺、a 在竹林精舍都再重算过两次
    const redone = (l, v, from = 0) => l.slice(from).filter((m) => m.viewers.includes(v)).length >= 2, sent2 = log().length;
    await until(() => { wn().deliver(); W.get('bamboo')?.deliver(); return redone(log(), sb.you, sent2) && redone(logs.get('bamboo') || [], sa.you); }, '传送以后两张图都再重算过两次');
    await sleep(40); // 下面要证明「没有收到」：给送出的一点时间
    // 在途那一批里 b 本来会看到 a（enter）：a 已经走了，不加；之后也不会有（b 原来没看到 a，所以也不用 leave）
    const aboutA = b.msgs.slice(bt).filter((m) => m.t === 'ev' && (m.id ?? m.p?.id ?? m.by) === sa.you);
    assert.ok(aboutA.every((m) => m.a === 'leave'), `传送以后 b 收到 a 的：${aboutA.map((m) => m.a)}`);
    assert.ok(!app.maps.get('nalanda').interest.everyone(sb.you).has(sa.you));
    assert.ok(!a.msgs.slice(at).some((m) => m.t === 'ev' && m.a === 'join' && m.p.id === sb.you), 'a 在竹林精舍收不到那烂陀寺的 b');
    isolated(app);
    a.ws.close();
  } finally { b.ws.close(); await app.stop(); }
});

test('性质测试：两张图、随机走动和传送十几轮（名单在 worker 上算），每一轮：没有人的三层名单里有另一张图的人，各图人数加起来等于在场人数', async () => {
  const app = await boot({ INTEREST_MS: '100', CROWD_MS: '100' });
  const port = app.server.address().port;
  const cs = Array.from({ length: 12 }, () => client(port));
  let seed = 5; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  try {
    const ids = (await Promise.all(cs.map((x) => x.next((m) => m.t === 'snapshot')))).map((s) => s.you);
    for (let round = 0; round < 15; round++) {
      for (let i = 0; i < cs.length; i++) {
        const p = app.room.people.get(ids[i]), w = p.map === 'bamboo' ? BAMBOO : WORLD;
        if (R() < 0.3) { p.last.go = 0; put(app, ids[i], atGate(w)); cs[i].send({ t: 'go', map: p.map === 'bamboo' ? 'nalanda' : 'bamboo' }); }
        else if (R() < 0.5) { const at = p.map === 'bamboo' ? { x: (R() - 0.5) * 30, z: (R() - 0.5) * 30 } : { x: (R() - 0.5) * 12, z: w.spawn.z - 2 - R() * 20 }; if (walkable(at.x, at.z, w)) cs[i].send({ t: 'move', x: at.x, z: at.z }); }
      }
      await sleep(60 + R() * 80);
      isolated(app);
      const h = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
      assert.equal(h.maps.nalanda.present + h.maps.bamboo.present, h.present, `第 ${round} 轮：各图人数加起来等于在场人数`);
      assert.equal(h.present, cs.length);
    }
    // 每个人画面上的人（最后一份快照 + 之后的 join − leave）都在他现在那张图上
    await sleep(400);
    for (let i = 0; i < cs.length; i++) {
      const msgs = cs[i].msgs, k = msgs.findLastIndex((m) => m.t === 'snapshot'), mine = app.room.people.get(ids[i]).map;
      assert.equal(msgs[k].map, mine, JSON.stringify(msgs.filter((m) => m.t === 'snapshot' || m.t === 'no' || m.t === 'bye').map((m) => [m.t, m.map, m.a, m.reason])));
      const view = new Set(msgs[k].people.map((p) => p.id));
      for (const m of msgs.slice(k + 1)) if (m.t === 'ev' && m.a === 'join') view.add(m.p.id); else if (m.t === 'ev' && m.a === 'leave') view.delete(m.id);
      for (const id of view) assert.equal(app.room.people.get(id)?.map, mine, `${ids[i]} 在 ${mine} 的画面上有别的图的 ${id}`);
    }
  } finally { await Promise.all(cs.map((x) => x.close())); await app.stop(); }
});

test('山水寺院的直达事件保留站名，同图双方都按服务器坐标落脚', async () => {
  const app = await boot({ INTEREST_MS: '100', AOI_WORKER: 'off' });
  const port = app.server.address().port;
  const a = client(port), b = client(port);
  try {
    const gate = approachPoint('toMountain', WORLD.spawn, WORLD);
    for (const visitor of [a, b]) {
      const initial = await visitor.next(m => m.t === 'snapshot');
      put(app, initial.you, gate);
      visitor.send({ t: 'go', map: 'mountain' });
      await visitor.next(m => m.t === 'snapshot' && m.map === 'mountain');
    }
    const id = a.msgs.find(m => m.t === 'snapshot').you;
    a.send({ t: 'move', visit: 'grove', x: 999, z: 999 });
    const moves = await Promise.all([a, b].map(visitor =>
      visitor.next(m => m.t === 'ev' && m.a === 'move' && m.id === id)));
    for (const m of moves) assert.deepEqual([m.visit, m.x, m.z], ['grove', 44, 12]);
    assert.deepEqual(app.room.where(id), { x: 44, z: 12 });
    isolated(app);
  } finally { await Promise.all([a.close(), b.close()]); await app.stop(); }
});

test('一张图只有 3 个人、另一张图 30 个人：那 3 个人的名单只有彼此，重算几次只算几十次距离（不会扫到另一张图去）', async () => {
  // 33 次入寺和随后的 3 次换图共享山门额度。给这项名单测试留足 40 次，限流另有测试。
  const app = await boot({ INTEREST_MS: '100', CROWD_MS: '0', AOI_WORKER: 'off', JOIN_RATE: '400', JOIN_BURST_MS: '100' });
  const port = app.server.address().port;
  const cs = Array.from({ length: 33 }, () => client(port));
  try {
    const ids = (await Promise.all(cs.map((x) => x.next((m) => m.t === 'snapshot')))).map((s) => s.you);
    for (let i = 0; i < 3; i++) {
      put(app, ids[i], atGate()); const n = cs[i].msgs.length;
      cs[i].send({ t: 'go', map: 'bamboo' });
      await cs[i].next((m) => m.t === 'snapshot' && m.map === 'bamboo', 3000, n);
    }
    await sleep(250);
    const I = app.maps.get('bamboo').interest, c0 = I.stats.checked;
    await sleep(300); // 三次重算
    assert.ok(I.stats.checked - c0 < 100, `竹林精舍重算的距离次数 ${I.stats.checked - c0}`);
    for (let i = 0; i < 3; i++) assert.deepEqual([...I.everyone(ids[i]).keys()].sort(), ids.slice(0, 3).filter((x) => x !== ids[i]).sort());
    isolated(app);
  } finally { await Promise.all(cs.map((x) => x.close())); await app.stop(); }
});
