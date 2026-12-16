// IP 是哪个国家 / 地区（#645）：查本机的对照表，不问外面的服务。只给后台的来访统计用，查完就丢，不存 IP。
// 对照表 server/geo.bin.gz 由 scripts/build-geo.mjs 做（ip-location-db 的 user-country，PDDL 公有领域）。查不到、表坏了都回 ZZ，不影响入寺。
// 格式（gunzip 以后，数字都是小端）：4 字节的标头长度、标头 JSON { date, n4, n6, cc }、补零到 4 的倍数，
//   v4 每段开头 Uint32×n4、v6 每段开头的前 32 位 Uint32×n6、v6 接下来 16 位 Uint16×n6、v4 的国家 Uint8×n4、v6 的国家 Uint8×n6。
//   一段到下一段的开头为止；国家是 cc 里的第几个，0 是没有资料。IPv6 只看前 48 位。
import fs from 'node:fs';
import zlib from 'node:zlib';

export const UNKNOWN = 'ZZ';
const FILE = new URL('./geo.bin.gz', import.meta.url);

export function readGeo(buf) {
  const b = new Uint8Array(buf).buffer; // 复制一份：从 0 开始，型别阵列才对得齐
  const len = new DataView(b).getUint32(0, true), h = JSON.parse(Buffer.from(b, 4, len).toString('utf8'));
  let at = Math.ceil((4 + len) / 4) * 4;
  const take = (T, n) => { const a = new T(b, at, n); at += n * T.BYTES_PER_ELEMENT; return a; };
  const v4 = take(Uint32Array, h.n4), hi = take(Uint32Array, h.n6), lo = take(Uint16Array, h.n6), c4 = take(Uint8Array, h.n4), c6 = take(Uint8Array, h.n6);
  if (at !== b.byteLength) throw new Error('geo.bin.gz 长度不对');
  // 最后一个开头 ≤ x 的那一段
  const find = (n, le) => { let a = 0, z = n; while (a < z) { const m = (a + z) >> 1; if (le(m)) a = m + 1; else z = m; } return a - 1; };
  const name = (c, i) => (i < 0 ? UNKNOWN : h.cc[c[i]] || UNKNOWN);
  return {
    date: h.date,
    // ip：IPv4，或 IPv6（也收 main.js ipKey 的写法 a:b:c:d::/64）
    country(ip) {
      const s = String(ip || '').replace(/^::ffff:(?=\d+\.)/i, '');
      const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
      if (m) {
        const p = m.slice(1).map(Number);
        if (p.some((x) => x > 255)) return UNKNOWN;
        const x = ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0;
        return name(c4, find(h.n4, (i) => v4[i] <= x));
      }
      if (!s.includes(':')) return UNKNOWN;
      const [head, tail = ''] = s.replace(/\/\d+$/, '').split('::');
      const a = head ? head.split(':') : [], z = tail ? tail.split(':') : [];
      const g = [...a, ...Array(Math.max(0, 8 - a.length - z.length)).fill('0'), ...z].slice(0, 3).map((x) => parseInt(x, 16));
      if (g.some((x) => !(x >= 0 && x <= 0xffff))) return UNKNOWN;
      const x = g[0] * 65536 + g[1], y = g[2];
      return name(c6, find(h.n6, (i) => hi[i] < x || (hi[i] === x && lo[i] <= y)));
    },
  };
}

export function loadGeo(file = FILE) {
  try { return readGeo(zlib.gunzipSync(fs.readFileSync(file))); } catch (e) {
    console.error('[来访统计] 国家对照表读不出来，国家都记成查不到：', e.message);
    return { date: null, country: () => UNKNOWN };
  }
}
