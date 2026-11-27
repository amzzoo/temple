import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PERF, METRICS, levelOf, effects, summary } from '../shared/perf.js';
import { SETTINGS } from '../shared/settings.js';

test('#171 等级照数字算：< 10% 低、10–30% 中、> 30% 高；比噪声小（相对或绝对）算噪声', () => {
  assert.equal(levelOf(100, 103, 'cpu'), 0, '差 3 个百分点：噪声');
  assert.equal(levelOf(100, 108, 'cpu'), 1);
  assert.equal(levelOf(100, 120, 'cpu'), 2);
  assert.equal(levelOf(100, 130, 'cpu'), 2);
  assert.equal(levelOf(100, 131, 'cpu'), 3);
  assert.equal(levelOf(100, 50, 'cpu'), 3, '变少也算');
  assert.equal(levelOf(0.9, 1.0, 'down'), 0, '下行只到 0.1 KB/s：差 0.1 是噪声，不是一成');
  assert.equal(levelOf(0.9, 0.4, 'down'), 3);
  assert.equal(levelOf(0, 5, 'cpu'), null, '没有对照值就不算');
});

test('#171 资料：每一行都对得上设定表、有出处（人数场景、版本、报告）；数字的指标都认得；无效的不算等级', () => {
  const keys = new Set(SETTINGS.map((s) => s.key));
  const report = fs.readFileSync(new URL('../docs/loadtest.md', import.meta.url), 'utf8');
  for (const [k, rows] of Object.entries(PERF)) {
    assert.ok(keys.has(k), `${k} 是后台设定`);
    for (const e of rows) {
      assert.ok(e.at && /^[0-9a-f]{7}$/.test(e.ver) && e.ref, `${k} ${e.from} → ${e.to}：要写人数场景、版本、报告`);
      assert.ok(report.includes(e.ref.replace('docs/loadtest.md ', '')), `${k}：报告里有"${e.ref}"`);
      if (e.invalid) { assert.deepEqual(effects(e), [], '实验无效：不算'); assert.ok(e.note, '无效的要写原因'); continue; }
      for (const m of [...Object.keys(e.base), ...Object.keys(e.got)]) assert.ok(METRICS[m], `${k}：认得指标 ${m}`);
      assert.ok(effects(e).length > 0);
    }
  }
  assert.equal(summary('seats'), null, '没量过：未测');
  assert.equal(summary('near.far').level, 3, '远处两层：高');
  assert.equal(summary('near.k').level, 0, 'k 40 / 80：噪声内');
  assert.deepEqual(summary('crowd.ms'), { level: 3, m: 'down' }, '远处人群：影响下行');
});
