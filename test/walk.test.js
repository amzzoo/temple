import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import * as nodeModule from 'node:module';

// 浏览器里 public/*.js 用 './shared/…' 取共享规则；测试里照样对应到 shared/
const toShared = (s, parentURL) => (s.startsWith('./shared/') && parentURL?.includes('/public/') ? new URL('../shared/' + s.slice(9), parentURL).href : s);
if (nodeModule.registerHooks) nodeModule.registerHooks({ resolve: (s, c, next) => next(toShared(s, c.parentURL), c) });
else nodeModule.register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, next) {
  if (s.startsWith('./shared/') && c.parentURL && c.parentURL.includes('/public/')) return next(new URL('../shared/' + s.slice(9), c.parentURL).href, c);
  return next(s, c);
}`));

// 假的"自己"和服务器：服务器确认每一段移动（ev:move），自己的位置照常更新
function setup() {
  const me = { x: 0, z: 14, dx: 0, dz: 14, mt: Date.now() };
  const sent = [];
  return { me, sent };
}
function confirm(walker, me, m) { const c = { x: me.dx, z: me.dz }; Object.assign(me, { x: c.x, z: c.z, dx: m.x, dz: m.z, mt: Date.now() }); walker.onMove(m); }

test('追人走到一半取消（Esc / 点地面）：停下，到了也不会再鞠躬；别的走路不受影响', async () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.UTC(2026, 10, 25, 12) });
  try {
    const { createWalker } = await import('../public/walk.js');
    const { me, sent } = setup();
    const walker = createWalker({ send: (m) => { sent.push(m); return true; }, me: () => me });
    let bowed = 0;
    walker.to({ x: 0, z: 10 }, () => { bowed++; }, null, 'bow:7');
    assert.equal(sent.length, 1);
    confirm(walker, me, sent[0]);
    mock.timers.tick(500);
    assert.equal(walker.drop('bow:8'), false, '别人的记号不能取消这次追人');
    assert.equal(walker.drop('bow:7'), true);
    assert.equal(sent.length, 2, '取消时告诉服务器停在此刻的位置');
    assert.ok(sent[1].z < 14 && sent[1].z > 10);
    mock.timers.tick(10_000);
    assert.equal(bowed, 0, '取消之后不能再走到对方旁边鞠躬');
    assert.equal(walker.busy(), false);

    // 去上香（没有记号）：取消追人不会把它停下
    let lit = 0;
    walker.to({ x: 0, z: 12 }, () => { lit++; });
    assert.equal(walker.drop('bow:7'), false);
    confirm(walker, me, sent.at(-1));
    mock.timers.tick(10_000);
    assert.equal(lit, 1);
  } finally { mock.timers.reset(); }
});
