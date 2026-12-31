// 经景走到才下载（#676）：每个构件一个档、和来源一致；每一景要的都在；第一次打开网站不载入山水和经景
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { split } from '../scripts/split-models.mjs';
import './_browser-paths.js';
import { staticRoutes } from '../server/static-routes.js';

const { partsOf } = await import('../public/scene3d/sutra.js');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = (f) => fs.readFileSync(path.join(root, f));
const parts = split(read('art/sutra.bin')), layouts = JSON.parse(read('public/models/sutra.json')), routes = staticRoutes(root);

test('拆出来的档和来源一致，都有路由，没有多出来的旧档', () => {
  const files = fs.readdirSync(path.join(root, 'public/models')).filter((f) => /^sutra-.*\.bin$/.test(f));
  assert.deepEqual(files.sort(), [...parts.keys()].map((k) => `sutra-${k}.bin`).sort(), '重跑 node scripts/split-models.mjs');
  for (const [k, b] of parts) { assert.ok(b.equals(read(`public/models/sutra-${k}.bin`)), k); assert.equal(routes[`/models/sutra-${k}.bin`], `public/models/sutra-${k}.bin`); }
  assert.equal(routes['/models/sutra.bin'], undefined);
});

test('每一景要下载的构件都在；有远处版本的一起下载；没有一景要下载超过全部的一半', () => {
  const all = [...parts.values()].reduce((n, b) => n + b.length, 0);
  Object.entries(layouts).forEach(([i, l]) => {
    const need = partsOf(l, +i);
    for (const k of need) { assert.ok(parts.has(k), `${i} ${k}`); if (parts.has(k + 'Far')) assert.ok(need.includes(k + 'Far'), k); }
    assert.ok(need.reduce((n, k) => n + parts.get(k).length, 0) < all / 2, `第 ${i} 景`);
  });
});

test('第一次打开网站：静态 import 和预先载入都碰不到山水、经景、天上各处', () => {
  const seen = new Set(), late = /scene3d\/(mountain|sutra|sutra-path|landscape|daily|pilgrims|lens|realm|land-parts|sumeru-[a-z]+|ground-shadow|trayastrimsa-scene|yama-[a-z]+|naga-[a-z]+|jeta-[a-z]+|tushita-[a-z]+|nirmanarati-[a-z]+|mogao-[a-z]+|songyue-[a-z-]+|sanchi-[a-z]+|ajanta-[a-z]+|toshodaiji-[a-z]+|borobudur-[a-z]+|thaiforest-[a-z]+|vimalakirti-[a-z]+|cave-kit|paranirmita-[a-z]+|backdrop|bc3|finish|gijjhakuta-[a-z]+|foguang-[a-z]+|samye-[a-z]+|jingshansong-[a-z]+|sea-gate|jeweled-stairs|near-far|vaidurya-[a-z]+|dawn-terrace)\.js$/;
  const visit = (f) => {
    if (seen.has(f)) return; seen.add(f);
    for (const m of read(f).toString().matchAll(/^\s*(?:import|export)\b[^;'"]*?(?:from\s*)?['"](\.[^'"]+)['"]/gm)) {
      let g = path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1])); const isFile = (x) => fs.statSync(path.join(root, x), { throwIfNoEntry: false })?.isFile(); if (!isFile(g)) g = g.replace(/^public\//, '');
      if (isFile(g)) visit(g);
    }
  };
  visit('public/app.js'); assert.ok(seen.size > 20);
  assert.deepEqual([...seen].filter((f) => late.test(f)), []);
  for (const m of read('public/index.html').toString().matchAll(/modulepreload" href="([^"]+)"/g)) assert.doesNotMatch(m[1], late);
});

test('快走到时先下载的模型，正好是那一处场景要的那几个；低画质、省流量不做', () => {
  const app = read('public/app.js').toString(), names = (text) => [...text.matchAll(/'([\w-]+)'/g)].map((m) => m[1]);
  const listed = [...app.matchAll(/models: \[([^\]]+)\]/g)].map((m) => names(m[1])), used = (f, re) => names(read(f).toString().match(re)[1]);
  assert.deepEqual([...listed[0]].sort(), [...read('public/scene3d/sumeru-scene.js').toString().matchAll(/model\('(\w+)', signal\)/g)].map((m) => 'sumeru-' + m[1]).sort());
  assert.deepEqual(listed[1], used('public/scene3d/trayastrimsa-scene.js', /const PARTS = \[([^\]]+)\]/));
  for (const n of [...listed[0], ...listed[1].map((n) => 'sutra-' + n)]) assert.ok(routes[`/models/${n}.bin`], n);
  const guard = app.match(/function lookAhead\(\) \{[^}]+\}/)[0]; for (const k of ['ahead[next.map]', 'lowPower', 'saveData', '!placeReady', 'next.near(']) assert.ok(guard.includes(k), k);
});
