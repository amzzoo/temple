// 婆罗浮屠的地图（#778）：四道廊、两圈圆台各自走得通一圈，东阶梯从地面一直上到大塔脚下，环和环只在四面正中的阶梯接上；尺寸照 docs/sutra/places/borobudur.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COURT, DECK, FLIGHTS, FOOT, GALLERIES, LIONS, MAIN, ROAD, ROUNDS, STUPA, WAY, buildBorobudur, elevation, footOf, land, ringAt, stupasOn } from '../shared/borobudur.js';
import { buildSanchi } from '../shared/sanchi.js';
import { Room, walkable, clearPath, findPath, edgeAt } from '../shared/room.js';
import './_browser-paths.js';
const { arrivalYaw } = await import('../public/scene3d/geom.js');

const w = buildBorobudur(), P = (x, z) => ({ x, z }), top = P(9.4, 0), mid = GALLERIES.map((g) => (g.out + g.in) / 2), PI = Math.PI;
const length = (path, from) => path.reduce(([d, a], b) => [d + Math.hypot(b.x - a.x, b.z - a.z), b], [0, from])[0];
const steps = (a, path, f) => { let p = a; for (const q of path) { const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / .02); for (let i = 1; i <= n; i++) f(p.x + (q.x - p.x) * i / n, p.z + (q.z - p.z) * i / n); p = q; } };
// 走一趟：每一段都不碰墙；一路上脚下最多一级一级地升降（一级不到 0.28 米）
const walk = (points) => { let sum = 0; for (let i = 1; i < points.length; i++) { const a = points[i - 1], path = findPath(a, points[i], w); assert.ok(path, `${JSON.stringify(a)} → ${JSON.stringify(points[i])}`); let p = a; for (const q of path) { assert.ok(clearPath(p, q, w)); p = q; } let y = elevation(a.x, a.z); steps(a, path, (x, z) => { const h = elevation(x, z); assert.ok(Math.abs(h - y) < .28, `${x.toFixed(2)},${z.toFixed(2)} 一步 ${(h - y).toFixed(2)}`); y = h; }); sum += length(path, a); } return sum; };
const square = (d) => [P(d, 0), P(d, d), P(0, d), P(-d, d), P(-d, 0), P(-d, -d), P(0, -d), P(d, -d), P(d, 0)]; // 右绕：东、南、西、北
const circle = (r) => Array.from({ length: 13 }, (_, i) => P(+(r * Math.cos(i * PI / 6)).toFixed(3), +(r * Math.sin(i * PI / 6)).toFixed(3)));

test('不绕的人：从东路直直地走，一口气上到大塔脚下；也走得回来', () => {
  assert.ok(clearPath(w.spawn, top, w)); const d = walk([w.spawn, top]); assert.ok(d < 135); walk([top, w.spawn]); assert.equal(elevation(top.x, top.z), ROUNDS[2].y);
  console.log(`直上 ${Math.round(d)} 米 ${Math.round(d / 2.4)} 秒，升 ${(elevation(top.x, top.z) - elevation(w.spawn.x, 0)).toFixed(1)} 米`);
});

test('四道廊各绕一圈、圆台各绕一圈：塔在右手，一圈里高低不变，不会走到别的一层', () => {
  const want = [380, 334, 287, 240]; mid.forEach((d, k) => { const loop = square(d), sum = walk(loop); assert.ok(Math.abs(sum - want[k]) < 5, `${k} ${sum}`); for (let i = 1; i < loop.length; i++) { const path = findPath(loop[i - 1], loop[i], w); steps(loop[i - 1], path, (x, z) => { assert.equal(ringAt(x, z), k); assert.equal(elevation(x, z), GALLERIES[k].y); }); } });
  for (const [r, y] of [[20.2, ROUNDS[0].y], [14, ROUNDS[1].y]]) { const loop = circle(r), sum = walk(loop); assert.ok(Math.abs(sum - 2 * PI * r) < 3, String(sum)); for (let i = 1; i < loop.length; i++) steps(loop[i - 1], findPath(loop[i - 1], loop[i], w), (x, z) => assert.equal(elevation(x, z), y)); }
  assert.ok(square(1)[1].z > 0); // 从东面往南走
});

test('环和环之间只有四面正中的阶梯接得上，别处一步也跨不过去', () => {
  const edges = [[DECK.in + .5, mid[0]], [mid[0], mid[1]], [mid[1], mid[2]], [mid[2], mid[3]], [mid[3], 20.4], [COURT - 6, 52]];
  for (const [a, b] of edges) for (let t = 0; t <= b; t += .23) for (const [m, n] of [[P(a, t), P(b, t)], [P(-a, -t), P(-b, -t)], [P(t, a), P(t, b)], [P(-t, -a), P(-t, -b)]]) if (t > WAY.gate) assert.ok(!clearPath(m, n, w), `${a}→${b} 漏在 ${t.toFixed(2)}`); else if (t < .5) assert.ok(clearPath(m, n, w), `${a}→${b} 不通 ${t}`);
  for (let i = 0; i < 360; i++) { const t = i * PI / 180, off = Math.abs(Math.sin(2 * t)), q = (r) => P(r * Math.cos(t), r * Math.sin(t)); if (off > .3) { assert.ok(!clearPath(q(20.2), q(14), w), String(i)); assert.ok(!clearPath(q(14), q(9), w), String(i)); } }
});

