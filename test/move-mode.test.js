// 移动方式（MOVE_MODE，#10 / #450）：后台 move.mode 0 自动、1 一直可以键盘走、2 只能点地面走。
// 服务器照负载算出 cfg 的 move.click（1 = 现在只能点地面走）发给浏览器：自动时连续 autoWin 个窗口忙才切过去，连续 autoBackWin 个窗口闲才切回来
import './_static-cache.js'; // 起服务器的共用压好的静态档
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { PROTOCOL } from '../shared/rules.js';
import { decode } from '../shared/wire.js';
import { validate, effective } from '../shared/settings.js';
import { start } from '../server/main.js';

const made = [];
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'js-move-')); made.push(d); return d; };

function client(port) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { 'X-Forwarded-For': '10.7.0.1' } });
  const msgs = [], waiters = [];
  ws.on('message', (d, bin) => { for (const m of decode(d, bin)) { msgs.push(m); for (const w of [...waiters]) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.res(m); } } });
  ws.on('error', () => {});
  ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: 'movemode' + 'x'.repeat(16) })));
  return {
    msgs,
    next(pred, ms = 3000) { const from = msgs.length; return new Promise((res, rej) => { const w = { pred, res }; waiters.push(w); setTimeout(() => rej(new Error('等不到：' + JSON.stringify(msgs.slice(from)).slice(0, 300))), ms); }); },
    close() { if (ws.readyState === WebSocket.CLOSED) return Promise.resolve(); ws.close(); return new Promise((r) => ws.once('close', r)); },
  };
}

test('移动方式：自动时忙了几个窗口才只能点地面走，闲了几个窗口才恢复；一直 / 只能点照设定，马上发 cfg', async () => {
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: tmp() });
  await new Promise((r) => app.server.once('listening', r));
  const c = client(app.server.address().port);
  try {
    const snap = await c.next((m) => m.t === 'snapshot');
    assert.equal(snap.cfg['move.mode'], 0, '默认自动');
    assert.equal(snap.cfg['move.click'], 0, '平常可以键盘走');
    app.applySettings({ 'move.autoP99': 100, 'move.autoWin': 2, 'move.autoBackP99': 50, 'move.autoBackWin': 3 });
    const cfgs = () => c.msgs.filter((m) => m.t === 'cfg').length;
    // 忙一个窗口：还不切
    let n = cfgs(); app.moveTick(150); await new Promise((r) => setTimeout(r, 400)); assert.equal(cfgs(), n, '一个窗口忙还不切');
    // 中间闲了一下：重新算
    app.moveTick(30); app.moveTick(150); await new Promise((r) => setTimeout(r, 400)); assert.equal(cfgs(), n, '不是连续的不算');
    // 连续两个窗口忙：只能点地面走
    let got = c.next((m) => m.t === 'cfg'); app.moveTick(160);
    assert.equal((await got).cfg['move.click'], 1);
    // 闲两个、中间又在门槛之间（不算闲）、再闲三个才恢复
    n = cfgs(); app.moveTick(10); app.moveTick(10); app.moveTick(70); app.moveTick(10); app.moveTick(10);
    await new Promise((r) => setTimeout(r, 400)); assert.equal(cfgs(), n, '还没连续闲三个窗口');
    got = c.next((m) => m.t === 'cfg'); app.moveTick(10);
    assert.equal((await got).cfg['move.click'], 0, '连续闲三个窗口：恢复');
    // 只能点地面走（2）：存了马上发；负载怎样都一样
    got = c.next((m) => m.t === 'cfg' && m.cfg['move.click'] === 1); app.applySettings({ 'move.mode': 2 });
    assert.equal((await got).cfg['move.mode'], 2);
    // 一直可以键盘走（1）：忙也不切
    got = c.next((m) => m.t === 'cfg' && m.cfg['move.click'] === 0); app.applySettings({ 'move.mode': 1 });
    await got;
    n = cfgs(); for (let i = 0; i < 5; i++) app.moveTick(500); await new Promise((r) => setTimeout(r, 400)); assert.equal(cfgs(), n, 'move.mode 1：忙也一直可以键盘走');
  } finally { await c.close(); await app.stop(); }
});

test('移动方式：两个门槛的关系要对（闲的门槛小于忙的），不对就这一对用默认', () => {
  assert.equal(validate({ 'move.autoP99': 80, 'move.autoBackP99': 80 }).errors['move.autoBackP99'] !== undefined, true);
  assert.equal(validate({ 'move.autoP99': 80, 'move.autoBackP99': 40 }).ok, true);
  assert.equal(validate({ 'move.mode': 3 }).ok, false, '只有 0、1、2');
  const e = effective({ 'move.autoP99': 30, 'move.autoBackP99': 60 });
  assert.equal(e.values['move.autoP99'], 100); assert.equal(e.values['move.autoBackP99'], 50);
});
