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

test('走到物件旁边：要先走时才调用 onWalk（带估计的时间），已经在旁边就直接做、不提示', async () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.UTC(2026, 10, 25, 12) });
  try {
    const { createWalker } = await import('../public/walk.js');
    const { WALK_SPEED } = await import('../shared/rules.js');
    const { me, sent } = setup();
    const walker = createWalker({ send: (m) => { sent.push(m); return true; }, me: () => me });
    const walks = []; let rung = 0;
    walker.toObject('bell', () => { rung++; }, null, (ms) => walks.push(ms));
    assert.equal(walks.length, 1, '要走过去：提示一次');
    assert.equal(rung, 0, '还没到');
    assert.ok(walks[0] > 0 && walks[0] < 60_000, `估计 ${walks[0]} 毫秒`);
    // 一段一段确认，走到为止
    for (let i = 0; i < 10 && walker.busy(); i++) { confirm(walker, me, sent.at(-1)); mock.timers.tick(30_000); }
    assert.equal(rung, 1, '到了才做');
    const first = sent[0], dist = Math.hypot(first.x - 0, first.z - 14);
    assert.ok(walks[0] >= (dist / WALK_SPEED) * 1000 - 1, '估计的时间至少是第一段的时间');
    // 已经在钟旁边：直接做，不调用 onWalk
    walker.toObject('bell', () => { rung++; }, null, (ms) => walks.push(ms));
    assert.equal(rung, 2);
    assert.equal(walks.length, 1);
    // 走不过去（没有连线）：不提示"正在走过去"
    const off = createWalker({ send: () => false, me: () => ({ x: 0, z: 14, dx: 0, dz: 14, mt: Date.now() }) });
    let failed = null;
    off.toObject('bell', () => {}, (r) => { failed = r; }, (ms) => walks.push(ms));
    assert.equal(failed, 'offline');
    assert.equal(walks.length, 1);
  } finally { mock.timers.reset(); }
});
