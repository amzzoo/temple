// 须弥山 ⇄ 忉利天（#673）：走到尽头换图、落在来的那个入口、同图互见、没有人的地图不开 worker
import './_static-cache.js'; // 起服务器的共用压好的静态档
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { Room, edgeAt, nearObject, walkable, findPath } from '../shared/room.js';
import { PROTOCOL } from '../shared/rules.js';
import { buildSumeru } from '../shared/sumeru.js';
import { buildTrayastrimsa } from '../shared/trayastrimsa.js';
import { buildYama } from '../shared/yama.js';
import { buildTushita } from '../shared/tushita.js';
import { buildNirmanarati } from '../shared/nirmanarati.js';
import { buildNaga } from '../shared/naga.js';
import { buildJeta } from '../shared/jeta.js';
import { buildBamboo } from '../shared/bamboo.js';
import { buildGijjhakuta, elevation as peak } from '../shared/gijjhakuta.js';
import { decode } from '../shared/wire.js';
import { start } from '../server/main.js';

const S = buildSumeru(), T = buildTrayastrimsa();
const EDGE = { sumeru: { x: 0, z: -495 }, trayastrimsa: { x: 0, z: 211 } };

test('尽头走得到、走进去才触发；两边的落脚点都不在触发范围里（不会来回弹）', () => {
  for (const [w, from, key] of [[S, EDGE.sumeru, 'toTrayastrimsa'], [T, EDGE.trayastrimsa, 'toSumeru']]) {
    assert.ok(walkable(from.x, from.z, w)); assert.ok(findPath(w.spawn, from, w));
    assert.equal(edgeAt(from, w), key); assert.ok(nearObject(key, from, w));
  }
  for (const [w, s] of [[S, S.spawn], [S, S.arrive.trayastrimsa], [T, T.spawn]])
    for (let a = 0; a < 6.28; a += 0.2) {
      const p = { x: s.x + s.r * 1.42 * Math.cos(a), z: s.z + s.r * 1.42 * Math.sin(a) };
      assert.ok(walkable(p.x, p.z, w)); assert.equal(edgeAt(p, w), null);
    }
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function client(port, n) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { 'X-Forwarded-For': `10.8.0.${n}` } });
  const msgs = [], waiters = [];
  ws.on('message', (d, bin) => { for (const m of decode(d, bin)) { msgs.push(m); for (const w of [...waiters]) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.res(m); } } });
  ws.on('error', () => {});
  ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: `heaven${n}abcdefghijklmnopqrstuvwxyz`.slice(0, 24) })));
  return {
    msgs, send: (o) => ws.send(JSON.stringify(o)),
    next(pred, from = 0) { const hit = msgs.slice(from).find(pred); return hit ? Promise.resolve(hit) : new Promise((res, rej) => { waiters.push({ pred, res }); setTimeout(() => rej(new Error('等不到')), 8000).unref(); }); },
    close: () => new Promise((r) => { ws.once('close', r); ws.close(); }),
  };
}

test('贴着路边直走也碰得到入口（#673 Codex）', () => {
  for (const x of [-9.9, -3.8, 0, 3.8, 9.9]) assert.equal(edgeAt({ x, z: -495.5 }, S), 'toTrayastrimsa', `x=${x}`);
  for (const x of [-7.9, 0, 7.9]) assert.equal(edgeAt({ x, z: 211.5 }, T), 'toSumeru', `x=${x}`);
  assert.ok(!nearObject('toTrayastrimsa', { x: 0, z: -129 }, S));
});

test('刚到就掉头：冷却照旧挡，照服务器回的 wait 再送一次就过（#673 Codex）', () => {
  const clock = { t: Date.UTC(2026, 11, 30) }, room = new Room({ now: () => clock.t, maps: { sumeru: S, trayastrimsa: T } });
  const p = room.join('heavenabcdefghijklmnopqr').person, at = (pt) => { p.x = p.dx = pt.x; p.z = p.dz = pt.z; p.mt = clock.t; };
  p.map = 'sumeru'; at(EDGE.sumeru); assert.equal(room.go(p.id, 'trayastrimsa').from, 'sumeru');
  clock.t += 1500; at(EDGE.trayastrimsa);
  const no = room.go(p.id, 'sumeru').reply[0]; assert.equal(no.reason, 'cooldown'); assert.ok(no.wait > 0 && no.wait <= 3000);
  clock.t += no.wait; assert.equal(room.go(p.id, 'sumeru').from, 'trayastrimsa');
});

