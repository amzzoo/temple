// 祇园夜里「贫女一灯」（public/scene3d/jeta-night.js，经文见 docs/sutra/places/jeta.md）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import * as T from '../public/vendor/three.module.min.js';
import { setWorld } from '../shared/rules.js';
import { walkable } from '../shared/room.js';
const { BENCH, DOOR, LOOP, buildScene, lampRows, play } = await import('../public/scene3d/jeta-night.js');

setWorld({ map: 'jeta' });

test('夜里：别的灯天亮前全灭（「諸燈盡滅唯此獨燃」），灯不在经里数目上瞎加真光源，面数在上限里', async () => {
  assert.ok(lampRows().length > 500 && lampRows(true).length > 300 && lampRows(true).length < lampRows().length);
  assert.ok(lampRows().every((l) => l.off > 20 && l.off < 57));
  globalThis.fetch = async () => { throw new Error('no'); };
  for (const low of [false, true]) {
    const scene = new T.Scene(), built = await buildScene({ scene, lowPower: low });
    let tris = 0, lights = 0;
    scene.traverseVisible((o) => { if (o.isLight) lights++; if (o.isMesh) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } });
    assert.equal(lights, 2, '只有原来的日光和天光');
    assert.ok(tris + 26000 < (low ? 180000 : 280000), `${tris} 面加上贫女`);
    built.dispose(); assert.equal(scene.children.length, 0);
  }
});

test('访客在矮案边站一站点着自己的一盏，天亮前和别的灯一起灭', async () => {
  globalThis.fetch = async () => { throw new Error('no'); };
  const scene = new T.Scene(), built = await buildScene({ scene, lowPower: true });
  const at = new T.Vector3(BENCH.x, 2, BENCH.z + .8), own = () => scene.getObjectByName('own-flame');
  let ms = 0; const run = (sec) => { for (let i = 0; i < sec * 10; i++) built.update(ms += 100, at); };
  run(.5); assert.equal(own(), undefined);
  run(2); assert.ok(own());
  run(60); assert.ok(own(), '别的灯灭了它还亮着一会儿'); run(55); assert.equal(own(), undefined);
  built.dispose();
});

test('目连扇灯的一夜：一轮之内两位比丘的位置连得上；走进讲堂看的那一点走得到', () => {
  for (let t = 45, was = null; t < LOOP - 4; t += .2) { const p = play(t).monks[0].pose; if (was) assert.ok(Math.hypot(p.x - was.x, p.z - was.z) < .25, `${t}`); was = p; }
  assert.ok(walkable(DOOR.x, DOOR.z) && walkable(BENCH.x, BENCH.z + .8));
});
