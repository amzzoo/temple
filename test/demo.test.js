import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import * as nodeModule from 'node:module';
import { walkable } from '../shared/room.js';

// 浏览器里 public/*.js 用 './shared/…' 取共享规则（服务器的固定路由把它对应到 shared/）。测试里照样对应过去。
const toShared = (s, parentURL) => (s.startsWith('./shared/') && parentURL?.includes('/public/') ? new URL('../shared/' + s.slice(9), parentURL).href : s);
if (nodeModule.registerHooks) nodeModule.registerHooks({ resolve: (s, c, next) => next(toShared(s, c.parentURL), c) });
else nodeModule.register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, next) {
  if (s.startsWith('./shared/') && c.parentURL && c.parentURL.includes('/public/')) return next(new URL('../shared/' + s.slice(9), c.parentURL).href, c);
  return next(s, c);
}`));

test('演示模式：模拟访客守同样的规则——一段一段走过去，到了才上香、敲钟、点灯', async () => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: Date.UTC(2026, 10, 24, 12) });
  let seed = 42; mock.method(Math, 'random', () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; });
  try {
    const { startDemo } = await import('../public/demo.js');
    const got = [];
    const demo = startDemo((m) => got.push(m));
    demo.send({ t: 'hello', token: 'demo-test-token-0001' });
    for (let i = 0; i < 20 * 60; i++) mock.timers.tick(1000); // 20 分钟
    const snap = got.find((m) => m.t === 'snapshot');
    assert.ok(snap && snap.people.length >= 7);
    for (const p of snap.people) assert.ok(walkable(p.x, p.z), `${p.id} 站在走不了的地方`);
    const moves = got.filter((m) => m.a === 'move');
    assert.ok(moves.length > 20, `只走了 ${moves.length} 段`);
    for (const m of moves) assert.ok(walkable(m.x, m.z));
    const acts = new Set(got.filter((m) => m.t === 'ev').map((m) => m.a));
    for (const a of ['incense', 'bell', 'lamp', 'gassho', 'muyu', 'bow']) assert.ok(acts.has(a), `模拟访客从没做过 ${a}`);
    // 自己也守规则：站在山门内不能敲钟
    const before = got.length;
    demo.send({ t: 'do', a: 'incense' });
    mock.timers.tick(100);
    assert.ok(got.slice(before).some((m) => m.t === 'no' && m.a === 'incense' && m.reason === 'far'));
  } finally {
    mock.timers.reset();
    mock.restoreAll();
  }
});
