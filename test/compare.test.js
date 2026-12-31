// 对比版（docs/COMPARE.md）：模板量得出来，网页只给画面用得到的档
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { locate, served, serve, weigh } from '../scripts/compare.mjs';

test('模板三档都量得出来，面数由近到远递减', async () => {
  const { rows } = await weigh(locate('_template'));
  assert.deepEqual(rows.map((r) => r.tier), ['buildHero', 'build', 'buildFar']);
  assert.ok(rows[0].faces > rows[1].faces && rows[1].faces > rows[2].faces); assert.ok(rows.every((r) => r.bad === 0 && r.draws === 1));
  assert.deepEqual(rows[1].size[1], 2);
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
