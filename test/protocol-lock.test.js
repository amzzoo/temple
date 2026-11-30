// #330（#144 D4）：改了浏览器也用的规则档，就要加 PROTOCOL（旧页面会被请去刷新）；确定相容才更新记录
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FILES, LOCK, digest, protocolOf } from '../scripts/protocol-lock.mjs';

test('#330 浏览器也用的规则档有变，PROTOCOL 也要变（或明确记下这次相容）', () => {
  const lock = JSON.parse(fs.readFileSync(LOCK, 'utf8'));
  const changed = FILES.filter((f) => lock.files[f] !== digest(f));
  const p = protocolOf();
  if (p !== lock.protocol) {
    assert.fail(`PROTOCOL 从 ${lock.protocol} 改成 ${p}：执行 node scripts/protocol-lock.mjs 更新 test/protocol-lock.json`);
  }
  assert.deepEqual(changed, [], `${changed.join('、')} 改了、PROTOCOL 没变（还是 ${p}）。浏览器也用这些档：要嘛 PROTOCOL 加 1，要嘛确定旧页面照旧对得上，执行 node scripts/protocol-lock.mjs "为什么相容"`);
});

test('#330 记录涵盖每一个浏览器也载入的 shared/ 档', () => {
  const src = ['../server/main.js', '../server/static-routes.js'].map((f) => new URL(f, import.meta.url)).filter((u) => fs.existsSync(u)).map((u) => fs.readFileSync(u, 'utf8')).join('\n'); // 路由表在 #347 起搬到 static-routes.js
  const served = (src.match(/'\/shared\/[a-z-]+\.js'/g) || []).map((s) => s.slice(2, -1));
  assert.ok(served.length > 0, '找不到路由表里的 shared/ 档');
  for (const f of new Set(served)) assert.ok(FILES.includes(f), `${f} 浏览器会载入，要加进 scripts/protocol-lock.mjs 的 FILES`);
});
