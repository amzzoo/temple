import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
const { crown } = await import('../public/scene3d/thaiforest-trees.js');

// 叶簇可能弯折。取长度一半处的横截面中心，单段用两端的中点。
function centres(mesh, folds) {
  const pos = mesh.getAttribute('position'), out = [];
  for (let i = 0; i < pos.count; i += 2 * (folds + 1)) {
    const ids = folds === 1 ? [i,i+1,i+2,i+3] : [i+2,i+3];
    out.push(['getX','getY','getZ'].map(get => ids.reduce((n,j) => n + pos[get](j), 0) / ids.length));
  }
  return out;
}
for (const low of [false, true]) test('泰国森林远档沿用近档枝叶中点，面数不变，低画质=' + low, () => {
  for (const k of [0,1,2]) {
    const near = crown(k,true,low), far = crown(k,false,low);
    const per = low ? 15 : 24, keep = low ? 7 : 9, limbs = k === 2 ? 10 : 14;
    assert.equal(near.index.count / 3, limbs * per * (low ? 2 : 4));
    assert.equal(far.index.count / 3, limbs * keep * 2);
    const a = centres(near,low ? 1 : 2), b = centres(far,1);
    for (let j = 0; j < b.length; j++) {
      const ref = a[Math.floor(j / keep) * per + j % keep];
      assert.ok(b[j].every((v, axis) => Math.abs(v - ref[axis]) < 1e-5), 'tree '+k+' cluster '+j);
    }
    near.dispose(); far.dispose();
  }
});