test('服务器：上去、回来都落在对的入口，同图互见；没有人的地图不开 worker，空了就停，再来照样算得对', async () => {
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', INTEREST_MS: '100', CROWD_MS: '0', AOI_IDLE_MS: '300', DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'js-heaven-')) });
  await new Promise((r) => app.server.once('listening', r));
  const port = app.server.address().port, aoi = (id) => app.maps.get(id), objs = app.room.maps.nalanda.world.objects;
  // 人间到须弥山脚的路还没定（#679）：测试自己放一个入口
  objs.testUp = { ...app.room.maps.nalanda.world.spawn, reach: 5, to: 'sumeru' };
  const a = client(port, 1), b = client(port, 2);
  const put = (id, pt) => { const p = app.room.people.get(id); p.x = p.dx = pt.x; p.z = p.dz = pt.z; p.mt = app.room.now(); p.moves = []; p.last.go = 0; };
  const go = async (c, id, map, at) => { if (at) put(id, at); else app.room.people.get(id).last.go = 0; const n = c.msgs.length; c.send({ t: 'go', map }); await c.next((m) => m.t === 'snapshot' && m.map === map, n); return app.room.where(id); };
  const sees = async (c, id, from) => c.msgs.slice(from).some((m) => (m.t === 'snapshot' && m.people.some((p) => p.id === id)) || (m.t === 'ev' && m.a === 'join' && m.p.id === id));
  try {
    const ia = (await a.next((m) => m.t === 'snapshot')).you, ib = (await b.next((m) => m.t === 'snapshot')).you;
    for (const id of ['bamboo', 'mountain', 'sumeru', 'trayastrimsa']) assert.ok(aoi(id).idle && !aoi(id).aoi.usingWorker, id);
    assert.ok(aoi('nalanda').aoi.usingWorker);
    for (let round = 0; round < 2; round++) {
      const nb = b.msgs.length;
      await go(a, ia, 'sumeru', objs.testUp); await go(b, ib, 'sumeru', objs.testUp);
      assert.ok(aoi('sumeru').aoi.usingWorker);
      let at = await go(a, ia, 'trayastrimsa', EDGE.sumeru); assert.ok(Math.hypot(at.x, at.z - T.spawn.z) < 3);
      const nt = a.msgs.length;
      await go(b, ib, 'trayastrimsa', EDGE.sumeru);
      for (let k = 0; k < 40 && !(await sees(a, ib, nt)); k++) await sleep(50);
      assert.ok(await sees(a, ib, nt) && await sees(b, ia, nb), `第 ${round + 1} 次：天上互见`);
      at = await go(a, ia, 'sumeru', EDGE.trayastrimsa);
      assert.ok(Math.hypot(at.x, at.z - S.arrive.trayastrimsa.z) < 2, '回来落在山顶，不是海边');
      await go(b, ib, 'sumeru', EDGE.trayastrimsa);
      // 回人间：直接改回去测 worker 停掉（入口未定）
      const w = app.room.maps.sumeru.world; w.objects.testDown = { ...w.arrive.trayastrimsa, reach: 5, to: 'nalanda' };
      await go(a, ia, 'nalanda'); await go(b, ib, 'nalanda'); delete w.objects.testDown;
      for (let k = 0; k < 60 && !(aoi('sumeru').idle && aoi('trayastrimsa').idle); k++) await sleep(50);
      for (const id of ['sumeru', 'trayastrimsa']) assert.ok(aoi(id).idle && !aoi(id).aoi.usingWorker, `${id} 空了要停`);
    }
  } finally { delete objs.testUp; await Promise.all([a.close(), b.close()]); await app.stop(); }
});

