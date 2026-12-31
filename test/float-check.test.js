// scripts/shots/float.mjs（#787）：摆几个故意放错的盒子，四种毛病各要报得出来，摆对的不报。
import './_browser-paths.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { pieces, analyse } from '../scripts/shots/float.mjs';
import { gray } from '../scripts/shots/soft.mjs';

const T = await import('../public/vendor/three.module.min.js');

test('float.mjs：浮、闪、偏、缝各报得出来，摆好的不报', () => {
  const scene = new T.Scene();
  const box = (name, w, h, d, x, y, z, color = 0x888888) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color })); m.name = name; m.position.set(x, y, z); scene.add(m); };
  box('ground', 40, 1, 40, 0, -.5, 0);
  box('sits', 1, 1, 1, -10, .5, 0);
  box('hovering', 1, 1, 1, -5, 1.2, 0); // 离地 70 cm
  box('lantern', 1, 1, 1, -5, 1.2, 5); // 挂着的不查
  box('stand', 1, 1, 1, 0, .5, 0); box('lopsided', 1, .4, 1, .45, 1.2, 0); // 往一边偏出 45 cm
  box('tile-a', 1, .2, 1, 5, .1, 0, 0xff0000); box('tile-b', 1, .2, 1, 5.5, .1, 0, 0x0000ff); // 顶面同高、叠一半
  box('left', 1, 1, 1, 10, .5, 0); box('right', 1, 1, 1, 11.003, .5, 0); // 差 3 mm
  const found = analyse(pieces(T, scene)), of = (kind) => found.filter((f) => f.kind === kind).map((f) => [f.name, f.other].filter(Boolean).sort().join('+'));
  assert.deepEqual(of('浮'), ['hovering']);
  assert.ok(Math.abs(found.find((f) => f.kind === '浮').by - .7) < .01);
  assert.deepEqual(of('偏'), ['lopsided']);
  assert.deepEqual(of('闪'), ['tile-a+tile-b']);
  assert.deepEqual(of('缝'), ['left+right']);
});

test('soft.mjs 的 gray：三个通道一样，绿比蓝亮', () => {
  const g = gray({ w: 2, h: 1, px: Buffer.from([0, 255, 0, 0, 0, 255]) });
  assert.equal(g.px[0], g.px[2]);
  assert.ok(g.px[0] > g.px[3]);
});
