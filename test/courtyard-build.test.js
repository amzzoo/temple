// 那烂陀寺的院落一格一步地建（#758）；灯从一开始就在，盏数从头到尾不变，建完那一刻不用把所有材质重编一遍
import './_browser-paths.js';
import test from 'node:test'; import assert from 'node:assert/strict';
import { buildWorld } from '../shared/world.js';
const T = await import('../public/vendor/three.module.min.js'), { createCourtyards } = await import('../public/scene3d/courtyard-art.js');

// 假的 canvas：贴图画什么都行，这里只看几何和灯
const blank = (o) => new Proxy(o, { get: (t, k) => (k in t ? t[k] : typeof k === 'symbol' ? undefined : () => blank({})), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => { const c = { width: 1, height: 1 }; c.getContext = () => blank({ canvas: c, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }); return c; } };

test('院落一步一步建得完；没建完整组不出现；灯的盏数从头到尾一样', () => {
  const scene = new T.Scene(), effects = { relief: {}, supportVersion: 0, heightAt: () => 0, groundAt: () => 0, lampLightMap: { uniforms: {} } }; scene.fog = new T.Fog(0xffffff, 1, 100);
  const c = createCourtyards(scene, buildWorld(), effects), lights = () => { let n = 0; scene.traverseVisible((o) => { if (o.isLight) n++; }); return n; };
  assert.equal(c.ready, false); const before = lights(); let steps = 0;
  while (!c.ready && steps < 200) { assert.equal(lights(), before); c.step(); steps++; }
  assert.ok(c.ready, steps + ' 步还没建完'); assert.ok(steps < 60, steps + ' 步'); for (const on of [true, false]) c.update({ x: 34, y: 1, z: -35 }, { dir: new T.Vector3(.3, .8, .5), day: 1, clear: true, glow: .5, power: 1, focal: 800, tms: 0, lampLight: { on: true, strength: 1 } }, { on, distance: 40, ridges: 1, pollen: 0 }); // 建好以后每一帧都会跑：这里出错整个画面就停住（#788 出过）
  const after = lights(); console.log('步数', steps, '灯', before, '→', after);
  assert.equal(before, 3); assert.equal(after, before); c.dispose(); assert.equal(lights(), 0);
});
