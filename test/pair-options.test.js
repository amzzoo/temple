import test from 'node:test'; import assert from 'node:assert/strict';
import { options } from '../scripts/shots/pair.mjs';
test('pair.mjs：位置、轮数、开关照写的读；写错的当场说', () => {
  const o = options(['C:/old', 'bamboo', 'at=0,20,0;1,2,3.14', 'eye=0,3,45,0,3,8,55', 'rounds=5', 'pics']);
  assert.equal(o.old, 'C:/old'); assert.deepEqual(o.maps, ['bamboo']); assert.equal(o.rounds, 5); assert.equal(o.pics, true); assert.deepEqual(o.views, [[0, 20, 0], [1, 2, 3.14], [0, 45, 0, [0, 3, 45, 0, 3, 8, 55]]]);
  assert.equal(options(['-', 'yama,naga', 'off=devas']).old, null); assert.equal(options(['-', 'yama', 'off=devas']).off, 'devas');
  for (const bad of [['-'], ['-', 'yama', 'at=1,2'], ['-', 'yama', 'wat'], ['-', 'yama,naga', 'at=1,2,3']]) assert.throws(() => options(bad));
});
