import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import * as T from '../public/vendor/three.module.min.js';
const { sunShade } = await import('../public/scene3d/grounded.js');

function makeShade() {
  let surface = null;
  const renderer = {
    getRenderTarget: () => surface, setRenderTarget(t) { surface = t; },
    autoClear: true, shadowMap: { enabled: false }, clear() {}, render() {},
  };
  return sunShade({ renderer, dir: [1, 2, 1], size: 32, box: { x0: -1, x1: 1, y0: 0, y1: 1, z0: -1, z1: 1 } });
}

test('日影未画完也能绑定深度比较贴图，画完才释放占位图', async () => {
  const shade = makeShade(), { sunDepth, sunReady } = shade.uniforms, spare = sunDepth.value;
  assert.ok(spare?.isDepthTexture && spare.version > 0);
  assert.equal(spare.compareFunction, T.LessEqualCompare);
  assert.equal(spare.image.width, 1);
  let freed = 0;
  spare.addEventListener('dispose', () => freed++);
  const geometry = new T.PlaneGeometry();
  await shade.draw([{ geometry, all: new T.Matrix4().elements }], async () => {
    assert.equal(sunDepth.value, spare);
    assert.equal(sunReady.value, 0);
    assert.equal(freed, 0);
  });
  assert.equal(sunDepth.value.image.width, 32);
  assert.equal(sunDepth.value.compareFunction, T.LessEqualCompare);
  assert.equal(freed, 1);
  shade.dispose(); geometry.dispose();
  assert.equal(freed, 1);
  assert.equal(sunDepth.value, null);
});

test('首屏后直接离开也释放占位图', () => {
  const shade = makeShade();
  let freed = 0;
  shade.uniforms.sunDepth.value.addEventListener('dispose', () => freed++);
  shade.dispose(); shade.dispose();
  assert.equal(freed, 1);
  assert.equal(shade.uniforms.sunDepth.value, null);
});
