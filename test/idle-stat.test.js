// #320 整机第四十二次：/health 的 near 要分得出「近处跳过」和「整群没人动、三层都不算」，才看得出哪个条件没成立
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMetrics } from '../server/metrics.js';

test('#320 /health 的 near.idlePct：整群跳过占观看者的几成', () => {
  const m = createMetrics();
  m.near(1, 0, 100, 80, 30);
  m.near(1, 0, 100, 100, 70);
  m.roll(); const r = m.report({});
  m.stop();
  assert.equal(r.near.skippedPct, 90);
  assert.equal(r.near.idlePct, 50);
});
