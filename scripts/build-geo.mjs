// 做 IP → 国家的对照表 server/geo.bin.gz（#645，格式见 server/geo.js）。IP 会换主人，隔几个月重做一次就好：
//   1. 下载 https://github.com/sapics/ip-location-db/releases/download/latest/user-country-ipv4-num.csv 和 …-ipv6-num.csv（PDDL，公有领域）
//   2. node scripts/build-geo.mjs <v4.csv> <v6.csv> <资料日期 YYYY-MM-DD>
//   3. npm test，开 PR
import fs from 'node:fs';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

// rows：[[开头, 结尾（含）, 国家], ...] 照开头排好，BigInt；shift：丢掉最低几位。回传 [[开头, 国家], ...]，空档的国家是 ''
export function segments(rows, shift = 0n) {
  const out = [];
  const put = (s, c) => { if (out.length && out.at(-1)[1] === c) return; if (out.length && out.at(-1)[0] === s) out.pop(); if (!out.length || out.at(-1)[1] !== c) out.push([s, c]); };
  let next = 0n; // 已经排到哪里（不含）
  for (const [a0, b0, c] of rows) {
    const b = b0 >> shift; let a = a0 >> shift;
    if (a < next) a = next;      // 比一格还细的几段挤在同一格：算第一段的
    if (a > b) continue;
    if (a > next) put(next, '');
    put(a, c); next = b + 1n;
  }
  put(next, '');
  return out;
}

export function pack(v4, v6, date) {
  const cc = ['', ...new Set([...v4, ...v6].map((r) => r[1]).filter(Boolean))];
  if (cc.length > 256) throw new Error('国家超过 255 个，一个字节放不下');
  const at = new Map(cc.map((c, i) => [c, i]));
  const h = Buffer.from(JSON.stringify({ date, n4: v4.length, n6: v6.length, cc }));
  const head = Buffer.alloc(Math.ceil((4 + h.length) / 4) * 4); head.writeUInt32LE(h.length, 0); h.copy(head, 4);
  const s4 = Buffer.alloc(v4.length * 4), hi = Buffer.alloc(v6.length * 4), lo = Buffer.alloc(v6.length * 2);
  v4.forEach(([s], i) => s4.writeUInt32LE(Number(s), i * 4));
  v6.forEach(([s], i) => { hi.writeUInt32LE(Number(s >> 16n), i * 4); lo.writeUInt16LE(Number(s & 0xffffn), i * 2); });
  return Buffer.concat([head, s4, hi, lo, Buffer.from(v4.map((r) => at.get(r[1]))), Buffer.from(v6.map((r) => at.get(r[1])))]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [f4, f6, date] = process.argv.slice(2);
  if (!f6 || !/^\d{4}-\d\d-\d\d$/.test(date || '')) { console.error('用法：node scripts/build-geo.mjs <v4.csv> <v6.csv> <YYYY-MM-DD>'); process.exit(1); }
  const read = (f) => fs.readFileSync(f, 'utf8').trim().split('\n').map((l) => { const [a, b, c] = l.trim().split(','); if (!/^[A-Z]{2}$/.test(c)) throw new Error(`${f}：看不懂 ${l}`); return [BigInt(a), BigInt(b), c]; });
  const clip = (seg, end) => seg.filter(([s]) => s < end);
  const v4 = clip(segments(read(f4)), 1n << 32n), v6 = clip(segments(read(f6), 80n), 1n << 48n);
  const raw = pack(v4, v6, date), gz = zlib.gzipSync(raw, { level: 9 });
  fs.writeFileSync(new URL('../server/geo.bin.gz', import.meta.url), gz);
  console.log(`v4 ${v4.length} 段、v6 ${v6.length} 段；解开 ${(raw.length / 1e6).toFixed(1)} MB，压缩 ${(gz.length / 1e6).toFixed(1)} MB`);
}
