// 维摩诘宅的地图、丈室怎么变大：走得到、走得回来；墙一直在人外面；座是三万二千张、不出墙；看过去动得慢
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { BED, FIGURES, HALL, HOUSE, POSTS, SEATS, TREE, TRIGGER, VAST, WELL, buildVimalakirti, elevation, seatAt } from '../shared/vimalakirti.js';
import { walkable, clearPath, findPath, edgeAt } from '../shared/room.js';

const { COUNT, LOOPS, TIME, dish, flight, room, seats, wants } = await import('../public/scene3d/vimalakirti-grow.js');
const w = buildVimalakirti(), steps = (path, from) => path.reduce(([d, a], b) => [d + Math.hypot(b.x - a.x, b.z - a.z), b], [0, from])[0];

test('从街上走到床前、走进师子座中间，也走得回来；一趟在两分钟以内', () => {
  let at = w.spawn, sum = 0; for (const [x, z] of [[-18, 0], [-2, 0], [2.9, 0], [HALL.x1 - 1, 0], [41, 15], [2, 0], [-31, 0]]) { const g = { x, z }, path = findPath(at, g, w); assert.ok(walkable(x, z, w) && path, `${x},${z}`); let p = at; for (const q of path) { assert.ok(clearPath(p, q, w)); p = q; } sum += steps(path, at); at = g; }
  console.log(`走一趟 ${Math.round(sum)} 米，${Math.round(sum / 2.4)} 秒`); assert.ok(sum / 2.4 < 120); assert.equal(edgeAt({ x: -35.2, z: 4 }, w), 'toMountain'); assert.equal(edgeAt(w.arrive.mountain, w), null);
});
test('床、人、柱、井、树、座穿不过去；从外面进不了宅后面', () => {
  for (const [x, z] of [[BED.x, BED.z], ...[FIGURES.manjusri, ...FIGURES.bodhisattvas, ...FIGURES.disciples, ...POSTS, WELL, TREE, seatAt(0, 125), seatAt(2, 124)].map((p) => [p.x, p.z]), [-.3, 3], [-10, 11]]) assert.ok(!walkable(x, z, w), `${x},${z}`);
  let was = 0; for (let x = -8; x < 4; x += .05) { const y = elevation(x, 0); assert.ok(Math.abs(y - was) < .06); was = y; }
});
test('座正好三万二千张，地方不重', () => {
  assert.equal(COUNT, 32000); const seen = new Set(); for (let r = 0; r < SEATS.rows; r++) for (let c = 0; c < SEATS.side * 2; c++) { const p = seatAt(r, c); seen.add(p.x + ',' + p.z); assert.ok(p.x + SEATS.half < VAST.long && Math.abs(p.z) + SEATS.half < VAST.half && p.x > HOUSE.x1); } assert.equal(seen.size, 32000);
});
test('走到床前才变大；人跑得再快，墙也在外面；到不了小墙而还没变', () => {
  assert.ok(!wants({ x: 1.5, z: 0 }) && !wants({ x: -9, z: 6 }) && wants({ x: 2.8, z: 0 })); for (let t = 0.01; t < 7; t += .05) { const p = { x: TRIGGER.x + t * 2.4, z: 0 }, q = { x: 1, z: TRIGGER.side + t * 2.4 }; assert.ok(room(t, p).long >= p.x + 1.9); assert.ok(room(t, q).half >= Math.min(HALL.half, q.z) + .9); }
});
test('不晕：墙、天花、窗看过去每秒不到 8 度，地边不到 12 度，师子座不到 40 度；座不出墙，最后都落定', () => {
  const eye = [1.2, 1.95, 0], ang = (a, b) => { const u = eye.map((v, i) => a[i] - v), v = eye.map((q, i) => b[i] - q); return Math.acos(Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / Math.hypot(...u) / Math.hypot(...v))) * 180 / Math.PI; };
  const marks = (o) => [[o.long, .45 + o.high, o.half], [o.long, .45 + o.high, 0], [o.long, 1.95, o.half], [o.long, .45 + o.wy, o.wz], [o.long, dish(o.long, 0), 0]]; for (let t = 0; t < 7; t += .02) { const a = marks(room(t)), b = marks(room(t + .02)); a.forEach((p, i) => assert.ok(ang(p, b[i]) / .02 < (i === 4 ? 12 : 8), `${t} ${i}`)); }
  const A = [0, 0, 0, 0], B = [0, 0, 0, 0]; for (let i = 0; i < COUNT; i += 7) for (let t = TIME.fly; t < TIME.last + .2; t += i < 260 ? .1 : .4) { const o = room(t); flight(i, t, o, A); if (!A[3]) continue; assert.ok(A[0] < o.long && Math.abs(A[2]) < o.half && A[1] + SEATS.high < .45 + o.high, `${i} ${t}`); flight(i, t + .1, room(t + .1), B); const mid = (q) => [q[0], q[1] + SEATS.high / 2, q[2]]; /* 看座的正中 */ assert.ok(ang(mid(A), mid(B)) / .1 < 40, `${i} ${t}`); }
  for (const i of LOOPS.keys()) { let low = 1e9; for (let t = TIME.fly; t < TIME.last; t += .05) { flight(i, t, room(t), A); if (A[3] && Math.hypot(A[0] - 3, A[2]) < 5) low = Math.min(low, A[1]); } assert.ok(low > 12 && low < 30, `绕过头顶的座在头上十二米以外：${i} ${low}`); }
  for (const i of [...LOOPS.keys(), ...Array.from({ length: 316 }, (_, k) => k * 101)]) { flight(i, TIME.last, room(TIME.last), A); for (let n = 0; n < 3; n++) assert.ok(Math.abs(A[n] - seats[i * 7 + n]) < 1e-3); }
});
