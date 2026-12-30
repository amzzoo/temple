// 嵩岳寺的地图（#763）：塔、塔心室、七佛殿、无量寿殿、玉池、跌水、泉都走得到、走得回来；方位照碑
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AMITA, CAUSEWAY, BELL, CYPRESS, DINING, DIPA, ELMS, FLIGHTS, HALLS, POOL, SEVEN, SPRING, STONES, STREAM, SUI, TAN, TOWER, XIAOYAO, YUETAI, ZEN, axis, buildSongyue, elevation, toStream, toWorld } from '../shared/songyue.js';
import { walkable, clearPath, findPath, edgeAt } from '../shared/room.js';
import './_browser-paths.js';
const { arrivalYaw } = await import('../public/scene3d/geom.js');

const w = buildSongyue(), length = (path, from) => path.reduce(([d, a], b) => [d + Math.hypot(b.x - a.x, b.z - a.z), b], [0, from])[0];
const room = { x: 0, z: 0 }, seven = { x: 34, z: 0 }, amita = { x: 0, z: -46 }, falls = { x: 31.5, z: -18.2 }, pool = { x: 26, z: -26.6 }, spring = { x: -25, z: -47.4 };

test('塔心室、两座殿里、玉池、跌水、泉、塔的两边：都走得到，也走得回来', () => {
  for (const g of [room, seven, amita, falls, pool, spring, { x: 9, z: 0 }, { x: -9, z: 0 }, { x: 0, z: -24 }, { x: 32, z: 7 }, { x: 7, z: -44.6 }, { x: -24, z: 4 }, { x: -31.6, z: 0 }, { x: -25, z: -22 }, { x: -21.6, z: -18 }, ...w.stops]) {
    assert.ok(walkable(g.x, g.z, w), JSON.stringify(g));
    for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) { const path = findPath(a, b, w); assert.ok(path, JSON.stringify(g)); let p = a; for (const q of path) { assert.ok(clearPath(p, q, w)); p = q; } }
  }
});

test('绕塔一圈走得通；从塔里南门进、北门出，直上甬道', () => {
  let p = { x: 0, z: 12 }, sum = 0; for (const q of [{ x: -9, z: 0 }, { x: 0, z: -17 }, { x: 9, z: 0 }, { x: 0, z: 12 }]) { const path = findPath(p, q, w); assert.ok(path); sum += length(path, p); p = q; } assert.ok(sum > 55 && sum < 90, String(sum));
  assert.ok(length(findPath({ x: 0, z: 12 }, { x: 0, z: -26 }, w), { x: 0, z: 12 }) < 40, '穿过塔心室是一条直路');
});

test('走一遍全寺再回到山路：两到五分钟', () => {
  let at = w.spawn, sum = 0; for (const p of [room, seven, falls, pool, amita, spring, { x: -24, z: 0 }, w.spawn]) { const path = findPath(at, p, w); assert.ok(path, JSON.stringify(p)); sum += length(path, at); at = p; }
  const s = sum / 2.4; console.log(`走一遍 ${Math.round(sum)} 米，${Math.round(s)} 秒`); assert.ok(s > 120 && s < 300, String(s));
});

test('方位照碑：七佛殿在东、定光佛堂在西、隋塔在南、无量寿殿在后，禅院在西边', () => {
  assert.ok(SEVEN.x > 20 && Math.abs(SEVEN.z) < 5); assert.ok(DIPA.x < -20 && Math.abs(DIPA.z) < 5); assert.ok(SUI.z > 20 && Math.abs(SUI.x) < 8); assert.ok(AMITA.z < -30 && AMITA.x === 0); assert.ok(ZEN.x < -30);
  assert.equal(toWorld(SEVEN, 0, 5)[0], 29); assert.equal(toWorld(DIPA, 0, 5)[0], -28); assert.equal(toWorld(AMITA, 0, 5)[1], -44); // 东西两殿面向塔，后殿面南
  assert.ok(BELL.z > DINING.z + DINING.hd + DINING.out + DINING.run && Math.abs(BELL.x - DINING.x) < DINING.hw, '铁钟在食堂前');
  assert.deepEqual([YUETAI.half * 2, +(YUETAI.z1 - YUETAI.z0).toFixed(2), YUETAI.y], [3.83, 3.1, .9]); assert.equal(+(CAUSEWAY.y - TOWER.base).toFixed(2), 1.01);
});

test('墙、池、溪、树、石不能穿过去；佛坛上不去', () => {
  for (const [x, z] of [[4, 0], [-4, 0], [3, 3], [DIPA.x - 2, DIPA.z], [DINING.x, DINING.z], [BELL.x, BELL.z], [SUI.x, SUI.z], [POOL.x, POOL.z], [TAN.x, TAN.z], [30, XIAOYAO.cliff], [SPRING.x, SPRING.z], [38, 0], [0, AMITA.z - 4], [15, -46], STREAM[3], ...[...CYPRESS, ...ELMS, ...STONES].map((p) => [p.x, p.z])]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  for (let x = -50; x < 50; x += 1.1) for (let z = -60; z < 77; z += 1.1) if (walkable(x, z, w)) assert.ok(toStream(x, z) > 3, `离溪太近 ${x},${z}`);
});

test('一路往上：山路到后殿升十几米，处处不陡；刚到时面向塔；出口在最南边', () => {
  for (const f of FLIGHTS) assert.ok((axis(f.z0) - axis(f.z1)) / f.n <= .2); for (const h of HALLS) assert.ok(h.base / h.n <= .2); const rise = elevation(0, AMITA.z) - elevation(w.spawn.x, w.spawn.z); assert.ok(rise > 9 && rise < 15, String(rise));
  for (const g of [room, seven, amita, pool, spring, falls]) { let a = w.spawn, last = elevation(a.x, a.z); for (const b of findPath(w.spawn, g, w)) { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .1); for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, y = elevation(x, z); assert.ok(Math.abs(y - last) < .3, `${x.toFixed(1)},${z.toFixed(1)} 一步 ${(y - last).toFixed(2)}`); last = y; } a = b; } }
  assert.equal(edgeAt({ x: 7.2, z: 74.8 }, w), 'toMountain'); assert.equal(edgeAt(w.arrive.mountain, w), null); assert.ok(Math.abs(arrivalYaw(w.spawn, w)) < .2);
  const xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]); assert.ok(Math.max(...xs) - Math.min(...xs) <= 100 && Math.max(...zs) - Math.min(...zs) <= 150);
});
