// 不开浏览器的画图脚本 scripts/shots/soft.mjs（#787）：画得出东西、PNG 读写得回、拼图和左右并排的大小、几个场景各有 6 个机位
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three.module.min.js';
import { LOOKS, beside, decode, encode, half, pick, render, sheet, viewsOf } from '../scripts/shots/soft.mjs';

test('画一个方块，存成 PNG 读回来一样，拼成 6 格再左右并排', () => {
  const scene = new T.Scene(); scene.add(new T.Mesh(new T.BoxGeometry(2, 2, 2), new T.MeshStandardMaterial({ color: 0xff0000 }))); scene.updateMatrixWorld(true);
  const look = { w: 64, h: 40, fov: 50, far: 100, L: [0, 1, 1], materials: true, amb: .4, key: .8, skip: () => false, sky: () => [0, 0, 1], fog: () => [0, 0] };
  const view = { cam: [0, 0, 8], look: [0, 0, 0] }, red = render({ scene, look, view }), white = render({ scene, look, view, white: true });
  const at = (im, x, y) => [...im.px.subarray((y * im.w + x) * 3, (y * im.w + x) * 3 + 3)];
  assert.equal(red.count, 12);
  assert.ok(at(red, 32, 20)[0] > 100 && at(red, 32, 20)[2] === 0);
  assert.equal(at(white, 32, 20)[0], at(white, 32, 20)[2]);
  assert.ok(at(red, 1, 1)[0] === 0 && at(red, 1, 1)[2] >= 254); // 背景是天色
  assert.deepEqual(decode(encode(red)).px, red.px);
  const one = sheet(Array(6).fill(half(red)));
  assert.deepEqual([one.w, one.h], [32 * 3 + 12, 20 * 2 + 6]);
  assert.equal(beside(one, one).w, one.w * 2 + 16);
});

test('gijjhakuta、borobudur、naga、traya 各取得到 6 个机位', async () => {
  for (const s of ['gijjhakuta', 'borobudur', 'naga', 'traya']) {
    const views = await viewsOf(s), names = pick(views, LOOKS[s === 'traya' ? 'trayastrimsa' : s]);
    assert.equal(names.length, 6, s);
    assert.ok(names.filter((n) => views[n]).length >= 4, s);
  }
});
