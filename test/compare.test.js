// 对比版（docs/COMPARE.md）：模板量得出来，网页只给画面用得到的档
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { locate, pairOf, served, serve, weigh } from '../scripts/compare.mjs';
import { build } from '../experiments/_template/model.js';
import { viewsOf } from '../experiments/views.js';
import { PALACE } from '../shared/trayastrimsa.js';
const T = await import('../public/vendor/three.module.min.js');

test('模板三档都量得出来，面数由近到远递减', async () => {
  const { rows } = await weigh(locate('_template'));
  assert.deepEqual(rows.map((r) => r.tier), ['buildHero', 'build', 'buildFar']);
  assert.ok(rows[0].faces > rows[1].faces && rows[1].faces > rows[2].faces); assert.ok(rows.every((r) => r.bad === 0 && r.draws === 1));
  assert.deepEqual(rows[1].size[1], 2);
});

test('只给文件夹名就找到现有版和新版；例子里现有的帝释宫带着网站的材质，占地一样', async () => {
  const [a, b] = await pairOf('_example'); assert.deepEqual([a.file, b.file], ['experiments/_example/current.js', 'experiments/_example/model.js']);
  const now = (await weigh(a)).rows, next = (await weigh(b)).rows; assert.ok(now[0].faces > now[1].faces && now[1].faces > now[2].faces);
  for (const r of [...now, ...next]) { assert.equal(r.bad, 0); assert.ok(r.size[0] >= PALACE.half * 2 - .5 && r.size[0] < PALACE.half * 2 + 3, r.tier + r.size); }
  const { build: old } = await import('../experiments/_example/current.js'), g = old(T); assert.match(g.children[0].material.customProgramCacheKey(), /traya/); g.userData.dispose();
  await assert.rejects(pairOf('_template'), /current\.js/);
});

test('没有写机位的照实物大小取：全景装得下，近景在人的高度', () => {
  for (const k of [1, 20]) {
    const g = build(T); g.scale.setScalar(k); g.updateMatrixWorld(true); const { full, near } = viewsOf(T, g), cam = new T.PerspectiveCamera(full[6], 1, .01, 1e4); cam.position.set(...full.slice(0, 3)); cam.lookAt(...full.slice(3, 6)); cam.updateMatrixWorld();
    for (const x of [-k, k]) for (const y of [0, 2 * k]) for (const z of [-k, k]) { const p = new T.Vector3(x, y, z).project(cam); assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1, `${k} ${p.toArray()}`); }
    assert.equal(near[1], 1.65); assert.ok(near[2] > k);
  }
});

test('对比网页只听本机，不给仓库里别的档', async () => {
  const s = await serve(locate('_template'), locate('_template'), 0);
  try {
    assert.equal(s.address().address, '127.0.0.1'); const get = async (p) => (await fetch(`http://127.0.0.1:${s.address().port}${p}`)).status;
    for (const p of ['/', '/experiments/_template/model.js', '/public/shared/rules.js', '/public/vendor/three.module.min.js']) assert.equal(await get(p), 200, p);
    for (const p of ['/package.json', '/server/main.js', '/public/%2e%2e/package.json']) assert.equal(await get(p), 404, p);
  } finally { s.close(); s.closeAllConnections(); }
  assert.equal(served('/public/../CLAUDE.md'), null);
});
