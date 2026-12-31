// 走到尽头自动换图（#673、#694）：重试、取消；湖山岸边 ⇄ 须弥山海边走得通；沿岸走路不会误入
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { Room, edgeAt, walkable, clearPath, findPath } from '../shared/room.js';
import { buildMountain, STOPS, SPIT, HILLWAY, elevation } from '../shared/land.js';
import { buildSumeru, elevation as sumeruHeight } from '../shared/sumeru.js';
import { buildTrayastrimsa } from '../shared/trayastrimsa.js';
import { buildBamboo } from '../shared/bamboo.js';
import { buildJeta } from '../shared/jeta.js';
const { createEdge, pastEdge } = await import('../public/edge.js');
const { groundPick, arrivalYaw } = await import('../public/scene3d/realm.js');

const M = buildMountain(), S = buildSumeru(), T = buildTrayastrimsa();
function rig() {
  const r = { at: null, sent: [], timers: [], run() { const t = r.timers.splice(0); t.forEach((x) => x.fn()); } };
  r.edge = createEdge({ find: () => r.at, send: (m) => r.sent.push(m), later: (fn, ms) => { const t = { fn, ms }; r.timers.push(t); return t; }, clear: (t) => { r.timers = r.timers.filter((x) => x !== t); } });
  return r;
}

test('走进带子只送一次；被冷却挡住就等 wait 到期再送', () => {
  const r = rig(); r.edge.tick(); assert.deepEqual(r.sent, []);
  r.at = 'sumeru'; r.edge.tick(); r.edge.tick(); assert.deepEqual(r.sent, ['sumeru']);
  assert.equal(r.edge.onNo({ reason: 'cooldown', wait: 1700 }), true); assert.equal(r.timers[0].ms, 1700);
  r.edge.tick(); assert.equal(r.sent.length, 1);
  r.run(); assert.deepEqual(r.sent, ['sumeru', 'sumeru']);
  assert.equal(r.edge.onNo({ reason: 'busy', wait: 400 }), true); r.run(); assert.equal(r.sent.length, 3);
});

test('走开、换图、断线就取消；到期那一刻已经不在也不送；再走进来重新送', () => {
  const r = rig(); r.at = 'sumeru'; r.edge.tick(); r.edge.onNo({ reason: 'cooldown', wait: 900 });
  r.at = null; r.edge.tick(); assert.equal(r.timers.length, 0);
  r.at = 'sumeru'; r.edge.tick(); assert.equal(r.sent.length, 2);
  r.edge.onNo({ reason: 'cooldown', wait: 900 }); r.at = null; r.run(); assert.equal(r.sent.length, 2);
  r.at = 'sumeru'; r.edge.tick(); r.edge.onNo({ reason: 'cooldown', wait: 900 }); r.edge.reset(); assert.equal(r.timers.length, 0);
});

test('不是尽头送的、或那里去不了：交回去照旧提示', () => {
  const r = rig(); assert.equal(r.edge.onNo({ reason: 'cooldown', wait: 5 }), false);
  r.at = 'x'; r.edge.tick(); assert.equal(r.edge.onNo({ reason: 'target' }), false); assert.equal(r.timers.length, 0);
});

test('两边的落脚点站得住、不在带子里，和带子隔 2 米以上', () => {
  for (const [w, s, key] of [[M, M.arrive.sumeru, 'toSumeru'], [S, S.arrive.mountain, 'toMountain'], [S, S.spawn, 'toMountain']])
    for (let dx = -s.r; dx <= s.r; dx += s.r / 2) for (let dz = -s.r; dz <= s.r; dz += s.r / 2) {
      const p = { x: s.x + dx, z: s.z + dz }, o = w.objects[key];
      assert.ok(walkable(p.x, p.z, w)); assert.equal(edgeAt(p, w), null); assert.ok(Math.abs(p.z - o.z) - o.hd > 2);
    }
});

