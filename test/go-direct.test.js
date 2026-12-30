// 网址 ?go=<地图>（#745）：hello 带 go，直接落在那一处的到达点
import './_static-cache.js'; // 起服务器的共用压好的静态档
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { Room, walkable } from '../shared/room.js';
import { PROTOCOL, GO_MS, isMap } from '../shared/rules.js';
import { buildBamboo } from '../shared/bamboo.js';
import { decode } from '../shared/wire.js';
import { helloToSend, helloOf, enterOf } from '../public/watch.js';
import { start } from '../server/main.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const boot = async (env = {}) => {
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', INTEREST_MS: '100', AOI_WORKER: 'off', DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'js-godirect-')), ...env });
  await new Promise((r) => app.server.once('listening', r)); return app;
};
const tok = (n) => `godirect${n}abcdefghijklmnopqrstuvwxyz`.slice(0, 24);
function client(app, n, hello = {}) {
  const ws = new WebSocket(`ws://127.0.0.1:${app.server.address().port}/ws`), msgs = [];
  ws.on('message', (d, bin) => msgs.push(...decode(d, bin))); ws.on('error', () => {});
  const greet = (extra) => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: tok(n), ...extra }));
  ws.on('open', () => greet(hello));
  return {
    msgs, greet,
    async next(pred, from = 0) { for (let i = 0; i < 400; i++) { const m = msgs.slice(from).find(pred); if (m) return m; await sleep(10); } throw new Error('等不到'); },
    snap() { return this.next((m) => m.t === 'snapshot'); },
    close: () => new Promise((r) => { ws.once('close', r); ws.close(); }),
  };
}
const atSpawn = (p, w) => walkable(p.x, p.z, w) && Math.abs(p.x - w.spawn.x) <= w.spawn.r + .01 && Math.abs(p.z - w.spawn.z) <= w.spawn.r + .01;

test('每张登记的地图都直接到，第一份快照就是那里；人数每图各一；浏览器也都认得', async () => {
  const app = await boot({ MAX_PER_IP: '100' }), ids = Object.keys(app.room.maps), cs = ids.map((go, i) => client(app, i, { go }));
  try {
    assert.ok(ids.length >= 10);
    const snaps = await Promise.all(cs.map((c) => c.snap()));
    ids.forEach((id, i) => {
      assert.ok(isMap(id), id); assert.equal(snaps[i].map, id);
      assert.ok(atSpawn(snaps[i].people.find((p) => p.id === snaps[i].you), app.room.maps[id].world), id);
      assert.equal(cs[i].msgs.filter((m) => m.t === 'snapshot').length, 1);
    });
    assert.deepEqual(app.room.publicMapCounts(), Object.fromEntries(ids.map((id) => [id, 1])));
    assert.deepEqual(app.room.mapCounts(), app.room.mapCountsScan()); assert.equal(app.room.presentCount(), ids.length);
  } finally { await Promise.all(cs.map((c) => c.close())); await app.stop(); }
});

test('乱写的名字照常进寺；入寺以后再送 hello 不算', async () => {
  const bad = ['nowhere', '', '__proto__', 'constructor', 5, null, ['naga'], { naga: 1 }], app = await boot(), cs = bad.map((go, i) => client(app, i, { go }));
  try {
    for (const c of cs) assert.equal((await c.snap()).map, 'nalanda');
    cs[0].greet({ go: 'naga' }); await sleep(150);
    assert.equal(app.room.mapCounts().nalanda, bad.length); assert.equal(app.room.mapCounts().naga, 0);
  } finally { await Promise.all(cs.map((c) => c.close())); await app.stop(); }
});

test('重连不带 go 留在原地；刷新带 go 的网址才送，旧图的人看到他离开，人数对', async () => {
  const app = await boot(), room = app.room, other = client(app, 1, { go: 'jeta' });
  let a = client(app, 0, { go: 'jeta' });
  try {
    const { you } = await a.snap(); await other.snap(); await other.next((m) => m.t === 'snapshot' ? m.people.some((p) => p.id === you) : m.a === 'join' && m.p.id === you);
    const p = room.people.get(you), spot = { x: p.x, z: p.z };
    await a.close(); a = client(app, 0);
    let s = await a.snap(); assert.equal(s.you, you); assert.equal(s.map, 'jeta'); assert.deepEqual({ x: p.x, z: p.z }, spot);
    await a.close(); const n = other.msgs.length; a = client(app, 0, { go: 'naga' });
    s = await a.snap(); assert.equal(s.you, you); assert.equal(s.map, 'naga'); assert.ok(atSpawn(p, room.maps.naga.world));
    await other.next((m) => m.a === 'leave' && m.id === you, n);
    assert.ok(!app.maps.get('jeta').interest.pos.has(you) && app.maps.get('naga').interest.pos.has(you));
    assert.deepEqual(room.mapCounts(), room.mapCountsScan()); assert.equal(room.presentCount(), 2); assert.equal(room.mapCounts().naga, 1);
  } finally { await a.close(); await other.close(); await app.stop(); }
});

test('山门外排队的人轮到了，照样直接到；观礼的 hello 不看 go', async () => {
  const app = await boot({ JOIN_RATE: '1' }), a = client(app, 0), b = client(app, 1, { go: 'tushita' }), w = client(app, 2, { go: 'naga', watch: true });
  try {
    await a.snap(); assert.equal((await b.snap()).map, 'tushita'); assert.ok([a, b].some((c) => c.msgs.some((m) => m.t === 'queue')));
    const s = await w.snap(); assert.ok(s.watch); assert.equal(s.map, 'nalanda'); assert.equal(app.room.presentCount(), 2);
  } finally { await Promise.all([a, b, w].map((c) => c.close())); await app.stop(); }
});

test('Room：回来的人在静坐、礼拜，或刚换过图，留在原来的地方', () => {
  const clock = { t: 1e12 }, room = new Room({ now: () => clock.t, maps: { nalanda: null, bamboo: buildBamboo() } });
  const p = room.join(tok(0)).person, back = (to) => { room.disconnect(p.id); return room.join(tok(0), 0, to); };
  p.sitting = true; assert.equal(back('bamboo').from, undefined); assert.ok(p.sitting); assert.equal(p.map, 'nalanda'); p.sitting = false;
  room.act(p.id, 'worship'); assert.ok(p.act); assert.equal(back('bamboo').from, undefined); assert.equal(p.map, 'nalanda');
  clock.t += 20_000; assert.equal(back('bamboo').from, 'nalanda'); assert.equal(p.map, 'bamboo');
  assert.equal(back('nalanda').from, undefined); clock.t += GO_MS; assert.equal(back('nalanda').from, 'bamboo');
  assert.deepEqual(room.mapCounts(), { nalanda: 1, bamboo: 0 });
});

test('浏览器：只有入寺的 hello 带 go；没有 ?go= 时消息和原来一样', () => {
  const h = helloOf({ want: false }, PROTOCOL, tok(0));
  assert.deepEqual(helloToSend(h, null, 'naga')[0], { ...h, go: 'naga' }); assert.equal(helloToSend(enterOf(PROTOCOL, tok(0)), null, 'jeta')[0].go, 'jeta');
  assert.deepEqual(helloToSend(h, null)[0], h);
  for (const m of [helloOf({ want: true }, PROTOCOL, tok(0)), { t: 'ping' }]) assert.equal(helloToSend(m, null, 'naga')[0], m);
});