test('阶梯：每级 0.2 到 0.26 米，斜 34 到 38 度，九段从地面 0 接到 19.2；脚下的一级不会忽然高低', () => {
  let y = 0; for (const f of FLIGHTS) { assert.equal(f.y0, y); y = f.y1; const h = (f.y1 - f.y0) / f.n; assert.ok(h >= .2 && h <= .27, String(h)); const a = Math.atan2(f.y1 - f.y0, f.a1 - f.a0) * 180 / PI; assert.ok(a > 32 && a < 39.5, String(a)); } assert.equal(y, ROUNDS[2].y);
  for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const s of [-.5, 0, .5]) { let last = 0, n = 0; for (let a = 72; a > 9; a -= .02) { const h = elevation(sx * a + sz * s, sz * a + sx * s); if (h !== last) { assert.ok(h > last && h - last < .27, `${a.toFixed(2)} ${last}→${h}`); n++; last = h; } } assert.equal(n, FLIGHTS.reduce((q, f) => q + f.n, 0)); }
});

test('尺寸照测绘的数：廊宽、层高、七十二座漏孔塔、中央塔；塔和塔不相碰，让得出阶梯', () => {
  GALLERIES.forEach((g, k) => assert.ok(Math.abs(g.out - g.in - [1.75, 1.8, 1.9, 2][k]) < .06)); assert.deepEqual(GALLERIES.map((g) => g.y), [6.08, 8.4, 10.7, 13.3]); assert.ok(Math.abs(ROUNDS[2].y + MAIN.top - 35.3) < .01); assert.equal(FOOT.d * 2, 123);
  assert.deepEqual(ROUNDS.map((r) => r.n), [32, 24, 16]); ROUNDS.forEach((r, k) => { const list = stupasOn(r), foot = STUPA.foot * footOf(k); assert.equal(list.length, r.n); const at = list.map((a) => [r.at * Math.cos(a), r.at * Math.sin(a)]); at.forEach(([x, z], i) => { assert.ok(!walkable(x, z, w)); assert.ok(Math.min(Math.abs(x), Math.abs(z)) - foot > WAY.half, `${k} ${i} 挡住阶梯`); for (let j = 0; j < i; j++) assert.ok(Math.hypot(x - at[j][0], z - at[j][1]) > 2 * foot, `${k} ${i} ${j}`); }); });
  for (const l of LIONS) assert.ok(!walkable(l.x, l.z, w)); assert.equal(LIONS.length, 16); for (const [x, z] of [[0, 0], [7, 0], [46, 20], [44, 44], [60, 10], [50, 0.9]]) assert.ok(!walkable(x, z, w), `${x},${z}`);
});

test('第一廊绕一圈再上去：十分钟以内；东路平缓，一到就看得到塔', () => {
  const sum = walk([w.spawn, ...square(mid[0]), ...square(mid[1]), ...circle(20.2), top]); console.log(`绕两廊和圆台 ${Math.round(sum)} 米，${(sum / 2.4 / 60).toFixed(1)} 分钟`); assert.ok(sum > 850 && sum < 1150);
  for (let x = COURT; x < ROAD.x1; x += .5) for (const z of [-7, 0, 7]) assert.ok(Math.abs(elevation(x + .5, z) - elevation(x, z)) < .26, `${x},${z}`); assert.ok(land(-200, 0) < -14);
});

test('桑奇西门外的路接过来，东路走到头回去；刚到时面向塔', () => {
  const S = buildSanchi(), GO = S.objects.toBorobudur, BACK = w.objects.toSanchi, HOME = S.arrive.borobudur; assert.equal(edgeAt(BACK, w), 'toSanchi'); assert.equal(edgeAt(w.spawn, w), null); assert.ok(Math.abs(arrivalYaw(w.spawn, w) - PI / 2) < .01);
  const room = new Room({ now: () => 1e9, maps: { sanchi: S, borobudur: w } }), p = room.join('borobudurabcdefghijklm').person; Object.assign(p, { map: 'sanchi', x: GO.x, dx: GO.x, z: GO.z, dz: GO.z }); assert.equal(room.go(p.id, 'borobudur').from, 'sanchi'); assert.ok(Math.hypot(p.x - w.spawn.x, p.z - w.spawn.z) < 3);
  const back = new Room({ now: () => 2e9, maps: { borobudur: w, sanchi: S } }), q = back.join('borobudurabcdefghijklm').person; Object.assign(q, { x: BACK.x, dx: BACK.x, z: BACK.z, dz: BACK.z }); assert.equal(back.go(q.id, 'sanchi').from, 'borobudur'); assert.ok(Math.hypot(q.x - HOME.x, q.z - HOME.z) < 2);
});
