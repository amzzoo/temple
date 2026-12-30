// 山门自动调慢（#270，后台 join.auto，默认关）：事件循环忙、山门外有人排队时，实际放人比 joinRate 少；闲了慢慢回到 joinRate。
// joinRate 照旧是上限；/health 和负载面板的 gate 如实说现在照多少放、调慢了几次
import './_static-cache.js'; // 起服务器的共用压好的静态档
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validate } from '../shared/settings.js';
import { start } from '../server/main.js';

const made = [];
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'js-joinauto-')); made.push(d); return d; };

test('山门自动调慢：默认关；开了以后排队又忙就减半、到 autoMin 为止，闲了乘 1.5 回到 joinRate；不排队不调；关掉马上照上限', async () => {
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: tmp(), JOIN_RATE: '100' });
  await new Promise((r) => app.server.once('listening', r));
  const gate = async () => (await (await fetch(`http://127.0.0.1:${app.server.address().port}/health`)).json()).gate;
  try {
    assert.equal(app.cfg['join.auto'], 0, '默认关');
    app.joinTick(500, true);
    assert.deepEqual(await gate(), { rate: 100, actual: null }, '关着：忙也照上限，不显示自动的数字');

    app.applySettings({ 'join.auto': 1, 'join.autoP99': 100, 'join.autoMin': 10 });
    app.joinTick(500, false);
    assert.equal((await gate()).auto, 100, '忙但没人排队：不调');
    app.joinTick(100, true);
    assert.deepEqual(await gate(), { rate: 100, auto: 50, autoDowns: 1, actual: null }, '排队又忙（到门槛）：减半');
    for (const want of [25, 12, 10, 10]) { app.joinTick(300, true); assert.equal((await gate()).auto, want); }
    assert.equal((await gate()).autoDowns, 4, '到了最慢就不再算调慢');
    app.joinTick(80, true);
    assert.equal((await gate()).auto, 10, '在一半和门槛之间：不动');
    for (const want of [15, 23, 35, 53, 80, 100]) { app.joinTick(20, true); assert.equal((await gate()).auto, want, '闲了乘 1.5'); }

    app.joinTick(300, true); assert.equal((await gate()).auto, 50);
    app.applySettings({ 'join.auto': 1, joinRate: 40, 'join.autoP99': 100, 'join.autoMin': 10 });
    assert.equal((await gate()).auto, 40, '上限改得比调慢后的还低：照上限');
    app.joinTick(300, true); assert.equal((await gate()).auto, 20);
    app.applySettings({ 'join.auto': 0, joinRate: 40 });
    assert.deepEqual(await gate(), { rate: 40, actual: null }, '关掉：马上照上限');

    app.applySettings({ 'join.auto': 1, joinRate: 5, 'join.autoP99': 100, 'join.autoMin': 10 });
    app.joinTick(300, true);
    assert.equal((await gate()).auto, 5, 'autoMin 比 joinRate 大：照 joinRate，不往上调');
  } finally { await app.stop(); }
});

test('山门自动调慢的设定：开关只有 0 / 1，门槛要大于 0', () => {
  assert.ok(validate({ 'join.auto': 2 }).errors['join.auto']);
  assert.ok(validate({ 'join.autoP99': 0 }).errors['join.autoP99']);
  assert.ok(validate({ 'join.autoMin': 0 }).errors['join.autoMin']);
  assert.deepEqual(validate({ 'join.auto': 1, 'join.autoP99': 150, 'join.autoMin': 20 }).errors, {});
});
