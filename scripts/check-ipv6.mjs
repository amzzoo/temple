#!/usr/bin/env node
// 网址有 AAAA 时，从外面测 IPv6、IPv4 的 80 和 443（temple-front#169）。
// 2026-12-17 查到：jingshan.org 加了 AAAA，但 Lightsail 的 IPv6 防火墙只开了 80（v4、v6 是分开的两张表），
// v6 的 443 封包进不了机器。浏览器、代理先试 v6、等超时才换 v4：经过代理时新连线常卡十几秒（首页、进寺的 /ws 各卡一次）。
// 换服务器、改 DNS、改 Lightsail 防火墙之后跑一次。
//
// 用法：node scripts/check-ipv6.mjs [--host jingshan.org] [--from asia] [--limit 3]
// 结束码：0 = 没有 AAAA，或 v6 的 443 全通；1 = 有 AAAA 但 v6 的 443 有测试点不通；2 = 测不成（网络、额度、网站本身挂了）。
// 测量用 Globalping（维护者 #654 准过；换别的网站先问）。每个 IP 每小时 250 次，跑一次用 3 × limit 次。
import dns from 'node:dns/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://api.globalping.io/v1/measurements';

// 第一项挑测试点，后两项用同一批（locations 写第一项的测量编号），三项才比得起来
export const CHECKS = [
  { name: 'v6-80', ipVersion: 6, protocol: 'HTTP', port: 80 },
  { name: 'v6-443', ipVersion: 6, protocol: 'HTTPS', port: 443 },
  { name: 'v4-443', ipVersion: 4, protocol: 'HTTPS', port: 443 },
];

// 一项测量 → { ok, fail, lines }：拿到状态码（不管几号）= 通；超时、连不上 = 不通
export function summarize(m) {
  const lines = [];
  let ok = 0;
  let fail = 0;
  for (const r of (m && m.results) || []) {
    const p = r.probe || {};
    const x = r.result || {};
    const good = x.status === 'finished' && Number.isInteger(x.statusCode);
    if (good) ok++; else fail++;
    const what = good
      ? `${x.statusCode}，TCP ${x.timings?.tcp ?? '?'} ms`
      : String(x.rawOutput || x.status || '没有结果').split('\n')[0].slice(0, 90);
    lines.push(`${p.city || '?'} ${p.country || ''} AS${p.asn || '?'}：${what}${x.resolvedAddress ? `（${x.resolvedAddress}）` : ''}`);
  }
  return { ok, fail, lines };
}

// 有 AAAA 时 v6 的 443 必须全通；v4 的 443 也不通 = 网站本身的事，不算 v6 的
export function verdict(hasAAAA, sums) {
  if (!hasAAAA) return { code: 0, text: '没有 AAAA：v6 访客也走 v4，不用测' };
  const v6 = sums['v6-443'];
  const v4 = sums['v4-443'];
  const v680 = sums['v6-80'];
  if (!v6 || !v4 || v6.ok + v6.fail === 0 || v4.ok + v4.fail === 0) return { code: 2, text: '测不成：测试点没有结果' };
  if (v4.ok === 0) return { code: 2, text: 'v4 的 443 也不通：先查网站本身，不是 v6 的事' };
  if (v6.fail === 0) return { code: 0, text: `v6 的 443 通（${v6.ok}/${v6.ok}）` };
  const why = v680 && v680.ok > 0
    ? '。v6 的 80 通、443 不通 = Lightsail 的 IPv6 防火墙没开 443（控制台 → 机器 → Networking → IPv6 firewall → 加 HTTPS），不然就删掉 AAAA'
    : '';
  return { code: 1, text: `有 AAAA，但 v6 的 443 有 ${v6.fail}/${v6.ok + v6.fail} 个测试点不通：新连线会先卡在 v6、等超时才换 v4${why}` };
}

async function create(host, c, locations, limit) {
  const body = {
    type: 'http',
    target: host,
    locations,
    ...(typeof locations === 'string' ? {} : { limit }),
    measurementOptions: { protocol: c.protocol, port: c.port, ipVersion: c.ipVersion, request: { method: 'HEAD', path: '/' } },
  };
  const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw new Error(`Globalping ${r.status}：${j.error?.message || JSON.stringify(j).slice(0, 200)}`);
  return j.id;
}

async function result(id) {
  for (let i = 0; i < 60; i++) {
    const j = await (await fetch(`${API}/${id}`)).json();
    if (j.status !== 'in-progress') return j;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`测量 ${id} 等了 60 秒还没结果`);
}

async function main(argv) {
  const arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
  const host = arg('host', 'jingshan.org');
  const from = arg('from', 'asia');
  const limit = Number(arg('limit', 3));
  const a = await dns.resolve4(host).catch(() => []);
  const aaaa = await dns.resolve6(host).catch(() => []);
  console.log(`${host}  A ${a.join(' ') || '没有'}  AAAA ${aaaa.join(' ') || '没有'}`);
  if (!aaaa.length) { const v = verdict(false, {}); console.log(v.text); return v.code; }
  const ids = {};
  for (const c of CHECKS) ids[c.name] = await create(host, c, ids['v6-80'] || [{ magic: from }], limit);
  const sums = {};
  for (const c of CHECKS) {
    sums[c.name] = summarize(await result(ids[c.name]));
    console.log(`== ${c.name}  通 ${sums[c.name].ok}，不通 ${sums[c.name].fail}  （测量 ${ids[c.name]}）`);
    for (const l of sums[c.name].lines) console.log(`   ${l}`);
  }
  const v = verdict(true, sums);
  console.log(v.text);
  return v.code;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => { console.error(`测不成：${e.message}`); process.exitCode = 2; });
}
