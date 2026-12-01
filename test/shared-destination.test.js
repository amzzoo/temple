// shared/ 里每个档都要有去处（#397 审计 7309974059）：公开的，或者在 scripts/shared-private.txt（只给服务器用、不推到 temple-front）。
// 2026-12-01 shared/waitlist.js 两边都不是，私有 → 公开的 Front sync 悄悄红了五个小时；有这条测试，加档的那个 PR 的 CI 就当场红。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { staticRoutes } from '../server/static-routes.js';
import { FILES } from '../scripts/protocol-lock.mjs';

const repo = fileURLToPath(new URL('..', import.meta.url));
const list = (txt) => txt.split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter(Boolean);
const privateOnly = new Set(list(fs.readFileSync(path.join(repo, 'scripts/shared-private.txt'), 'utf8')));
const routed = new Set(Object.keys(staticRoutes(repo)).filter((u) => u.startsWith('/shared/')).map((u) => 'shared/' + u.slice('/shared/'.length)));
// 已经在公开仓库（temple-front 的 shared/）、但浏览器不用的：后台设定表和它的实测性能影响（server/admin.js、main.js 用）。
// 要加档到这里，得先确认它可以公开（#301 请维护者确认）
const PUBLISHED = new Set(['shared/settings.js', 'shared/perf.js']);
const isPublic = (f) => routed.has(f) || FILES.includes(f) || PUBLISHED.has(f);
const shared = fs.readdirSync(path.join(repo, 'shared')).filter((f) => f.endsWith('.js')).map((f) => 'shared/' + f);

test('shared/ 里每个档都有去处：公开的（有对外路由、协议锁、已公开清单），或者在 scripts/shared-private.txt', () => {
  for (const f of shared) {
    assert.ok(isPublic(f) || privateOnly.has(f),
      `${f} 没有去处：只给服务器用的加进 scripts/shared-private.txt；浏览器也要用的加对外路由（server/static-routes.js），公开前先在 #301 请维护者确认`);
    assert.ok(!(isPublic(f) && privateOnly.has(f)), `${f} 又公开又在不公开清单里：两个只能选一个`);
  }
  for (const f of privateOnly) assert.ok(shared.includes(f), `scripts/shared-private.txt 里的 ${f} 不存在了，从清单拿掉`);
});

test('公开的 shared/ 档不能 import 不公开清单里的档（不然 temple-front 那份会 import 一个不存在的档）', () => {
  for (const f of shared.filter(isPublic)) {
    const src = fs.readFileSync(path.join(repo, f), 'utf8');
    for (const [, spec] of src.matchAll(/(?:from|import)\s*\(?\s*['"]\.\/([\w.-]+\.js)['"]/g)) {
      assert.ok(!privateOnly.has('shared/' + spec), `${f} import 了不公开的 shared/${spec}：改成只在服务器那边用，或者先请维护者确认公开`);
    }
  }
});
