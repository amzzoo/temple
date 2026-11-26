import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createStore } from '../server/store.js';

const made = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'js-store-')); made.push(d); return d; };
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
const read = (s) => JSON.parse(fs.readFileSync(s.file, 'utf8'));

test('saveSoon：合并连续的变化，异步写完后文件就是最新的；记下 stringify 和写入的耗时', async () => {
  const times = [];
  const s = createStore(tmp(), 'state.json', { delayMs: 20, time: (n, ms) => times.push([n, ms]) });
  let v = 0;
  for (let i = 0; i < 5; i++) { v = i; s.saveSoon(() => ({ v })); }
  await s.idle();
  assert.deepEqual(read(s), { v: 4 });
  assert.deepEqual(times.map((t) => t[0]), ['save', 'saveWrite'], '5 次变化只存一次');
  assert.ok(times.every((t) => t[1] >= 0));
  assert.equal(fs.existsSync(s.file + '.tmp-async'), false, '临时文件改名掉了');
});

test('saveSoon：写的时候又有变化，写完再存一次最新的（同一时间只有一个在途）', async () => {
  const s = createStore(tmp(), 'state.json', { delayMs: 5 });
  let v = 1, calls = 0;
  const get = () => { calls++; return { v, big: 'x'.repeat(200_000) }; };
  s.saveSoon(get);
  await new Promise((r) => setTimeout(r, 15)); // 第一次已经开始写
  v = 2; s.saveSoon(get); v = 3; s.saveSoon(get);
  await s.idle();
  assert.equal(read(s).v, 3);
  assert.equal(calls, 2, '中间的版本不存');
});

test('saveNow：同步写完；在它之前开始的异步写入不会盖掉它；之后照样可以 saveSoon', async () => {
  const s = createStore(tmp(), 'state.json', { delayMs: 5 });
  s.saveSoon(() => ({ v: 'old', big: 'x'.repeat(500_000) }));
  await new Promise((r) => setTimeout(r, 10)); // 异步写入在途
  s.saveNow({ v: 'now' });
  assert.deepEqual(read(s), { v: 'now' }, 'saveNow 回来时就写好了');
  await s.idle();
  assert.deepEqual(read(s), { v: 'now' }, '旧的异步写入没有改名盖掉它');
  assert.equal(fs.existsSync(s.file + '.tmp-async'), false);
  s.saveSoon(() => ({ v: 'later' }));
  await s.idle();
  assert.deepEqual(read(s), { v: 'later' });
});

test('坏的存档改名保留，从空状态开始', () => {
  const s = createStore(tmp());
  fs.writeFileSync(s.file, '{坏');
  const orig = console.error; console.error = () => {};
  try { assert.equal(s.load(), null); } finally { console.error = orig; }
  assert.ok(fs.readdirSync(path.dirname(s.file)).some((f) => f.startsWith('state.json.corrupt-')));
  assert.equal(createStore(tmp()).load(), null, '没有存档也是 null');
});
