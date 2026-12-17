// scripts/check-ipv6.mjs 的判断（temple-front#169）：有 AAAA 时 v6 的 443 必须通，不通要说出是 Lightsail IPv6 防火墙
// 样本照 2026-12-17 14:58 UTC Globalping 的真实结果（v6 80 通、v6 443 超时、v4 443 通）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize, verdict, CHECKS } from '../scripts/check-ipv6.mjs';

const probe = (city) => ({ city, country: 'SG', asn: 8888 });
const okRes = (code) => ({ probe: probe('Singapore'), result: { status: 'finished', statusCode: code, timings: { tcp: 2 }, resolvedAddress: '2406:da18::1' } });
const timeout = { probe: probe('Tokyo'), result: { status: 'failed', rawOutput: 'Request timed out while establishing the TCP connection.', timings: { tcp: null } } };
const m = (...results) => ({ status: 'finished', results });

test('summarize：有状态码算通（301 也算），超时算不通', () => {
  const s = summarize(m(okRes(301), okRes(200), timeout));
  assert.equal(s.ok, 2);
  assert.equal(s.fail, 1);
  assert.match(s.lines[2], /Tokyo.*timed out/);
  assert.deepEqual(summarize(undefined), { ok: 0, fail: 0, lines: [] });
});

test('verdict：12-17 的情形 → 1，并指出 Lightsail IPv6 防火墙', () => {
  const v = verdict(true, {
    'v6-80': summarize(m(okRes(301), okRes(301), okRes(301))),
    'v6-443': summarize(m(timeout, timeout, timeout)),
    'v4-443': summarize(m(okRes(200), okRes(200), okRes(200))),
  });
  assert.equal(v.code, 1);
  assert.match(v.text, /3\/3/);
  assert.match(v.text, /IPv6 firewall/);
});

test('verdict：没有 AAAA → 0；v6 443 全通 → 0', () => {
  assert.equal(verdict(false, {}).code, 0);
  const all = summarize(m(okRes(200), okRes(200)));
  assert.equal(verdict(true, { 'v6-80': all, 'v6-443': all, 'v4-443': all }).code, 0);
});

test('verdict：v4 也不通、或没有结果 → 2（测不成，不怪 v6）', () => {
  const dead = summarize(m(timeout, timeout));
  assert.equal(verdict(true, { 'v6-80': dead, 'v6-443': dead, 'v4-443': dead }).code, 2);
  assert.equal(verdict(true, {}).code, 2);
  assert.equal(verdict(true, { 'v6-443': summarize(m()), 'v4-443': summarize(m(okRes(200))) }).code, 2);
});

test('verdict：v6 80 也不通时不乱猜防火墙', () => {
  const dead = summarize(m(timeout));
  const v = verdict(true, { 'v6-80': dead, 'v6-443': dead, 'v4-443': summarize(m(okRes(200))) });
  assert.equal(v.code, 1);
  assert.doesNotMatch(v.text, /firewall/);
});

test('第一项挑测试点，后两项比得起来：v6-80 排第一', () => {
  assert.equal(CHECKS[0].name, 'v6-80');
  assert.deepEqual(CHECKS.map((c) => c.name).sort(), ['v4-443', 'v6-443', 'v6-80']);
});
