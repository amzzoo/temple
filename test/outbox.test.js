import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOutbox, pack } from '../server/outbox.js';
import { unpack } from '../public/conn.js';

test('发送队列：一条原样发，多条合并成数组；顺序不变，浏览器拆开后和原来一样（#72）', () => {
  const sent = [];
  const ob = createOutbox((key, text, n) => sent.push([key, text, n]));
  const a = {}, b = {};
  ob.push(a, '{"t":"ev","a":"move","id":"x","x":1,"z":2}');
  ob.push(a, '{"t":"count","n":3}');
  ob.push(b, '{"t":"pong"}');
  assert.equal(ob.pending(a), 2);
  assert.equal(sent.length, 0, '还没到时间，不发');
  ob.flushAll();
  assert.equal(sent.length, 2, '每个连接一帧');
  const [ka, ta, na] = sent.find((s) => s[0] === a);
  assert.equal(na, 2);
  assert.deepEqual(unpack(ta), [{ t: 'ev', a: 'move', id: 'x', x: 1, z: 2 }, { t: 'count', n: 3 }]);
  assert.equal(sent.find((s) => s[0] === b)[1], '{"t":"pong"}', '只有一条就不包数组');
  assert.equal(ob.pending(a), 0);
  ob.flushAll();
  assert.equal(sent.length, 2, '空的不发');
  void ka;
});

test('发送队列：flush 一个连接只发它的；drop 丢掉；flushAll 里再 push 的排到下一轮', () => {
  const sent = [];
  let ob;
  ob = createOutbox((key, text) => { sent.push([key, text]); if (key === 'a' && text === '1') ob.push('a', '2'); });
  ob.push('a', '1'); ob.push('b', 'x'); ob.push('c', 'y');
  ob.flush('a');
  assert.deepEqual(sent, [['a', '1']]);
  assert.equal(ob.pending('a'), 1, 'write 里 push 的留在队列');
  ob.drop('c');
  ob.flushAll();
  assert.deepEqual(sent, [['a', '1'], ['b', 'x'], ['a', '2']]);
});

test('unpack：一个对象、数组都可以；不是 JSON、不是对象的丢掉', () => {
  assert.deepEqual(unpack('{"t":"pong"}'), [{ t: 'pong' }]);
  assert.deepEqual(unpack('[{"t":"a"},{"t":"b"}]'), [{ t: 'a' }, { t: 'b' }]);
  assert.deepEqual(unpack('not json'), []);
  assert.deepEqual(unpack('[1,null,"x",[],{"t":"ok"}]'), [{ t: 'ok' }]);
  assert.deepEqual(unpack('5'), []);
  assert.equal(pack(['{"a":1}']), '{"a":1}');
  assert.equal(pack(['{"a":1}', '{"b":2}']), '[{"a":1},{"b":2}]');
});
