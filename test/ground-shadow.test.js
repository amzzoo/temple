// 踩在地上的影子（#701）：看得见的地面高度和画出来的踏步一致；所有人合起来只画一次；建筑脚下的距离算得对
import './_browser-paths.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elevation, STAGES, buildSumeru } from '../shared/sumeru.js';
import { setWorld } from '../shared/rules.js';

const T = await import('../public/vendor/three.module.min.js');
const { footing, createShadows, contactMap, solidsOf } = await import('../public/scene3d/ground-shadow.js');
const { groundGeometry, FLIGHTS, LANDING } = await import('../public/scene3d/sumeru-scene.js');
const STEPS = { elevation, flights: FLIGHTS, pads: [LANDING] };

test('#701 须弥山：影子踩的高度就是画出来的那一级，不是坡线', () => {
  const floor = new T.Mesh(groundGeometry(), new T.MeshBasicMaterial({ side: T.DoubleSide })), ray = new T.Raycaster(); floor.updateMatrixWorld(); let worst = 0;
  for (let z = 29.87; z > -495; z -= .17317) { if (z < -206 && z > -306) continue; // 广场上有宫殿，另外量
    ray.set(new T.Vector3(1.03, 160, z), new T.Vector3(0, -1, 0)); const y = ray.intersectObject(floor)[0].point.y; worst = Math.max(worst, Math.min(...[0, .02].map((d) => Math.abs(y - footing(STEPS, 1.03, z - d))))); }
  assert.ok(worst < .001, String(worst)); assert.equal(FLIGHTS.length, STAGES.filter((s) => s.stair).length);
});

test('#701 平地高一点的地方、没有阶道的地方', () => {
  const g = { elevation: (x) => x * .1, pads: [{ x0: -1, x1: 1, z0: -1, z1: 1, y: .06 }] };
  assert.equal(footing(g, 0, 0), .06); assert.equal(footing(g, 5, 0), .5);
});

test('#701 影子：全部的人只有一次绘制，跟着人数走；没有人就不画；跨阶道时每一级折一次', () => {
  setWorld({ map: 'sumeru' });
  const scene = new T.Scene(), s = createShadows(), at = (k, i) => { const a = s.mesh.geometry.getAttribute(k); return [a.getX(i), a.getY(i), a.getZ(i), a.getW(i)]; };
  const sun = new T.DirectionalLight(0xffffff, 2); sun.position.set(1, 1, 0); scene.add(sun, s.mesh); scene.updateMatrixWorld(true); scene.userData.ground = STEPS;
  s.begin(0); for (let i = 0; i < 300; i++) s.add(i % 10, -2 - i * .05, 0); s.end();
  let draws = 0; scene.traverse((o) => { if (o.isMesh) draws++; }); assert.equal(draws, 1); assert.equal(s.mesh.geometry.instanceCount, 300); assert.ok(s.mesh.visible);
  assert.ok(s.mesh.geometry.index.count / 3 * 300 < 20000);
  assert.ok(Math.abs(at('at', 3)[0] - 3) < 1e-6, '加大以后前面的还在'); // z = -2.15
  const [depth, , n, rise] = at('stair', 3); assert.ok(Math.abs(depth - .58) < 1e-5 && n === 100 && Math.abs(rise - .16) < 1e-6);
  assert.ok(at('box', 3)[0] < -1.7, '斜影往背光的一边伸'); // 光从 +x 45 度来
  s.begin(1); s.add(0, 24, 0); s.end(); assert.equal(at('stair', 0)[0], 0); // 平地
  scene.userData.ground = undefined; s.begin(2); s.add(3, 4, 0, { level: 7 }); s.end(); assert.equal(at('at', 0)[1], 7); // 场景没有说地面
  s.begin(3); s.end(); assert.equal(s.mesh.visible, false); s.dispose(); assert.equal(s.mesh.parent, null);
});

test('#701 建筑脚下：贴图里的距离', () => {
  const { map, area } = contactMap({ x0: -10, x1: 10, z0: -10, z1: 10 }, [{ x: 0, z: 0, hx: 2, hz: 1 }, { x: 6, z: 6, r: 1 }], 200);
  const d = (x, z) => map.image.data[Math.floor((x - area.x) / area.z * 200) + Math.floor((z - area.y) / area.w * 200) * 200] / 255 * 4 - 1;
  for (const [x, z, v] of [[3.05, .05, 1.05], [.05, .05, -.95], [6.05, 4.05, .95], [-9, -9, 3], [.05, 2.05, 1.05]]) assert.ok(Math.abs(d(x, z) - v) < .03, `${x},${z} ${d(x, z)}`);
  const all = solidsOf(buildSumeru().blocks); assert.ok(all.length >= 4 && all.every((s) => s.r > 0 || s.hx > 0));
});