test('忉利天和夜摩天：从城南走得到北边的云边，两边的带子互通，回来落在北边（#706）', () => {
  const Y = buildYama(), room = new Room({ now: () => 1e9, maps: { trayastrimsa: T, yama: Y } });
  assert.ok(findPath(T.spawn, { x: 0, z: -211 }, T)); assert.ok(findPath(Y.spawn, Y.objects.toTrayastrimsa, Y));
  assert.equal(edgeAt({ x: 0, z: -211 }, T), 'toYama'); assert.equal(edgeAt(Y.objects.toTrayastrimsa, Y), 'toTrayastrimsa');
  assert.equal(edgeAt(T.arrive.yama, T), null); assert.equal(edgeAt(Y.spawn, Y), null);
  const p = room.join('yamaabcdefghijklmnopqrs').person; p.map = 'trayastrimsa'; p.x = p.dx = 0; p.z = p.dz = -211;
  assert.equal(room.go(p.id, 'yama').from, 'trayastrimsa'); assert.ok(Math.hypot(p.x, p.z - Y.spawn.z) < 3);
});

test('夜摩天和兜率天：从最低的云走得到最北、最高的云边，两边的带子互通，回来落在北边（#716）', () => {
  const Y = buildYama(), U = buildTushita(), room = new Room({ now: () => 1e9, maps: { yama: Y, tushita: U } }), up = Y.objects.toTushita;
  assert.ok(findPath(Y.spawn, up, Y)); assert.ok(findPath(U.spawn, { x: 0, z: 245.5 }, U)); assert.ok(findPath(Y.arrive.tushita, Y.objects.toTrayastrimsa, Y));
  assert.equal(edgeAt(up, Y), 'toTushita'); assert.equal(edgeAt({ x: 0, z: 245.5 }, U), 'toYama');
  assert.equal(edgeAt(Y.arrive.tushita, Y), null); assert.equal(edgeAt(U.arrive.yama, U), null);
  const p = room.join('tushitabcdefghijklmnopq').person; p.map = 'yama'; p.x = p.dx = up.x; p.z = p.dz = up.z;
  assert.equal(room.go(p.id, 'tushita').from, 'yama'); assert.ok(Math.hypot(p.x - U.arrive.yama.x, p.z - U.arrive.yama.z) < 3);
  Object.assign(p, { x: 0, dx: 0, z: 245.5, dz: 245.5, goAt: undefined }); const back = new Room({ now: () => 2e9, maps: { tushita: U, yama: Y } }), q = back.join('tushitabcdefghijklmnopq').person; Object.assign(q, { x: 0, dx: 0, z: 245.5, dz: 245.5 });
  assert.equal(back.go(q.id, 'yama').from, 'tushita'); assert.ok(Math.hypot(q.x - Y.arrive.tushita.x, q.z - Y.arrive.tushita.z) < 3);
});

test('兜率天和化乐天：从莲花坡走得到西北的岛边，两边的带子互通，回来落在西北（#716）', () => {
  const U = buildTushita(), N = buildNirmanarati(), room = new Room({ now: () => 1e9, maps: { tushita: U, nirmanarati: N } }), { x, z } = U.objects.toNirmanarati;
  assert.ok(findPath(U.spawn, { x, z }, U)); assert.ok(findPath(N.spawn, { x: 0, z: 194.5 }, N)); assert.ok(findPath(U.arrive.nirmanarati, { x: 0, z: 245.5 }, U));
  assert.equal(edgeAt({ x, z }, U), 'toNirmanarati'); assert.equal(edgeAt({ x: 0, z: 194.5 }, N), 'toTushita'); assert.equal(edgeAt(U.arrive.nirmanarati, U), null); assert.equal(edgeAt(N.spawn, N), null);
  const p = room.join('nirmanabcdefghijklmnopq').person; Object.assign(p, { map: 'tushita', x, dx: x, z, dz: z });
  assert.equal(room.go(p.id, 'nirmanarati').from, 'tushita'); assert.ok(Math.hypot(p.x - N.arrive.tushita.x, p.z - N.arrive.tushita.z) < 3);
  const back = new Room({ now: () => 2e9, maps: { tushita: U, nirmanarati: N } }), q = back.join('nirmanabcdefghijklmnopq').person; Object.assign(q, { map: 'nirmanarati', x: 0, dx: 0, z: 194.5, dz: 194.5 });
  assert.equal(back.go(q.id, 'tushita').from, 'nirmanarati'); assert.ok(Math.hypot(q.x - U.arrive.nirmanarati.x, q.z - U.arrive.nirmanarati.z) < 3);
});

