// 须弥山的画面（#674）：地面和 elevation 对得上、东西不挡路、七宝成对、大小在预算里
import './_browser-paths.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { STAGES, PALACES, PALACE_HALF, buildSumeru, elevation } from '../shared/sumeru.js';
import { walkable } from '../shared/room.js';
import { MODEL_FILE } from '../server/static-routes.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = await import('../public/vendor/three.module.min.js');
const { unpack } = await import('../public/scene3d/landscape.js');
const { groundGeometry, layout, SPOTS, PAIRS, ROWS, ROW } = await import('../public/scene3d/sumeru-scene.js');
const FILES = ['mountain', 'kit', 'city'].map((k) => `sumeru-${k}.bin`);
const read = (f) => fs.readFileSync(path.join(ROOT, 'public/models', f));
const load = (f) => { const b = read(f); return unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const [mountain, kit, city] = FILES.map(load), W = buildSumeru();
const half = (z) => Math.max(...STAGES.filter((s) => z <= s.z0 && z >= s.z1).map((s) => s.half));
const down = new T.Vector3(0, -1, 0);
const drop = (mesh, x, z) => new T.Raycaster(new T.Vector3(x, 200, z), down).intersectObject(mesh)[0]?.point.y;
const solid = (g) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide })); m.updateMatrixWorld(); return m; };

test('#674 走得到的地方都有地面，高度和 elevation 差不到一级踏步的一半', () => {
  const floor = solid(groundGeometry()), rock = solid(mountain.get('mountain').geometry);
  let n = 0;
  for (let z = 29.83; z > -132; z -= .61) for (let x = -half(z) + .13; x < half(z); x += 1.37) {
    if (!walkable(x, z, W)) continue;
    const y = drop(floor, x, z), e = elevation(x, z);
    assert.ok(y !== undefined, `(${x},${z}) 没有地面`);
    assert.ok(Math.abs(y - e) < .08, `(${x.toFixed(2)},${z.toFixed(2)}) 地面 ${y} 应为 ${e}`);
    const r = drop(rock, x, z);
    assert.ok(r === undefined || r < e - .05, `(${x.toFixed(2)},${z.toFixed(2)}) 山体 ${r} 盖过地面 ${e}`);
    n++;
  }
  assert.ok(n > 1500, String(n));
});

test('#674 墙、栏、网、树、莲座都在可走范围外面，不挡路；宫殿不超出自己的格子', () => {
  const v = new T.Vector3();
  for (const o of layout()) {
    const g = kit.get(o.part).geometry, p = g.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.m);
      const ground = elevation(v.x, v.z);
      if (v.y > ground + 1.9) continue; // 头顶上的扇叶可以探进来
      if (o.part === 'palace') { const c = o.m.elements; assert.ok(Math.max(Math.abs(v.x - c[12]), Math.abs(v.z - c[14])) <= PALACE_HALF + .06, '宫殿'); continue; }
      assert.ok(!walkable(v.x, v.z, W), `${o.part} (${v.x.toFixed(2)},${v.z.toFixed(2)}) 在路上`);
    }
  }
});

test('#674 阶道两旁各七重，每重的墙和门、栏和桄照长阿含经卷十八成对', () => {
  assert.equal(ROWS, 7); assert.equal(PAIRS.length, 7);
  assert.deepEqual(PAIRS, [[0, 1], [1, 0], [2, 3], [3, 2], [4, 5], [5, 4], [6, 7]]);
  const all = layout();
  for (const key of ['lower', 'middle', 'upper']) {
    const s = STAGES.find((k) => k.key === key);
    const inside = all.filter((o) => { const z = o.m.elements[14]; return z <= s.z0 && z > s.z1 && Math.abs(o.m.elements[12]) < s.half + ROWS * ROW + .01; });
    for (const part of ['wall', 'gate', 'rail', 'net', 'tala']) for (const side of [-1, 1]) {
      const rows = new Set(inside.filter((o) => o.part === part && Math.sign(o.m.elements[12]) === side).map((o) => o.pair[0]));
      assert.equal(rows.size, 7, `${key} ${part}`);
    }
  }
});

test('#674 人物的位置：三级各两尊守护、四天王各一座，都不在路上；座面和模型对得上', () => {
  assert.equal(SPOTS.length, 10);
  for (const s of SPOTS) assert.ok(!walkable(s.x, s.z, W), s.key);
  for (const s of SPOTS.filter((k) => k.role === 'king')) assert.deepEqual([s.x, s.z, s.name], [PALACES[s.key].x, PALACES[s.key].z, PALACES[s.key].king]);
  const parts = new Map(['podium', 'palace'].map((k) => [k, solid(kit.get(k).geometry)]));
  const seat = (k, y) => new T.Raycaster(new T.Vector3(.01, y, .02), down).intersectObject(parts.get(k))[0].point.y;
  assert.ok(Math.abs(seat('podium', 3) - .72) < .06);
  assert.ok(Math.abs(seat('palace', 4) - 1.5) < .06);
});

test('#674 大小：三角面不超过 30 万，压缩后不超过 1.5 MB，档名在路由里', () => {
  const tris = (g) => g.index.count / 3;
  let n = tris(groundGeometry()) + tris(mountain.get('mountain').geometry) + mountain.get('trees').geometry.getAttribute('position').count * tris(kit.get('scent').geometry) + 130 * tris(kit.get('lotus').geometry);
  for (const o of layout()) n += tris(kit.get(o.part).geometry);
  n += tris(city.get('gatehouse').geometry) + tris(city.get('palace').geometry) + 14 * tris(city.get('wall').geometry);
  n += 6000; // 天空、海、云
  assert.ok(n < 3e5, `${n} 面`);
  assert.ok(FILES.reduce((a, f) => a + zlib.gzipSync(read(f)).length, 0) < 1.5e6);
  for (const f of FILES) assert.match(f, MODEL_FILE);
});
