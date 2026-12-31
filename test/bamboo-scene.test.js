// 竹林精舍的画面（重做，接在 realm.js 上）：蒲团和共享地图一个对一个（点得到、坐得下），三角形在预算里。整个场景真的建一遍（不用浏览器、不用显卡）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { setWorld, WORLD } from '../shared/rules.js';
import { cushionLayout, cushionAt } from '../shared/cushions.js';

const T = await import('../public/vendor/three.module.min.js');
const { buildScene } = await import('../public/scene3d/bamboo-scene.js');

test('蒲团一个对一个、朝向照共享地图；面数在预算里（手机更少）', async () => {
  const was = WORLD.courts; setWorld({ map: 'bamboo' });
  try {
    for (const [low, most] of [[false, 295000], [true, 175000]]) {
      const scene = new T.Scene(), b = await buildScene({ scene, renderer: null, lowPower: low });
      const points = cushionLayout(WORLD).flatMap((r) => r.points), seats = b.cushions.meshes.flatMap((m) => m.userData.cushions);
      assert.equal(seats.length, points.length);
      for (const p of points) assert.equal(b.seatYaw(p), cushionAt(WORLD, p.x, p.z).yaw);
      let tris = 0, draws = 0;
      b.root.traverse((o) => { if (!o.isMesh) return; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); draws++; });
      assert.ok(tris <= most, `${low ? '手机' : '整套'} ${tris}`); assert.ok(draws <= 150, `绘制 ${draws}`);
      b.update(16); b.dispose(); assert.equal(scene.children.length, 0);
    }
  } finally { setWorld({ courts: was }); }
});
