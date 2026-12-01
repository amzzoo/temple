import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { semiSpaceMB, v8Flags } from '../server/flags.js';
import { SETTINGS } from '../shared/settings.js';

const FLAGS = fileURLToPath(new URL('../server/flags.js', import.meta.url)); // 不用 .pathname（Windows 上是 /C:/…）
const run = (env, settings) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'js-flags-'));
  if (settings !== undefined) fs.writeFileSync(path.join(dir, 'settings.json'), typeof settings === 'string' ? settings : JSON.stringify(settings));
  try { return execFileSync(process.execPath, [FLAGS], { env: { PATH: process.env.PATH, DATA_DIR: dir, ...env }, encoding: 'utf8' }); }
  finally { fs.rmSync(dir, { recursive: true, force: true }); }
};

test('新生代大小（#72）：要重启的后台设定，默认 16（#331；0 = 照 V8 自己决定）', () => {
  const row = SETTINGS.find((s) => s.key === 'node.semiSpaceMB');
  assert.equal(row.def, 16); assert.equal(row.min, 0); assert.ok(!row.live);
  assert.deepEqual(v8Flags(0), []); assert.deepEqual(v8Flags(16), ['--max-semi-space-size=16']);
});

test('V8 参数：后台改过的值 > 环境变量 > 默认；不对的值不用', () => {
  assert.equal(semiSpaceMB({}, null), 16, '默认 16（#331）');
  assert.equal(semiSpaceMB({ NODE_SEMI_SPACE_MB: '8' }, null), 8);
  assert.equal(semiSpaceMB({ NODE_SEMI_SPACE_MB: '8' }, { 'node.semiSpaceMB': 16 }), 16);
  assert.equal(semiSpaceMB({ NODE_SEMI_SPACE_MB: '8' }, { 'node.semiSpaceMB': -1 }), 8, '存档的值不对：照环境变量');
  assert.equal(semiSpaceMB({ NODE_SEMI_SPACE_MB: 'x' }, { 'node.semiSpaceMB': 'big' }), 16);
  assert.equal(semiSpaceMB({}, [8]), 16);
});

test('server/flags.js 照 DATA_DIR/settings.json 印出参数；没有、坏掉的存档都不出错（退出码 0、照默认 16）', () => {
  assert.equal(run({}, { 'node.semiSpaceMB': 16, seats: 50 }), '--max-semi-space-size=16');
  assert.equal(run({ NODE_SEMI_SPACE_MB: '32' }, undefined), '--max-semi-space-size=32');
  assert.equal(run({}, undefined), '--max-semi-space-size=16', '没有存档：照默认 16（#331）');
  assert.equal(run({}, '{坏掉的'), '--max-semi-space-size=16');
  assert.equal(run({}, { 'node.semiSpaceMB': 0 }), '');
});

test('印出来的参数接在 node 后面真的生效（新生代变小）', () => {
  const ns = (args) => Number(execFileSync(process.execPath, [...args, '-e',
    "const v8=require('v8');let k=[];for(let r=0;r<100;r++){const a=[];for(let i=0;i<20000;i++)a.push({i});k=a}process.stdout.write(String(v8.getHeapSpaceStatistics().find(s=>s.space_name==='new_space').space_size))"], { encoding: 'utf8' }));
  const small = ns(run({}, { 'node.semiSpaceMB': 1 }).split(' ')), big = ns(run({}, { 'node.semiSpaceMB': 16 }).split(' '));
  assert.ok(small < big, `1 MB ${small} < 16 MB ${big}`);
});

test('setup：systemd 先跑 flags.js、exec 换成 node（$$ 在 unit 里是一个 $）', () => {
  const s = fs.readFileSync(new URL('../deploy/setup-ec2.sh', import.meta.url), 'utf8');
  assert.match(s, /^ExecStart=\/bin\/sh -c 'exec \$\(command -v node\) \\\$\\\$\(\$\(command -v node\) server\/flags\.js\) server\/main\.js'$/m);
});
