// 九色鹿本生的地图（#794）：沿河五处都走得到、照经的先后由西往东；路不陡；鹿和人不能穿过去。依据见 docs/sutra/places/deerking.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { BOW, DRINK, KING, KNOLLS, RESCUE, RIVER, SHADE, SLEEP, STONES, TREES, bank, buildDeerKing, elevation } from '../shared/deerking.js';
import { clearPath, findPath, walkable } from '../shared/room.js';
const { peak, hills, terrain, water, ground } = await import('../public/scene3d/deerking-land.js'), { chariot } = await import('../public/scene3d/deerking-car.js');
const w = buildDeerKing();

test('五处故事照经的先后由西往东，每处都能站到 4.5 米以内；走一圈不超过四分钟', () => {
  assert.ok(DRINK.x < RESCUE.x && RESCUE.x < BOW.x && BOW.x < SLEEP.x && SLEEP.x < KING.deer.x && KING.deer.x < KING.x); let from = w.spawn, sum = 0;
  for (const g of [...w.stops, w.spawn]) { assert.ok(walkable(g.x, g.z, w), g.key); const path = findPath(from, g, w); assert.ok(path, g.key || '回来'); let p = from; for (const q of path) { assert.ok(clearPath(p, q, w)); sum += Math.hypot(q.x - p.x, q.z - p.z); p = q; } from = g; }
  assert.ok(sum / 2.4 < 240 && sum > 120, `${sum}`); const near = (o, d) => { let m = 99; for (let a = 0; a < 6.28; a += .1) for (let r = .5; r < 8; r += .1) if (r < m && walkable(o.x + r * Math.cos(a), o.z + r * Math.sin(a), w)) m = r; assert.ok(m < d, `${o.x} ${m}`); }; for (const o of [DRINK, BOW, SLEEP, KING.deer, KING.man]) near(o, 2.2); near(RESCUE, 6.2); // 救人在水里，站在岸边看
});
test('鹿、人、车、树、石、小山头走不进去；水里走不进去', () => {
  for (const o of [DRINK, BOW, BOW.man, SLEEP, KING, KING.deer, KING.man, SHADE, ...TREES, ...STONES, ...KNOLLS]) assert.ok(!walkable(o.x, o.z, w), `${o.x},${o.z}`); for (let x = -46; x < 40; x += 1) assert.ok(!walkable(x, bank(x) - .2, w), String(x));
});
test('可走的地方：没有陡坎，不低于水面，画面的地面和它一样高；大小在规定以内', () => {
  let n = 0; for (let x = -52; x < 44; x += .5) for (let z = -28; z < 16; z += .5) { if (!walkable(x, z, w)) continue; n++; const y = elevation(x, z); assert.ok(y > RIVER.water, `${x},${z} ${y}`); assert.ok(Math.abs(ground(x, z) - y) < .02, `${x},${z}`); for (const [a, b] of [[.1, 0], [0, .1]]) assert.ok(Math.abs(elevation(x + a, z + b) - y) < .075, `陡 ${x},${z}`); }
  assert.ok(n > 5000); const xs = w.walk.map((p) => p[0]), zs = w.walk.map((p) => p[1]); assert.ok(Math.max(...xs) - Math.min(...xs) <= 130 && Math.max(...zs) - Math.min(...zs) <= 130); assert.ok(clearPath(w.spawn, { x: w.spawn.x + 1, z: w.spawn.z }, w));
});
test('地、山、车的几何：没有坏数字，山脚都埋进地里，面数在预算里', () => {
  const tri = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3, sound = (g) => { for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v)); for (const v of g.attributes.normal?.array || []) assert.ok(Number.isFinite(v)); return tri(g); };
  let land = sound(terrain()) + sound(water()), phone = sound(terrain(true)); assert.ok(phone < 16000, `${phone}`); for (const [x, z, r, h, seed, lean] of hills()) { const g = peak({ r, h, seed, lean, detail: seed < 60 ? .84 : .58 }), p = g.attributes.position; land += sound(g); let up = 0; for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getZ(i) / .85) > r * 1.54 && p.getY(i) > 0) up++; assert.equal(up, 0); }
  assert.ok(land < 60000, `${land}`); assert.ok(sound(chariot()) < 9500);
});
