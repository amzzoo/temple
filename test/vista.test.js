// 忉利天的远景和南门（#718）：贴图的下载和显存、远景的面数、大城城墙、南门的比例、从门洞起飞。不用浏览器。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import './_browser-paths.js';
import { GATE, FLY, buildTrayastrimsa } from '../shared/trayastrimsa.js';
import { flyPath, flownAt, walkable } from '../shared/room.js';
import { FLY_SPEED } from '../shared/rules.js';

const { Builder } = await import('../public/scene3d/backdrop.js');
const { KIT, SIZE } = await import('../public/scene3d/traya-vista-data.js');
const { WALL, layout } = await import('../public/scene3d/traya-far.js');
const { build } = await import('../public/scene3d/traya-gate.js');
const w = buildTrayastrimsa(), NAMES = ['traya-vista', 'traya-gate', 'traya-vista-sky', 'traya-vista-clouds'], file = (n) => new URL(`../public/textures/${n}.webp`, import.meta.url);
const size = (n) => { const b = readFileSync(file(n)); assert.equal(b.toString('latin1', 12, 16), 'VP8X', n); return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]; };

test('下载：四张合计 1.3 MB 以内，手机 0.6 MB 以内；显存：40 MB、12 MB 以内（楼台和南门在显卡里压成 BC3，一格一字节）', () => {
  for (const [end, down, most] of [['', 1.3e6, 40], ['-half', .6e6, 12]]) {
    const bytes = NAMES.reduce((a, n) => a + statSync(file(n + end)).size, 0), mb = NAMES.reduce((a, n, i) => { const [x, y] = size(n + end); return a + x * y * (!end && i < 2 ? 1 : 4) * 4 / 3 / 1048576; }, 0); // 4/3：连缩小图
    console.log(end || '一般', bytes, '字节', mb.toFixed(1), 'MB'); assert.ok(bytes <= down, String(bytes)); assert.ok(mb * 1.15 <= most, String(mb)); // 实测比算的多约 15%
  }
  for (const n of NAMES.slice(0, 2)) assert.ok(size(n).every((v) => v % 4 === 0)); // BC3 一块 4×4
});

test('远景：摆得出来，手机少一些；大城的城墙围在最外面，比前面的宫城都远', () => {
  const [a, b] = [false, true].map((low) => { const q = new Builder(KIT, SIZE); layout(q, low); assert.ok(q.p.every(Number.isFinite)); assert.ok(q.uv.every((v) => v >= 0 && v <= 1)); assert.ok(q.c.every((v) => v >= 0 && v <= 1)); return q.triangles; });
  assert.ok(a < 28000 && b < a, `${a} ${b}`); assert.ok(WALL.r > FLY + 700); assert.throws(() => new Builder(KIT, SIZE).put('没有的', 0, 0, 0), /没有这种构件/);
});

test('南门照长阿含二十：城高一百、上广六十、门高六十、门广三十；门洞走得过去，两边是墙', () => {
  assert.equal((GATE.z1 - GATE.z0) / GATE.high, .6); assert.equal(GATE.half * 2 / GATE.high, .3); const b = build(); assert.ok(b.triangles < 1000);
  let crown = 0; for (let i = 0; i < b.p.length; i += 3) { const [x, y, z] = b.p.slice(i, i + 3); if (Math.abs(x) < .01 && Math.abs(y / GATE.high - .6) < .001) crown++; if (y > .1 && y < 8 && z > GATE.z0 && z < GATE.z1) assert.ok(Math.abs(x) >= GATE.half - 1e-6, `${x},${y},${z}`); }
  assert.ok(crown > 8, String(crown)); // 券顶的一圈点正好在六成高
  for (let z = GATE.z0 - 4; z < 212; z++) { assert.ok(walkable(0, z, w) && walkable(4, z, w)); assert.ok(!walkable(10, z, w)); }
  assert.ok(w.spawn.z - w.spawn.r > GATE.z0 && w.spawn.z + w.spawn.r < GATE.z1); // 一进来就在门洞里
});

test('近看的楼：檐底和瓦顶共用一条檐口，从下面看不露天；南门的拱是圆的', () => {
  const b = new Builder(KIT, SIZE).put('great', 0, 0, 0), roofs = KIT.great.parts.filter((p) => p[0] === 'roof'), count = (x, y, z) => { let n = 0; for (let i = 0; i < b.p.length; i += 3) if (Math.hypot(b.p[i] - x, b.p[i + 1] - y, b.p[i + 2] - z) < 1e-6) n++; return n; };
  for (const [, ex, ey, , , y0, , lift] of roofs) for (const t of [-.72, .72]) { const c = t ** 4, g = 1 + .07 * c; assert.ok(count(t * ex * g, y0 + lift * c - .58, ey * g) >= 4, `${y0}`); } // 瓦顶两片、檐底两片
  const q = build(), top = new Map(); for (let i = 0; i < q.p.length; i += 3) { const [x, y, z] = q.p.slice(i, i + 3); if (z > GATE.z0 + .5 && z < GATE.z0 + 1 && y > 12.6 && y <= 18.001 && Math.abs(x) <= 4.6) top.set(x.toFixed(2), Math.hypot(x, y - 13.425)); } // 圆心 13.425、半径 4.575
  const r = [...top.values()].filter((v) => v < 4.7); assert.ok(r.length > 8); assert.ok(r.every((v) => Math.abs(v - 4.575) < .02), r.join());
});

test('从门洞起飞：往北先平着出门洞再升高，不穿过券顶；升不出去的方向飞不了；飞过南门从楼顶上过', () => {
  let flown = 0, no = 0;
  for (const x of [-1.5, 0, 1.5]) for (const z of [199.6, 201, 202.4]) for (const [tx, tz] of [[0, 150], [0, 140], [40, 150], [-60, 60], [150, 100], [0, 209], [60, 205], [-150, 200]]) {
    const a = { x, z }, b = { x: tx, z: tz }; if (!walkable(tx, tz, w)) continue; if (!flyPath(a, b, w)) { no++; continue; } flown++;
    const len = Math.hypot(tx - x, tz - z), p = { x, z, dx: tx, dz: tz, mt: 0, fly: true, fh: 0 };
    for (let d = 0; d < len; d += .25) { const c = flownAt(p, d / FLY_SPEED * 1000, w); if (c.z > GATE.z0 - 1 && c.z < GATE.z1) { assert.ok(Math.abs(c.x) < GATE.half, `${tx},${tz} 撞墙 ${c.x}`); assert.ok(c.h + 1.3 < 17, `${c.x},${c.z} 高 ${c.h}`); } }
  }
  console.log('起飞', flown, '拦住', no); assert.ok(flown >= 9 && no > 0); assert.ok(flyPath({ x: 1.5, z: 202.4 }, { x: 0, z: 150 }, w));
  const p = { x: -40, z: 205, dx: 40, dz: 205, mt: 0, fly: true, fh: 0 }; assert.ok(flyPath(p, { x: 40, z: 205 }, w)); for (let d = 26; d < 54; d++) { const c = flownAt(p, d / FLY_SPEED * 1000, w); assert.ok(c.h > 31, `${c.x} ${c.h}`); }
});
