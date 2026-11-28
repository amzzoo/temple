// 用法：node scripts/heap-arrays.mjs <x.heapsnapshot> [top]（#72 第二十次）
// heap snapshot：array 类型的物件按"名字 ← 谁拿着它（直接的持有者的类型:名字）"合计，看是 Set / Map / 阵列的内部表（不印字串内容）
import fs from 'node:fs';
const s = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const m = s.snapshot.meta, nf = m.node_fields.length, ef = m.edge_fields.length, T = m.node_types[0], ET = m.edge_types[0];
const iT = m.node_fields.indexOf('type'), iN = m.node_fields.indexOf('name'), iS = m.node_fields.indexOf('self_size'), iE = m.node_fields.indexOf('edge_count');
const eT = m.edge_fields.indexOf('type'), eTo = m.edge_fields.indexOf('to_node');
const N = s.nodes.length / nf, owner = new Int32Array(N).fill(-1);
for (let i = 0, e = 0; i < N; i++) {
  const c = s.nodes[i * nf + iE];
  for (let k = 0; k < c; k++, e += ef) { const to = s.edges[e + eTo] / nf, t = ET[s.edges[e + eT]]; if (t !== 'weak' && owner[to] === -1) owner[to] = i; }
}
const name = (i) => { const t = T[s.nodes[i * nf + iT]]; return t === 'object' || t === 'closure' || t === 'native' || t === 'array' ? `${t}:${String(s.strings[s.nodes[i * nf + iN]]).slice(0, 40)}` : t; };
const by = new Map(), cnt = new Map(); let tot = 0;
for (let i = 0; i < N; i++) {
  if (T[s.nodes[i * nf + iT]] !== 'array') continue;
  const sz = s.nodes[i * nf + iS], o = owner[i], k = `${name(i)}  ←  ${o < 0 ? '?' : name(o)}`;
  tot += sz; by.set(k, (by.get(k) || 0) + sz); cnt.set(k, (cnt.get(k) || 0) + 1);
}
console.log(`array 合计 ${(tot / 1048576).toFixed(2)} MB`);
for (const [k, v] of [...by].sort((a, b) => b[1] - a[1]).slice(0, +process.argv[3] || 15)) console.log(`${(v / 1048576).toFixed(2).padStart(7)} MB  ${String(cnt.get(k)).padStart(6)} 个  平均 ${Math.round(v / cnt.get(k))} B  ${k}`);
