// 三道宝阶（#675）：位置、高度、左右的材质照共享地图，栏杆不挡路，放得掉
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three.module.min.js';
import { STAIRS, elevation, buildTrayastrimsa } from '../shared/trayastrimsa.js';
import { walkable } from '../shared/room.js';
import './_browser-paths.js';

const { buildStairs, LAYOUT, stepY } = await import('../public/scene3d/jeweled-stairs.js');
const world = buildTrayastrimsa(), { x0, x1, half, lanes, drop } = STAIRS, KIND = { 玛瑙: 0, 阎浮檀金: 1, 琉璃: 2 };
const built = await buildStairs({ lowPower: false });
const solid = built.group.children.filter((o) => o.isInstancedMesh);
const parts = (re) => solid.filter((o) => re.test(o.name));
for (const o of solid) if (o.name.endsWith('-far')) o.count = o.instanceMatrix.count; // 还没有访客时远处的粗版本不画；这里两种都要查
const m = new THREE.Matrix4(), v = new THREE.Vector3();
// 每个实例的每个三角形的重心和三个角（世界坐标）
function* corners(mesh) {
  const p = mesh.geometry.attributes.position;
  for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); for (let k = 0; k < p.count; k++) yield v.fromBufferAttribute(p, k).applyMatrix4(m); }
}

test('踏步的面贴着共享地图的高度，最多差半级；三道和最下面相通的一段都有地面', () => {
  const ray = new THREE.Raycaster(), floor = parts(/step/);
  const zs = lanes.flatMap((l) => [l.z - half + .02, l.z, l.z + half - .02]);
  const check = (x, z) => {
    ray.set(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObjects(floor, false)[0]; assert.ok(hit, `${x},${z} 没有地面`);
    assert.ok(Math.abs(hit.point.y - elevation(x, z)) <= LAYOUT.RISE / 2 + .02, `${x},${z}: ${hit.point.y} / ${elevation(x, z)}`);
  };
  for (let i = 0; i < 24; i++) for (const z of zs) check(x0 + .13 + i * (x1 - x0 - .2) / 23, z);
  for (const z of [(lanes[0].z + lanes[1].z) / 2, (lanes[1].z + lanes[2].z) / 2]) for (const x of [x1 - 2.8, x1 - 1.4, x1 - .1]) { assert.ok(walkable(x, z, world)); check(x, z); }
  for (let i = 0; i < LAYOUT.STEPS; i++) for (const e of [.001, .5, .999]) assert.ok(Math.abs(stepY(i) - elevation(x0 + (i + e) * LAYOUT.TREAD)) <= LAYOUT.RISE / 2 + 1e-9);
});

test('材质照共享地图：左（北）玛瑙、中阎浮檀金、右（南）琉璃，踏步和栏杆都是', () => {
  for (const mesh of parts(/step|curb|post|bar|coping|newel|slab|root/)) {
    if (/link/.test(mesh.name)) continue;
    const stone = mesh.geometry.attributes.aStone;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m); v.setFromMatrixPosition(m);
      const lane = lanes.reduce((a, b) => (Math.abs(b.z - v.z) < Math.abs(a.z - v.z) ? b : a));
      assert.equal(stone.getX(i), KIND[lane.stone], mesh.name);
    }
  }
});

test('栏杆、边石都不伸进可走的范围', () => {
  for (const mesh of parts(/curb|post|bar|coping|newel/)) for (const p of corners(mesh)) {
    if (p.x > x1 - .001) continue;
    assert.ok(!(p.x > x0 && lanes.some((l) => Math.abs(p.z - l.z) < half)), `${mesh.name} ${p.x},${p.z}`);
    assert.ok(!(walkable(p.x - .002, p.z, world) && walkable(p.x + .002, p.z, world)), `${mesh.name} 挡在 ${p.x.toFixed(2)},${p.z.toFixed(2)}`);
  }
});

test('往下没入云海，栏杆的断口也在云海下面；站在哪里面数都在预算里，手机更少', async () => {
  const sea = -drop - 2.5, end = (g, name) => { let y = -99, x = 0; const o = g.children.find((q) => q.name === name); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); if (m.elements[12] > x + .01) { x = m.elements[12]; y = -99; } if (Math.abs(m.elements[12] - x) < .01) y = Math.max(y, m.elements[13]); } return y; };
  const cost = (g) => { let tri = 0, draws = 0; g.traverse((o) => { if (o.isMesh && o.visible) { draws++; tri += (o.geometry.index || o.geometry.attributes.position).count / 3 * o.count; } }); return { tri, draws }; };
  for (const [lowPower, most] of [[false, 150000], [true, 100000]]) {
    const b = await buildStairs({ lowPower, sea }); assert.ok(end(b.group, 'stairs-newel') + 1.79 < sea, '最下面一根望柱');
    let top = { tri: 0, draws: 0 }; for (let x = 0; x <= x1; x += 3) { b.update({ x, z: lanes[1].z }); const c = cost(b.group); if (c.tri > top.tri) top = c; assert.ok(c.draws <= 20); }
    console.log(lowPower ? '手机' : '一般', top); assert.ok(top.tri < most, JSON.stringify(top)); b.dispose();
  }
});

test('离开时停得下来、放得掉', async () => {
  const stop = new AbortController(); stop.abort();
  await assert.rejects(buildStairs({ signal: stop.signal }));
  const s = await buildStairs({ lowPower: true }), scene = new THREE.Scene(); scene.add(s.group); let freed = 0;
  s.group.traverse((o) => o.geometry?.addEventListener('dispose', () => freed++));
  const want = s.group.children.length; s.update({ x: 230, z: lanes[1].z }); s.dispose();
  assert.equal(freed, want); assert.equal(scene.children.length, 0);
});