test('须弥山东岸和龙宫：走得到、带子互通、回来落在东岸（#705）', () => {
  const N = buildNaga(), room = new Room({ now: () => 1e9, maps: { sumeru: S, naga: N } });
  assert.ok(findPath(S.spawn, { x: 23.4, z: 20 }, S)); assert.ok(findPath(N.spawn, { x: 0, z: 64.2 }, N));
  assert.equal(edgeAt({ x: 23.4, z: 20 }, S), 'toNaga'); assert.equal(edgeAt({ x: 0, z: 64.2 }, N), 'toSumeru');
  assert.equal(edgeAt(S.arrive.naga, S), null); assert.equal(edgeAt(N.spawn, N), null);
  const p = room.join('nagaabcdefghijklmnopqrs').person; p.map = 'naga'; p.x = p.dx = 0; p.z = p.dz = 64.2;
  assert.equal(room.go(p.id, 'sumeru').from, 'naga'); assert.ok(Math.hypot(p.x - 18.5, p.z - 20) < 3);
});

test('竹林精舍西边和祇树给孤独园：走得到、带子互通、回来落在西边的路上，不挡中轴和回那烂陀寺的路（#715）', () => {
  const B = buildBamboo(), J = buildJeta(), room = new Room({ now: () => 1e9, maps: { bamboo: B, jeta: J } }), west = { x: -21.3, z: -7 }, east = { x: 63.2, z: 0 };
  assert.ok(findPath(B.spawn, west, B)); assert.ok(findPath(J.spawn, east, J));
  assert.equal(edgeAt(west, B), 'toJeta'); assert.equal(edgeAt(east, J), 'toBamboo');
  for (const at of [B.spawn, B.arrive.jeta, { x: 0, z: -7 }, B.objects.toNalanda]) assert.equal(edgeAt(at, B), null);
  assert.equal(edgeAt(J.spawn, J), null); assert.equal(edgeAt(J.arrive.bamboo, J), null);
  const p = room.join('jetaabcdefghijklmnopqrs').person; Object.assign(p, { map: 'bamboo', x: -21.3, dx: -21.3, z: -7, dz: -7 });
  assert.equal(room.go(p.id, 'jeta').from, 'bamboo'); assert.ok(Math.hypot(p.x - 57, p.z) < 3);
});

test('竹林精舍东边和灵鹫山：走得到、带子互通；从山脚走得到石室、山顶西端，再走回来（#730）', () => {
  const B = buildBamboo(), G = buildGijjhakuta(), room = new Room({ now: () => 1e9, maps: { bamboo: B, gijjhakuta: G } }), east = { x: 21.3, z: -7 }, foot = { x: -31.8, z: 51.8 };
  assert.ok(findPath(B.spawn, east, B)); assert.equal(edgeAt(east, B), 'toGijjhakuta'); assert.equal(edgeAt(foot, G), 'toBamboo');
  assert.equal(edgeAt(B.arrive.gijjhakuta, B), null); assert.ok(walkable(foot.x, foot.z, G));
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, x = G.spawn.x + Math.cos(a) * G.spawn.r, z = G.spawn.z + Math.sin(a) * G.spawn.r; assert.ok(walkable(x, z, G)); assert.equal(edgeAt({ x, z }, G), null); }
  assert.ok(findPath(G.spawn, foot, G)); for (const at of [{ x: 0, z: -23 }, { x: -13, z: -49 }]) { assert.ok(findPath(G.spawn, at, G)); assert.ok(findPath(at, foot, G)); }
  assert.ok(peak(-13, -49) > 40);
  const p = room.join('peakabcdefghijklmnopqrs').person; Object.assign(p, { map: 'bamboo', x: 21.3, dx: 21.3, z: -7, dz: -7 });
  assert.equal(room.go(p.id, 'gijjhakuta').from, 'bamboo'); assert.ok(Math.hypot(p.x - G.spawn.x, p.z - G.spawn.z) < 1);
});
