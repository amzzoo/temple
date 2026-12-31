// scripts/video 的检查：黑帧、空白、冻结、跳格真的抓得到，好好的画面不误报
import test from 'node:test'; import assert from 'node:assert/strict';
import { trouble } from '../scripts/video/judge.mjs'; import { mp4 } from '../scripts/video/mp4.mjs';
const fine = () => Array.from({ length: 60 }, (_, i) => [120, 40, i ? .8 : -1]);
test('好的画面没有异常', () => assert.deepEqual(trouble('a', fine()), []));
test('黑帧、空白、冻结、跳格各报一条', () => {
  const g = fine(); g[20] = [2, 0, .9]; assert.match(trouble('a', g).join(), /第 20 格.*1 格几乎全黑/);
  const e = fine(); e[5] = [200, 1, .9]; assert.match(trouble('a', e).join(), /空白/);
  const f = fine(); for (let i = 30; i < 45; i++) f[i][2] = 0; const said = trouble('a', f); assert.equal(said.length, 1); assert.match(said[0], /第 30 格.*冻结/);
  const j = fine(); j[40][2] = 9; assert.match(trouble('a', j).join(), /第 40 格.*跳/); assert.deepEqual(trouble('a', j, 40), []);
});
test('mp4：每一格的位置和长度都对得上', () => {
  const frames = [5, 9, 7].map((n, i) => ({ key: i === 0, data: Buffer.alloc(n, i + 1) })), b = mp4({ video: { w: 16, h: 8, fps: 30, avcC: Buffer.from([1, 2, 3]), frames } }), i = b.indexOf('stco'), off = b.readUInt32BE(i + 12);
  assert.equal(b.subarray(off).toString('hex'), Buffer.concat(frames.map((f) => f.data)).toString('hex'));
  let n = 0; for (let p = 0; p < b.length; p += b.readUInt32BE(p)) n++; assert.equal(n, 3); // ftyp、moov、mdat 刚好到底
});
