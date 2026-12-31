// 极乐世界的地图（#794）：一路朝西走；七重、七宝池、阶道、宝座、侧阁都走得到；水面、空着的三个座、柱挡路；画面里的大形和它对得上。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { buildSukhavati, at, elevation, X0, ROWS, FAN, POOL, STAIRS, STEPS, STAIR_U, BRIDGE, ISLE, HOUSE, HOUSE_POSTS, DAIS, THRONE, SEATS, HALL_POSTS, TOWERS, TOWER, HALL, railU, FLY_HIGH, NET, WALK_V } from '../shared/sukhavati.js';
import { walkable, findPath, clearPath, edgeAt } from '../shared/room.js';

const F = { ...await import('../public/scene3d/sukhavati-far.js'), ...await import('../public/scene3d/sukhavati-forms.js') }, w = buildSukhavati(), P = (u, v) => { const [x, z] = at(u, v); return { x, z }; };

test('从莲花里朝西走，每一处都走得到、走得回来；范围不超过 130 米见方', () => {
  const goals = { gate: P(20, 0), bridge: P(45, 0), isle: P(ISLE.u, 6), stairN: P(STAIR_U, POOL.half - 1.6), stairE: P(POOL.u0 + 1.6, 21), stairW: P(POOL.u1 - 1.6, -21), house: P(HOUSE.u, HOUSE.v), houseS: P(HOUSE.u, -HOUSE.v), throne: P(102, 0), behind: P(119, 0), seat: P(109, 19), eave: P(124, 0) };
  for (const [name, g] of Object.entries(goals)) { assert.ok(walkable(g.x, g.z, w), name); for (const [a, b] of [[w.spawn, g], [g, w.spawn]]) { const path = findPath(a, b, w); assert.ok(path, name); let p = a; for (const q of path) { assert.ok(clearPath(p, q, w), name); p = q; } } }
  assert.ok(goals.throne.x < w.spawn.x - 80, '宝座在西边'); const xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]); assert.ok(Math.max(...xs) - Math.min(...xs) <= 130 && Math.max(...zs) - Math.min(...zs) <= 130);
});

test('水面、空着的三个座、柱挡路；落脚处不在出口里，莲花背后就是出口', () => {
  for (const [u, v] of [[45, 15], [80, -25], [THRONE.u, 0], ...SEATS.map((s) => [s.u, s.v]), ...HOUSE_POSTS, ...HALL_POSTS]) assert.ok(!walkable(...at(u, v), w), `${u},${v}`);
  assert.equal(edgeAt(w.spawn, w), null); assert.equal(edgeAt(P(1.4, 0), w), 'toMountain'); assert.equal(ROWS, 7);
  for (let k = 0; k < ROWS; k++) for (const v of [-8, 0, 8]) assert.ok(walkable(...at(railU(k), v), w), '七道栏正前面让开');
});

test('脚下的高低和画面里的台阶差不到半级；没有悬空：阁、廊、座都落在台上或水底', () => {
  for (let u = 1; u < 125; u += .37) for (let v = -WALK_V; v < WALK_V; v += 1.3) if (walkable(...at(u, v), w)) { const d = Math.abs(elevation(...at(u, v)) - F.terrace(u, v)[0]); assert.ok(d < .19, `${u.toFixed(1)},${v.toFixed(1)} 差 ${d.toFixed(2)}`); }
  for (const [name, m, y, spots] of [['house', F.house(1), 0, [[HOUSE.u, HOUSE.v], [HOUSE.u, -HOUSE.v]]], ['hall', F.hall(1), DAIS.y, [[HALL.u, 0]]], ['throne', F.throneBase(), DAIS.y, [[THRONE.u, 0]]], ['seat', F.seatBase(), DAIS.y, SEATS.map((s) => [s.u, s.v])], ['canopy', F.canopy(), DAIS.y, [[THRONE.u, 0]]]]) {
    let low = 9; for (let i = 1; i < m.p.length; i += 3) low = Math.min(low, m.p[i]); assert.ok(low <= .01, name); for (const [u, v] of spots) assert.ok(F.terrace(u, v)[0] >= y - .01, name + ' 脚下的地'); }
});

test('高物包住了建筑；最高飞到天网下面', () => {
  assert.ok(FLY_HIGH < NET.y - 6); const inside = (x, y, z) => w.flySolid.some((s) => (s.hx ? Math.abs(x - s.x) < s.hx + .6 && Math.abs(z - s.z) < s.hz + .6 : Math.hypot(x - s.x, z - s.z) < s.r + .6) && y > s.low - .6 && y < s.high + .6);
  for (const [name, m, y, spots] of [['house', F.house(1), 0, [[HOUSE.u, HOUSE.v], [HOUSE.u, -HOUSE.v]]], ['hall', F.hall(1), DAIS.y, [[HALL.u, 0]]], ['corner', F.corner(1), -.6, TOWERS.map((t) => [t.u, t.v])], ['throne', F.throneBase(), DAIS.y, [[THRONE.u, 0]]], ['canopy', F.canopy(), DAIS.y, [[THRONE.u, 0]]]]) for (const [u, v] of spots) { const [x, z] = at(u, v), ground = F.terrace(u, v)[0] < 0 ? 0 : F.terrace(u, v)[0]; for (let i = 0; i < m.p.length; i += 3) { const h = m.p[i + 1] + y - ground; if (h > 1 && x + m.p[i] > -65.5) assert.ok(inside(x + m.p[i], h, z + m.p[i + 2]), `${name} ${m.p[i].toFixed(1)},${h.toFixed(1)},${m.p[i + 2].toFixed(1)}`); } }
});
