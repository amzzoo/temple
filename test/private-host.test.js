// 压测程序只连本机或内网：四支共用的内网判断，和服务器的 isPrivate 一样；各支自己不再另写
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isPrivate } from '../scripts/private-host.mjs';
import { isPrivate as server } from '../server/main.js';

test('内网才放行，公网一律不放，和服务器同一个范围', () => {
  for (const a of ['10.0.0.1', '172.16.0.1', '172.26.8.25', '172.31.255.255', '192.168.1.5']) { assert.equal(isPrivate(a), true, a); assert.equal(server(a), true, a); }
  for (const a of ['8.8.8.8', '172.15.0.1', '172.32.0.1', '192.169.0.1', '11.0.0.1', '0.0.0.0', '10.0.0.1.example.com', 'example.com', '::1', '']) { assert.equal(isPrivate(a), false, a); assert.equal(server(a), false, a); }
  for (const f of ['burstload', 'loadtest', 'pageload', 'watchload']) { const s = fs.readFileSync(new URL(`../scripts/${f}.js`, import.meta.url), 'utf8'); assert.match(s, /import \{ isPrivate \} from '\.\/private-host\.mjs'/); assert.match(s, /\|\| isPrivate\(/, f); }
});
