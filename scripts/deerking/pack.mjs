// 静山寺 · 打包：几块网格（{ p, n, ix, bone, fix, kind, c }）并成一档，写成 public/models/deerking-*.bin。读的是 public/scene3d/deerking-data.js。
import fs from 'node:fs';
import zlib from 'node:zlib';
import { KIND, writeColumn } from '../../public/scene3d/deerking-data.js';
const UNIT = 1 / 8000, FINE = 1 / 2500;
export function pack(file, { bones, fix = [], extra = {} }, lods) { // bones：[名, 上一根, x, y, z]
  const id = new Map(bones.map((b, i) => [b[0], i])), head = { unit: UNIT, fine: FINE, bones, fix, ...extra, lods: [] }, body = [];
  for (const parts of lods) {
    const pos = [], nor = [], kind = [], col = [], bone = [], weight = [], D = fix.map(() => []), code = []; let v = 0, f = 0;
    for (const m of parts) { // 顶点照三角形用到的先后排，旁边的点数字也近
      const to = new Map(), list = []; for (const i of m.ix) { let k = to.get(i); if (k === undefined) { k = to.size; to.set(i, k); list.push(i); code.push(0); } else code.push(v + to.size - (v + k)); }
      for (const i of list) {
        pos.push(...[0, 1, 2].map((k) => Math.round(m.p[i * 3 + k] / UNIT))); const l = Math.hypot(m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2]) || 1; nor.push(...[0, 1, 2].map((k) => Math.round(m.n[i * 3 + k] / l * 127))); kind.push(m.kinds ? m.kinds[i] : KIND[m.kind]);
        const c = m.c && typeof m.c[0] === 'number' && m.c.length > 3 ? m.c.slice(i * 3, i * 3 + 3) : m.c || [1, 1, 1]; col.push(...c.map((q) => Math.round(Math.max(0, Math.min(1, q)) ** (1 / 2) * 255))); // 颜色存平方根，暗处不断层
        const w = m.bone[i].map(([n, q]) => [id.get(n), q]).sort((a, b) => b[1] - a[1]).slice(0, 4); if (w.some((q) => q[0] === undefined)) throw new Error('没有这根骨头：' + m.bone[i]); const s = w.reduce((a, q) => a + q[1], 0), W = w.map((q) => Math.round(q[1] / s * 63)); W[0] += 63 - W.reduce((a, q) => a + q, 0); for (let k = 0; k < 4; k++) { bone.push(W[k] ? w[k][0] : 0); weight.push(W[k] || 0); }
        fix.forEach((name, k) => D[k].push(...[0, 1, 2].map((e) => Math.round((m.fix?.[name]?.[i * 3 + e] || 0) / FINE))));
      } v += to.size; f += m.ix.length / 3; }
    // 点数在每一块里从 0 数起，要接着前面的：code 记的是「离现在最高的点差多少」，块和块之间不互指，不用改
    head.lods.push({ v, f }); for (const [a, w] of [[pos, 3], [nor, 3], [kind, 1], [col, 3], [bone, 4], [weight, 4], ...D.map((d) => [d, 3]), [code, 3]]) body.push(writeColumn(a, w));
  }
  const j = Buffer.from(JSON.stringify(head)), n = Buffer.alloc(4); n.writeUInt32LE(j.length); const all = Buffer.concat([n, j, ...body]); fs.writeFileSync(file, all); console.log(file, head.lods.map((l) => `${l.f} 面`).join(' / '), `${all.length >> 10} KB，压缩后 ${zlib.brotliCompressSync(all).length >> 10} KB（br）${zlib.gzipSync(all).length >> 10} KB（gz）`); return head;
}