test('原来的岸和路上没有一点会触发；只有走到伸出去的那一段尽头才会', () => {
  for (let x = -90; x <= 155; x += 0.5) for (let z = -29; z <= 21; z += 0.5) if (walkable(x, z, M)) assert.equal(edgeAt({ x, z }, M), Math.abs(x - HILLWAY.x) <= HILLWAY.half && z <= HILLWAY.z1 + 1.2 ? 'toSongyue' : null, `${x},${z}`); // 菩提林北边新开的小路（#763）只在最后 1.2 米换图
  for (const a of STOPS) for (const b of STOPS) if (a !== b) {
    let from = a;
    for (const to of findPath(a, b, M)) { for (let k = 0; k <= 40; k++) assert.equal(edgeAt({ x: from.x + (to.x - from.x) * k / 40, z: from.z + (to.z - from.z) * k / 40 }, M), null); from = to; }
  }
  for (const x of [SPIT.x - 2.9, SPIT.x, SPIT.x + 2.9]) assert.equal(edgeAt({ x, z: SPIT.z1 - 0.2 }, M), 'toSumeru');
  let last = elevation(SPIT.x, 21);
  for (let z = 21; z <= SPIT.z1; z += 0.1) { const y = elevation(SPIT.x, z); assert.ok(Math.abs(y - last) < 0.06); last = y; }
});

test('入寺的人走路：湖畔 → 须弥山海边 → 山顶 → 忉利天 → 原路回到湖畔；每一段服务器都接受', () => {
  let now = 1e6; const room = new Room({ now: () => now, maps: { mountain: M, sumeru: S, trayastrimsa: T } }), id = room.join('edgewalkerabcdefghijklm').person.id;
  const walk = (goal, w) => { for (const q of findPath(room.where(id), goal, w)) { const from = room.where(id); assert.ok(clearPath(from, q, w)); assert.ok(room.move(id, q.x, q.z).events.length); now += Math.hypot(q.x - from.x, q.z - from.z) / 2 * 1000 + 500; } };
  const cross = (w, key, next) => { const o = w.objects[key]; walk({ x: o.x, z: o.z }, w); assert.equal(edgeAt(room.where(id), w), key); now += 3000; assert.ok(room.go(id, o.to).from); const at = room.where(id); assert.equal(edgeAt(at, next), null); return at; };
  let at = cross(M, 'toSumeru', S); assert.ok(at.z > 26 && at.z < 34);
  at = cross(S, 'toTrayastrimsa', T); assert.ok(at.z > 198);
  at = cross(T, 'toSumeru', S); assert.ok(at.z < -480);
  at = cross(S, 'toMountain', M); assert.ok(Math.hypot(at.x - SPIT.x, at.z - 19) < 2);
  walk(STOPS[0], M);
});

test('点到入口外面的湖、海：改成走进带子；旁边的、能走的地方不变', () => {
  assert.deepEqual(pastEdge({ x: 107, z: 40 }, M), { x: 107, z: 25 });
  assert.deepEqual(pastEdge({ x: 98, z: 40 }, M), { x: 98, z: 40 }); assert.deepEqual(pastEdge({ x: 89, z: 40 }, M), { x: 89, z: 25 }); // 98 在两处伸出去的岸中间；89 是去唐招提寺的那一处（#777）
  assert.deepEqual(pastEdge({ x: 3, z: -515 }, S), { x: 3, z: -495 });
  assert.deepEqual(pastEdge({ x: 5, z: 70 }, S), { x: 5, z: 39.2 });
  for (const p of [{ x: 0, z: 10 }, { x: 32, z: 34 }, { x: 0, z: -190 }]) assert.deepEqual(pastEdge(p, S), p);
});

test('刚到时背对入口；点地面照阶道的高度', () => {
  assert.equal(arrivalYaw(S.arrive.mountain, S), 0); assert.equal(arrivalYaw(S.arrive.trayastrimsa, S), Math.PI);
  const B = buildBamboo(), J = buildJeta(); assert.equal(arrivalYaw(J.arrive.bamboo, J), Math.PI / 2, '进祇园：朝西看园门'); assert.equal(arrivalYaw(B.arrive.jeta, B), -Math.PI / 2, '回竹林：朝东看进去'); assert.equal(arrivalYaw(B.spawn, B), 0);
  assert.equal(arrivalYaw(T.spawn, T), 0); assert.equal(arrivalYaw({ x: 0, z: -60 }, S), 0);
  const g = groundPick({ x: 0, y: 8, z: 14 }, { x: 0, y: -0.25, z: -1 }, sumeruHeight);
  assert.ok(Math.abs(8 - 0.25 * (14 - g.z) - sumeruHeight(0, g.z)) < 0.02 && g.z < 14 && g.z > -10);
  assert.equal(groundPick({ x: 0, y: 8, z: 14 }, { x: 0, y: 1, z: 0 }, sumeruHeight), null);
});
